import { describe, expect, it } from "vitest";
import { resolveTheme } from "@/lib/theme";
import {
  expandCollapsed,
  parseCollapsed,
  serializeCollapsed,
  toggleCollapsed,
} from "@/lib/homeCollapse";

describe("resolveTheme", () => {
  it("honours an explicit stored choice", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("falls back to the OS preference", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
    expect(resolveTheme("bogus", true)).toBe("dark");
  });
});

describe("home collapse state", () => {
  it("round-trips through storage", () => {
    const set = new Set(["a", "b"]);
    expect(parseCollapsed(serializeCollapsed(set))).toEqual(set);
  });

  it("treats missing or invalid values as fully expanded", () => {
    expect(parseCollapsed(null).size).toBe(0);
    expect(parseCollapsed("not json").size).toBe(0);
    expect(parseCollapsed('{"a":1}').size).toBe(0);
  });

  it("toggles and expands without mutating the input", () => {
    const base = new Set(["a"]);
    expect([...toggleCollapsed(base, "b")]).toEqual(["a", "b"]);
    expect([...toggleCollapsed(base, "a")]).toEqual([]);
    expect([...expandCollapsed(base, "a")]).toEqual([]);
    expect(expandCollapsed(base, "z")).toBe(base);
    expect([...base]).toEqual(["a"]);
  });
});
