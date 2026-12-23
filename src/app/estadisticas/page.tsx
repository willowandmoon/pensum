"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useApp } from "@/lib/AppContext";
import { IconBoard, IconBook, IconCalendar, IconChart } from "@/components/doodles";
import {
  AREA_INFO,
  AREA_ORDER,
  CAREERS,
  getVisualStatus,
  isDynamicStickerSrc,
  MAX_SCORE,
  PASSING_SCORE,
  STATUS_INFO,
  summarizeGrades,
  type Course,
  type GradeSummary,
  type StickerOption,
  type VisualStatus,
} from "@/lib/types";

const panel = "min-w-0 rounded-2xl border border-[#d9caa8] bg-cream p-4 shadow-hard sm:p-5";
const foliaPanel = "min-w-0 rounded-[22px] border border-[#deded0] bg-[#fdf9f2] p-4 sm:p-6";
const states = [
  { id: "completed", label: "Aprobadas" },
  { id: "current", label: "Cursando" },
  { id: "available", label: "Disponibles" },
  { id: "blocked", label: "Bloqueadas" },
] as const;
type Counts = Record<VisualStatus, number>;
type CourseStat = { course: Course; status: VisualStatus; summary: GradeSummary };

const percent = (value: number) => Math.min(100, Math.max(0, value));
const gradeText = (value: number | null, digits = 2) =>
  value === null ? "—" : value.toFixed(digits).replace(".", ",");
const plural = (count: number, singular: string, pluralWord: string) =>
  `${count} ${count === 1 ? singular : pluralWord}`;

function countStatuses(rows: CourseStat[]): Counts {
  const counts: Counts = { completed: 0, current: 0, available: 0, blocked: 0 };
  for (const row of rows) counts[row.status]++;
  return counts;
}

function ProgressBar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div
      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={Math.round(percent(value))}
      className="h-2 w-full overflow-hidden rounded-full bg-paper-deep"
    >
      <div className="h-full rounded-full transition-all duration-500" style={{ width: percent(value) + "%", backgroundColor: color }} />
    </div>
  );
}

