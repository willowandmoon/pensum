import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { ensureStickerTables, parseAndValidateImageData } from "@/lib/stickers.server";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return new NextResponse("Not found", { status: 404 });
  }

  await ensureStickerTables();
  const rows = await sql`SELECT image_data FROM stickers WHERE id = ${id}`;
  const imageData = rows[0]?.image_data;
  if (!imageData) {
    return new NextResponse("Not found", { status: 404 });
  }

  const parsed = parseAndValidateImageData(imageData);
  if (!parsed.ok) {
    return new NextResponse("Invalid image", { status: 500 });
  }

  return new NextResponse(new Uint8Array(parsed.buffer), {
    status: 200,
    headers: {
      "Content-Type": parsed.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
