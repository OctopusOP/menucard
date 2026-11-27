import "server-only";
import { db } from "./db";
import { tableToken } from "../validation";

const MENU_COLUMNS = "id, item_name, item_price, item_type, description, is_available, sort_order";

export async function getSettings() {
  const { data, error } = await db
    .from("cafe_settings")
    .select("cafe_name, accepting_orders")
    .eq("id", 1)
    .single();
  if (error) throw new Error("Could not load settings");
  return data;
}

export async function getMenu({ availableOnly = false } = {}) {
  let q = db.from("menu_items").select(MENU_COLUMNS);
  if (availableOnly) q = q.eq("is_available", true);
  const { data, error } = await q
    .order("item_type")
    .order("sort_order")
    .order("item_name");
  if (error) throw new Error("Could not load menu");
  return data;
}

export async function getActiveTableByToken(token) {
  if (!tableToken.safeParse(token).success) return null;
  const { data } = await db
    .from("cafe_tables")
    .select("id, label")
    .eq("token", token)
    .eq("is_active", true)
    .maybeSingle();
  return data;
}

export function groupByType(items) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.item_type)) groups.set(item.item_type, []);
    groups.get(item.item_type).push(item);
  }
  return [...groups].map(([type, items]) => ({ type, items }));
}
