/**
 * Pure font-size fitting search used by slides that must fill a fixed-height
 * page without clipping. Given the measured layout height at the current font
 * size and the height budget, it returns the next font size to try, growing
 * when there is room left and shrinking when content overflows.
 */

export interface FitBounds {
  /** Largest font size known to fit. */
  lo: number;
  /** Smallest font size known to overflow, or null while unknown. */
  hi: number | null;
}

export interface FitStepInput {
  current: number;
  /** Untransformed content height at `current`. */
  layout: number;
  /** Height budget the content must fit into. */
  available: number;
  bounds: FitBounds;
  min: number;
  max: number;
  /** Convergence tolerance in px of font size. */
  tolerance?: number;
}

export interface FitStepResult {
  fontSize: number;
  bounds: FitBounds;
  settled: boolean;
  /** Px by which content exceeds the budget (<= 0 means it fits). */
  overflow: number;
}

const DEFAULT_TOLERANCE = 0.25;

export function nextFontSize({
  current,
  layout,
  available,
  bounds,
  min,
  max,
  tolerance = DEFAULT_TOLERANCE,
}: FitStepInput): FitStepResult {
  const overflow = layout - available;
  const fits = overflow <= 0.5;

  const lo = fits ? Math.max(bounds.lo, current) : bounds.lo;
  const hi = fits ? bounds.hi : Math.min(bounds.hi ?? current, current);
  const nextBounds: FitBounds = { lo, hi };

  // Nothing left to explore at the edges of the allowed range.
  if (fits && current >= max - tolerance) {
    return { fontSize: max, bounds: nextBounds, settled: true, overflow };
  }
  if (!fits && current <= min + tolerance) {
    return { fontSize: min, bounds: nextBounds, settled: true, overflow };
  }

  // Bracketed and tight enough: settle on the largest size known to fit.
  if (hi !== null && hi - lo <= tolerance) {
    const fontSize = Math.max(min, lo > 0 ? lo : min);
    return { fontSize, bounds: nextBounds, settled: true, overflow };
  }

  const ratio = layout > 0 ? available / layout : 1;
  let candidate = current * ratio;

  if (hi === null) {
    // Only a lower bound so far: step up, but never past the ceiling.
    candidate = Math.min(max, Math.max(candidate, current + tolerance));
  } else {
    const upper = hi - tolerance / 2;
    const lower = lo > 0 ? lo : min;
    if (!(candidate > lower && candidate < upper)) {
      candidate = (lower + upper) / 2;
    }
  }

  const fontSize = Math.min(max, Math.max(min, Number(candidate.toFixed(2))));
  if (Math.abs(fontSize - current) < tolerance) {
    return {
      fontSize: fits ? current : Math.max(min, current - tolerance),
      bounds: nextBounds,
      settled: fits,
      overflow,
    };
  }
  return { fontSize, bounds: nextBounds, settled: false, overflow };
}
