import { cn } from "@/lib/utils";

type Variant =
  | "horizontal"
  | "stacked"
  | "horizontal-reverse"
  | "stacked-reverse"
  | "oneline-reverse";

/** The Wonderful Company logo (public/brand/wonderful-co-logo.png, 1120 x 128). */
const LOGO_URL = "/brand/wonderful-co-logo.png";
const RATIO = 1120 / 128;

/** "-reverse" variants sit on dark backgrounds: render the logo white. */
const isReverse = (v: Variant) => v.endsWith("-reverse");

interface Props {
  variant?: Variant;
  height?: number;
  className?: string;
}

export function BrandLogo({ variant = "horizontal", height = 32, className }: Props) {
  return (
    <img
      src={LOGO_URL}
      alt="The Wonderful Company"
      height={height}
      width={Math.round(height * RATIO)}
      style={{
        height,
        width: "auto",
        ...(isReverse(variant) ? { filter: "brightness(0) invert(1)" } : {}),
      }}
      className={cn("block select-none", className)}
      draggable={false}
    />
  );
}
