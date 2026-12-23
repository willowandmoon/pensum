"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import Dropdown from "@/components/Dropdown";
import PlannerGrid from "@/components/PlannerGrid";
import SchedulePicker from "@/components/SchedulePicker";
import { IconBook, IconPlus, IconTrash } from "@/components/doodles";
import { useApp } from "@/lib/AppContext";
import {
  buildScheduleBlocks,
  EMPTY_PLANNER,
  formatGroupSlots,
  generateCombinations,
  minutesToTime,
  sortSchedules,
  timeToMinutes,
  type BlockedWindow,
  type PlannerData,
  type PlannerGroup,
  type PlannerSavedOption,
  type PlannerSlot,
  type SortMode,
} from "@/lib/planner";
import { AREA_INFO, DAY_LABELS, getVisualStatus, STATUS_INFO } from "@/lib/types";

type Tab = "courses" | "combinations" | "options";

interface GroupModalState {
  courseCode: string;
  groupId: string | null; // null = nuevo grupo
  label: string;
  note: string;
  slots: PlannerSlot[];
  different: boolean;
}

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "fewest-days", label: "Menos días en la U" },
  { value: "fewest-gaps", label: "Menos huecos entre clases" },
  { value: "latest-start", label: "Entrar más tarde" },
  { value: "earliest-end", label: "Salir más temprano" },
];

const classicPanel = "min-w-0 rounded-2xl border border-[#d9caa8] bg-cream p-4 shadow-hard sm:p-5";
const foliaPanel = "min-w-0 rounded-[22px] border border-[#deded0] bg-[#fdf9f2] p-4 sm:p-5";
const classicButton = "rounded-xl border border-[#d9caa8] bg-cream px-3 py-2 text-sm font-bold transition hover:bg-paper-deep disabled:opacity-45";
const foliaButton = "rounded-xl border border-[#c8d4c2] px-3 py-2 text-sm font-bold transition-colors hover:brightness-95 disabled:opacity-45";

