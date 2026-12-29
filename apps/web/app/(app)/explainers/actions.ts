"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  FREE_VIDEO_LIMIT,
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
  if (charge && !(await useFreeVideo(db, owner.userId)))
    return { error: `You've used your ${FREE_VIDEO_LIMIT} free videos. Paid plans are coming soon.` };
  if (!(await queueVideo(db, owner.workspaceId, explainer._id, { voice: voice.data, theme: theme.data }))) {
    if (charge) await refundFreeVideo(db, owner.userId);
    return { error: "This video is already being made." };
  }
  revalidatePath(`/explainers/${id}`);
  return {};
}
