"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/format";
import { placeOrder } from "./actions";

export default function TableMenu({ token, groups, accepting }) {
  const router = useRouter();
  const storageKey = `cart:${token}`;
  const [cart, setCart] = useState({}); // { [itemId]: qty }
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("All");
  const [message, setMessage] = useState(null);
  const [reviewing, setReviewing] = useState(false);
  const [pending, startTransition] = useTransition();

  const items = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  // Restore the cart for this table, dropping anything no longer on the menu.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
      const clean = Object.fromEntries(
        Object.entries(saved).filter(([id, q]) => byId.has(Number(id)) && q > 0 && q <= 20)
      );
      setCart(clean);
    } catch {}
  }, [storageKey, byId]);

  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(cart));
  }, [cart, storageKey]);

  const change = (id, delta) =>
    setCart((c) => {
      const qty = Math.min(20, Math.max(0, (c[id] || 0) + delta));
      const next = { ...c };
      if (qty === 0) delete next[id];
      else next[id] = qty;
      return next;
    });

  const lines = Object.entries(cart)
    .map(([id, qty]) => ({ item: byId.get(Number(id)), qty }))
    .filter((l) => l.item);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((s, l) => s + Number(l.item.item_price) * l.qty, 0);

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      const res = await placeOrder({
        token,
        items: lines.map((l) => ({ id: l.item.id, qty: l.qty })),
        note,
      });
      if (res?.error) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setCart({});
      setNote("");
      setReviewing(false);
      setMessage({ type: "ok", text: `Order #${res.orderId} sent! We'll bring it to your table.` });
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  const categories = ["All", ...groups.map((g) => g.type)];
  const visible = category === "All" ? groups : groups.filter((g) => g.type === category);

  return (
    <>
      {message && (
        <p
          role={message.type === "error" ? "alert" : "status"}
          className={`mx-4 mt-4 rounded-lg p-3 text-sm ring-1 ${
            message.type === "error"
              ? "bg-red-50 text-red-800 ring-red-200"
              : "bg-emerald-50 text-emerald-800 ring-emerald-200"
          }`}
        >
          {message.text}
        </p>
      )}

      <nav className="no-scrollbar sticky top-[61px] z-10 flex gap-2 overflow-x-auto bg-stone-50/95 px-4 py-3 backdrop-blur" aria-label="Categories">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            aria-pressed={c === category}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm ${
              c === category ? "bg-stone-900 text-white" : "bg-white ring-1 ring-stone-300"
            }`}
          >
            {c}
          </button>
        ))}
      </nav>

      {groups.length === 0 && <p className="px-4 text-stone-500">The menu is empty right now.</p>}

      {visible.map((g) => (
        <section key={g.type} className="px-4 pb-2">
          <h2 className="mb-2 mt-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{g.type}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {g.items.map((item) => {
              const qty = cart[item.id] || 0;
              return (
                <li key={item.id} className="card flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{item.item_name}</p>
                    {item.description && <p className="text-sm text-stone-500">{item.description}</p>}
                    <p className="mt-0.5 text-sm text-stone-700">{formatPrice(item.item_price)}</p>
                  </div>
                  {accepting &&
                    (qty === 0 ? (
                      <button onClick={() => change(item.id, 1)} className="btn-primary px-4">
                        Add
                      </button>
                    ) : (
                      <Stepper qty={qty} name={item.item_name} onChange={(d) => change(item.id, d)} />
                    ))}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {accepting && count > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white px-4 pt-4 shadow-lg">
          <div className="mx-auto max-w-4xl">
            {reviewing && (
              <div className="mb-3 max-h-[45dvh] space-y-2 overflow-y-auto">
                {lines.map(({ item, qty }) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-sm sm:gap-3">
                    <span className="min-w-0 truncate">{item.item_name}</span>
                    <div className="flex items-center gap-3">
                      <Stepper qty={qty} name={item.item_name} onChange={(d) => change(item.id, d)} />
                      <span className="w-16 text-right tabular-nums sm:w-20">{formatPrice(Number(item.item_price) * qty)}</span>
                    </div>
                  </div>
                ))}
                <label className="block pt-2">
                  <span className="text-sm text-stone-600">Note for the kitchen (optional)</span>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 300))}
                    maxLength={300}
                    rows={2}
                    className="input mt-1 text-sm"
                    placeholder="e.g. less spicy, no ice"
                  />
                </label>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <button onClick={() => setReviewing((r) => !r)} className="text-left">
                <span className="block text-sm text-stone-500">
                  {count} item{count > 1 ? "s" : ""} · {reviewing ? "hide" : "review"}
                </span>
                <span className="text-lg font-semibold">{formatPrice(total)}</span>
              </button>
              {reviewing ? (
                <button onClick={submit} disabled={pending} className="btn-primary shrink-0 px-5 py-3 text-base sm:px-6">
                  {pending ? "Sending…" : "Place order"}
                </button>
              ) : (
                <button onClick={() => setReviewing(true)} className="btn-primary shrink-0 px-5 py-3 text-base sm:px-6">
                  Review order
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Stepper({ qty, name, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => onChange(-1)} aria-label={`Remove one ${name}`}
        className="h-8 w-8 rounded-lg bg-stone-100 text-lg">−</button>
      <span className="w-6 text-center tabular-nums" aria-live="polite">{qty}</span>
      <button onClick={() => onChange(1)} disabled={qty >= 20} aria-label={`Add one ${name}`}
        className="h-8 w-8 rounded-lg bg-stone-900 text-lg text-white disabled:opacity-40">+</button>
    </div>
  );
}
