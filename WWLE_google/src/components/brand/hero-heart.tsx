/**
 * Large open-centre Wonderful heart for the home header band.
 * The path is copied verbatim from the heart that replaces the "o" in
 * The Wonderful Company logo (won-company-4c-sm.svg); the logo's inner
 * subpath creates the open centre via the even-odd fill rule.
 */
export const WONDERFUL_HEART_PATH =
  "M27.4,3.24s-.04,0-.06,0c-.4.01-.7.24-.86.4-.17-.16-.47-.39-.87-.4-.54-.02-.99.21-1.31.67-.32.49-.44,1.16-.3,1.74.46,1.93,2.41,2.49,2.43,2.5h.04s.03,0,.03,0c.02,0,1.98-.56,2.43-2.5.14-.58.02-1.25-.3-1.74-.3-.44-.73-.67-1.24-.67ZM27.96,5.42c-.25,1.15-1.28,1.6-1.5,1.68-.21-.08-1.24-.52-1.49-1.68-.08-.35-.03-.62.13-.84.08-.1.25-.27.46-.27h.05c.33.03.61.52.69.71l.16.36.15-.37c.08-.18.36-.67.7-.7.18-.02.36.08.51.27.16.21.2.49.13.84Z";

export function HeroHeart() {
  return (
    <svg
      aria-hidden="true"
      viewBox="23.9 3.15 5.2 4.95"
      className="pointer-events-none absolute -right-12 top-[2%] z-0 h-[125%] w-auto opacity-40 md:-right-8"
    >
      <path d={WONDERFUL_HEART_PATH} fill="#046A38" fillRule="evenodd" />
    </svg>
  );
}
