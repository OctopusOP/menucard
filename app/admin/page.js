import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/auth";

export default async function AdminHome() {
  await requireAdmin();
  redirect("/admin/menu");
}
