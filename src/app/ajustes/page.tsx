"use client";

import Dropdown from "@/components/Dropdown";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useApp } from "@/lib/AppContext";
import { CAREERS, isDynamicStickerSrc, type DesignVersion } from "@/lib/types";
import { IconCalendar, IconLogout, Star } from "@/components/doodles";

const DESIGN_OPTIONS: { value: DesignVersion; label: string; description: string }[] = [
  { value: "classic", label: "Clásico", description: "Diseño original" },
  { value: "folia", label: "Folia", description: "Nuevo diseño" },
];

const foliaPanel = "min-w-0 rounded-[22px] border border-[#deded0] bg-[#fdf9f2] p-4 sm:p-6";

function DesignPreview({ version }: { version: DesignVersion }) {
  const folia = version === "folia";
  return (
    <div aria-hidden="true" className={`flex h-24 overflow-hidden rounded-lg border ${folia ? "border-[#c8d6c1] bg-[#faf4eb]" : "border-[#dac8a2] bg-[#fdf3dc]"}`}>
      <div className={`w-[27%] space-y-2 p-2 ${folia ? "bg-[#0b2f1d]" : "border-r-2 border-[#1a1a1a] bg-[#fffaf0]"}`}>
        <div className={`h-2 w-4/5 rounded ${folia ? "bg-[#e4ecd7]" : "bg-[#1a1a1a]"}`} />
        <div className={`h-2.5 rounded ${folia ? "bg-[#dce8cf]" : "bg-[#2b5fd9]"}`} />
        <div className={`h-1.5 w-4/5 rounded ${folia ? "bg-[#76947b]" : "bg-[#cdc3af]"}`} />
        <div className={`h-1.5 w-3/5 rounded ${folia ? "bg-[#76947b]" : "bg-[#cdc3af]"}`} />
      </div>
      <div className="min-w-0 flex-1 p-2.5">
        <div className={`mb-2 h-2 w-2/5 rounded ${folia ? "bg-[#315c3f]" : "bg-[#1a1a1a]"}`} />
        <div className="grid grid-cols-3 gap-1.5">
          <div className={`h-7 rounded ${folia ? "border border-[#8fae88] bg-[#e7efdb]" : "border border-[#1a1a1a] bg-[#3aa84a] shadow-[1px_1px_0_#1a1a1a]"}`} />
          <div className={`h-7 rounded ${folia ? "border border-[#d2a150] bg-[#fff0d4]" : "border border-[#1a1a1a] bg-[#f59a23] shadow-[1px_1px_0_#1a1a1a]"}`} />
          <div className={`h-7 rounded ${folia ? "border border-[#b65a3e] bg-[#f8e1d7]" : "border border-[#1a1a1a] bg-[#f2543d] shadow-[1px_1px_0_#1a1a1a]"}`} />
        </div>
        <div className={`mt-2 h-1.5 w-3/4 rounded ${folia ? "bg-[#d4dfcc]" : "bg-[#e6d3aa]"}`} />
      </div>
    </div>
  );
}

