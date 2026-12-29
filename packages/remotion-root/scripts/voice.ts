import fs from "node:fs";
import path from "node:path";
import type { ScenePlan } from "@yap/scene-schema";
import { alignmentToWords, type CharAlignment, type SceneVoice } from "@yap/timing";
import { voiceScene } from "@yap/providers";

/**
 * Voices every scene with ElevenLabs into <dir>/public/voice/<sceneId>.mp3 (+ alignment JSON).
 * A saved voice is reused only if it was made from the same narration, voice and speed.
 */
export async function voicePlanToFiles(
  plan: ScenePlan,
  dir: string,
  opts: { voiceId: string; speed?: number; reuse?: boolean; onScene?: (done: number, total: number) => void | Promise<void> },
) {
  const speed = opts.speed ?? 1;
  fs.mkdirSync(path.join(dir, "public/voice"), { recursive: true });
  fs.mkdirSync(path.join(dir, "alignment"), { recursive: true });
  const voices: SceneVoice[] = [];
  let chars = 0;
  for (const [i, scene] of plan.scenes.entries()) {
    const mp3 = path.join(dir, "public/voice", `${scene.id}.mp3`);
    const alignFile = path.join(dir, "alignment", `${scene.id}.json`);
    const saved = opts.reuse && fs.existsSync(mp3) && fs.existsSync(alignFile) ? JSON.parse(fs.readFileSync(alignFile, "utf8")) : null;
    const same = saved && saved.text === scene.narration && saved.voiceId === opts.voiceId && Number(saved.speed) === speed;
    let alignment: CharAlignment;
    if (same) alignment = saved.alignment;
    else {
      const r = await voiceScene({
        text: scene.narration,
        voiceId: opts.voiceId,
        previousText: plan.scenes[i - 1]?.narration,
        nextText: plan.scenes[i + 1]?.narration,
        speed,
      });
      fs.writeFileSync(mp3, r.audio);
      fs.writeFileSync(alignFile, JSON.stringify({ text: scene.narration, voiceId: opts.voiceId, speed, alignment: r.alignment }));
      alignment = r.alignment;
      chars += scene.narration.length;
    }
    const seconds = (alignment.character_end_times_seconds.at(-1) ?? 0) + 0.15;
    voices.push({ sceneId: scene.id, words: alignmentToWords(alignment), audioSeconds: seconds, audioSrc: `voice/${scene.id}.mp3` });
    await opts.onScene?.(i + 1, plan.scenes.length);
  }
  return { voices, chars };
}
