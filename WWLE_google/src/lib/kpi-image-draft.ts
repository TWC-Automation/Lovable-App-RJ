import { createContext } from "react";
import type { KpiImageRow } from "./kpiImages";

export const KpiImageDraftContext = createContext<Record<string, KpiImageRow | null>>({});
