import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultPacksPath = path.join(__dirname, "..", "src", "lib", "default-stickers.json");

export async function migrateStickers(sql) {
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
  if (count > 0) return;

  const defaultPacks = JSON.parse(fs.readFileSync(defaultPacksPath, "utf8"));
  for (let pIndex = 0; pIndex < defaultPacks.length; pIndex++) {
    const p = defaultPacks[pIndex];
    await sql`
      INSERT INTO sticker_packs (id, label, sort_order)
      VALUES (${p.id}, ${p.label}, ${pIndex})
      ON CONFLICT (id) DO NOTHING
    `;
    for (let sIndex = 0; sIndex < p.items.length; sIndex++) {
      const [slug, label] = p.items[sIndex];
      const id = `${p.id}/${slug}`;
      const src = `/stickers/${p.id}/${slug}.png`;
      await sql`
        INSERT INTO stickers (id, pack_id, label, src, sort_order)
        VALUES (${id}, ${p.id}, ${label}, ${src}, ${sIndex})
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    const envPath = path.join(__dirname, "..", ".env.local");
    if (fs.existsSync(envPath)) {
      const match = fs.readFileSync(envPath, "utf8").match(/^DATABASE_URL=(.*)$/m);
      if (match) dbUrl = match[1].trim();
    }
  }
  if (!dbUrl) throw new Error("Falta DATABASE_URL.");
  await migrateStickers(neon(dbUrl));
  console.log("Tablas de stickers listas.");
}
