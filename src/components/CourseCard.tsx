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

export default function CourseCard({
  course,
  isFolia,
  status,
  locked,
  denied = false,
  dimmed,
  highlighted,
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

  return (
    <div
      className={[
        "group relative grid min-w-0 transition-opacity duration-200",
        dimmed ? "opacity-30" : "opacity-100",
      ].join(" ")}
    >
      {/* sticker elegido por el usuario para esta materia ya vista */}
      {isCompleted && onOpenStickerPicker && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenStickerPicker(course.code);
          }}
          title={stickerInfo ? `Sticker: ${stickerInfo.label} (clic para cambiar)` : "Elegir un sticker"}
          className={`absolute z-20 flex items-center justify-center transition hover:scale-110 ${
            stickerInfo
              ? "-right-3 -bottom-3 h-[76px] w-[76px] min-[900px]:-right-5"
              : isFolia
                ? "right-1 bottom-1 h-8 w-9 rounded-lg hover:bg-[#d3e3c6] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cobalt"
                : "right-1.5 bottom-1.5 h-8 w-8 rounded-full border border-dashed border-ink/40 bg-cream text-base font-bold text-ink/70 hover:bg-white"
          }`}
        >
          {stickerInfo ? (
            <Image
              src={stickerInfo.src}
              alt={stickerInfo.label}
              width={76}
              height={76}
              unoptimized={isDynamicStickerSrc(stickerInfo.src)}
              className="h-[76px] w-[76px] shrink-0 object-contain drop-shadow-[0_2px_3px_rgba(26,26,26,0.22)]"
              draggable={false}
            />
          ) : isFolia ? (
            <span className="relative block h-6 w-7" aria-hidden="true">
              <Sparkle className="absolute bottom-0 left-0 h-5 w-5 text-[#a87931] [&>path]:stroke-none" />
              <Sparkle className="absolute right-0 top-0 h-3 w-3 text-[#cba049] [&>path]:stroke-none" />
            </span>
          ) : (
            <span aria-hidden="true" className="leading-none">+</span>
          )}
        </button>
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
            : "classic-course-card min-h-[92px] gap-1 rounded-[16px] border-[2px] py-1 pl-3.5 pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
          "transition-all duration-200 outline-none",
          "hover:-translate-y-1 focus-visible:-translate-y-1",
          isFolia ? (highlighted ? "-translate-y-1" : "") : highlighted || isCurrent ? "-translate-y-1 ring-2 ring-cobalt/35" : "",
          isBlocked ? "cursor-not-allowed" : "",
          denied ? "animate-[shake_0.4s_ease-in-out]" : "",
        ].join(" ")}
        style={{
          "--course-state-color": state.bg,
          background: isFolia ? `var(--folia-${visual}-surface)` : state.bg,
          color: isFolia ? "var(--color-ink)" : state.text,
          borderColor: denied
            ? "var(--color-tomato)"
            : isFolia
              ? state.bg
              : "rgba(26, 26, 26, 0.24)",
        } as CSSProperties}
      >
        {/* franja de color por área, bien visible en el borde izquierdo */}
        <span
          aria-hidden="true"
          title={area.label}
          className={`absolute inset-y-0 left-0 ${isFolia ? "w-1" : "w-2"}`}
          style={{ background: area.bg }}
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
            <div className={`flex flex-auto items-center ${isCompleted && stickerInfo ? "pr-14 min-[900px]:pr-12" : ""}`}>
              <span className="min-w-0 font-display text-[20px] font-bold leading-[1.2] break-words">
                {course.name}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center justify-center gap-1 rounded-full bg-cream px-2.5 py-0.5 text-center text-[15px] font-extrabold leading-[1.25] text-ink">
                {isCompleted && <Check className="h-3.5 w-3.5 text-grass" />}
                {isCurrent && <Sparkle className="h-3.5 w-3.5 text-cobalt" />}
                {isBlocked && <Lock className="h-3.5 w-3.5 text-ink" />}
                {state.label}
              </span>
              <span className="inline-flex items-baseline gap-0.5 whitespace-nowrap font-bold leading-[1.25] opacity-90" title={`${course.credits} ${course.credits === 1 ? "crédito" : "créditos"}`}>
                <span className="text-[17px]">{course.credits}</span>
                <span aria-hidden="true" className="text-[13px] font-semibold">cr.</span>
                <span className="sr-only">{course.credits === 1 ? " crédito" : " créditos"}</span>
              </span>
            </div>
          </>
        )}
      </button>
    </div>
  );
}
