import { describe, expect, it } from "vitest";
import { HELP_TOPICS, visibleHelpTopicIds, visibleHelpTopics } from "@/lib/help/topics";

describe("help topics", () => {
  it("hides admin topics from regular users", () => {
    const ids = visibleHelpTopicIds(false);
    expect(ids).toContain("edit-mode");
    expect(ids.some((id) => id.startsWith("admin-"))).toBe(false);
  });

  it("shows admin topics to admins, after the shared ones", () => {
    const topics = visibleHelpTopics(true);
    const firstAdmin = topics.findIndex((t) => t.adminOnly);
    expect(firstAdmin).toBeGreaterThan(0);
    expect(topics.slice(firstAdmin).every((t) => t.adminOnly)).toBe(true);
    expect(topics).toHaveLength(HELP_TOPICS.length);
  });

  it("uses unique anchor ids", () => {
    const ids = HELP_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
