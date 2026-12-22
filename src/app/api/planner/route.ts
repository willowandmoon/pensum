import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { sessionUser } from "@/lib/session";
import { EMPTY_PLANNER, sanitizePlannerData } from "@/lib/planner";

const unauthorized = () =>
  NextResponse.json({ error: "Vuelve a iniciar sesión." }, { status: 401 });

export async function GET(req: NextRequest) {
  const account = await sessionUser();
  if (!account || req.nextUrl.searchParams.get("email") !== account.email) {
    return unauthorized();
  }

  const rows = await sql`
    SELECT data FROM user_schedule_planner WHERE user_id = ${account.id}
  `;

  const parsed = rows.length ? sanitizePlannerData(rows[0].data) : null;
  return NextResponse.json({ data: parsed ?? EMPTY_PLANNER });
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const account = await sessionUser();
  if (!account || body?.email !== account.email) {
    return unauthorized();
  }

  const data = sanitizePlannerData(body?.data);
  if (!data) {
    return NextResponse.json(
      { error: "Los datos del planificador no son válidos." },
      { status: 400 }
    );
  }

  await sql`
    INSERT INTO user_schedule_planner (user_id, data, updated_at)
    VALUES (${account.id}, ${JSON.stringify(data)}::jsonb, now())
    ON CONFLICT (user_id)
    DO UPDATE SET data = EXCLUDED.data, updated_at = now()
  `;

  return NextResponse.json({ ok: true, data });
}
