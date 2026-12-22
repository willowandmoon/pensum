import { neon } from "@neondatabase/serverless";
import { pathToFileURL } from "node:url";

export async function migrateEventTypes(sql) {
  await sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS event_type_catalog (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
      kind TEXT CHECK (kind IN ('class', 'task', 'exam')),
      active BOOLEAN NOT NULL DEFAULT TRUE
    )`,
    sql`CREATE UNIQUE INDEX IF NOT EXISTS event_type_catalog_active_name
      ON event_type_catalog (lower(name)) WHERE active`,
    sql`ALTER TABLE schedule_blocks ADD COLUMN IF NOT EXISTS event_type_id
      TEXT REFERENCES event_type_catalog(id)`,
    // Importar catálogos anteriores una sola vez, antes de inicializar los predeterminados.
    sql`INSERT INTO event_type_catalog (id, name)
      SELECT 'legacy-' || md5(lower(name)), min(name)
      FROM (
        SELECT trim(t) AS name FROM users CROSS JOIN LATERAL unnest(event_types) AS t
        UNION ALL SELECT trim(custom_type) FROM schedule_blocks WHERE custom_type IS NOT NULL
      ) AS legacy
      WHERE length(name) BETWEEN 1 AND 40
        AND lower(name) NOT IN ('clase', 'entrega', 'examen', 'class', 'task', 'exam')
        AND name NOT LIKE 'builtin:%' AND name NOT LIKE '@%'
        AND NOT EXISTS (SELECT 1 FROM event_type_catalog WHERE id = 'class')
      GROUP BY lower(name)
      ON CONFLICT DO NOTHING`,
    sql`INSERT INTO event_type_catalog (id, name, kind) VALUES
      ('class', 'Clase', 'class'), ('task', 'Entrega', 'task'), ('exam', 'Examen', 'exam')
      ON CONFLICT (id) DO NOTHING`,
    sql`UPDATE schedule_blocks b SET event_type_id = t.id
      FROM event_type_catalog t
      WHERE b.event_type_id IS NULL AND (
        (coalesce(b.custom_type, '') = '' AND t.id = b.kind)
        OR (coalesce(b.custom_type, '') <> '' AND (
          t.id = CASE lower(b.custom_type)
            WHEN '@class' THEN 'class' WHEN 'builtin:clase' THEN 'class'
            WHEN '@task' THEN 'task' WHEN 'builtin:entrega' THEN 'task'
            WHEN '@exam' THEN 'exam' WHEN 'builtin:examen' THEN 'exam' END
          OR lower(t.name) = lower(b.custom_type)
        ))
      )`,
  ]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL.");
  await migrateEventTypes(neon(process.env.DATABASE_URL));
  console.log("Catálogo de tipos de evento actualizado.");
}
