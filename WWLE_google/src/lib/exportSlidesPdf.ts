import { createRoot, type Root } from "react-dom/client";
import { createElement } from "react";
import { toJpeg } from "html-to-image";
import { captureStyleProperties, collectAppCss, embedWebFontCss } from "@/lib/exportStyles";
/**
 * Captures a frozen copy of the slide instead of the live React node.
 *
 * The live subtree is owned by React: mutating it mid-capture (to inject CSS)
 * and re-rendering the lane afterwards can leave the captured DOM missing
 * elements — the symptom was pages exported without the green stripe, footer
 * bar and web font. A detached clone is inert, so the capture always sees the
 * exact markup that was measured.
 */
async function captureFrozenClone<T>(
  slide: HTMLElement,
  css: string,
  task: (node: HTMLElement) => Promise<T>,
): Promise<T> {
  const host = createHost();
  const clone = slide.cloneNode(true) as HTMLElement;
  const style = document.createElement("style");
  style.setAttribute("data-export-style", "true");
  style.setAttribute("style", "display:none");
  style.textContent = css;
  // The stylesheet must live INSIDE the captured subtree: html-to-image
  // serialises only the node it is given, so a sibling <style> in the host is
  // dropped and the capture would fall back to copied inline styles alone.
  clone.insertBefore(style, clone.firstChild);
  host.appendChild(clone);
  try {
    // One frame so the clone is laid out before its computed styles are read.
    await nextFrame();
    await waitForImages(host);
    // Replaced elements (KPI charts, status icons, the logo) get no size from the
    // stylesheet alone, so pin their measured box from the laid-out clone.
    pinReplacedElementSizes(clone);
    return await task(clone);
  } finally {
    host.remove();
  }
}

function pinReplacedElementSizes(root: HTMLElement) {
  const nodes = root.querySelectorAll<HTMLElement | SVGElement>("img, svg, canvas, video");
  for (const node of Array.from(nodes)) {
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    node.style.setProperty("width", `${rect.width}px`, "important");
    node.style.setProperty("height", `${rect.height}px`, "important");
  }
}

import { jsPDF } from "jspdf";
import type { Initiative } from "@/lib/initiatives/model";
import { fetchInitiatives } from "@/lib/initiatives/service";
import { buildDeckEntries, type DeckEntry } from "@/lib/slide-deck";
import { fetchAppState } from "@/lib/appState";
import { preloadKpiImages, clearKpiImageCache, cachedKpiImageInputs } from "@/lib/kpiImageCache";
import { CoverSlide } from "@/components/slide/CoverSlide";
import {
  SectionDividerSlide,
  DIVIDER_BACKGROUND_URLS,
} from "@/components/slide/SectionDividerSlide";

import { SectionSummarySlide } from "@/components/slide/SectionSummarySlide";
import type { PillarSummary } from "@/lib/pillar-summary-prompt";
import { fetchPillarSummarySafe } from "@/lib/pillarSummary.service";
import { InitiativeSlide } from "@/components/slide/InitiativeSlide";
import { fetchAllKpiImages, type KpiImageRow } from "@/lib/kpiImages";
import { hasKpiImageOverride, overrideRows } from "@/lib/kpi-image-override";
import {
  PRESENTATION_VERSION,
  presentationImages,
  type PresentationInputs,
} from "@/lib/presentation-inputs";
import { findSavedPresentation, savePresentation } from "@/lib/presentation-storage";

function renderEntry(
  entry: DeckEntry,
  quarter: string,
  total: number,
  initiativesTotal: number,
  slideIndex: number,
  summaries: Map<string, PillarSummary | null>,
) {
  if (entry.kind === "cover") {
    return createElement(CoverSlide, { quarter });
  }
  if (entry.kind === "divider") {
    return createElement(SectionDividerSlide, { sectionName: entry.sectionName, quarter });
  }
  if (entry.kind === "summary") {
    const summary = summaries.get(entry.categoryName) ?? null;
    return createElement(SectionSummarySlide, {
      sectionName: entry.sectionName,
      categoryName: entry.categoryName,
      quarter,
      initiatives: entry.initiatives,
      summary,
      summaryState: summary ? ("ready" as const) : ("error" as const),
    });
  }
  return createElement(InitiativeSlide, {
    initiative: entry.initiative,
    index: entry.initiativeIndex,
    total: initiativesTotal,
    quarterLabel: quarter,
  });
}

async function waitForImages(container: HTMLElement) {
  const imgs = Array.from(container.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      const loaded =
        img.complete && img.naturalWidth > 0
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            });
      // Decoding, not just loading, is what gives the image its final layout size.
      return loaded.then(() => img.decode?.().catch(() => undefined));
    }),
  );
}

/**
 * Slides auto-fit their body by measuring across a few frames. Wait for that to
 * converge so the captured image matches the on-screen layout. The fit state has
 * to hold steady across several consecutive frames: a slide can report "settled"
 * and then grow again when late content changes its height.
 */
