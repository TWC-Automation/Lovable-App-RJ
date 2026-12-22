/**
 * Light/dark theme handling for the app shell.
 *
 * The `dark` palette lives in src/styles.css and is activated by the `dark`
 * class on <html>. An inline script in the root head applies the stored choice
 * before hydration so there is no light flash.
 */
export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "wpa-theme";

/** Resolves the effective theme from the stored value and the OS preference. */
export function resolveTheme(stored: string | null, prefersDark: boolean): Theme {
  if (stored === "light" || stored === "dark") return stored;
  return prefersDark ? "dark" : "light";
}

export function readStoredTheme(): string | null {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function prefersDarkMode(): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false;
}

export function currentTheme(): Theme {
  return resolveTheme(readStoredTheme(), prefersDarkMode());
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* storage unavailable — the class is still applied for this session */
  }
}

/** Runs in the document head before hydration; keep it dependency-free. */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var s=localStorage.getItem("${THEME_STORAGE_KEY}");var d=s==="dark"||(s!=="light"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
