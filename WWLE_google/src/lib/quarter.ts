export interface QuarterRef {
  quarter: number;
  year: number;
}

/** The quarter that follows `ref`, rolling the year over after Q4. */
export function nextQuarter(ref: QuarterRef): QuarterRef {
  return ref.quarter >= 4
    ? { quarter: 1, year: ref.year + 1 }
    : { quarter: ref.quarter + 1, year: ref.year };
}

export function quarterLabel(ref: QuarterRef): string {
  return `Q${ref.quarter} ${ref.year}`;
}
