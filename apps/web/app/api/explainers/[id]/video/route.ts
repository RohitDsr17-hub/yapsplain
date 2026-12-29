import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { ObjectId } from "mongodb";
import { getDb, getExplainer } from "@yap/db";
import { auth } from "@/auth";

const VIDEO_DIR = path.resolve(process.env.VIDEO_DIR ?? "videos");

/** Streams the finished MP4 to its owner only. Supports seeking (Range) and ?download=1. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.workspaceId) return new Response("Sign in first", { status: 401 });
  const { id } = await params;
  const e = await getExplainer(await getDb(), new ObjectId(session.user.workspaceId), id);
  if (!e || e.status !== "videoReady" || !e.videoFile) return new Response("Not found", { status: 404 });
  const file = path.resolve(VIDEO_DIR, e.videoFile);
  if (!file.startsWith(VIDEO_DIR + path.sep) || !fs.existsSync(file)) return new Response("Not found", { status: 404 });

  const size = fs.statSync(file).size;
  const name = `${e.title.replace(/[^\w\- ]+/g, "").trim().slice(0, 60) || "explainer"}.mp4`;
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  if (new URL(req.url).searchParams.has("download")) headers["Content-Disposition"] = `attachment; filename="${name}"`;

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(Readable.toWeb(fs.createReadStream(file)) as ReadableStream, { headers: { ...headers, "Content-Length": String(size) } });
}
