import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { tokens, tokensToCss } from "./index";

describe("brand tokens", () => {
  it("light and dark themes define the same colour roles", () => {
    expect(Object.keys(tokens.color.light).sort()).toEqual(Object.keys(tokens.color.dark).sort());
  });

  it("the web app's tokens.css is up to date (run `pnpm brand:css` if this fails)", () => {
    const path = fileURLToPath(new URL("../../../apps/web/app/tokens.css", import.meta.url));
    expect(readFileSync(path, "utf8")).toBe(tokensToCss());
  });
});
