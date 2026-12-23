"use client";

import Image from "next/image";
import { useApp } from "@/lib/AppContext";
import { isDynamicStickerSrc } from "@/lib/types";

export default function StickerPicker({
  courseName,
  packId,
  current,
  allowRemove = true,
  onSelect,
  onClose,
}: {
  courseName: string;
  packId: string;
  current: string | null;
  allowRemove?: boolean;
  onSelect: (stickerId: string | null) => void;
  onClose: () => void;
}) {
  const { stickerPacks } = useApp();
  const pack = stickerPacks.find((p) => p.id === packId) ?? stickerPacks[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Elige un sticker"
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-3xl border-[3px] border-ink bg-cream p-5 shadow-hard-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">Elige un sticker</h2>
            <p className="text-xs font-semibold text-ink/50">
              {courseName} · pack {pack?.label ?? ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-[color:var(--color-paper-deep)] font-bold text-ink shadow-hard-sm transition hover:-translate-y-0.5"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        {pack && pack.stickers.length > 0 ? (
          <div className="grid grid-cols-4 gap-3 overflow-y-auto sm:grid-cols-5">
            {pack.stickers.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelect(s.id)}
                title={s.label}
                aria-pressed={current === s.id}
                className={[
                  "flex aspect-square items-center justify-center rounded-2xl border-2 p-1.5 transition hover:-translate-y-0.5 hover:shadow-hard-sm",
                  current === s.id ? "border-ink bg-[color:var(--color-paper-deep)] shadow-hard-sm" : "border-transparent",
                ].join(" ")}
              >
                <Image
                  src={s.src}
                  alt={s.label}
                  width={64}
                  height={64}
                  unoptimized={isDynamicStickerSrc(s.src)}
                  className="h-full w-full object-contain"
                  draggable={false}
                />
              </button>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-sm font-semibold text-ink/60">
            Este pack aún no tiene stickers.
          </p>
        )}

        {current && allowRemove && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="mt-4 w-full shrink-0 rounded-xl border-2 border-ink bg-cream px-3 py-2 font-display text-sm font-bold text-ink shadow-hard-sm transition hover:-translate-y-0.5"
          >
            Quitar sticker
          </button>
        )}
      </div>
    </div>
  );
}
