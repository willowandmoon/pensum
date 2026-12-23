import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { sessionUser } from "@/lib/session";
import {
  buildCustomStickerSrc,
  ensureStickerTables,
  listStickerPacks,
  normalizeLabel,
  parseAndValidateImageData,
  randomSuffix,
  slugify,
} from "@/lib/stickers.server";

const unauthorized = () =>
  NextResponse.json({ error: "Vuelve a iniciar sesión." }, { status: 401 });
const forbidden = () =>
  NextResponse.json({ error: "Solo administradores pueden gestionar stickers." }, { status: 403 });

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

async function requireAdmin() {
  const account = await sessionUser();
  if (!account) return { error: unauthorized() };
  if (account.role !== "admin") return { error: forbidden() };
  return { account };
}

export async function GET() {
  try {
    const packs = await listStickerPacks();
    return NextResponse.json({ packs });
  } catch (error) {
    console.error("Error al cargar catálogo de stickers", error);
    return NextResponse.json({ error: "No se pudieron cargar los stickers." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  await ensureStickerTables();

  if (body.entity === "pack") {
    const label = normalizeLabel(body.label);
    if (!label || label.length > 40) {
      return NextResponse.json(
        { error: "Escribe un nombre válido de hasta 40 caracteres." },
        { status: 400 }
      );
    }

    const baseSlug = slugify(label);
    const existing = await sql`SELECT id FROM sticker_packs WHERE id = ${baseSlug}`;
    const id = existing.length ? `${baseSlug}-${randomSuffix()}` : baseSlug;

    try {
      await sql`
        INSERT INTO sticker_packs (id, label, sort_order)
        VALUES (
          ${id},
          ${label},
          (SELECT coalesce(max(sort_order), -1) + 1 FROM sticker_packs)
        )
      `;
      const packs = await listStickerPacks();
      const pack = packs.find((p) => p.id === id);
      return NextResponse.json({ pack, packs }, { status: 201 });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return NextResponse.json({ error: "Ya existe un pack con ese nombre." }, { status: 409 });
      }
      console.error("Error al crear pack de stickers", error);
      return NextResponse.json({ error: "No se pudo crear el pack." }, { status: 500 });
    }
  }

  if (body.entity === "sticker") {
    const packId = typeof body.packId === "string" ? body.packId.trim() : "";
    const label = normalizeLabel(body.label);
    if (!packId) {
      return NextResponse.json({ error: "Falta el pack destino." }, { status: 400 });
    }
    if (!label || label.length > 40) {
      return NextResponse.json(
        { error: "Escribe un nombre válido de hasta 40 caracteres." },
        { status: 400 }
      );
    }

    const parsed = parseAndValidateImageData(body.imageData);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const packRows = await sql`SELECT id FROM sticker_packs WHERE id = ${packId}`;
    if (packRows.length === 0) {
      return NextResponse.json({ error: "El pack seleccionado ya no existe." }, { status: 404 });
    }

    const baseId = `${packId}/${slugify(label)}`;
    const existing = await sql`SELECT id FROM stickers WHERE id = ${baseId}`;
    const id = existing.length ? `${baseId}-${randomSuffix()}` : baseId;
    const src = buildCustomStickerSrc(id, Date.now());

    try {
      await sql`
        INSERT INTO stickers (id, pack_id, label, src, image_data, sort_order)
        VALUES (
          ${id},
          ${packId},
          ${label},
          ${src},
          ${parsed.normalized},
          (SELECT coalesce(max(sort_order), -1) + 1 FROM stickers WHERE pack_id = ${packId})
        )
      `;
      const packs = await listStickerPacks();
      const sticker = packs.find((p) => p.id === packId)?.stickers.find((s) => s.id === id);
      return NextResponse.json({ sticker, packs }, { status: 201 });
    } catch (error) {
      console.error("Error al crear sticker", error);
      return NextResponse.json({ error: "No se pudo agregar el sticker." }, { status: 500 });
    }
  }

  return NextResponse.json({ error: "Tipo de entidad inválido." }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  await ensureStickerTables();

  if (body.entity === "pack") {
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const label = normalizeLabel(body.label);
    if (!id || !label || label.length > 40) {
      return NextResponse.json(
        { error: "Escribe un nombre válido de hasta 40 caracteres." },
        { status: 400 }
      );
    }

    try {
      const updated = await sql`
        UPDATE sticker_packs SET label = ${label}
        WHERE id = ${id}
        RETURNING id
      `;
      if (updated.length === 0) {
        return NextResponse.json({ error: "El pack no existe." }, { status: 404 });
      }
      const packs = await listStickerPacks();
      return NextResponse.json({ pack: packs.find((p) => p.id === id), packs });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return NextResponse.json({ error: "Ya existe un pack con ese nombre." }, { status: 409 });
      }
      console.error("Error al editar pack de stickers", error);
      return NextResponse.json({ error: "No se pudo editar el pack." }, { status: 500 });
    }
  }

  if (body.entity === "sticker") {
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const label = normalizeLabel(body.label);
    const hasImage = typeof body.imageData === "string" && body.imageData.length > 0;
    if (!id || !label || label.length > 40) {
      return NextResponse.json(
        { error: "Escribe un nombre válido de hasta 40 caracteres." },
        { status: 400 }
      );
    }

    let normalizedImage: string | null = null;
    if (hasImage) {
      const parsed = parseAndValidateImageData(body.imageData);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      normalizedImage = parsed.normalized;
    }

    try {
      const updated = normalizedImage
        ? await sql`
            UPDATE stickers
            SET label = ${label},
                image_data = ${normalizedImage},
                src = ${buildCustomStickerSrc(id, Date.now())},
                updated_at = now()
            WHERE id = ${id}
            RETURNING id, pack_id
          `
        : await sql`
            UPDATE stickers
            SET label = ${label},
                updated_at = now()
            WHERE id = ${id}
            RETURNING id, pack_id
          `;

      if (updated.length === 0) {
        return NextResponse.json({ error: "El sticker no existe." }, { status: 404 });
      }
      const packs = await listStickerPacks();
      const sticker = packs
        .find((p) => p.id === updated[0].pack_id)
        ?.stickers.find((s) => s.id === id);
      return NextResponse.json({ sticker, packs });
    } catch (error) {
      console.error("Error al editar sticker", error);
      return NextResponse.json({ error: "No se pudo editar el sticker." }, { status: 500 });
    }
  }

  return NextResponse.json({ error: "Tipo de entidad inválido." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const entity = req.nextUrl.searchParams.get("entity");
  const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return NextResponse.json({ error: "Falta el identificador." }, { status: 400 });
  }

  await ensureStickerTables();

  if (entity === "pack") {
    const existing = await sql`SELECT id FROM sticker_packs ORDER BY sort_order ASC, created_at ASC, id ASC`;
    if (!existing.some((p) => p.id === id)) {
      return NextResponse.json({ error: "El pack no existe." }, { status: 404 });
    }
    if (existing.length <= 1) {
      return NextResponse.json(
        { error: "Debe quedar al menos un pack de stickers." },
        { status: 400 }
      );
    }

    const fallbackPackId = existing.find((p) => p.id !== id)!.id as string;
    const stickerRows = await sql`SELECT id FROM stickers WHERE pack_id = ${id}`;
    const deletedStickerIds = stickerRows.map((r) => r.id as string);

    await sql.transaction([
      sql`UPDATE users SET sticker_pack = ${fallbackPackId} WHERE sticker_pack = ${id}`,
      sql`UPDATE user_course_status
          SET sticker = NULL
          WHERE sticker IN (SELECT id FROM stickers WHERE pack_id = ${id})`,
      sql`DELETE FROM sticker_packs WHERE id = ${id}`,
    ]);

    const packs = await listStickerPacks();
    return NextResponse.json({ packs, fallbackPackId, deletedStickerIds });
  }

  if (entity === "sticker") {
    const rows = await sql`SELECT id FROM stickers WHERE id = ${id}`;
    if (rows.length === 0) {
      return NextResponse.json({ error: "El sticker no existe." }, { status: 404 });
    }

    await sql.transaction([
      sql`UPDATE user_course_status SET sticker = NULL WHERE sticker = ${id}`,
      sql`DELETE FROM stickers WHERE id = ${id}`,
    ]);

    const packs = await listStickerPacks();
    return NextResponse.json({ packs, deletedStickerId: id });
  }

  return NextResponse.json({ error: "Tipo de entidad inválido." }, { status: 400 });
}
