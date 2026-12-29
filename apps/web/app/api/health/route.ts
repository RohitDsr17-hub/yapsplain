import { checkDatabase } from "@yap/db";

export const dynamic = "force-dynamic";

// Liveness check for the server and uptime monitors: is the app up, and can it reach the database?
export async function GET() {
  const database = await checkDatabase();
  const ok = database.status !== "error";
  return Response.json(
    { ok, service: "yapsplain-web", version: process.env.APP_VERSION ?? "dev", time: new Date().toISOString(), database },
    { status: ok ? 200 : 503 },
  );
}
