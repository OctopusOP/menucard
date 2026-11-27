import Link from "next/link";
import { logout } from "@/app/staff/login/actions";
import NavLinks from "./NavLinks";

const STAFF_LINKS = [
  { href: "/staff", label: "Orders" },
  { href: "/staff/menu", label: "Availability" },
];
const ADMIN_LINKS = [
  { href: "/admin/menu", label: "Menu" },
  { href: "/admin/tables", label: "Tables & QR" },
  { href: "/admin/staff", label: "Staff" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit", label: "Audit log" },
];

export default function StaffShell({ staff, children }) {
  const links = staff.role === "admin" ? [...STAFF_LINKS, ...ADMIN_LINKS] : STAFF_LINKS;
  return (
    <div className="min-h-dvh bg-stone-100">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2 lg:flex-row lg:items-center lg:gap-6 lg:py-3">
          <div className="flex items-center justify-between gap-3 lg:contents">
            <span className="whitespace-nowrap font-semibold lg:order-first">Cafe staff</span>
            <div className="flex items-center gap-2 text-sm lg:order-last lg:ml-auto">
              <Link href="/staff/account" className="max-w-[10rem] truncate text-stone-600 hover:underline" title="Your account">
                {staff.displayName}
                <span className="hidden text-stone-400 sm:inline"> ({staff.role})</span>
              </Link>
              <form action={logout}>
                <button className="btn-secondary whitespace-nowrap py-1">Sign out</button>
              </form>
            </div>
          </div>
          <NavLinks links={links} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 md:p-6">{children}</main>
    </div>
  );
}
