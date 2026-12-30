import fs from "node:fs";
import path from "node:path";
import { ObjectId } from "mongodb";
import { getDb, getExplainer } from "@yap/db";
import { auth } from "@/auth";

const VIDEO_DIR = path.resolve(process.env.VIDEO_DIR ?? "videos");

/** A web stream over part of a file that stops quietly when the viewer closes the video. */
function fileStream(file: string, signal: AbortSignal, range?: { start: number; end: number }) {
  const node = fs.createReadStream(file, range);
  let closed = false;
  const stop = () => {
    closed = true;
    node.destroy();
  };
  signal.addEventListener("abort", stop, { once: true });
  return new ReadableStream<Uint8Array>({
    start(controller) {
      node.on("data", (chunk) => {
        if (closed) return;
        controller.enqueue(new Uint8Array(chunk as Buffer));
        if ((controller.desiredSize ?? 1) <= 0) node.pause();
      });
      node.on("end", () => {
        if (!closed) {
          closed = true;
          controller.close();
        }
      });
      node.on("error", (err) => {
        if (!closed) {
          closed = true;
          controller.error(err);
        }
      });
    },
    pull() {
      node.resume();
    },
    cancel: stop,
  });
}

/** Streams the finished MP4 to its owner only. Supports seeking (Range) and ?download=1. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.workspaceId) return new Response("Sign in first", { status: 401 });
  const { id } = await params;
  const e = await getExplainer(await getDb(), new ObjectId(session.user.workspaceId), id);
  // The last finished video stays available while a remake is running or after one fails.
  if (!e?.videoFile) return new Response("Not found", { status: 404 });
  const file = path.resolve(VIDEO_DIR, e.videoFile);
  if (!file.startsWith(VIDEO_DIR + path.sep) || !fs.existsSync(file)) return new Response("Not found", { status: 404 });

  const size = fs.statSync(file).size;
  const name = `${e.title.replace(/[^\w\- ]+/g, "").trim().slice(0, 60) || "explainer"}.mp4`;
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    // The page links to ?v=<finished time>, so a remade video gets a new URL and can be cached.
    "Cache-Control": new URL(req.url).searchParams.has("v") ? "private, max-age=86400, immutable" : "private, no-cache",
  };
  if (new URL(req.url).searchParams.has("download")) headers["Content-Disposition"] = `attachment; filename="${name}"`;

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new Response(fileStream(file, req.signal, { start, end }), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(fileStream(file, req.signal), { headers: { ...headers, "Content-Length": String(size) } });
}
