import { describe, expect, it } from "vitest";
import { safeLocalPath, signInUrl } from "./safe-path";

describe("safe paths", () => {
  it("keeps paths on this site and refuses other sites", () => {
    expect(safeLocalPath("/explainers/abc?x=1")).toBe("/explainers/abc?x=1");
    for (const bad of [
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/\t\\evil.com",
      "/\n/evil.com",
      "/%09/evil.com/../..//evil.com",
      "https://evil.com",
      "",
      undefined,
    ])
      expect(safeLocalPath(bad)).toBe("/");
  });
  it("builds the sign-in link", () => {
    expect(signInUrl("/explainers/abc")).toBe(
      "/signin?callbackUrl=%2Fexplainers%2Fabc",
    );
    expect(signInUrl("/")).toBe("/signin");
    expect(signInUrl("//evil.com")).toBe("/signin");
  });
});
