"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Grade } from "@/lib/types";

type Props = {
  grade: Grade;
  maxWeight: number;
  onDismiss: () => void;
  onSave: (description: string, score: number, weight: number) => Promise<{ ok: boolean; error?: string }>;
};

export default function EditGradeDialog({ grade, maxWeight, onDismiss, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [description, setDescription] = useState(grade.description);
  const [score, setScore] = useState(String(grade.score));
  const [weight, setWeight] = useState(String(grade.weight));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    const note = Number(score);
    const percent = Number(weight);
    if (!description.trim() || !score.trim() || !weight.trim() ||
        !Number.isFinite(note) || note < 0 || note > 5 ||
        !Number.isFinite(percent) || percent <= 0 || percent > maxWeight + 0.000001) {
      setError("Revisa la actividad, la nota y el porcentaje disponible.");
      return;
    }
    setSaving(true);
    try {
      const result = await onSave(description.trim(), note, percent);
      if (!result.ok) {
        setError(result.error ?? "No se pudo editar la nota.");
        return;
      }
      onDismiss();
    } catch {
      setError("No se pudo editar la nota. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  const field = "mt-1 block w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-cobalt";
  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={e => { e.preventDefault(); if (!saving) onDismiss(); }}
      className="m-auto w-[min(92vw,440px)] rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard backdrop:bg-black/40">
      <h2 id={titleId} className="font-display text-xl font-bold">Editar nota</h2>
      <p className="mt-1 text-xs font-semibold text-ink/65">{grade.cutIndex ? `Corte ${grade.cutIndex}` : "Evaluación de la materia"}</p>
      <form onSubmit={save} className="mt-4">
        <fieldset disabled={saving} className="grid gap-3 text-sm font-bold">
          <label>Actividad
            <input required value={description} onChange={e => setDescription(e.target.value)} className={field}/>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>Nota / 5
              <input required type="number" min="0" max="5" step="0.01" value={score}
                onChange={e => setScore(e.target.value)} className={field}/>
            </label>
            <label>Peso (%)
              <input required type="number" min="0.000001" max={maxWeight} step="any" value={weight}
                onChange={e => setWeight(e.target.value)} className={field}/>
            </label>
          </div>
          <p className="text-xs font-semibold text-ink/65">Puedes asignar hasta {new Intl.NumberFormat("es-CO", { maximumFractionDigits: 6 }).format(maxWeight)}% a esta actividad.</p>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-2 text-red-700">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={onDismiss} className="rounded-xl border-2 border-ink px-4 py-2">Cancelar</button>
            <button type="submit" className="rounded-xl border-2 border-ink bg-cobalt px-4 py-2 font-bold text-white shadow-hard-sm">
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
