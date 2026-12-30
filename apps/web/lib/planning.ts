import type { ObjectId } from "mongodb";
import { failPlan, failRevision, getDb, savePlan, saveRevision } from "@yap/db";
import { GeminiUnavailable, planFromIdea, revisePlan } from "@yap/providers";
import type { ScenePlan } from "@yap/scene-schema";

// Storyboards are made inside the web server, in the background, so the page can return at once
// and show "Still planning". The explainer's status in the database is the source of truth; if the
// server restarts mid-way, instrumentation.ts marks the storyboard failed and the person retries.
// (The design doc planned Inngest for this; on our own server this is simpler and free. Rendering,
// which is much heavier, gets its own queue later.)

const running = new Set<string>();

/** Plain-words message for the person; the full error goes to the server log. */
export function friendlyPlanError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("GEMINI_API_KEY"))
    return "Storyboards aren't switched on for this server yet (the AI key is missing).";
  if (err instanceof GeminiUnavailable)
    return "The AI is busy right now. Please try again in a minute.";
  if (msg.startsWith("Gemini refused") || msg.startsWith("Gemini stopped"))
    return msg;
  if (msg.startsWith("Storyboard failed validation"))
    return "The AI's storyboard didn't pass our checks. Try again, or word it a little differently.";
  return "Something went wrong while planning. Please try again.";
}

export function startPlanning(id: ObjectId, idea: string) {
  const key = id.toHexString();
  if (running.has(key)) return;
  running.add(key);
  void (async () => {
    try {
      const db = await getDb();
      const started = Date.now();
      const r = await planFromIdea(idea);
      await savePlan(db, id, {
        plan: r.plan,
        title: r.plan.title,
        attempts: r.attempts,
        model: r.model,
      });
      console.log(
        `[planning] ${key} ready in ${Math.round((Date.now() - started) / 1000)}s (${r.model}, ${r.attempts} attempt(s))`,
      );
    } catch (err) {
      console.error(
        `[planning] ${key} failed:`,
        err instanceof Error ? err.message : err,
      );
      await getDb()
        .then((db) => failPlan(db, id, friendlyPlanError(err)))
        .catch(() => {});
    } finally {
      running.delete(key);
    }
  })();
}

/** Changes an existing storyboard the way the person asked, in the background. */
export function startRevisionJob(
  id: ObjectId,
  jobId: ObjectId,
  idea: string,
  plan: ScenePlan,
  request: string,
) {
  // Keyed by the job, so a new request isn't blocked by an old one still finishing; the old
  // one's answer is ignored when it arrives (saveRevision checks the job id).
  const key = `${id.toHexString()}:${jobId.toHexString()}`;
  if (running.has(key)) return;
  running.add(key);
  void (async () => {
    try {
      const db = await getDb();
      const started = Date.now();
      const r = await revisePlan(idea, plan, request);
      await saveRevision(db, id, jobId, {
        plan: r.plan,
        title: r.plan.title,
        attempts: r.attempts,
        model: r.model,
      });
      console.log(
        `[planning] ${key} changed in ${Math.round((Date.now() - started) / 1000)}s (${r.model})`,
      );
    } catch (err) {
      console.error(
        `[planning] ${key} change failed:`,
        err instanceof Error ? err.message : err,
      );
      await getDb()
        .then((db) => failRevision(db, id, jobId, friendlyPlanError(err)))
        .catch(() => {});
    } finally {
      running.delete(key);
    }
  })();
}
