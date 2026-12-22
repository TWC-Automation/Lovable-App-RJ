/**
 * Style collection for the slide-to-image capture used by the PDF export.
 *
 * html-to-image renders a clone of the slide inside an SVG `foreignObject` and
 * relies on copying computed styles onto every cloned node. That copy can come
 * out incomplete, which produces a page with browser-default typography and no
 * layout. Injecting the app's own stylesheet (plus web fonts inlined as data
 * URLs) into the captured subtree makes the class-based styling authoritative
 * again, so a page can no longer be exported unstyled.
 */

/** Same-origin CSS rules of the running app, concatenated once per export. */
export function collectAppCss(): string {
  const parts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList | null = null;
    try {
      rules = sheet.cssRules;
    } catch {
      // Cross-origin sheet (e.g. Google Fonts) — handled by embedWebFontCss().
      continue;
    }
    if (!rules) continue;
    for (const rule of Array.from(rules)) parts.push(rule.cssText);
  }
  return parts.join("\n");
}

/**
 * Computed properties that must NOT be copied onto the cloned nodes.
 *
 * html-to-image copies every computed property, which pins each element's used
 * width/height in pixels. Inside the capture the text is laid out again and any
 * line that needs a hair more room wraps, but the pinned height stays — so the
 * extra line is drawn on top of the element below (leader name over "LEADER",
 * category pill over the initiative title). Leaving these out lets the injected
 * app stylesheet size the boxes exactly as it does on screen.
 */
const SIZE_PROPERTIES = new Set([
  "width",
  "height",
  "min-width",
  "min-height",
  "max-width",
  "max-height",
  "inline-size",
  "block-size",
  "min-inline-size",
  "min-block-size",
  "max-inline-size",
  "max-block-size",
  "contain-intrinsic-size",
  "contain-intrinsic-width",
  "contain-intrinsic-height",
  "contain-intrinsic-inline-size",
  "contain-intrinsic-block-size",
  "flex-basis",
  "perspective-origin",
  "transform-origin",
]);

/** Property list handed to html-to-image so cloned nodes keep their own sizing. */
export function captureStyleProperties(): string[] {
  const computed = window.getComputedStyle(document.documentElement);
  const names: string[] = [];
  for (let i = 0; i < computed.length; i++) {
    const name = computed.item(i);
    if (!SIZE_PROPERTIES.has(name)) names.push(name);
  }
  return names;
}

async function toDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    let binary = "";
    for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]);
    const type = res.headers.get("content-type") ?? "font/woff2";
    return `data:${type};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}

/**
 * Fetches every cross-origin stylesheet referenced by a `<link>` (the web font
 * CSS) and rewrites its `url(...)` references to inline data URLs, so the
 * captured SVG can resolve fonts without a network request.
 */
export async function embedWebFontCss(): Promise<string> {
  const hrefs = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))
    .map((l) => l.href)
    .filter((href) => href && !href.startsWith(window.location.origin));

  const sheets = await Promise.all(
    hrefs.map(async (href) => {
      try {
        const res = await fetch(href, { mode: "cors" });
        return res.ok ? await res.text() : "";
      } catch {
        return "";
      }
    }),
  );

  let css = sheets.join("\n");
  const urls = Array.from(
    new Set(Array.from(css.matchAll(/url\((https:\/\/[^)]+)\)/g)).map((m) => m[1])),
  );
  const resolved = await Promise.all(urls.map((u) => toDataUrl(u.replace(/["']/g, ""))));
  urls.forEach((u, i) => {
    const dataUrl = resolved[i];
    if (dataUrl) css = css.split(u).join(dataUrl);
  });
  return css;
}
