"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ConfirmDialog from "@/components/ConfirmDialog";
import StickerPicker from "@/components/StickerPicker";
import { useApp } from "@/lib/AppContext";
import { filenameToStickerLabel, prepareStickerImage } from "@/lib/sticker-image.client";
import { isDynamicStickerSrc, type StickerOption, type StickerPack } from "@/lib/types";

export default function StickersPage() {
  const {
    isAdmin,
    stickerPacks,
    activeStickerPack,
    progressSticker,
    updateProgressSticker,
    updateStickerPack,
    createStickerPack,
    updateStickerPackLabel,
    deleteStickerPack,
    createSticker,
    updateSticker,
    deleteSticker,
  } = useApp();

  const [packSaving, setPackSaving] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Admin: pack management view & pack forms
  const [managingPackId, setManagingPackId] = useState<string | null>(null);
  const [creatingPack, setCreatingPack] = useState(false);
  const [newPackName, setNewPackName] = useState("");
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [editingPackName, setEditingPackName] = useState("");
  const [pendingDeletePack, setPendingDeletePack] = useState<StickerPack | null>(null);

  // Admin: sticker create / edit / delete within managingPack
  const [editingSticker, setEditingSticker] = useState<StickerOption | null>(null);
  const [stickerLabel, setStickerLabel] = useState("");
  const [stickerImageData, setStickerImageData] = useState<string | null>(null);
  const [pendingDeleteSticker, setPendingDeleteSticker] = useState<StickerOption | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stickerFormRef = useRef<HTMLElement>(null);

  const managingPack =
    isAdmin && managingPackId
      ? stickerPacks.find((p) => p.id === managingPackId) ?? null
      : null;

  function clearFeedback() {
    setError(null);
    setSuccess(null);
  }

  function resetStickerForm() {
    setEditingSticker(null);
    setStickerLabel("");
    setStickerImageData(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSelectPack(packId: string) {
    if (packId === activeStickerPack.id || packSaving || busy) return;
    setPackSaving(packId);
    clearFeedback();
    try {
      const result = await updateStickerPack(packId);
      if (!result.ok) setError(result.error ?? "No se pudo cambiar el pack de stickers.");
    } catch {
      setError("No se pudo cambiar el pack de stickers. Inténtalo de nuevo.");
    } finally {
      setPackSaving(null);
    }
  }

  function handleProgressSticker(stickerId: string | null) {
    if (!stickerId) return;
    if (!updateProgressSticker(stickerId)) {
      setError("No se pudo guardar el sticker de Tu avance. Inténtalo de nuevo.");
    }
    setPickerOpen(false);
  }

  async function handleCreatePack(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || busy) return;
    const trimmed = newPackName.trim();
    if (!trimmed) return;
    setBusy(true);
    clearFeedback();
    try {
      const created = await createStickerPack(trimmed);
      setNewPackName("");
      setCreatingPack(false);
      setManagingPackId(created.id);
      resetStickerForm();
      setSuccess(`Pack «${created.label}» creado. Ahora puedes agregarle stickers.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el pack.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRenamePack(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || busy || !editingPackId) return;
    const trimmed = editingPackName.trim();
    if (!trimmed) return;
    setBusy(true);
    clearFeedback();
    try {
      await updateStickerPackLabel(editingPackId, trimmed);
      setEditingPackId(null);
      setEditingPackName("");
      setSuccess("Nombre del pack actualizado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo editar el pack.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeletePack(pack: StickerPack) {
    if (!isAdmin || busy) return;
    setPendingDeletePack(null);
    setBusy(true);
    clearFeedback();
    try {
      await deleteStickerPack(pack.id);
      if (managingPackId === pack.id) {
        setManagingPackId(null);
        resetStickerForm();
      }
      if (editingPackId === pack.id) {
        setEditingPackId(null);
        setEditingPackName("");
      }
      setSuccess(`Pack «${pack.label}» eliminado.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el pack.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    clearFeedback();
    try {
      const dataUrl = await prepareStickerImage(file);
      setStickerImageData(dataUrl);
      if (!stickerLabel.trim()) {
        setStickerLabel(filenameToStickerLabel(file.name));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo leer la imagen.");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSaveSticker(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || busy || !managingPack) return;
    const trimmed = stickerLabel.trim();
    if (!trimmed) {
      setError("Escribe un nombre para el sticker.");
      return;
    }
    if (!editingSticker && !stickerImageData) {
      setError("Selecciona una imagen para el sticker.");
      return;
    }

    setBusy(true);
    clearFeedback();
    try {
      if (editingSticker) {
        await updateSticker(editingSticker.id, trimmed, stickerImageData ?? undefined);
        resetStickerForm();
        setSuccess("Sticker actualizado.");
      } else {
        await createSticker(managingPack.id, trimmed, stickerImageData!);
        resetStickerForm();
        setSuccess("Sticker agregado al pack.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el sticker.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeleteSticker(sticker: StickerOption) {
    if (!isAdmin || busy) return;
    setPendingDeleteSticker(null);
    setBusy(true);
    clearFeedback();
    try {
      await deleteSticker(sticker.id);
      if (editingSticker?.id === sticker.id) {
        resetStickerForm();
      }
      setSuccess(`Sticker «${sticker.label}» eliminado.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el sticker.");
    } finally {
      setBusy(false);
    }
  }

  function startEditSticker(sticker: StickerOption) {
    clearFeedback();
    setEditingSticker(sticker);
    setStickerLabel(sticker.label);
    setStickerImageData(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    stickerFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const canDeletePacks = stickerPacks.length > 1;
  const previewSrc = stickerImageData ?? editingSticker?.src ?? null;

  if (managingPack) {
    const isActive = managingPack.id === activeStickerPack.id;
    const isRenamingThisPack = editingPackId === managingPack.id;

    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
        <button
          type="button"
          onClick={() => {
            clearFeedback();
            setManagingPackId(null);
            setEditingPackId(null);
            resetStickerForm();
          }}
          className="mb-4 inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep"
        >
          <span aria-hidden="true">←</span> Volver a los packs
        </button>

        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-bold text-ink">{managingPack.label}</h1>
              {isActive && (
                <span className="rounded-full border-2 border-ink bg-grass px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-cream">
                  Activo
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-ink/60">
              {managingPack.stickers.length}{" "}
              {managingPack.stickers.length === 1 ? "sticker" : "stickers"} en este pack
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            {!isActive && (
              <button
                type="button"
                disabled={busy || packSaving !== null}
                onClick={() => handleSelectPack(managingPack.id)}
                className="rounded-xl border-2 border-ink bg-cobalt px-3 py-2 text-cream shadow-hard-sm transition hover:-translate-y-0.5 disabled:opacity-50"
              >
                {packSaving === managingPack.id ? "Activando…" : "Usar pack"}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                clearFeedback();
                setEditingPackId(managingPack.id);
                setEditingPackName(managingPack.label);
              }}
              className="rounded-xl border-2 border-ink bg-cream px-3 py-2 text-ink shadow-hard-sm hover:bg-paper-deep disabled:opacity-50"
            >
              Editar pack
            </button>
            <button
              type="button"
              disabled={busy || !canDeletePacks}
              title={canDeletePacks ? "Eliminar pack" : "Debe quedar al menos un pack"}
              onClick={() => {
                clearFeedback();
                setPendingDeletePack(managingPack);
              }}
              className="rounded-xl border-2 border-ink bg-cream px-3 py-2 text-tomato shadow-hard-sm hover:bg-tomato/10 disabled:opacity-40"
            >
              Eliminar pack
            </button>
          </div>
        </header>

        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-tomato bg-tomato/10 p-3 text-sm font-semibold text-tomato">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mb-4 rounded-xl border border-grass bg-grass/10 p-3 text-sm font-semibold text-grass">
            {success}
          </p>
        )}

        {isRenamingThisPack && (
          <section className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
            <form onSubmit={handleRenamePack}>
              <label htmlFor="rename-pack-input" className="block font-display text-sm font-bold text-ink">
                Nombre del pack
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="rename-pack-input"
                  required
                  maxLength={40}
                  disabled={busy}
                  value={editingPackName}
                  onChange={(e) => setEditingPackName(e.target.value)}
                  className="min-w-0 flex-1 basis-40 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold text-ink"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditingPackId(null);
                    setEditingPackName("");
                  }}
                  className="px-2 text-sm font-bold text-ink/70 hover:text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy || !editingPackName.trim() || editingPackName.trim() === managingPack.label}
                  className="rounded-xl border-2 border-ink bg-cobalt px-4 py-2 text-sm font-bold text-cream shadow-hard-sm disabled:opacity-50"
                >
                  {busy ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section
          ref={stickerFormRef}
          className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">
                {editingSticker ? `Editar «${editingSticker.label}»` : "Agregar sticker"}
              </h2>
              <p className="text-xs font-semibold text-ink/60">
                {editingSticker
                  ? "Cambia el nombre o sube una nueva imagen para reemplazarlo."
                  : "Sube una imagen PNG, WebP, JPG o GIF (se optimiza automáticamente)."}
              </p>
            </div>
            {editingSticker && (
              <button
                type="button"
                disabled={busy}
                onClick={resetStickerForm}
                className="text-xs font-bold text-ink/65 hover:text-ink"
              >
                Cancelar edición
              </button>
            )}
          </div>

          <form onSubmit={handleSaveSticker} className="space-y-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-ink/30 bg-[#faf0d8]">
                {previewSrc ? (
                  <Image
                    src={previewSrc}
                    alt={stickerLabel || "Vista previa"}
                    fill
                    sizes="80px"
                    unoptimized={isDynamicStickerSrc(previewSrc)}
                    className="object-contain p-1.5"
                  />
                ) : (
                  <span className="px-2 text-center text-[10px] font-bold text-ink/45">
                    Sin imagen
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <label htmlFor="sticker-image-file" className="block text-xs font-bold text-ink">
                    {editingSticker ? "Nueva imagen (opcional)" : "Imagen del sticker"}
                  </label>
                  <input
                    ref={fileInputRef}
                    id="sticker-image-file"
                    type="file"
                    accept="image/png,image/webp,image/gif,image/jpeg"
                    disabled={busy}
                    onChange={handleFileChange}
                    className="mt-1 block w-full cursor-pointer text-xs font-semibold text-ink/75 file:mr-3 file:cursor-pointer file:rounded-lg file:border-2 file:border-ink file:bg-paper-deep file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-ink hover:file:bg-paper"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="sticker-label-input" className="block text-xs font-bold text-ink">
                Nombre del sticker
              </label>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <input
                  id="sticker-label-input"
                  required
                  maxLength={40}
                  disabled={busy}
                  value={stickerLabel}
                  onChange={(e) => {
                    setStickerLabel(e.target.value);
                    setError(null);
                  }}
                  placeholder="Ej. Feliz, Sorprendido, Celebrando…"
                  className="min-w-0 flex-1 basis-44 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold text-ink"
                />
                <button
                  type="submit"
                  disabled={
                    busy ||
                    !stickerLabel.trim() ||
                    (!editingSticker && !stickerImageData) ||
                    (Boolean(editingSticker) &&
                      stickerLabel.trim() === editingSticker?.label &&
                      !stickerImageData)
                  }
                  className="rounded-xl border-2 border-ink bg-cobalt px-4 py-2 text-sm font-bold text-cream shadow-hard-sm transition hover:-translate-y-0.5 disabled:opacity-50"
                >
                  {busy
                    ? "Guardando…"
                    : editingSticker
                      ? "Guardar cambios"
                      : "+ Agregar sticker"}
                </button>
              </div>
            </div>
          </form>
        </section>

        <section className="rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
          <h2 className="mb-3 font-display text-sm font-bold text-ink">
            Stickers de {managingPack.label}
          </h2>

          {managingPack.stickers.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-ink/20 px-4 py-8 text-center text-sm font-semibold text-ink/60">
              Este pack aún no tiene stickers. Sube el primero arriba.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {managingPack.stickers.map((sticker) => {
                const isEditingThis = editingSticker?.id === sticker.id;
                return (
                  <div
                    key={sticker.id}
                    className={[
                      "flex flex-col items-center rounded-2xl border-2 p-3 transition",
                      isEditingThis
                        ? "border-ink bg-paper-deep shadow-hard-sm"
                        : "border-ink/20 bg-white/50",
                    ].join(" ")}
                  >
                    <div className="relative h-16 w-16">
                      <Image
                        src={sticker.src}
                        alt={sticker.label}
                        fill
                        sizes="64px"
                        unoptimized={isDynamicStickerSrc(sticker.src)}
                        className="object-contain"
                        draggable={false}
                      />
                    </div>
                    <p
                      title={sticker.label}
                      className="mt-2 w-full truncate text-center text-xs font-bold text-ink"
                    >
                      {sticker.label}
                    </p>
                    <div className="mt-2 flex w-full items-center justify-center gap-1.5 text-[11px] font-bold">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEditSticker(sticker)}
                        className="flex-1 rounded-lg border border-ink/25 bg-cream px-2 py-1 text-cobalt hover:bg-paper-deep disabled:opacity-40"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          clearFeedback();
                          setPendingDeleteSticker(sticker);
                        }}
                        className="flex-1 rounded-lg border border-ink/25 bg-cream px-2 py-1 text-tomato hover:bg-tomato/10 disabled:opacity-40"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {pendingDeletePack && (
          <ConfirmDialog
            title={`¿Eliminar el pack «${pendingDeletePack.label}»?`}
            action="Eliminar pack"
            message={`Se eliminarán sus ${pendingDeletePack.stickers.length} stickers y se quitarán de las materias donde estén puestos. Los usuarios con este pack activo pasarán automáticamente a otro.`}
            onDismiss={() => setPendingDeletePack(null)}
            onConfirm={() => void handleConfirmDeletePack(pendingDeletePack)}
          />
        )}

        {pendingDeleteSticker && (
          <ConfirmDialog
            title={`¿Eliminar «${pendingDeleteSticker.label}»?`}
            action="Eliminar"
            message={`Dejará de estar disponible en el pack ${managingPack.label} y se quitará de las materias donde esté puesto.`}
            onDismiss={() => setPendingDeleteSticker(null)}
            onConfirm={() => void handleConfirmDeleteSticker(pendingDeleteSticker)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <Link
        href="/ajustes"
        className="mb-4 inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep"
      >
        <span aria-hidden="true">←</span> Volver a Ajustes
      </Link>
      <header className="mb-5">
        <h1 className="font-display text-xl font-bold text-ink">Pack de stickers</h1>
        <p className="text-xs font-semibold text-ink/60">
          Personaliza tus materias y tu tarjeta de avance.
        </p>
      </header>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-tomato bg-tomato/10 p-3 text-sm font-semibold text-tomato">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mb-4 rounded-xl border border-grass bg-grass/10 p-3 text-sm font-semibold text-grass">
          {success}
        </p>
      )}

      <section className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <h2 className="font-display text-sm font-bold text-ink">Sticker de Tu avance</h2>
        <p className="mt-1 text-xs font-semibold text-ink/60">
          Elige el sticker que aparece en la barra lateral de Folia.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="relative h-20 w-20 shrink-0 rounded-xl bg-[#faf0d8]">
            <Image
              src={progressSticker.src}
              alt=""
              fill
              sizes="80px"
              unoptimized={isDynamicStickerSrc(progressSticker.src)}
              className="object-contain p-1.5"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">{progressSticker.label}</p>
            <p className="text-xs font-semibold text-ink/60">Pack {activeStickerPack.label}</p>
            {activeStickerPack.stickers.length === 0 && (
              <p className="mt-0.5 text-[11px] font-semibold text-ink/50">
                Este pack aún no tiene stickers propios.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              clearFeedback();
              setPickerOpen(true);
            }}
            disabled={packSaving !== null || activeStickerPack.stickers.length === 0}
            className="rounded-xl border-2 border-ink bg-cobalt px-3 py-2 text-sm font-bold text-cream shadow-hard-sm transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            Cambiar sticker
          </button>
        </div>
      </section>

      <section className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        {isAdmin && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Catálogo de packs</h2>
              <p className="text-xs font-semibold text-ink/60">
                {stickerPacks.length} {stickerPacks.length === 1 ? "pack" : "packs"} disponibles para todos los usuarios.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                clearFeedback();
                setEditingPackId(null);
                setCreatingPack((open) => !open);
              }}
              className="rounded-xl border-2 border-ink bg-cobalt px-3 py-2 text-xs font-bold text-cream shadow-hard-sm transition hover:-translate-y-0.5 disabled:opacity-50"
            >
              {creatingPack ? "Cerrar" : "+ Nuevo pack"}
            </button>
          </div>
        )}

        {isAdmin && creatingPack && (
          <form
            onSubmit={handleCreatePack}
            className="mb-4 rounded-2xl border-2 border-ink/25 bg-paper-deep/60 p-3.5"
          >
            <label htmlFor="new-pack-name" className="block text-xs font-bold text-ink">
              Nombre del nuevo pack
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                id="new-pack-name"
                required
                maxLength={40}
                disabled={busy}
                value={newPackName}
                onChange={(e) => setNewPackName(e.target.value)}
                placeholder="Ej. Gatitos, Capibara…"
                className="min-w-0 flex-1 basis-40 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold text-ink"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setCreatingPack(false);
                  setNewPackName("");
                }}
                className="px-2 text-xs font-bold text-ink/70 hover:text-ink"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy || !newPackName.trim()}
                className="rounded-xl border-2 border-ink bg-cobalt px-3 py-2 text-xs font-bold text-cream shadow-hard-sm disabled:opacity-50"
              >
                {busy ? "Creando…" : "Crear pack"}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {stickerPacks.map((pack) => {
            const isActive = pack.id === activeStickerPack.id;
            const isRenaming = isAdmin && editingPackId === pack.id;

            return (
              <div
                key={pack.id}
                className={[
                  "flex flex-col rounded-2xl border-2 p-3 transition",
                  isActive
                    ? "border-ink bg-[color:var(--color-paper-deep)] shadow-hard-sm"
                    : "border-ink/20 hover:border-ink",
                ].join(" ")}
              >
                {isRenaming ? (
                  <form onSubmit={handleRenamePack} className="space-y-2">
                    <label htmlFor={`edit-pack-${pack.id}`} className="block text-xs font-bold text-ink">
                      Editar nombre del pack
                    </label>
                    <input
                      id={`edit-pack-${pack.id}`}
                      required
                      maxLength={40}
                      disabled={busy}
                      value={editingPackName}
                      onChange={(e) => setEditingPackName(e.target.value)}
                      className="w-full rounded-xl border-2 border-ink bg-white px-2.5 py-1.5 text-sm font-semibold text-ink"
                    />
                    <div className="flex justify-end gap-2 text-xs font-bold">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditingPackId(null);
                          setEditingPackName("");
                        }}
                        className="px-2 py-1 text-ink/70 hover:text-ink"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={busy || !editingPackName.trim() || editingPackName.trim() === pack.label}
                        className="rounded-lg border-2 border-ink bg-cobalt px-3 py-1 text-cream disabled:opacity-50"
                      >
                        {busy ? "Guardando…" : "Guardar"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSelectPack(pack.id)}
                    disabled={packSaving !== null || busy}
                    className="w-full flex-1 text-left disabled:opacity-70"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="truncate font-display text-sm font-bold text-ink">
                        {pack.label}
                      </span>
                      {isActive && (
                        <span className="shrink-0 rounded-full border-2 border-ink bg-grass px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-cream">
                          Activo
                        </span>
                      )}
                      {!isActive && packSaving === pack.id && (
                        <span className="shrink-0 text-[10px] font-bold text-ink/40">
                          Guardando...
                        </span>
                      )}
                    </div>
                    <div className="flex min-h-9 items-center gap-1.5">
                      {pack.stickers.length > 0 ? (
                        pack.stickers.slice(0, 5).map((s) => (
                          <Image
                            key={s.id}
                            src={s.src}
                            alt={s.label}
                            width={36}
                            height={36}
                            unoptimized={isDynamicStickerSrc(s.src)}
                            className="h-9 w-9 object-contain"
                            draggable={false}
                          />
                        ))
                      ) : (
                        <span className="text-xs font-semibold text-ink/45">
                          Sin stickers aún
                        </span>
                      )}
                    </div>
                  </button>
                )}

                {isAdmin && !isRenaming && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-ink/15 pt-2 text-[11px] font-bold">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        clearFeedback();
                        setCreatingPack(false);
                        setEditingPackId(null);
                        setManagingPackId(pack.id);
                        resetStickerForm();
                      }}
                      className="rounded-lg border border-ink/25 bg-cream px-2 py-1 text-ink hover:bg-paper-deep disabled:opacity-40"
                    >
                      Stickers ({pack.stickers.length})
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        clearFeedback();
                        setCreatingPack(false);
                        setEditingPackId(pack.id);
                        setEditingPackName(pack.label);
                      }}
                      className="rounded-lg border border-ink/25 bg-cream px-2 py-1 text-cobalt hover:bg-paper-deep disabled:opacity-40"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy || !canDeletePacks}
                      title={canDeletePacks ? `Eliminar ${pack.label}` : "Debe quedar al menos un pack"}
                      onClick={() => {
                        clearFeedback();
                        setPendingDeletePack(pack);
                      }}
                      className="rounded-lg border border-ink/25 bg-cream px-2 py-1 text-tomato hover:bg-tomato/10 disabled:opacity-40"
                    >
                      Eliminar
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {pickerOpen && (
        <StickerPicker
          courseName="Tu avance"
          packId={activeStickerPack.id}
          current={progressSticker.id}
          allowRemove={false}
          onSelect={handleProgressSticker}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {pendingDeletePack && (
        <ConfirmDialog
          title={`¿Eliminar el pack «${pendingDeletePack.label}»?`}
          action="Eliminar pack"
          message={`Se eliminarán sus ${pendingDeletePack.stickers.length} stickers y se quitarán de las materias donde estén puestos. Los usuarios con este pack activo pasarán automáticamente a otro.`}
          onDismiss={() => setPendingDeletePack(null)}
          onConfirm={() => void handleConfirmDeletePack(pendingDeletePack)}
        />
      )}
    </div>
  );
}
