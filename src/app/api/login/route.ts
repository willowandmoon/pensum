import { endSession, sessionUser, startSession } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Escribe tu correo y tu contraseña." },
      { status: 400 }
    );
  }

  const rows = await sql`
    SELECT email, name, career, password_hash, current_semester,
           baseline_average, baseline_semester_average, baseline_credits, baseline_course_codes,
           sticker_pack, (avatar_data IS NOT NULL) AS has_avatar, avatar_updated_at
    FROM users
    WHERE email = ${email}
  `;

  const user = rows[0];
  if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
    return NextResponse.json(
      { error: "Correo o contraseña incorrectos." },
      { status: 401 }
    );
  }

  await startSession(user.email);
  return NextResponse.json({
    user: {
      email: user.email,
      name: user.name,
      career: user.career,
      currentSemester: user.current_semester,
      baselineAverage: user.baseline_average !== null ? Number(user.baseline_average) : null,
      baselineSemesterAverage:
        user.baseline_semester_average !== null ? Number(user.baseline_semester_average) : null,
      baselineCredits: user.baseline_credits,
      baselineCourseCodes: user.baseline_course_codes ?? [],
      stickerPack: user.sticker_pack,
      avatarUrl: user.has_avatar
        ? `/api/avatar?email=${encodeURIComponent(user.email)}&v=${user.avatar_updated_at ? new Date(String(user.avatar_updated_at)).getTime() : 1}`
        : null,
    },
  });
}

export async function GET() {
  const user = await sessionUser();
  if (!user) return NextResponse.json({ email: null, role: null, avatarUrl: null });
  const rows = await sql`
    SELECT (avatar_data IS NOT NULL) AS has_avatar, avatar_updated_at
    FROM users WHERE id = ${user.id}
  `;
  const row = rows[0];
  const avatarUrl = row?.has_avatar
    ? `/api/avatar?email=${encodeURIComponent(user.email)}&v=${row.avatar_updated_at ? new Date(String(row.avatar_updated_at)).getTime() : 1}`
    : null;
  return NextResponse.json({ email: user.email, role: user.role, avatarUrl });
}

export async function DELETE() {
  await endSession();
  return NextResponse.json({ok:true});
}
