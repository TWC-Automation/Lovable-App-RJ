import { describe, expect, it } from "vitest";
import { pickActiveSectionId, scrollProgress } from "@/lib/activeSection";

const ids = ["a", "b", "c"];

describe("pickActiveSectionId", () => {
  it("returns the topmost intersecting section", () => {
    const active = pickActiveSectionId(
      [
        { id: "c", isIntersecting: true, top: 500 },
        { id: "b", isIntersecting: true, top: 40 },
        { id: "a", isIntersecting: false, top: -900 },
      ],
      ids,
    );
    expect(active).toBe("b");
  });

  it("returns null when nothing intersects", () => {
    expect(
      pickActiveSectionId([{ id: "a", isIntersecting: false, top: -100 }], ids),
    ).toBeNull();
  });

  it("ignores sections outside the tracked list", () => {
    expect(
      pickActiveSectionId([{ id: "zzz", isIntersecting: true, top: 0 }], ids),
    ).toBeNull();
  });
});

describe("scrollProgress", () => {
  it("is 0 above the container", () => {
    expect(scrollProgress(0, 400, 2000, 800)).toBe(0);
  });

  it("is 1 past the container", () => {
    expect(scrollProgress(5000, 400, 2000, 800)).toBe(1);
  });

  it("interpolates inside the container", () => {
    expect(scrollProgress(1000, 400, 2000, 800)).toBeCloseTo(0.5);
  });

  it("treats a container shorter than the viewport as complete once reached", () => {
    expect(scrollProgress(500, 400, 300, 800)).toBe(1);
    expect(scrollProgress(100, 400, 300, 800)).toBe(0);
  });
});
