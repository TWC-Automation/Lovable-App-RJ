import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "wpa.ownerFilter";

export function useOwnerFilter(): [string | null, (owner: string | null) => void] {
  const [owner, setOwner] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (owner) window.localStorage.setItem(STORAGE_KEY, owner);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [owner]);

  const update = useCallback((next: string | null) => {
    setOwner(next);
  }, []);

  return [owner, update];
}
