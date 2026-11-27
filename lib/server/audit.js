import "server-only";
import { db } from "./db";
import { requestMeta } from "./request";

export async function audit(staff, action, details = {}) {
  const { ip } = await requestMeta();
  const { error } = await db.from("audit_log").insert({
    staff_id: staff?.id ?? null,
    action,
    details,
    ip,
  });
  if (error) console.error("audit log write failed", action, error.message);
}
