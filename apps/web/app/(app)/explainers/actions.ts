"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  FREE_VIDEO_LIMIT,
  revisionText,
  saveEditedPlan,
  startRevision,
  STORYBOARDS_PER_DAY,
  returnDailyAllowance,
  takeDailyAllowance,
  type User,
  createExplainer,
  getDb,
  getExplainer,
  ideaText,
  parseId,
  queueVideo,
  refundFreeVideo,
  restartPlanning,
  themeChoice,
  useFreeVideo,
  voiceChoice,
} from "@yap/db";
import {
  SIGNED_OUT,
  currentOwner,
  currentOwnerOrNull,
} from "@/lib/current-user";
import {
  friendlyPlanError,
  startPlanning,
  startRevisionJob,
} from "@/lib/planning";
import { brainstormIdea, type Brainstorm } from "@yap/providers";
import {
  HARD_MAX_SECONDS,
  MAX_SECONDS,
  MIN_SECONDS,
  editScene,
  estimateSeconds,
  readPlan,
} from "@yap/scene-schema";

export interface IdeaFormState {
  error?: string;
  idea?: string;
}

/** New idea: save it, start the storyboard in the background, go to its page. */
export async function createIdea(
  _prev: IdeaFormState,
  form: FormData,
): Promise<IdeaFormState> {
  const owner = await currentOwnerOrNull();
  if (!owner) return { error: SIGNED_OUT };
  const raw = String(form.get("idea") ?? "");
  const parsed = ideaText.safeParse(raw);
  if (!parsed.success)
    return {
      error: parsed.error.issues[0]?.message ?? "Please check your idea.",
      idea: raw,
    };
  const db = await getDb();
  const user = await db
    .collection<User>("users")
    .findOne({ _id: owner.userId });
  if (
    user?.role !== "admin" &&
    !(await takeDailyAllowance(
      db,
      "storyboards",
      owner.userId.toHexString(),
      STORYBOARDS_PER_DAY,
    ))
  )
    return {
      error: `You've started ${STORYBOARDS_PER_DAY} storyboards today. You can start more tomorrow.`,
      idea: raw,
    };
  const explainer = await createExplainer(db, owner, parsed.data);
  startPlanning(explainer._id, explainer.idea);
  redirect(`/explainers/${explainer._id.toHexString()}`);
}

/** Try the storyboard again after it failed. */
export async function retryPlanning(form: FormData) {
  const owner = await currentOwner();
  const id = String(form.get("id") ?? "");
  const _id = parseId(id);
  if (!_id) redirect("/explainers");
  const db = await getDb();
  const user = await db
    .collection<User>("users")
    .findOne({ _id: owner.userId });
  // A retry is another AI request, so it counts towards today's storyboards.
  if (
    user?.role !== "admin" &&
    !(await takeDailyAllowance(
      db,
      "storyboards",
      owner.userId.toHexString(),
      STORYBOARDS_PER_DAY,
    ))
  ) {
    await db.collection("explainers").updateOne(
      { _id, workspaceId: owner.workspaceId, status: "planFailed" },
      {
        $set: {
          planError: `You've started ${STORYBOARDS_PER_DAY} storyboards today. You can try again tomorrow.`,
        },
      },
    );
    revalidatePath(`/explainers/${id}`);
    return;
  }
  if (await restartPlanning(db, owner.workspaceId, _id)) {
    const explainer = await getExplainer(db, owner.workspaceId, id);
    if (explainer) startPlanning(explainer._id, explainer.idea);
  }
  revalidatePath(`/explainers/${id}`);
}

export interface MakeVideoState {
  error?: string;
}

/** Make the video: uses a free video if the person is on the free plan, then queues it. */
export async function makeVideo(
  _prev: MakeVideoState,
  form: FormData,
): Promise<MakeVideoState> {
  const owner = await currentOwnerOrNull();
  if (!owner) return { error: SIGNED_OUT };
  const id = String(form.get("id") ?? "");
  const voice = voiceChoice.safeParse(form.get("voice"));
  const theme = themeChoice.safeParse(form.get("theme"));
  if (!voice.success || !theme.success)
    return { error: "Pick a voice and a look." };
  const db = await getDb();
  const explainer = await getExplainer(db, owner.workspaceId, id);
  if (!explainer) return { error: "This explainer no longer exists." };
  // A retry after a failed video is free (even after editing the storyboard); a new or remade video uses one.
  const charge = !(explainer.freeRetry || explainer.status === "renderFailed");
  const plan = readPlan(explainer.plan);
  if (!plan.success)
    return { error: "This storyboard can't be read. Please start a new one." };
  if (estimateSeconds(plan.data) > HARD_MAX_SECONDS)
    return {
      error: `This storyboard is too long for one video. Shorten it to under ${HARD_MAX_SECONDS} seconds first.`,
    };
  const user = await db
    .collection<User>("users")
    .findOne({ _id: owner.userId });
  if (!user) return { error: "Please sign in again." };
  const uid = owner.userId.toHexString();
  // Everyone except admins also has a daily limit, set per person on the Team screen (default 10).
  const limited = user.role !== "admin";
  if (
    limited &&
    !(await takeDailyAllowance(db, "videos", uid, user.dailyVideoLimit ?? 10))
  )
    return {
      error: `You've made ${user.dailyVideoLimit ?? 10} videos today. You can make more tomorrow.`,
    };
  if (charge && !(await useFreeVideo(db, owner.userId))) {
    if (limited) await returnDailyAllowance(db, "videos", uid);
    return {
      error: `You've used your ${FREE_VIDEO_LIMIT} free videos. Paid plans are coming soon.`,
    };
  }
  if (
    !(await queueVideo(db, owner.workspaceId, explainer._id, {
      voice: voice.data,
      theme: theme.data,
    }))
  ) {
    if (charge) await refundFreeVideo(db, owner.userId);
    if (limited) await returnDailyAllowance(db, "videos", uid);
    return { error: "This video is already being made." };
  }
  revalidatePath(`/explainers/${id}`);
  return {};
}

