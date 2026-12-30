import { checkDatabase } from "@yap/db";

export const dynamic = "force-dynamic";

// Liveness check for deploys and uptime monitors: is the app up, and can it use the database?
// In production a missing database setting counts as unhealthy, so a misconfigured deploy fails.
export async function GET() {
  const database = await checkDatabase();
  const required = process.env.NODE_ENV === "production" && process.env.ALLOW_NO_DATABASE !== "1";
  const ok = database.status === "ok" || (database.status === "not_configured" && !required);
  return Response.json(
    { ok, service: "yapsplain-web", version: process.env.APP_VERSION ?? "dev", time: new Date().toISOString(), database },
    { status: ok ? 200 : 503 },
  );
}
