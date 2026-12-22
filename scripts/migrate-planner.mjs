import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function migratePlanner(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS user_schedule_planner (
      user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data JSONB NOT NULL DEFAULT '{"courses":[],"options":[]}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const envPath = path.join(__dirname, "..", ".env.local");
    if (fs.existsSync(envPath)) {
      const match = fs.readFileSync(envPath, "utf8").match(/^DATABASE_URL=(.*)$/m);
      if (match) dbUrl = match[1].trim();
    }
  }
  if (!dbUrl) throw new Error("Falta DATABASE_URL.");
  await migratePlanner(neon(dbUrl));
  console.log("Tabla user_schedule_planner lista.");
}
