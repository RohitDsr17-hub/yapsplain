// Runs once when the server starts. Makes sure the database collections and indexes exist,
// so a fresh database works without a manual setup step.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.MONGODB_URI) return;
  try {
    const { ensureDatabase, getDb } = await import("@yap/db");
    const report = await ensureDatabase(await getDb());
    console.log(`[db] ready; new collections: ${report.created.join(", ") || "none"}`);
  } catch (err) {
    // The app still starts; /api/health reports the database problem.
    console.error("[db] setup failed:", err instanceof Error ? err.message : err);
  }
}
