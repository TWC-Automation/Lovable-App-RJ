import type { Initiative } from "@/lib/initiatives/model";
import { usePillarSummary } from "@/lib/pillarSummary.service";
import { SectionSummarySlide } from "./SectionSummarySlide";

interface Props {
  sectionName: string;
  categoryName: string;
  quarter: string;
  initiatives: Initiative[];
}

/**
 * Interactive wrapper: fetches the AI narrative for a pillar and renders the
 * summary slide. The slide itself stays a pure component so the PDF export can
 * pass a pre-fetched summary.
 */
export function PillarSummarySlide({ sectionName, categoryName, quarter, initiatives }: Props) {
  const { summary, state } = usePillarSummary(categoryName, quarter, initiatives);
  return (
    <SectionSummarySlide
      sectionName={sectionName}
      categoryName={categoryName}
      quarter={quarter}
      initiatives={initiatives}
      summary={summary}
      summaryState={state}
    />
  );
}
