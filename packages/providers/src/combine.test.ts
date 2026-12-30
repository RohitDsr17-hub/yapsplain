import { describe, expect, it } from "vitest";
import { Brainstorm } from "./brainstorm";
import { combineIdea, tidyBrainstorm } from "./combine";

describe("combineIdea", () => {
  it("adds answers and the angle, replacing an earlier angle or answer to the same question", () => {
    const once = combineIdea(
      "Sky",
      [{ question: "Who is it for?", answer: "Class 6" }],
      { title: "Blue", hook: "Look up." },
    );
    expect(once).toBe(
      "Sky\nWho is it for? Class 6\nAngle: Blue. Open with: Look up.",
    );
    const typed = once + "\nmy own note";
    const twice = combineIdea(
      typed,
      [{ question: "Who is it for?", answer: "Adults" }],
      { title: "Red", hook: "Sunsets." },
    );
    expect(twice).toBe(
      "Sky\nmy own note\nWho is it for? Adults\nAngle: Red. Open with: Sunsets.",
    );
  });
});

describe("tidyBrainstorm", () => {
  it("trims extra or long items and repeats instead of rejecting the answer", () => {
    const raw = {
      questions: [
        {
          question: "Who?",
          options: ["A", "A", "B", "C", "D", "E", "x".repeat(90)],
        },
        { question: "Q2?", options: ["a", "b"] },
        { question: "Q3?", options: ["a", "b"] },
      ],
      angles: [1, 2, 3, 4].map((n) => ({
        title: n === 2 ? "Angle 1" : `Angle ${n}`,
        hook: "h".repeat(300),
      })),
    };
    const r = Brainstorm.parse(tidyBrainstorm(raw));
    expect(r.questions).toHaveLength(2);
    expect(r.questions[0]!.options).toEqual(["A", "B", "C", "D"]);
    expect(r.angles.map((a) => a.title)).toEqual([
      "Angle 1",
      "Angle 3",
      "Angle 4",
    ]);
    expect(r.angles[0]!.hook).toHaveLength(200);
  });
});
