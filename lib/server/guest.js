import "server-only";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { sha256 } from "./auth";
import { env } from "./env";

// Anonymous per-device id so a guest only sees their own orders at a table.
// Stored hashed on orders.guest_ref.
const GUEST_COOKIE = env.isProd ? "__Host-cafe_guest" : "cafe_guest";
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export async function readGuestRef() {
  const value = (await cookies()).get(GUEST_COOKIE)?.value;
  return value && TOKEN_RE.test(value) ? sha256(value) : null;
}

// Only callable from a server action (cookies can't be set during render).
export async function ensureGuestRef() {
  const existing = await readGuestRef();
  if (existing) return existing;
  const token = randomBytes(32).toString("base64url");
  (await cookies()).set(GUEST_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return sha256(token);
}
