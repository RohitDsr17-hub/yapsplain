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
import { alignmentToWords, buildRenderInput, type CharAlignment, type SceneVoice } from "@yap/timing";
import { planFromIdea, voiceScene } from "@yap/providers";
import { LIBRARY_VERSION } from "@yap/components";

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
fs.mkdirSync(path.join(dir, "public/voice"), { recursive: true });
fs.mkdirSync(path.join(dir, "alignment"), { recursive: true });
fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify(plan, null, 2));
console.log("Plan saved:", path.join(dir, "plan.json"));
if (values["plan-only"]) process.exit(0);

if (!values.voice) throw new Error("Pass --voice <ElevenLabs voice id> or set ELEVENLABS_VOICE_IN_FEMALE");
console.log("Voicing with ElevenLabs...");
const voices: SceneVoice[] = [];
let chars = 0;
for (const [i, scene] of plan.scenes.entries()) {
  const mp3 = path.join(dir, "public/voice", `${scene.id}.mp3`);
  const alignFile = path.join(dir, "alignment", `${scene.id}.json`);
  let alignment: CharAlignment;
  // A saved voice is reused only if it was made from the same narration, voice and speed.
  const saved = values["reuse-voice"] && fs.existsSync(mp3) && fs.existsSync(alignFile)
    ? JSON.parse(fs.readFileSync(alignFile, "utf8"))
    : null;
  const sameVoice = saved && saved.text === scene.narration && saved.voiceId === values.voice && Number(saved.speed) === Number(values.speed);
  if (saved && !sameVoice) console.log(`Scene ${scene.id}: narration, voice or speed changed, so it is voiced again.`);
  if (sameVoice) {
    alignment = saved.alignment;
  } else {
    const r = await voiceScene({
      text: scene.narration,
      voiceId: values.voice,
      previousText: plan.scenes[i - 1]?.narration,
      nextText: plan.scenes[i + 1]?.narration,
      speed: Number(values.speed),
    });
    fs.writeFileSync(mp3, r.audio);
    fs.writeFileSync(
      alignFile,
      JSON.stringify({ text: scene.narration, voiceId: values.voice, speed: Number(values.speed), alignment: r.alignment }),
    );
    alignment = r.alignment;
    chars += scene.narration.length;
  }
  const words = alignmentToWords(alignment);
  const seconds = (alignment.character_end_times_seconds.at(-1) ?? 0) + 0.15;
  voices.push({ sceneId: scene.id, words, audioSeconds: seconds, audioSrc: `voice/${scene.id}.mp3` });
  console.log(`  ${scene.id}: ${seconds.toFixed(1)} s`);
}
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
