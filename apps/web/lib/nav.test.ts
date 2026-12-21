import { describe, expect, it } from "vitest";
import { isActive, SIDEBAR, TAB_BAR } from "./nav";

describe("isActive", () => {
  it("matches Home only on the root path", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/calendar", "/")).toBe(false);
  });

  it("matches a section and its sub-pages, not look-alike paths", () => {
    expect(isActive("/settings", "/settings")).toBe(true);
    expect(isActive("/settings/accounts", "/settings")).toBe(true);
    expect(isActive("/settingsx", "/settings")).toBe(false);
  });
});

describe("navigation lists", () => {
  it("phone tab bar has 5 tabs with Create in the centre", () => {
    expect(TAB_BAR).toHaveLength(5);
    expect(TAB_BAR[2].key).toBe("create");
  });

  it("every link is unique within its list", () => {
    for (const list of [SIDEBAR, TAB_BAR]) {
      expect(new Set(list.map((i) => i.href)).size).toBe(list.length);
    }
  });
});
