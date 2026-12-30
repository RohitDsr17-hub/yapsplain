import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { RenderInput } from "@yap/scene-schema";

/**
 * Where videos are made. "local" renders on this machine (our own server, chosen 30 Dec 2026).
 * Remotion Lambda (the original design) can be added as another implementation of this same
 * function, picked with RENDERER=lambda, without touching the rest of the pipeline.
 */
export interface RenderJob {
  input: RenderInput;
  /** Folder whose files (voice MP3s) the video uses. */
  publicDir: string;
  outFile: string;
  onProgress?: (progress: number) => void;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function renderVideo(job: RenderJob) {
  const renderer = process.env.RENDERER ?? "local";
  if (renderer !== "local")
    throw new Error(`RENDERER=${renderer} is not built yet`);
  const browserExecutable = process.env.BROWSER_EXECUTABLE ?? null;
  const serveUrl = await bundle({
    entryPoint: path.join(root, "src/index.ts"),
    publicDir: job.publicDir,
  });
  try {
    const inputProps = job.input as unknown as Record<string, unknown>;
    const composition = await selectComposition({
      serveUrl,
      id: "Explainer",
      inputProps,
      browserExecutable,
    });
    await renderMedia({
      serveUrl,
      composition,
      codec: "h264",
      audioCodec: "aac",
      crf: 20,
      outputLocation: job.outFile,
      inputProps,
      concurrency: Number(process.env.RENDER_CONCURRENCY ?? 2),
      browserExecutable,
      onProgress: ({ progress }) => job.onProgress?.(progress),
    });
  } finally {
    // Each bundle is a ~60 MB folder in /tmp; remove it so the disk doesn't fill up.
    fs.rmSync(serveUrl, { recursive: true, force: true });
  }
}
