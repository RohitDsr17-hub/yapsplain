import { databaseUrl, getDb } from "./client";

export type DbHealth =
  | { status: "ok"; ms: number }
  | { status: "not_configured" }
  | { status: "error"; error: string };

/** Pings the database. Never throws, so the health page always answers. */
export async function checkDatabase(): Promise<DbHealth> {
  if (!databaseUrl()) return { status: "not_configured" };
  const start = Date.now();
  try {
    await (await getDb()).command({ ping: 1 });
    return { status: "ok", ms: Date.now() - start };
  } catch (err) {
    return { status: "error", error: err instanceof Error ? err.message.slice(0, 200) : "unknown error" };
  }
}
