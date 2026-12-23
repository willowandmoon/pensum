import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { parseAndValidateImageData } from "@/lib/stickers.server";

export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase();
  if (!email) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const rows = await sql`SELECT avatar_data FROM users WHERE email = ${email}`;
    const avatarData = rows[0]?.avatar_data;
    if (!avatarData) {
      return new NextResponse("Not found", { status: 404 });
    }

    const parsed = parseAndValidateImageData(avatarData);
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
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
