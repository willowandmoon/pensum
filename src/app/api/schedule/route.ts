import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

import { sessionUser } from "@/lib/session";

const unauthorized = () => NextResponse.json({error:"Vuelve a iniciar sesión."},{status:401});

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function GET(req: NextRequest) {
  const account = await sessionUser();
  if (!account || req.nextUrl.searchParams.get("email") !== account.email) return unauthorized();
  const email = account.email;
  if (!email) {
    return NextResponse.json({ error: "Falta el correo." }, { status: 400 });
  }

  const userId = account.id;

  const rows = await sql`
    SELECT cancellations, custom_type, kind, title, event_date::text, id, course_code, day_of_week, start_time, end_time
    FROM schedule_blocks
    WHERE user_id = ${userId}
    ORDER BY day_of_week ASC, start_time ASC
  `;

  const blocks = rows.map((r) => ({
    cancellations: r.cancellations,
    id: r.id,
    customType: r.custom_type ?? "",
    kind: r.kind,
    title: r.title ?? "",
    date: r.event_date ?? "",
    courseCode: r.course_code,
    dayOfWeek: r.day_of_week,
    startTime: r.start_time,
    endTime: r.end_time,
  }));

  const [user] = await sql`SELECT event_types FROM users WHERE id=${userId}`;
  return NextResponse.json({ blocks, isAdmin: account.role === "admin", eventTypes: user.event_types });
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const account = await sessionUser();
  if (!account || body?.email !== account.email) return unauthorized();
  if (account.role !== "admin") return NextResponse.json({error:"Solo admin puede eliminar eventos."},{status:403});
  const name = typeof body.name === "string" ? body.name.trim().replace(/\\s+/g," ") : "";
  const previous = typeof body.previous === "string" ? body.previous : "";
  const remove = body.name === null;
  if ((!remove && (!name || name.length > 40)) || (remove && !previous))
    return NextResponse.json({error:"Nombre inválido."},{status:400});
  const oldValue = previous.startsWith("builtin:") ? "@"+previous.slice(8) : previous;
  const newValue = name.startsWith("builtin:") ? "@"+name.slice(8) : name;
  const [row] = await sql`
    WITH changed AS (
      UPDATE users SET event_types=CASE
        WHEN ${remove} THEN array_remove(event_types,${oldValue}::text)
        WHEN ${previous}::text<>'' THEN array_replace(event_types,${oldValue}::text,${newValue}::text)
        ELSE array_append(event_types,${newValue}::text) END
      WHERE email=${account.email}
        AND (${previous}::text='' OR ${oldValue}=ANY(event_types))
        AND NOT EXISTS (SELECT 1 FROM unnest(event_types) t WHERE t<>${oldValue}
          AND lower(trim(leading '@' from t))=lower(${name}))
      RETURNING id,event_types
    ), updated AS (
      UPDATE schedule_blocks b SET custom_type=${name}
      FROM changed c WHERE b.user_id=c.id AND ${previous}::text<>'' AND b.custom_type=${oldValue}
    ) SELECT event_types FROM changed`;
  if (!row) return NextResponse.json({error:"Nombre duplicado o tipo inexistente."},{status:409});
  return NextResponse.json({eventTypes:row.event_types.map((x:string)=>x.startsWith("@")?"builtin:"+x.slice(1):x),name});
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const account = await sessionUser();
  if (!account || body?.email !== account.email) return unauthorized();
  const email = account.email;
  const courseCode = typeof body?.courseCode === "string" ? body.courseCode : "";
  if (req.method === "PATCH" && typeof body?.cancelled === "boolean") {
    const { occurrence, id, cancelled } = body;
    const day = new Date(occurrence + "T00:00:00Z");
    if (!Number.isSafeInteger(id) || typeof occurrence !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(occurrence) || !Number.isFinite(+day) ||
        day.toISOString().slice(0,10) !== occurrence) {
      return NextResponse.json({error:"Fecha inválida."},{status:400});
    }
    const [row] = await sql`
      UPDATE schedule_blocks SET cancellations = CASE WHEN ${cancelled}
        THEN cancellations || jsonb_build_object(${occurrence}::text, jsonb_build_object(
          'kind', kind, 'courseCode', course_code, 'title', coalesce(title,''),
          'customType', coalesce(custom_type,''), 'startTime', start_time, 'endTime', end_time,
          'date', coalesce(event_date::text,'')
        ))
        ELSE cancellations - ${occurrence}::text END
      WHERE id=${id} AND user_id=(SELECT id FROM users WHERE email=${email})
        AND (event_date=${occurrence}::date OR (kind='class' AND day_of_week=${(day.getUTCDay()+6)%7}))
      RETURNING cancellations`;
    if (!row) return NextResponse.json({error:"La fecha ya no corresponde al evento."},{status:409});
    return NextResponse.json(row);
  }
  const id = req.method === "PATCH" ? body?.id : 0;
  const kind = body?.kind ?? "class";
  const recurring = kind === "class";
  const title = !recurring && typeof body?.title === "string" ? body.title.trim() : "";
  const date = !recurring && typeof body?.date === "string" ? body.date : "";
  const when = new Date(date + "T00:00:00Z");
  if ((req.method === "PATCH" && (!Number.isSafeInteger(id) || id < 1)) ||
      !["class", "task", "exam"].includes(kind) ||
      (!recurring && (!title || title.length > 120 || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(+when) || when.toISOString().slice(0, 10) !== date))) {
    return NextResponse.json({ error: "Revisa el título y la fecha." }, { status: 400 });
  }
  const dayOfWeek = recurring ? Number(body?.dayOfWeek) : (when.getUTCDay() + 6) % 7;
  const startTime = typeof body?.startTime === "string" ? body.startTime : "";
  const endTime = !recurring ? startTime : typeof body?.endTime === "string" ? body.endTime : "";

  if (!email || !courseCode) {
    return NextResponse.json({ error: "Faltan datos." }, { status: 400 });
  }
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return NextResponse.json({ error: "Día inválido." }, { status: 400 });
  }
  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime) || (recurring && startTime >= endTime)) {
    return NextResponse.json(
      { error: "La hora de inicio debe ser antes que la de fin." },
      { status: 400 }
    );
  }

  const userId = account.id;

  const customType = typeof body.customType === "string" ? body.customType : "";
  if (customType && !["class","task","exam"].includes(customType)) {
    const [valid] = await sql`SELECT id FROM users WHERE id=${userId} AND ${customType}=ANY(event_types)`;
    if (!valid) return NextResponse.json({error:"Tipo desconocido."},{status:400});
  }
  const slots = recurring && body.slots ? body.slots : [{dayOfWeek,startTime,endTime}];
  const seen = new Set<number>();
  if (!Array.isArray(slots) || !slots.length || slots.length > 7) {
    return NextResponse.json({error:"Selecciona al menos un día."},{status:400});
  }
  for (const slot of slots) {
    const day = slot?.dayOfWeek;
    if (!Number.isInteger(day) || day<0 || day>6 || seen.has(day) ||
        typeof slot.startTime !== "string" || typeof slot.endTime !== "string" ||
        !TIME_RE.test(slot.startTime) || !TIME_RE.test(slot.endTime) ||
        (recurring && slot.startTime >= slot.endTime)) {
      return NextResponse.json({error:"Revisa los días y las horas de inicio y fin."},{status:400});
    }
    seen.add(day);
  }

  // Una sola sentencia evita guardar parte del horario si hay un cruce.
  const rows = await sql`
    WITH slots AS (
      SELECT "dayOfWeek" AS day, "startTime" AS begins, "endTime" AS finish,
        row_number() OVER () AS n
      FROM jsonb_to_recordset(${JSON.stringify(slots)}::jsonb)
        AS x("dayOfWeek" int, "startTime" text, "endTime" text)
    ), allowed AS (
      SELECT * FROM slots WHERE NOT EXISTS (
        SELECT 1 FROM schedule_blocks b JOIN slots s ON b.day_of_week=s.day
        WHERE b.user_id=${userId} AND b.id<>${id} AND b.kind='class' AND ${recurring}::boolean
          AND b.start_time<s.finish AND b.end_time>s.begins
      )
    ), changed AS (
      UPDATE schedule_blocks b SET course_code=${courseCode}, day_of_week=s.day,
        start_time=s.begins, end_time=s.finish, kind=${kind}, title=${title},
        event_date=${date || null}, custom_type=${customType}
      FROM allowed s WHERE s.n=1 AND b.id=${id} AND b.user_id=${userId}
      RETURNING b.*
    ), added AS (
      INSERT INTO schedule_blocks (user_id,course_code,day_of_week,start_time,end_time,kind,title,event_date,custom_type)
      SELECT ${userId},${courseCode},day,begins,finish,${kind},${title},${date || null}::date,${customType}
      FROM allowed WHERE ${id}::int=0 OR (n>1 AND EXISTS (SELECT 1 FROM changed))
      RETURNING *
    )
    SELECT * FROM changed UNION ALL SELECT * FROM added
  `;
  if (!rows.length) return NextResponse.json({error:"Hay un cruce de horario o el evento ya no existe. No se guardaron cambios."},{status:409});
  const blocks = rows.map(r => ({
    id:r.id, courseCode, dayOfWeek:r.day_of_week, startTime:r.start_time, endTime:r.end_time,
    kind, title, date, customType, cancellations:r.cancellations
  }));
  return NextResponse.json({block:blocks[0],blocks});
}

export const PATCH = POST;

export async function DELETE(req: NextRequest) {
  const account = await sessionUser();
  if (!account || req.nextUrl.searchParams.get("email") !== account.email) return unauthorized();
  const email = account.email;
  if (account.role !== "admin") return NextResponse.json({error:"Solo admin puede eliminar eventos."},{status:403});
  const id = Number(req.nextUrl.searchParams.get("id"));

  if (!email || !Number.isFinite(id)) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const userId = account.id;

  await sql`DELETE FROM schedule_blocks WHERE id = ${id} AND user_id = ${userId}`;
  return NextResponse.json({ ok: true });
}
