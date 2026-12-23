"use client";

import Dropdown from "@/components/Dropdown";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import { useApp } from "@/lib/AppContext";
import { prepareAvatarImage } from "@/lib/sticker-image.client";
import { CAREERS, isDynamicStickerSrc, type DesignVersion } from "@/lib/types";
import { IconCalendar, IconLogout } from "@/components/doodles";

function IconCamera({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-1.8A1.5 1.5 0 0 1 11 3.5h2a1.5 1.5 0 0 1 1.3.7L15.5 6h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.25" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

const DESIGN_OPTIONS: { value: DesignVersion; label: string; description: string }[] = [
  { value: "classic", label: "Clásico", description: "Diseño original" },
  { value: "folia", label: "Folia", description: "Nuevo diseño" },
];

const foliaPanel = "min-w-0 rounded-[22px] border border-[#deded0] bg-[#fdf9f2] p-4 sm:p-6";
const classicPanel = "min-w-0 rounded-2xl border border-[#d9caa8] bg-cream p-5 shadow-hard";

function DesignPreview({ version }: { version: DesignVersion }) {
  const folia = version === "folia";
  return (
    <div aria-hidden="true" className={`flex h-24 overflow-hidden rounded-xl border ${folia ? "border-[#c8d6c1] bg-[#faf4eb]" : "border-[#dac8a2] bg-[#fdf3dc]"}`}>
      <div className={`w-[27%] space-y-2 p-2 ${folia ? "bg-[#0b2f1d]" : "border-r border-[#dfd1b0] bg-[#fffaf0]"}`}>
        <div className={`h-2 w-4/5 rounded ${folia ? "bg-[#e4ecd7]" : "bg-[#1a1a1a]"}`} />
        <div className={`h-2.5 rounded ${folia ? "bg-[#dce8cf]" : "bg-[#2b5fd9]"}`} />
        <div className={`h-1.5 w-4/5 rounded ${folia ? "bg-[#76947b]" : "bg-[#cdc3af]"}`} />
        <div className={`h-1.5 w-3/5 rounded ${folia ? "bg-[#76947b]" : "bg-[#cdc3af]"}`} />
      </div>
      <div className="min-w-0 flex-1 p-2.5">
        <div className={`mb-2 h-2 w-2/5 rounded ${folia ? "bg-[#315c3f]" : "bg-[#1a1a1a]"}`} />
        <div className="grid grid-cols-3 gap-1.5">
          <div className={`h-7 rounded-md ${folia ? "border border-[#8fae88] bg-[#e7efdb]" : "bg-[#3aa84a]"}`} />
          <div className={`h-7 rounded-md ${folia ? "border border-[#d2a150] bg-[#fff0d4]" : "bg-[#f59a23]"}`} />
          <div className={`h-7 rounded-md ${folia ? "border border-[#b65a3e] bg-[#f8e1d7]" : "bg-[#f2543d]"}`} />
        </div>
        <div className={`mt-2 h-1.5 w-3/4 rounded ${folia ? "bg-[#d4dfcc]" : "bg-[#e6d3aa]"}`} />
      </div>
    </div>
  );
}

export default function AjustesPage() {
  const { isAdmin, user, designVersion, updateDesignVersion, activeStickerPack, progressSticker, courses, eventTypes, updateCurrentSemester, updateBaselineAverages, updateAvatar, logout } =
    useApp();
  const isFolia = designVersion === "folia";
  const numLevels = courses.length ? Math.max(...courses.map((c) => c.level)) : 10;
  const [semester, setSemester] = useState(user.currentSemester ? String(user.currentSemester) : "");
  const [saved, setSaved] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || avatarBusy) return;
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const dataUrl = await prepareAvatarImage(file);
      const res = await updateAvatar(dataUrl);
      if (!res.ok) setAvatarError(res.error ?? "No se pudo guardar la foto.");
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "No se pudo procesar la foto.");
    } finally {
      setAvatarBusy(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    if (avatarBusy) return;
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const res = await updateAvatar(null);
      if (!res.ok) setAvatarError(res.error ?? "No se pudo quitar la foto.");
    } finally {
      setAvatarBusy(false);
    }
  }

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
    : "rounded-xl bg-cobalt px-4 py-2 text-sm font-bold text-white transition hover:bg-cobalt/90";
  const fieldClass = isFolia
    ? "w-full min-w-0 rounded-xl border border-[#cbd5c5] bg-[#fffdf7] px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-cobalt focus:ring-2 focus:ring-[#dce8d4]"
    : "w-full min-w-0 rounded-xl border border-[#d9caa8] bg-paper px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-cobalt focus:bg-white focus:ring-2 focus:ring-cobalt/15";
  const baselineDescription = hasBaseline
    ? "Este es tu punto de partida. A partir de aquí, la app combina esto con las notas nuevas que registres en Mis materias para recalcular tu promedio sola."
    : "Cuéntanos el promedio que ya traes de semestres anteriores (una sola vez). Desde ese momento, la app lo combina con las notas nuevas que registres en Mis materias para recalcular todo automáticamente.";

  const appearancePicker = (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="sr-only">Versión visual</legend>
      {DESIGN_OPTIONS.map(({ value, label, description }) => (
        <label
          key={value}
          className={isFolia
            ? `flex cursor-pointer flex-col gap-3 rounded-2xl border p-3 transition-colors ${designVersion === value ? "border-[#83a57e] bg-[#eef3e6] ring-1 ring-[#83a57e]" : "border-[#deded0] bg-[#fffdf7] hover:border-[#9eb698]"}`
            : `flex cursor-pointer flex-col gap-3 rounded-2xl border p-3 transition-colors ${designVersion === value ? "border-cobalt bg-paper-deep ring-1 ring-cobalt" : "border-[#d9caa8] bg-paper/60 hover:border-cobalt/50"}`}
        >
          <DesignPreview version={value} />
          <div className="flex items-center gap-2.5">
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
    <form onSubmit={handleSave} className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1 basis-36">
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
    <form onSubmit={handleSaveBaseline} className="grid grid-cols-2 gap-3">
      <div className="min-w-0">
        <label htmlFor="baseline-semester" className={isFolia ? "mb-1.5 block text-sm font-bold text-[#526b57]" : "mb-1.5 block text-sm font-bold text-ink/70"}>Semestral</label>
        <input id="baseline-semester" value={semesterAvg} onChange={(e) => setSemesterAvg(e.target.value)}
          type="number" step="0.01" min="0" max="5" placeholder="3.9" className={fieldClass} />
      </div>
      <div className="min-w-0">
        <label htmlFor="baseline-accumulated" className={isFolia ? "mb-1.5 block text-sm font-bold text-[#526b57]" : "mb-1.5 block text-sm font-bold text-ink/70"}>Acumulado</label>
        <input id="baseline-accumulated" value={cumulativeAvg} onChange={(e) => setCumulativeAvg(e.target.value)}
          type="number" step="0.01" min="0" max="5" placeholder="3.6" className={fieldClass} />
      </div>
      <div className="col-span-2 flex flex-wrap items-center justify-end gap-2 pt-1">
        {baselineSaved && <span role="status" className="text-sm font-bold text-grass">Guardado.</span>}
        <button type="submit" className={saveButton}>Guardar</button>
      </div>
    </form>
  );

  const baselineFeedback = (
    <>
      {baselineError && (
        <p role="alert" className="mt-2 rounded-xl border border-tomato bg-tomato/10 px-3 py-2 text-sm font-semibold text-tomato">{baselineError}</p>
      )}
      {hasBaseline && (
        <p className={isFolia ? "mt-4 rounded-xl bg-[#e9eee0] px-3 py-2.5 text-xs font-semibold text-[#526b57]" : "mt-4 rounded-xl bg-paper-deep px-3 py-2.5 text-xs font-semibold text-ink/70"}>
          Punto de partida capturado con {user.baselineCredits} créditos ya vistos.
        </p>
      )}
    </>
  );

  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("");
  const panel = isFolia ? foliaPanel : classicPanel;

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-5 px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <header>
        <h1 className="font-display text-xl font-bold text-ink">Ajustes</h1>
        <p className={isFolia ? "mt-1 text-sm font-semibold text-[#627567]" : "mt-1 text-sm font-semibold text-ink/60"}>Tu cuenta y preferencias.</p>
      </header>

      <section
        className={isFolia
          ? "flex flex-wrap items-center gap-4 rounded-[24px] bg-[linear-gradient(135deg,#103622,#204b34)] p-5 text-[#faf4e5] sm:p-6"
          : "flex flex-wrap items-center gap-4 rounded-[24px] border border-[#d9caa8] bg-[linear-gradient(135deg,#fffaf0,#f6e7c4)] p-5 text-ink shadow-hard sm:p-6"}
        aria-labelledby="account-title"
      >
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg,image/gif"
          onChange={handleAvatarChange}
          className="sr-only"
          aria-label="Subir foto de perfil"
        />
        <button
          type="button"
          disabled={avatarBusy}
          onClick={() => avatarInputRef.current?.click()}
          title={user.avatarUrl ? "Cambiar foto de perfil" : "Subir foto de perfil"}
          aria-label={user.avatarUrl ? "Cambiar foto de perfil" : "Subir foto de perfil"}
          className="group relative flex size-16 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:opacity-60 sm:size-20"
        >
          <span
            className={`relative flex size-full items-center justify-center overflow-hidden rounded-full ${
              isFolia
                ? "bg-[#dbe6d1] text-2xl font-extrabold text-[#194d31]"
                : "border-2 border-[#d9caa8] bg-tangerine text-2xl font-extrabold text-ink"
            }`}
          >
            {user.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt={`Foto de ${user.name}`}
                fill
                sizes="80px"
                unoptimized
                className="object-cover"
              />
            ) : (
              initials
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <IconCamera className="size-5" />
            </span>
          </span>
          <span
            aria-hidden="true"
            className={isFolia
              ? "absolute -bottom-0.5 -right-0.5 flex size-7 items-center justify-center rounded-full border-2 border-[#163f2a] bg-[#e4ecd7] text-[#194d31] shadow-sm"
              : "absolute -bottom-0.5 -right-0.5 flex size-7 items-center justify-center rounded-full border-2 border-cream bg-cobalt text-cream shadow-sm"}
          >
            <IconCamera className="size-3.5" />
          </span>
        </button>

        <div className="min-w-0 flex-[1_1_16rem]">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="account-title" className={isFolia ? "text-xs font-semibold text-[#d1dfc9]" : "text-xs font-semibold text-ink/60"}>Tu cuenta</h2>
            {isAdmin && (
              <span className={isFolia ? "rounded-full bg-[#dce8cf] px-2 py-0.5 text-[10px] font-extrabold text-[#194d31]" : "rounded-full bg-cobalt px-2 py-0.5 text-[10px] font-extrabold text-cream"}>
                Admin
              </span>
            )}
          </div>
          <p className="mt-1 break-words font-display text-xl font-extrabold leading-tight sm:text-2xl">{user.name}</p>
          <dl className={isFolia ? "mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-[#d1dfc9] sm:text-sm" : "mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-ink/65 sm:text-sm"}>
            <div className="min-w-0"><dt className="sr-only">Correo</dt><dd className="break-all">{user.email}</dd></div>
            <div><dt className="sr-only">Carrera</dt><dd>{career}</dd></div>
          </dl>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-bold">
            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => avatarInputRef.current?.click()}
              className={isFolia ? "text-[#dce8cf] underline-offset-2 hover:underline disabled:opacity-50" : "text-cobalt underline-offset-2 hover:underline disabled:opacity-50"}
            >
              {avatarBusy ? "Guardando foto…" : user.avatarUrl ? "Cambiar foto" : "Subir foto"}
            </button>
            {user.avatarUrl && (
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => void handleRemoveAvatar()}
                className={isFolia ? "text-[#ffd9cf] underline-offset-2 hover:underline disabled:opacity-50" : "text-tomato underline-offset-2 hover:underline disabled:opacity-50"}
              >
                Quitar foto
              </button>
            )}
          </div>
          {avatarError && (
            <p role="alert" className={isFolia ? "mt-2 text-xs font-semibold text-[#ffd9cf]" : "mt-2 text-xs font-semibold text-tomato"}>
              {avatarError}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={logout}
          className={isFolia
            ? "inline-flex shrink-0 items-center gap-2 rounded-full border border-[#76957a] px-4 py-2 text-xs font-bold text-[#faf4e5] transition-colors hover:bg-[#365f49]"
            : "inline-flex shrink-0 items-center gap-2 rounded-full border border-[#d9caa8] bg-cream px-4 py-2 text-xs font-bold text-ink transition-colors hover:bg-tomato hover:text-cream hover:border-tomato"}
        >
          <IconLogout className="h-4 w-4" /> Cerrar sesión
        </button>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="grid min-w-0 gap-4">
          <section className={panel} aria-labelledby="appearance-title">
            <h2 id="appearance-title" className="font-display text-lg font-extrabold">Apariencia</h2>
            <p className={isFolia ? "mb-4 mt-1 text-xs font-semibold text-[#627567]" : "mb-4 mt-1 text-xs font-semibold text-ink/60"}>Elige el diseño de la aplicación.</p>
            {appearancePicker}
          </section>

          <section className={panel} aria-labelledby="personalization-title">
            <h2 id="personalization-title" className="font-display text-lg font-extrabold">Personalización</h2>
            <Link
              href="/ajustes/stickers"
              className={isFolia
                ? "mt-4 flex items-center gap-3 rounded-2xl border border-[#e2e7d9] bg-[#f0f3e8] p-3 transition-colors hover:border-[#9eb698] hover:bg-[#e7efdb]"
                : "mt-4 flex items-center gap-3 rounded-2xl border border-[#d9caa8] bg-paper-deep/70 p-3 transition-colors hover:border-cobalt/50 hover:bg-paper-deep"}
            >
              <div className={isFolia ? "relative size-16 shrink-0 rounded-xl bg-[#e4e9d5]" : "relative size-16 shrink-0 rounded-xl bg-cream"}>
                <Image src={progressSticker.src} alt="" fill sizes="64px" unoptimized={isDynamicStickerSrc(progressSticker.src)} className="object-contain p-1.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">Pack de stickers</p>
                <p className={isFolia ? "mt-1 text-xs font-semibold text-[#526b57]" : "mt-1 text-xs font-semibold text-ink/65"}>{activeStickerPack.label} · {progressSticker.label}</p>
              </div>
              <span aria-hidden="true" className={isFolia ? "text-xl font-bold text-[#427653]" : "text-xl font-bold text-cobalt"}>›</span>
            </Link>
          </section>

          {isAdmin && (
            <section className={panel} aria-labelledby="admin-title">
              <h2 id="admin-title" className="font-display text-lg font-extrabold">Administración</h2>
              <Link
                href="/ajustes/tipos-evento"
                className={isFolia
                  ? "mt-4 flex items-center gap-3 rounded-2xl border border-[#deded0] bg-[#fffdf7] p-3 transition-colors hover:bg-[#eef2e7]"
                  : "mt-4 flex items-center gap-3 rounded-2xl border border-[#d9caa8] bg-paper-deep/50 p-3 transition-colors hover:border-cobalt/50 hover:bg-paper-deep"}
              >
                <span className={isFolia ? "flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e2edf0] text-[#234d60]" : "flex size-11 shrink-0 items-center justify-center rounded-xl bg-cobalt text-cream"}>
                  <IconCalendar className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold">Tipos de evento</p>
                  <p className={isFolia ? "mt-0.5 text-xs font-semibold text-[#627567]" : "mt-0.5 text-xs font-semibold text-ink/60"}>{eventTypes.length} tipos disponibles</p>
                </div>
                <span aria-hidden="true" className={isFolia ? "text-xl font-bold text-[#427653]" : "text-xl font-bold text-cobalt"}>›</span>
              </Link>
            </section>
          )}
        </div>

        <div className="grid min-w-0 gap-4">
          <section className={panel} aria-labelledby="semester-title">
            <div className="mb-4 flex items-start gap-3">
              <span className={isFolia ? "flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e4eddb] text-cobalt" : "flex size-10 shrink-0 items-center justify-center rounded-xl bg-tangerine text-ink"}>
                <IconCalendar className="size-5" />
              </span>
              <div>
                <h2 id="semester-title" className="font-display text-lg font-extrabold">Semestre actual</h2>
                <p className={isFolia ? "mt-1 text-xs font-semibold text-[#627567]" : "mt-1 text-xs font-semibold text-ink/60"}>Se utiliza para las estadísticas académicas.</p>
              </div>
            </div>
            {semesterForm}
          </section>

          <section className={panel} aria-labelledby="baseline-title">
            <h2 id="baseline-title" className="font-display text-lg font-extrabold">Promedio de partida</h2>
            <p className={isFolia ? "mb-4 mt-1 text-sm leading-relaxed text-[#627567]" : "mb-4 mt-1 text-sm leading-relaxed text-ink/65"}>{baselineDescription}</p>
            {baselineForm}
            {baselineFeedback}
          </section>
        </div>
      </div>
    </div>
  );
}
