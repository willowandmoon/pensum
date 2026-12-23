"use client";

import PensumApp from "@/components/PensumApp";
import { useApp } from "@/lib/AppContext";
import { AREA_INFO, AREA_ORDER, CAREERS, STATUS_INFO, VisualStatus } from "@/lib/types";

const STATUS_ORDER: VisualStatus[] = ["completed", "current", "available", "blocked"];

export default function Page() {
  const { user, courses, designVersion } = useApp();
  const isFolia = designVersion === "folia";
  const planLabel = CAREERS.find((c) => c.value === user.career)?.planLabel ?? "";
  const areasInUse = AREA_ORDER.filter((area) => courses.some((c) => c.area === area));

  return (
    <div className="mx-auto w-full max-w-[1700px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-ink">Pensum</h1>
            <p className="pensum-plan-label text-xs font-semibold text-ink/60">{planLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_ORDER.map((key, i) => {
              const info = STATUS_INFO[key];
              return (
                <span
                  key={key}
                  className="pensum-status-badge inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-2.5 py-1 text-[11px] font-bold shadow-hard-sm"
                  style={{
                    background: info.bg,
                    color: info.text,
                    transform: isFolia ? "none" : `rotate(${i % 2 === 0 ? -1.5 : 1.5}deg)`,
                  }}
                >
                  {info.label}
                </span>
              );
            })}
          </div>
        </div>
        <div className="pensum-area-legend flex flex-wrap items-center gap-3 text-[11px] font-semibold text-ink/50">
          <span>Área:</span>
          {areasInUse.map((key) => {
            const info = AREA_INFO[key];
            return (
              <span key={key} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-ink"
                  style={{ background: info.bg }}
                />
                {info.label}
              </span>
            );
          })}
        </div>
      </div>
      <PensumApp />
    </div>
  );
}
