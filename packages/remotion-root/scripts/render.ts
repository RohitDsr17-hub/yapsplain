/**
 * Local renderer (RENDERER=local in the design doc). Renders preview stills and/or an MP4
 * of a storyboard using estimated timing (no voice) or a render-input.json from the timing step.
 *
 *   pnpm render -- --plan src/storyboards/water-cycle.json --theme light --stills --mp4
 *   pnpm render -- --input out/render-input.json --mp4
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { RenderInput, ScenePlan, checkPlan } from "@yap/scene-schema";
import { buildPreviewInput } from "@yap/timing";
// Only the version: the components themselves load fonts and only run inside the renderer.
import { LIBRARY_VERSION } from "@yap/components/src/version";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const { values } = parseArgs({
  options: {
    plan: { type: "string" },
    input: { type: "string" },
    theme: { type: "string", default: "light" },
    out: { type: "string", default: "out" },
    stills: { type: "boolean", default: false },
    mp4: { type: "boolean", default: false },
    frames: { type: "string" },
    public: { type: "string" },
  },
});

let input: RenderInput;
if (values.input) {
  input = RenderInput.parse(JSON.parse(fs.readFileSync(values.input, "utf8")));
} else {
  const plan = ScenePlan.parse(JSON.parse(fs.readFileSync(values.plan ?? path.join(root, "src/storyboards/water-cycle.json"), "utf8")));
  const problems = checkPlan(plan);
  if (problems.length) console.warn("Storyboard problems:\n- " + problems.join("\n- "));
  input = buildPreviewInput(plan, { theme: values.theme as "light" | "dark", libraryVersion: LIBRARY_VERSION });
}
const outDir = path.resolve(values.out!);
fs.mkdirSync(outDir, { recursive: true });

// In restricted networks Remotion can't download its own browser; use the installed one.
const browserExecutable = process.env.BROWSER_EXECUTABLE ?? null;
console.log(`Bundling... (${input.scenes.length} scenes, ${(input.durationInFrames / 30).toFixed(1)} s, ${input.theme})`);
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: values.public });
const composition = await selectComposition({ serveUrl, id: "Explainer", inputProps: input as any, browserExecutable });
const slug = `${input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${input.theme}`;

if (values.stills) {
  // One still per scene, late enough that its beats have played.
  const frames = values.frames
    ? values.frames.split(",").map(Number)
    : input.scenes.map((s) => s.startFrame + Math.round(s.durationInFrames * 0.97));
  for (const [i, frame] of frames.entries()) {
    const file = path.join(outDir, `${slug}-${String(i + 1).padStart(2, "0")}.png`);
    await renderStill({ serveUrl, composition, frame, output: file, inputProps: input as any, browserExecutable });
    console.log("still", file);
  }
}
if (values.mp4) {
  const file = path.join(outDir, `${slug}.mp4`);
  await renderMedia({
    serveUrl,
    composition,
    codec: "h264",
    audioCodec: "aac",
    crf: 20,
    outputLocation: file,
    inputProps: input as any,
    concurrency: 4,
    browserExecutable,
    onProgress: ({ progress }) => process.stdout.write(`\rrendering ${(progress * 100).toFixed(0)}%`),
  });
  console.log("\nmp4", file);
}
