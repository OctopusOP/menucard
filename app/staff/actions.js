"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { requireStaff, revokeAllSessions } from "@/lib/server/auth";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import { audit } from "@/lib/server/audit";
import { changePasswordSchema, firstError, id, orderStatus, STATUS_FLOW } from "@/lib/validation";

// Every export here is a public POST endpoint. Each one authenticates,
// authorizes and validates on its own — never rely on the UI hiding a button.

const statusInput = z.object({ orderId: id, from: orderStatus, to: orderStatus });

export async function updateOrderStatus(formData) {
  const staff = await requireStaff();
  const parsed = statusInput.safeParse({
    orderId: formData.get("orderId"),
    from: formData.get("from"),
    to: formData.get("to"),
  });
  if (!parsed.success) return;
  const { orderId, from, to } = parsed.data;
  if (!STATUS_FLOW[from].includes(to)) return;

  // Compare-and-set on the current status: two staff clicking at once can't
  // skip steps or resurrect a cancelled order.
  const { data } = await db
    .from("orders")
    .update({ status: to, updated_at: new Date().toISOString(), updated_by: staff.id })
    .eq("id", orderId)
    .eq("status", from)
    .select("id");

  if (data?.length) await audit(staff, "order.status", { orderId, from, to });
  revalidatePath("/staff");
}

const availabilityInput = z.object({ itemId: id, available: z.enum(["true", "false"]) });

export async function setItemAvailability(formData) {
  const staff = await requireStaff();
  const parsed = availabilityInput.safeParse({
    itemId: formData.get("itemId"),
    available: formData.get("available"),
  });
  if (!parsed.success) return;
  const is_available = parsed.data.available === "true";
  const { data } = await db
    .from("menu_items")
    .update({ is_available, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.itemId)
    .select("id, item_name");
  if (data?.length) {
    await audit(staff, "menu.availability", { itemId: data[0].id, name: data[0].item_name, is_available });
  }
  revalidatePath("/staff/menu");
}

export async function changeOwnPassword(_prev, formData) {
  const staff = await requireStaff();
  const parsed = changePasswordSchema.safeParse({
    current: formData.get("current"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: firstError(parsed) };

  const { data: row } = await db.from("staff").select("password_hash").eq("id", staff.id).single();
  if (!row || !(await verifyPassword(parsed.data.current, row.password_hash))) {
    return { error: "Current password is wrong." };
  }

  await db
    .from("staff")
    .update({ password_hash: await hashPassword(parsed.data.next), updated_at: new Date().toISOString() })
    .eq("id", staff.id);
  // Sign out every other device that had this account open.
  await revokeAllSessions(staff.id, { exceptSessionId: staff.sessionId });
  await audit(staff, "auth.password_changed", {});
  return { ok: "Password changed. Other devices were signed out." };
}
