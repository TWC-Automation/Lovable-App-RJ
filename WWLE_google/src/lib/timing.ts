/**
 * Timing values (Methods `timing`, Next Actions `due`) are stored as plain
 * strings so legacy free-text entries like "Ongoing" or "Q4" keep working.
 * These helpers convert between that string and a real Date for the editor's
 * date picker; anything that is not a recognizable date parses to null and is
 * treated as free text.
 */

/** Canonical display format for a picked date: M/D, e.g. `6/30`. */
export function formatTiming(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function makeDate(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  // Rejects overflow like 2/30 silently rolling into March.
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

/**
 * Parses `M/D`, `M/D/YY`, `M/D/YYYY` or `YYYY-MM-DD` into a local Date.
 * A bare `M/D` resolves against `referenceYear` (defaults to the current year).
 */
export function parseTiming(
  value: string,
  referenceYear: number = new Date().getFullYear(),
): Date | null {
  const text = value.trim();
  if (text.length === 0) return null;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) return makeDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const slash = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(text);
  if (!slash) return null;
  const month = Number(slash[1]);
  const day = Number(slash[2]);
  const rawYear = slash[3];
  const year =
    rawYear === undefined
      ? referenceYear
      : rawYear.length === 2
        ? 2000 + Number(rawYear)
        : Number(rawYear);
  return makeDate(year, month, day);
}

/** True when the stored value is free text rather than a date. */
export function isFreeTextTiming(value: string): boolean {
  return value.trim().length > 0 && parseTiming(value) === null;
}