function makeId(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatGaps(minutes: number): string {
  if (minutes <= 0) return "Sin huecos";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min en huecos`;
  if (m === 0) return `${h} h en huecos`;
  return `${h} h ${m} min en huecos`;
}

function plural(count: number, singular: string, pluralWord: string) {
  return `${count} ${count === 1 ? singular : pluralWord}`;
}

export default function PlanificadorPage() {
  const { user, courses, statuses, lockedCodes, courseByCode, designVersion } = useApp();
  const isFolia = designVersion === "folia";
  const panel = isFolia ? foliaPanel : classicPanel;
  const btn = isFolia ? foliaButton : classicButton;

  const [data, setData] = useState<PlannerData>(EMPTY_PLANNER);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [tab, setTab] = useState<Tab>("courses");
  const [courseToAdd, setCourseToAdd] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("fewest-days");
  const [comboIndex, setComboIndex] = useState(0);
  const [blockedWindow, setBlockedWindow] = useState<BlockedWindow>({
    enabled: false,
    days: [0, 1, 2, 3, 4],
    startTime: "08:00",
    endTime: "17:00",
  });
  const [showCustomBlock, setShowCustomBlock] = useState(false);
  const [activeOptionId, setActiveOptionId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [groupModal, setGroupModal] = useState<GroupModalState | null>(null);
  const [modalError, setModalError] = useState("");
  const [confirmRemoveCourse, setConfirmRemoveCourse] = useState<string | null>(null);
  const [confirmDeleteOption, setConfirmDeleteOption] = useState<PlannerSavedOption | null>(null);
  const [savedToast, setSavedToast] = useState("");

  const dialogRef = useRef<HTMLDialogElement>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    fetch(`/api/planner?email=${encodeURIComponent(user.email)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("No se pudo cargar el planificador.");
        const json = await res.json();
        if (!active) return;
        const loaded: PlannerData = json.data ?? EMPTY_PLANNER;
        setData(loaded);
        if (loaded.options.length > 0) {
          setActiveOptionId(loaded.options[0].id);
        }
        setLoadState("ready");
      })
      .catch(() => {
        if (active) setLoadState("error");
      });
    return () => {
      active = false;
    };
  }, [user.email]);

  function commitData(updater: (prev: PlannerData) => PlannerData) {
    setData((prev) => {
      const next = updater(prev);
      setSaveState("saving");
      const payload = next;
      saveQueue.current = saveQueue.current
        .then(async () => {
          const res = await fetch("/api/planner", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: user.email, data: payload }),
          });
          if (!res.ok) throw new Error("Error al guardar");
          setSaveState("saved");
        })
        .catch(() => {
          setSaveState("error");
        });
      return next;
    });
  }

  function showToast(msg: string) {
    setSavedToast(msg);
    window.setTimeout(() => {
      setSavedToast((curr) => (curr === msg ? "" : curr));
    }, 2400);
  }

  const plannedCodes = useMemo(
    () => new Set(data.courses.map((c) => c.courseCode)),
    [data.courses]
  );

  // Solo mostrar materias disponibles (desbloqueadas por prerrequisitos y aún no vistas).
  const addCourseOptions = useMemo(() => {
    return courses
      .filter(
        (c) =>
          !plannedCodes.has(c.code) &&
          getVisualStatus(statuses[c.code] ?? "pending", lockedCodes.has(c.code)) === "available"
      )
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
      .map((c) => ({
        value: c.code,
        label: `${c.name} (${c.credits} cr · Sem ${c.level})`,
        group: `Semestre ${c.level}`,
      }));
  }, [courses, plannedCodes, statuses, lockedCodes]);

  const enabledCourses = useMemo(
    () => data.courses.filter((c) => c.enabled),
    [data.courses]
  );
  const enabledCredits = useMemo(
    () => enabledCourses.reduce((sum, c) => sum + (courseByCode.get(c.courseCode)?.credits ?? 0), 0),
    [enabledCourses, courseByCode]
  );

  const generated = useMemo(
    () => generateCombinations(data.courses, 120, blockedWindow),
    [data.courses, blockedWindow]
  );
  const sortedSchedules = useMemo(
    () => sortSchedules(generated.schedules, sortMode),
    [generated.schedules, sortMode]
  );
  const safeComboIndex = sortedSchedules.length
    ? Math.min(comboIndex, sortedSchedules.length - 1)
    : 0;
  const activeCombo = sortedSchedules[safeComboIndex] ?? null;

  const activeOption = useMemo(
    () => data.options.find((o) => o.id === activeOptionId) ?? data.options[0] ?? null,
    [data.options, activeOptionId]
  );

  const activeOptionResult = useMemo(() => {
    if (!activeOption) return null;
    return buildScheduleBlocks(data.courses, activeOption.selections);
  }, [activeOption, data.courses]);

  const activeOptionCredits = useMemo(() => {
    if (!activeOption) return 0;
    return Object.keys(activeOption.selections).reduce(
      (sum, code) => sum + (courseByCode.get(code)?.credits ?? 0),
      0
    );
  }, [activeOption, courseByCode]);

  const activeOptionCourseCount = activeOption ? Object.keys(activeOption.selections).length : 0;

  function handleAddCourse() {
    if (!courseToAdd || plannedCodes.has(courseToAdd)) return;
    const code = courseToAdd;
    setCourseToAdd("");
    commitData((prev) => ({
      ...prev,
      courses: [...prev.courses, { courseCode: code, enabled: true, groups: [] }],
    }));
  }

  function handleToggleCourse(courseCode: string) {
    setComboIndex(0);
    commitData((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.courseCode === courseCode ? { ...c, enabled: !c.enabled } : c
      ),
    }));
  }

  function removeCourseConfirmed(courseCode: string) {
    setComboIndex(0);
    commitData((prev) => ({
      courses: prev.courses.filter((c) => c.courseCode !== courseCode),
      options: prev.options.map((opt) => {
        if (!(courseCode in opt.selections)) return opt;
        const copy = { ...opt.selections };
        delete copy[courseCode];
        return { ...opt, selections: copy };
      }),
    }));
  }

  function openGroupModal(courseCode: string, existing?: PlannerGroup) {
    setModalError("");
    const course = data.courses.find((c) => c.courseCode === courseCode);
    const nextNumber = (course?.groups.length ?? 0) + 1;
    const slots: PlannerSlot[] = existing
      ? existing.slots.map((s) => ({ ...s }))
      : [{ dayOfWeek: 0, startTime: "08:00", endTime: "10:00" }];
    const hasDifferent =
      slots.length > 1 &&
      slots.some((s) => s.startTime !== slots[0].startTime || s.endTime !== slots[0].endTime);
    setGroupModal({
      courseCode,
      groupId: existing?.id ?? null,
      label: existing?.label ?? `Grupo ${nextNumber}`,
      note: existing?.note ?? "",
      slots,
      different: hasDifferent,
    });
    dialogRef.current?.showModal();
  }

  function saveGroupModal(e: React.FormEvent) {
    e.preventDefault();
    if (!groupModal) return;
    setModalError("");
    const label = groupModal.label.trim();
    const note = groupModal.note.trim();
    if (!label) {
      setModalError("Escribe un nombre para el grupo (ej. Grupo 1).");
      return;
    }
    if (!groupModal.slots.length) {
      setModalError("Selecciona al menos un día de la semana.");
      return;
    }
    const normalizedSlots = (
      groupModal.different
        ? groupModal.slots
        : groupModal.slots.map((s) => ({
            dayOfWeek: s.dayOfWeek,
            startTime: groupModal.slots[0].startTime,
            endTime: groupModal.slots[0].endTime,
          }))
    ).sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));

    for (const s of normalizedSlots) {
      if (timeToMinutes(s.endTime) <= timeToMinutes(s.startTime)) {
        setModalError("La hora de fin debe ser posterior a la hora de inicio.");
        return;
      }
    }

    const newGroup: PlannerGroup = {
      id: groupModal.groupId ?? makeId("grp"),
      label,
      ...(note ? { note } : {}),
      slots: normalizedSlots,
    };

    const targetCode = groupModal.courseCode;
    const editingId = groupModal.groupId;

    setComboIndex(0);
    commitData((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => {
        if (c.courseCode !== targetCode) return c;
        const groups = editingId
          ? c.groups.map((g) => (g.id === editingId ? newGroup : g))
          : [...c.groups, newGroup];
        return { ...c, groups };
      }),
    }));

    dialogRef.current?.close();
    setGroupModal(null);
  }

  function deleteGroup(courseCode: string, groupId: string) {
    setComboIndex(0);
    commitData((prev) => ({
      courses: prev.courses.map((c) =>
        c.courseCode === courseCode
          ? { ...c, groups: c.groups.filter((g) => g.id !== groupId) }
          : c
      ),
      options: prev.options.map((opt) => {
        if (opt.selections[courseCode] !== groupId) return opt;
        const copy = { ...opt.selections };
        delete copy[courseCode];
        return { ...opt, selections: copy };
      }),
    }));
  }

  function saveCombinationAsOption(selections: Record<string, string>) {
    const id = makeId("opt");
    const name = `Opción ${data.options.length + 1}`;
    commitData((prev) => ({
      ...prev,
      options: [...prev.options, { id, name, selections: { ...selections } }],
    }));
    setActiveOptionId(id);
    showToast(`Guardada como «${name}».`);
  }

  function createManualOption(prefillFirstGroup = false) {
    const id = makeId("opt");
    const name = `Opción ${data.options.length + 1}`;
    const selections: Record<string, string> = {};
    if (prefillFirstGroup) {
      for (const c of data.courses) {
        if (c.enabled && c.groups.length > 0) {
          selections[c.courseCode] = c.groups[0].id;
        }
      }
    }
    commitData((prev) => ({
      ...prev,
      options: [...prev.options, { id, name, selections }],
    }));
    setActiveOptionId(id);
    setTab("options");
  }

  function duplicateOption(opt: PlannerSavedOption) {
    const id = makeId("opt");
    const name = `${opt.name} (copia)`.slice(0, 60);
    commitData((prev) => ({
      ...prev,
      options: [...prev.options, { id, name, selections: { ...opt.selections } }],
    }));
    setActiveOptionId(id);
  }

  function updateOptionSelection(optionId: string, courseCode: string, groupId: string) {
    commitData((prev) => ({
      ...prev,
      options: prev.options.map((opt) => {
        if (opt.id !== optionId) return opt;
        const nextSelections = { ...opt.selections };
        if (!groupId) delete nextSelections[courseCode];
        else nextSelections[courseCode] = groupId;
        return { ...opt, selections: nextSelections };
      }),
    }));
  }

  function commitRename(optionId: string) {
    const trimmed = renameText.trim();
    setRenamingId(null);
    if (!trimmed) return;
    commitData((prev) => ({
      ...prev,
      options: prev.options.map((opt) =>
        opt.id === optionId ? { ...opt, name: trimmed.slice(0, 60) } : opt
      ),
    }));
  }

  function deleteOptionConfirmed(optionId: string) {
    commitData((prev) => {
      const remaining = prev.options.filter((o) => o.id !== optionId);
      if (activeOptionId === optionId) {
        setActiveOptionId(remaining[0]?.id ?? null);
      }
      return { ...prev, options: remaining };
    });
  }

  const modalCourse = groupModal ? courseByCode.get(groupModal.courseCode) : null;

  return (
    <div className={`mx-auto w-full max-w-[1700px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8 ${isFolia ? "space-y-5" : "space-y-4"}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Planificador</h1>
          <p className={isFolia ? "mt-1 text-sm font-semibold text-[#627567]" : "text-xs font-semibold text-ink/60 sm:text-sm"}>
            Simula grupos y compara posibles horarios para el siguiente semestre.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isFolia ? (
            <div className="flex items-center gap-4 rounded-2xl bg-[#194d31] px-4 py-2.5 text-[#faf4e5]">
              <div>
                <p className="text-xl font-extrabold leading-none tabular-nums">{enabledCourses.length}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#d1dfc9]">{enabledCourses.length === 1 ? "Materia activa" : "Materias activas"}</p>
              </div>
              <div className="self-stretch border-l border-[#52765c]" />
              <div>
                <p className="text-xl font-extrabold leading-none tabular-nums">{enabledCredits}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#d1dfc9]">{enabledCredits === 1 ? "Crédito" : "Créditos"}</p>
              </div>
            </div>
          ) : (
            <span className="rounded-full border-2 border-ink bg-cream px-3 py-1.5 text-xs font-bold shadow-hard-sm">
              {plural(enabledCourses.length, "materia activa", "materias activas")} ·{" "}
              {plural(enabledCredits, "crédito", "créditos")}
            </span>
          )}
          {saveState === "saving" && (
            <span className="rounded-full bg-paper-deep px-3 py-1.5 text-xs font-bold text-ink/70">
              Guardando…
            </span>
          )}
          {saveState === "saved" && (
            <span className="rounded-full bg-green-100 px-3 py-1.5 text-xs font-bold text-green-800">
              Guardado
            </span>
          )}
          {saveState === "error" && (
            <span className="rounded-full bg-red-100 px-3 py-1.5 text-xs font-bold text-red-800">
              No se pudo guardar
            </span>
          )}
        </div>
      </header>

      {savedToast && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-green-100 px-4 py-2.5 text-sm font-bold text-green-900 shadow-hard-sm"
        >
          <span>{savedToast}</span>
          <button
            type="button"
            onClick={() => setTab("options")}
            className="text-xs font-extrabold underline"
          >
            Ver en Mis opciones →
          </button>
        </div>
      )}

      <nav
        aria-label="Secciones del planificador"
        className={isFolia ? "flex w-fit max-w-full flex-wrap gap-1.5 rounded-2xl border border-[#deded0] bg-[#f1efe5] p-1.5" : "flex flex-wrap gap-2"}
      >
        {(
          [
            { id: "courses", label: "Materias y grupos", badge: data.courses.length },
            { id: "combinations", label: "Combinaciones", badge: sortedSchedules.length },
            { id: "options", label: "Mis opciones", badge: data.options.length },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(item.id)}
              className={[
                isFolia ? "inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors" : "inline-flex items-center gap-2 rounded-xl border-2 border-ink px-3.5 py-2 text-sm font-bold transition",
                isFolia ? (active ? "bg-cobalt text-cream" : "text-[#526b57] hover:bg-[#e4eddb]") : active
                  ? "bg-cobalt text-cream shadow-hard-sm"
                  : "bg-cream text-ink hover:bg-paper-deep",
              ].join(" ")}
            >
              <span>{item.label}</span>
              <span
                className={[
                  "rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums",
                  isFolia ? (active ? "bg-[#e4ecd7] text-[#194d31]" : "bg-[#e3e6d5] text-[#526b57]") : active ? "bg-cream text-ink" : "bg-paper-deep text-ink/75",
                ].join(" ")}
              >
                {item.badge}
              </span>
            </button>
          );
        })}
      </nav>

      {loadState === "loading" ? (
        <div className={panel}>
          <p className="text-sm font-semibold text-ink/60">Cargando tu planificador…</p>
        </div>
      ) : loadState === "error" ? (
        <div className={panel}>
          <p className="text-sm font-bold text-red-700">
            No se pudo cargar tu planificador. Recarga la página para intentarlo de nuevo.
          </p>
        </div>
      ) : tab === "courses" ? (
        <div className="space-y-4">
          <section className={isFolia ? `${panel} grid items-center gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]` : panel} aria-labelledby="add-course-title">
            <div className={isFolia ? "flex items-start gap-3" : ""}>
              {isFolia && <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e4eddb] text-cobalt"><IconBook className="size-5" /></span>}
              <div>
                <h2 id="add-course-title" className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-base font-bold"}>
                  Agregar materia al plan
                </h2>
                <p className="mt-1 text-xs font-semibold text-ink/60">
                  {isFolia ? "Selecciona una materia disponible y registra los horarios de sus grupos." : "Las materias disponibles según tus prerrequisitos aparecen primero. Luego agrega los grupos y horarios que ofrece la universidad."}
                </p>
              </div>
            </div>
            <div className={isFolia ? "flex flex-col gap-2 sm:flex-row sm:items-end" : "mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"}>
              <div className="min-w-0 flex-1">
                <Dropdown
                  label="Materia"
                  hideLabel
                  placeholder={
                    addCourseOptions.length
                      ? "Selecciona una materia disponible…"
                      : "Ya agregaste todas tus materias disponibles"
                  }
                  search="Buscar por nombre o código"
                  value={courseToAdd}
                  onChange={setCourseToAdd}
                  options={addCourseOptions}
                />
              </div>
              <button
                type="button"
                disabled={!courseToAdd}
                onClick={handleAddCourse}
                className={btn + ` inline-flex items-center justify-center gap-1.5 ${isFolia ? "bg-cobalt text-cream" : "bg-grass text-cream shadow-hard-sm"}`}
              >
                <IconPlus className="h-4 w-4" />
                Agregar materia
              </button>
            </div>
          </section>

          {data.courses.length === 0 ? (
            <section className={isFolia ? `${panel} p-8 text-center` : "rounded-3xl border-[2.5px] border-dashed border-ink/30 bg-cream/60 p-8 text-center"}>
              <p className="font-display text-base font-bold text-ink">
                Aún no has agregado materias para el próximo semestre
              </p>
              <p className="mt-1 text-sm font-semibold text-ink/60">
                Elige arriba las materias que te gustaría matricular, agrega los grupos disponibles
                de cada una y genera todas las combinaciones sin cruces automáticamente.
              </p>
            </section>
          ) : (
            <>
              <div className={isFolia ? "grid items-start gap-4 xl:grid-cols-2" : "grid gap-4 xl:grid-cols-2"}>
                {data.courses.map((item) => {
                  const course = courseByCode.get(item.courseCode);
                  const visual = course
                    ? getVisualStatus(
                        statuses[course.code] ?? "pending",
                        lockedCodes.has(course.code)
                      )
                    : "available";
                  const statusMeta = STATUS_INFO[visual];
                  const area = course ? AREA_INFO[course.area] : null;

                  return (
                    <section
                      key={item.courseCode}
                      className={[
                        isFolia ? "min-w-0 self-start overflow-hidden rounded-[22px] border border-[#deded0] bg-[#fdf9f2]" : panel,
                        !item.enabled ? "opacity-70" : "",
                      ].join(" ")}
                    >
                      <div className={isFolia ? "border-b border-[#e0e3d6] bg-[#f0f3e8] p-4 sm:p-5" : ""}>
                      <div className={isFolia ? "flex flex-wrap items-start justify-between gap-3" : "flex flex-wrap items-start justify-between gap-2"}>
                        <div className={isFolia ? "min-w-0 flex-[1_1_13rem]" : "min-w-0 flex-1"}>
                          <div className="flex items-center gap-2">
                            <span
                              className={isFolia ? "size-3 shrink-0 rounded-full" : "size-3 shrink-0 rounded-full border border-ink"}
                              style={{ backgroundColor: area?.bg ?? "var(--color-cobalt)" }}
                            />
                            <h3 className={isFolia ? "min-w-0 break-words font-display text-lg font-extrabold leading-snug" : "min-w-0 break-words font-display text-base font-bold"}>
                              {course?.name ?? item.courseCode}
                            </h3>
                          </div>
                          <p className="mt-0.5 pl-5 text-xs font-semibold text-ink/60">
                            {item.courseCode}
                            {course
                              ? ` · ${plural(course.credits, "crédito", "créditos")} · Semestre ${course.level}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={isFolia ? "inline-flex items-center gap-1.5 rounded-full border border-[#d7dfd0] px-2.5 py-1 text-[10px] font-bold" : "rounded-full border border-ink px-2 py-0.5 text-[10px] font-bold"}
                            style={{ backgroundColor: isFolia ? `var(--folia-${visual}-surface)` : statusMeta.bg, color: isFolia ? "var(--color-ink)" : statusMeta.text }}
                          >
                            {isFolia && <span className="size-1.5 rounded-full" style={{ background: statusMeta.bg }} />}
                            {statusMeta.label}
                          </span>
                          <label className={isFolia ? "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#cedbc8] bg-[#fffdf7] px-2.5 py-1 text-xs font-bold" : "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-ink/25 bg-white px-2.5 py-1 text-xs font-bold"}>
                            <input
                              type="checkbox"
                              className={isFolia ? "accent-cobalt" : undefined}
                              checked={item.enabled}
                              onChange={() => handleToggleCourse(item.courseCode)}
                            />
                            Incluir
                          </label>
                          <button
                            type="button"
                            aria-label={`Quitar ${course?.name ?? item.courseCode}`}
                            onClick={() => {
                              if (item.groups.length > 0) setConfirmRemoveCourse(item.courseCode);
                              else removeCourseConfirmed(item.courseCode);
                            }}
                            className={isFolia ? "rounded-lg p-1.5 text-[#a34530] hover:bg-[#f8e1d7]" : "rounded-xl border border-ink/25 p-1.5 text-red-700 hover:bg-red-50"}
                          >
                            <IconTrash className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {isFolia && (
                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#dce3d3] pt-3">
                          <span className="text-xs font-semibold text-[#627567]">{plural(item.groups.length, "grupo registrado", "grupos registrados")}</span>
                          <button type="button" onClick={() => openGroupModal(item.courseCode)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#dce8d3] px-3 py-2 text-xs font-bold text-cobalt transition-colors hover:bg-[#d0e0c8]">
                            <IconPlus className="h-3.5 w-3.5" /> Agregar grupo
                          </button>
                        </div>
                      )}
                      </div>

                      <div className={isFolia ? "space-y-2 p-4 sm:p-5" : "mt-3 space-y-2"}>
                        {item.groups.length === 0 ? (
                          <p className={isFolia ? "rounded-xl bg-[#eeeee4] p-4 text-center text-xs font-semibold text-[#627567]" : "rounded-xl border border-dashed border-ink/25 bg-white/60 px-3 py-3 text-center text-xs font-semibold text-ink/55"}>
                            Sin grupos todavía. Agrega al menos un grupo con su horario para generar
                            combinaciones.
                          </p>
                        ) : (
                          <ul className={isFolia ? "divide-y divide-[#e3e0d4] overflow-x-hidden rounded-xl border border-[#e0e3d6] bg-[#fffdf7] xl:max-h-[360px] xl:overflow-y-auto" : "divide-y divide-ink/15 overflow-hidden rounded-2xl border-2 border-ink/15 bg-white/85"}>
                            {item.groups.map((group) => (
                              <li
                                key={group.id}
                                className={isFolia ? "flex flex-wrap items-center justify-between gap-3 px-3 py-3" : "flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"}
                              >
                                <div className="min-w-0 flex-1">
                                  <p className={isFolia ? "break-words text-sm font-extrabold text-ink" : "text-sm font-bold text-ink"}>
                                    {group.label}
                                    {!isFolia && group.note && (
                                      <span className="ml-1.5 text-xs font-semibold text-ink/55">
                                        · {group.note}
                                      </span>
                                    )}
                                  </p>
                                  {isFolia && group.note && <p className="mt-0.5 break-words text-xs font-semibold text-[#627567]">{group.note}</p>}
                                  <p className={isFolia ? "mt-1 text-xs font-bold text-cobalt" : "mt-0.5 text-xs font-semibold text-cobalt"}>
                                    {formatGroupSlots(group.slots)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openGroupModal(item.courseCode, group)}
                                    className={isFolia ? "rounded-lg bg-[#e4eddb] px-2.5 py-1.5 text-xs font-bold text-cobalt hover:bg-[#d8e6cf]" : "rounded-lg border border-ink/25 px-2.5 py-1 text-xs font-bold text-cobalt hover:bg-blue-50"}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Eliminar ${group.label}`}
                                    onClick={() => deleteGroup(item.courseCode, group.id)}
                                    className={isFolia ? "rounded-lg p-1.5 text-[#a34530] hover:bg-[#f8e1d7]" : "rounded-lg border border-ink/25 p-1 text-red-700 hover:bg-red-50"}
                                  >
                                    <IconTrash className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}

                        {!isFolia && <button
                          type="button"
                          onClick={() => openGroupModal(item.courseCode)}
                          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-ink bg-paper-deep px-3 py-1.5 text-xs font-bold shadow-hard-sm transition hover:-translate-y-0.5"
                        >
                          <IconPlus className="h-3.5 w-3.5" />
                          Agregar grupo
                        </button>}
                      </div>
                    </section>
                  );
                })}
              </div>

              <div className={isFolia ? "flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#d5e1ca] bg-[#e7efdd] p-4 sm:p-5" : "flex flex-wrap items-center justify-between gap-3 rounded-3xl border-[2.5px] border-ink bg-tangerine/35 p-4 shadow-hard"}>
                <p className="text-sm font-bold text-ink">
                  {sortedSchedules.length > 0
                    ? `Encontramos ${generated.truncated ? "más de " : ""}${plural(sortedSchedules.length, "combinación", "combinaciones")} sin cruces.`
                    : "Agrega grupos a tus materias activas para generar combinaciones o crea una opción manual."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTab("combinations")}
                    className={btn + " bg-cobalt text-cream shadow-hard-sm"}
                  >
                    Ver combinaciones →
                  </button>
                  <button
                    type="button"
                    onClick={() => createManualOption(true)}
                    className={btn + " bg-cream text-ink shadow-hard-sm"}
                  >
                    Armar opción manual
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : tab === "combinations" ? (
        <div className="space-y-4">
          <section className={panel} aria-labelledby="blocked-filter-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="blocked-filter-title" className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-sm font-bold"}>
                  Filtro de franja bloqueada
                </h2>
                <p className="text-xs font-semibold text-ink/60">
                  Excluye grupos que tengan clase en horas en las que no puedes estudiar.
                </p>
              </div>
              <div className={isFolia ? "flex flex-wrap gap-1.5 rounded-2xl bg-[#eeeee4] p-1.5" : "flex flex-wrap gap-1.5"}>
                <button
                  type="button"
                  aria-pressed={!blockedWindow.enabled}
                  onClick={() => {
                    setBlockedWindow((prev) => ({ ...prev, enabled: false }));
                    setShowCustomBlock(false);
                    setComboIndex(0);
                  }}
                  className={
                    isFolia ? `rounded-xl px-3 py-2 text-xs font-bold transition-colors ${!blockedWindow.enabled ? "bg-cobalt text-cream" : "text-[#526b57] hover:bg-[#e4eddb]"}` :
                    "rounded-xl border-2 border-ink px-2.5 py-1.5 text-xs font-bold transition " +
                    (!blockedWindow.enabled ? "bg-ink text-cream shadow-hard-sm" : "bg-white hover:bg-paper-deep")
                  }
                >
                  Sin filtro
                </button>
                <button
                  type="button"
                  aria-pressed={
                    blockedWindow.enabled &&
                    blockedWindow.startTime === "08:00" &&
                    blockedWindow.endTime === "17:00" &&
                    blockedWindow.days.join(",") === "0,1,2,3,4"
                  }
                  onClick={() => {
                    setBlockedWindow({
                      enabled: true,
                      days: [0, 1, 2, 3, 4],
                      startTime: "08:00",
                      endTime: "17:00",
                    });
                    setComboIndex(0);
                  }}
                  className={
                    (isFolia ? "rounded-xl px-3 py-2 text-xs font-bold transition-colors " : "rounded-xl border-2 border-ink px-2.5 py-1.5 text-xs font-bold transition ") +
                    (blockedWindow.enabled &&
                    blockedWindow.startTime === "08:00" &&
                    blockedWindow.endTime === "17:00" &&
                    blockedWindow.days.join(",") === "0,1,2,3,4"
                      ? (isFolia ? "bg-cobalt text-cream" : "bg-cobalt text-cream shadow-hard-sm")
                      : isFolia ? "text-[#526b57] hover:bg-[#e4eddb]" : "bg-white hover:bg-paper-deep")
                  }
                >
                  Sin 8:00–17:00 (L–V)
                </button>
                <button
                  type="button"
                  aria-expanded={showCustomBlock}
                  onClick={() => {
                    setShowCustomBlock((v) => !v);
                    if (!blockedWindow.enabled) {
                      setBlockedWindow((prev) => ({ ...prev, enabled: true }));
                      setComboIndex(0);
                    }
                  }}
                  className={
                    isFolia ? `rounded-xl px-3 py-2 text-xs font-bold transition-colors ${showCustomBlock ? "bg-[#dce8d3] text-cobalt" : "text-[#526b57] hover:bg-[#e4eddb]"}` :
                    "rounded-xl border-2 border-ink px-2.5 py-1.5 text-xs font-bold transition " +
                    (showCustomBlock ? "bg-paper-deep shadow-hard-sm" : "bg-white hover:bg-paper-deep")
                  }
                >
                  Personalizar
                </button>
              </div>
            </div>

            {showCustomBlock && (
              <div className={isFolia ? "mt-4 grid gap-4 rounded-2xl border border-[#dce3d3] bg-[#f0f3e8] p-4 sm:grid-cols-[minmax(0,1fr)_auto]" : "mt-3 grid gap-3 rounded-2xl border-2 border-ink/15 bg-white/80 p-3 sm:grid-cols-[minmax(0,1fr)_auto]"}>
                <div>
                  <p className="mb-1.5 text-xs font-bold text-ink/70">Días bloqueados</p>
                  <div className="grid grid-cols-7 gap-1">
                    {DAY_LABELS.map((label, dayIdx) => {
                      const active = blockedWindow.days.includes(dayIdx);
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            const nextDays = active
                              ? blockedWindow.days.filter((d) => d !== dayIdx)
                              : [...blockedWindow.days, dayIdx].sort((a, b) => a - b);
                            setBlockedWindow((prev) => ({
                              ...prev,
                              enabled: true,
                              days: nextDays,
                            }));
                            setComboIndex(0);
                          }}
                          className={
                            isFolia ? `rounded-lg border py-2 text-xs font-bold ${active ? "border-[#d7ab97] bg-[#f8e1d7] text-[#a34530]" : "border-[#d8dfd0] bg-[#fffdf7] text-ink"}` :
                            "rounded-lg border-2 border-ink py-1.5 text-xs font-bold " + (active ? "bg-tomato text-cream" : "bg-white text-ink")
                          }
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <SchedulePicker
                    label="Desde"
                    value={blockedWindow.startTime}
                    onChange={(startTime) => {
                      setBlockedWindow((prev) => ({ ...prev, enabled: true, startTime }));
                      setComboIndex(0);
                    }}
                  />
                  <SchedulePicker
                    label="Hasta"
                    value={blockedWindow.endTime}
                    onChange={(endTime) => {
                      setBlockedWindow((prev) => ({ ...prev, enabled: true, endTime }));
                      setComboIndex(0);
                    }}
                  />
                </div>
              </div>
            )}

            {blockedWindow.enabled && blockedWindow.days.length > 0 && (
              <p className={isFolia ? "mt-3 rounded-xl bg-[#e8efdd] px-3 py-2 text-xs font-bold text-[#315c3f]" : "mt-2 text-xs font-bold text-cobalt"}>
                Filtro activo: sin clases de {blockedWindow.startTime} a {blockedWindow.endTime} (
                {blockedWindow.days.map((d) => DAY_LABELS[d]).join(", ")})
              </p>
            )}
          </section>

          {generated.missingGroupCodes.length > 0 && (
            <div className={isFolia ? "rounded-xl border border-[#e5d9b8] bg-[#fff0d4] px-4 py-3 text-xs font-bold text-[#815816]" : "rounded-2xl border-2 border-ink bg-amber-100 px-4 py-3 text-xs font-bold text-amber-950"}>
              Materias activas sin grupos (no entran aún en las combinaciones):{" "}
              {generated.missingGroupCodes
                .map((code) => courseByCode.get(code)?.name ?? code)
                .join(", ")}
              .
            </div>
          )}

          {!activeCombo ? (
            <section className={panel}>
              {data.courses.every((c) => !c.enabled || c.groups.length === 0) ? (
                <div className="py-4 text-center">
                  <p className="font-display text-base font-bold">
                    Todavía no hay grupos para combinar
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink/60">
                    Agrega al menos una materia y sus grupos horarios en la pestaña{" "}
                    <strong>Materias y grupos</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("courses")}
                    className={btn + " mt-4 bg-cobalt text-cream shadow-hard-sm"}
                  >
                    Ir a Materias y grupos
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-red-800">
                    {generated.blockedOutCodes.length > 0
                      ? "Algunas materias activas no tienen grupos fuera de tu franja bloqueada"
                      : "No hay combinaciones sin cruces con los grupos actuales"}
                  </h2>
                  {generated.blockedOutCodes.length > 0 ? (
                    <>
                      <p className="text-sm font-semibold text-ink/75">
                        Estas materias solo tienen horarios dentro de la franja bloqueada. Puedes
                        desactivarlas para ver combinaciones con las demás:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {generated.blockedOutCodes.map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => handleToggleCourse(code)}
                            className="rounded-xl border-2 border-ink bg-amber-100 px-3 py-1.5 text-xs font-bold text-ink hover:bg-amber-200"
                          >
                            Excluir {courseByCode.get(code)?.name ?? code}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-ink/75">
                        Todas las combinaciones posibles entre tus materias activas tienen al menos
                        un choque de horario.
                      </p>
                      {generated.blockingPairs.length > 0 && (
                        <div className="space-y-2">
                          <ul className="list-disc space-y-1 pl-5 text-sm font-bold text-red-800">
                            {generated.blockingPairs.map(({ codeA, codeB }) => (
                              <li key={`${codeA}-${codeB}`}>
                                Cruce inevitable entre{" "}
                                {courseByCode.get(codeA)?.name ?? codeA} y{" "}
                                {courseByCode.get(codeB)?.name ?? codeB}
                              </li>
                            ))}
                          </ul>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {[
                              ...new Set(
                                generated.blockingPairs.flatMap((p) => [p.codeA, p.codeB])
                              ),
                            ].map((code) => (
                              <button
                                key={code}
                                type="button"
                                onClick={() => handleToggleCourse(code)}
                                className="rounded-xl border-2 border-ink bg-amber-100 px-3 py-1.5 text-xs font-bold text-ink hover:bg-amber-200"
                              >
                                Excluir {courseByCode.get(code)?.name ?? code}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setTab("courses")}
                      className={btn + " bg-cream"}
                    >
                      Ajustar materias o grupos
                    </button>
                    <button
                      type="button"
                      onClick={() => createManualOption(true)}
                      className={btn + " bg-cobalt text-cream shadow-hard-sm"}
                    >
                      Ver cruces en modo manual
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <>
              <section className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Combinación anterior"
                      disabled={safeComboIndex <= 0}
                      onClick={() => setComboIndex((i) => Math.max(0, i - 1))}
                      className={btn + " bg-paper-deep"}
                    >
                      ‹
                    </button>
                    <span className={isFolia ? "min-w-24 text-center font-display text-lg font-extrabold tabular-nums" : "min-w-20 text-center font-display text-sm font-bold tabular-nums"}>
                      {isFolia && <span className="block text-[10px] font-semibold text-[#627567]">Combinación</span>}
                      {safeComboIndex + 1} / {sortedSchedules.length}
                      {generated.truncated ? "+" : ""}
                    </span>
                    <button
                      type="button"
                      aria-label="Combinación siguiente"
                      disabled={safeComboIndex >= sortedSchedules.length - 1}
                      onClick={() =>
                        setComboIndex((i) => Math.min(sortedSchedules.length - 1, i + 1))
                      }
                      className={btn + " bg-paper-deep"}
                    >
                      ›
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-56 max-w-full">
                      <Dropdown
                        label="Ordenar combinaciones"
                        hideLabel
                        value={sortMode}
                        onChange={(v) => {
                          setSortMode(v as SortMode);
                          setComboIndex(0);
                        }}
                        options={SORT_OPTIONS}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => saveCombinationAsOption(activeCombo.selections)}
                      className={btn + ` ${isFolia ? "bg-cobalt text-cream" : "bg-grass text-cream shadow-hard-sm"}`}
                    >
                      Guardar como opción
                    </button>
                  </div>
                </div>

                <div className={isFolia ? "mt-4 flex flex-wrap gap-2 border-t border-[#e3e0d4] pt-4 text-xs font-bold" : "mt-3 flex flex-wrap gap-2 text-xs font-bold"}>
                  <span className={isFolia ? "rounded-xl bg-[#e4eddb] px-3 py-2 text-[#315c3f]" : "rounded-full bg-green-100 px-2.5 py-1 text-green-800"}>
                    Sin cruces
                  </span>
                  <span className={isFolia ? "rounded-xl bg-[#f1eee3] px-3 py-2" : "rounded-full bg-paper-deep px-2.5 py-1"}>
                    {plural(Object.keys(activeCombo.selections).length, "materia", "materias")} ·{" "}
                    {plural(
                      Object.keys(activeCombo.selections).reduce(
                        (s, code) => s + (courseByCode.get(code)?.credits ?? 0),
                        0
                      ),
                      "crédito",
                      "créditos"
                    )}
                  </span>
                  <span className={isFolia ? "rounded-xl bg-[#e2edf0] px-3 py-2 text-[#234d60]" : "rounded-full bg-blue-100 px-2.5 py-1 text-cobalt"}>
                    {plural(activeCombo.metrics.daysCount, "día en la U", "días en la U")}
                  </span>
                  <span className={isFolia ? "rounded-xl bg-[#f1eee3] px-3 py-2" : "rounded-full bg-paper-deep px-2.5 py-1"}>
                    {formatGaps(activeCombo.metrics.gapMinutes)}
                  </span>
                  {activeCombo.metrics.earliestStart !== null &&
                    activeCombo.metrics.latestEnd !== null && (
                      <span className={isFolia ? "rounded-xl bg-[#f1eee3] px-3 py-2 tabular-nums" : "rounded-full bg-paper-deep px-2.5 py-1 tabular-nums"}>
                        {minutesToTime(activeCombo.metrics.earliestStart)} –{" "}
                        {minutesToTime(activeCombo.metrics.latestEnd)}
                      </span>
                    )}
                </div>
              </section>

              <PlannerGrid
                blocks={activeCombo.blocks}
                courseByCode={courseByCode}
                isFolia={isFolia}
                onSelectCourse={() => setTab("courses")}
              />

              <section className={panel}>
                <h2 className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-sm font-bold"}>Grupos de esta combinación</h2>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {Object.entries(activeCombo.selections).map(([code, gid]) => {
                    const course = courseByCode.get(code);
                    const pCourse = data.courses.find((c) => c.courseCode === code);
                    const group = pCourse?.groups.find((g) => g.id === gid);
                    const area = course ? AREA_INFO[course.area] : null;
                    return (
                      <div
                        key={code}
                        className={isFolia ? "flex items-start gap-2 rounded-xl border border-[#e0e3d6] bg-[#fffdf7] p-3.5" : "flex items-start gap-2 rounded-2xl border-2 border-ink/15 bg-white/80 p-3"}
                      >
                        <span
                          className="mt-1 size-2.5 shrink-0 rounded-full border border-ink"
                          style={{ backgroundColor: area?.bg ?? "var(--color-cobalt)" }}
                        />
                        <div className="min-w-0">
                          <p className={isFolia ? "break-words text-sm font-bold leading-snug" : "truncate text-xs font-bold"}>
                            {course?.name ?? code}
                          </p>
                          <p className="text-xs font-bold text-cobalt">
                            {group?.label}
                            {group?.note ? ` · ${group.note}` : ""}
                          </p>
                          <p className="text-[11px] font-semibold text-ink/60">
                            {group ? formatGroupSlots(group.slots) : ""}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className={isFolia ? "flex flex-wrap items-center gap-2 rounded-2xl border border-[#deded0] bg-[#f1efe5] p-2" : "flex flex-wrap items-center gap-2"}>
            {data.options.map((opt) => {
              const res = buildScheduleBlocks(data.courses, opt.selections);
              const isSelected = activeOption?.id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveOptionId(opt.id)}
                  className={[
                    isFolia ? "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition" : "inline-flex items-center gap-2 rounded-xl border-2 border-ink px-3 py-2 text-sm font-bold transition",
                    isFolia ? (isSelected ? "border-[#8ba882] bg-[#e4eddb] text-cobalt" : "border-transparent bg-[#fffdf7] text-ink hover:bg-[#eef2e7]") : isSelected
                      ? "bg-ink text-cream shadow-hard-sm"
                      : "bg-cream text-ink hover:bg-paper-deep",
                  ].join(" ")}
                >
                  <span>{opt.name}</span>
                  <span
                    className={[
                      "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold",
                      res.conflicts.length > 0
                        ? "bg-red-600 text-white"
                        : "bg-grass text-cream",
                    ].join(" ")}
                  >
                    {res.conflicts.length > 0 ? `${res.conflicts.length}!` : "✓"}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => createManualOption(false)}
              className={btn + ` inline-flex items-center gap-1.5 ${isFolia ? "bg-cobalt text-cream" : "bg-grass text-cream shadow-hard-sm"}`}
            >
              <IconPlus className="h-4 w-4" />
              Nueva opción
            </button>
          </div>

          {!activeOption || !activeOptionResult ? (
            <section className={isFolia ? `${panel} p-8 text-center` : "rounded-3xl border-[2.5px] border-dashed border-ink/30 bg-cream/60 p-8 text-center"}>
              <p className="font-display text-base font-bold">
                Todavía no tienes opciones guardadas
              </p>
              <p className="mt-1 text-sm font-semibold text-ink/60">
                Guarda una combinación desde la pestaña <strong>Combinaciones</strong> o crea una
                opción manual aquí para ir eligiendo el grupo de cada materia.
              </p>
            </section>
          ) : (
            <>
              <section className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {renamingId === activeOption.id ? (
                    <form
                      className="flex flex-wrap items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRename(activeOption.id);
                      }}
                    >
                      <input
                        autoFocus
                        value={renameText}
                        maxLength={60}
                        onChange={(e) => setRenameText(e.target.value)}
                        className="rounded-xl border-2 border-ink bg-white px-3 py-1.5 text-sm font-bold outline-none"
                      />
                      <button type="submit" className={btn + " bg-cobalt text-cream"}>
                        Guardar nombre
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        className={btn + " bg-cream"}
                      >
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className={isFolia ? "font-display text-xl font-extrabold" : "font-display text-lg font-bold"}>{activeOption.name}</h2>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(activeOption.id);
                          setRenameText(activeOption.name);
                        }}
                        className={isFolia ? "rounded-lg bg-[#e4eddb] px-2.5 py-1.5 text-xs font-bold text-cobalt hover:bg-[#d8e6cf]" : "rounded-lg border border-ink/25 px-2.5 py-1 text-xs font-bold text-cobalt hover:bg-blue-50"}
                      >
                        Renombrar
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => duplicateOption(activeOption)}
                      className={btn + " bg-paper-deep text-xs"}
                    >
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOption(activeOption)}
                      className={btn + " bg-cream text-xs text-red-700"}
                    >
                      Eliminar
                    </button>
                  </div>
                </div>

                <div className={isFolia ? "mt-4 flex flex-wrap gap-2 border-t border-[#e3e0d4] pt-4 text-xs font-bold" : "mt-3 flex flex-wrap gap-2 text-xs font-bold"}>
                  {activeOptionResult.conflicts.length === 0 ? (
                    <span className={isFolia ? "rounded-xl bg-[#e4eddb] px-3 py-2 text-[#315c3f]" : "rounded-full bg-green-100 px-2.5 py-1 text-green-800"}>
                      Sin cruces
                    </span>
                  ) : (
                    <span className={isFolia ? "rounded-xl bg-[#f8e1d7] px-3 py-2 text-[#a34530]" : "rounded-full bg-red-100 px-2.5 py-1 text-red-800"}>
                      {plural(activeOptionResult.conflicts.length, "cruce detectado", "cruces detectados")}
                    </span>
                  )}
                  <span className={isFolia ? "rounded-xl bg-[#f1eee3] px-3 py-2" : "rounded-full bg-paper-deep px-2.5 py-1"}>
                    {plural(activeOptionCourseCount, "materia", "materias")} ·{" "}
                    {plural(activeOptionCredits, "crédito", "créditos")}
                  </span>
                  <span className={isFolia ? "rounded-xl bg-[#e2edf0] px-3 py-2 text-[#234d60]" : "rounded-full bg-blue-100 px-2.5 py-1 text-cobalt"}>
                    {plural(activeOptionResult.metrics.daysCount, "día en la U", "días en la U")}
                  </span>
                  <span className={isFolia ? "rounded-xl bg-[#f1eee3] px-3 py-2" : "rounded-full bg-paper-deep px-2.5 py-1"}>
                    {formatGaps(activeOptionResult.metrics.gapMinutes)}
                  </span>
                </div>

                {activeOptionResult.conflicts.length > 0 && (
                  <div
                    role="alert"
                    className={isFolia ? "mt-3 rounded-xl border border-[#deab99] bg-[#f8e1d7] px-3.5 py-3 text-xs font-bold text-[#923d2a]" : "mt-3 rounded-2xl border-2 border-red-600 bg-red-50 px-3.5 py-3 text-xs font-bold text-red-900"}
                  >
                    <p className="mb-1 text-sm font-extrabold">Cruces en esta opción:</p>
                    <ul className="list-disc space-y-1 pl-5">
                      {activeOptionResult.conflicts.map((c, idx) => (
                        <li key={idx}>
                          {courseByCode.get(c.codeA)?.name ?? c.codeA} ({c.groupA}) y{" "}
                          {courseByCode.get(c.codeB)?.name ?? c.codeB} ({c.groupB}) ·{" "}
                          {DAY_LABELS[c.dayOfWeek]} {c.overlapStart}–{c.overlapEnd}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              <div className="grid items-start gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
                <section className={isFolia ? `${panel} xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto` : panel} aria-labelledby="manual-groups-title">
                  <div className="flex items-center justify-between gap-2">
                    <h3 id="manual-groups-title" className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-base font-bold"}>
                      Grupos de esta opción
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab("courses")}
                      className="text-xs font-bold text-cobalt hover:underline"
                    >
                      + Materias
                    </button>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-ink/60">
                    Cambia el grupo de cada materia o exclúyela para ajustar este horario.
                  </p>

                  {data.courses.length === 0 ? (
                    <p className="mt-4 text-xs font-semibold text-ink/60">
                      Agrega materias en <strong>Materias y grupos</strong> para poder elegir sus
                      horarios aquí.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {data.courses.map((item) => {
                        const course = courseByCode.get(item.courseCode);
                        const area = course ? AREA_INFO[course.area] : null;
                        const selectedGroup = activeOption.selections[item.courseCode] ?? "";
                        return (
                          <div
                            key={item.courseCode}
                            className={isFolia ? "rounded-xl border border-[#e0e3d6] bg-[#fffdf7] p-3" : "rounded-2xl border-2 border-ink/15 bg-white/80 p-3"}
                          >
                            <div className="mb-2 flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-xs font-bold">
                                  <span
                                    className="size-2 shrink-0 rounded-full border border-ink"
                                    style={{ backgroundColor: area?.bg ?? "var(--color-cobalt)" }}
                                  />
                                  <span className={isFolia ? "break-words leading-snug" : "truncate"}>
                                    {course?.name ?? item.courseCode}
                                  </span>
                                </p>
                                {course && (
                                  <p className="pl-3.5 text-[11px] font-semibold text-ink/55">
                                    {plural(course.credits, "crédito", "créditos")}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => openGroupModal(item.courseCode)}
                                className="shrink-0 text-[11px] font-bold text-cobalt hover:underline"
                              >
                                + Grupo
                              </button>
                            </div>
                            <Dropdown
                              label={`Grupo para ${course?.name ?? item.courseCode}`}
                              hideLabel
                              value={selectedGroup}
                              onChange={(gid) =>
                                updateOptionSelection(activeOption.id, item.courseCode, gid)
                              }
                              options={[
                                { value: "", label: "No incluir en esta opción" },
                                ...item.groups.map((g) => ({
                                  value: g.id,
                                  label: `${g.label} · ${formatGroupSlots(g.slots)}`,
                                })),
                              ]}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <PlannerGrid
                  blocks={activeOptionResult.blocks}
                  courseByCode={courseByCode}
                  isFolia={isFolia}
                />
              </div>
            </>
          )}
        </div>
      )}

      <dialog
        ref={dialogRef}
        onClose={() => setGroupModal(null)}
        className={isFolia ? "m-auto max-h-[90dvh] w-[min(92vw,500px)] overflow-y-auto rounded-[22px] border border-[#d8dfd0] bg-[#fdf9f2] p-5 shadow-hard-lg backdrop:bg-black/40" : "m-auto w-[min(92vw,480px)] rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard backdrop:bg-black/40"}
      >
        {groupModal && (
          <form onSubmit={saveGroupModal} className="grid gap-3 text-sm font-bold">
            <div>
              <h2 className="font-display text-lg font-bold">
                {groupModal.groupId ? "Editar grupo" : "Nuevo grupo"}
              </h2>
              <p className="text-xs font-semibold text-ink/60">
                {modalCourse?.name ?? groupModal.courseCode}
              </p>
            </div>

            <label>
              Nombre del grupo
              <input
                required
                maxLength={60}
                value={groupModal.label}
                onChange={(e) => setGroupModal({ ...groupModal, label: e.target.value })}
                placeholder="Ej. Grupo 01"
                className="mt-1 block w-full rounded-xl border-2 border-ink bg-white p-2 font-semibold outline-none"
              />
            </label>

            <label>
              Docente o salón (opcional)
              <input
                maxLength={80}
                value={groupModal.note}
                onChange={(e) => setGroupModal({ ...groupModal, note: e.target.value })}
                placeholder="Ej. Prof. Laura · P40-204"
                className="mt-1 block w-full rounded-xl border-2 border-ink bg-white p-2 font-semibold outline-none"
              />
            </label>

            <div>
              <p className="mb-1.5">Días de clase</p>
              <div className="grid grid-cols-7 gap-1">
                {DAY_LABELS.map((dayLabel, dayIndex) => {
                  const active = groupModal.slots.some((s) => s.dayOfWeek === dayIndex);
                  return (
                    <button
                      key={dayLabel}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const nextSlots = active
                          ? groupModal.slots.filter((s) => s.dayOfWeek !== dayIndex)
                          : [
                              ...groupModal.slots,
                              {
                                dayOfWeek: dayIndex,
                                startTime: groupModal.slots[0]?.startTime ?? "08:00",
                                endTime: groupModal.slots[0]?.endTime ?? "10:00",
                              },
                            ];
                        setGroupModal({ ...groupModal, slots: nextSlots });
                      }}
                      className={
                        isFolia ? `rounded-lg border py-2 text-xs font-bold ${active ? "border-[#719475] bg-[#e4eddb] text-cobalt" : "border-[#d8dfd0] bg-[#fffdf7] text-ink"}` :
                        "rounded-lg border-2 border-ink py-2 text-xs font-bold " + (active ? "bg-cobalt text-cream" : "bg-white text-ink")
                      }
                    >
                      {dayLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {groupModal.slots.length > 1 && (
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={groupModal.different}
                  onChange={(e) => setGroupModal({ ...groupModal, different: e.target.checked })}
                />
                Horario diferente por día
              </label>
            )}

            {(groupModal.different ? groupModal.slots : groupModal.slots.slice(0, 1)).map(
              (slot, idx) => (
                <div key={slot.dayOfWeek} className="flex items-center gap-2">
                  {groupModal.different && (
                    <span className="w-8 shrink-0 text-xs">{DAY_LABELS[slot.dayOfWeek]}</span>
                  )}
                  <SchedulePicker
                    label="Inicio"
                    value={slot.startTime}
                    onChange={(value) =>
                      setGroupModal({
                        ...groupModal,
                        slots: groupModal.slots.map((s, j) =>
                          j === idx ? { ...s, startTime: value } : s
                        ),
                      })
                    }
                  />
                  <SchedulePicker
                    label="Fin"
                    value={slot.endTime}
                    onChange={(value) =>
                      setGroupModal({
                        ...groupModal,
                        slots: groupModal.slots.map((s, j) =>
                          j === idx ? { ...s, endTime: value } : s
                        ),
                      })
                    }
                  />
                </div>
              )
            )}

            {modalError && (
              <p role="alert" className="text-xs font-bold text-red-700">
                {modalError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className={btn + " bg-cream"}
              >
                Cancelar
              </button>
              <button type="submit" className={btn + ` ${isFolia ? "bg-cobalt text-cream" : "bg-grass text-cream shadow-hard-sm"}`}>
                Guardar grupo
              </button>
            </div>
          </form>
        )}
      </dialog>

      {confirmRemoveCourse && (
        <ConfirmDialog
          title="¿Quitar materia del planificador?"
          message={`Se eliminará «${courseByCode.get(confirmRemoveCourse)?.name ?? confirmRemoveCourse}» junto con sus grupos y dejará de aparecer en tus opciones guardadas.`}
          action="Quitar materia"
          onDismiss={() => setConfirmRemoveCourse(null)}
          onConfirm={() => {
            const code = confirmRemoveCourse;
            setConfirmRemoveCourse(null);
            removeCourseConfirmed(code);
          }}
        />
      )}

      {confirmDeleteOption && (
        <ConfirmDialog
          title="¿Eliminar esta opción?"
          message={`Se eliminará el borrador «${confirmDeleteOption.name}». Tus materias y grupos seguirán intactos.`}
          action="Eliminar opción"
          onDismiss={() => setConfirmDeleteOption(null)}
          onConfirm={() => {
            const id = confirmDeleteOption.id;
            setConfirmDeleteOption(null);
            deleteOptionConfirmed(id);
          }}
        />
      )}
    </div>
  );
}
