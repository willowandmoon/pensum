"use client";

import { useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/AppContext";
import { DEFAULT_STICKER_PACK, STICKER_PACKS } from "@/lib/types";

export default function StickersPage() {
  const { user, updateStickerPack } = useApp();
  const activePack = user.stickerPack || DEFAULT_STICKER_PACK;
  const [packSaving, setPackSaving] = useState<string | null>(null);

  async function handleSelectPack(packId: string) {
    if (packId === activePack || packSaving) return;
    setPackSaving(packId);
    await updateStickerPack(packId);
    setPackSaving(null);
  }


  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <Link href="/ajustes" className="mb-4 inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream px-3 py-2 text-sm font-bold shadow-hard-sm hover:bg-paper-deep">
        <span aria-hidden="true">←</span> Volver a Ajustes
      </Link>
      <header className="mb-5">
        <h1 className="font-display text-xl font-bold text-ink">Pack de stickers</h1>
        <p className="text-xs font-semibold text-ink/60">Personaliza las materias que ya viste.</p>
      </header>
      <div className="mb-4 rounded-3xl border-[2.5px] border-ink bg-cream p-5 shadow-hard">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STICKER_PACKS.map((pack) => {
            const isActive = pack.id === activePack;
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
                    <img
                      key={s.id}
                      src={s.src}
                      alt={s.label}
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
    </div>
  );
}
