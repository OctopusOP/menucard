import "server-only";
import { headers } from "next/headers";

// Client IP for rate limiting and audit only — never for authorization.
// Behind Vercel/most proxies the platform sets x-real-ip / x-forwarded-for.
// If you self-host without a proxy that overwrites these headers, they are
// client-controlled; the per-username login limit still applies.
export async function requestMeta() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = (h.get("x-real-ip") || forwarded || "unknown").slice(0, 64);
  const userAgent = (h.get("user-agent") || "").slice(0, 300);
  return { ip, userAgent };
}
