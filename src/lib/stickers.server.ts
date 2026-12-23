import { randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import { STICKER_PACKS, type StickerOption, type StickerPack } from "@/lib/types";

export const MAX_IMAGE_BYTES = 1_572_864; // 1.5 MB

const ALLOWED_MIMES = new Set(["image/png", "image/webp", "image/jpeg", "image/gif"]);
const DATA_URL_RE = /^data:(image\/(?:png|webp|jpeg|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

let readyPromise: Promise<void> | null = null;

export function ensureStickerTables(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      await sql.transaction([
        sql`CREATE TABLE IF NOT EXISTS sticker_packs (
          id TEXT PRIMARY KEY,
          label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 40),
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`,
        sql`CREATE UNIQUE INDEX IF NOT EXISTS sticker_packs_label_ci
          ON sticker_packs (lower(label))`,
        sql`CREATE TABLE IF NOT EXISTS stickers (
          id TEXT PRIMARY KEY,
          pack_id TEXT NOT NULL REFERENCES sticker_packs(id) ON DELETE CASCADE,
          label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 40),
          src TEXT NOT NULL,
          image_data TEXT,
          sort_order INT NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`,
        sql`CREATE INDEX IF NOT EXISTS stickers_pack_sort_idx
          ON stickers (pack_id, sort_order, id)`,
      ]);

      const [{ count }] = await sql`SELECT count(*)::int AS count FROM sticker_packs`;
      if (count === 0) {
        const packRows = STICKER_PACKS.map((p, index) => ({
          id: p.id,
          label: p.label,
          sort_order: index,
        }));
        const stickerRows = STICKER_PACKS.flatMap((p) =>
          p.stickers.map((s, index) => ({
            id: s.id,
            pack_id: p.id,
            label: s.label,
            src: s.src,
            sort_order: index,
          }))
        );
        await sql`
          INSERT INTO sticker_packs (id, label, sort_order)
          SELECT id, label, sort_order
          FROM jsonb_to_recordset(${JSON.stringify(packRows)}::jsonb)
            AS x(id text, label text, sort_order int)
          ON CONFLICT (id) DO NOTHING
        `;
        await sql`
          INSERT INTO stickers (id, pack_id, label, src, sort_order)
          SELECT id, pack_id, label, src, sort_order
          FROM jsonb_to_recordset(${JSON.stringify(stickerRows)}::jsonb)
            AS x(id text, pack_id text, label text, src text, sort_order int)
          ON CONFLICT (id) DO NOTHING
        `;
      }
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export async function listStickerPacks(): Promise<StickerPack[]> {
  await ensureStickerTables();
  const [packRows, stickerRows] = await Promise.all([
    sql`SELECT id, label FROM sticker_packs ORDER BY sort_order ASC, created_at ASC, id ASC`,
    sql`SELECT id, pack_id, label, src FROM stickers ORDER BY sort_order ASC, updated_at ASC, id ASC`,
  ]);

  const byPack = new Map<string, StickerOption[]>();
  for (const row of stickerRows) {
    const list = byPack.get(row.pack_id) ?? [];
    list.push({ id: row.id, label: row.label, src: row.src });
    byPack.set(row.pack_id, list);
  }

  return packRows.map((p) => ({
    id: p.id,
    label: p.label,
    stickers: byPack.get(p.id) ?? [],
  }));
}

export function normalizeLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ");
}

export function slugify(label: string): string {
  const base = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base || "item";
}

export function randomSuffix(): string {
  return randomBytes(3).toString("hex");
}

function matchesMagicBytes(mime: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (mime === "image/png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/gif") {
    const header = buf.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }
  if (mime === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function parseAndValidateImageData(
  imageData: unknown
): { ok: true; mime: string; buffer: Buffer; normalized: string } | { ok: false; error: string } {
  if (typeof imageData !== "string") {
    return { ok: false, error: "Debes seleccionar una imagen válida (PNG, WebP, JPG o GIF)." };
  }
  const match = DATA_URL_RE.exec(imageData);
  if (!match || !ALLOWED_MIMES.has(match[1])) {
    return { ok: false, error: "Formato no soportado. Usa PNG, WebP, JPG o GIF." };
  }
  const mime = match[1];
  const base64 = match[2];
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: "La imagen supera el tamaño máximo permitido (1.5 MB)." };
  }
  if (!matchesMagicBytes(mime, buffer)) {
    return { ok: false, error: "El archivo no corresponde a una imagen válida." };
  }
  return { ok: true, mime, buffer, normalized: `data:${mime};base64,${base64}` };
}

export function buildCustomStickerSrc(stickerId: string, version: number): string {
  return `/api/stickers/image?id=${encodeURIComponent(stickerId)}&v=${version}`;
}