async function waitForFit(container: HTMLElement) {
  let stable = 0;
  for (let attempt = 0; attempt < 240; attempt++) {
    const measuring = container.querySelector('[data-slide-fit="measuring"]');
    const overflowing = Array.from(container.querySelectorAll("[data-slide-overflow]")).some(
      (el) => Number(el.getAttribute("data-slide-overflow") ?? "0") > 0,
    );
    stable = measuring || overflowing ? 0 : stable + 1;
    if (stable >= STABLE_FRAMES) return;
    await nextFrame();
  }
}

/** Consecutive frames a slide must report a settled, non-overflowing fit. */
const STABLE_FRAMES = 3;

/**
 * html-to-image clones the node and reads computed styles off the live document,
 * so two captures running at once can each observe the other's in-flight DOM and
 * produce an unstyled snapshot. Renders stay parallel; encoding is serialised.
 */
let captureChain: Promise<unknown> = Promise.resolve();
function withCaptureLock<T>(task: () => Promise<T>): Promise<T> {
  const run = captureChain.then(task, task);
  captureChain = run.catch(() => undefined);
  return run;
}

export interface ExportProgress {
  current: number;
  total: number;
}

export interface ExportOptions {
  quarter: number;
  year: number;
  onProgress?: (p: ExportProgress) => void;
  /** Optional initiatives override (e.g. from an archived snapshot). Falls back to live store. */
  initiatives?: Initiative[];
  /** Archive rows are explicit; null means no recorded images. */
  kpiImages?: KpiImageRow[] | null;
  includeSummaries?: boolean;
  archiveId?: string;
}

/** Slides rendered at once. Kept small so a 1920x1080 capture stays responsive. */
const RENDER_CONCURRENCY = 3;
/** High enough that slide text stays crisp, low enough to encode fast. */
const JPEG_QUALITY = 0.92;

function createHost(): HTMLElement {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-100000px";
  host.style.top = "0";
  host.style.width = "1920px";
  host.style.height = "1080px";
  host.style.pointerEvents = "none";
  host.style.zIndex = "-1";
  document.body.appendChild(host);
  return host;
}

