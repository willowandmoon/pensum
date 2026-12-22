"use client";

import { useState } from "react";
import Link from "next/link";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useApp } from "@/lib/AppContext";

const PAGE_SIZE = 10;

export default function TiposEventoPage() {
  const { isAdmin, eventTypes, saveEventType } = useApp();
  const [typeName, setTypeName] = useState("");
  const [typeError, setTypeError] = useState("");
  const [editing, setEditing] = useState("");
  const [pending, setPending] = useState("");
  const [typeSuccess, setTypeSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(eventTypes.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const start = currentPage * PAGE_SIZE;
  const visibleTypes = eventTypes.slice(start, start + PAGE_SIZE);

  const editingType = eventTypes.find(type => type.id === editing);
  const pendingType = eventTypes.find(type => type.id === pending);

  function editType(id: string) {
    setEditing(id);
    setTypeName(eventTypes.find(type => type.id === id)?.name ?? "");
    setTypeError("");
    setTypeSuccess("");
  }

  async function changeType(name: string | null, previous: string) {
    if (busy || !isAdmin) return;
    setBusy(true);
    setTypeError("");
    setTypeSuccess("");
    try {
      const updatedTypes = await saveEventType(name, previous);
      const updatedIndex = name === null ? -1 : updatedTypes.findIndex(type =>
        previous ? type.id === previous : type.name === name.trim().replace(/\s+/g, " ")
      );
      const lastPage = Math.max(0, Math.ceil(updatedTypes.length / PAGE_SIZE) - 1);
      setPage(updatedIndex >= 0 ? Math.floor(updatedIndex / PAGE_SIZE) : Math.min(currentPage, lastPage));
      editType("");
      setTypeSuccess(name === null ? "Tipo eliminado." : previous ? "Cambios guardados." : "Tipo agregado.");
    } catch (err) {
      setTypeError(err instanceof Error ? err.message : "No se pudo guardar el cambio.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <Link href="/ajustes" className="mb-4 inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep">
        <span aria-hidden="true">←</span> Volver a Ajustes
      </Link>
      <header className="mb-5">
        <h1 className="font-display text-xl font-bold text-ink">Tipos de evento</h1>
        <p className="text-xs font-semibold text-ink/60">Administra los tipos disponibles en el calendario.</p>
      </header>
      {isAdmin ? <section className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 text-sm shadow-hard">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display font-bold">Catálogo</h2>
          <span className="text-xs font-semibold text-ink/60">{eventTypes.length} tipos</span>
        </div>
        <p className="mt-1 text-xs text-ink/65">Disponibles en el calendario de todos los usuarios.</p>
        <ul className="my-4 divide-y divide-ink/15 rounded-xl border-2 border-ink/15">
          {visibleTypes.map(type => (
            <li key={type.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
              <span className="min-w-0 flex-1 break-words font-bold">{type.name}</span>
              <button type="button" disabled={busy} aria-label={`Editar ${type.name}`}
                className="rounded-lg border border-ink/20 px-2.5 py-1.5 font-bold text-cobalt hover:bg-blue-50 disabled:opacity-40"
                onClick={() => {
                  editType(type.id);
                  document.getElementById("type-name")?.focus();
                }}>Editar</button>
              <button type="button" disabled={busy} aria-label={`Eliminar ${type.name}`}
                className="rounded-lg border border-ink/20 px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-50 disabled:opacity-40"
                onClick={() => {setTypeError(""); setTypeSuccess(""); setPending(type.id)}}>Eliminar</button>
            </li>
          ))}
          {eventTypes.length === 0 && <li className="p-3 text-ink/60">No hay tipos disponibles.</li>}
        </ul>
        {totalPages > 1 && (
          <nav aria-label="Páginas de tipos de evento" className="mb-4 flex items-center justify-center gap-3 text-xs font-bold">
            <button type="button" aria-label="Página anterior" disabled={busy || currentPage === 0}
              onClick={() => setPage(currentPage - 1)}
              className="flex h-9 w-8 items-center justify-center rounded-xl border-2 border-ink bg-cream text-lg hover:bg-paper-deep disabled:opacity-40">
              ‹
            </button>
            <span aria-live="polite" className="min-w-28 text-center tabular-nums">
              {start + 1}–{Math.min(start + PAGE_SIZE, eventTypes.length)} de {eventTypes.length}
            </span>
            <button type="button" aria-label="Página siguiente" disabled={busy || currentPage === totalPages - 1}
              onClick={() => setPage(currentPage + 1)}
              className="flex h-9 w-8 items-center justify-center rounded-xl border-2 border-ink bg-cream text-lg hover:bg-paper-deep disabled:opacity-40">
              ›
            </button>
          </nav>
        )}
        <form onSubmit={e => {
          e.preventDefault();
          void changeType(typeName, editing);
        }}>
          <label htmlFor="type-name" className="font-bold">
            {editingType ? `Editar «${editingType.name}»` : "Nuevo tipo"}
          </label>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <input id="type-name" required maxLength={40} disabled={busy} value={typeName}
              onChange={e => {setTypeName(e.target.value); setTypeError(""); setTypeSuccess("")}}
              placeholder="Ej. Tutoría o laboratorio"
              className="min-w-0 flex-1 basis-40 rounded-xl border-2 border-ink bg-white p-2.5"/>
            {editing && <button type="button" disabled={busy} onClick={() => editType("")}
              className="px-2 font-bold">Cancelar</button>}
            <button disabled={busy || !typeName.trim() || typeName.trim() === editingType?.name}
              className="rounded-xl border-2 border-ink bg-cobalt px-3 py-2.5 font-bold text-white disabled:opacity-50">
              {busy ? "Guardando…" : editing ? "Guardar" : "+ Agregar"}
            </button>
          </div>
        </form>
        {typeError && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-red-700">{typeError}</p>}
        {typeSuccess && <p role="status" className="mt-2 font-semibold text-green-700">{typeSuccess}</p>}
        {pendingType && <ConfirmDialog title={`¿Eliminar «${pendingType.name}»?`} action="Eliminar"
          message="Dejará de estar disponible para nuevos eventos. Los eventos asociados conservarán sus fechas, horarios y tipo."
          onDismiss={() => setPending("")}
          onConfirm={() => {setPending(""); void changeType(null, pendingType.id)}}/>}
      </section> : (
        <p className="rounded-xl border-2 border-ink bg-cream p-4 text-sm font-semibold">Esta sección está disponible para administradores.</p>
      )}
    </div>
  );
}
