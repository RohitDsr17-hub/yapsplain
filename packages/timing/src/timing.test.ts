import { describe, expect, it } from "vitest";
import { ScenePlan, checkPlan } from "@yap/scene-schema";
import waterCycle from "../../remotion-root/src/storyboards/water-cycle.json";
import { alignmentToWords, buildCaptions, buildPreviewInput, resolveCues, type CharAlignment } from "./index";

const align = (text: string, secPerChar = 0.05): CharAlignment => {
  const characters = [...text];
  return {
    characters,
    character_start_times_seconds: characters.map((_, i) => i * secPerChar),
    character_end_times_seconds: characters.map((_, i) => (i + 1) * secPerChar),
  };
};

describe("scene plan", () => {
  it("the water cycle storyboard is valid", () => {
    const plan = ScenePlan.parse(waterCycle);
    expect(checkPlan(plan)).toEqual([]);
  });
  it("catches a cue word that is not narrated and a bad action", () => {
    const plan = ScenePlan.parse(waterCycle);
    plan.scenes[1].cues.push({ onWord: "banana", action: "explode" });
    const problems = checkPlan(plan, { checkLength: false });
    expect(problems.some((p) => p.includes("banana"))).toBe(true);
    expect(problems.some((p) => p.includes("explode"))).toBe(true);
  });
});

describe("timing", () => {
  it("turns characters into words with first-start and last-end times", () => {
    const words = alignmentToWords(align("Water evaporates, fast."));
    expect(words.map((w) => w.text)).toEqual(["Water", "evaporates,", "fast."]);
    expect(words[1].norm).toBe("evaporates");
    expect(words[1].start).toBeCloseTo(0.3);
    expect(words[1].end).toBeCloseTo(0.85);
  });

  it("puts each cue within 150 ms of its word (2-frame lead)", () => {
    const plan = ScenePlan.parse(waterCycle);
    const scene = plan.scenes[2];
    const words = alignmentToWords(align(scene.narration));
    const { cues, warnings } = resolveCues(scene, words);
    expect(warnings).toEqual([]);
    for (const c of scene.cues) {
      const word = words.find((w) => w.norm === c.onWord.toLowerCase())!;
      const cue = cues.find((x) => x.action === c.action)!;
      expect(Math.abs(cue.frame / 30 - word.start)).toBeLessThanOrEqual(0.15);
    }
  });

  it("moves a missing cue word to the scene start with a warning", () => {
    const plan = ScenePlan.parse(waterCycle);
    const scene = { ...plan.scenes[2], cues: [{ onWord: "zebra", action: "start" }] };
    const { cues, warnings } = resolveCues(scene as any, alignmentToWords(align(scene.narration)));
    expect(cues[0].frame).toBe(0);
    expect(warnings).toHaveLength(1);
  });

  it("caption phrases are at most 6 words and in order", () => {
    const words = alignmentToWords(align("one two three four five six seven eight. nine ten"));
    const phrases = buildCaptions(words, 0, 10_000);
    expect(phrases.every((p) => p.words.length <= 6)).toBe(true);
    phrases.slice(1).forEach((p, i) => expect(p.startFrame).toBeGreaterThanOrEqual(phrases[i].endFrame));
  });

  it("places scenes back to back", () => {
    const input = buildPreviewInput(ScenePlan.parse(waterCycle), { theme: "light", libraryVersion: "test" });
    input.scenes.slice(1).forEach((s, i) => expect(s.startFrame).toBe(input.scenes[i].startFrame + input.scenes[i].durationInFrames));
    expect(input.durationInFrames).toBe(input.scenes.at(-1)!.startFrame + input.scenes.at(-1)!.durationInFrames);
  });
});
