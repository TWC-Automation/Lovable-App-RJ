import { fetchInitiatives } from "@/lib/initiatives/service";
import { fetchPillarInfo, pillarInfoMap } from "@/lib/pillar-info/service";
import { buildPillarSheets, type PillarSheet } from "@/lib/template-sheet/build";

/** File name stem shared by every "current initiatives" template download. */
export const CURRENT_TEMPLATE_BASE_NAME = "TWC-WW-Planning-Template";

/** Builds the template sheets for the live (current quarter) initiatives. */
export async function getCurrentTemplateSheets(): Promise<PillarSheet[]> {
  const [initiatives, info] = await Promise.all([fetchInitiatives(), fetchPillarInfo()]);
  return buildPillarSheets(initiatives, pillarInfoMap(info));
}
