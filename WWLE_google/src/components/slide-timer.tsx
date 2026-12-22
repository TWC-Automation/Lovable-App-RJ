import { useEffect, useRef, useState } from "react";
import { formatElapsed, timerColor, type SlideTimerStyle } from "@/lib/slide-timer";

const BG: Record<ReturnType<typeof timerColor>, string> = {
  green: "bg-timer-green",
  orange: "bg-timer-orange",
  red: "bg-timer-red",
};

/** Per-slide timer; each slide keeps its own elapsed time while the page is open. */
export function SlideTimer({ slideKey, style }: { slideKey: number; style: SlideTimerStyle }) {
  const elapsedBySlide = useRef(new Map<number, number>());
  const [seconds, setSeconds] = useState(() => elapsedBySlide.current.get(slideKey) ?? 0);

  useEffect(() => {
    const map = elapsedBySlide.current;
    setSeconds(map.get(slideKey) ?? 0);
    const id = window.setInterval(() => {
      const next = (map.get(slideKey) ?? 0) + 1;
      map.set(slideKey, next);
      setSeconds(next);
    }, 1000);
    return () => window.clearInterval(id);
  }, [slideKey]);

  const color = BG[timerColor(seconds)];
  return (
    <div
      aria-label={`Time on slide ${formatElapsed(seconds)}`}
      className="pointer-events-none absolute bottom-6 right-6 z-20"
    >
      {style === "light" ? (
        <span className={`block h-8 w-8 rounded-full shadow-lg ring-2 ring-background/70 ${color}`} />
      ) : (
        <span
          className={`block rounded-full px-3 py-1 font-mono text-lg font-bold tabular-nums text-background shadow-lg ${color}`}
        >
          {formatElapsed(seconds)}
        </span>
      )}
    </div>
  );
}
