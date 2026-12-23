"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AREA_INFO, DAY_LABELS, type Course } from "@/lib/types";
import { timeToMinutes, type PlannerBlock } from "@/lib/planner";

interface PositionedBlock {
  block: PlannerBlock;
  col: number;
  totalCols: number;
}

// Distribuye en subcolumnas los bloques que se cruzan el mismo día para que
// ambos sigan siendo legibles cuando el usuario arma una opción con choques.
function layoutDayBlocks(blocks: PlannerBlock[]): PositionedBlock[] {
  const sorted = [...blocks].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime) ||
      timeToMinutes(b.endTime) - timeToMinutes(a.endTime)
  );
  const clusters: PlannerBlock[][] = [];
  let currentCluster: PlannerBlock[] = [];
  let clusterEnd = -1;

  for (const b of sorted) {
    const start = timeToMinutes(b.startTime);
    const end = timeToMinutes(b.endTime);
    if (currentCluster.length === 0 || start < clusterEnd) {
      currentCluster.push(b);
      if (end > clusterEnd) clusterEnd = end;
    } else {
      clusters.push(currentCluster);
      currentCluster = [b];
      clusterEnd = end;
    }
  }
  if (currentCluster.length) clusters.push(currentCluster);

  const positioned: PositionedBlock[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: Array<{ block: PlannerBlock; col: number }> = [];
    for (const b of cluster) {
      const start = timeToMinutes(b.startTime);
      const end = timeToMinutes(b.endTime);
      let col = colEnds.findIndex((cEnd) => cEnd <= start);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(end);
      } else {
        colEnds[col] = end;
      }
      assigned.push({ block: b, col });
    }
    const totalCols = Math.max(1, colEnds.length);
    for (const item of assigned) {
      positioned.push({ ...item, totalCols });
    }
  }
  return positioned;
}

