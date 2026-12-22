import { queryOptions, useQuery } from "@tanstack/react-query";
import { getAppStateRow, updateAppSettings } from "@/lib/data.functions";
import type { SlideTimerStyle } from "@/lib/slide-timer";

export interface AppState {
  currentQuarter: number;
  currentYear: number;
  /** Admin setting: include Pillar Scorecard slides in Present mode and PDF export. */
  includePillarScorecards: boolean;
  slideTimerEnabled: boolean;
  slideTimerStyle: SlideTimerStyle;
}

export async function fetchAppState(): Promise<AppState> {
  const data = await getAppStateRow();
  if (!data) {
    return {
      currentQuarter: 1,
      currentYear: new Date().getFullYear(),
      includePillarScorecards: true,
      slideTimerEnabled: false,
      slideTimerStyle: "timer",
    };
  }
  return {
    currentQuarter: data.current_quarter,
    currentYear: data.current_year,
    includePillarScorecards: data.include_pillar_scorecards,
    slideTimerEnabled: data.slide_timer_enabled,
    slideTimerStyle: data.slide_timer_style === "light" ? "light" : "timer",
  };
}

export const appStateQueryOptions = () =>
  queryOptions({ queryKey: ["app_state"], queryFn: fetchAppState });

export function useAppState() {
  return useQuery(appStateQueryOptions());
}

/** Admin-only (enforced server-side): toggle Pillar Scorecard slides on or off. */
export async function setIncludePillarScorecards(include: boolean): Promise<void> {
  await updateAppSettings({ data: { include_pillar_scorecards: include } });
}

/** Admin-only (enforced server-side): slide timer in Present mode. */
export async function setSlideTimerSettings(settings: {
  enabled?: boolean;
  style?: SlideTimerStyle;
}): Promise<void> {
  await updateAppSettings({
    data: {
      ...(settings.enabled !== undefined ? { slide_timer_enabled: settings.enabled } : {}),
      ...(settings.style ? { slide_timer_style: settings.style } : {}),
    },
  });
}

export function formatQuarter(state: AppState | undefined | null): string {
  if (!state) return "";
  return `Q${state.currentQuarter} ${state.currentYear}`;
}
