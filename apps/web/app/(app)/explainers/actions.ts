"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  FREE_VIDEO_LIMIT,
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
import { currentOwner } from "@/lib/current-user";
import { startPlanning } from "@/lib/planning";

export interface IdeaFormState {
  error?: string;
  idea?: string;
}

/** New idea: save it, start the storyboard in the background, go to its page. */
export async function createIdea(_prev: IdeaFormState, form: FormData): Promise<IdeaFormState> {
  const owner = await currentOwner();
  const raw = String(form.get("idea") ?? "");
  const parsed = ideaText.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your idea.", idea: raw };
  const db = await getDb();
  const user = await db.collection<User>("users").findOne({ _id: owner.userId });
  if (user?.role !== "admin" && !(await takeDailyAllowance(db, "storyboards", owner.userId.toHexString(), STORYBOARDS_PER_DAY)))
    return { error: `You've started ${STORYBOARDS_PER_DAY} storyboards today. You can start more tomorrow.`, idea: raw };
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
  const user = await db.collection<User>("users").findOne({ _id: owner.userId });
  // A retry is another AI request, so it counts towards today's storyboards.
  if (user?.role !== "admin" && !(await takeDailyAllowance(db, "storyboards", owner.userId.toHexString(), STORYBOARDS_PER_DAY))) {
    await db
      .collection("explainers")
      .updateOne(
        { _id, workspaceId: owner.workspaceId, status: "planFailed" },
        { $set: { planError: `You've started ${STORYBOARDS_PER_DAY} storyboards today. You can try again tomorrow.` } },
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
export async function makeVideo(_prev: MakeVideoState, form: FormData): Promise<MakeVideoState> {
  const owner = await currentOwner();
  const id = String(form.get("id") ?? "");
  const voice = voiceChoice.safeParse(form.get("voice"));
  const theme = themeChoice.safeParse(form.get("theme"));
  if (!voice.success || !theme.success) return { error: "Pick a voice and a look." };
  const db = await getDb();
  const explainer = await getExplainer(db, owner.workspaceId, id);
  if (!explainer) return { error: "This explainer no longer exists." };
  // A retry after a failed video is free; a new or remade video uses one.
  const charge = explainer.status !== "renderFailed";
  const user = await db.collection<User>("users").findOne({ _id: owner.userId });
  if (!user) return { error: "Please sign in again." };
  const uid = owner.userId.toHexString();
  // Everyone except admins also has a daily limit, set per person on the Team screen (default 10).
  const limited = user.role !== "admin";
  if (limited && !(await takeDailyAllowance(db, "videos", uid, user.dailyVideoLimit ?? 10)))
    return { error: `You've made ${user.dailyVideoLimit ?? 10} videos today. You can make more tomorrow.` };
  if (charge && !(await useFreeVideo(db, owner.userId))) {
    if (limited) await returnDailyAllowance(db, "videos", uid);
    return { error: `You've used your ${FREE_VIDEO_LIMIT} free videos. Paid plans are coming soon.` };
  }
  if (!(await queueVideo(db, owner.workspaceId, explainer._id, { voice: voice.data, theme: theme.data }))) {
    if (charge) await refundFreeVideo(db, owner.userId);
    if (limited) await returnDailyAllowance(db, "videos", uid);
    return { error: "This video is already being made." };
  }
  revalidatePath(`/explainers/${id}`);
  return {};
}
