"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ConfirmDialog from "@/components/ConfirmDialog";
import StickerPicker from "@/components/StickerPicker";
import { Check, IconPencil, IconPlus, IconTrash, IconUpload } from "@/components/doodles";
import { useApp } from "@/lib/AppContext";
import { filenameToStickerLabel, prepareStickerImage } from "@/lib/sticker-image.client";
import { isDynamicStickerSrc, type StickerOption, type StickerPack } from "@/lib/types";

const plural = (count: number, singular: string, pluralWord: string) =>
  `${count} ${count === 1 ? singular : pluralWord}`;

export default function StickersPage() {
  const {
    isAdmin,
    designVersion,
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

  const isFolia = designVersion === "folia";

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
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [stickerSearch, setStickerSearch] = useState("");
  const [pendingDeleteSticker, setPendingDeleteSticker] = useState<StickerOption | null>(null);
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const stickerFormRef = useRef<HTMLElement>(null);

  const managingPack =
    isAdmin && managingPackId
      ? stickerPacks.find((p) => p.id === managingPackId) ?? null
      : null;

  const totalStickers = useMemo(
    () => stickerPacks.reduce((sum, p) => sum + p.stickers.length, 0),
    [stickerPacks]
  );

  const filteredStickers = useMemo(() => {
    if (!managingPack) return [];
    const q = stickerSearch.trim().toLowerCase();
    if (!q) return managingPack.stickers;
    return managingPack.stickers.filter((s) => s.label.toLowerCase().includes(q));
  }, [managingPack, stickerSearch]);

  function clearFeedback() {
    setError(null);
    setSuccess(null);
  }

  function resetStickerForm() {
    setEditingSticker(null);
    setStickerLabel("");
    setStickerImageData(null);
    setIsDraggingFile(false);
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
      setStickerSearch("");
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
        setStickerSearch("");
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

  async function processImageFile(file: File) {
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

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) await processImageFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingFile(false);
    if (busy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void processImageFile(file);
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

  // Style tokens shared cleanly between Folia and Clásico
  const containerClass = "mx-auto w-full max-w-[1320px] space-y-5 px-4 py-6 sm:px-6 sm:py-7 lg:px-8";
  const panelClass = isFolia
    ? "min-w-0 rounded-[22px] border border-[#deded0] bg-[#fdf9f2] p-4 sm:p-6"
    : "min-w-0 rounded-2xl border border-[#d9caa8] bg-cream p-4 shadow-hard sm:p-6";
  const primaryBtnClass = isFolia
    ? "inline-flex items-center justify-center gap-2 rounded-xl bg-[#194d31] px-4 py-2.5 text-sm font-bold text-[#faf4e5] transition-colors hover:bg-[#28613c] disabled:opacity-50"
    : "inline-flex items-center justify-center gap-2 rounded-xl bg-cobalt px-4 py-2.5 text-sm font-bold text-cream transition hover:bg-cobalt/90 disabled:opacity-50";
  const inputClass = isFolia
    ? "w-full min-w-0 rounded-xl border border-[#cbd5c5] bg-[#fffdf7] px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-cobalt focus:ring-2 focus:ring-[#dce8d4]"
    : "w-full min-w-0 rounded-xl border border-[#d9caa8] bg-paper px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-cobalt focus:bg-white focus:ring-2 focus:ring-cobalt/15";

  const feedbackBanners = (
    <>
      {error && (
        <p
          role="alert"
          className={
            isFolia
              ? "rounded-2xl border border-[#d9a699] bg-[#f8e1d7] px-4 py-3 text-sm font-semibold text-[#8c3b2b]"
              : "rounded-xl border-2 border-tomato bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato"
          }
        >
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          className={
            isFolia
              ? "rounded-2xl border border-[#a9c4a1] bg-[#e7efdb] px-4 py-3 text-sm font-semibold text-[#194d31]"
              : "rounded-xl border-2 border-grass bg-grass/10 px-4 py-3 text-sm font-semibold text-grass"
          }
        >
          {success}
        </p>
      )}
    </>
  );

  // =========================================================================
  // VISTA DETALLE DE UN PACK (Admin studio)
  // =========================================================================
  if (managingPack) {
    const isActive = managingPack.id === activeStickerPack.id;
    const isRenamingThisPack = editingPackId === managingPack.id;
    const heroSamples = managingPack.stickers.slice(0, 4);

    return (
      <div className={containerClass}>
        <div>
          <button
            type="button"
            onClick={() => {
              clearFeedback();
              setManagingPackId(null);
              setEditingPackId(null);
              setStickerSearch("");
              resetStickerForm();
            }}
            className={
              isFolia
                ? "inline-flex items-center gap-1.5 text-sm font-bold text-[#427653] transition-colors hover:text-[#194d31]"
                : "inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep"
            }
          >
            <span aria-hidden="true">←</span> Volver a packs
          </button>
        </div>

        {/* Hero del pack */}
        <section
          className={
            isFolia
              ? "flex flex-wrap items-center gap-4 rounded-[24px] bg-[linear-gradient(135deg,#103622,#204b34)] p-5 text-[#faf4e5] sm:p-6"
              : "flex flex-wrap items-center gap-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard"
          }
        >
          <div
            className={
              isFolia
                ? "grid size-20 shrink-0 grid-cols-2 place-items-center gap-1 rounded-2xl bg-[#f4eddb] p-2 sm:size-22"
                : "grid size-20 shrink-0 grid-cols-2 place-items-center gap-1 rounded-2xl border-2 border-ink bg-paper-deep p-2"
            }
          >
            {heroSamples.length > 0 ? (
              heroSamples.map((s) => (
                <Image
                  key={s.id}
                  src={s.src}
                  alt=""
                  width={32}
                  height={32}
                  unoptimized={isDynamicStickerSrc(s.src)}
                  className="size-8 object-contain"
                  draggable={false}
                />
              ))
            ) : (
              <span className="col-span-2 text-center text-[10px] font-bold text-[#627567]">
                Vacío
              </span>
            )}
          </div>

          <div className="min-w-0 flex-[1_1_16rem]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={
                  isFolia
                    ? "text-xs font-semibold text-[#d1dfc9]"
                    : "text-xs font-bold uppercase tracking-wide text-ink/50"
                }
              >
                Editor de pack
              </span>
              {isActive && (
                <span
                  className={
                    isFolia
                      ? "inline-flex items-center gap-1 rounded-full bg-[#dce8cf] px-2.5 py-0.5 text-[11px] font-extrabold text-[#194d31]"
                      : "rounded-full border-2 border-ink bg-grass px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-cream"
                  }
                >
                  Activo
                </span>
              )}
            </div>

            {isRenamingThisPack ? (
              <form onSubmit={handleRenamePack} className="mt-2 flex flex-wrap items-center gap-2">
                <label htmlFor="rename-pack-input" className="sr-only">
                  Nombre del pack
                </label>
                <input
                  id="rename-pack-input"
                  required
                  maxLength={40}
                  disabled={busy}
                  autoFocus
                  value={editingPackName}
                  onChange={(e) => setEditingPackName(e.target.value)}
                  className={
                    isFolia
                      ? "min-w-0 flex-1 basis-44 rounded-xl border border-[#76957a] bg-[#faf4e5] px-3 py-2 text-sm font-bold text-[#103622] outline-none focus:ring-2 focus:ring-[#dce8cf]"
                      : "min-w-0 flex-1 basis-44 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-bold text-ink"
                  }
                />
                <button
                  type="submit"
                  disabled={busy || !editingPackName.trim() || editingPackName.trim() === managingPack.label}
                  className={
                    isFolia
                      ? "rounded-xl bg-[#e4ecd7] px-3.5 py-2 text-xs font-extrabold text-[#103622] transition-colors hover:bg-[#f4eddb] disabled:opacity-50"
                      : "rounded-xl border-2 border-ink bg-cobalt px-3.5 py-2 text-xs font-bold text-cream disabled:opacity-50"
                  }
                >
                  {busy ? "Guardando…" : "Guardar"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditingPackId(null);
                    setEditingPackName("");
                  }}
                  className={
                    isFolia
                      ? "px-2 text-xs font-bold text-[#d1dfc9] hover:text-white"
                      : "px-2 text-xs font-bold text-ink/70 hover:text-ink"
                  }
                >
                  Cancelar
                </button>
              </form>
            ) : (
              <>
                <h1
                  className={
                    isFolia
                      ? "mt-1 break-words font-display text-2xl font-extrabold leading-tight !text-[#faf4e5]"
                      : "mt-1 break-words font-display text-xl font-bold text-ink"
                  }
                >
                  {managingPack.label}
                </h1>
                <p
                  className={
                    isFolia
                      ? "mt-1 text-xs font-semibold text-[#c3d4c0] sm:text-sm"
                      : "mt-1 text-xs font-semibold text-ink/60"
                  }
                >
                  {plural(managingPack.stickers.length, "sticker", "stickers")} · Disponible para todos los usuarios
                </p>
              </>
            )}
          </div>

          {!isRenamingThisPack && (
            <div className="flex flex-wrap items-center gap-2">
              {!isActive && (
                <button
                  type="button"
                  disabled={busy || packSaving !== null}
                  onClick={() => handleSelectPack(managingPack.id)}
                  className={
                    isFolia
                      ? "rounded-xl bg-[#e4ecd7] px-4 py-2 text-xs font-extrabold text-[#103622] transition-colors hover:bg-[#f4eddb] disabled:opacity-50"
                      : "rounded-xl border-2 border-ink bg-cobalt px-3.5 py-2 text-xs font-bold text-cream shadow-hard-sm disabled:opacity-50"
                  }
                >
                  {packSaving === managingPack.id ? "Activando…" : "Activar pack"}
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
                className={
                  isFolia
                    ? "inline-flex items-center gap-1.5 rounded-xl border border-[#76957a] px-3.5 py-2 text-xs font-bold text-[#faf4e5] transition-colors hover:bg-[#365f49] disabled:opacity-50"
                    : "inline-flex items-center gap-1.5 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-xs font-bold text-ink shadow-hard-sm hover:bg-paper-deep disabled:opacity-50"
                }
              >
                <IconPencil className="size-3.5" /> Renombrar
              </button>
              <button
                type="button"
                disabled={busy || !canDeletePacks}
                title={canDeletePacks ? "Eliminar pack" : "Debe quedar al menos un pack"}
                onClick={() => {
                  clearFeedback();
                  setPendingDeletePack(managingPack);
                }}
                className={
                  isFolia
                    ? "inline-flex items-center gap-1.5 rounded-xl border border-[#b57a6b] px-3.5 py-2 text-xs font-bold text-[#ffd9cf] transition-colors hover:bg-[#7a3122]/60 disabled:opacity-40"
                    : "inline-flex items-center gap-1.5 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-xs font-bold text-tomato shadow-hard-sm hover:bg-tomato/10 disabled:opacity-40"
                }
              >
                <IconTrash className="size-3.5" /> Eliminar
              </button>
            </div>
          )}
        </section>

        {feedbackBanners}

        {/* Espacio de trabajo en 2 columnas */}
        <div className="grid items-start gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
          {/* Columna izquierda: formulario de sticker */}
          <section
            ref={stickerFormRef}
            className={`${panelClass} xl:sticky xl:top-6`}
            aria-labelledby="sticker-form-title"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h2 id="sticker-form-title" className="font-display text-base font-extrabold text-ink">
                  {editingSticker ? `Editar «${editingSticker.label}»` : "Nuevo sticker"}
                </h2>
                <p className={isFolia ? "mt-0.5 text-xs font-semibold text-[#627567]" : "mt-0.5 text-xs font-semibold text-ink/60"}>
                  {editingSticker
                    ? "Actualiza su nombre o reemplaza la imagen."
                    : `Se agregará al pack ${managingPack.label}.`}
                </p>
              </div>
              {editingSticker && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={resetStickerForm}
                  className={isFolia ? "shrink-0 text-xs font-bold text-[#526b57] hover:text-[#194d31]" : "shrink-0 text-xs font-bold text-ink/60 hover:text-ink"}
                >
                  Cancelar
                </button>
              )}
            </div>

            <form onSubmit={handleSaveSticker} className="space-y-4">
              {/* Dropzone de imagen */}
              <div>
                <input
                  ref={fileInputRef}
                  id="sticker-image-file"
                  type="file"
                  accept="image/png,image/webp,image/gif,image/jpeg"
                  disabled={busy}
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <div
                  role="button"
                  tabIndex={busy ? -1 : 0}
                  onClick={() => !busy && fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (!busy && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!busy) setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDrop}
                  className={[
                    "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cobalt",
                    isFolia
                      ? isDraggingFile
                        ? "border-[#427653] bg-[#e7efdb]"
                        : "border-[#b8c6b4] bg-[#f7f3e8] hover:border-[#7f9c7c] hover:bg-[#eef3e6]"
                      : isDraggingFile
                        ? "border-cobalt bg-paper-deep"
                        : "border-ink/35 bg-paper-deep/50 hover:border-ink",
                  ].join(" ")}
                >
                  {previewSrc ? (
                    <>
                      <div className="relative size-28 rounded-2xl bg-[#fffdf7] p-2 shadow-sm">
                        <Image
                          src={previewSrc}
                          alt={stickerLabel || "Vista previa"}
                          fill
                          sizes="112px"
                          unoptimized={isDynamicStickerSrc(previewSrc)}
                          className="object-contain p-1.5"
                        />
                      </div>
                      <span
                        className={
                          isFolia
                            ? "mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#e4ecd7] px-3 py-1 text-xs font-bold text-[#194d31]"
                            : "mt-3 inline-flex items-center gap-1.5 rounded-full border border-ink/30 bg-cream px-3 py-1 text-xs font-bold text-ink"
                        }
                      >
                        <IconUpload className="size-3.5" />
                        {editingSticker && !stickerImageData ? "Reemplazar imagen" : "Cambiar imagen"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span
                        className={
                          isFolia
                            ? "flex size-12 items-center justify-center rounded-2xl bg-[#e4ecd7] text-[#194d31]"
                            : "flex size-12 items-center justify-center rounded-2xl border-2 border-ink bg-cream text-ink"
                        }
                      >
                        <IconUpload className="size-5" />
                      </span>
                      <p className="mt-3 text-sm font-bold text-ink">
                        Arrastra una imagen o haz clic
                      </p>
                      <p className={isFolia ? "mt-1 text-xs font-semibold text-[#627567]" : "mt-1 text-xs font-semibold text-ink/55"}>
                        PNG, WebP, JPG o GIF · se optimiza sola
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="sticker-label-input"
                  className={isFolia ? "mb-1.5 block text-xs font-bold text-[#526b57]" : "mb-1 block text-xs font-bold text-ink"}
                >
                  Nombre del sticker
                </label>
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
                  className={inputClass}
                />
              </div>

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
                className={`${primaryBtnClass} w-full`}
              >
                {!editingSticker && <IconPlus className="size-4" />}
                {busy
                  ? "Guardando…"
                  : editingSticker
                    ? "Guardar cambios"
                    : "Agregar sticker"}
              </button>
            </form>
          </section>

          {/* Columna derecha: galería de stickers del pack */}
          <section className={panelClass} aria-labelledby="pack-stickers-title">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="pack-stickers-title" className="font-display text-base font-extrabold text-ink">
                  Stickers del pack
                </h2>
                <p className={isFolia ? "mt-0.5 text-xs font-semibold text-[#627567]" : "mt-0.5 text-xs font-semibold text-ink/60"}>
                  {stickerSearch.trim()
                    ? `${filteredStickers.length} de ${managingPack.stickers.length} stickers`
                    : plural(managingPack.stickers.length, "sticker", "stickers")}
                </p>
              </div>

              {managingPack.stickers.length > 8 && (
                <div className="w-full sm:w-56">
                  <label htmlFor="sticker-search" className="sr-only">
                    Buscar sticker
                  </label>
                  <input
                    id="sticker-search"
                    type="search"
                    value={stickerSearch}
                    onChange={(e) => setStickerSearch(e.target.value)}
                    placeholder="Filtrar por nombre…"
                    className={
                      isFolia
                        ? "w-full rounded-xl border border-[#cbd5c5] bg-[#fffdf7] px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-cobalt focus:ring-2 focus:ring-[#dce8d4]"
                        : "w-full rounded-xl border-2 border-ink bg-white px-3 py-1.5 text-xs font-semibold text-ink outline-none"
                    }
                  />
                </div>
              )}
            </div>

            {managingPack.stickers.length === 0 ? (
              <div
                className={
                  isFolia
                    ? "rounded-2xl border border-dashed border-[#c5d1be] bg-[#f7f3e8] px-4 py-12 text-center"
                    : "rounded-2xl border-2 border-dashed border-ink/25 px-4 py-12 text-center"
                }
              >
                <p className="text-sm font-bold text-ink">Este pack todavía no tiene stickers</p>
                <p className={isFolia ? "mt-1 text-xs font-semibold text-[#627567]" : "mt-1 text-xs font-semibold text-ink/60"}>
                  Sube el primero usando el panel de la izquierda.
                </p>
              </div>
            ) : filteredStickers.length === 0 ? (
              <p className="py-10 text-center text-sm font-semibold text-ink/60">
                No hay stickers que coincidan con «{stickerSearch}».
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {filteredStickers.map((sticker) => {
                  const isEditingThis = editingSticker?.id === sticker.id;
                  return (
                    <div
                      key={sticker.id}
                      className={[
                        "group relative flex flex-col items-center rounded-2xl border p-3 transition-all",
                        isFolia
                          ? isEditingThis
                            ? "border-[#427653] bg-[#eef3e6] ring-1 ring-[#427653]"
                            : "border-[#e5e3d6] bg-[#fffdf7] hover:border-[#adc2a7] hover:shadow-[0_4px_12px_rgb(24_61_41/7%)]"
                          : isEditingThis
                            ? "border-2 border-ink bg-paper-deep shadow-hard-sm"
                            : "border-2 border-ink/20 bg-white/70 hover:border-ink",
                      ].join(" ")}
                    >
                      {/* Acciones compactas en esquina superior derecha */}
                      <div className="absolute right-2 top-2 flex items-center gap-1 opacity-85 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEditSticker(sticker)}
                          title={`Editar ${sticker.label}`}
                          aria-label={`Editar ${sticker.label}`}
                          className={
                            isFolia
                              ? "flex size-7 items-center justify-center rounded-lg bg-[#f2f4ec] text-[#355a42] transition-colors hover:bg-[#dce8cf] hover:text-[#103622] disabled:opacity-40"
                              : "flex size-7 items-center justify-center rounded-lg border border-ink/25 bg-cream text-cobalt hover:bg-paper-deep disabled:opacity-40"
                          }
                        >
                          <IconPencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            clearFeedback();
                            setPendingDeleteSticker(sticker);
                          }}
                          title={`Eliminar ${sticker.label}`}
                          aria-label={`Eliminar ${sticker.label}`}
                          className={
                            isFolia
                              ? "flex size-7 items-center justify-center rounded-lg bg-[#f2f4ec] text-[#7c5347] transition-colors hover:bg-[#f8e1d7] hover:text-[#b65a3e] disabled:opacity-40"
                              : "flex size-7 items-center justify-center rounded-lg border border-ink/25 bg-cream text-tomato hover:bg-tomato/10 disabled:opacity-40"
                          }
                        >
                          <IconTrash className="size-3.5" />
                        </button>
                      </div>

                      <div
                        className={
                          isFolia
                            ? "mt-3 flex size-20 items-center justify-center rounded-2xl bg-[#f6f1e4] p-2"
                            : "mt-3 flex size-20 items-center justify-center rounded-xl bg-paper-deep/60 p-2"
                        }
                      >
                        <Image
                          src={sticker.src}
                          alt={sticker.label}
                          width={68}
                          height={68}
                          unoptimized={isDynamicStickerSrc(sticker.src)}
                          className="size-16 object-contain transition-transform group-hover:scale-105"
                          draggable={false}
                        />
                      </div>

                      <p
                        title={sticker.label}
                        className="mt-2.5 w-full truncate text-center text-xs font-bold text-ink"
                      >
                        {sticker.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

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

  // =========================================================================
  // VISTA PRINCIPAL: STICKER DE TU AVANCE + GALERÍA DE PACKS
  // =========================================================================
  return (
    <div className={containerClass}>
      <div>
        <Link
          href="/ajustes"
          className={
            isFolia
              ? "inline-flex items-center gap-1.5 text-sm font-bold text-[#427653] transition-colors hover:text-[#194d31]"
              : "inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep"
          }
        >
          <span aria-hidden="true">←</span> Volver a Ajustes
        </Link>
      </div>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">Pack de stickers</h1>
          <p className={isFolia ? "mt-1 text-sm font-semibold text-[#627567]" : "text-xs font-semibold text-ink/60"}>
            Personaliza tus materias y tu tarjeta de avance.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              clearFeedback();
              setEditingPackId(null);
              setCreatingPack((open) => !open);
            }}
            className={primaryBtnClass}
          >
            <IconPlus className="size-4" />
            {creatingPack ? "Cerrar formulario" : "Nuevo pack"}
          </button>
        )}
      </header>

      {feedbackBanners}

      {/* Hero: Sticker de Tu avance */}
      <section
        aria-labelledby="progress-sticker-title"
        className={
          isFolia
            ? "flex flex-wrap items-center gap-4 rounded-[24px] bg-[linear-gradient(135deg,#103622,#204b34)] p-5 text-[#faf4e5] sm:p-6"
            : `${panelClass} flex flex-wrap items-center gap-4`
        }
      >
        <div
          className={
            isFolia
              ? "relative size-20 shrink-0 rounded-2xl bg-[#f4eddb] sm:size-24"
              : "relative size-20 shrink-0 rounded-xl bg-[#faf0d8]"
          }
        >
          <Image
            src={progressSticker.src}
            alt=""
            fill
            sizes="96px"
            unoptimized={isDynamicStickerSrc(progressSticker.src)}
            className="object-contain p-2"
          />
        </div>

        <div className="min-w-0 flex-[1_1_16rem]">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="progress-sticker-title"
              className={
                isFolia
                  ? "text-xs font-semibold text-[#d1dfc9]"
                  : "font-display text-sm font-bold text-ink"
              }
            >
              Sticker de Tu avance
            </h2>
            {isFolia && isAdmin && (
              <span className="rounded-full bg-[#315943] px-2.5 py-0.5 text-[11px] font-bold text-[#dce8cf]">
                {plural(stickerPacks.length, "pack", "packs")} · {plural(totalStickers, "sticker", "stickers")}
              </span>
            )}
          </div>

          <p
            className={
              isFolia
                ? "mt-1 font-display text-2xl font-extrabold leading-tight"
                : "mt-1 text-base font-bold text-ink"
            }
          >
            {progressSticker.label}
          </p>
          <p
            className={
              isFolia
                ? "mt-1 text-xs font-semibold text-[#c3d4c0] sm:text-sm"
                : "text-xs font-semibold text-ink/60"
            }
          >
            Pack {activeStickerPack.label} · Aparece en la barra lateral de Folia.
          </p>
          {activeStickerPack.stickers.length === 0 && (
            <p className={isFolia ? "mt-1 text-xs font-semibold text-[#e6cf98]" : "mt-1 text-xs font-semibold text-ink/50"}>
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
          className={
            isFolia
              ? "shrink-0 rounded-xl bg-[#e4ecd7] px-4 py-2.5 text-sm font-extrabold text-[#103622] transition-colors hover:bg-[#f4eddb] disabled:opacity-50"
              : "shrink-0 rounded-xl bg-cobalt px-4 py-2.5 text-sm font-bold text-cream transition hover:bg-cobalt/90 disabled:opacity-50"
          }
        >
          Cambiar sticker
        </button>
      </section>

      {/* Formulario inline para crear nuevo pack */}
      {isAdmin && creatingPack && (
        <section
          aria-label="Crear nuevo pack"
          className={
            isFolia
              ? "rounded-[22px] border border-[#b7cab0] bg-[#eef3e6] p-5"
              : "rounded-3xl border-[2.5px] border-ink bg-paper-deep p-5 shadow-hard"
          }
        >
          <form onSubmit={handleCreatePack} className="space-y-3">
            <div>
              <label htmlFor="new-pack-name" className="block font-display text-sm font-extrabold text-ink">
                Crear nuevo pack de stickers
              </label>
              <p className={isFolia ? "mt-0.5 text-xs font-semibold text-[#526b57]" : "mt-0.5 text-xs font-semibold text-ink/60"}>
                Después de crearlo podrás subirle todos los stickers que quieras.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                id="new-pack-name"
                required
                maxLength={40}
                autoFocus
                disabled={busy}
                value={newPackName}
                onChange={(e) => setNewPackName(e.target.value)}
                placeholder="Ej. Gatitos, Capibara, Studio…"
                className={`${inputClass} flex-1 basis-52`}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setCreatingPack(false);
                  setNewPackName("");
                }}
                className={isFolia ? "px-3 py-2 text-sm font-bold text-[#526b57] hover:text-[#103622]" : "px-3 py-2 text-sm font-bold text-ink/70 hover:text-ink"}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy || !newPackName.trim()}
                className={primaryBtnClass}
              >
                {busy ? "Creando…" : "Crear pack"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Galería de packs */}
      <section className={panelClass} aria-labelledby="packs-gallery-title">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="packs-gallery-title" className="font-display text-lg font-extrabold text-ink">
              Packs disponibles
            </h2>
            <p className={isFolia ? "mt-0.5 text-xs font-semibold text-[#627567]" : "mt-0.5 text-xs font-semibold text-ink/60"}>
              Elige el pack activo para decorar tus materias vistas.
            </p>
          </div>
          <span className={isFolia ? "text-xs font-bold text-[#627567]" : "text-xs font-bold text-ink/55"}>
            {plural(stickerPacks.length, "pack", "packs")}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stickerPacks.map((pack) => {
            const isActive = pack.id === activeStickerPack.id;
            const isRenaming = isAdmin && editingPackId === pack.id;

            return (
              <article
                key={pack.id}
                className={[
                  "group flex flex-col rounded-[20px] border p-4 transition-all",
                  isFolia
                    ? isActive
                      ? "border-[#83a57e] bg-[#eef3e6] ring-1 ring-[#83a57e]"
                      : "border-[#e2e0d4] bg-[#fffdf7] hover:border-[#a2ba9d] hover:shadow-[0_6px_18px_rgb(24_61_41/6%)]"
                    : isActive
                      ? "border-tangerine bg-paper-deep ring-1 ring-tangerine"
                      : "border-[#d9caa8] bg-paper/45 hover:border-cobalt/50 hover:shadow-[0_4px_14px_rgb(26_26_26/6%)]",
                ].join(" ")}
              >
                {/* Cabecera de la tarjeta */}
                {isRenaming ? (
                  <form onSubmit={handleRenamePack} className="space-y-2.5">
                    <label htmlFor={`edit-pack-${pack.id}`} className="block text-xs font-bold text-ink">
                      Renombrar pack
                    </label>
                    <input
                      id={`edit-pack-${pack.id}`}
                      required
                      maxLength={40}
                      autoFocus
                      disabled={busy}
                      value={editingPackName}
                      onChange={(e) => setEditingPackName(e.target.value)}
                      className={inputClass}
                    />
                    <div className="flex justify-end gap-2 text-xs font-bold">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditingPackId(null);
                          setEditingPackName("");
                        }}
                        className="px-2.5 py-1.5 text-ink/65 hover:text-ink"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={busy || !editingPackName.trim() || editingPackName.trim() === pack.label}
                        className={
                          isFolia
                            ? "rounded-lg bg-[#194d31] px-3 py-1.5 text-[#faf4e5] hover:bg-[#28613c] disabled:opacity-50"
                            : "rounded-lg border-2 border-ink bg-cobalt px-3 py-1.5 text-cream disabled:opacity-50"
                        }
                      >
                        {busy ? "Guardando…" : "Guardar"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-display text-base font-extrabold text-ink">
                            {pack.label}
                          </h3>
                          {isActive && (
                            <span
                              className={
                                isFolia
                                  ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-[#194d31] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#faf4e5]"
                                  : "shrink-0 rounded-full border-2 border-ink bg-grass px-2 py-0.5 text-[10px] font-extrabold uppercase text-cream"
                              }
                            >
                              Activo
                            </span>
                          )}
                        </div>
                        <p className={isFolia ? "mt-0.5 text-xs font-semibold text-[#627567]" : "mt-0.5 text-xs font-semibold text-ink/55"}>
                          {plural(pack.stickers.length, "sticker", "stickers")}
                        </p>
                      </div>

                      {isAdmin && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              clearFeedback();
                              setCreatingPack(false);
                              setEditingPackId(pack.id);
                              setEditingPackName(pack.label);
                            }}
                            title={`Renombrar ${pack.label}`}
                            aria-label={`Renombrar ${pack.label}`}
                            className={
                              isFolia
                                ? "flex size-8 items-center justify-center rounded-lg text-[#526b57] transition-colors hover:bg-[#dce8cf] hover:text-[#103622] disabled:opacity-40"
                                : "flex size-8 items-center justify-center rounded-lg border border-ink/20 bg-cream text-cobalt hover:bg-paper-deep disabled:opacity-40"
                            }
                          >
                            <IconPencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy || !canDeletePacks}
                            onClick={() => {
                              clearFeedback();
                              setPendingDeletePack(pack);
                            }}
                            title={canDeletePacks ? `Eliminar ${pack.label}` : "Debe quedar al menos un pack"}
                            aria-label={`Eliminar ${pack.label}`}
                            className={
                              isFolia
                                ? "flex size-8 items-center justify-center rounded-lg text-[#7c5347] transition-colors hover:bg-[#f8e1d7] hover:text-[#b65a3e] disabled:opacity-35"
                                : "flex size-8 items-center justify-center rounded-lg border border-ink/20 bg-cream text-tomato hover:bg-tomato/10 disabled:opacity-35"
                            }
                          >
                            <IconTrash className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Vitrina de stickers (clic activa el pack) */}
                    <button
                      type="button"
                      onClick={() => handleSelectPack(pack.id)}
                      disabled={packSaving !== null || busy}
                      aria-label={isActive ? `Pack ${pack.label} activo` : `Activar pack ${pack.label}`}
                      className={[
                        "mt-3.5 flex min-h-[72px] w-full items-center justify-center rounded-2xl px-3 py-3 text-left transition-colors disabled:opacity-70",
                        isFolia
                          ? isActive
                            ? "bg-[#fdfaf2]/90"
                            : "bg-[#f5f0e4] hover:bg-[#eef3e6]"
                          : isActive
                            ? "bg-cream"
                            : "bg-paper-deep/65 hover:bg-paper-deep",
                      ].join(" ")}
                    >
                      {pack.stickers.length > 0 ? (
                        <div className="grid w-full grid-cols-5 place-items-center gap-1.5">
                          {pack.stickers.slice(0, 5).map((s) => (
                            <Image
                              key={s.id}
                              src={s.src}
                              alt={s.label}
                              width={44}
                              height={44}
                              unoptimized={isDynamicStickerSrc(s.src)}
                              className="size-11 object-contain transition-transform group-hover:scale-105"
                              draggable={false}
                            />
                          ))}
                        </div>
                      ) : (
                        <span className={isFolia ? "text-xs font-semibold text-[#7a8b7d]" : "text-xs font-semibold text-ink/45"}>
                          Sin stickers todavía
                        </span>
                      )}
                    </button>

                    {/* Pie limpio de tarjeta */}
                    <div className="mt-3 flex items-center justify-between gap-2 pt-0.5 text-xs font-bold">
                      {isActive ? (
                        <span className={isFolia ? "inline-flex items-center gap-1 text-[#2e6b43]" : "inline-flex items-center gap-1 text-grass"}>
                          <Check className="size-3.5" /> En uso
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={packSaving !== null || busy}
                          onClick={() => handleSelectPack(pack.id)}
                          className={
                            isFolia
                              ? "text-[#194d31] transition-colors hover:text-[#2e6b43] hover:underline disabled:opacity-50"
                              : "text-cobalt hover:underline disabled:opacity-50"
                          }
                        >
                          {packSaving === pack.id ? "Activando…" : "Usar este pack"}
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            clearFeedback();
                            setCreatingPack(false);
                            setEditingPackId(null);
                            setManagingPackId(pack.id);
                            setStickerSearch("");
                            resetStickerForm();
                          }}
                          className={
                            isFolia
                              ? "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[#355a42] transition-colors hover:bg-[#dce8cf] hover:text-[#103622] disabled:opacity-40"
                              : "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-ink/75 hover:bg-paper-deep hover:text-ink disabled:opacity-40"
                          }
                        >
                          Gestionar <span aria-hidden="true">›</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </article>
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
