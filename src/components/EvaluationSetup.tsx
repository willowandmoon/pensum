"use client";

import { useState } from "react";
import type { Grade } from "@/lib/types";

type Props = {
  current?: number[];
  grades: Grade[];
  isFolia?: boolean;
  onSave: (weights: number[], convertExisting: boolean) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
};

export default function EvaluationSetup({ current, grades, onSave, onClose, isFolia = false }: Props) {
  const [mode, setMode] = useState<"direct" | "cuts" | null>(
    current === undefined ? null : current.length ? "cuts" : "direct"
  );
  const [weights, setWeights] = useState<string[]>(
    current?.length ? current.map(String) : ["", "", ""]
  );
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const parsed = weights.map(value => Number(value));
  const total = parsed.reduce((sum, value) => sum + (Number.isFinite(value) ? Math.round(value * 100) : 0), 0);
  const validWeights = total === 10000 && parsed.every((value, index) =>
    weights[index].trim() && Number.isFinite(value) && value > 0 && value <= 100 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.000001
  );
  const changesMode = mode !== null && grades.length > 0 && (mode === "cuts") !== Boolean(current?.length);
  const lastUsedCut = grades.reduce((max, grade) => Math.max(max, grade.cutIndex ?? 0), 0);
  const canSave = mode !== null && (mode === "direct" || validWeights) && (!changesMode || confirmed);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await onSave(mode === "cuts" ? parsed : [], changesMode && confirmed);
      if (!result.ok) {
        setError(result.error ?? "No se pudo guardar.");
        return;
      }
      onClose();
    } catch {
      setError("No se pudo guardar la configuración. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className={isFolia ? "rounded-[22px] border border-[#deded0] bg-[#fdf9f2] p-5" : "rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard"}>
      <h2 className={isFolia ? "font-display text-lg font-extrabold" : "font-display text-base font-bold"}>¿Cómo se evalúa esta materia?</h2>
      <p className="mt-1 text-xs font-semibold text-ink/65">Elige el método de evaluación para calcular tu nota definitiva.</p>
      <fieldset disabled={saving} className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            { id: "direct", label: "Sin cortes", description: "Las actividades suman 100% de la materia." },
            { id: "cuts", label: "Por cortes", description: "Cada corte tiene sus propias notas y un peso en el semestre." },
          ] as const).map(option => (
            <button key={option.id} type="button" aria-pressed={mode === option.id}
              onClick={() => { setMode(option.id); setConfirmed(false); setError(""); }}
              className={isFolia
                ? `rounded-2xl border p-4 text-left transition ${mode === option.id ? "border-[#719475] bg-[#e4eddb]" : "border-[#deded0] bg-[#fffdf7] hover:bg-[#f1f4e9]"}`
                : "rounded-2xl border-2 p-4 text-left transition " + (mode === option.id ? "border-cobalt bg-blue-50 shadow-hard-sm" : "border-ink/25 bg-white hover:border-ink")}>
              <span className="block font-display text-sm font-bold">{option.label}</span>
              <span className="mt-1 block text-xs font-semibold text-ink/65">{option.description}</span>
            </button>
          ))}
        </div>
        {mode === "cuts" && (
          <div className={isFolia ? "rounded-2xl border border-[#e0e3d6] bg-[#fffdf7] p-4" : "rounded-2xl border-2 border-ink/15 bg-white p-4"}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Peso de los cortes en el semestre</h3>
              <span className={"rounded-full px-3 py-1 text-xs font-bold " + (validWeights ? "bg-green-100 text-green-800" : "bg-paper-deep text-ink")}>
                Total {(total / 100).toFixed(2)} / 100%
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {weights.map((weight, index) => (
                <label key={index} className="min-w-0 text-xs font-bold">
                  Corte {index + 1}
                  <span className="mt-1 flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 focus-within:ring-2 focus-within:ring-cobalt">
                    <input type="number" required min="0.01" max="100" step="0.01" value={weight}
                      placeholder="0"
                      onChange={e => setWeights(values => values.map((value, i) => i === index ? e.target.value : value))}
                      className="min-w-0 w-full bg-transparent text-sm outline-none" />
                    <span aria-hidden="true" className="text-sm text-ink/60">%</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className="rounded-xl border-2 border-ink px-3 py-2 text-xs font-bold hover:bg-paper-deep"
                onClick={() => setWeights(values => [...values, ""])}>+ Agregar corte</button>
              <button type="button" disabled={weights.length <= Math.max(1, lastUsedCut)}
                onClick={() => setWeights(values => values.slice(0, -1))}
                className="rounded-xl border-2 border-ink px-3 py-2 text-xs font-bold disabled:opacity-40">Quitar último corte</button>
            </div>
            <p className="mt-2 text-xs text-ink/60">
              La suma debe ser 100%. Las actividades de cada corte tendrán sus propios porcentajes.
              {lastUsedCut > 0 && " Los cortes que ya tienen notas se conservan."}
            </p>
          </div>
        )}
        {changesMode && (
          <label className="flex items-start gap-2 rounded-xl border border-amber-500 bg-amber-50 p-3 text-xs font-semibold">
            <input type="checkbox" className="mt-0.5" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
            {mode === "cuts"
              ? "Mover las notas existentes al corte 1. Sus porcentajes se interpretarán dentro de ese corte."
              : "Convertir las notas de los cortes a porcentajes de la materia conservando su aporte a la nota definitiva."}
          </label>
        )}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {current !== undefined && <button type="button" onClick={onClose}
            className="rounded-xl border-2 border-ink px-4 py-2 text-sm font-bold">Cancelar</button>}
          <button type="submit" disabled={!canSave || saving}
            className="rounded-xl border-2 border-ink bg-cobalt px-4 py-2 text-sm font-bold text-white shadow-hard-sm disabled:opacity-50">
            {saving ? "Guardando…" : "Guardar evaluación"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
