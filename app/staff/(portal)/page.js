import { requireStaff } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { getSettings } from "@/lib/server/queries";
import { formatPrice, formatTime, STATUS_LABEL } from "@/lib/format";
import { STATUS_FLOW } from "@/lib/validation";
import AutoRefresh from "@/app/components/AutoRefresh";
import { updateOrderStatus } from "../actions";

const ACTIVE = ["pending", "accepted", "preparing", "ready"];
const NEXT_LABEL = { accepted: "Accept", preparing: "Start preparing", ready: "Mark ready", served: "Mark served" };
const COLUMN = { pending: "New", accepted: "Accepted", preparing: "Preparing", ready: "Ready to serve" };

export default async function OrdersBoard() {
  await requireStaff();
  const since = new Date(Date.now() - 3 * 3600 * 1000).toISOString();

  const [settings, active, recent] = await Promise.all([
    getSettings(),
    db
      .from("orders")
      .select("id, status, note, total, created_at, table:table_id (label), order_items (id, item_name, qty)")
      .in("status", ACTIVE)
      .order("created_at", { ascending: true })
      .limit(200),
    db
      .from("orders")
      .select("id, status, total, created_at, updated_at, table:table_id (label)")
      .in("status", ["served", "cancelled"])
      .gte("updated_at", since)
      .order("updated_at", { ascending: false })
      .limit(30),
  ]);

  const orders = active.data ?? [];
  return (
    <div>
      <AutoRefresh seconds={5} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Orders</h1>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            settings.accepting_orders ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
          }`}
        >
          {settings.accepting_orders ? "Taking table orders" : "Table ordering paused"}
        </span>
        <span className="text-xs text-stone-500">Updates every 5 seconds</span>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ACTIVE.map((status) => {
          const list = orders.filter((o) => o.status === status);
          return (
            <section key={status}>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">
                {COLUMN[status]} <span className="text-stone-400">({list.length})</span>
              </h2>
              <div className="space-y-3">
                {list.map((o) => (
                  <OrderCard key={o.id} order={o} />
                ))}
                {list.length === 0 && <p className="text-sm text-stone-400">None</p>}
              </div>
            </section>
          );
        })}
      </div>

      <h2 className="mb-2 mt-8 text-sm font-semibold text-stone-600">Finished in the last 3 hours</h2>
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[480px] text-sm">
          <tbody>
            {(recent.data ?? []).map((o) => (
              <tr key={o.id} className="border-b border-stone-100 last:border-0">
                <td className="px-4 py-2">#{o.id}</td>
                <td className="px-4 py-2">Table {o.table?.label}</td>
                <td className="px-4 py-2">{STATUS_LABEL[o.status]}</td>
                <td className="px-4 py-2">{formatTime(o.updated_at)}</td>
                <td className="px-4 py-2 text-right">{formatPrice(o.total)}</td>
              </tr>
            ))}
            {!recent.data?.length && (
              <tr>
                <td className="px-4 py-3 text-stone-400">Nothing yet</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OrderCard({ order }) {
  const next = STATUS_FLOW[order.status];
  return (
    <article className="card">
      <div className="flex items-baseline justify-between">
        <p className="text-lg font-semibold">Table {order.table?.label}</p>
        <p className="text-xs text-stone-500">
          #{order.id} · {formatTime(order.created_at)}
        </p>
      </div>
      <ul className="mt-2 space-y-0.5 text-sm">
        {order.order_items.map((i) => (
          <li key={i.id}>
            <span className="font-medium tabular-nums">{i.qty}×</span> {i.item_name}
          </li>
        ))}
      </ul>
      {order.note && (
        <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-sm text-amber-900">Note: {order.note}</p>
      )}
      <p className="mt-2 text-sm text-stone-600">{formatPrice(order.total)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {next.map((to) => (
          <form key={to} action={updateOrderStatus}>
            <input type="hidden" name="orderId" value={order.id} />
            <input type="hidden" name="from" value={order.status} />
            <input type="hidden" name="to" value={to} />
            <button className={to === "cancelled" ? "btn-danger" : "btn-primary"}>
              {to === "cancelled" ? "Cancel" : NEXT_LABEL[to]}
            </button>
          </form>
        ))}
      </div>
    </article>
  );
}
