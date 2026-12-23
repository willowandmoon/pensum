"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { useApp } from "@/lib/AppContext";
import { AREA_INFO, Course, getVisualStatus, isDynamicStickerSrc, STATUS_INFO, Status } from "@/lib/types";
import { Check, Lock, Sparkle } from "./doodles";

const NEXT_STATUS: Record<Status, Status> = {
  pending: "current",
  current: "completed",
  completed: "pending",
};

const TILT = ["tilt-1", "tilt-2", "tilt-3", "tilt-4"];

export default function CourseCard({
  course,
  isFolia,
  status,
  locked,
  denied = false,
  dimmed,
  highlighted,
  index = 0,
  sticker = null,
  onCycle,
  onHoverChange,
  onOpenStickerPicker,
  cardRef,
}: {
  course: Course;
  isFolia: boolean;
  status: Status;
  locked: boolean;
  denied?: boolean;
  dimmed: boolean;
  highlighted: boolean;
  index?: number;
  sticker?: string | null;
  onCycle: (code: string, next: Status) => void;
  onHoverChange: (code: string | null) => void;
  onOpenStickerPicker?: (code: string) => void;
  cardRef: (el: HTMLButtonElement | null) => void;
}) {
  const { stickersById } = useApp();
  const area = AREA_INFO[course.area];
  const stickerInfo = sticker ? stickersById[sticker] ?? null : null;
  const visual = getVisualStatus(status, locked);
  const state = STATUS_INFO[visual];
  const isCompleted = visual === "completed";
  const isCurrent = visual === "current";
  const isBlocked = visual === "blocked";
  const tilt = TILT[index % TILT.length];

  return (
    <div
      className={[
        "group relative transition-opacity duration-200",
        isFolia ? "grid min-w-0" : `h-full ${tilt}`,
        dimmed ? "opacity-30" : "opacity-100",
      ].join(" ")}
    >
      {/* sticker elegido por el usuario para esta materia ya vista (o botón
          para elegir uno, en vez de la cinta genérica de antes) */}
      {isCompleted && onOpenStickerPicker && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenStickerPicker(course.code);
          }}
          title={stickerInfo ? `Sticker: ${stickerInfo.label} (clic para cambiar)` : "Elegir un sticker"}
          className={`absolute z-20 flex items-center justify-center transition hover:scale-110 ${isFolia ? (stickerInfo ? "-right-3 -bottom-3 h-[76px] w-[76px] min-[900px]:-right-5" : "right-1 bottom-1 h-8 w-9 rounded-lg hover:bg-[#d3e3c6] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cobalt") : "-right-3 -top-3 h-11 w-11 rotate-[12deg] hover:rotate-0"}`}
        >
          {stickerInfo ? (
            <Image
              src={stickerInfo.src}
              alt={stickerInfo.label}
              width={isFolia ? 76 : 44}
              height={isFolia ? 76 : 44}
              unoptimized={isDynamicStickerSrc(stickerInfo.src)}
              className={`${isFolia ? "h-[76px] w-[76px]" : "h-11 w-11"} shrink-0 object-contain drop-shadow-[1px_2px_0_rgba(26,26,26,0.35)]`}
              draggable={false}
            />
          ) : isFolia ? (
            <span className="relative block h-6 w-7" aria-hidden="true">
              <Sparkle className="absolute bottom-0 left-0 h-5 w-5 text-[#a87931] [&>path]:stroke-none" />
              <Sparkle className="absolute right-0 top-0 h-3 w-3 text-[#cba049] [&>path]:stroke-none" />
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-dashed bg-cream text-xs font-bold text-ink/50"
              style={{ borderColor: "var(--color-ink)" }}
            >
              +
            </span>
          )}
        </button>
      )}

      {/* anillo punteado para "este semestre" */}
      {isCurrent && !isFolia && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 z-0 rounded-2xl border-2 border-dashed"
          style={{ borderColor: "var(--color-ink)" }}
        />
      )}

      {/* destello de esquina para "este semestre" (fuera del botón para no
          quedar recortado por el overflow-hidden de la franja de área) */}
      {isCurrent && !isFolia && (
        <Sparkle className="pointer-events-none absolute -right-2 -top-2 z-20 h-4 w-4 text-cobalt drop-shadow" />
      )}

      <button
        ref={cardRef}
        type="button"
        onClick={() => onCycle(course.code, NEXT_STATUS[status])}
        onMouseEnter={() => onHoverChange(course.code)}
        onMouseLeave={() => onHoverChange(null)}
        title={
          isBlocked
            ? `${course.name} · Bloqueada: primero debes ver su prerrequisito`
            : `${course.name} · Clic para cambiar el estado`
        }
        className={[
          "relative z-10 flex w-full flex-col justify-between overflow-hidden text-left",
          isFolia
            ? "folia-course-card min-h-[92px] gap-1 rounded-[16px] border-[3px] py-0.5 pl-3 pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            : "h-full gap-1 rounded-2xl border-[2.5px] py-2.5 pl-4 pr-3",
          "transition-transform duration-200 outline-none",
          "hover:-translate-y-1 hover:rotate-0 focus-visible:-translate-y-1 focus-visible:rotate-0",
          isFolia ? (highlighted ? "-translate-y-1" : "") : highlighted || isCurrent ? "shadow-hard-lg -translate-y-1 rotate-0" : "shadow-hard",
          isBlocked ? (isFolia ? "cursor-not-allowed" : "cursor-not-allowed border-dashed") : "",
          denied ? "animate-[shake_0.4s_ease-in-out]" : "",
        ].join(" ")}
        style={{
          "--course-state-color": state.bg,
          background: isFolia ? `var(--folia-${visual}-surface)` : state.bg,
          color: isFolia ? "var(--color-ink)" : state.text,
          borderColor: denied ? "var(--color-tomato)" : isFolia ? state.bg : state.border,
        } as CSSProperties}
      >
        {/* franja de color por área, bien visible en el borde izquierdo */}
        <span
          aria-hidden="true"
          title={area.label}
          className={`absolute inset-y-0 left-0 ${isFolia ? "w-1" : "w-2.5"}`}
          style={{ background: area.bg, borderRight: isFolia ? undefined : "2px solid var(--color-ink)" }}
        />

        {isFolia ? (
          <>
            <div className={`flex flex-auto items-center ${isCompleted && stickerInfo ? "pr-14 min-[900px]:pr-12" : ""}`}>
              <span className="min-w-0 text-[20px] font-bold leading-[1.2] break-words">
                {course.name}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-center text-[17px] font-bold leading-[1.25]" style={{ background: state.bg, color: state.text }}>
                {state.label}
              </span>
              <span className="inline-flex items-baseline gap-0.5 whitespace-nowrap font-bold leading-[1.25] text-ink/85" title={`${course.credits} ${course.credits === 1 ? "crédito" : "créditos"}`}>
                <span className="text-[17px]">{course.credits}</span>
                <span aria-hidden="true" className="text-[13px] font-semibold">cr.</span>
                <span className="sr-only">{course.credits === 1 ? " crédito" : " créditos"}</span>
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <span className={`font-display text-[13px] font-semibold leading-snug ${isCompleted ? "line-through opacity-70" : ""}`}>
                {course.name}
              </span>
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-cream font-display text-[11px] font-bold text-ink">
                {course.credits}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-cream px-2 py-0.5 font-sans text-[9px] font-extrabold uppercase tracking-wide text-ink">
                {isCompleted && <Check className="h-2.5 w-2.5 text-grass" />}
                {isCurrent && <Sparkle className="h-2.5 w-2.5 text-cobalt" />}
                {isBlocked && <Lock className="h-2.5 w-2.5 text-ink" />}
                {state.label}
              </span>
            </div>
          </>
        )}
      </button>
    </div>
  );
}
