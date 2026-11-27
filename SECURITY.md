# Security review

Scope: every route, server action, and database path in this app, checked for
backdoors, privilege escalation, injection, and data exposure.

## Architecture

```
Browser ──(HTTPS, same-origin only)──▶ Next.js server ──(service key)──▶ Supabase Postgres
                                         │
                                         ├─ requireStaff()/requireAdmin() on every action & page
                                         └─ zod validation on every input
```

- **The browser never talks to Supabase.** No Supabase URL or key is in the client bundle (verified by scanning `.next/static`). CSP `connect-src 'self'` enforces this.
- **Database is closed to the public API.** All 9 tables have RLS enabled and forced, no policies, and no grants to `anon`/`authenticated`. Only `service_role` (server-side) can read or write.
- **No API routes.** There is no `app/api`. All mutations are the 16 server actions below.

## Endpoint inventory

Server actions are public POST endpoints regardless of what the UI shows, so each one checks access itself. Layouts are not relied on.

| Action | File | Who | Guard & validation |
|---|---|---|---|
| `placeOrder` | `app/t/[token]/actions.js` | Anyone with a table QR | zod; DB function re-checks table, items, availability, flood limit; **prices from DB only** |
| `login` | `app/staff/login/actions.js` | Anyone | zod; rate limit 5/user & 20/IP per 15 min; constant-work password check |
| `logout` | same | Anyone | Deletes own session only |
| `updateOrderStatus` | `app/staff/actions.js` | Staff, admin | `requireStaff`; allowed transitions only; compare-and-set on current status |
| `setItemAvailability` | same | Staff, admin | `requireStaff`; zod |
| `changeOwnPassword` | same | Staff, admin | `requireStaff`; current password required; signs out other devices |
| `saveMenuItem`, `deleteMenuItem` | `app/admin/actions.js` | Admin | `requireAdmin`; zod |
| `createTable`, `rotateTableToken`, `setTableActive` | same | Admin | `requireAdmin`; zod |
| `createStaff`, `setStaffRole`, `setStaffActive`, `resetStaffPassword` | same | Admin | `requireAdmin`; zod; can't change own role/status; can't remove last admin; revokes target's sessions |
| `saveSettings` | same | Admin | `requireAdmin`; zod |

Pages: `/staff/*` call `requireStaff()`, `/admin/*` call `requireAdmin()`, `/t/[token]` returns 404 unless the token matches an active table.

## Controls

| Area | Control |
|---|---|
| Account creation | No sign-up page. First admin only via `npm run create-admin` (needs the server key). Admins create other accounts. |
| Passwords | scrypt N=2¹⁷ r=8 p=1, random salt, constant-time compare; min 10 chars; never returned to the browser (explicit column lists). |
| Sessions | 256-bit random token in `__Host-` httpOnly, Secure, SameSite=Lax cookie; only the SHA-256 is stored; 12 h absolute expiry; new token on every login. |
| Revocation | Disable, role change, or password reset deletes all of that user's sessions immediately. |
| Brute force | 5 failures per username or 20 per IP in 15 min → locked; same error for unknown user vs wrong password. |
| CSRF | Next.js server actions reject requests whose Origin doesn't match the host; cookies are SameSite=Lax. |
| XSS | React escapes all output; the only raw HTML is QR SVG generated server-side from our own URL. CSP blocks plugins, framing, foreign scripts. |
| Clickjacking | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. |
| Table links | 192-bit random tokens; `Referrer-Policy: no-referrer` so they don't leak; admins can rotate a QR instantly. |
| Order tampering | Client sends only `{id, qty}`. Prices, totals, and availability come from the DB inside one function; extra fields are ignored. |
| Order flooding | 5 orders per guest device per table per 10 min; staff must accept each order. |
| Admin lockout | Last active admin can't be disabled or demoted; admins can't demote or disable themselves. |
| Audit | Every login, logout, and staff/admin change is logged with who, what, and IP. |
| Caching / indexing | `/staff`, `/admin`, `/t` send `Cache-Control: no-store` and `noindex`. |
| Dependencies | Unused packages removed; `npm audit` reports 0 vulnerabilities. |

## Tests performed (2026-11-27)

All against the running app, calling server actions directly with crafted requests (not through the UI):

| Attack | Result |
|---|---|
| Open any `/staff/*` or `/admin/*` page logged out | 307 → `/staff/login` |
| Staff calls all 10 admin actions (self-promote, create admin, reset admin password, disable admin, change prices, delete item, create/rotate/disable table, pause ordering) | All refused; DB verified unchanged |
| Logged-out and forged/oversized/SQL-shaped session cookies call staff and admin actions | All refused |
| Cross-origin request with a valid staff cookie | Rejected by origin check |
| Order with `qty: 999`, injected `price: 1`, unknown item id, forged table token | Rejected, or price ignored (stored total = real price) |
| Skip order status (pending → served) via edited form | Refused; status unchanged |
| Admin demotes or disables self via edited form | Refused |
| Disabled user reuses an existing session | Signed out immediately; can't log in again |
| 6 wrong passwords, then the right one | Locked out after 5 failures |
| `<script>` / `<img onerror>` in table name and order note | Rendered as text; nothing executed |
| Service key or Supabase host in client JS | Not present |

## Known limits and recommendations

1. **Table QR = capability.** Anyone holding a photo of a QR can order for that table until it is rotated. Mitigated by staff accepting each order and one-click QR rotation.
2. **Username lockout can be abused** to lock a known staff username for 15 minutes. Use non-obvious usernames; the lockout clears automatically.
3. **IP-based limits trust `x-forwarded-for` / `x-real-ip`.** Deploy behind a proxy that overwrites them (Vercel, Cloudflare, nginx).
4. **CSP allows `'unsafe-inline'` scripts** because Next.js hydration needs it without per-request nonces. Upgrade to nonce-based CSP if you add third-party content.
5. **Not verified directly:** that the public (anon/publishable) key is refused on every table. The migration revokes it; confirm once with
   `curl "$SUPABASE_URL/rest/v1/staff?select=*" -H "apikey: <publishable key>"` → expect `permission denied`.
6. **Recommended next:** two-factor login for admins, daily DB backups (Supabase Pro), and uptime/error monitoring.
