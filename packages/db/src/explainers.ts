import { ObjectId, type Db } from "mongodb";
import { z } from "zod";

// An explainer is one video idea on its way to a finished video (database design doc: explainers).
// It always belongs to one workspace, and every read below filters by workspace, so nobody
// can see another person's ideas.

export const IDEA_MIN = 10;
export const IDEA_MAX = 2000;
/** A storyboard still "planning" after this long is treated as failed (the server restarted mid-way). */
export const PLANNING_STALE_MS = 15 * 60 * 1000;

export const explainerStatus = z.enum([
  "planning",
  "planFailed",
  "planReady",
  "revising",
  "videoQueued",
  "rendering",
  "renderFailed",
  "videoReady",
]);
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
  /** The last change asked of the AI ("make it shorter"), while it is being made or after it failed. */
  revisionRequest?: string | null;
  /** Why the last change couldn't be made (the storyboard stays as it was). */
  revisionError?: string | null;
  /** Identifies the AI change being made, so a late answer to an older request is ignored. */
  revisionJobId?: ObjectId | null;
  /** Status before the AI change started; put back if the change fails. */
  statusBeforeRevision?: ExplainerStatus | null;
  /** The last video failed, so the next one is free (also after editing the storyboard). */
  freeRetry?: boolean;
  // Making the video (voice, timing, render). Filled once the person presses Make the video.
  voice?: VoiceChoice;
  theme?: "light" | "dark";
  renderStep?: string | null;
  renderProgress?: number;
  renderError?: string | null;
  queuedAt?: Date | null;
  renderStartedAt?: Date | null;
  renderHeartbeatAt?: Date | null;
  /** Path of the MP4 relative to VIDEO_DIR. */
  videoFile?: string | null;
  videoSeconds?: number | null;
  /** When the current video file was finished; part of its URL so browsers don't show an old one. */
  videoFinishedAt?: Date | null;
  /** Voice and look the current video file was made with (the choices above can be newer). */
  videoVoice?: VoiceChoice | null;
  videoTheme?: "light" | "dark" | null;
  createdAt: Date;
  updatedAt: Date;
}

const col = (db: Db) => db.collection<Explainer>("explainers");

/** A short working title from the idea, until the storyboard gives a better one. */
export function titleFromIdea(idea: string) {
  const first = idea.trim().split(/\n|(?<=[.?!])\s/)[0] ?? idea;
  return first.length > 80 ? `${first.slice(0, 77).trimEnd()}...` : first;
}

export async function createExplainer(
  db: Db,
  owner: { workspaceId: ObjectId; userId: ObjectId },
  idea: string,
  now = new Date(),
) {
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
  return ObjectId.isValid(id) && /^[0-9a-f]{24}$/i.test(id)
    ? new ObjectId(id)
    : null;
}

export async function getExplainer(db: Db, workspaceId: ObjectId, id: string) {
  const _id = parseId(id);
  return _id ? col(db).findOne({ _id, workspaceId }) : null;
}

/** Newest first, a page at a time: pass the last id of a page as `before` to get the next one. */
export async function listExplainers(
  db: Db,
  workspaceId: ObjectId,
  opts: { limit?: number; before?: string } = {},
) {
  const before = opts.before ? parseId(opts.before) : null;
  return col(db)
    .find({ workspaceId, ...(before ? { _id: { $lt: before } } : {}) })
    .sort({ _id: -1 })
    .limit(opts.limit ?? 50)
    .toArray();
}

export async function savePlan(
  db: Db,
  id: ObjectId,
  result: { plan: unknown; title?: string; attempts: number; model?: string },
) {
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
  await col(db).updateOne(
    { _id: id, status: "planning" },
    {
      $set: { status: "planFailed", planError: message, updatedAt: new Date() },
    },
  );
}

/** Try again after a failure. Returns false if it wasn't in a failed state. */
export async function restartPlanning(
  db: Db,
  workspaceId: ObjectId,
  id: ObjectId,
  now = new Date(),
) {
  const r = await col(db).updateOne(
    { _id: id, workspaceId, status: "planFailed" },
    {
      $set: {
        status: "planning",
        planError: null,
        planStartedAt: now,
        updatedAt: now,
      },
    },
  );
  return r.modifiedCount === 1;
}

