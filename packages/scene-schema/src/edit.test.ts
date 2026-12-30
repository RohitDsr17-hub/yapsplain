import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { editScene, readPlan, repairCues } from "./edit";
import { ScenePlan, checkPlan, normalizeWord, wordsOf } from "./plan";

const plan = ScenePlan.parse(
  JSON.parse(
    readFileSync(
      fileURLToPath(
        new URL(
          "../../remotion-root/src/storyboards/water-cycle.json",
          import.meta.url,
        ),
      ),
      "utf8",
    ),
  ),
);

describe("editScene", () => {
  it("keeps cues working after the narration is rewritten", () => {
    const scene = plan.scenes[1]!;
    const r = editScene(plan, scene.id, {
      narration:
        "Completely different words now describe this particular part of nature for everyone watching today.",
    });
    expect(r.problems).toEqual([]);
    const edited = r.plan!.scenes[1]!;
    const words = wordsOf(edited.narration);
    for (const c of edited.cues)
      expect(words).toContain(normalizeWord(c.onWord));
    expect(edited.cues).toHaveLength(scene.cues.length);
    expect(checkPlan(r.plan!, { checkLength: false })).toEqual([]);
  });

  it("leaves cues alone when their word is still spoken", () => {
    const scene = plan.scenes[2]!;
    expect(repairCues(scene.narration, scene.cues)).toEqual(scene.cues);
  });

  it("changes or removes the headline", () => {
    const s = plan.scenes[2]!;
    expect(
      editScene(plan, s.id, {
        narration: s.narration,
        onScreenText: "New headline",
      }).plan!.scenes[2]!.onScreenText,
    ).toBe("New headline");
    expect(
      editScene(plan, s.id, { narration: s.narration, onScreenText: "" }).plan!
        .scenes[2]!.onScreenText,
    ).toBeUndefined();
  });

  it("clearing the headline removes it, and an old stored null still reads", () => {
    const s = plan.scenes.find((x) => x.onScreenText)!;
    const r = editScene(plan, s.id, {
      narration: s.narration,
      onScreenText: "  ",
    });
    const edited = r.plan!.scenes.find((x) => x.id === s.id)!;
    expect("onScreenText" in edited).toBe(false);
    const stored = JSON.parse(
      JSON.stringify({
        ...plan,
        scenes: plan.scenes.map((x) =>
          x.id === s.id ? { ...x, onScreenText: null } : x,
        ),
      }),
    );
    expect(readPlan(stored).success).toBe(true);
  });
  it("an unchanged edit gives back the same storyboard", () => {
    for (const s of plan.scenes)
      expect(
        editScene(plan, s.id, {
          narration: s.narration,
          onScreenText: s.onScreenText ?? "",
        }).plan,
      ).toEqual(plan);
    for (const s of plan.scenes)
      expect(
        JSON.stringify(
          editScene(plan, s.id, {
            narration: s.narration,
            onScreenText: s.onScreenText ?? "",
          }).plan,
        ),
      ).toBe(JSON.stringify(plan));
  });
  it("refuses a narration of only symbols in plain words", () => {
    expect(
      editScene(plan, plan.scenes[1]!.id, { narration: "!!!!! ?????" })
        .problems[0],
    ).toMatch(/needs some words/);
  });
  it("refuses empty or too-long text with a plain message", () => {
    expect(
      editScene(plan, plan.scenes[1]!.id, { narration: "Hi" }).problems[0],
    ).toMatch(/between 5 and 400/);
    expect(
      editScene(plan, plan.scenes[1]!.id, {
        narration: plan.scenes[1]!.narration,
        onScreenText: "x".repeat(41),
      }).problems[0],
    ).toMatch(/40 characters/);
    expect(
      editScene(plan, "nope", { narration: "whatever words" }).problems[0],
    ).toMatch(/no longer exists/);
  });

  it("warns, but allows, a storyboard that becomes too long", () => {
    const long =
      "Water keeps moving around our planet in a never ending loop of change. "
        .repeat(5)
        .trim();
    const r = editScene(plan, plan.scenes[1]!.id, { narration: long });
    expect(r.plan).toBeDefined();
    expect(r.warnings.join(" ")).toMatch(/seconds/);
  });
});

describe("repairCues spreads visuals over the new words", () => {
  const timeline = (narration: string, cues: ReturnType<typeof repairCues>) => {
    const words = wordsOf(narration);
    return cues.map((c) => {
      const w = normalizeWord(c.onWord);
      let seen = 0;
      return words.findIndex((x) => x === w && ++seen === (c.occurrence ?? 1));
    });
  };
  it("puts every cue on its own word, in order, for every scene", () => {
    for (const text of [
      "Rain falls down and it is very wet.",
      "wet very is it and down falls Rain.",
      "the the the the the the the the the the",
    ]) {
      for (const scene of plan.scenes) {
        if (!scene.cues.length) continue;
        const fixed = repairCues(text, scene.cues);
        const pos = timeline(text, fixed);
        expect(pos.every((p) => p >= 0)).toBe(true);
        if (pos.length <= wordsOf(text).length) {
          expect(new Set(pos).size).toBe(pos.length);
          expect([...pos].sort((a, b) => a - b)).toEqual(pos);
        }
      }
    }
  });
  it("never points a cue past the 5th time a word is said", () => {
    const text = "go go go go go go go go go go and then rest";
    for (const scene of plan.scenes) {
      for (const c of repairCues(text, scene.cues))
        expect(c.occurrence ?? 1).toBeLessThanOrEqual(5);
    }
  });
  it("refuses an edit that makes the video far too long", () => {
    let p = plan;
    const long =
      "Water keeps moving around our planet in a never ending loop of change and wonder for us. "
        .repeat(4)
        .trim()
        .slice(0, 400);
    let last;
    for (const s of plan.scenes.slice(1, -1)) {
      last = editScene(p, s.id, { narration: long });
      if (!last.plan) break;
      p = last.plan;
    }
    expect(last!.problems[0]).toMatch(/under 120/);
  });
});
