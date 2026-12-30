/**
 * The video maker. Runs next to the web app (its own container on the server), takes queued
 * videos from the database one at a time, and for each: voices every scene (ElevenLabs), times
 * the visuals to the voice, renders the MP4 into VIDEO_DIR, and marks it ready.
 *
 *   MONGODB_URI=... VIDEO_DIR=/data/videos pnpm --filter @yap/remotion-root worker
 */
import fs from "node:fs";
import path from "node:path";
import {
  VOICES,
  claimNextVideo,
  ensureDatabaseOnce,
  failRender,
  failStaleRenders,
  finishRender,
  getDb,
  reportRender,
  requeueVideo,
  type Explainer,
} from "@yap/db";
import { readPlan } from "@yap/scene-schema";
import { buildRenderInput } from "@yap/timing";
// Only the version: the components themselves load fonts and only run inside the renderer.
import { LIBRARY_VERSION } from "@yap/components/src/version";
import { voicePlanToFiles } from "./voice";
import { renderVideo } from "./renderer";

const VIDEO_DIR = path.resolve(process.env.VIDEO_DIR ?? "videos");
const POLL_MS = 5000;
let stopping = false;
/** Touched while the worker is healthy; Docker's health check reads its age. */
const ALIVE_FILE = "/tmp/worker-alive";
const alive = () => {
  try {
    fs.writeFileSync(ALIVE_FILE, String(Date.now()));
  } catch {}
};

function friendly(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("ELEVENLABS_API_KEY"))
    return "Voiceovers aren't switched on for this server yet (the voice key is missing).";
  if (/ElevenLabs (401|402|403)/.test(msg))
    return "The voice service refused the request (check the ElevenLabs plan or key).";
  if (/ElevenLabs/.test(msg))
    return "The voice service is busy. Please try again in a minute.";
  return "Something went wrong while making the video. Please try again.";
}

async function make(e: Explainer) {
  const db = await getDb();
  const id = e._id.toHexString();
  const rel = path.join(e.workspaceId.toHexString(), id);
  const dir = path.join(VIDEO_DIR, rel);
  const read = readPlan(e.plan);
  if (!read.success) throw read.error;
  const plan = read.data;
  const voice = VOICES[e.voice ?? "sarah"];
  const t0 = Date.now();
  // Voice: first 30% of the progress bar. Render: the rest.
  await reportRender(db, e._id, "Recording the voiceover", 0.02).catch(
    () => {},
  );
  const { voices, chars } = await voicePlanToFiles(plan, dir, {
    voiceId: voice.elevenLabsId,
    reuse: true,
    onScene: (done, total) =>
      reportRender(
        db,
        e._id,
        "Recording the voiceover",
        0.3 * (done / total),
      ).catch(() => {}),
  });
  const input = buildRenderInput(plan, voices, {
    theme: e.theme ?? "light",
    libraryVersion: LIBRARY_VERSION,
  });
  fs.writeFileSync(path.join(dir, "render-input.json"), JSON.stringify(input));
  await reportRender(db, e._id, "Animating the scenes", 0.3).catch(() => {});
  const file = path.join(rel, "video.mp4");
  const tmp = path.join(dir, "video.tmp.mp4");
  let last = 0;
  await renderVideo({
    input,
    publicDir: path.join(dir, "public"),
    outFile: tmp,
    onProgress: (p) => {
      if (p - last < 0.02 && p < 1) return;
      last = p;
      reportRender(db, e._id, "Animating the scenes", 0.3 + 0.7 * p).catch(
        () => {},
      );
    },
  });
  fs.renameSync(tmp, path.join(VIDEO_DIR, file));
  const seconds = input.durationInFrames / 30;
  await finishRender(db, e._id, {
    file,
    seconds,
    voice: e.voice ?? "sarah",
    theme: e.theme ?? "light",
  });
  console.log(
    `[worker] ${id} ready: ${seconds.toFixed(1)} s video, ${chars} voice characters, made in ${Math.round((Date.now() - t0) / 1000)} s`,
  );
}

async function loop() {
  await ensureDatabaseOnce();
  const db = await getDb();
  fs.mkdirSync(VIDEO_DIR, { recursive: true });
  console.log(`[worker] ready, videos in ${VIDEO_DIR}`);
  // Anything left "rendering" by a previous run has no live worker; the heartbeat check frees it.
  while (!stopping) {
    alive();
    await failStaleRenders(db).catch(() => {});
    const job = await claimNextVideo(db).catch((err) => {
      console.error(
        "[worker] queue check failed:",
        err instanceof Error ? err.message : err,
      );
      return null;
    });
    if (!job) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      continue;
    }
    // Keep the heartbeat fresh even while one step (like bundling) runs long.
    const beat = setInterval(() => {
      alive();
      db.collection("explainers")
        .updateOne(
          { _id: job._id, status: "rendering" },
          { $set: { renderHeartbeatAt: new Date() } },
        )
        .catch((err) =>
          console.warn(
            "[worker] heartbeat failed:",
            err instanceof Error ? err.message : err,
          ),
        );
    }, 30_000);
    try {
      console.log(`[worker] making ${job._id.toHexString()} "${job.title}"`);
      current = job;
      await make(job);
    } catch (err) {
      if (stopping) break;
      console.error(`[worker] ${job._id.toHexString()} failed:`, err);
      await failRender(db, job._id, friendly(err)).catch(() => {});
    } finally {
      current = null;
      clearInterval(beat);
    }
  }
  process.exit(0);
}

let current: Explainer | null = null;
// On a deploy (SIGTERM), put the video being made back at the front of the queue so the new
// worker starts it again, instead of leaving it failed.
for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.on(sig, () => {
    if (stopping) return;
    stopping = true;
    if (!current) return process.exit(0);
    const id = current._id;
    console.log(
      `[worker] stopping; putting ${id.toHexString()} back in the queue`,
    );
    void getDb()
      .then((db) => requeueVideo(db, id))
      .catch(() => {})
      .finally(() => process.exit(0));
  });
void loop();
