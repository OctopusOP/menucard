import { requireAdmin } from "@/lib/server/auth";
import StaffShell from "@/app/components/StaffShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cafe admin", robots: { index: false, follow: false } };

// UX only — each page and server action re-checks access itself.
export default async function AdminLayout({ children }) {
  const staff = await requireAdmin();
  return <StaffShell staff={staff}>{children}</StaffShell>;
}
