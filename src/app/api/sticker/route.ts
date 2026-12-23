import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { ensureStickerTables } from "@/lib/stickers.server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const email = body?.email?.trim().toLowerCase();
  const courseCode = body?.courseCode;
  const sticker: string | null = body?.sticker ?? null;

  if (!email || !courseCode || (sticker !== null && typeof sticker !== "string")) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  if (sticker !== null) {
    await ensureStickerTables();
    const valid = await sql`SELECT id FROM stickers WHERE id = ${sticker}`;
    if (valid.length === 0) {
      return NextResponse.json({ error: "Sticker inválido." }, { status: 400 });
    }
  }

  const userRows = await sql`SELECT id FROM users WHERE email = ${email}`;
  if (userRows.length === 0) {
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  }
  const userId = userRows[0].id;

  await sql`
    UPDATE user_course_status
    SET sticker = ${sticker}
    WHERE user_id = ${userId} AND course_code = ${courseCode}
  `;

  return NextResponse.json({ ok: true });
}
