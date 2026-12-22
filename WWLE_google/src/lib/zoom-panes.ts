import type { SectionZoomId } from "@/components/slide/slideSections";

/** A zoom pane is either the KPI chart or one of the slide text sections. */
export type ZoomPaneId = "kpi" | SectionZoomId;

export const MAX_ZOOM_PANES = 2;

/**
 * Show `pane` alongside the first pane. If it is already shown, nothing changes;
 * if two panes are already shown, the second one is swapped out.
 */
export function addZoomPane(panes: readonly ZoomPaneId[], pane: ZoomPaneId): ZoomPaneId[] {
  if (panes.includes(pane)) return [...panes];
  if (panes.length === 0) return [pane];
  return [...panes.slice(0, MAX_ZOOM_PANES - 1), pane];
}

/** Remove one pane; the overlay closes when no panes remain. */
export function removeZoomPane(panes: readonly ZoomPaneId[], pane: ZoomPaneId): ZoomPaneId[] {
  return panes.filter((p) => p !== pane);
}
