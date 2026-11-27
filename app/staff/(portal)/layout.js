import { requireStaff } from "@/lib/server/auth";
import StaffShell from "@/app/components/StaffShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cafe staff", robots: { index: false, follow: false } };

// UX only — each page and server action re-checks access itself.
export default async function PortalLayout({ children }) {
  const staff = await requireStaff();
  return <StaffShell staff={staff}>{children}</StaffShell>;
}
