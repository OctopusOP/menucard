// Password hashing with scrypt (OWASP parameters: N=2^17, r=8, p=1).
// Plain ESM with no Next.js imports so scripts/create-admin.mjs can reuse it.
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

const N = 2 ** 17;
const R = 8;
const P = 1;
const KEYLEN = 64;
const MAXMEM = 256 * 1024 * 1024;

function scrypt(password, salt, n, r, p) {
  return new Promise((resolve, reject) => {
    scryptCb(password, salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (err, key) =>
      err ? reject(err) : resolve(key)
    );
  });
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password, stored) {
  const parts = typeof stored === "string" ? stored.split("$") : [];
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, keyB64] = parts;
  const expected = Buffer.from(keyB64, "base64url");
  const actual = await scrypt(
    password.normalize("NFKC"),
    Buffer.from(saltB64, "base64url"),
    Number(n),
    Number(r),
    Number(p)
  );
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Rules shared by every place a password is set.
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export function generatePassword() {
  return randomBytes(15).toString("base64url"); // 20 chars, ~120 bits
}
