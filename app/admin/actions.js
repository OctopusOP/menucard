"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { requireAdmin, revokeAllSessions } from "@/lib/server/auth";
import { generatePassword, hashPassword } from "@/lib/server/password";
import { audit } from "@/lib/server/audit";
import {
  createStaffSchema,
  firstError,
  id,
  menuItemSchema,
  role,
  settingsSchema,
  tableSchema,
  uuid,
} from "@/lib/validation";

// Every export here is a public POST endpoint. Each one starts with
// requireAdmin() and validates its own input — the admin UI is not a boundary.

const now = () => new Date().toISOString();
const bool = (v) => v === "on" || v === "true";

// ---------------------------------------------------------------- menu
export async function saveMenuItem(_prev, formData) {
  const admin = await requireAdmin();
  const parsed = menuItemSchema.safeParse({
    id: formData.get("id") || undefined,
    item_name: formData.get("item_name"),
    item_type: formData.get("item_type"),
    item_price: formData.get("item_price"),
    description: formData.get("description") ?? "",
    sort_order: formData.get("sort_order") || 0,
    is_available: bool(formData.get("is_available")),
  });
  if (!parsed.success) return { error: firstError(parsed) };
  const { id: itemId, ...fields } = parsed.data;
  const row = { ...fields, description: fields.description || null, updated_at: now() };

  const { data, error } = itemId
    ? await db.from("menu_items").update(row).eq("id", itemId).select("id")
    : await db.from("menu_items").insert(row).select("id");
  if (error || !data?.length) return { error: "Couldn't save the item." };

  await audit(admin, itemId ? "menu.update" : "menu.create", { itemId: data[0].id, ...fields });
  revalidatePath("/admin/menu");
  return { ok: itemId ? "Saved." : `Added “${fields.item_name}”.` };
}

export async function deleteMenuItem(formData) {
  const admin = await requireAdmin();
  const parsed = id.safeParse(formData.get("itemId"));
  if (!parsed.success) return;
  const { data } = await db.from("menu_items").delete().eq("id", parsed.data).select("id, item_name");
  if (data?.length) await audit(admin, "menu.delete", { itemId: data[0].id, name: data[0].item_name });
  revalidatePath("/admin/menu");
}

// -------------------------------------------------------------- tables
const newTableToken = () => randomBytes(24).toString("base64url"); // 32 chars, 192 bits

export async function createTable(_prev, formData) {
  const admin = await requireAdmin();
  const parsed = tableSchema.safeParse({ label: formData.get("label") });
  if (!parsed.success) return { error: firstError(parsed) };
  const { data, error } = await db
    .from("cafe_tables")
    .insert({ label: parsed.data.label, token: newTableToken() })
    .select("id");
  if (error) return { error: error.code === "23505" ? "A table with that name exists." : "Couldn't add table." };
  await audit(admin, "table.create", { tableId: data[0].id, label: parsed.data.label });
  revalidatePath("/admin/tables");
  return { ok: `Added table ${parsed.data.label}.` };
}

export async function rotateTableToken(formData) {
  const admin = await requireAdmin();
  const parsed = id.safeParse(formData.get("tableId"));
  if (!parsed.success) return;
  const { data } = await db
    .from("cafe_tables")
    .update({ token: newTableToken(), updated_at: now() })
    .eq("id", parsed.data)
    .select("id, label");
  if (data?.length) await audit(admin, "table.rotate_qr", { tableId: data[0].id, label: data[0].label });
  revalidatePath("/admin/tables");
}

export async function setTableActive(formData) {
  const admin = await requireAdmin();
  const parsed = z
    .object({ tableId: id, active: z.enum(["true", "false"]) })
    .safeParse({ tableId: formData.get("tableId"), active: formData.get("active") });
  if (!parsed.success) return;
  const is_active = parsed.data.active === "true";
  const { data } = await db
    .from("cafe_tables")
    .update({ is_active, updated_at: now() })
    .eq("id", parsed.data.tableId)
    .select("id, label");
  if (data?.length) await audit(admin, "table.active", { tableId: data[0].id, label: data[0].label, is_active });
  revalidatePath("/admin/tables");
}

