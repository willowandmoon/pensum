"use client";

import { useMemo, useRef, useState } from "react";
import EvaluationSetup from "@/components/EvaluationSetup";
import EditGradeDialog from "@/components/EditGradeDialog";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useApp } from "@/lib/AppContext";
import {
  AREA_INFO,
  Course,
  getVisualStatus,
  Grade,
  MAX_SCORE,
  PASSING_SCORE,
  STATUS_INFO,
  Status,
  summarizeGrades,
} from "@/lib/types";
import { IconBook, IconPlus, IconSettings, IconTrash } from "@/components/doodles";

const foliaPanel = "min-w-0 rounded-[22px] border border-[#deded0] bg-[#fdf9f2]";
const classicPanel = "min-w-0 rounded-2xl border border-[#d9caa8] bg-cream shadow-hard";

export default function MateriasPage() {
  const { courses, statuses, lockedCodes, grades, designVersion } = useApp();
  const isFolia = designVersion === "folia";
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const listScrollY = useRef(0);

  function handleSelect(code: string) {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 1024;
    if (isMobile && !selected) {
      listScrollY.current = window.scrollY;
    }
    setSelected(code);
    if (isMobile) {
      window.scrollTo({ top: 0 });
    }
  }

  function handleBack() {
    setSelected(null);
    requestAnimationFrame(() => {
      window.scrollTo({ top: listScrollY.current });
    });
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [courses, search]);

  const grouped = useMemo(() => {
    const map = new Map<number, Course[]>();
    for (const c of filtered) {
      if (!map.has(c.level)) map.set(c.level, []);
      map.get(c.level)!.push(c);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [filtered]);

  const selectedCourse = selected ? courses.find((c) => c.code === selected) : null;
  const selectedGrades = useMemo(
    () => (selected ? grades.filter((g) => g.courseCode === selected) : []),
    [grades, selected]
  );

  return (
    <div className="mx-auto w-full max-w-[1700px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <div className={selectedCourse ? "mb-5 hidden lg:block" : "mb-5"}>
        <h1 className="font-display text-xl font-bold text-ink">Mis materias</h1>
        <p className={isFolia ? "mt-1 text-sm font-semibold text-[#627567]" : "text-xs font-semibold text-ink/60"}>
          Elige una materia para llevar el registro de tus notas.
        </p>
      </div>

      <div className={isFolia ? "grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] lg:gap-5" : "grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]"}>
        <div
          className={[
            isFolia
              ? `${foliaPanel} flex-col overflow-hidden lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100dvh-8rem)]`
              : `${classicPanel} flex-col overflow-hidden lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100dvh-8rem)]`,
            selectedCourse ? "hidden" : "flex",
          ].join(" ")}
        >
          <div className={isFolia ? "shrink-0 border-b border-[#e3e0d4] p-3.5" : "shrink-0 border-b border-[#e4d6b6] p-3"}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar materia..."
              aria-label="Buscar materia"
              type={isFolia ? "search" : "text"}
              className={isFolia ? "w-full rounded-xl border border-[#daddcf] bg-[#fffdf7] px-3 py-2.5 text-sm font-semibold text-ink placeholder-ink/50 outline-none focus:border-[#719475] focus:ring-2 focus:ring-[#dce8d4]" : "w-full rounded-xl border border-[#d9caa8] bg-paper px-3 py-2 text-sm font-semibold text-ink placeholder-ink/45 outline-none focus:border-cobalt focus:bg-white focus:ring-2 focus:ring-cobalt/15"}
            />
            {isFolia && <p className="mt-2 text-xs font-semibold text-[#627567]">{filtered.length} {filtered.length === 1 ? "materia" : "materias"}</p>}
          </div>
          <div className={isFolia ? "min-h-0 p-3 lg:flex-1 lg:overflow-y-auto" : "p-3 lg:flex-1 lg:overflow-y-auto"}>
            {grouped.map(([level, list]) => (
              <div key={level} className="mb-3">
                <div className={isFolia ? "mb-1.5 flex items-center justify-between rounded-lg bg-[#eeeee4] px-2.5 py-1.5 text-xs font-bold text-[#526b57]" : "mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wide text-ink/40"}>
                  <span>Semestre {level}</span>
                  {isFolia && <span className="text-[11px] font-semibold tabular-nums">{list.length}</span>}
                </div>
                <div className={isFolia ? "space-y-1" : "space-y-1.5"}>
                  {list.map((course) => {
                    const status = statuses[course.code] ?? "pending";
                    const visual = getVisualStatus(status, lockedCodes.has(course.code));
                    const state = STATUS_INFO[visual];
                    const area = AREA_INFO[course.area];
                    const active = selected === course.code;
                    return (
                      <button
                        key={course.code}
                        type="button"
                        title={course.name}
                        aria-pressed={active}
                        onClick={() => handleSelect(course.code)}
                        className={[
                          isFolia ? "flex w-full items-center gap-2 rounded-[10px] border px-2.5 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cobalt" : "flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition",
                          isFolia ? (active ? "border-[#9eb698] bg-[#e4eddb] text-[#194d31]" : "border-transparent hover:bg-[#f0f2e8]") : active
                            ? "border-cobalt bg-cobalt text-cream shadow-hard-sm"
                            : "border-transparent hover:bg-paper-deep",
                        ].join(" ")}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: area.bg }}
                        />
                        <span className={isFolia ? "min-w-0 flex-1 break-words text-sm font-semibold leading-snug" : "min-w-0 flex-1 truncate text-sm font-semibold"}>
                          {course.name}
                        </span>
                        <span
                          className={isFolia ? "max-w-[5.5rem] shrink-0 rounded-full px-1.5 py-1 text-center text-[10px] font-bold leading-snug" : "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"}
                          style={{
                            background: isFolia ? `var(--folia-${visual}-surface)` : active ? "var(--color-cream)" : state.bg,
                            color: isFolia ? "var(--color-ink)" : active ? "var(--color-ink)" : state.text,
                          }}
                        >
                          {state.label}
                        </span>
                        <span aria-hidden="true" className="text-base font-bold text-ink/40 lg:hidden">
                          ›
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {grouped.length === 0 && (
              <p className="px-2 py-4 text-sm font-semibold text-ink/40">
                No hay materias que coincidan con tu búsqueda.
              </p>
            )}
          </div>
        </div>

        <div className={selectedCourse ? "block min-w-0" : "hidden min-w-0 lg:block"}>
          {selectedCourse ? (
            <>
              <button
                type="button"
                onClick={handleBack}
                className={isFolia ? "mb-4 inline-flex items-center gap-2 rounded-xl border border-[#b9cbb2] bg-[#e4eddb] px-3 py-2 text-sm font-bold text-cobalt hover:bg-[#dce8d3] lg:hidden" : "mb-4 inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep lg:hidden"}
              >
                <span aria-hidden="true">←</span> Todas las materias
              </button>
              <CourseDetail
                key={selectedCourse.code}
                course={selectedCourse}
                status={statuses[selectedCourse.code] ?? "pending"}
                locked={lockedCodes.has(selectedCourse.code)}
                grades={selectedGrades}
              />
            </>
          ) : (
            <div className={isFolia ? `${foliaPanel} flex min-h-[330px] flex-col items-center justify-center gap-3 p-8 text-center` : "flex h-full min-h-[300px] items-center justify-center rounded-3xl border-[2.5px] border-dashed border-ink/30 bg-cream/50 p-8 text-center"}>
              {isFolia && <span className="flex size-14 items-center justify-center rounded-2xl bg-[#e4eddb] text-cobalt"><IconBook className="size-7" /></span>}
              <p className={isFolia ? "max-w-sm text-sm font-semibold text-[#627567]" : "font-semibold text-ink/50"}>Selecciona una materia de la lista para ver y agregar tus notas.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CourseDetail({
  course,
  status,
  locked,
  grades,
}: {
  course: Course;
  status: Status;
  locked: boolean;
  grades: Grade[];
}) {
  const { designVersion, evaluationSettings, gradesStatus, saveEvaluation, addGrade, deleteGrade, updateGrade } = useApp();
  const isFolia = designVersion === "folia";
  const configuredWeights = evaluationSettings[course.code];
  const cutWeights = configuredWeights ?? [];
  const byCuts = cutWeights.length > 0;
  const [configuring, setConfiguring] = useState(false);
  const [selectedCut, setSelectedCut] = useState(1);
  const activeCut = byCuts ? Math.min(selectedCut, cutWeights.length) : null;
  const visibleGrades = byCuts ? grades.filter(grade => grade.cutIndex === activeCut) : grades;
  const activeSummary = summarizeGrades(visibleGrades);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Grade | null>(null);
  const area = AREA_INFO[course.area];
  const visual = getVisualStatus(status, locked);
  const state = STATUS_INFO[visual];
  const [description, setDescription] = useState("");
  const [score, setScore] = useState("");
  const [weight, setWeight] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const summary = summarizeGrades(grades, cutWeights);
  const notesBusy = saving || deleting !== null || configuring || configuredWeights === undefined;
  const full = activeSummary.isFinal;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const scoreNum = Number(score);
    const weightNum = Number(weight);
    if (!description.trim()) {
      setError("Escribe de qué trata la nota.");
      return;
    }
    if (!score.trim() || !Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > 5) {
      setError("La nota debe estar entre 0.0 y 5.0.");
      return;
    }
    if (!weight.trim() || !Number.isFinite(weightNum) || weightNum <= 0 || weightNum > 100) {
      setError("El porcentaje debe estar entre 0.01 y 100.");
      return;
    }
    if (full || weightNum > activeSummary.weightRemaining + 0.000001) {
      setError(`Te queda ${activeSummary.weightRemaining.toFixed(2)}% disponible ${byCuts ? "en este corte" : "en esta materia"}.`);
      return;
    }
    setSaving(true);
    try {
      const res = await addGrade(course.code, description.trim(), scoreNum, weightNum, activeCut);
      if (!res.ok) {
        setError(res.error ?? "Algo salió mal.");
        return;
      }
      setDescription("");
      setScore("");
      setWeight("");
    } catch {
      setError("No se pudo registrar la nota. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setDeleting(id);
    setError(null);
    try {
      await deleteGrade(id);
    } catch {
      setError("No se pudo eliminar la nota.");
    } finally {
      setDeleting(null);
    }
  }

  function selectCut(index: number) {
    setSelectedCut(index);
    setDescription("");
    setScore("");
    setWeight("");
    setError(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {isFolia ? (
        <section className="rounded-[24px] bg-[linear-gradient(135deg,#103622,#204b34)] p-5 text-[#faf4e5] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-[1_1_15rem]">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#d1dfc9]">
                <span className="size-2.5 shrink-0 rounded-full border border-[#d1dfc9]/75" style={{ background: area.bg }} />
                {area.label}
              </p>
              <h2 className="mt-2 break-words font-display text-2xl font-extrabold leading-tight sm:text-3xl">{course.name}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#d1dfc9] sm:text-sm">
                <span>{course.code}</span><span aria-hidden="true">·</span>
                <span>{course.credits} {course.credits === 1 ? "crédito" : "créditos"}</span><span aria-hidden="true">·</span>
                <span>Semestre {course.level}</span>
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold" style={{ background: `var(--folia-${visual}-surface)`, color: "var(--color-ink)" }}>
              <span className="size-2 rounded-full" style={{ background: state.bg }} />
              {state.label}
            </span>
          </div>
          {gradesStatus === "ready" && configuredWeights !== undefined && !configuring && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#476b51] pt-4">
              <div>
                <p className="text-xs font-semibold text-[#d1dfc9]">Método de evaluación</p>
                <p className="mt-0.5 text-sm font-bold">{byCuts ? `Por cortes · ${cutWeights.length} cortes` : "Sin cortes"}</p>
              </div>
              <button type="button" disabled={saving || deleting !== null} onClick={() => setConfiguring(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[#e4ecd7] px-3.5 py-2 text-xs font-bold text-[#194d31] transition-colors hover:bg-[#f3f5e7] disabled:opacity-50">
                <IconSettings className="h-4 w-4" /> Configurar evaluación
              </button>
            </div>
          )}
        </section>
      ) : (
      <div
        className="rounded-2xl border border-ink/15 p-5 shadow-hard"
        style={{ background: area.bg, color: area.text }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold opacity-85">{area.label}</p>
            <h2 className="mt-1 font-display text-xl font-extrabold">{course.name}</h2>
            <p className="mt-1 text-xs font-bold opacity-85">
              {course.code} · {course.credits} créditos · Semestre {course.level}
            </p>
          </div>
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold shadow-hard-sm"
            style={{ background: state.bg, color: state.text }}
          >
            {visual === "completed" && <span aria-hidden="true">✓</span>}
            {state.label}
          </span>
        </div>
      </div>
      )}

      {gradesStatus !== "ready" ? (
        <div className={isFolia ? `${foliaPanel} p-5 text-sm font-semibold` : "rounded-3xl border-2 border-ink bg-cream p-5 text-sm font-semibold"}>
          {gradesStatus === "loading" ? "Cargando notas y evaluación…" : "No se pudieron cargar tus notas. Recarga la página para volver a intentarlo."}
        </div>
      ) : <>
        {configuredWeights === undefined || configuring ? (
          <EvaluationSetup current={configuredWeights} grades={grades} isFolia={isFolia}
            onSave={(weights, convertExisting) => saveEvaluation(course.code, weights, convertExisting)}
            onClose={() => {setConfiguring(false); selectCut(1)}}/>
        ) : !isFolia && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-cream px-4 py-3 shadow-hard-sm">
            <div>
              <p className="text-xs font-semibold text-ink/60">Método de evaluación</p>
              <p className="font-display text-sm font-bold">{byCuts ? `Por cortes · ${cutWeights.length} cortes` : "Sin cortes"}</p>
            </div>
            <button type="button" disabled={saving || deleting !== null} onClick={() => setConfiguring(true)}
              className="rounded-xl border-2 border-ink px-3 py-2 text-xs font-bold hover:bg-paper-deep disabled:opacity-50">Configurar evaluación</button>
          </div>
        )}
        {(configuredWeights !== undefined || grades.length > 0) && <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SummaryTile
          isFolia={isFolia}
          label="Llevas acumulado"
          value={isFolia ? summary.accumulated.toFixed(2) : `${summary.accumulated.toFixed(2)} / ${MAX_SCORE.toFixed(1)}`}
          suffix={isFolia ? `/ ${MAX_SCORE.toFixed(1)}` : undefined}
          progress={summary.weightEntered}
          sub={`${formatPercent(summary.weightEntered)}% de la materia evaluado`}
        />
        {summary.isFinal ? (
          <SummaryTile
            isFolia={isFolia}
            label="Nota final"
            value={summary.accumulated.toFixed(2)}
            sub={summary.accumulated >= PASSING_SCORE ? "Aprobada" : "Reprobada"}
            tone={summary.accumulated >= PASSING_SCORE ? "good" : "bad"}
          />
        ) : summary.guaranteedPass ? (
          <SummaryTile
            isFolia={isFolia}
            label="Ya la pasaste"
            value="✓"
            sub={`Aunque saques 0 en el ${formatPercent(summary.weightRemaining)}% restante, apruebas.`}
            tone="good"
          />
        ) : summary.impossibleToPass ? (
          <SummaryTile
            isFolia={isFolia}
            label="Ya no es posible pasarla"
            value="—"
            sub="Ni sacando 5.0 en lo que falta llegas a 3.0."
            tone="bad"
          />
        ) : summary.neededOnRemaining !== null ? (
          <SummaryTile
            isFolia={isFolia}
            label={`Necesitas en el ${formatPercent(summary.weightRemaining)}% restante`}
            value={summary.neededOnRemaining.toFixed(2)}
            sub="Para llegar a 3.0 y pasar la materia"
          />
        ) : (
          <SummaryTile
            isFolia={isFolia}
            label="Aún sin notas"
            value="—"
            sub="Agrega tu primera nota para ver el cálculo."
          />
        )}
      </div>

      {byCuts && (
        <section className={isFolia ? `${foliaPanel} p-4 sm:p-5` : "rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard"}>
          <h2 className={isFolia ? "mb-3 font-display text-lg font-extrabold" : "mb-3 font-display text-sm font-bold"}>Cortes</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cutWeights.map((cutWeight, index) => {
              const number = index + 1;
              const cut = summarizeGrades(grades.filter(grade => grade.cutIndex === number));
              return (
                <button key={number} type="button" aria-pressed={activeCut === number}
                  disabled={saving || deleting !== null || configuring}
                  onClick={() => selectCut(number)}
                  className={isFolia
                    ? `min-w-0 rounded-2xl border p-4 text-left transition disabled:opacity-70 ${activeCut === number ? "border-[#719475] bg-[#e4eddb]" : "border-[#deded0] bg-[#fffdf7] hover:bg-[#f1f4e9]"}`
                    : "min-w-0 rounded-2xl border-2 p-3 text-left transition disabled:opacity-70 " + (activeCut === number ? "border-cobalt bg-blue-50 shadow-hard-sm" : "border-ink/25 bg-white hover:border-ink")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold">Corte {number}</span>
                    <span className={isFolia ? "rounded-full bg-[#f3efdf] px-2 py-1 text-[11px] font-bold text-[#53674f]" : "rounded-full bg-paper-deep px-2 py-1 text-[11px] font-bold"}>{formatPercent(cutWeight)}% del semestre</span>
                  </div>
                  <p className={isFolia ? "mt-3 text-2xl font-extrabold tabular-nums text-cobalt" : "mt-2 text-xl font-bold text-cobalt"}>{cut.currentAverage === null ? "—" : cut.currentAverage.toFixed(2)} <span className="text-xs text-ink/50">/ 5.0</span></p>
                  <p className="text-xs text-ink/65">{cut.isFinal ? "Nota del corte" : "Promedio de notas registradas"}</p>
                  <div className={isFolia ? "mt-3 h-2 overflow-hidden rounded-full bg-[#dbe3d1]" : "mt-3 h-2 overflow-hidden rounded-full bg-ink/10"}>
                    <div className="h-full rounded-full bg-cobalt" style={{width: `${Math.min(100, cut.weightEntered)}%`}}/>
                  </div>
                  <div className="mt-1 flex flex-wrap justify-between gap-1 text-[11px] font-semibold text-ink/65">
                    <span>{formatPercent(cut.weightEntered)}% evaluado</span>
                    <span>Aporte: {(cut.accumulated * cutWeight / 100).toFixed(2)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <section className={isFolia ? `${foliaPanel} p-4 sm:p-5` : "rounded-3xl border-[2.5px] border-ink bg-cream p-4 shadow-hard sm:p-5"}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className={isFolia ? "font-display text-lg font-extrabold text-ink" : "font-display text-base font-bold text-ink"}>{byCuts ? `Notas · Corte ${activeCut}` : "Notas registradas"}</h3>
          <span className={"rounded-full px-3 py-1 text-xs font-bold " +
            (isFolia ? (full ? "bg-[#e4eddb] text-[#315c3f]" : "bg-[#f1e9d6] text-[#695326]") : full ? "bg-green-100 text-green-800" : "bg-paper-deep text-ink/75")}>
            {full ? "100% evaluado" : `${formatPercent(activeSummary.weightRemaining)}% disponible`}
          </span>
        </div>
        {visibleGrades.length === 0 ? (
          <p className={isFolia ? "rounded-xl bg-[#eeeee4] p-4 text-center text-sm font-semibold text-[#627567]" : "rounded-xl border border-dashed border-ink/30 p-4 text-center text-sm font-semibold text-ink/50"}>
            {byCuts ? "Todavía no has agregado notas de este corte." : "Todavía no has agregado notas de esta materia."}
          </p>
        ) : (
          <div className={isFolia ? "overflow-hidden rounded-2xl border border-[#e0e3d6] bg-[#fffdf7]" : "overflow-hidden rounded-2xl border-2 border-ink/15 bg-white"}>
            <div className={`hidden grid-cols-[minmax(0,1fr)_100px_110px_165px] gap-3 px-3 py-2 text-[11px] font-bold uppercase tracking-wide xl:grid ${isFolia ? "bg-[#eeeee4] text-[#627567]" : "bg-paper-deep/40 text-ink/60"}`}>
              <span>Actividad</span><span>Nota</span><span>Peso</span><span className="text-right">Acciones</span>
            </div>
            <ul className={isFolia ? "divide-y divide-[#e3e0d4]" : "divide-y divide-ink/15"}>
              {visibleGrades.map(grade => (
                <li key={grade.id} className="grid grid-cols-2 items-center gap-2 px-3 py-3 xl:grid-cols-[minmax(0,1fr)_100px_110px_165px] xl:gap-3">
                  <span className="col-span-2 min-w-0 break-words text-sm font-bold xl:col-span-1">{grade.description}</span>
                  <div>
                    <span className="block text-[11px] font-bold text-ink/50 xl:hidden">Nota</span>
                    <span className={`font-display tabular-nums ${isFolia ? "text-lg font-extrabold" : "text-base font-bold"} ${grade.score >= PASSING_SCORE ? "text-green-700" : "text-tomato"}`}>{grade.score.toFixed(2)}</span>
                    <span className="text-xs text-ink/55"> / 5</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-bold text-ink/50 xl:hidden">Peso</span>
                    <span className="text-sm font-bold tabular-nums">{formatPercent(grade.weight, 6)}%</span>
                  </div>
                  <div className="col-span-2 flex flex-wrap justify-end gap-2 xl:col-span-1">
                    <button type="button" disabled={notesBusy} aria-label={`Editar nota ${grade.description}`}
                      onClick={() => {setError(null); setEditingGrade(grade)}}
                      className={isFolia ? "rounded-lg bg-[#e4eddb] px-2.5 py-1.5 text-xs font-bold text-cobalt hover:bg-[#d8e6cf] disabled:opacity-40" : "rounded-lg border border-cobalt/30 bg-cream px-2.5 py-1.5 text-xs font-bold text-cobalt hover:bg-cobalt hover:text-cream disabled:opacity-40"}>
                      Editar
                    </button>
                    <button type="button" disabled={notesBusy} aria-label={`Eliminar nota ${grade.description}`}
                      onClick={() => {setError(null); setPendingDelete(grade)}}
                      className={isFolia ? "flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#a34530] hover:bg-[#f8e1d7] disabled:opacity-40" : "flex items-center gap-1 rounded-lg border border-tomato/35 bg-cream px-2.5 py-1.5 text-xs font-bold text-tomato hover:bg-tomato hover:text-cream disabled:opacity-40"}>
                      <IconTrash className="h-3.5 w-3.5" /> Eliminar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {full && (
          <div className={isFolia ? "mt-3 flex items-start gap-2 rounded-xl bg-[#e8efdd] px-3 py-2.5 text-sm font-semibold text-[#315c3f]" : "mt-3 flex items-start gap-2 rounded-xl border border-green-600/30 bg-green-50 px-3 py-2.5 text-sm font-semibold text-green-800"}>
            <span aria-hidden="true">✓</span>
            <p>{byCuts ? "Corte completado." : "Evaluación completada."} Puedes editar o eliminar las notas registradas.</p>
          </div>
        )}
        {configuredWeights !== undefined && !configuring && !full && (
          <form onSubmit={handleAdd} className={`mt-4 grid grid-cols-2 items-end gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(100px,0.32fr)_minmax(128px,0.4fr)_auto] ${isFolia ? "rounded-2xl bg-[#eef1e6] p-4" : ""}`}>
            {isFolia && <h4 className="col-span-full text-sm font-extrabold text-[#315c3f]">Registrar nota</h4>}
            <label className="col-span-2 min-w-0 text-xs font-bold xl:col-span-1">
              Actividad
              <input required value={description} onChange={e => setDescription(e.target.value)}
                placeholder="Ej. Parcial 1"
                className="mt-1 block w-full min-w-0 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold placeholder-ink/40 outline-none focus:ring-2 focus:ring-cobalt"/>
            </label>
            <label className="min-w-0 text-xs font-bold">
              Nota / 5
              <input required value={score} onChange={e => setScore(e.target.value)}
                type="number" step="0.01" min="0" max="5" placeholder="4.5"
                className="mt-1 block w-full min-w-0 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold placeholder-ink/40 outline-none focus:ring-2 focus:ring-cobalt"/>
            </label>
            <label className="min-w-0 text-xs font-bold">
              Peso {byCuts ? "del corte" : "de la materia"}
              <span className="mt-1 flex items-center gap-1 rounded-xl border-2 border-ink bg-white px-3 py-2 focus-within:ring-2 focus-within:ring-cobalt">
                <input required value={weight} onChange={e => setWeight(e.target.value)}
                  type="number" step="0.01" min="0.01" max="100" placeholder="12.5"
                  className="min-w-0 w-full bg-transparent text-sm font-semibold placeholder-ink/40 outline-none"/>
                <span aria-hidden="true" className="text-sm text-ink/60">%</span>
              </span>
            </label>
            <button type="submit" disabled={saving || deleting !== null}
              className={`col-span-2 flex items-center justify-center gap-1.5 rounded-xl border-2 border-ink ${isFolia ? "bg-cobalt" : "bg-grass"} px-4 py-2 text-sm font-bold text-cream shadow-hard-sm transition hover:-translate-y-0.5 disabled:opacity-50 xl:col-span-1`}>
              <IconPlus className="h-4 w-4" />
              {saving ? "Guardando…" : "Agregar"}
            </button>
          </form>
        )}
        {error && (
          <p className="mt-2 rounded-xl border-2 border-tomato bg-tomato/10 px-3 py-2 text-sm font-semibold text-tomato">
            {error}
          </p>
        )}
      </section>
      {editingGrade && <EditGradeDialog
        key={editingGrade.id}
        grade={editingGrade}
        maxWeight={Math.max(0, Math.round((100 - visibleGrades.filter(grade => grade.id !== editingGrade.id)
          .reduce((sum, grade) => sum + grade.weight, 0)) * 1e6) / 1e6)}
        onDismiss={() => setEditingGrade(null)}
        onSave={(description, score, weight) => updateGrade(editingGrade, description, score, weight)}
      />}
      {pendingDelete && <ConfirmDialog
        title="¿Eliminar esta nota?"
        message={`Se eliminará «${pendingDelete.description}» y se recalculará la evaluación.`}
        action="Eliminar"
        onDismiss={() => setPendingDelete(null)}
        onConfirm={() => {setPendingDelete(null); void handleDelete(pendingDelete.id)}}
      />}
      </>}
      </>}
    </div>
  );
}

function formatPercent(value: number, maximumFractionDigits = 2) {
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits }).format(value);
}

function SummaryTile({
  label,
  value,
  sub,
  tone,
  suffix,
  progress,
  isFolia = false,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "good" | "bad";
  suffix?: string;
  progress?: number;
  isFolia?: boolean;
}) {
  const color =
    tone === "good" ? "var(--color-grass)" : tone === "bad" ? "var(--color-tomato)" : "var(--color-cobalt)";
  if (isFolia) {
    return (
      <section className={`min-w-0 rounded-[22px] border border-[#deded0] p-5 ${tone === "good" ? "bg-[#e8efdd]" : tone === "bad" ? "bg-[#f8e1d7]" : "bg-[#fdf9f2]"}`}>
        <h3 className="text-sm font-bold text-[#526b57]">{label}</h3>
        <p className="mt-2 font-display text-4xl font-extrabold leading-tight tabular-nums" style={{ color }}>
          {value}{suffix && <span className="ml-1.5 text-base font-semibold text-ink/60">{suffix}</span>}
        </p>
        {progress !== undefined && (
          <div role="progressbar" aria-label="Porcentaje evaluado de la materia" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, Math.max(0, progress)))} className="mt-3 h-2 overflow-hidden rounded-full bg-[#e3e4d5]">
            <div className="h-full rounded-full bg-grass" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
          </div>
        )}
        <p className="mt-2 text-xs font-semibold text-ink/65">{sub}</p>
      </section>
    );
  }
  return (
    <div className="rounded-2xl border border-[#d9caa8] bg-cream p-5 shadow-hard">
      <p className="text-xs font-bold uppercase tracking-wide text-ink/55">{label}</p>
      <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums" style={{ color }}>
        {value}
      </p>
      {progress !== undefined && (
        <div
          role="progressbar"
          aria-label="Porcentaje evaluado de la materia"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.min(100, Math.max(0, progress)))}
          className="mt-3 h-2 overflow-hidden rounded-full bg-paper-deep"
        >
          <div
            className="h-full rounded-full bg-cobalt"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
      <p className="mt-2 text-xs font-semibold text-ink/65">
        {tone === "good" && <span aria-hidden="true" className="mr-1 text-grass">✓</span>}
        {sub}
      </p>
    </div>
  );
}
