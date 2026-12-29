/**
 * The Phase 1 pipeline end to end, from the command line:
 *   idea --Gemini--> scene plan --ElevenLabs--> voice + timing --> render input --> MP4
 *
 *   pnpm make-video --idea "How the water cycle works" --voice <voiceId> [--theme dark]
 *   pnpm make-video --plan src/storyboards/water-cycle.json --voice <voiceId>
 *
 * Output goes to out/<slug>/: plan.json, voice/<sceneId>.mp3, alignment/<sceneId>.json,
 * render-input.json, and the MP4. Re-running with --reuse-voice skips scenes already voiced.
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { execFileSync } from "node:child_process";
import { ScenePlan, checkPlan, estimateSeconds } from "@yap/scene-schema";
import { buildRenderInput } from "@yap/timing";
import { planFromIdea } from "@yap/providers";
import { voicePlanToFiles } from "./voice";
// Only the version: the components themselves load fonts and only run inside the renderer.
import { LIBRARY_VERSION } from "@yap/components/src/version";

const { values } = parseArgs({
  options: {
    idea: { type: "string" },
    plan: { type: "string" },
    voice: { type: "string", default: process.env.ELEVENLABS_VOICE_IN_FEMALE },
    theme: { type: "string", default: "light" },
    out: { type: "string", default: "out" },
    speed: { type: "string", default: "1" },
    "reuse-voice": { type: "boolean", default: false },
    "plan-only": { type: "boolean", default: false },
  },
});

let plan: ScenePlan;
if (values.plan) {
  plan = ScenePlan.parse(JSON.parse(fs.readFileSync(values.plan, "utf8")));
} else if (values.idea) {
  console.log("Planning with Gemini...");
  const t0 = Date.now();
  const r = await planFromIdea(values.idea);
  plan = r.plan;
  console.log(`  ${plan.scenes.length} scenes, ~${Math.round(estimateSeconds(plan))} s, ${r.attempts} attempt(s), ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} else throw new Error("Pass --idea or --plan");

const problems = checkPlan(plan);
if (problems.length) console.warn("Storyboard problems:\n- " + problems.join("\n- "));
const slug = plan.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const dir = path.resolve(values.out!, slug);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify(plan, null, 2));
console.log("Plan saved:", path.join(dir, "plan.json"));
if (values["plan-only"]) process.exit(0);

if (!values.voice) throw new Error("Pass --voice <ElevenLabs voice id> or set ELEVENLABS_VOICE_IN_FEMALE");
console.log("Voicing with ElevenLabs...");
const { voices, chars } = await voicePlanToFiles(plan, dir, {
  voiceId: values.voice,
  speed: Number(values.speed),
  reuse: values["reuse-voice"],
  onScene: (done, total) => console.log(`  scene ${done}/${total}`),
});
console.log(`  ElevenLabs characters used this run: ${chars}`);

const input = buildRenderInput(plan, voices, { theme: values.theme as "light" | "dark", libraryVersion: LIBRARY_VERSION });
const total = input.durationInFrames / 30;
console.log(`Total length ${total.toFixed(1)} s${total < 60 || total > 90 ? "  (outside 60 to 90 s!)" : ""}`);
for (const s of input.scenes) for (const w of s.cueWarnings) console.warn(`  cue moved in ${s.scene.id}: ${w}`);
const inputFile = path.join(dir, "render-input.json");
fs.writeFileSync(inputFile, JSON.stringify(input, null, 2));

console.log("Rendering...");
execFileSync("npx", ["tsx", "scripts/render.ts", "--input", inputFile, "--public", path.join(dir, "public"), "--out", dir, "--mp4"], {
  stdio: "inherit",
});
