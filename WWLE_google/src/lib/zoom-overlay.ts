/** Marker attribute placed on enlarged KPI/section views rendered via portal. */
export const ZOOM_OVERLAY_ATTR = "data-zoom-overlay";

/**
 * Radix "outside" handler: keeps a host dialog open when the interaction
 * happens inside a portaled zoom overlay (e.g. its Close button).
 */
export function preventCloseFromZoomOverlay(event: { target: EventTarget | null; preventDefault: () => void }): void {
  const target = event.target;
  if (target instanceof Element && target.closest(`[${ZOOM_OVERLAY_ATTR}]`)) {
    event.preventDefault();
  }
}
