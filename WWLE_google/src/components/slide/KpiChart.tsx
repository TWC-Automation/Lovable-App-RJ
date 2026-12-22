import type { Initiative } from "@/lib/initiatives/model";
import { useKpiImage } from "@/hooks/useKpiImage";

type Kpi = Initiative["kpis"][number];

interface Props {
  kpi: Kpi;
  size?: "slide" | "zoom";
  initiativeSlug?: string;
}

/** Always-on TWC green frame so every chart reads as one framed unit. */
const FRAME_CLASS =
  "rounded-md border border-[#046A38] bg-white transition-colors group-hover:border-2 group-hover:border-[#7CAB2F]";

export function KpiChart({ kpi, size = "slide", initiativeSlug }: Props) {
  const { displayUrl } = useKpiImage(initiativeSlug, kpi.id);
  const imgSrc = displayUrl ?? (kpi.mode === "image" ? kpi.imageUrl : undefined);
  if (imgSrc) {
    // The image is letterboxed inside the frame: nothing is cropped or clipped,
    // whether it is a raw upload or an AI-stylized chart.
    return (
      <div className={`${FRAME_CLASS} ${size === "zoom" ? "p-4" : "p-2"}`}>
        <img
          src={imgSrc}
          alt={kpi.name}
          className={
            size === "zoom"
              ? "mx-auto max-h-[74vh] w-full object-contain"
              : "mx-auto max-h-72 w-full object-contain"
          }
        />
      </div>
    );
  }


  const pts = kpi.series;
  if (pts.length === 0) return <p className="text-neutral-500">No data yet.</p>;

  const w = size === "zoom" ? 1600 : 640;
  const h = size === "zoom" ? 720 : 240;
  const padX = size === "zoom" ? 80 : 40;
  const padY = size === "zoom" ? 60 : 24;
  const actualStroke = size === "zoom" ? 10 : 5;
  const goalStroke = size === "zoom" ? 6 : 3;
  const dotR = size === "zoom" ? 12 : 5;
  const labelFontSize = size === "zoom" ? 28 : 14;

  const max = Math.max(...pts.map((p) => Math.max(p.actual ?? 0, p.goal ?? 0))) * 1.1;
  const stepX = (w - padX * 2) / Math.max(1, pts.length - 1);
  const xy = (v: number | null, i: number) =>
    v == null
      ? null
      : ([padX + i * stepX, h - padY - (v / max) * (h - padY * 2)] as [number, number]);
  const line = (key: "actual" | "goal") =>
    pts
      .map((p, i) => xy(p[key], i))
      .filter((c): c is [number, number] => c !== null)
      .map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${x},${y}`)
      .join(" ");

  return (
    <div className={`w-full ${FRAME_CLASS} ${size === "zoom" ? "p-4" : "p-2"}`}>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <path
          d={line("goal")}
          stroke="#777"
          strokeWidth={goalStroke}
          strokeDasharray={size === "zoom" ? "12 12" : "6 6"}
          fill="none"
        />
        <path d={line("actual")} stroke="#046A38" strokeWidth={actualStroke} fill="none" />
        {pts.map((p, i) => {
          const c = xy(p.actual, i);
          return c ? <circle key={i} cx={c[0]} cy={c[1]} r={dotR} fill="#046A38" /> : null;
        })}
        {pts.map((p, i) => (
          <text
            key={`l${i}`}
            x={padX + i * stepX}
            y={h - (size === "zoom" ? 12 : 4)}
            fontSize={labelFontSize}
            textAnchor="middle"
            fill="#666"
          >
            {p.period}
          </text>
        ))}
      </svg>
      <div
        className={
          size === "zoom"
            ? "mt-4 flex gap-8 text-2xl text-neutral-300"
            : "mt-1 flex gap-4 text-sm text-neutral-600"
        }
      >
        <span className="flex items-center gap-2">
          <span
            className={size === "zoom" ? "h-1.5 w-8 rounded" : "h-1 w-5 rounded"}
            style={{ background: "#046A38" }}
          />{" "}
          Actual ({kpi.unit})
        </span>
        <span className="flex items-center gap-2">
          <span
            className={
              size === "zoom"
                ? "h-px w-8 border-t-[3px] border-dashed border-neutral-400"
                : "h-px w-5 border-t-2 border-dashed border-neutral-500"
            }
          />{" "}
          Goal
        </span>
      </div>
    </div>
  );
}