export interface ReviewFormState {
  error?: string;
  warning?: string;
  saved?: number;
  text?: string;
}

/** Saves a hand edit of one scene's narration and headline. */
export async function saveSceneEdit(
  _prev: ReviewFormState,
  form: FormData,
): Promise<ReviewFormState> {
  const owner = await currentOwnerOrNull();
  if (!owner) return { error: SIGNED_OUT };
  const id = String(form.get("id") ?? "");
  const sceneId = String(form.get("sceneId") ?? "");
  const narration = String(form.get("narration") ?? "");
  const onScreenText = form.has("onScreenText")
    ? String(form.get("onScreenText"))
    : undefined;
  const db = await getDb();
  const explainer = await getExplainer(db, owner.workspaceId, id);
  const plan = explainer ? readPlan(explainer.plan) : null;
  if (!explainer || !plan?.success)
    return { error: "This storyboard can't be edited right now." };
  const r = editScene(plan.data, sceneId, { narration, onScreenText });
  if (!r.plan) return { error: r.problems[0] ?? "That edit isn't valid." };
  // Nothing changed: don't save, so a finished video isn't sent back to the review step.
  if (JSON.stringify(r.plan) === JSON.stringify(plan.data))
    return { saved: Date.now() };
  if (!(await saveEditedPlan(db, owner.workspaceId, explainer._id, r.plan)))
    return {
      error:
        "This storyboard can't be edited while it's being changed or made into a video.",
    };
  revalidatePath(`/explainers/${id}`);
  const secs = Math.round(estimateSeconds(r.plan));
  const outside = secs < MIN_SECONDS - 5 || secs > MAX_SECONDS + 5;
  return {
    saved: Date.now(),
    warning: outside
      ? `Saved. The video would now be about ${secs} seconds; ${MIN_SECONDS} to ${MAX_SECONDS} works best.`
      : undefined,
  };
}

/** Asks the AI to change the storyboard ("make it shorter", "add an example"). */
export async function askForChanges(
  _prev: ReviewFormState,
  form: FormData,
): Promise<ReviewFormState> {
  const owner = await currentOwnerOrNull();
  if (!owner) return { error: SIGNED_OUT };
  const id = String(form.get("id") ?? "");
  const raw = String(form.get("request") ?? "");
  const request = revisionText.safeParse(raw);
  if (!request.success)
    return { error: request.error.issues[0]?.message, text: raw };
  const db = await getDb();
  const user = await db
    .collection<User>("users")
    .findOne({ _id: owner.userId });
  const uid = owner.userId.toHexString();
  const limited = user?.role !== "admin";
  if (
    limited &&
    !(await takeDailyAllowance(db, "storyboards", uid, STORYBOARDS_PER_DAY))
  )
    return {
      error: `You've used today's ${STORYBOARDS_PER_DAY} storyboard requests. You can ask again tomorrow.`,
      text: raw,
    };
  // Check the storyboard can be read before marking it as changing.
  const current = await getExplainer(db, owner.workspaceId, id);
  const plan = current ? readPlan(current.plan) : null;
  const started =
    current && plan?.success
      ? await startRevision(db, owner.workspaceId, current._id, request.data)
      : null;
  if (!started || !plan?.success) {
    if (limited) await returnDailyAllowance(db, "storyboards", uid);
    return { error: "This storyboard can't be changed right now.", text: raw };
  }
  // Change the version that was saved at the moment the change started.
  const latest = readPlan(started.plan);
  startRevisionJob(
    started._id,
    started.jobId,
    started.idea,
    latest.success ? latest.data : plan.data,
    request.data,
  );
  revalidatePath(`/explainers/${id}`);
  return {};
}

/** Brainstorms a day per person (each is one quick AI request). Admins aren't limited. */
const BRAINSTORMS_PER_DAY = 30;

/** The AI asks a question or two about the idea and suggests three angles. */
export async function brainstorm(
  idea: string,
): Promise<{ result?: Brainstorm; error?: string }> {
  const owner = await currentOwnerOrNull();
  if (!owner) return { error: SIGNED_OUT };
  const text = ideaText.safeParse(idea);
  if (!text.success) return { error: text.error.issues[0]?.message };
  const db = await getDb();
  const user = await db
    .collection<User>("users")
    .findOne({ _id: owner.userId });
  if (
    user?.role !== "admin" &&
    !(await takeDailyAllowance(
      db,
      "brainstorms",
      owner.userId.toHexString(),
      BRAINSTORMS_PER_DAY,
    ))
  )
    return {
      error: `You've brainstormed ${BRAINSTORMS_PER_DAY} times today. You can still make the storyboard straight away.`,
    };
  try {
    return { result: await brainstormIdea(text.data) };
  } catch (err) {
    console.error(
      "[brainstorm] failed:",
      err instanceof Error ? err.message : err,
    );
    return { error: friendlyPlanError(err) };
  }
}
