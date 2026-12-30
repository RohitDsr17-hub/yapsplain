import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { editScene, repairCues } from "./edit";
import { ScenePlan, checkPlan, normalizeWord, wordsOf } from "./plan";

const plan = ScenePlan.parse(
  JSON.parse(readFileSync(fileURLToPath(new URL("../../remotion-root/src/storyboards/water-cycle.json", import.meta.url)), "utf8")),
);

describe("editScene", () => {
  it("keeps cues working after the narration is rewritten", () => {
    const scene = plan.scenes[1]!;
    const r = editScene(plan, scene.id, { narration: "Completely different words now describe this particular part of nature for everyone watching today." });
    expect(r.problems).toEqual([]);
    const edited = r.plan!.scenes[1]!;
    const words = wordsOf(edited.narration);
    for (const c of edited.cues) expect(words).toContain(normalizeWord(c.onWord));
    expect(edited.cues).toHaveLength(scene.cues.length);
    expect(checkPlan(r.plan!, { checkLength: false })).toEqual([]);
  });

  it("leaves cues alone when their word is still spoken", () => {
    const scene = plan.scenes[2]!;
    expect(repairCues(scene.narration, scene.cues)).toEqual(scene.cues);
  });

  it("changes or removes the headline", () => {
    const s = plan.scenes[2]!;
    expect(editScene(plan, s.id, { narration: s.narration, onScreenText: "New headline" }).plan!.scenes[2]!.onScreenText).toBe("New headline");
    expect(editScene(plan, s.id, { narration: s.narration, onScreenText: "" }).plan!.scenes[2]!.onScreenText).toBeUndefined();
  });

  it("refuses empty or too-long text with a plain message", () => {
    expect(editScene(plan, plan.scenes[1]!.id, { narration: "Hi" }).problems[0]).toMatch(/between 5 and 400/);
    expect(editScene(plan, plan.scenes[1]!.id, { narration: plan.scenes[1]!.narration, onScreenText: "x".repeat(41) }).problems[0]).toMatch(/40 characters/);
    expect(editScene(plan, "nope", { narration: "whatever words" }).problems[0]).toMatch(/no longer exists/);
  });

  it("warns, but allows, a storyboard that becomes too long", () => {
    const long = "Water keeps moving around our planet in a never ending loop of change. ".repeat(5).trim();
    const r = editScene(plan, plan.scenes[1]!.id, { narration: long });
    expect(r.plan).toBeDefined();
    expect(r.warnings.join(" ")).toMatch(/seconds/);
  });
});
