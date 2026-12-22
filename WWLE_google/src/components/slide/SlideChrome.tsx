/**
 * Shared slide chrome: the green header bar (logo + "Confidential") and the
 * copyright line. Used by every slide type so the deck stays consistent.
 */
import { BrandLogo } from "@/components/brand/BrandLogo";

/** Height in px of the green header bar on content slides. */
export const HEADER_BAR_HEIGHT = 36;

/** Extracts the year from a quarter label such as "Q3 2026"; falls back to now. */
export function copyrightYear(quarterLabel?: string): number {
  const match = quarterLabel?.match(/(\d{4})\s*$/);
  if (match) return Number(match[1]);
  return new Date().getFullYear();
}

/** "© 2026 The Wonderful Company" for the slide's quarter. */
export function copyrightLine(quarterLabel?: string): string {
  return `\u00A9 ${copyrightYear(quarterLabel)} The Wonderful Company`;
}

/** "Confidential · © 2026 …" single line used on the cover / divider slides. */
export function confidentialCopyrightLine(quarterLabel?: string): string {
  return `CONFIDENTIAL \u00B7 ${copyrightLine(quarterLabel)}`;
}

/** Green top bar carrying the white logo on the left and centered "Confidential". */
export function SlideHeaderBar() {
  return (
    <div
      className="relative flex items-center px-16"
      style={{ height: HEADER_BAR_HEIGHT, background: "#046A38" }}
    >
      <BrandLogo variant="oneline-reverse" height={16} />
      <span
        className="pointer-events-none absolute left-0 right-0 text-center font-bold uppercase"
        style={{ fontSize: 15, letterSpacing: "0.22em", color: "#FFFFFF" }}
      >
        Confidential
      </span>
    </div>
  );
}
