import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "./password-core.mjs";

export const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const uuid = z.string().uuid();
export const tableToken = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/);

const text = (min, max) => z.string().trim().min(min).max(max);

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,32}$/, "3–32 characters: letters, numbers, . _ -");

export const password = z
  .string()
  .min(PASSWORD_MIN, `At least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `At most ${PASSWORD_MAX} characters`);

export const role = z.enum(["admin", "staff"]);

export const ORDER_STATUSES = ["pending", "accepted", "preparing", "ready", "served", "cancelled"];
export const orderStatus = z.enum(ORDER_STATUSES);

// Allowed status moves. Anything else is rejected server-side.
export const STATUS_FLOW = {
  pending: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served"],
  served: [],
  cancelled: [],
};

export const loginSchema = z.object({
  username,
  password: z.string().min(1).max(PASSWORD_MAX),
});

export const placeOrderSchema = z.object({
  token: tableToken,
  items: z
    .array(z.object({ id, qty: z.coerce.number().int().min(1).max(20) }))
    .min(1)
    .max(30),
  note: z.string().trim().max(300).optional().default(""),
});

export const menuItemSchema = z.object({
  id: id.optional(),
  item_name: text(1, 120),
  item_type: text(1, 60),
  item_price: z.coerce.number().min(0).max(100000).transform((v) => Math.round(v * 100) / 100),
  description: z.string().trim().max(500).optional().default(""),
  sort_order: z.coerce.number().int().min(-10000).max(10000).optional().default(0),
  is_available: z.boolean().default(true),
});

export const tableSchema = z.object({ label: text(1, 40) });

export const createStaffSchema = z.object({
  username,
  display_name: text(1, 60),
  role,
  password,
});

export const settingsSchema = z.object({
  cafe_name: text(1, 80),
  accepting_orders: z.boolean(),
});

export const changePasswordSchema = z
  .object({ current: z.string().min(1).max(PASSWORD_MAX), next: password, confirm: z.string() })
  .refine((v) => v.next === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

export function firstError(result) {
  return result.error?.issues?.[0]?.message ?? "Invalid input";
}
