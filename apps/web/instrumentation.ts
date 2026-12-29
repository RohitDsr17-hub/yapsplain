// Runs once when the server starts. Sets up the database collections and indexes, retrying in
// the background until it works, so a database that is briefly down at start doesn't leave the
// app without its unique indexes. /api/health reports unhealthy until setup has succeeded.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.MONGODB_URI) return;
  const { ensureDatabaseOnce, failStalePlanning, getDb } = await import("@yap/db");
  const bootedAt = new Date();

  const attempt = async (n: number): Promise<void> => {
    try {
      await ensureDatabaseOnce();
      console.log("[db] ready");
      // Storyboards run inside this server, so any left "planning" from before it started were
      // interrupted. Mark them failed (the person gets a Try again button), then keep sweeping
      // for any that get stuck.
      const db = await getDb();
      const interrupted = await failStalePlanning(db, bootedAt);
      if (interrupted) console.log(`[planning] marked ${interrupted} interrupted storyboard(s) as failed`);
      setInterval(() => void failStalePlanning(db).catch(() => {}), 5 * 60 * 1000).unref?.();
    } catch (err) {
      const wait = Math.min(60, 2 ** n) * 1000;
      console.error(`[db] setup failed (attempt ${n + 1}), retrying in ${wait / 1000}s:`, err instanceof Error ? err.message : err);
      setTimeout(() => void attempt(n + 1), wait).unref?.();
    }
  };
  void attempt(0);
}
