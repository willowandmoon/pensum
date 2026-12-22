"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useApp } from "@/lib/AppContext";
import { IconBoard, IconBook, IconCalendar, IconChart } from "@/components/doodles";
import {
  AREA_INFO,
  AREA_ORDER,
  CAREERS,
  getVisualStatus,
  PASSING_SCORE,
  STATUS_INFO,
  summarizeGrades,
  type Course,
  type GradeSummary,
  type VisualStatus,
} from "@/lib/types";

const panel = "min-w-0 rounded-3xl border-[2.5px] border-ink bg-cream p-4 shadow-hard sm:p-5";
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

function StatCard({ icon, color, title, value, suffix, detail, progress }: {
  icon: React.ReactNode;
  color: string;
  title: string;
  value: string;
  suffix?: string;
  detail: string;
  progress?: number;
}) {
  return (
    <section className="min-w-0 rounded-2xl border-[2.5px] border-ink bg-cream p-4 shadow-hard">
      <div className="flex items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-ink" style={{ background: color }}>{icon}</span>
        <h2 className="text-xs font-bold text-ink/65">{title}</h2>
      </div>
      <p className="mt-3 font-display text-3xl font-bold leading-none tabular-nums">
        {value}{suffix && <span className="ml-1 text-sm font-semibold text-ink/50">{suffix}</span>}
      </p>
      {progress !== undefined && <div className="mt-3"><ProgressBar value={progress} color="var(--color-grass)" label="Créditos aprobados" /></div>}
      <p className="mt-2 text-xs font-semibold text-ink/70">{detail}</p>
    </section>
  );
}

