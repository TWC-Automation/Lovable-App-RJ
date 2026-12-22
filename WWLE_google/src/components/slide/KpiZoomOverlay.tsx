import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { Initiative } from "@/lib/initiatives/model";
import { KpiChart } from "./KpiChart";

interface Props {
  kpi: Initiative["kpis"][number];
  initiativeTitle: string;
  initiativeSlug?: string;
  onClose: () => void;
}

export function KpiZoomOverlay({ kpi, initiativeTitle, initiativeSlug, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" ||
        e.key === "z" ||
        e.key === "Z" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === " "
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape" || e.key === "z" || e.key === "Z") onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      data-zoom-overlay=""
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-[1000] flex items-center justify-center bg-[#0a0a0a]/95 backdrop-blur-sm"
      style={{ animation: "kpi-zoom-fade 180ms ease-out both" }}
    >
      <style>{`
        @keyframes kpi-zoom-fade {
          from { opacity: 0; transform: scale(0.96); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
      <button
        onClick={onClose}
        className="absolute right-6 top-6 flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10"
      >
        <X size={16} /> Close (Esc)
      </button>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-[85vw] max-w-[1800px] flex-col items-center"
      >
        <p className="mb-2 text-base font-bold uppercase tracking-[0.2em] text-[#046A38]">
          {initiativeTitle}
        </p>
        <h2 className="mb-8 text-center text-5xl font-black tracking-tight text-white">
          {kpi.name}
          <span className="ml-3 text-2xl font-semibold text-white/50">({kpi.unit})</span>
        </h2>
        <KpiChart kpi={kpi} size="zoom" initiativeSlug={initiativeSlug} />
      </div>
    </div>,
    document.body,
  );
}
