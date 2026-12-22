import { useEffect, useRef, useState, type RefObject } from "react";
import { scrollProgress } from "@/lib/activeSection";

/**
 * Returns how far (0–1) the reader has scrolled through the referenced
 * container, throttled to one measurement per animation frame.
 */
export const useScrollProgress = <T extends HTMLElement>(
  ref: RefObject<T | null>,
): number => {
  const [progress, setProgress] = useState(0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const measure = () => {
      frame.current = null;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const containerTop = rect.top + window.scrollY;
      setProgress(
        scrollProgress(window.scrollY, containerTop, rect.height, window.innerHeight),
      );
    };

    const onScroll = () => {
      if (frame.current !== null) return;
      frame.current = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref]);

  return progress;
};
