import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";

const key = "pensum_session";
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(email: string) {
  const token = randomBytes(32).toString("hex");
  const jar = await cookies();
  await sql`INSERT INTO app_sessions (token_hash, user_id, expires_at)
    SELECT ${digest(token)}, id, now() + interval '30 days' FROM users WHERE email=${email}`;
  jar.set(key, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 30 * 86400,
  });
}

export async function sessionUser() {
  const token = (await cookies()).get(key)?.value;
  if (!token) return null;
  const [user] = await sql`
    SELECT u.id, u.email, u.role FROM app_sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=${digest(token)} AND s.expires_at>now()`;
  return user ?? null;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(key)?.value;
  if (token) await sql`DELETE FROM app_sessions WHERE token_hash=${digest(token)}`;
  jar.delete(key);
}