function ProgressOverview({ pct, completedCredits, totalCredits, counts }: {
  pct: number; completedCredits: number; totalCredits: number; counts: Counts;
}) {
  const progress = percent(pct);
  return (
    <section className={panel} aria-labelledby="progress-title">
      <h2 id="progress-title" className="font-display text-base font-bold">Progreso general</h2>
      <div className="mt-4 grid items-center gap-5 min-[520px]:grid-cols-[144px_minmax(0,1fr)]">
        <div className="relative mx-auto size-36">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r="49" fill="none" stroke="var(--color-paper-deep)" strokeWidth="12" />
            {progress > 0 && <circle cx="60" cy="60" r="49" fill="none" stroke="var(--color-grass)"
              strokeWidth="12" strokeLinecap="round" pathLength={100} strokeDasharray={`${progress} 100`} />}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <p className="font-display text-3xl font-bold tabular-nums">{progress}%</p>
            <p className="text-[11px] font-semibold text-ink/60">{completedCredits} / {totalCredits} créditos</p>
          </div>
        </div>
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

function SemesterProgress({ semesters, currentSemester }: {
  semesters: { level: number; counts: Counts; total: number }[];
  currentSemester?: number | null;
}) {
  const completed = semesters.filter(s => s.counts.completed === s.total).length;
  return (
    <section className={panel} aria-labelledby="semesters-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="semesters-title" className="font-display text-base font-bold">Avance por semestre</h2>
        {semesters.length > 0 && (
          <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-bold">{completed} de {semesters.length} completos</span>
        )}
      </div>
      <p className="mt-1 text-xs font-semibold text-ink/60">Materias aprobadas de cada nivel del pensum.</p>
      {semesters.length === 0 ? <p className="mt-4 text-sm text-ink/60">Todavía no hay materias para mostrar.</p> : (
        <div className="mt-4 grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
          {semesters.map(semester => {
            const counts = semester.counts;
            const selected = semester.level === currentSemester;
            return (
              <div key={semester.level} className={"min-w-0 rounded-xl border px-3 py-2.5 " +
                (selected ? "border-2 border-cobalt bg-blue-50" : "border-ink/15 bg-white/65")}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-xs font-bold">Semestre {semester.level} {selected && <span className="text-[10px] font-semibold text-cobalt">(actual)</span>}</span>
                  <span className="text-xs font-bold tabular-nums text-ink/65">{counts.completed}/{semester.total}</span>
                </div>
                <div
                  role="img" aria-label={states.map(state => `${state.label}: ${counts[state.id]}`).join(", ")}
                  className="mt-2 flex h-2 overflow-hidden rounded-full bg-paper-deep"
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

function AverageCard({ label, value, subtitle, color }: {
  label: string; value: number | null; subtitle: string; color: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border-2 border-ink/20 bg-white px-3 py-3.5 sm:px-4">
      <h3 className="text-xs font-bold" style={{ color }}>{label}</h3>
      <p className="mt-2 font-display text-3xl font-bold leading-none tabular-nums">
        {gradeText(value, 1)}{value !== null && <span className="ml-1 text-xs font-semibold text-ink/50">/ 5,0</span>}
      </p>
      <p className="mt-2 text-xs font-semibold leading-relaxed text-ink/60">{subtitle}</p>
    </div>
  );
}

function CoursePerformance({ rows, gradesStatus }: { rows: CourseStat[]; gradesStatus: "loading" | "ready" | "error" }) {
  const ready = gradesStatus === "ready";
  const credits = rows.reduce((sum, row) => sum + row.course.credits, 0);
  const withGrades = rows.filter(row => row.summary.currentAverage !== null).length;
  return (
    <section className={panel} aria-labelledby="current-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="current-title" className="font-display text-base font-bold">Materias en curso</h2>
        <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-cobalt">{plural(credits, "crédito", "créditos")}</span>
      </div>
      <p className="mt-1 text-xs font-semibold text-ink/60">
        {plural(rows.length, "materia", "materias")}{ready && ` · ${withGrades} con notas registradas`}
      </p>
      {rows.length === 0 ? (
        <div className="mt-4 rounded-xl border-2 border-dashed border-ink/20 p-4 text-center text-sm font-semibold text-ink/60">
          Marca las materias que estás cursando en el Pensum para ver su desempeño.
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-ink/15 overflow-hidden rounded-2xl border-2 border-ink/15 bg-white/80">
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
              <li key={course.code} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 px-3 py-3">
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
      <Link href={rows.length ? "/materias" : "/"} className="mt-4 inline-flex text-xs font-bold text-cobalt hover:underline">
        {rows.length ? "Ir a Mis materias" : "Ir al Pensum"} <span className="ml-1" aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

export default function EstadisticasPage() {
  const {
    user, courses, statuses, lockedCodes, grades, evaluationSettings,
    gradesStatus, totalCredits, completedCredits, pct,
  } = useApp();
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

  const message = pct >= 100 ? "¡Completaste todo el pensum!"
    : pct >= 75 ? "Ya estás cerca de completar tu carrera."
    : pct >= 50 ? "Vas por buen camino, ya pasaste la mitad del pensum."
    : pct >= 25 ? "Ya completaste más de un cuarto de tu carrera."
    : pct > 0 ? "Cada crédito cuenta. ¡Sigue avanzando!"
    : "Marca tus materias vistas para empezar a ver el progreso.";

  return (
    <div className="mx-auto w-full max-w-[1700px] space-y-4 px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">Estadísticas</h1>
          <p className="text-xs font-semibold text-ink/60">Tu avance en {careerLabel}, de un vistazo.</p>
        </div>
        <div className="max-w-full rounded-xl border-2 border-ink bg-tangerine px-3 py-2 text-xs font-bold shadow-hard-sm sm:text-sm">{message}</div>
      </header>

      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<IconBoard className="size-4 text-cream"/>} color="var(--color-grass)"
          title="Créditos aprobados" value={String(completedCredits)} suffix={`/ ${totalCredits}`}
          detail={`${pct}% del pensum`} progress={pct} />
        <StatCard icon={<IconChart className="size-4 text-cream"/>} color="var(--color-bubblegum)"
          title="Semestre actual" value={user.currentSemester ? `${user.currentSemester}°` : "—"}
          detail={user.currentSemester ? `${plural(counts.current, "materia", "materias")} en curso` : "Defínelo en Ajustes"} />
        <StatCard icon={<IconBook className="size-4 text-cream"/>} color="var(--color-cobalt)"
          title="Materias totales" value={String(courses.length)} detail={plural(counts.completed, "aprobada", "aprobadas")} />
        <StatCard icon={<IconCalendar className="size-4 text-ink"/>} color="var(--color-tangerine)"
          title="Materias restantes" value={String(courses.length - counts.completed)}
          detail={plural(totalCredits - completedCredits, "crédito pendiente", "créditos pendientes")} />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="grid min-w-0 gap-4">
          <ProgressOverview pct={pct} completedCredits={completedCredits} totalCredits={totalCredits} counts={counts} />
          <SemesterProgress semesters={semesters} currentSemester={user.currentSemester} />
        </div>

        <div className="grid min-w-0 gap-4">
          <section className={panel} aria-labelledby="averages-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="averages-title" className="font-display text-base font-bold">Promedios</h2>
              <Link href="/ajustes" className="text-xs font-bold text-cobalt hover:underline">Promedio de partida →</Link>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <AverageCard label="Semestral" color="var(--color-cobalt)"
                value={ready ? semesterAverage : null}
                subtitle={!ready ? gradesStatus === "error" ? "No se pudieron cargar las notas" : "Cargando notas…" :
                  semesterCredits > 0 ? `${withGrades.length} de ${plural(currentRows.length, "materia", "materias")} en curso con notas` :
                  user.baselineSemesterAverage != null ? "Promedio de partida" : "Registra notas de las materias en curso"} />
              <AverageCard label="Acumulado" color="var(--color-grass)"
                value={ready ? accumulatedAverage : null}
                subtitle={!ready ? gradesStatus === "error" ? "No se pudieron cargar las notas" : "Cargando notas…" :
                  knownCredits > 0 ? `${plural(knownCredits, "crédito", "créditos")} con promedio conocido` :
                  user.baselineAverage != null ? "Promedio de partida" : "Define tu promedio de partida en Ajustes"} />
            </div>
            <details className="mt-3 text-xs font-semibold text-ink/65">
              <summary className="cursor-pointer font-bold hover:text-cobalt">Cómo se calculan los promedios</summary>
              <p className="mt-2 leading-relaxed">El semestral pondera por créditos las notas de las materias en curso. El acumulado combina el promedio de partida con las notas definitivas de las materias aprobadas. Los cortes se ponderan según su peso en cada materia.</p>
            </details>
          </section>

          <CoursePerformance rows={currentRows} gradesStatus={gradesStatus} />

          <section className={panel} aria-labelledby="areas-title">
            <h2 id="areas-title" className="font-display text-base font-bold">Créditos por área</h2>
            <p className="mt-1 text-xs font-semibold text-ink/60">Créditos aprobados frente al total de cada área.</p>
            <div className="mt-4 grid gap-x-4 gap-y-3 min-[560px]:grid-cols-2">
              {areas.map(({area, total, approved}) => (
                <div key={area} className="min-w-0">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <h3 className="min-w-0 text-xs font-semibold">{AREA_INFO[area].label}</h3>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-ink/65">{approved}/{total}</span>
                  </div>
                  <ProgressBar value={total > 0 ? approved / total * 100 : 0} color={AREA_INFO[area].bg} label={AREA_INFO[area].label}/>
                </div>
              ))}
              {!areas.length && <p className="text-sm text-ink/60">Todavía no hay áreas para mostrar.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
