import Link from "next/link";
import QRCode from "qrcode";
import { requireAdmin } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { appUrl } from "@/lib/server/env";
import { rotateTableToken, setTableActive } from "../actions";
import ConfirmButton from "@/app/components/ConfirmButton";
import TableForm from "./TableForm";

export default async function TablesPage() {
  await requireAdmin();
  const { data: tables } = await db
    .from("cafe_tables")
    .select("id, label, token, is_active")
    .order("label");
  const base = appUrl();

  const rows = await Promise.all(
    (tables ?? []).map(async (t) => {
      const url = `${base}/t/${t.token}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
      return { ...t, url, svg };
    })
  );

  return (
    <div className="max-w-5xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Tables &amp; QR codes</h1>
        <Link href="/admin/tables/print" className="btn-secondary">Print all QR codes</Link>
      </div>

      <div className="card mb-6">
        <TableForm />
      </div>

      <p className="mb-3 text-sm text-stone-500">
        Each QR holds a secret link for that table. If a QR is photographed or misused, choose
        “New QR code” — the old one stops working immediately and you print the new one.
      </p>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((t) => (
          <li key={t.id} className={`card ${t.is_active ? "" : "opacity-60"}`}>
            <div className="flex items-baseline justify-between">
              <p className="text-lg font-semibold">Table {t.label}</p>
              {!t.is_active && <span className="text-xs text-red-600">disabled</span>}
            </div>
            {/* SVG generated server-side by the qrcode library from our own URL */}
            <div className="mx-auto my-3 w-40" dangerouslySetInnerHTML={{ __html: t.svg }} />
            <a href={t.url} target="_blank" rel="noreferrer" className="block truncate text-xs text-sky-700 hover:underline">
              Open table page
            </a>
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={rotateTableToken}>
                <input type="hidden" name="tableId" value={t.id} />
                <ConfirmButton className="btn-secondary"
                  message={`Make a new QR for table ${t.label}? The printed one stops working.`}>
                  New QR code
                </ConfirmButton>
              </form>
              <form action={setTableActive}>
                <input type="hidden" name="tableId" value={t.id} />
                <input type="hidden" name="active" value={String(!t.is_active)} />
                <button className={t.is_active ? "btn-danger" : "btn-primary"}>
                  {t.is_active ? "Disable" : "Enable"}
                </button>
              </form>
            </div>
          </li>
        ))}
        {rows.length === 0 && <p className="text-stone-500">No tables yet — add one above.</p>}
      </ul>
    </div>
  );
}