function StatCard({ icon, color, title, value, suffix, detail, progress, isFolia = false, featured = false }: {
  icon: React.ReactNode;
  color: string;
  title: string;
  value: string;
  suffix?: string;
  detail: string;
  progress?: number;
  isFolia?: boolean;
  featured?: boolean;
}) {
  if (isFolia) {
    return (
      <section className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[#deded0] bg-[#fdf9f2] px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-[#627567]">{title}</h2>
          <p className="mt-1.5 font-display text-3xl font-extrabold leading-none tabular-nums text-[#1a3928]">{value}{suffix && <span className="ml-1 text-sm font-semibold text-ink/60">{suffix}</span>}</p>
          <p className="mt-1.5 text-xs font-semibold text-[#627567]">{detail}</p>
        </div>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl" style={{ background: color }}>{icon}</span>
      </section>
    );
  }
  if (featured) {
    return (
      <section className="flex min-w-0 flex-col justify-between rounded-2xl bg-cobalt p-4 text-white shadow-[0_6px_18px_rgb(37_99_235/22%)] sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-white/80">{title}</h2>
            <p className="mt-1.5 font-display text-3xl font-extrabold leading-none tabular-nums">
              {value}{suffix && <span className="ml-1 text-sm font-semibold text-white/75">{suffix}</span>}
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/18">{icon}</span>
        </div>
        {progress !== undefined && (
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${percent(progress)}%` }} />
          </div>
        )}
        <p className="mt-2 text-xs font-semibold text-white/85">{detail}</p>
      </section>
    );
  }
  return (
    <section className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[#d9caa8] bg-cream p-4 shadow-hard sm:p-5">
      <div className="min-w-0">
        <h2 className="text-xs font-bold text-ink/60">{title}</h2>
        <p className="mt-1.5 font-display text-3xl font-extrabold leading-none tabular-nums text-ink">
          {value}{suffix && <span className="ml-1 text-sm font-semibold text-ink/50">{suffix}</span>}
        </p>
        <p className="mt-2 text-xs font-semibold text-ink/60">{detail}</p>
      </div>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: color }}>{icon}</span>
    </section>
  );
}

function ProgressRing({ progress, completedCredits, totalCredits, isFolia }: {
  progress: number; completedCredits: number; totalCredits: number; isFolia: boolean;
}) {
  return (
    <div className={isFolia ? "relative mx-auto size-40 sm:size-44" : "relative mx-auto size-36"}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="49" fill="none" stroke={isFolia ? "#365f49" : "var(--color-paper-deep)"} strokeWidth={isFolia ? 10 : 12} />
        {progress > 0 && <circle cx="60" cy="60" r="49" fill="none" stroke={isFolia ? "#c6d9ab" : "var(--color-grass)"}
          strokeWidth={isFolia ? 10 : 12} strokeLinecap="round" pathLength={100} strokeDasharray={`${progress} 100`} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className={isFolia ? "font-display text-5xl font-extrabold leading-none tabular-nums" : "font-display text-3xl font-bold tabular-nums"}>{progress}%</p>
        <p className={isFolia ? "mt-1 text-xs font-semibold text-[#d1dfc9]" : "text-[11px] font-semibold text-ink/60"}>
          {isFolia ? "del pensum" : `${completedCredits} / ${totalCredits} créditos`}
        </p>
      </div>
    </div>
  );
}

function ProgressOverview({ pct, completedCredits, totalCredits, counts, isFolia = false }: {
  pct: number; completedCredits: number; totalCredits: number; counts: Counts; isFolia?: boolean;
}) {
  const progress = percent(pct);
  if (isFolia) {
    return (
      <section className="min-w-0 rounded-[24px] bg-[linear-gradient(135deg,#103622,#204b34)] p-5 text-[#faf4e5] sm:p-6" aria-labelledby="progress-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="progress-title" className="font-display text-lg font-extrabold">Progreso general</h2>
          <Link href="/" className="rounded-full border border-[#52765c] px-3 py-1.5 text-xs font-bold text-[#e0e8d5] transition-colors hover:bg-[#365f49]">Ver pensum <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="mt-4 grid items-center gap-5 sm:grid-cols-[176px_minmax(0,1fr)] sm:gap-6">
          <ProgressRing progress={progress} completedCredits={completedCredits} totalCredits={totalCredits} isFolia />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#d1dfc9]">Créditos aprobados</p>
            <p className="mt-1 font-display text-4xl font-extrabold tabular-nums">{completedCredits}<span className="ml-1.5 text-lg font-semibold text-[#c6d9ab]">/ {totalCredits}</span></p>
            <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-[#476b51] pt-3">
              {states.map(state => (
                <div key={state.id} className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[#d1dfc9]">
                    <span className="size-2.5 shrink-0 rounded-full border border-[#c6d9ab]/75" style={{ background: STATUS_INFO[state.id].bg }} />
                    {state.label}
                  </dt>
                  <dd className="mt-0.5 pl-4 text-xl font-extrabold leading-none tabular-nums">{counts[state.id]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={panel} aria-labelledby="progress-title">
      <h2 id="progress-title" className="font-display text-base font-bold">Progreso general</h2>
      <div className="mt-4 grid items-center gap-5 min-[520px]:grid-cols-[144px_minmax(0,1fr)]">
        <ProgressRing progress={progress} completedCredits={completedCredits} totalCredits={totalCredits} isFolia={false} />
        <dl className="grid gap-2">
          {states.map(state => (
            <div key={state.id} className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-sm font-semibold text-ink/75">
                <span className="size-2.5 shrink-0 rounded-full border border-ink" style={{ backgroundColor: STATUS_INFO[state.id].bg }} />
                {state.label}
              </dt>
              <dd className="min-w-8 text-right font-display font-bold tabular-nums">{counts[state.id]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Link href="/" className="mt-4 inline-flex text-xs font-bold text-cobalt hover:underline">Ver pensum completo <span aria-hidden="true" className="ml-1">→</span></Link>
    </section>
  );
}

function SemesterProgress({ semesters, currentSemester, isFolia = false }: {
  semesters: { level: number; counts: Counts; total: number }[];
  currentSemester?: number | null;
  isFolia?: boolean;
}) {
  const completed = semesters.filter(s => s.counts.completed === s.total).length;
  return (
    <section className={isFolia ? foliaPanel : panel} aria-labelledby="semesters-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="semesters-title" className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-base font-bold"}>Avance por semestre</h2>
        {semesters.length > 0 && (
          <span className={isFolia ? "rounded-full bg-[#e5eedc] px-3 py-1 text-xs font-bold text-[#315c3f]" : "rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-bold"}>{completed} de {semesters.length} completos</span>
        )}
      </div>
      <p className="mt-1 text-xs font-semibold text-ink/60">Materias aprobadas de cada nivel del pensum.</p>
      {semesters.length === 0 ? <p className="mt-4 text-sm text-ink/60">Todavía no hay materias para mostrar.</p> : (
        <div className={isFolia ? "mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,140px),1fr))] gap-3" : "mt-4 grid gap-x-4 gap-y-2.5 sm:grid-cols-2"}>
          {semesters.map(semester => {
            const counts = semester.counts;
            const selected = semester.level === currentSemester;
            const finished = counts.completed === semester.total;
            return (
              <div key={semester.level} className={isFolia
                ? `min-w-0 rounded-xl border px-3 py-3 ${selected ? "border-[#729676] bg-[#e8f0e1]" : finished ? "border-[#e2e8d8] bg-[#f0f4e9]" : "border-[#e3dfd4] bg-[#fffdf7]"}`
                : "min-w-0 rounded-xl border px-3 py-2.5 " + (selected ? "border-2 border-cobalt bg-blue-50" : "border-ink/15 bg-white/65")}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-xs font-bold">Semestre {semester.level}{!isFolia && selected && <span className="text-[10px] font-semibold text-cobalt"> (actual)</span>}</span>
                  {isFolia ? (
                    selected && <span className="rounded-full bg-[#194d31] px-1.5 py-0.5 text-[10px] font-bold leading-none text-cream">Actual</span>
                  ) : <span className="text-xs font-bold tabular-nums text-ink/65">{counts.completed}/{semester.total}</span>}
                </div>
                {isFolia && <p className="mt-2 font-display text-2xl font-extrabold leading-none tabular-nums text-[#1b4530]">{counts.completed}<span className="text-sm font-semibold text-[#73806d]">/{semester.total}</span></p>}
                <div
                  role="img" aria-label={states.map(state => `${state.label}: ${counts[state.id]}`).join(", ")}
                  className={isFolia ? "mt-3 flex h-1.5 overflow-hidden rounded-full bg-[#e5dfd0]" : "mt-2 flex h-2 overflow-hidden rounded-full bg-paper-deep"}
                >
                  {states.filter(state => counts[state.id] > 0).map(state => <span key={state.id} className="h-full"
                    style={{ width: `${counts[state.id] / semester.total * 100}%`, backgroundColor: STATUS_INFO[state.id].bg }} />)}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-3 text-[11px] font-semibold text-ink/55">Los colores corresponden a los estados del progreso general.</p>
    </section>
  );
}

function AverageCard({ label, value, subtitle, color, isFolia = false }: {
  label: string; value: number | null; subtitle: string; color: string;
  isFolia?: boolean;
}) {
  return (
    <div className={isFolia
      ? "min-w-0 rounded-2xl border border-[#e0e3d6] bg-[#f0f3e8] p-4"
      : "min-w-0 rounded-2xl border border-[#d9caa8] bg-paper-deep/65 px-4 py-3.5"}>
      <h3 className={isFolia ? "text-sm font-bold" : "text-xs font-bold"} style={{ color }}>{label}</h3>
      <p className={isFolia ? "mt-3 font-display text-4xl font-extrabold leading-none tabular-nums" : "mt-2 font-display text-3xl font-extrabold leading-none tabular-nums"}>
        {gradeText(value, 1)}{value !== null && <span className="ml-1 text-xs font-semibold text-ink/50">/ 5,0</span>}
      </p>
      {isFolia && value !== null && <div className="mt-3"><ProgressBar value={value / MAX_SCORE * 100} color={color} label={`Promedio ${label.toLowerCase()} sobre ${MAX_SCORE}`} /></div>}
      <p className="mt-2 text-xs font-semibold leading-relaxed text-ink/60">{subtitle}</p>
    </div>
  );
}

function CoursePerformance({ rows, gradesStatus, sticker, isFolia = false }: {
  rows: CourseStat[];
  gradesStatus: "loading" | "ready" | "error";
  sticker?: StickerOption;
  isFolia?: boolean;
}) {
  const ready = gradesStatus === "ready";
  const credits = rows.reduce((sum, row) => sum + row.course.credits, 0);
  const withGrades = rows.filter(row => row.summary.currentAverage !== null).length;
  return (
    <section className={isFolia ? foliaPanel : panel} aria-labelledby="current-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="current-title" className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-base font-bold"}>Materias en curso</h2>
        <span className={isFolia ? "rounded-full bg-[#e2edf0] px-3 py-1 text-xs font-bold text-[#234d60]" : "rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-cobalt"}>{plural(credits, "crédito", "créditos")}</span>
      </div>
      <p className="mt-1 text-xs font-semibold text-ink/60">
        {plural(rows.length, "materia", "materias")}{ready && ` · ${withGrades} con notas registradas`}
      </p>
      {rows.length === 0 ? (
        isFolia ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[#edf1e6] p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#dae6d2] text-cobalt"><IconBook className="size-5" /></span>
            <div className="min-w-0 flex-[1_1_11rem]">
              <p className="text-sm font-bold">Todavía no tienes materias en curso</p>
              <p className="mt-0.5 text-xs font-semibold text-ink/60">Márcalas en el Pensum para consultar su desempeño.</p>
            </div>
            <Link href="/" className="whitespace-nowrap rounded-xl bg-cobalt px-3 py-2 text-xs font-bold text-cream hover:opacity-90">Ir al Pensum <span aria-hidden="true">→</span></Link>
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#d9caa8] bg-paper-deep/60 p-3.5">
            {sticker && (
              <div className="relative size-11 shrink-0">
                <Image src={sticker.src} alt="" fill sizes="44px" unoptimized={isDynamicStickerSrc(sticker.src)} className="object-contain" />
              </div>
            )}
            <p className="text-xs font-semibold leading-relaxed text-ink/70">
              Marca las materias que estás cursando en el Pensum para ver su desempeño.
            </p>
          </div>
        )
      ) : (
        <ul className={isFolia ? "mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3" : "mt-4 divide-y divide-ink/15 overflow-hidden rounded-2xl border-2 border-ink/15 bg-white/80"}>
          {rows.map(({ course, summary }) => {
            const displayedGrade = ready
              ? (summary.isFinal ? summary.accumulated : summary.currentAverage)
              : null;
            let detail = gradesStatus === "error"
              ? "No se pudieron cargar las notas"
              : gradesStatus === "loading"
                ? "Cargando notas…"
                : "Sin notas registradas";
            let detailColor = gradesStatus === "error" ? "text-red-700" : "text-ink/55";
            if (ready && summary.currentAverage !== null) {
              if (summary.isFinal) {
                detail = summary.accumulated >= PASSING_SCORE ? "Aprobada" : "Reprobada";
                detailColor = summary.accumulated >= PASSING_SCORE ? "text-green-700" : "text-red-700";
              } else if (summary.guaranteedPass) {
                detail = "Aprobación asegurada";
                detailColor = "text-green-700";
              } else if (summary.impossibleToPass) {
                detail = "No alcanza la nota mínima";
                detailColor = "text-red-700";
              } else if (summary.neededOnRemaining !== null) {
                detail = `Necesitas ${gradeText(summary.neededOnRemaining)} en lo restante`;
                detailColor = "text-cobalt";
              }
            }
            return (
              <li key={course.code} className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 px-3 py-3 ${isFolia ? "rounded-xl border border-[#e0e3d6] bg-[#fffdf7]" : ""}`}>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <span className="size-2 shrink-0 rounded-full border border-ink" style={{ backgroundColor: AREA_INFO[course.area].bg }} />
                    <span className="break-words">{course.name}</span>
                  </p>
                  <p className="mt-0.5 pl-4 text-[11px] text-ink/55">{plural(course.credits, "crédito", "créditos")} · Semestre {course.level}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-bold tabular-nums">
                    {gradeText(displayedGrade)}
                    {displayedGrade !== null && <span className="ml-1 text-[10px] font-semibold text-ink/50">/ 5,0</span>}
                  </p>
                  <p className="text-[10px] font-semibold text-ink/55">
                    {!ready ? "—" : displayedGrade === null ? "Sin notas" : summary.isFinal ? "Nota final" : "Promedio actual"}
                  </p>
                </div>
                <div className="col-span-2">
                  <ProgressBar value={ready ? summary.weightEntered : 0} color="var(--color-cobalt)" label={`Evaluación de ${course.name}`} />
                  <div className="mt-1 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] font-semibold">
                    <span className="text-ink/55">{ready ? `${Math.round(percent(summary.weightEntered))}% evaluado` : "—"}</span>
                    <span className={detailColor}>{detail}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {(!isFolia || rows.length > 0) && (
        <Link href={rows.length ? "/materias" : "/"} className="mt-4 inline-flex text-xs font-bold text-cobalt hover:underline">
          {rows.length ? "Ir a Mis materias" : "Ir al Pensum"} <span className="ml-1" aria-hidden="true">→</span>
        </Link>
      )}
    </section>
  );
}

export default function EstadisticasPage() {
  const {
    user, designVersion, progressSticker, courses, statuses, lockedCodes, grades, evaluationSettings,
    gradesStatus, totalCredits, completedCredits, pct,
  } = useApp();
  const isFolia = designVersion === "folia";
  const careerLabel = CAREERS.find(c => c.value === user.career)?.label ?? user.career;
  const ready = gradesStatus === "ready";

  const rows = useMemo(() => {
    const gradesByCourse = new Map<string, typeof grades>();
    for (const grade of grades) {
      const list = gradesByCourse.get(grade.courseCode) ?? [];
      list.push(grade);
      gradesByCourse.set(grade.courseCode, list);
    }
    return courses.map(course => ({
      course,
      status: getVisualStatus(statuses[course.code] ?? "pending", lockedCodes.has(course.code)),
      summary: summarizeGrades(gradesByCourse.get(course.code) ?? [], evaluationSettings[course.code]),
    }));
  }, [courses, statuses, lockedCodes, grades, evaluationSettings]);

  const counts = countStatuses(rows);
  const currentRows = rows.filter(row => row.status === "current");
  const withGrades = currentRows.filter(row => row.summary.currentAverage !== null);
  const semesterCredits = withGrades.reduce((sum, row) => sum + row.course.credits, 0);
  const semesterPoints = withGrades.reduce((sum, row) => sum + (row.summary.currentAverage ?? 0) * row.course.credits, 0);
  const semesterAverage = semesterCredits ? semesterPoints / semesterCredits : user.baselineSemesterAverage ?? null;

  // Solo se incluyen créditos con un promedio conocido.
  const baselineCredits = user.baselineAverage != null ? user.baselineCredits ?? 0 : 0;
  const baselineCodes = user.baselineAverage != null ? user.baselineCourseCodes ?? [] : [];
  const completedWithGrades = rows.filter(row => row.status === "completed" && row.summary.isFinal &&
    !baselineCodes.includes(row.course.code));
  const knownCredits = baselineCredits + completedWithGrades.reduce((sum, row) => sum + row.course.credits, 0);
  const knownPoints = (user.baselineAverage ?? 0) * baselineCredits +
    completedWithGrades.reduce((sum, row) => sum + row.summary.accumulated * row.course.credits, 0);
  const accumulatedAverage = knownCredits ? knownPoints / knownCredits : user.baselineAverage ?? null;

  const semesters = useMemo(() => {
    const byLevel = new Map<number, CourseStat[]>();
    for (const row of rows) {
      const group = byLevel.get(row.course.level) ?? [];
      group.push(row);
      byLevel.set(row.course.level, group);
    }
    return [...byLevel.entries()].sort(([a], [b]) => a - b).map(([level, group]) => ({
      level, counts: countStatuses(group), total: group.length,
    }));
  }, [rows]);

  const areas = AREA_ORDER.map(area => {
    const group = rows.filter(row => row.course.area === area);
    return {
      area,
      total: group.reduce((sum, row) => sum + row.course.credits, 0),
      approved: group.filter(row => row.status === "completed").reduce((sum, row) => sum + row.course.credits, 0),
      count: group.length,
    };
  }).filter(area => area.count > 0);

  const summaryCards = (
    <>
      <StatCard isFolia={isFolia} icon={<IconChart className="size-4 text-cream"/>} color="var(--color-bubblegum)"
        title="Semestre actual" value={user.currentSemester ? `${user.currentSemester}°` : "—"}
        detail={user.currentSemester ? `${plural(counts.current, "materia", "materias")} en curso` : "Defínelo en Ajustes"} />
      <StatCard isFolia={isFolia} icon={<IconBook className="size-4 text-cream"/>} color={isFolia ? "var(--color-cobalt)" : "var(--color-grass)"}
        title="Materias totales" value={String(courses.length)} detail={plural(counts.completed, "aprobada", "aprobadas")} />
      <StatCard isFolia={isFolia} icon={<IconCalendar className="size-4 text-ink"/>} color="var(--color-tangerine)"
        title="Materias restantes" value={String(courses.length - counts.completed)}
        detail={plural(totalCredits - completedCredits, "crédito pendiente", "créditos pendientes")} />
    </>
  );

  const averagesSection = (
    <section className={isFolia ? `${foliaPanel} flex flex-col` : panel} aria-labelledby="averages-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="averages-title" className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-base font-bold"}>Promedios</h2>
        <Link href="/ajustes" className={isFolia ? "rounded-full bg-[#e5eedc] px-3 py-1.5 text-xs font-bold text-[#315c3f] hover:bg-[#d9e7ce]" : "text-xs font-bold text-cobalt hover:underline"}>Promedio de partida →</Link>
      </div>
      <div className={isFolia ? "mt-4 grid flex-1 grid-cols-1 items-stretch gap-3 min-[400px]:grid-cols-2" : "mt-3 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2"}>
        <AverageCard isFolia={isFolia} label="Semestral" color="var(--color-cobalt)"
          value={ready ? semesterAverage : null}
          subtitle={!ready ? gradesStatus === "error" ? "No se pudieron cargar las notas" : "Cargando notas…" :
            semesterCredits > 0 ? `${withGrades.length} de ${plural(currentRows.length, "materia", "materias")} en curso con notas` :
            user.baselineSemesterAverage != null ? "Promedio de partida" : "Registra notas de las materias en curso"} />
        <AverageCard isFolia={isFolia} label="Acumulado" color="var(--color-grass)"
          value={ready ? accumulatedAverage : null}
          subtitle={!ready ? gradesStatus === "error" ? "No se pudieron cargar las notas" : "Cargando notas…" :
            knownCredits > 0 ? `${plural(knownCredits, "crédito", "créditos")} con promedio conocido` :
            user.baselineAverage != null ? "Promedio de partida" : "Define tu promedio de partida en Ajustes"} />
      </div>
      <details className={isFolia ? "mt-4 border-t border-[#e2ded2] pt-3 text-xs font-semibold text-ink/65" : "mt-3 text-xs font-semibold text-ink/65"}>
        <summary className="cursor-pointer font-bold hover:text-cobalt">Cómo se calculan los promedios</summary>
        <p className="mt-2 leading-relaxed">El semestral pondera por créditos las notas de las materias en curso. El acumulado combina el promedio de partida con las notas definitivas de las materias aprobadas. Los cortes se ponderan según su peso en cada materia.</p>
      </details>
    </section>
  );

  const areasSection = (
    <section className={isFolia ? foliaPanel : panel} aria-labelledby="areas-title">
      <h2 id="areas-title" className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-base font-bold"}>Créditos por área</h2>
      <p className="mt-1 text-xs font-semibold text-ink/60">Créditos aprobados frente al total de cada área.</p>
      <div className={isFolia ? "mt-4 grid gap-4" : "mt-4 grid gap-3"}>
        {areas.map(({area, total, approved}) => (
          <div key={area} className="min-w-0">
            <div className={`flex items-baseline justify-between gap-2 ${isFolia ? "mb-1.5" : "mb-1"}`}>
              <h3 className={isFolia ? "flex min-w-0 items-center gap-2 text-sm font-bold" : "min-w-0 text-xs font-semibold"}>
                {isFolia && <span className="size-2.5 shrink-0 rounded-full" style={{ background: AREA_INFO[area].bg }} />}
                {AREA_INFO[area].label}
              </h3>
              <span className={isFolia ? "shrink-0 text-sm font-extrabold tabular-nums text-[#315c3f]" : "shrink-0 text-xs font-bold tabular-nums text-ink/65"}>{approved}/{total}</span>
            </div>
            <ProgressBar value={total > 0 ? approved / total * 100 : 0} color={AREA_INFO[area].bg} label={AREA_INFO[area].label}/>
          </div>
        ))}
        {!areas.length && <p className="text-sm text-ink/60">Todavía no hay áreas para mostrar.</p>}
      </div>
    </section>
  );

  const overview = <ProgressOverview pct={pct} completedCredits={completedCredits} totalCredits={totalCredits} counts={counts} isFolia={isFolia} />;
  const semesterProgress = <SemesterProgress semesters={semesters} currentSemester={user.currentSemester} isFolia={isFolia} />;
  const coursePerformance = <CoursePerformance rows={currentRows} gradesStatus={gradesStatus} sticker={progressSticker} isFolia={isFolia} />;

  return (
    <div className={`mx-auto w-full max-w-[1700px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8 ${isFolia ? "space-y-5" : "space-y-4"}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">Estadísticas</h1>
          <p className={isFolia ? "mt-1 text-sm font-semibold text-[#627567]" : "text-xs font-semibold text-ink/60"}>Tu avance en {careerLabel}, de un vistazo.</p>
        </div>
      </header>

      {isFolia ? (
        <>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            {overview}
            {averagesSection}
          </div>
          <div className="grid gap-3 min-[480px]:grid-cols-2 md:grid-cols-3">
            {summaryCards}
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            {semesterProgress}
            {areasSection}
          </div>
          {coursePerformance}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
            <StatCard featured icon={<IconBoard className="size-4 text-white"/>} color="var(--color-cobalt)"
              title="Créditos aprobados" value={String(completedCredits)} suffix={`/ ${totalCredits}`}
              detail={`${pct}% del pensum`} progress={pct} />
            {summaryCards}
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <div className="grid min-w-0 gap-4">
              {overview}
              {semesterProgress}
            </div>
            <div className="grid min-w-0 gap-4">
              {averagesSection}
              {coursePerformance}
              {areasSection}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
