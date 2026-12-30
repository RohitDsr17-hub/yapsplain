import { describe, expect, it } from "vitest";
import { planJsonSchema } from "./gemini";

describe("planJsonSchema", () => {
  it("has no limits or long enums that make Gemini refuse it", () => {
    const text = JSON.stringify(planJsonSchema());
    for (const k of ["maxLength", "minItems", "maximum", "pattern"])
      expect(text).not.toContain(`"${k}"`);
    expect(text).not.toContain('"Drop"'); // icon names are listed in the prompt, not the schema
    expect(text).toContain('"narration"');
  });
});
