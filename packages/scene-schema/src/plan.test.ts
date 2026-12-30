import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ScenePlan, checkPlan } from "./index";

const load = () =>
  ScenePlan.parse(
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

describe("checkPlan", () => {
  it("accepts the hand-made water cycle storyboard", () => {
    expect(checkPlan(load())).toEqual([]);
  });

  it("flags item cues with no target", () => {
    const plan = load();
    for (const s of plan.scenes)
      for (const c of s.cues)
        if (c.action.startsWith("reveal")) delete c.target;
    expect(checkPlan(plan).some((p) => p.includes("needs a target"))).toBe(
      true,
    );
  });

  it("flags scenes whose items are never revealed", () => {
    const plan = load();
    for (const s of plan.scenes) s.cues = [];
    expect(checkPlan(plan).some((p) => p.includes('has no "reveal'))).toBe(
      true,
    );
  });

  it("flags a storyboard that doesn't start with a title and end with a summary", () => {
    const plan = load();
    plan.scenes.reverse();
    const problems = checkPlan(plan);
    expect(
      problems.some((p) => p.startsWith("The first scene must be a TitleCard")),
    ).toBe(true);
    expect(
      problems.some((p) =>
        p.startsWith("The last scene must be a SummaryCard"),
      ),
    ).toBe(true);
  });
});