function nextFrame(): Promise<void> {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

/**
 * Waits until React has committed the slide into `host`. With several slides
 * rendering concurrently a fixed frame count is not enough, so poll the DOM.
 */
export function isRequestedExportEntry(
  target: Pick<HTMLElement, "getAttribute"> | null,
  entryId: string,
): boolean {
  return target?.getAttribute("data-export-entry-id") === entryId;
}

async function waitForMount(host: HTMLElement, entryId: string): Promise<HTMLElement> {
  for (let attempt = 0; attempt < 600; attempt++) {
    const target = host.firstElementChild as HTMLElement | null;
    // Reused React roots retain their previous child until the next commit.
    // Wait for this entry's marker so a lane can never recapture its prior slide.
    if (
      target &&
      isRequestedExportEntry(target, entryId) &&
      target.getBoundingClientRect().height > 0
    ) {
      return target;
    }
    await nextFrame();
  }
  throw new Error("Slide failed to render.");
}

/**
 * Downloads the document with an explicit `application/pdf` MIME type and a
 * filename that already ends in `.pdf`. jsPDF's own `save()` hands the OS a
 * bare blob URL, which makes the Windows save dialog offer only
 * "All Files (*.*)".
 */
function downloadPdf(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Serialize exports because the offscreen renderer and chart cache are shared.
let exportChain: Promise<unknown> = Promise.resolve();
export async function exportSlidesToPdf(opts: ExportOptions): Promise<void> {
  const pdf = await getPresentationPdf(opts);
  downloadPdf(pdf, `TWC-WW-LE-Update-Q${opts.quarter}-${opts.year}.pdf`);
}

/** Returns the stored PDF for embedding or downloading; never triggers a download itself. */
export function getPresentationPdf(opts: ExportOptions): Promise<Blob> {
  const run = exportChain.then(async () => {
    try {
      return await generateOrLoadPresentation(opts);
    } finally {
      clearKpiImageCache();
    }
  });
  exportChain = run.catch(() => undefined);
  return run;
}

async function generateOrLoadPresentation(opts: ExportOptions): Promise<Blob> {
  const { quarter: quarterNum, year, onProgress } = opts;
  if (opts.archiveId && !opts.initiatives?.length) {
    throw new Error("No snapshot available for this quarter.");
  }
  const [source, includeSummaries, rows] = await Promise.all([
    opts.initiatives ? Promise.resolve(opts.initiatives) : fetchInitiatives(),
    opts.includeSummaries !== undefined
      ? Promise.resolve(opts.includeSummaries)
      : opts.archiveId
        ? Promise.resolve(true)
        : fetchAppState().then((state) => state.includePillarScorecards),
    opts.kpiImages !== undefined
      ? Promise.resolve(opts.kpiImages ?? [])
      : opts.archiveId
        ? Promise.resolve([])
        : hasKpiImageOverride()
          ? Promise.resolve(overrideRows())
          : fetchAllKpiImages(),
  ]);
  const initiatives: Initiative[] = structuredClone(source);
  const kpiImages = structuredClone(presentationImages(initiatives, rows));
  const inputs: PresentationInputs = {
    ...(opts.archiveId ? { archiveId: opts.archiveId } : {}),
    quarter: quarterNum,
    year,
    templateVersion: PRESENTATION_VERSION,
    includeSummaries,
    initiatives,
    kpiImages,
  };
  const saved = await findSavedPresentation(inputs);
  if (saved) {
    onProgress?.({ current: 1, total: 1 });
    return saved;
  }
  await preloadKpiImages(kpiImages);
  await Promise.all(
    DIVIDER_BACKGROUND_URLS.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );
  const entries = buildDeckEntries(initiatives, { includeSummaries });
  if (entries.length === 0) {
    clearKpiImageCache();
    throw new Error("No slides to export.");
  }

  const quarter = `Q${quarterNum} ${year}`;
  const initiativesTotal = initiatives.length;

  // Generate every pillar narrative up front so each summary slide captures a
  // finished page. A failed generation renders the deterministic fallback.
  const summaryEntries = entries.filter((e) => e.kind === "summary");
  const summaries = new Map<string, PillarSummary | null>();
  // The summary API throttles per user at 1.5 seconds; avoid caching a deck
  // whose summaries fell back just because our own requests raced each other.
  for (const entry of summaryEntries) {
    if (entry.kind !== "summary") continue;
    await new Promise((resolve) => setTimeout(resolve, 1600));
    summaries.set(
      entry.categoryName,
      await fetchPillarSummarySafe(entry.categoryName, quarter, entry.initiatives),
    );
  }

  // A small pool of offscreen 1920x1080 mount points, one React root each.
  const lanes: { host: HTMLElement; root: Root }[] = Array.from(
    { length: Math.min(RENDER_CONCURRENCY, entries.length) },
    () => {
      const host = createHost();
      return { host, root: createRoot(host) };
    },
  );

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [1920, 1080],
    hotfixes: ["px_scaling"],
  });

  try {
    if ("fonts" in document) {
      try {
        // Load the weights the slides actually use, then wait for the font set to
        // idle; otherwise a slide can be captured with a serif fallback.
        await Promise.all(
          ["400", "600", "700", "900"].map((weight) =>
            document.fonts.load(`${weight} 22px "Nunito Sans"`).catch(() => undefined),
          ),
        );
        await document.fonts.ready;
      } catch {
        /* ignore */
      }
    }

    // Stylesheets and web fonts are identical for every slide, so collect them
    // once and inline them into each capture.
    const [fontCss] = await Promise.all([embedWebFontCss()]);
    const captureCss = `${fontCss}\n${collectAppCss()}`;
    const includeStyleProperties = captureStyleProperties();

    const images = new Array<string>(entries.length);
    let completed = 0;
    let nextIndex = 0;

    const renderLane = async (lane: { host: HTMLElement; root: Root }) => {
      while (nextIndex < entries.length) {
        const i = nextIndex;
        nextIndex += 1;
        const entry = entries[i];
        const element = renderEntry(entry, quarter, entries.length, initiativesTotal, i, summaries);

        lane.root.render(
          createElement(
            "div",
            {
              "data-export-entry-id": entry.id,
              className: "h-[1080px] w-[1920px] overflow-hidden",
            },
            element,
          ),
        );
        const target = await waitForMount(lane.host, entry.id);
        await waitForImages(lane.host);
        await waitForFit(lane.host);
        await nextFrame();

        images[i] = await withCaptureLock(() =>
          captureFrozenClone(target, captureCss, (node) =>
            toJpeg(node, {
              width: 1920,
              height: 1080,
              pixelRatio: 1,
              quality: JPEG_QUALITY,
              cacheBust: false,
              // Fonts come from the injected stylesheet as inline data URLs.
              skipFonts: true,
              backgroundColor: "#ffffff",
              // Sizing is left to the injected stylesheet, see captureStyleProperties().
              includeStyleProperties,
            }),
          ),
        );

        completed += 1;
        onProgress?.({ current: completed, total: entries.length });
      }
    };

    await Promise.all(lanes.map((lane) => renderLane(lane)));

    for (let i = 0; i < images.length; i++) {
      if (i > 0) pdf.addPage([1920, 1080], "landscape");
      pdf.addImage(images[i], "JPEG", 0, 0, 1920, 1080, undefined, "FAST");
    }

    const blob = new Blob([pdf.output("arraybuffer")], { type: "application/pdf" });
    const stored = await savePresentation(
      inputs,
      {
        summaries: Object.fromEntries(summaries),
        // Keep the rendered chart bytes even if a live image is later replaced.
        kpiImages: cachedKpiImageInputs(),
      },
      blob,
    );
    return stored;
  } finally {
    for (const lane of lanes) {
      lane.root.unmount();
      lane.host.remove();
    }
    clearKpiImageCache();
  }
}
