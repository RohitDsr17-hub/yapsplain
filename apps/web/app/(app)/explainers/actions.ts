"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createExplainer, getDb, ideaText, parseId, restartPlanning, getExplainer } from "@yap/db";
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
