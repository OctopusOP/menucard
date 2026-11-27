import { requireStaff } from "@/lib/server/auth";
import { getMenu, groupByType } from "@/lib/server/queries";
import { formatPrice } from "@/lib/format";
import { setItemAvailability } from "../../actions";

export default async function AvailabilityPage() {
  await requireStaff();
  const groups = groupByType(await getMenu());
  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold">Availability</h1>
      <p className="mb-4 text-sm text-stone-500">
        Mark items sold out so guests can&apos;t order them. Admins edit the menu itself under Menu.
      </p>
      {groups.map((g) => (
        <section key={g.type} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{g.type}</h2>
          <ul className="card divide-y divide-stone-100 p-0">
            {g.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className={item.is_available ? "font-medium" : "font-medium text-stone-400 line-through"}>
                    {item.item_name}
                  </p>
                  <p className="text-sm text-stone-500">{formatPrice(item.item_price)}</p>
                </div>
                <form action={setItemAvailability}>
                  <input type="hidden" name="itemId" value={item.id} />
                  <input type="hidden" name="available" value={String(!item.is_available)} />
                  <button className={item.is_available ? "btn-secondary" : "btn-primary"}>
                    {item.is_available ? "Mark sold out" : "Mark available"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
