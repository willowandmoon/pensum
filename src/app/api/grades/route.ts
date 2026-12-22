import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { sessionUser } from "@/lib/session";

const unauthorized = () => NextResponse.json({ error: "Vuelve a iniciar sesión." }, { status: 401 });
const gradeLock = (userId: number, courseCode: string) =>
  sql`SELECT pg_advisory_xact_lock(hashtextextended(${"grades:" + userId + ":" + courseCode}, 0))`;

function toGrade(row: Record<string, unknown>) {
  return {
    id: row.id,
    courseCode: row.course_code,
    description: row.description,
    score: Number(row.score),
    weight: Number(row.weight),
    cutIndex: row.cut_index === null ? null : Number(row.cut_index),
  };
}

async function ownsCourse(userId: number, courseCode: string) {
  const [course] = await sql`SELECT c.code FROM courses c JOIN users u ON u.career=c.career
    WHERE u.id=${userId} AND c.code=${courseCode}`;
  return Boolean(course);
}

export async function GET(req: NextRequest) {
  const account = await sessionUser();
  if (!account || req.nextUrl.searchParams.get("email") !== account.email) return unauthorized();

  const [rows, settings] = await sql.transaction([
    sql`SELECT id, course_code, description, score, weight, cut_index
      FROM course_grades WHERE user_id=${account.id} ORDER BY created_at, id`,
    sql`SELECT course_code, to_json(cut_weights) AS cut_weights FROM course_evaluation_settings
      WHERE user_id=${account.id}`,
  ], { isolationLevel: "RepeatableRead", readOnly: true });

  return NextResponse.json({
    grades: rows.map(toGrade),
    evaluationSettings: Object.fromEntries(settings.map(row => [row.course_code, row.cut_weights.map(Number)])),
  });
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const account = await sessionUser();
  if (!account || body?.email !== account.email) return unauthorized();
  const courseCode = typeof body.courseCode === "string" ? body.courseCode : "";
  const weights = body.cutWeights;
  if (!courseCode || !Array.isArray(weights) ||
      weights.some(w => typeof w !== "number" || !Number.isFinite(w) || w <= 0 || w > 100 ||
        Math.abs(w * 100 - Math.round(w * 100)) > 0.000001) ||
      (weights.length > 0 && weights.reduce((sum, w) => sum + Math.round(w * 100), 0) !== 10000)) {
    return NextResponse.json({ error: "Los porcentajes de los cortes deben ser positivos y sumar 100%." }, { status: 400 });
  }
  if (!await ownsCourse(account.id, courseCode)) {
    return NextResponse.json({ error: "Materia no encontrada." }, { status: 404 });
  }

  // El bloqueo por usuario y materia evita que se cambien los pesos mientras se registra una nota.
  const [, saved, rows] = await sql.transaction([
    gradeLock(account.id, courseCode),
    sql`
      WITH old AS (
        SELECT coalesce((SELECT cut_weights FROM course_evaluation_settings
          WHERE user_id=${account.id} AND course_code=${courseCode}), ARRAY[]::numeric[]) AS weights
      ), requested AS (
        SELECT ${weights}::numeric[] AS weights
      ), allowed AS (
        SELECT requested.weights FROM requested, old
        WHERE NOT EXISTS (
          SELECT 1 FROM course_grades
          WHERE user_id=${account.id} AND course_code=${courseCode}
            AND cardinality(requested.weights)>0 AND cut_index>cardinality(requested.weights)
        ) AND (
          (cardinality(old.weights)=0)=(cardinality(requested.weights)=0)
          OR ${body.convertExisting === true}::boolean
          OR NOT EXISTS (SELECT 1 FROM course_grades WHERE user_id=${account.id} AND course_code=${courseCode})
        )
      ), saved AS (
        INSERT INTO course_evaluation_settings (user_id, course_code, cut_weights)
        SELECT ${account.id}, ${courseCode}, weights FROM allowed
        ON CONFLICT (user_id, course_code) DO UPDATE SET cut_weights=EXCLUDED.cut_weights
        RETURNING cut_weights
      ), converted AS (
        UPDATE course_grades g SET
          weight=CASE WHEN cardinality(saved.cut_weights)=0 AND g.cut_index IS NOT NULL
            THEN round(g.weight * old.weights[g.cut_index] / 100, 6) ELSE g.weight END,
          cut_index=CASE WHEN cardinality(saved.cut_weights)=0 THEN NULL ELSE coalesce(g.cut_index,1) END
        FROM saved, old
        WHERE g.user_id=${account.id} AND g.course_code=${courseCode} AND
          ((g.cut_index IS NULL AND cardinality(saved.cut_weights)>0) OR
           (g.cut_index IS NOT NULL AND cardinality(saved.cut_weights)=0))
        RETURNING g.id
      )
      SELECT to_json(cut_weights) AS cut_weights FROM saved
    `,
    sql`SELECT id, course_code, description, score, weight, cut_index FROM course_grades
      WHERE user_id=${account.id} AND course_code=${courseCode} ORDER BY created_at, id`,
  ]);
  if (!saved.length) {
    return NextResponse.json({ error: "Hay notas en un corte que quieres quitar, o falta confirmar el cambio de evaluación." }, { status: 409 });
  }
  return NextResponse.json({ cutWeights: saved[0].cut_weights.map(Number), grades: rows.map(toGrade) });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const account = await sessionUser();
  if (!account || body?.email !== account.email) return unauthorized();
  const courseCode = typeof body.courseCode === "string" ? body.courseCode : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const { score, weight } = body;
  const cutIndex = body.cutIndex ?? null;

  if (!courseCode || !description) {
    return NextResponse.json({ error: "Faltan datos." }, { status: 400 });
  }
  if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 5) {
    return NextResponse.json({ error: "La nota debe estar entre 0.0 y 5.0." }, { status: 400 });
  }
  if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0 || weight > 100 ||
      Math.abs(weight * 100 - Math.round(weight * 100)) > 0.000001) {
    return NextResponse.json({ error: "El porcentaje debe estar entre 0.01 y 100." }, { status: 400 });
  }
  if (cutIndex !== null && (!Number.isSafeInteger(cutIndex) || cutIndex < 1)) {
    return NextResponse.json({ error: "Selecciona un corte válido." }, { status: 400 });
  }
  if (!await ownsCourse(account.id, courseCode)) {
    return NextResponse.json({ error: "Materia no encontrada." }, { status: 404 });
  }

  const [, results] = await sql.transaction([
    gradeLock(account.id, courseCode),
    sql`
      WITH config AS (
        SELECT coalesce((SELECT cardinality(cut_weights) FROM course_evaluation_settings
          WHERE user_id=${account.id} AND course_code=${courseCode}), 0) AS cut_count
      ), total AS (
        SELECT coalesce(sum(weight), 0) AS assigned FROM course_grades
        WHERE user_id=${account.id} AND course_code=${courseCode}
          AND cut_index IS NOT DISTINCT FROM ${cutIndex}::int
      ), added AS (
        INSERT INTO course_grades (user_id, course_code, description, score, weight, cut_index)
        SELECT ${account.id}, ${courseCode}, ${description}, ${score}, ${weight}, ${cutIndex}::int
        FROM config, total
        WHERE ((cut_count=0 AND ${cutIndex}::int IS NULL) OR
          (cut_count>0 AND ${cutIndex}::int BETWEEN 1 AND cut_count))
          AND assigned + ${weight}::numeric <= 100.000001
        RETURNING id, course_code, description, score, weight, cut_index
      )
      SELECT added.*, config.cut_count, total.assigned FROM config, total LEFT JOIN added ON true
    `,
  ]);
  const row = results[0];
  if (!row.id) {
    const count = Number(row.cut_count);
    if ((count === 0 && cutIndex !== null) || (count > 0 && (cutIndex === null || cutIndex > count))) {
      return NextResponse.json({ error: "El corte no coincide con la configuración de esta materia." }, { status: 400 });
    }
    const remaining = Math.max(0, 100 - Number(row.assigned));
    return NextResponse.json({
      error: `Te queda ${remaining.toFixed(2)}% disponible ${count > 0 ? "en este corte" : "en esta materia"}.`,
    }, { status: 400 });
  }
  return NextResponse.json({ grade: toGrade(row) });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const account = await sessionUser();
  if (!account || body?.email !== account.email) return unauthorized();
  const { id, score, weight } = body;
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const cutIndex = body.cutIndex ?? null;
  if (!Number.isSafeInteger(id) || id < 1 || !description ||
      (cutIndex !== null && (!Number.isSafeInteger(cutIndex) || cutIndex < 1))) {
    return NextResponse.json({ error: "Escribe una actividad válida." }, { status: 400 });
  }
  if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 5 ||
      Math.abs(score * 100 - Math.round(score * 100)) > 0.000001) {
    return NextResponse.json({ error: "La nota debe estar entre 0 y 5, con hasta dos decimales." }, { status: 400 });
  }
  if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0 || weight > 100 ||
      Math.abs(weight * 1e6 - Math.round(weight * 1e6)) > 0.0001) {
    return NextResponse.json({ error: "Escribe un porcentaje mayor que 0 y de hasta 100." }, { status: 400 });
  }

  const [original] = await sql`SELECT course_code FROM course_grades WHERE id=${id} AND user_id=${account.id}`;
  if (!original) return NextResponse.json({ error: "Nota no encontrada." }, { status: 404 });

  const [, rows] = await sql.transaction([
    gradeLock(account.id, original.course_code),
    sql`
      WITH target AS (
        SELECT id, course_code, cut_index FROM course_grades WHERE id=${id} AND user_id=${account.id}
      ), total AS (
        SELECT coalesce(sum(g.weight), 0) AS assigned
        FROM target t JOIN course_grades g ON g.user_id=${account.id} AND g.course_code=t.course_code
        WHERE g.id<>t.id AND g.cut_index IS NOT DISTINCT FROM t.cut_index
      ), changed AS (
        UPDATE course_grades g SET description=${description}, score=${score}, weight=${weight}
        FROM target t, total
        WHERE g.id=t.id AND g.user_id=${account.id}
          AND t.cut_index IS NOT DISTINCT FROM ${cutIndex}::int
          AND total.assigned + ${weight}::numeric <= 100.000001
        RETURNING g.id, g.course_code, g.description, g.score, g.weight, g.cut_index
      )
      SELECT changed.*, total.assigned, target.id AS target_id, target.cut_index AS target_cut
      FROM total LEFT JOIN target ON true LEFT JOIN changed ON true
    `,
  ]);
  const row = rows[0];
  if (!row.target_id) return NextResponse.json({ error: "Nota no encontrada." }, { status: 404 });
  if (row.target_cut !== cutIndex) {
    return NextResponse.json({ error: "La evaluación cambió. Recarga la materia antes de editar la nota." }, { status: 409 });
  }
  if (!row.id) {
    return NextResponse.json({
      error: `Esta nota puede valer hasta ${Math.max(0, 100 - Number(row.assigned)).toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}%.`,
    }, { status: 400 });
  }
  return NextResponse.json({ grade: toGrade(row) });
}

export async function DELETE(req: NextRequest) {
  const account = await sessionUser();
  if (!account || req.nextUrl.searchParams.get("email") !== account.email) return unauthorized();
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: "Nota inválida." }, { status: 400 });
  }
  const [grade] = await sql`SELECT course_code FROM course_grades WHERE id=${id} AND user_id=${account.id}`;
  if (grade) {
    await sql.transaction([
      gradeLock(account.id, grade.course_code),
      sql`DELETE FROM course_grades WHERE id=${id} AND user_id=${account.id}`,
    ]);
  }
  return NextResponse.json({ ok: true });
}
