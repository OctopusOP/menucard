"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLinks({ links }) {
  const pathname = usePathname();
  // Longest matching prefix wins, so /staff doesn't light up on /staff/menu.
  const active = links
    .filter((l) => pathname === l.href || pathname.startsWith(l.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label="Main" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 text-sm lg:mx-0 lg:px-0">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.href === active ? "page" : undefined}
          className={`whitespace-nowrap rounded-md px-3 py-1.5 ${
            l.href === active ? "bg-stone-900 text-white" : "text-stone-700 hover:bg-stone-100"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
