import { useEffect, useState } from "react";
import { pickActiveSectionId, type SectionIntersection } from "@/lib/activeSection";

/**
 * Tracks which of the given section ids currently occupies the top region of
 * the viewport. Returns null before any section is in view (e.g. in the hero).
 */
export const useActiveSection = (ids: readonly string[]): string | null => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const key = ids.join("|");

  useEffect(() => {
    const sectionIds = key ? key.split("|") : [];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    if (elements.length === 0) {
      setActiveId(null);
      return;
    }

    const intersecting = new Set<string>();

    // Only meaningful on a scrollable page: while content is still loading the
    // document can be shorter than the viewport, which is not "the bottom".
    const atPageBottom = () => {
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight - window.innerHeight <= 2) return false;
      return window.innerHeight + window.scrollY >= docHeight - 2;
    };

    const recompute = () => {
      if (atPageBottom()) {
        setActiveId(sectionIds[sectionIds.length - 1] ?? null);
        return;
      }
      // Rect positions are read live so they never go stale between callbacks.
      const entries: SectionIntersection[] = elements.map((el) => ({
        id: el.id,
        isIntersecting: intersecting.has(el.id),
        top: el.getBoundingClientRect().top,
      }));
      setActiveId(pickActiveSectionId(entries, sectionIds));
    };

    const observer = new IntersectionObserver(
      (observed) => {
        observed.forEach((entry) => {
          if (entry.isIntersecting) intersecting.add(entry.target.id);
          else intersecting.delete(entry.target.id);
        });
        recompute();
      },
      // Bias the "active" band to the upper third of the viewport.
      { rootMargin: "-72px 0px -65% 0px", threshold: [0, 0.01, 0.25, 0.5, 1] },
    );

    elements.forEach((el) => observer.observe(el));
    window.addEventListener("scroll", recompute, { passive: true });
    window.addEventListener("resize", recompute);
    // Collapsing a pillar or late-arriving data changes section offsets.
    const resizeObserver = new ResizeObserver(recompute);
    elements.forEach((el) => resizeObserver.observe(el));
    recompute();

    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("scroll", recompute);
      window.removeEventListener("resize", recompute);
    };
  }, [key]);

  return activeId;
};
