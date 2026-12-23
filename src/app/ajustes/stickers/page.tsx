"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import StickerPicker from "@/components/StickerPicker";
import { useApp } from "@/lib/AppContext";
import { STICKER_PACKS } from "@/lib/types";

export default function StickersPage() {
  const { activeStickerPack, progressSticker, updateProgressSticker, updateStickerPack } = useApp();
  const [packSaving, setPackSaving] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSelectPack(packId: string) {
    if (packId === activeStickerPack.id || packSaving) return;
    setPackSaving(packId);
    setError(null);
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

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <Link href="/ajustes" className="mb-4 inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep">
        <span aria-hidden="true">←</span> Volver a Ajustes
      </Link>
      <header className="mb-5">
        <h1 className="font-display text-xl font-bold text-ink">Pack de stickers</h1>
        <p className="text-xs font-semibold text-ink/60">Personaliza tus materias y tu tarjeta de avance.</p>
      </header>
      {error && <p role="alert" className="mb-4 rounded-xl border border-tomato bg-tomato/10 p-3 text-sm font-semibold text-tomato">{error}</p>}

      <section className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <h2 className="font-display text-sm font-bold text-ink">Sticker de Tu avance</h2>
        <p className="mt-1 text-xs font-semibold text-ink/60">Elige el sticker que aparece en la barra lateral de Folia.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="relative h-20 w-20 shrink-0 rounded-xl bg-[#faf0d8]">
            <Image src={progressSticker.src} alt="" fill sizes="80px" className="object-contain p-1.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">{progressSticker.label}</p>
            <p className="text-xs font-semibold text-ink/60">Pack {activeStickerPack.label}</p>
          </div>
          <button
            type="button"
            onClick={() => { setError(null); setPickerOpen(true); }}
            disabled={packSaving !== null}
            className="rounded-xl border-2 border-ink bg-cobalt px-3 py-2 text-sm font-bold text-cream shadow-hard-sm transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            Cambiar sticker
          </button>
        </div>
      </section>

      <div className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STICKER_PACKS.map((pack) => {
            const isActive = pack.id === activeStickerPack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => handleSelectPack(pack.id)}
                disabled={packSaving !== null}
                className={[
                  "rounded-2xl border-2 p-3 text-left transition",
                  isActive
                    ? "border-ink bg-[color:var(--color-paper-deep)] shadow-hard-sm"
                    : "border-ink/20 hover:-translate-y-0.5 hover:border-ink",
                ].join(" ")}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-ink">{pack.label}</span>
                  {isActive && (
                    <span className="rounded-full border-2 border-ink bg-grass px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-cream">
                      Activo
                    </span>
                  )}
                  {!isActive && packSaving === pack.id && (
                    <span className="text-[10px] font-bold text-ink/40">Guardando...</span>
                  )}
                </div>
                <div className="flex gap-1.5">
                  {pack.stickers.slice(0, 5).map((s) => (
                    <Image
                      key={s.id}
                      src={s.src}
                      alt={s.label}
                      width={36}
                      height={36}
                      className="h-9 w-9 object-contain"
                      draggable={false}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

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
    </div>
  );
}