// --------------------------------------------------------------- staff
async function otherActiveAdmins(exceptId) {
  const { count } = await db
    .from("staff")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin")
    .eq("is_active", true)
    .neq("id", exceptId);
  return count ?? 0;
}

export async function createStaff(_prev, formData) {
  const admin = await requireAdmin();
  const parsed = createStaffSchema.safeParse({
    username: formData.get("username"),
    display_name: formData.get("display_name"),
    role: formData.get("role"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstError(parsed) };
  const { password, ...fields } = parsed.data;
  const { data, error } = await db
    .from("staff")
    .insert({ ...fields, password_hash: await hashPassword(password) })
    .select("id");
  if (error) return { error: error.code === "23505" ? "That username is taken." : "Couldn't create account." };
  await audit(admin, "staff.create", { staffId: data[0].id, username: fields.username, role: fields.role });
  revalidatePath("/admin/staff");
  return { ok: `Created ${fields.username}. Give them their password in person.` };
}

export async function setStaffRole(formData) {
  const admin = await requireAdmin();
  const parsed = z
    .object({ staffId: uuid, role })
    .safeParse({ staffId: formData.get("staffId"), role: formData.get("role") });
  if (!parsed.success) return;
  const { staffId, role: newRole } = parsed.data;
  // Never leave the cafe without an admin, and don't let admins demote themselves by accident.
  if (staffId === admin.id) return;
  if (newRole !== "admin" && (await otherActiveAdmins(staffId)) === 0) return;

  const { data } = await db
    .from("staff")
    .update({ role: newRole, updated_at: now() })
    .eq("id", staffId)
    .select("id, username");
  if (data?.length) {
    await revokeAllSessions(staffId); // re-login picks up the new role
    await audit(admin, "staff.role", { staffId, username: data[0].username, role: newRole });
  }
  revalidatePath("/admin/staff");
}

export async function setStaffActive(formData) {
  const admin = await requireAdmin();
  const parsed = z
    .object({ staffId: uuid, active: z.enum(["true", "false"]) })
    .safeParse({ staffId: formData.get("staffId"), active: formData.get("active") });
  if (!parsed.success) return;
  const { staffId } = parsed.data;
  const is_active = parsed.data.active === "true";
  if (staffId === admin.id) return;
  if (!is_active && (await otherActiveAdmins(staffId)) === 0) return;

  const { data } = await db
    .from("staff")
    .update({ is_active, updated_at: now() })
    .eq("id", staffId)
    .select("id, username");
  if (data?.length) {
    if (!is_active) await revokeAllSessions(staffId); // kicks them out immediately
    await audit(admin, "staff.active", { staffId, username: data[0].username, is_active });
  }
  revalidatePath("/admin/staff");
}

export async function resetStaffPassword(_prev, formData) {
  const admin = await requireAdmin();
  const parsed = uuid.safeParse(formData.get("staffId"));
  if (!parsed.success) return { error: "Invalid account." };
  if (parsed.data === admin.id) return { error: "Change your own password under your account." };

  const temp = generatePassword();
  const { data } = await db
    .from("staff")
    .update({ password_hash: await hashPassword(temp), updated_at: now() })
    .eq("id", parsed.data)
    .select("id, username");
  if (!data?.length) return { error: "Account not found." };
  await revokeAllSessions(parsed.data);
  await audit(admin, "staff.password_reset", { staffId: parsed.data, username: data[0].username });
  // Shown once to the admin; never stored or logged in plain text.
  return { ok: `New password for ${data[0].username}: ${temp}` };
}

// ------------------------------------------------------------ settings
export async function saveSettings(_prev, formData) {
  const admin = await requireAdmin();
  const parsed = settingsSchema.safeParse({
    cafe_name: formData.get("cafe_name"),
    accepting_orders: bool(formData.get("accepting_orders")),
  });
  if (!parsed.success) return { error: firstError(parsed) };
  const { error } = await db
    .from("cafe_settings")
    .update({ ...parsed.data, updated_at: now() })
    .eq("id", 1);
  if (error) return { error: "Couldn't save settings." };
  await audit(admin, "settings.update", parsed.data);
  revalidatePath("/admin/settings");
  return { ok: "Settings saved." };
}
