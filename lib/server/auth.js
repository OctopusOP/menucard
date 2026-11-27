import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { env } from "./env";

// __Host- prefix: browser only accepts it over HTTPS, path=/, no Domain —
// so a sibling subdomain cannot set or overwrite the session cookie.
export const SESSION_COOKIE = env.isProd ? "__Host-cafe_session" : "cafe_session";
const SESSION_HOURS = 12; // absolute lifetime: one shift
const TOUCH_EVERY_MS = 5 * 60 * 1000;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url

export const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export async function createSession(staffId, { ip, userAgent }) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  const { error } = await db.from("staff_sessions").insert({
    staff_id: staffId,
    token_hash: sha256(token), // only the hash is stored; a DB leak can't be replayed
    expires_at: expiresAt.toISOString(),
    ip,
    user_agent: userAgent,
  });
  if (error) throw new Error("Could not create session");

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

async function readToken() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token && TOKEN_RE.test(token) ? token : null;
}

// Cached per request so a page + its layout hit the DB once.
export const getCurrentStaff = cache(async () => {
  const token = await readToken();
  if (!token) return null;

  const { data } = await db
    .from("staff_sessions")
    .select("id, expires_at, last_seen_at, staff:staff_id (id, username, display_name, role, is_active)")
    .eq("token_hash", sha256(token))
    .maybeSingle();

  if (!data || !data.staff || !data.staff.is_active) return null;
  if (new Date(data.expires_at).getTime() <= Date.now()) return null;

  if (Date.now() - new Date(data.last_seen_at).getTime() > TOUCH_EVERY_MS) {
    await db.from("staff_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id);
  }

  const { id, username, display_name, role } = data.staff;
  return { id, username, displayName: display_name, role, sessionId: data.id };
});

/**
 * Gate for every staff page AND every staff server action.
 * Layouts are not a security boundary (they don't re-run on client navigation
 * and server actions bypass them), so call this at the top of each one.
 */
export async function requireStaff(roles = ["admin", "staff"]) {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/staff/login");
  if (!roles.includes(staff.role)) redirect("/staff");
  return staff;
}

export const requireAdmin = () => requireStaff(["admin"]);

export async function destroyCurrentSession() {
  const token = await readToken();
  if (token) await db.from("staff_sessions").delete().eq("token_hash", sha256(token));
  (await cookies()).delete(SESSION_COOKIE);
}

export async function revokeAllSessions(staffId, { exceptSessionId } = {}) {
  let q = db.from("staff_sessions").delete().eq("staff_id", staffId);
  if (exceptSessionId) q = q.neq("id", exceptSessionId);
  await q;
}
