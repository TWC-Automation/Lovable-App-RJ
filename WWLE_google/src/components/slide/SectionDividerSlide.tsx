import { WONDERFUL_HEART_PATH } from "@/components/brand/hero-heart";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { confidentialCopyrightLine } from "./SlideChrome";

/** Brand-green gradient (with a faint Wonderful heart) used as each pillar's backdrop. */
function pillarBackground(from: string, to: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
    `<rect width="1920" height="1080" fill="url(#g)"/>` +
    `<svg x="1180" y="330" width="900" height="857" viewBox="23.9 3.15 5.2 4.95">` +
    `<path d="${WONDERFUL_HEART_PATH}" fill="#ffffff" fill-opacity="0.08" fill-rule="evenodd"/></svg></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Backdrop per pillar, keyed by the category name rendered on the slide. */
const PILLAR_BACKGROUNDS: Record<string, string> = {
  "Safety, Health & Wellness": pillarBackground("#046A38", "#64A70B"),
  "Our People": pillarBackground("#0b3d2a", "#0b7a3c"),
  "Our Customers": pillarBackground("#12503a", "#3f8f2e"),
  "Continuous Improvement": pillarBackground("#064e3b", "#2f855a"),
  Philanthropy: pillarBackground("#14532d", "#84b81a"),
};
const FALLBACK_BACKGROUND = pillarBackground("#046A38", "#64A70B");

/** Preloadable list of every divider background (used by the PDF export). */
export const DIVIDER_BACKGROUND_URLS = Object.values(PILLAR_BACKGROUNDS);

interface Props {
  sectionName: string;
  quarter: string;
}

export function SectionDividerSlide({ sectionName, quarter }: Props) {
  const background = PILLAR_BACKGROUNDS[sectionName] ?? FALLBACK_BACKGROUND;

  return (
    <div
      className="relative overflow-hidden bg-black"
      style={{
        width: 1920,
        height: 1080,
        fontFamily: "var(--font-sans)",
        backgroundImage: `url("${background}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Scrim keeps the white title legible over busy photography. */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.52) 42%, rgba(0,0,0,0.52) 66%, rgba(0,0,0,0.22) 100%)",
        }}
      />

      <div
        className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center text-center"
        style={{ top: 430, width: 1760 }}
      >
        <h1
          className="font-black uppercase leading-[1] text-white"
          style={{ fontSize: 132, letterSpacing: "-0.02em", textWrap: "balance" }}
        >
          {sectionName}
        </h1>
        <div className="mt-12">
          <BrandLogo variant="oneline-reverse" height={30} />
        </div>
      </div>

      <span
        className="absolute left-0 right-0 text-center font-semibold text-white/70"
        style={{ bottom: 32, fontSize: 20 }}
      >
        {confidentialCopyrightLine(quarter)}
      </span>
    </div>
  );
}

/** Returns "Q{n} {year}" for the given date (defaults to now). */
export function currentQuarterLabel(d: Date = new Date()): string {
  const q = Math.floor(d.getMonth() / 3) + 1;
  return `Q${q} ${d.getFullYear()}`;
}
