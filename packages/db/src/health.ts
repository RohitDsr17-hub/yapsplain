import { databaseUrl, getDb } from "./client";
import { ensureDatabase } from "./setup";

export type DbHealth =
  | { status: "ok"; ms: number }
  | { status: "not_configured" }
  | { status: "error"; error: string };

// Collections and indexes (unique emails etc.) must exist before the app counts as healthy.
// Setup is remembered once it succeeds, so later checks are a cheap ping.
let setupDone: Promise<void> | undefined;

/** Runs database setup once per process; a failed attempt is retried on the next call. */
export function ensureDatabaseOnce(): Promise<void> {
  if (!setupDone) {
    setupDone = getDb()
      .then((db) => ensureDatabase(db))
      .then(() => undefined)
      .catch((err) => {
        setupDone = undefined;
        throw err;
      });
  }
  return setupDone;
}

/** Pings the database (and finishes setup if it hasn't run yet). Never throws.
 *  The error detail goes to the server log only; the public answer stays generic. */
export async function checkDatabase(): Promise<DbHealth> {
  if (!databaseUrl()) return { status: "not_configured" };
  const start = Date.now();
  try {
    await ensureDatabaseOnce();
    await (await getDb()).command({ ping: 1 });
    return { status: "ok", ms: Date.now() - start };
  } catch (err) {
    console.error(
      "[db] health check failed:",
      err instanceof Error ? err.message : err,
    );
    return { status: "error", error: "database unreachable or not set up" };
  }
}

/** For tests: forget that setup ran. */
export function resetSetupState(): void {
  setupDone = undefined;
}
