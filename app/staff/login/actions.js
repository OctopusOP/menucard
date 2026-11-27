"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/server/db";
import { createSession, destroyCurrentSession, getCurrentStaff } from "@/lib/server/auth";
import { verifyPassword, hashPassword } from "@/lib/server/password";
import { requestMeta } from "@/lib/server/request";
import { audit } from "@/lib/server/audit";
import { loginSchema } from "@/lib/validation";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_USER = 5;
const MAX_FAILS_PER_IP = 20;
const GENERIC = "Wrong username or password.";

// Hash compared against when the username doesn't exist, so response time
// doesn't reveal which usernames are real.
let dummyHash;
const getDummyHash = async () => (dummyHash ??= await hashPassword("not-a-real-password"));

async function recentFailures(column, value) {
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const { count } = await db
    .from("login_attempts")
    .select("id", { count: "exact", head: true })
    .eq(column, value)
    .eq("success", false)
    .gte("attempted_at", since);
  return count ?? 0;
}

export async function login(_prev, formData) {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: GENERIC };
  const { username, password } = parsed.data;
  const meta = await requestMeta();

  const [userFails, ipFails] = await Promise.all([
    recentFailures("username", username),
    recentFailures("ip", meta.ip),
  ]);
  if (userFails >= MAX_FAILS_PER_USER || ipFails >= MAX_FAILS_PER_IP) {
    return { error: "Too many failed attempts. Try again in 15 minutes." };
  }

  const { data: staff } = await db
    .from("staff")
    .select("id, password_hash, is_active")
    .eq("username", username)
    .maybeSingle();

  const ok = await verifyPassword(password, staff?.password_hash ?? (await getDummyHash()));
  const success = Boolean(staff && staff.is_active && ok);

  await db.from("login_attempts").insert({ username, ip: meta.ip, success });
  if (!success) return { error: GENERIC };

  // Fresh token on every login (prevents session fixation).
  await destroyCurrentSession();
  await createSession(staff.id, meta);
  await audit({ id: staff.id }, "auth.login", {});
  redirect("/staff");
}

export async function logout() {
  const staff = await getCurrentStaff();
  await destroyCurrentSession();
  if (staff) await audit(staff, "auth.logout", {});
  redirect("/staff/login");
}
