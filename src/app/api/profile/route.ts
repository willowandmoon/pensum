import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { ensureStickerTables, parseAndValidateImageData } from "@/lib/stickers.server";

function buildAvatarUrl(email: string, hasAvatar: boolean, updatedAt: unknown): string | null {
  if (!hasAvatar) return null;
  const v = updatedAt ? new Date(String(updatedAt)).getTime() : Date.now();
  return `/api/avatar?email=${encodeURIComponent(email)}&v=${Number.isFinite(v) ? v : Date.now()}`;
}

function isValidSemester(v: unknown): v is number | null {
  return v === null || (typeof v === "number" && v >= 1 && v <= 10);
}

function isValidAverage(v: unknown): v is number | null {
  return v === null || (typeof v === "number" && v >= 0 && v <= 5);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!email || !body) {
    return NextResponse.json({ error: "Falta el correo." }, { status: 400 });
  }

  const hasCurrentSemester = Object.prototype.hasOwnProperty.call(body, "currentSemester");
  const hasBaselineAverage = Object.prototype.hasOwnProperty.call(body, "baselineAverage");
  const hasBaselineSemesterAverage = Object.prototype.hasOwnProperty.call(
    body,
    "baselineSemesterAverage"
  );
  const hasStickerPack = Object.prototype.hasOwnProperty.call(body, "stickerPack");
  const hasAvatarData = Object.prototype.hasOwnProperty.call(body, "avatarData");

  let normalizedAvatar: string | null | undefined = undefined;
  if (hasAvatarData) {
    if (body.avatarData === null) {
      normalizedAvatar = null;
    } else {
      const parsed = parseAndValidateImageData(body.avatarData);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      normalizedAvatar = parsed.normalized;
    }
  }

  if (hasStickerPack) {
    if (typeof body.stickerPack !== "string" || !body.stickerPack.trim()) {
      return NextResponse.json({ error: "Pack de stickers inválido." }, { status: 400 });
    }
    await ensureStickerTables();
    const packRows = await sql`SELECT id FROM sticker_packs WHERE id = ${body.stickerPack}`;
    if (packRows.length === 0) {
      return NextResponse.json({ error: "Pack de stickers inválido." }, { status: 400 });
    }
  }
  if (hasCurrentSemester && !isValidSemester(body.currentSemester)) {
    return NextResponse.json({ error: "El semestre debe estar entre 1 y 10." }, { status: 400 });
  }
  if (hasBaselineAverage && !isValidAverage(body.baselineAverage)) {
    return NextResponse.json(
      { error: "El promedio acumulado debe estar entre 0.0 y 5.0." },
      { status: 400 }
    );
  }
  if (hasBaselineSemesterAverage && !isValidAverage(body.baselineSemesterAverage)) {
    return NextResponse.json(
      { error: "El promedio semestral debe estar entre 0.0 y 5.0." },
      { status: 400 }
    );
  }

  const userRows = await sql`
    SELECT id, current_semester, baseline_average, baseline_semester_average,
           baseline_credits, baseline_course_codes, sticker_pack,
           avatar_data, avatar_updated_at
    FROM users WHERE email = ${email}
  `;
  if (userRows.length === 0) {
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  }
  const user = userRows[0];
  const userId = user.id;

  const currentSemester = hasCurrentSemester ? body.currentSemester : user.current_semester;
  const baselineAverage = hasBaselineAverage ? body.baselineAverage : user.baseline_average;
  const baselineSemesterAverage = hasBaselineSemesterAverage
    ? body.baselineSemesterAverage
    : user.baseline_semester_average;
  let baselineCredits = user.baseline_credits;
  let baselineCourseCodes = user.baseline_course_codes ?? [];
  const stickerPack = hasStickerPack ? body.stickerPack : user.sticker_pack;
  const avatarData = hasAvatarData ? normalizedAvatar : user.avatar_data;
  const avatarUpdatedAt = hasAvatarData
    ? (normalizedAvatar ? new Date().toISOString() : null)
    : user.avatar_updated_at;

  // La "foto" de qué materias/créditos ya tenía vistas se captura UNA sola
  // vez, la primera vez que se guarda un promedio de partida.
  if ((hasBaselineAverage || hasBaselineSemesterAverage) && baselineCredits === null) {
    const completed = await sql`
      SELECT c.code, c.credits FROM user_course_status ucs
      JOIN courses c ON c.code = ucs.course_code
      WHERE ucs.user_id = ${userId} AND ucs.status = 'completed'
    `;
    baselineCourseCodes = completed.map((r) => r.code);
    baselineCredits = completed.reduce((sum, r) => sum + r.credits, 0);
  }

  const rows = await sql`
    UPDATE users
    SET current_semester = ${currentSemester},
        baseline_average = ${baselineAverage},
        baseline_semester_average = ${baselineSemesterAverage},
        baseline_credits = ${baselineCredits},
        baseline_course_codes = ${baselineCourseCodes},
        sticker_pack = ${stickerPack},
        avatar_data = ${avatarData},
        avatar_updated_at = ${avatarUpdatedAt}
    WHERE id = ${userId}
    RETURNING email, name, career, current_semester, baseline_average,
              baseline_semester_average, baseline_credits, baseline_course_codes,
              sticker_pack, (avatar_data IS NOT NULL) AS has_avatar, avatar_updated_at
  `;

  const row = rows[0];
  return NextResponse.json({
    user: {
      email: row.email,
      name: row.name,
      career: row.career,
      currentSemester: row.current_semester,
      baselineAverage: row.baseline_average !== null ? Number(row.baseline_average) : null,
      baselineSemesterAverage:
        row.baseline_semester_average !== null ? Number(row.baseline_semester_average) : null,
      baselineCredits: row.baseline_credits,
      baselineCourseCodes: row.baseline_course_codes ?? [],
      stickerPack: row.sticker_pack,
      avatarUrl: buildAvatarUrl(row.email, Boolean(row.has_avatar), row.avatar_updated_at),
    },
  });
}
