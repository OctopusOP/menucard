"use server";

import { db } from "@/lib/server/db";
import { ensureGuestRef } from "@/lib/server/guest";
import { placeOrderSchema } from "@/lib/validation";

// Public endpoint: anyone holding a table's QR link can call it.
// The DB function re-validates the table, items, availability and prices.
const MESSAGES = {
  NOT_ACCEPTING: "Sorry, we're not taking orders right now. Please ask a staff member.",
  INVALID_TABLE: "This table link is no longer valid. Please rescan the QR code.",
  ITEM_UNAVAILABLE: "Something in your order just went out of stock. Please review your order.",
  RATE_LIMITED: "You've placed several orders just now. Please wait a few minutes or ask a staff member.",
  INVALID_ITEMS: "Your order couldn't be read. Please try again.",
  INVALID_NOTE: "Your note is too long.",
};

export async function placeOrder(input) {
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) return { error: MESSAGES.INVALID_ITEMS };
  const { token, items, note } = parsed.data;

  const guestRef = await ensureGuestRef();
  const { data: orderId, error } = await db.rpc("place_order", {
    p_table_token: token,
    p_guest_ref: guestRef,
    p_items: items.map(({ id, qty }) => ({ id, qty })),
    p_note: note || null,
  });

  if (error) {
    const known = Object.keys(MESSAGES).find((code) => error.message?.includes(code));
    if (!known) console.error("place_order failed", error.code, error.message);
    return { error: known ? MESSAGES[known] : "Couldn't place your order. Please try again." };
  }
  return { orderId };
}
