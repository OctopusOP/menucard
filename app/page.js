import Link from "next/link";
import { getMenu, getSettings, groupByType } from "@/lib/server/queries";
import { formatPrice } from "@/lib/format";

// Read the menu from Supabase on every request, not once at build time.
export const dynamic = "force-dynamic";

// Public, read-only menu. Ordering is only possible from a table QR link.
export default async function Home() {
  const [settings, menu] = await Promise.all([getSettings(), getMenu({ availableOnly: true })]);
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      <header className="py-8 text-center">
        <h1 className="text-3xl font-semibold">{settings.cafe_name}</h1>
        <p className="mt-2 text-stone-600">To order, scan the QR code on your table.</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-2">
      {groupByType(menu).map((g) => (
        <section key={g.type}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{g.type}</h2>
          <ul className="card divide-y divide-stone-100 p-0">
            {g.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{item.item_name}</p>
                  {item.description && <p className="text-sm text-stone-500">{item.description}</p>}
                </div>
                <p className="whitespace-nowrap text-stone-700">{formatPrice(item.item_price)}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
      </div>
      <footer className="mt-10 text-center text-xs text-stone-400">
        <Link href="/staff/login" className="hover:underline">Staff sign in</Link>
      </footer>
    </main>
  );
}