export default function PlannerGrid({
  blocks,
  courseByCode,
  onSelectCourse,
  isFolia = false,
}: {
  blocks: PlannerBlock[];
  courseByCode: Map<string, Course>;
  onSelectCourse?: (courseCode: string) => void;
  isFolia?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [dayWindowStart, setDayWindowStart] = useState(0);

  const showSunday = useMemo(
    () => blocks.some((b) => b.dayOfWeek === 6),
    [blocks]
  );
  const dayIndices = useMemo(
    () => Array.from({ length: showSunday ? 7 : 6 }, (_, i) => i),
    [showSunday]
  );
  const maxWindowStart = Math.max(0, dayIndices.length - 3);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const { startHour, endHour } = useMemo(() => {
    let minH = 6;
    let maxH = 21;
    for (const b of blocks) {
      minH = Math.min(minH, Math.floor(timeToMinutes(b.startTime) / 60));
      maxH = Math.max(maxH, Math.ceil(timeToMinutes(b.endTime) / 60));
    }
    return { startHour: minH, endHour: Math.max(minH + 1, maxH) };
  }, [blocks]);

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour]
  );

  const byDay = useMemo(() => {
    const map = new Map<number, PositionedBlock[]>();
    for (const d of dayIndices) {
      map.set(d, layoutDayBlocks(blocks.filter((b) => b.dayOfWeek === d)));
    }
    return map;
  }, [blocks, dayIndices]);

  const clampedStart = Math.min(dayWindowStart, maxWindowStart);
  const rowHeight = isFolia ? 44 : 40;

  function scrollToCol(col: number) {
    const el = scrollRef.current;
    if (!el) return;
    const target = Math.min(maxWindowStart, Math.max(0, col));
    const colWidth = (el.scrollWidth - 52) / dayIndices.length;
    if (colWidth <= 0) return;
    el.scrollTo({ left: Math.round(target * colWidth), behavior: "smooth" });
    setDayWindowStart(target);
  }

  function handleScroll(el: HTMLDivElement) {
    if (!isMobile) return;
    const colWidth = (el.scrollWidth - 52) / dayIndices.length;
    if (colWidth <= 0) return;
    const next = Math.min(maxWindowStart, Math.max(0, Math.round(el.scrollLeft / colWidth)));
    setDayWindowStart(next);
  }

  return (
    <div className="min-w-0">
      <div className={isFolia ? "mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#dce3d3] bg-[#f0f3e8] px-2.5 py-1.5 text-xs font-bold md:hidden" : "mb-2 flex items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-cream px-2.5 py-1.5 text-xs font-bold shadow-hard-sm md:hidden"}>
        <button
          type="button"
          aria-label="Ver días anteriores"
          disabled={clampedStart <= 0}
          onClick={() => scrollToCol(clampedStart - 2)}
          className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-ink bg-paper-deep text-sm font-bold disabled:opacity-35"
        >
          ‹
        </button>
        <span className="text-center text-ink">
          {DAY_LABELS[clampedStart]} – {DAY_LABELS[clampedStart + 2]}
          <span className="ml-1.5 font-semibold text-ink/55">· desliza</span>
        </span>
        <button
          type="button"
          aria-label="Ver días siguientes"
          disabled={clampedStart >= maxWindowStart}
          onClick={() => scrollToCol(clampedStart + 2)}
          className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-ink bg-paper-deep text-sm font-bold disabled:opacity-35"
        >
          ›
        </button>
      </div>

      <div className={isFolia ? "rounded-[22px] border border-[#deded0] bg-[#fdf9f2] p-2.5 sm:p-4" : "rounded-2xl border border-[#d9caa8] bg-cream p-2.5 shadow-hard sm:p-4"}>
        <div
          ref={scrollRef}
          onScroll={(e) => handleScroll(e.currentTarget)}
          className="max-h-[65vh] overflow-auto snap-x snap-proximity scroll-pl-[52px] md:snap-none md:scroll-pl-0"
        >
          <div
            className="grid md:min-w-[660px]"
            style={{
              width: isMobile
                ? `calc(52px + (100% - 52px) * ${dayIndices.length / 3})`
                : "100%",
              gridTemplateColumns: `52px repeat(${dayIndices.length}, minmax(0, 1fr))`,
            }}
          >
            <div className={isFolia ? "sticky top-0 left-0 z-30 bg-[#f0f3e8]" : "sticky top-0 left-0 z-30 bg-paper-deep/80"} />
            {dayIndices.map((day) => {
              const count = (byDay.get(day) ?? []).length;
              return (
                <div
                  key={day}
                  className={isFolia ? "sticky top-0 z-10 snap-start border-b border-[#dce3d3] bg-[#f0f3e8] py-3 text-center text-xs font-extrabold text-[#315c3f]" : "sticky top-0 z-10 snap-start border-b border-[#d9caa8] bg-paper-deep/80 py-2.5 text-center text-xs font-bold text-ink"}
                >
                  <span>{DAY_LABELS[day]}</span>
                  {count === 0 && (
                    <span className="ml-1 rounded-full bg-green-100 px-1.5 py-0.5 text-[9px] font-bold text-green-800">
                      Libre
                    </span>
                  )}
                </div>
              );
            })}

            <div className={isFolia ? "sticky left-0 z-20 bg-[#fdf9f2]" : "sticky left-0 z-20 bg-cream"}>
              {hours.map((h) => (
                <div
                  key={h}
                  style={{ height: rowHeight }}
                    className={isFolia ? "border-t border-[#e3e0d4] pr-1 text-[11px] font-semibold tabular-nums text-[#627567]" : "border-t border-ink/15 pr-1 text-[11px] font-bold tabular-nums text-ink/55"}
                >
                  {String(h).padStart(2, "0")}:00
                </div>
              ))}
            </div>

            {dayIndices.map((day) => {
              const positioned = byDay.get(day) ?? [];
              return (
                <div key={day} className={isFolia ? "relative border-l border-[#e3e0d4]" : "relative border-l border-ink/15"}>
                  {hours.map((h) => (
                    <div
                      key={h}
                      style={{ height: rowHeight }}
                      className={isFolia ? "border-t border-[#e3e0d4]" : "border-t border-ink/15"}
                    />
                  ))}
                  {positioned.map(({ block, col, totalCols }, idx) => {
                    const course = courseByCode.get(block.courseCode);
                    const area = course ? AREA_INFO[course.area] : null;
                    const start = timeToMinutes(block.startTime);
                    const end = timeToMinutes(block.endTime);
                    const top = ((start / 60) - startHour) * rowHeight;
                    const height = Math.max(24, ((end - start) / 60) * rowHeight);
                    const widthPct = 100 / totalCols;
                    const leftPct = col * widthPct;
                    return (
                      <button
                        key={`${block.courseCode}-${block.groupId}-${idx}`}
                        type="button"
                        onClick={() => onSelectCourse?.(block.courseCode)}
                        title={`${course?.name ?? block.courseCode} · ${block.groupLabel}${block.note ? ` · ${block.note}` : ""} (${block.startTime}–${block.endTime})`}
                        className={[
                          isFolia ? "absolute overflow-hidden rounded-lg border border-l-[3px] px-1.5 py-1 text-left text-[12px] font-bold leading-tight transition hover:z-20 hover:brightness-95" : "absolute overflow-hidden rounded-xl border border-ink/20 px-1.5 py-1 text-left text-[11px] font-bold leading-tight transition hover:z-20 hover:brightness-95",
                          block.hasConflict
                            ? "border-dashed border-red-700 bg-red-100 text-red-950 ring-1 ring-red-600"
                            : "",
                        ].join(" ")}
                        style={{
                          top: top + 1,
                          height: height - 2,
                          left: `calc(${leftPct}% + 2px)`,
                          width: `calc(${widthPct}% - 4px)`,
                          backgroundColor: block.hasConflict
                            ? undefined
                            : isFolia
                              ? `color-mix(in srgb, ${area?.bg ?? "var(--color-cobalt)"} 18%, #fffdf7)`
                              : area?.bg ?? "var(--color-cobalt)",
                          borderColor: isFolia && !block.hasConflict ? area?.bg ?? "var(--color-cobalt)" : undefined,
                          color: block.hasConflict ? undefined : isFolia ? "var(--color-ink)" : area?.text ?? "var(--color-cream)",
                        }}
                      >
                        {block.hasConflict && (
                          <span className="mb-0.5 inline-block rounded bg-red-700 px-1 text-[9px] font-extrabold uppercase text-white">
                            Cruce
                          </span>
                        )}
                        <span className="block truncate">{course?.name ?? block.courseCode}</span>
                        <span className="block truncate text-[10px] opacity-85">
                          {block.groupLabel}
                          {block.note ? ` · ${block.note}` : ""}
                        </span>
                        <span className="block text-[10px] tabular-nums opacity-80">
                          {block.startTime}–{block.endTime}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
