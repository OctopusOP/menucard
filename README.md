# Cafe menu & table ordering

Next.js 16 + Supabase app for a cafe:

- **Guests** scan the QR code on their table → see the menu → place an order → watch its status.
- **Staff** sign in → live orders board (accept → preparing → ready → served) → mark items sold out.
- **Admins** also manage the menu, tables and their QR codes, staff accounts, cafe settings, and read the audit log.

Security design and the full endpoint inventory: [SECURITY.md](SECURITY.md).

## Setup

1. **Install** (Node 22.9+)

   ```bash
   npm install
   ```

2. **Environment** — copy `.env.example` to `.env.local` and fill it in. Never add a `NEXT_PUBLIC_` prefix.

3. **Database** — in Supabase Dashboard → SQL Editor, run the files in `supabase/migrations/` in order. Each is safe to re-run.

4. **First admin** — there is no sign-up page. Create the first admin from the terminal; it prints a one-time password:

   ```bash
   npm run create-admin -- owner "Cafe Owner"
   ```

5. **Run**

   ```bash
   npm run dev
   ```

   Sign in at <http://localhost:3000/staff/login>, change your password under *Your account*, then add tables under *Tables & QR* and print the codes.

## Routes

| Path | Who | What |
|---|---|---|
| `/` | Anyone | Read-only menu |
| `/t/<table-token>` | Anyone with the table's QR | Menu, ordering, own order status |
| `/staff/login` | Anyone | Staff sign in |
| `/staff`, `/staff/menu`, `/staff/account` | Staff + admin | Orders board, sold-out toggles, change password |
| `/admin/*` | Admin | Menu, tables & QR, staff, settings, audit log |

## Deploying

- Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `APP_URL` (https, your real domain) in the host's environment settings.
- Serve over HTTPS only; session cookies use the `__Host-` prefix and `Secure` in production.
- Run behind a proxy that sets `x-forwarded-for` / `x-real-ip` (Vercel, Cloudflare, nginx) so login rate limiting sees real client IPs.