export default function AjustesPage() {
  const { isAdmin, user, designVersion, updateDesignVersion, activeStickerPack, progressSticker, courses, eventTypes, updateCurrentSemester, updateBaselineAverages, logout } =
    useApp();
  const isFolia = designVersion === "folia";
  const numLevels = courses.length ? Math.max(...courses.map((c) => c.level)) : 10;
  const [semester, setSemester] = useState(user.currentSemester ? String(user.currentSemester) : "");
  const [saved, setSaved] = useState(false);

  // typeof (no !== null): sesiones con datos viejos en localStorage pueden
  // no tener estos campos (undefined) en vez de null.
  const hasBaseline = typeof user.baselineCredits === "number";
  const [semesterAvg, setSemesterAvg] = useState(
    typeof user.baselineSemesterAverage === "number" ? String(user.baselineSemesterAverage) : ""
  );
  const [cumulativeAvg, setCumulativeAvg] = useState(
    typeof user.baselineAverage === "number" ? String(user.baselineAverage) : ""
  );
  const [baselineError, setBaselineError] = useState<string | null>(null);
  const [baselineSaved, setBaselineSaved] = useState(false);

  const career = CAREERS.find((c) => c.value === user.career)?.label ?? user.career;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const value = semester.trim() === "" ? null : Number(semester);
    await updateCurrentSemester(value);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  async function handleSaveBaseline(e: React.FormEvent) {
    e.preventDefault();
    setBaselineError(null);
    const sem = semesterAvg.trim() === "" ? null : Number(semesterAvg);
    const cum = cumulativeAvg.trim() === "" ? null : Number(cumulativeAvg);
    if (sem !== null && (Number.isNaN(sem) || sem < 0 || sem > 5)) {
      setBaselineError("El promedio semestral debe estar entre 0.0 y 5.0.");
      return;
    }
    if (cum !== null && (Number.isNaN(cum) || cum < 0 || cum > 5)) {
      setBaselineError("El promedio acumulado debe estar entre 0.0 y 5.0.");
      return;
    }
    const res = await updateBaselineAverages(sem, cum);
    if (!res.ok) {
      setBaselineError(res.error ?? "Algo salió mal.");
      return;
    }
    setBaselineSaved(true);
    window.setTimeout(() => setBaselineSaved(false), 1800);
  }

  const saveButton = isFolia
    ? "rounded-xl bg-cobalt px-4 py-2.5 text-sm font-bold text-cream transition-colors hover:bg-[#28613c]"
    : "rounded-xl border-2 border-ink bg-cobalt px-4 py-2 text-sm font-bold text-cream shadow-hard-sm transition hover:-translate-y-0.5";
  const fieldClass = isFolia
    ? "w-full min-w-0 rounded-xl border border-[#cbd5c5] bg-[#fffdf7] px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-cobalt focus:ring-2 focus:ring-[#dce8d4]"
    : "w-28 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold text-ink outline-none";
  const baselineDescription = hasBaseline
    ? "Este es tu punto de partida. A partir de aquí, la app combina esto con las notas nuevas que registres en Mis materias para recalcular tu promedio sola."
    : "Cuéntanos el promedio que ya traes de semestres anteriores (una sola vez). Desde ese momento, la app lo combina con las notas nuevas que registres en Mis materias para recalcular todo automáticamente.";

  const appearancePicker = (
    <fieldset className={isFolia ? "grid gap-3 sm:grid-cols-2" : "grid gap-2 sm:grid-cols-2"}>
      <legend className="sr-only">Versión visual</legend>
      {DESIGN_OPTIONS.map(({ value, label, description }) => (
        <label
          key={value}
          className={isFolia
            ? `flex cursor-pointer flex-col gap-3 rounded-2xl border p-3 transition-colors ${designVersion === value ? "border-[#83a57e] bg-[#eef3e6] ring-1 ring-[#83a57e]" : "border-[#deded0] bg-[#fffdf7] hover:border-[#9eb698]"}`
            : `flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2.5 transition ${designVersion === value ? "border-ink bg-paper-deep shadow-hard-sm" : "border-ink/20 hover:border-ink/50"}`}
        >
          {isFolia && <DesignPreview version={value} />}
          <div className={isFolia ? "flex items-center gap-2.5" : "contents"}>
            <input type="radio" name="design-version" value={value} checked={designVersion === value}
              onChange={() => updateDesignVersion(value)} className="h-4 w-4 shrink-0 accent-cobalt" />
            <span>
              <span className="block font-display text-sm font-bold text-ink">{label}</span>
              <span className="block text-xs font-semibold text-ink/60">{description}</span>
            </span>
          </div>
        </label>
      ))}
    </fieldset>
  );

  const semesterForm = (
    <form onSubmit={handleSave} className={isFolia ? "flex flex-wrap items-center gap-3" : "flex flex-wrap items-center gap-2"}>
      <div className={isFolia ? "min-w-0 flex-1 basis-36" : "contents"}>
        <Dropdown label="Semestre actual" hideLabel value={semester} onChange={setSemester}
          options={[{value:"",label:"Sin definir"}, ...Array.from({length:numLevels},(_,i)=>({
            value:String(i+1), label:"Semestre "+(i+1)
          }))]}/>
      </div>
      <button type="submit" className={saveButton}>Guardar</button>
      {saved && <span role="status" className="text-sm font-bold text-grass">Guardado.</span>}
    </form>
  );

  const baselineForm = (
    <form onSubmit={handleSaveBaseline} className={isFolia ? "grid grid-cols-2 gap-3" : "flex flex-wrap items-end gap-3"}>
      <div className="min-w-0">
        <label htmlFor="baseline-semester" className={isFolia ? "mb-1.5 block text-sm font-bold text-[#526b57]" : "mb-1 block text-xs font-bold uppercase tracking-wide text-ink/50"}>Semestral</label>
        <input id="baseline-semester" value={semesterAvg} onChange={(e) => setSemesterAvg(e.target.value)}
          type="number" step="0.01" min="0" max="5" placeholder="3.9" className={fieldClass} />
      </div>
      <div className="min-w-0">
        <label htmlFor="baseline-accumulated" className={isFolia ? "mb-1.5 block text-sm font-bold text-[#526b57]" : "mb-1 block text-xs font-bold uppercase tracking-wide text-ink/50"}>Acumulado</label>
        <input id="baseline-accumulated" value={cumulativeAvg} onChange={(e) => setCumulativeAvg(e.target.value)}
          type="number" step="0.01" min="0" max="5" placeholder="3.6" className={fieldClass} />
      </div>
      <div className={isFolia ? "col-span-2 flex flex-wrap items-center justify-end gap-2 pt-1" : "contents"}>
        {baselineSaved && isFolia && <span role="status" className="text-sm font-bold text-grass">Guardado.</span>}
        <button type="submit" className={saveButton}>Guardar</button>
        {baselineSaved && !isFolia && <span role="status" className="text-sm font-bold text-grass">Guardado.</span>}
      </div>
    </form>
  );

  const baselineFeedback = (
    <>
      {baselineError && (
        <p role="alert" className="mt-2 rounded-xl border-2 border-tomato bg-tomato/10 px-3 py-2 text-sm font-semibold text-tomato">{baselineError}</p>
      )}
      {hasBaseline && (
        <p className={isFolia ? "mt-4 rounded-xl bg-[#e9eee0] px-3 py-2.5 text-xs font-semibold text-[#526b57]" : "mt-2 text-xs font-semibold text-ink/40"}>
          Punto de partida capturado con {user.baselineCredits} créditos ya vistos.
        </p>
      )}
    </>
  );

  if (isFolia) {
    const initials = user.name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("");
    return (
      <div className="mx-auto w-full max-w-[1320px] space-y-5 px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
        <header>
          <h1 className="font-display text-xl font-bold text-ink">Ajustes</h1>
          <p className="mt-1 text-sm font-semibold text-[#627567]">Tu cuenta y preferencias.</p>
        </header>

        <section className="flex flex-wrap items-center gap-4 rounded-[24px] bg-[linear-gradient(135deg,#103622,#204b34)] p-5 text-[#faf4e5] sm:p-6" aria-labelledby="account-title">
          <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#dbe6d1] text-2xl font-extrabold text-[#194d31] sm:size-20">{initials}</span>
          <div className="min-w-0 flex-[1_1_16rem]">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="account-title" className="text-xs font-semibold text-[#d1dfc9]">Tu cuenta</h2>
              {isAdmin && <span className="rounded-full bg-[#dce8cf] px-2 py-0.5 text-[10px] font-extrabold text-[#194d31]">Admin</span>}
            </div>
            <p className="mt-1 break-words font-display text-xl font-extrabold leading-tight sm:text-2xl">{user.name}</p>
            <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-[#d1dfc9] sm:text-sm">
              <div className="min-w-0"><dt className="sr-only">Correo</dt><dd className="break-all">{user.email}</dd></div>
              <div><dt className="sr-only">Carrera</dt><dd>{career}</dd></div>
            </dl>
          </div>
          <button type="button" onClick={logout} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#76957a] px-4 py-2 text-xs font-bold text-[#faf4e5] transition-colors hover:bg-[#365f49]">
            <IconLogout className="h-4 w-4" /> Cerrar sesión
          </button>
        </section>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="grid min-w-0 gap-4">
            <section className={foliaPanel} aria-labelledby="appearance-title">
              <h2 id="appearance-title" className="font-display text-lg font-extrabold">Apariencia</h2>
              <p className="mb-4 mt-1 text-xs font-semibold text-[#627567]">Elige el diseño de la aplicación.</p>
              {appearancePicker}
            </section>

            <section className={foliaPanel} aria-labelledby="personalization-title">
              <h2 id="personalization-title" className="font-display text-lg font-extrabold">Personalización</h2>
              <Link href="/ajustes/stickers" className="mt-4 flex items-center gap-3 rounded-2xl border border-[#e2e7d9] bg-[#f0f3e8] p-3 transition-colors hover:border-[#9eb698] hover:bg-[#e7efdb]">
                <div className="relative size-16 shrink-0 rounded-xl bg-[#e4e9d5]">
                  <Image src={progressSticker.src} alt="" fill sizes="64px" unoptimized={isDynamicStickerSrc(progressSticker.src)} className="object-contain p-1.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold">Pack de stickers</p>
                  <p className="mt-1 text-xs font-semibold text-[#526b57]">{activeStickerPack.label} · {progressSticker.label}</p>
                </div>
                <span aria-hidden="true" className="text-xl font-bold text-[#427653]">›</span>
              </Link>
            </section>

            {isAdmin && (
              <section className={foliaPanel} aria-labelledby="admin-title">
                <h2 id="admin-title" className="font-display text-lg font-extrabold">Administración</h2>
                <Link href="/ajustes/tipos-evento" className="mt-4 flex items-center gap-3 rounded-2xl border border-[#deded0] bg-[#fffdf7] p-3 transition-colors hover:bg-[#eef2e7]">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e2edf0] text-[#234d60]"><IconCalendar className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold">Tipos de evento</p>
                    <p className="mt-0.5 text-xs font-semibold text-[#627567]">{eventTypes.length} tipos disponibles</p>
                  </div>
                  <span aria-hidden="true" className="text-xl font-bold text-[#427653]">›</span>
                </Link>
              </section>
            )}
          </div>

          <div className="grid min-w-0 gap-4">
            <section className={foliaPanel} aria-labelledby="semester-title">
              <div className="mb-4 flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e4eddb] text-cobalt"><IconCalendar className="size-5" /></span>
                <div>
                  <h2 id="semester-title" className="font-display text-lg font-extrabold">Semestre actual</h2>
                  <p className="mt-1 text-xs font-semibold text-[#627567]">Se utiliza para las estadísticas académicas.</p>
                </div>
              </div>
              {semesterForm}
            </section>

            <section className={foliaPanel} aria-labelledby="baseline-title">
              <h2 id="baseline-title" className="font-display text-lg font-extrabold">Promedio de partida</h2>
              <p className="mb-4 mt-1 text-sm leading-relaxed text-[#627567]">{baselineDescription}</p>
              {baselineForm}
              {baselineFeedback}
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <div className="mb-5">
        <h1 className="font-display text-xl font-bold text-ink">Ajustes</h1>
        <p className="text-xs font-semibold text-ink/60">Tu cuenta y preferencias.</p>
      </div>

      <nav aria-label="Secciones de ajustes" className="mb-5 overflow-hidden rounded-3xl border-[2.5px] border-ink bg-cream shadow-hard">
        {isAdmin && (
          <Link href="/ajustes/tipos-evento" className="flex items-center gap-3 border-b-2 border-dashed border-ink/25 p-4 hover:bg-paper-deep">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-blue-100">
              <IconCalendar className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-sm font-bold">Tipos de evento</span>
              <span className="block text-xs font-semibold text-ink/60">{eventTypes.length} tipos disponibles</span>
            </span>
            <span aria-hidden="true" className="text-xl font-bold text-ink/60">›</span>
          </Link>
        )}
        <Link href="/ajustes/stickers" className="flex items-center gap-3 p-4 hover:bg-paper-deep">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-amber-100">
            <Star className="h-6 w-6 text-tangerine" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-sm font-bold">Pack de stickers</span>
            <span className="block truncate text-xs font-semibold text-ink/60">{activeStickerPack.label}</span>
          </span>
          <span aria-hidden="true" className="text-xl font-bold text-ink/60">›</span>
        </Link>
      </nav>

      <section className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <h2 className="mb-1 font-display text-sm font-bold text-ink">Apariencia</h2>
        <p className="mb-3 text-xs font-semibold text-ink/60">Elige la versión visual de la aplicación.</p>
        {appearancePicker}
      </section>

      <div className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <h2 className="mb-3 font-display text-sm font-bold text-ink">Tu cuenta {isAdmin && <span className="rounded-full bg-cobalt px-2 py-1 text-xs text-white">Admin</span>}</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="font-semibold text-ink/50">Nombre</dt>
            <dd className="font-bold text-ink">{user.name}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-semibold text-ink/50">Correo</dt>
            <dd className="font-bold text-ink">{user.email}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-semibold text-ink/50">Carrera</dt>
            <dd className="font-bold text-ink">{career}</dd>
          </div>
        </dl>
      </div>

      <div className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <h2 className="mb-1 font-display text-sm font-bold text-ink">Semestre actual</h2>
        <p className="mb-3 text-xs font-semibold text-ink/50">
          Indícalo manualmente; se usa en la página de Estadísticas.
        </p>
        {semesterForm}
      </div>

      <div className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <h2 className="mb-1 font-display text-sm font-bold text-ink">Promedio de partida</h2>
        <p className="mb-3 text-xs font-semibold text-ink/50">{baselineDescription}</p>
        {baselineForm}
        {baselineFeedback}
      </div>

      <div className="rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <h2 className="mb-3 font-display text-sm font-bold text-ink">Sesión</h2>
        <button
          onClick={logout}
          className="flex items-center gap-2 rounded-xl border-2 border-ink bg-[color:var(--color-paper-deep)] px-4 py-2 font-display text-sm font-bold text-ink shadow-hard-sm transition hover:-translate-y-0.5"
        >
          <IconLogout className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
