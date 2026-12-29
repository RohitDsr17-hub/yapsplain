import { ObjectId, type Db } from "mongodb";
import { z } from "zod";

// An explainer is one video idea on its way to a finished video (database design doc: explainers).
// It always belongs to one workspace, and every read below filters by workspace, so nobody
// can see another person's ideas.

export const IDEA_MIN = 10;
export const IDEA_MAX = 2000;
/** A storyboard still "planning" after this long is treated as failed (the server restarted mid-way). */
export const PLANNING_STALE_MS = 15 * 60 * 1000;

export const explainerStatus = z.enum(["planning", "planFailed", "planReady"]);
export type ExplainerStatus = z.infer<typeof explainerStatus>;

export const ideaText = z
  .string()
  .trim()
  .min(IDEA_MIN, `Tell us a bit more: at least ${IDEA_MIN} characters.`)
  .max(IDEA_MAX, `Keep it under ${IDEA_MAX} characters.`);

export interface Explainer {
  _id: ObjectId;
  workspaceId: ObjectId;
  userId: ObjectId;
  idea: string;
  title: string;
  status: ExplainerStatus;
  /** The storyboard (scene plan JSON). Small, so it lives here rather than in file storage. */
  plan: unknown | null;
  planError: string | null;
  planAttempts: number;
  planModel: string | null;
  planStartedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const col = (db: Db) => db.collection<Explainer>("explainers");

/** A short working title from the idea, until the storyboard gives a better one. */
export function titleFromIdea(idea: string) {
  const first = idea.trim().split(/\n|(?<=[.?!])\s/)[0] ?? idea;
  return first.length > 80 ? `${first.slice(0, 77).trimEnd()}...` : first;
}

export async function createExplainer(db: Db, owner: { workspaceId: ObjectId; userId: ObjectId }, idea: string, now = new Date()) {
  const text = ideaText.parse(idea);
  const doc: Explainer = {
    _id: new ObjectId(),
    ...owner,
    idea: text,
    title: titleFromIdea(text),
    status: "planning",
    plan: null,
    planError: null,
    planAttempts: 0,
    planModel: null,
    planStartedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  await col(db).insertOne(doc);
  return doc;
}

export function parseId(id: string) {
  return ObjectId.isValid(id) && /^[0-9a-f]{24}$/i.test(id) ? new ObjectId(id) : null;
}

export async function getExplainer(db: Db, workspaceId: ObjectId, id: string) {
  const _id = parseId(id);
  return _id ? col(db).findOne({ _id, workspaceId }) : null;
}

export async function listExplainers(db: Db, workspaceId: ObjectId, limit = 50) {
  return col(db).find({ workspaceId }).sort({ createdAt: -1 }).limit(limit).toArray();
}

export async function savePlan(db: Db, id: ObjectId, result: { plan: unknown; title?: string; attempts: number; model?: string }) {
  await col(db).updateOne(
    { _id: id, status: "planning" },
    {
      $set: {
        status: "planReady",
        plan: result.plan,
        ...(result.title ? { title: result.title } : {}),
        planError: null,
        planModel: result.model ?? null,
        updatedAt: new Date(),
      },
      $inc: { planAttempts: result.attempts },
    },
  );
}

export async function failPlan(db: Db, id: ObjectId, message: string) {
  await col(db).updateOne({ _id: id, status: "planning" }, { $set: { status: "planFailed", planError: message, updatedAt: new Date() } });
}

/** Try again after a failure. Returns false if it wasn't in a failed state. */
export async function restartPlanning(db: Db, workspaceId: ObjectId, id: ObjectId, now = new Date()) {
  const r = await col(db).updateOne(
    { _id: id, workspaceId, status: "planFailed" },
    { $set: { status: "planning", planError: null, planStartedAt: now, updatedAt: now } },
  );
  return r.modifiedCount === 1;
}

/** Storyboards still "planning" that started before `before` (a server restart, or stuck for too
 *  long) are marked failed so the person can retry. */
export async function failStalePlanning(db: Db, before = new Date(Date.now() - PLANNING_STALE_MS)) {
  const r = await col(db).updateMany(
    { status: "planning", planStartedAt: { $lt: before } },
    { $set: { status: "planFailed", planError: "This was interrupted. Please try again.", updatedAt: new Date() } },
  );
  return r.modifiedCount;
}
