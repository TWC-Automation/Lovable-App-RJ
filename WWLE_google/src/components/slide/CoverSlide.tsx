import { BrandLogo } from "@/components/brand/BrandLogo";
import { WONDERFUL_HEART_PATH } from "@/components/brand/hero-heart";
import { confidentialCopyrightLine } from "./SlideChrome";

interface Props {
  quarter: string;
}

/** Same dark-to-bright green fade as the home page header. */
const COVER_BACKGROUND =
  "radial-gradient(ellipse at 30% 40%, rgb(255 255 255 / 0.08), transparent 60%), linear-gradient(100deg, #046A38 0%, #0b7a3c 45%, #64A70B 100%)";

/** Opening title page of the deck. */
export function CoverSlide({ quarter }: Props) {
  return (
    <div
      className="relative overflow-hidden"
      style={{ width: 1920, height: 1080, fontFamily: "var(--font-sans)", background: COVER_BACKGROUND }}
    >
      <svg
        aria-hidden="true"
        viewBox="23.9 3.15 5.2 4.95"
        className="pointer-events-none absolute"
        style={{ right: -100, bottom: -220, height: 760, opacity: 0.3 }}
      >
        <path d={WONDERFUL_HEART_PATH} fill="#046A38" fillRule="evenodd" />
      </svg>
      <div className="absolute left-0 right-0 flex flex-col items-center text-center" style={{ top: 250 }}>
        <BrandLogo variant="horizontal-reverse" height={72} />
        <h1
          className="font-black uppercase leading-[1] text-white"
          style={{ marginTop: 50, fontSize: 76, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}
        >
          Wonderful Way Level Enterprise
          <br />
          (WW LE)
        </h1>
        <p
          className="font-extrabold uppercase tracking-[0.2em]"
          style={{ marginTop: 20, fontSize: 32, color: "#64A70B", filter: "brightness(1.5)" }}
        >
          {quarter}
        </p>
      </div>
      <span
        className="absolute left-0 right-0 text-center font-semibold text-white/70"
        style={{ bottom: 28, fontSize: 20 }}
      >
        {confidentialCopyrightLine(quarter)}
      </span>
    </div>
  );
}