/** Storyboards still "planning" that started before `before` (a server restart, or stuck for too
 *  long) are marked failed so the person can retry. */
export async function failStalePlanning(
  db: Db,
  before = new Date(Date.now() - PLANNING_STALE_MS),
) {
  // An interrupted change keeps the storyboard it started from.
  const revisions = await col(db).updateMany(
    { status: "revising", planStartedAt: { $lt: before } },
    [
      {
        $set: {
          status: { $ifNull: ["$statusBeforeRevision", "planReady"] },
          revisionError: "Your change was interrupted. Please ask again.",
          revisionJobId: null,
          updatedAt: "$$NOW",
        },
      },
    ],
  );
  const r = await col(db).updateMany(
    { status: "planning", planStartedAt: { $lt: before } },
    {
      $set: {
        status: "planFailed",
        planError: "This was interrupted. Please try again.",
        updatedAt: new Date(),
      },
    },
  );
  return r.modifiedCount + revisions.modifiedCount;
}

// ---- Making the video ----

export const VOICES = {
  sarah: {
    label: "Sarah",
    description: "Female, warm and clear",
    elevenLabsId: "EXAVITQu4vr4xnSDxMaL",
  },
  george: {
    label: "George",
    description: "Male, calm storyteller",
    elevenLabsId: "JBFqnCBsd6RMkjVDRZzb",
  },
} as const;
export type VoiceChoice = keyof typeof VOICES;
export const voiceChoice = z.enum(["sarah", "george"]);
export const themeChoice = z.enum(["light", "dark"]);

/** A render with no heartbeat for this long is treated as dead (the worker restarted). */
export const RENDER_STALE_MS = 3 * 60 * 1000;

/** Queue the video. Only a ready storyboard, or a failed or finished video (to remake it), can be queued. */
export async function queueVideo(
  db: Db,
  workspaceId: ObjectId,
  id: ObjectId,
  opts: { voice: VoiceChoice; theme: "light" | "dark" },
  now = new Date(),
) {
  const r = await col(db).updateOne(
    {
      _id: id,
      workspaceId,
      status: { $in: ["planReady", "renderFailed", "videoReady"] },
    },
    {
      $set: {
        status: "videoQueued",
        freeRetry: false,
        voice: opts.voice,
        theme: opts.theme,
        renderStep: "Waiting for its turn",
        renderProgress: 0,
        renderError: null,
        queuedAt: now,
        renderStartedAt: null,
        renderHeartbeatAt: null,
        updatedAt: now,
      },
    },
  );
  return r.modifiedCount === 1;
}

/** The worker takes the oldest queued video. */
export async function claimNextVideo(db: Db, now = new Date()) {
  return col(db).findOneAndUpdate(
    { status: "videoQueued" },
    {
      $set: {
        status: "rendering",
        renderStartedAt: now,
        renderHeartbeatAt: now,
        renderStep: "Starting",
        updatedAt: now,
      },
    },
    { sort: { queuedAt: 1 }, returnDocument: "after" },
  );
}

export async function reportRender(
  db: Db,
  id: ObjectId,
  step: string,
  progress: number,
) {
  await col(db).updateOne(
    { _id: id, status: "rendering" },
    {
      $set: {
        renderStep: step,
        renderProgress: Math.max(0, Math.min(1, progress)),
        renderHeartbeatAt: new Date(),
      },
    },
  );
}

export async function finishRender(
  db: Db,
  id: ObjectId,
  video: {
    file: string;
    seconds: number;
    voice?: VoiceChoice;
    theme?: "light" | "dark";
  },
) {
  await col(db).updateOne(
    { _id: id, status: "rendering" },
    {
      $set: {
        videoVoice: video.voice ?? null,
        videoTheme: video.theme ?? null,
        status: "videoReady",
        videoFile: video.file,
        videoSeconds: video.seconds,
        videoFinishedAt: new Date(),
        freeRetry: false,
        renderStep: null,
        renderProgress: 1,
        updatedAt: new Date(),
      },
    },
  );
}

export async function failRender(db: Db, id: ObjectId, message: string) {
  await col(db).updateOne(
    { _id: id, status: "rendering" },
    {
      $set: {
        status: "renderFailed",
        renderError: message,
        freeRetry: true,
        updatedAt: new Date(),
      },
    },
  );
}

