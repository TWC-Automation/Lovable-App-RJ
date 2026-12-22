/**
 * Service layer for the Export menu's "as published from the Builder" files.
 * Both downloads read the frozen snapshot saved when an admin publishes.
 */
import { getPublishedExportBundle } from "@/lib/published-export.functions";
import { fetchPillarInfo, pillarInfoMap } from "@/lib/pillar-info/service";
import { buildDraftSheets, sheetFileName } from "@/lib/template-sheet/build";
import { exportTemplateSheetPdf } from "@/lib/template-sheet/export-pdf";
import { exportSourceImagesPdf } from "@/lib/template-sheet/export-source-images-pdf";
import { buildSourcePages } from "@/lib/template-sheet/source-pages";
import { attachKpiSnips } from "@/lib/kpi-snip";

const NOTHING = "Nothing has been published from the Builder yet.";

async function loadBundle() {
  const bundle = await getPublishedExportBundle();
  if (!bundle || bundle.drafts.length === 0) throw new Error(NOTHING);
  return bundle;
}

export async function downloadPublishedTemplatePdf(): Promise<void> {
  const [bundle, info] = await Promise.all([loadBundle(), fetchPillarInfo()]);
  const sheets = buildDraftSheets(
    bundle.drafts.map((d) => d.draft),
    pillarInfoMap(info),
  );
  const withSnips = await attachKpiSnips(sheets, async (p) => bundle.signedUrls[p] ?? null);
  exportTemplateSheetPdf(
    withSnips,
    sheetFileName(`TWC-WW-${bundle.targetYear}-Published-Template`, "pdf"),
  );
}

export async function downloadPublishedSourceImagesPdf(): Promise<void> {
  const bundle = await loadBundle();
  await exportSourceImagesPdf(
    buildSourcePages(bundle.drafts),
    bundle.signedUrls,
    sheetFileName(`TWC-WW-${bundle.targetYear}-Source-Images`, "pdf"),
  );
}
