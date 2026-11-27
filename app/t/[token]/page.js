import { notFound } from "next/navigation";
import { db } from "@/lib/server/db";
import { readGuestRef } from "@/lib/server/guest";
import { getActiveTableByToken, getMenu, getSettings, groupByType } from "@/lib/server/queries";
import { formatPrice, formatTime, STATUS_LABEL } from "@/lib/format";
import AutoRefresh from "@/app/components/AutoRefresh";
import TableMenu from "./TableMenu";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function TablePage({ params }) {
  const { token } = await params;
  const table = await getActiveTableByToken(token);
  if (!table) notFound();

  const [settings, menu, guestRef] = await Promise.all([
    getSettings(),
    getMenu({ availableOnly: true }),
    readGuestRef(),
  ]);

  let orders = [];
  if (guestRef) {
    const since = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
    const { data } = await db
      .from("orders")
      .select("id, status, total, created_at, order_items (item_name, qty)")
      .eq("table_id", table.id)
      .eq("guest_ref", guestRef)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(10);
    orders = data ?? [];
  }
  const hasOpenOrder = orders.some((o) => !["served", "cancelled"].includes(o.status));

  return (
    <main className="mx-auto max-w-4xl pb-48">
      {hasOpenOrder && <AutoRefresh seconds={10} />}
      <header className="sticky top-0 z-20 h-[61px] border-b border-stone-200 bg-white/95 px-4 py-2.5 backdrop-blur">
        <h1 className="truncate text-lg font-semibold leading-tight">{settings.cafe_name}</h1>
        <p className="text-sm text-stone-500">Table {table.label}</p>
      </header>

      {orders.length > 0 && (
        <section className="px-4 pt-4" aria-label="Your orders">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Your orders</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {orders.map((o) => (
              <li key={o.id} className="card flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    Order #{o.id} · {formatTime(o.created_at)}
                  </p>
                  <p className="truncate text-sm text-stone-500">
                    {o.order_items.map((i) => `${i.qty}× ${i.item_name}`).join(", ")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <StatusPill status={o.status} />
                  <p className="mt-1 text-sm text-stone-600">{formatPrice(o.total)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!settings.accepting_orders && (
        <p className="mx-4 mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">
          We&apos;re not taking orders from the table right now. Please ask a staff member.
        </p>
      )}

      <TableMenu
        token={token}
        groups={groupByType(menu)}
        accepting={settings.accepting_orders}
      />
    </main>
  );
}

const PILL = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-sky-100 text-sky-800",
  preparing: "bg-indigo-100 text-indigo-800",
  ready: "bg-emerald-100 text-emerald-800",
  served: "bg-stone-100 text-stone-600",
  cancelled: "bg-red-100 text-red-700",
};

function StatusPill({ status }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${PILL[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
