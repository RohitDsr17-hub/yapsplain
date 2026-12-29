// Creates the collections and indexes. Safe to run again. Usage: MONGODB_URI=... pnpm db:setup
import { closeClient, databaseName, getDb } from "../src/client";
import { ensureDatabase } from "../src/setup";

try {
  const report = await ensureDatabase(await getDb());
  console.log(
    `Database "${databaseName()}" ready. New collections: ${report.created.join(", ") || "none"}. Indexes checked: ${report.indexes}.`,
  );
} catch (err) {
  console.error("Database setup failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await closeClient();
}
