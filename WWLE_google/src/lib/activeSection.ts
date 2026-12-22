/** Helpers for the home page pillar menu scroll indicators. */

export interface SectionIntersection {
  id: string;
  isIntersecting: boolean;
  /** Distance of the section top from the viewport top, in px. */
  top: number;
}

/**
 * Picks the section that best represents the reader's position: the topmost
 * intersecting section in document order. Returns null when none intersect.
 */
export const pickActiveSectionId = (
  entries: readonly SectionIntersection[],
  orderedIds: readonly string[],
): string | null => {
  const visible = entries.filter((e) => e.isIntersecting && orderedIds.includes(e.id));
  if (visible.length === 0) return null;
  const sorted = [...visible].sort((a, b) => {
    if (a.top !== b.top) return a.top - b.top;
    return orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id);
  });
  return sorted[0]?.id ?? null;
};

/**
 * Fraction (0–1) of the tracked container the reader has scrolled through.
 * `containerTop` is the container's offset from the top of the document.
 */
export const scrollProgress = (
  scrollTop: number,
  containerTop: number,
  containerHeight: number,
  viewportHeight: number,
): number => {
  const scrollable = containerHeight - viewportHeight;
  if (scrollable <= 0) return scrollTop >= containerTop ? 1 : 0;
  const ratio = (scrollTop - containerTop) / scrollable;
  return Math.min(1, Math.max(0, ratio));
};
