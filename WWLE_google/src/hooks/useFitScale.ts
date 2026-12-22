import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Body font sizes tried in order before falling back to proportional scaling.
 * The ladder reaches above the default 22px ceiling so sparse slides can fill
 * the page instead of leaving white space; each slide caps it via `maxFontSize`.
 */
const DENSITY_STEPS = [34, 32, 30, 28, 26, 24, 22, 21, 20, 19, 18, 17, 16] as const;

const DEFAULT_MAX_FONT_SIZE = 22;

/** Breathing room kept between the body's last row and the footer bar. */
const BOTTOM_GUTTER = 16;

const CONTINUOUS_MIN_FONT_SIZE = 11;

/** Font-size precision (px) of the synchronous fit sweep. */
const SWEEP_TOLERANCE = 0.25;

export interface FitState {
  /** Body font size in px for the current density step. */
  fontSize: number;
  /** Extra proportional shrink applied when the smallest step still overflows. */
  scale: number;
  /** True once the measurement loop has converged. */
  settled: boolean;
  /** Px by which the body still exceeds the space above the footer (<= 0 means it fits). */
  overflow: number;
  /** Height budget measured between the body top and the footer bar. */
  available: number;
}

export interface FitOptions {
  /**
   * Fit by searching for the largest font size that fits (growing as well as
   * shrinking) instead of stepping down a fixed ladder. No CSS transform is
   * applied, so every measurement reflects real reflowed layout.
   */
  continuous?: boolean;
  minFontSize?: number;
  bottomGutter?: number;
}

/**
 * Measures the referenced content against the space left inside a fixed-height
 * slide and adjusts typography until everything fits. Used so no row is ever
 * clipped on a 1920x1080 slide, on screen and during PDF export alike.
 */
export function useFitScale(
  slideHeight: number,
  fallbackFooterHeight: number,
  resetKey: string,
  maxFontSize: number = DEFAULT_MAX_FONT_SIZE,
  options: FitOptions = {},
) {
  const continuous = options.continuous ?? false;
  const minFontSize = options.minFontSize ?? CONTINUOUS_MIN_FONT_SIZE;
  const bottomGutter = options.bottomGutter ?? BOTTOM_GUTTER;
  const steps = DENSITY_STEPS.filter((size) => size <= maxFontSize);
  const largestStep = steps[0] ?? DENSITY_STEPS[DENSITY_STEPS.length - 1];
  const startFontSize = continuous ? maxFontSize : largestStep;
  const slideRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  // Last measured untransformed body height, used to detect late content growth
  // (e.g. a KPI image finishing decode) after the loop already settled.
  const lastLayoutRef = useRef<number | null>(null);
  const sweepingRef = useRef(false);

  const [state, setState] = useState<FitState>({
    fontSize: startFontSize,
    scale: 1,
    settled: false,
    overflow: 0,
    available: 0,
  });

  const stateRef = useRef<FitState>({
    fontSize: startFontSize,
    scale: 1,
    settled: false,
    overflow: 0,
    available: 0,
  });

  /** Writes the next fit state, keeping the ref the search reads in sync. */
  const commit = useCallback((next: FitState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // A new slide starts over from the largest size.
  useEffect(() => {
    lastLayoutRef.current = null;
    commit({ fontSize: startFontSize, scale: 1, settled: false, overflow: 0, available: 0 });
  }, [resetKey, startFontSize, commit]);

  const measure = useCallback(() => {
    const inner = innerRef.current;
    const slide = slideRef.current;
    if (!inner || !slide || sweepingRef.current) return;

    // Where the body actually starts inside the slide: stripe + wrapper padding.
    // getBoundingClientRect is affected by any parent CSS scale, so normalise by it.
    const slideRect = slide.getBoundingClientRect();
    const renderScale = slideRect.height > 0 ? slideRect.height / slideHeight : 1;
    const bodyTop = (inner.getBoundingClientRect().top - slideRect.top) / (renderScale || 1);
    const footerHeight = footerRef.current
      ? footerRef.current.getBoundingClientRect().height / (renderScale || 1)
      : fallbackFooterHeight;

    const available = slideHeight - bodyTop - footerHeight - bottomGutter;
    if (available <= 0) return;

    // scrollHeight is the untransformed layout height; the rendered height includes scale.
    const layout = inner.scrollHeight;
    const previousLayout = lastLayoutRef.current;

    if (continuous) {
      // Measure the whole search synchronously: writing the font size straight
      // to the node and reading scrollHeight back gives real reflowed heights
      // with no intermediate renders, so the result cannot oscillate.
      const prev = stateRef.current;
      // Our own font writes trigger the resize observer; ignore those callbacks.
      sweepingRef.current = true;
      const originalFont = inner.style.fontSize;
      const heightAt = (size: number) => {
        inner.style.fontSize = `${size}px`;
        return inner.scrollHeight;
      };

      let lo = minFontSize;
      let hi = maxFontSize;
      let best = minFontSize;
      let bestHeight = heightAt(minFontSize);
      if (bestHeight <= available + 0.5) {
        // Binary search the largest size that still fits, to 0.25px.
        while (hi - lo > SWEEP_TOLERANCE) {
          const mid = (lo + hi) / 2;
          if (heightAt(mid) <= available + 0.5) {
            lo = mid;
            best = mid;
          } else {
            hi = mid;
          }
        }
        best = Number(Math.max(minFontSize, lo).toFixed(2));
        bestHeight = heightAt(best);
      }

      inner.style.fontSize = originalFont;
      sweepingRef.current = false;
      const overflow = bestHeight - available;
      if (
        prev.settled &&
        Math.abs(prev.fontSize - best) < 0.05 &&
        Math.abs(prev.available - available) < 0.5
      )
        return;
      commit({ fontSize: best, scale: 1, settled: true, overflow, available });
      return;
    }

    // Ladder path: track growth against the previous measurement too.
    lastLayoutRef.current = layout;
    const grew = previousLayout !== null && layout > previousLayout + 0.5;

    setState((prev) => {

      const overflow = layout * prev.scale - available;
      const fits = overflow <= 0.5;
      if (fits) {
        // Content that grew after settling must be re-validated next frame.
        if (
          prev.settled &&
          !grew &&
          Math.abs(prev.overflow - overflow) < 0.5 &&
          Math.abs(prev.available - available) < 0.5
        )
          return prev;
        return { ...prev, settled: !grew, overflow, available };
      }

      const stepIndex = steps.indexOf(prev.fontSize as (typeof DENSITY_STEPS)[number]);
      if (stepIndex >= 0 && stepIndex < steps.length - 1) {
        return { fontSize: steps[stepIndex + 1], scale: 1, settled: false, overflow, available };
      }
      const nextScale = Math.max(0.5, available / layout);
      if (Math.abs(nextScale - prev.scale) < 0.005) {
        return prev.settled && Math.abs(prev.overflow - overflow) < 0.5
          ? prev
          : { ...prev, settled: true, overflow, available };
      }
      return { ...prev, scale: nextScale, settled: false, overflow, available };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideHeight, fallbackFooterHeight, maxFontSize, continuous, minFontSize, bottomGutter, commit]);

  // Keeps the ref aligned when the ladder path updates state via an updater.
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Re-measure after every commit and whenever content resizes (e.g. KPI image load).
  useEffect(() => {
    const raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [measure, state.fontSize, state.scale, state.settled, resetKey]);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(inner);
    return () => ro.disconnect();
  }, [measure]);

  return { slideRef, footerRef, outerRef, innerRef, ...state };
}
