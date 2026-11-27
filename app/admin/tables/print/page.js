import QRCode from "qrcode";
import { requireAdmin } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { appUrl } from "@/lib/server/env";
import { getSettings } from "@/lib/server/queries";
import PrintButton from "./PrintButton";

export default async function PrintQrPage() {
  await requireAdmin();
  const [{ data: tables }, settings] = await Promise.all([
    db.from("cafe_tables").select("id, label, token").eq("is_active", true).order("label"),
    getSettings(),
  ]);
  const base = appUrl();
  const cards = await Promise.all(
    (tables ?? []).map(async (t) => ({
      ...t,
      svg: await QRCode.toString(`${base}/t/${t.token}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" }),
    }))
  );

  return (
    <div>
      <div className="mb-4 flex items-center justify-between print:hidden">
        <h1 className="text-xl font-semibold">Print QR codes</h1>
        <PrintButton />
      </div>
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 print:grid-cols-2">
        {cards.map((t) => (
          <div key={t.id} className="break-inside-avoid rounded-xl border-2 border-stone-900 bg-white p-6 text-center">
            <p className="text-sm font-medium">{settings.cafe_name}</p>
            <p className="text-2xl font-bold">Table {t.label}</p>
            <div className="mx-auto my-4 w-48" dangerouslySetInnerHTML={{ __html: t.svg }} />
            <p className="text-sm">Scan to see the menu and order</p>
          </div>
        ))}
      </div>
    </div>
  );
}
