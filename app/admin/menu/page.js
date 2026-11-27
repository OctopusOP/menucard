import { requireAdmin } from "@/lib/server/auth";
import { getMenu, groupByType } from "@/lib/server/queries";
import { formatPrice } from "@/lib/format";
import { deleteMenuItem } from "../actions";
import MenuItemForm from "./MenuItemForm";
import ConfirmButton from "@/app/components/ConfirmButton";

export default async function AdminMenuPage() {
  await requireAdmin();
  const menu = await getMenu();
  const types = [...new Set(menu.map((i) => i.item_type))];

  return (
    <div className="max-w-4xl">
      <h1 className="mb-4 text-xl font-semibold">Menu</h1>

      <details className="card mb-6" open={menu.length === 0}>
        <summary className="cursor-pointer font-medium">Add an item</summary>
        <div className="mt-4">
          <MenuItemForm types={types} />
        </div>
      </details>

      {groupByType(menu).map((g) => (
        <section key={g.type} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{g.type}</h2>
          <ul className="space-y-2">
            {g.items.map((item) => (
              <li key={item.id} className="card">
                <details>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                    <span>
                      <span className="font-medium">{item.item_name}</span>
                      {!item.is_available && (
                        <span className="ml-2 rounded bg-stone-100 px-1.5 text-xs text-stone-500">sold out</span>
                      )}
                    </span>
                    <span className="text-sm text-stone-600">{formatPrice(item.item_price)} · Edit</span>
                  </summary>
                  <div className="mt-4 border-t border-stone-100 pt-4">
                    <MenuItemForm item={item} types={types} />
                    <form action={deleteMenuItem} className="mt-3">
                      <input type="hidden" name="itemId" value={item.id} />
                      <ConfirmButton
                        className="btn-danger"
                        message={`Delete “${item.item_name}”? Past orders keep their copy of it.`}
                      >
                        Delete item
                      </ConfirmButton>
                    </form>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
