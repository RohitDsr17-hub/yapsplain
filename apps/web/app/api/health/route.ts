// Simple liveness check, used by deploy checks and uptime monitors.
export function GET() {
  return Response.json({ ok: true, service: "yapsplain-web", time: new Date().toISOString() });
}
