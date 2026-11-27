"use client";
import { useActionState } from "react";
import { saveMenuItem } from "../actions";
import FormMessage from "@/app/components/FormMessage";

export default function MenuItemForm({ item, types }) {
  const [state, action, pending] = useActionState(saveMenuItem, null);
  const listId = `types-${item?.id ?? "new"}`;
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {item && <input type="hidden" name="id" value={item.id} />}
      <label className="block">
        <span className="text-sm text-stone-600">Name</span>
        <input name="item_name" required maxLength={120} defaultValue={item?.item_name} className="input mt-1" />
      </label>
      <label className="block">
        <span className="text-sm text-stone-600">Category</span>
        <input name="item_type" required maxLength={60} list={listId} defaultValue={item?.item_type}
          className="input mt-1" />
        <datalist id={listId}>{types.map((t) => <option key={t} value={t} />)}</datalist>
      </label>
      <label className="block">
        <span className="text-sm text-stone-600">Price (₹)</span>
        <input name="item_price" type="number" required min="0" max="100000" step="0.01"
          defaultValue={item?.item_price} className="input mt-1" />
      </label>
      <label className="block">
        <span className="text-sm text-stone-600">Sort order (lower shows first)</span>
        <input name="sort_order" type="number" min="-10000" max="10000" step="1"
          defaultValue={item?.sort_order ?? 0} className="input mt-1" />
      </label>
      <label className="block sm:col-span-2">
        <span className="text-sm text-stone-600">Description (optional)</span>
        <textarea name="description" maxLength={500} rows={2} defaultValue={item?.description ?? ""}
          className="input mt-1" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_available" defaultChecked={item?.is_available ?? true} />
        Available to order
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : item ? "Save changes" : "Add item"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