/** Renders whose worker stopped sending heartbeats go back to failed, so the person can retry. */
export async function failStaleRenders(db: Db, now = new Date()) {
  const r = await col(db).updateMany(
    {
      status: "rendering",
      renderHeartbeatAt: { $lt: new Date(now.getTime() - RENDER_STALE_MS) },
    },
    {
      $set: {
        status: "renderFailed",
        renderError: "Making the video was interrupted. Please try again.",
        freeRetry: true,
        updatedAt: now,
      },
    },
  );
  return r.modifiedCount;
}

/** How many videos are ahead of this one in the queue. */
export async function queuePosition(db: Db, queuedAt: Date) {
  return col(db).countDocuments({
    status: { $in: ["videoQueued", "rendering"] },
    queuedAt: { $lt: queuedAt },
  });
}

/** Put a video that was interrupted by a deploy back at the front of the queue. */
export async function requeueVideo(db: Db, id: ObjectId) {
  await col(db).updateOne(
    { _id: id, status: "rendering" },
    {
      $set: {
        status: "videoQueued",
        renderStep: "Waiting for its turn",
        renderProgress: 0,
        renderStartedAt: null,
        renderHeartbeatAt: null,
        updatedAt: new Date(),
      },
    },
  );
}

// ---- Reviewing the storyboard ----

/** States where the storyboard can be changed: before the video, or after one finished or failed. */
export const EDITABLE: ExplainerStatus[] = [
  "planReady",
  "renderFailed",
  "videoReady",
];
export const REVISION_MAX = 500;
export const revisionText = z
  .string()
  .trim()
  .min(3, "Say what should change.")
  .max(REVISION_MAX, `Keep it under ${REVISION_MAX} characters.`);

/** Saves a hand-edited storyboard. A new video is needed afterwards; the last one stays watchable. */
export async function saveEditedPlan(
  db: Db,
  workspaceId: ObjectId,
  id: ObjectId,
  plan: unknown,
  title?: string,
) {
  const r = await col(db).updateOne(
    { _id: id, workspaceId, status: { $in: EDITABLE } },
    {
      $set: {
        plan,
        ...(title ? { title } : {}),
        status: "planReady",
        revisionError: null,
        updatedAt: new Date(),
      },
    },
  );
  return r.modifiedCount === 1;
}

/** Starts an AI change of the storyboard. Returns the explainer as it was, or null if it can't be changed now. */
export async function startRevision(
  db: Db,
  workspaceId: ObjectId,
  id: ObjectId,
  request: string,
  now = new Date(),
) {
  const jobId = new ObjectId();
  const before = await col(db).findOneAndUpdate(
    { _id: id, workspaceId, status: { $in: EDITABLE } },
    [
      {
        $set: {
          statusBeforeRevision: "$status",
          status: "revising",
          // $literal: in a pipeline a text starting with "$" would be read as a field name.
          revisionRequest: { $literal: request },
          revisionError: null,
          revisionJobId: jobId,
          planStartedAt: now,
          updatedAt: now,
        },
      },
    ],
    { returnDocument: "before" },
  );
  return before ? { ...before, jobId } : null;
}

export async function saveRevision(
  db: Db,
  id: ObjectId,
  jobId: ObjectId,
  result: { plan: unknown; title?: string; attempts: number; model?: string },
) {
  await col(db).updateOne(
    { _id: id, status: "revising", revisionJobId: jobId },
    {
      $set: {
        status: "planReady",
        plan: result.plan,
        ...(result.title ? { title: result.title } : {}),
        revisionRequest: null,
        revisionError: null,
        revisionJobId: null,
        planModel: result.model ?? null,
        updatedAt: new Date(),
      },
      $inc: { planAttempts: result.attempts },
    },
  );
}

/** The change failed: the storyboard stays as it was, with a message. */
export async function failRevision(
  db: Db,
  id: ObjectId,
  jobId: ObjectId,
  message: string,
) {
  await col(db).updateOne(
    { _id: id, status: "revising", revisionJobId: jobId },
    [
      {
        $set: {
          status: { $ifNull: ["$statusBeforeRevision", "planReady"] },
          revisionError: { $literal: message },
          revisionJobId: null,
          updatedAt: "$$NOW",
        },
      },
    ],
  );
}
