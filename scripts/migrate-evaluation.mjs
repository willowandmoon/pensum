import { neon } from "@neondatabase/serverless";
import { pathToFileURL } from "node:url";

export async function migrateEvaluation(sql) {
  await sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS course_evaluation_settings (
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_code TEXT NOT NULL REFERENCES courses(code) ON DELETE CASCADE,
      cut_weights NUMERIC(5,2)[] NOT NULL DEFAULT '{}',
      PRIMARY KEY (user_id, course_code)
    )`,
    sql`ALTER TABLE course_grades ADD COLUMN IF NOT EXISTS cut_index INT CHECK (cut_index > 0)`,
    // Conservar la precisión al convertir porcentajes de un corte al porcentaje de la materia.
    sql`ALTER TABLE course_grades ALTER COLUMN weight TYPE NUMERIC(9,6)`,
  ]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL.");
  await migrateEvaluation(neon(process.env.DATABASE_URL));
  console.log("Configuración de evaluación por materia actualizada.");
}
