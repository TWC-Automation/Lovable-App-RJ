/**
 * Topic list for the Help page. Ids double as page anchors, so the small
 * question-mark hints inside the editor can link straight to a topic.
 */

export type HelpTopicId =
  | "getting-started"
  | "edit-mode"
  | "formatting"
  | "statuses"
  | "timing"
  | "methods"
  | "next-actions"
  | "current-results"
  | "kpi-chart"
  | "saving"
  | "troubleshooting"
  | "admin-users"
  | "admin-lock"
  | "admin-revert"
  | "admin-builder";

export interface HelpTopicMeta {
  id: HelpTopicId;
  /** Short label used in the side menu. */
  label: string;
  /** True when only site admins should see the topic. */
  adminOnly: boolean;
}

export const HELP_TOPICS: readonly HelpTopicMeta[] = [
  { id: "getting-started", label: "Getting started", adminOnly: false },
  { id: "edit-mode", label: "Turning on editing", adminOnly: false },
  { id: "formatting", label: "Bold, italic, underline", adminOnly: false },
  { id: "statuses", label: "Choosing a status", adminOnly: false },
  { id: "timing", label: "Dates and “Delayed”", adminOnly: false },
  { id: "methods", label: "Methods rows", adminOnly: false },
  { id: "next-actions", label: "Next Actions rows", adminOnly: false },
  { id: "current-results", label: "Current Results bullets", adminOnly: false },
  { id: "kpi-chart", label: "KPI chart pictures", adminOnly: false },
  { id: "saving", label: "Saving your work", adminOnly: false },
  { id: "troubleshooting", label: "If something looks wrong", adminOnly: false },
  { id: "admin-users", label: "Admin · Adding people", adminOnly: true },
  { id: "admin-lock", label: "Admin · Closing a quarter", adminOnly: true },
  { id: "admin-revert", label: "Admin · Going back a quarter", adminOnly: true },
  { id: "admin-builder", label: "Admin · Builder", adminOnly: true },
] as const;

/** The topics a given reader may see, in reading order. */
export const visibleHelpTopics = (isAdmin: boolean): readonly HelpTopicMeta[] =>
  HELP_TOPICS.filter((t) => !t.adminOnly || isAdmin);

/** Anchor ids of the visible topics, for the scroll position indicator. */
export const visibleHelpTopicIds = (isAdmin: boolean): string[] =>
  visibleHelpTopics(isAdmin).map((t) => t.id);
