// Runs once when the server starts. Sets up the database collections and indexes, retrying in
// the background until it works, so a database that is briefly down at start doesn't leave the
// app without its unique indexes. /api/health reports unhealthy until setup has succeeded.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.MONGODB_URI) return;
  const { ensureDatabaseOnce } = await import("@yap/db");

  const attempt = async (n: number): Promise<void> => {
    try {
      await ensureDatabaseOnce();
      console.log("[db] ready");
    } catch (err) {
      const wait = Math.min(60, 2 ** n) * 1000;
      console.error(`[db] setup failed (attempt ${n + 1}), retrying in ${wait / 1000}s:`, err instanceof Error ? err.message : err);
      setTimeout(() => void attempt(n + 1), wait).unref?.();
    }
  };
  void attempt(0);
}
