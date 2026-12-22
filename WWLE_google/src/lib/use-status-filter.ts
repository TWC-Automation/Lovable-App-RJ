import { useCallback, useEffect, useState } from "react";
import { ALL_STATUSES, type Status } from "@/components/status/StatusIcon";

export const STATUS_FILTER_STORAGE_KEY = "wpa.statusFilter";

/** Accepts only known status ids; anything else means "no filter". */
export function parseStatusFilter(raw: string | null): Status | null {
  if (!raw) return null;
  return (ALL_STATUSES as string[]).includes(raw) ? (raw as Status) : null;
}

export function useStatusFilter(): [Status | null, (next: Status | null) => void] {
  const [status, setStatus] = useState<Status | null>(null);

  // Read after mount: localStorage is not available during SSR.
  useEffect(() => {
    try {
      setStatus(parseStatusFilter(window.localStorage.getItem(STATUS_FILTER_STORAGE_KEY)));
    } catch {
      /* storage unavailable — stay unfiltered */
    }
  }, []);

  const update = useCallback((next: Status | null) => {
    setStatus(next);
    try {
      if (next) window.localStorage.setItem(STATUS_FILTER_STORAGE_KEY, next);
      else window.localStorage.removeItem(STATUS_FILTER_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  return [status, update];
}
