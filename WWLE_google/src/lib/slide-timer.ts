export type TimerColor = "green" | "orange" | "red";
export type SlideTimerStyle = "timer" | "light";

/** Green under 2 minutes, orange from 2:00 to 2:59, red from 3:00 on. */
export function timerColor(seconds: number): TimerColor {
  if (seconds < 120) return "green";
  if (seconds < 180) return "orange";
  return "red";
}

export function formatElapsed(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
