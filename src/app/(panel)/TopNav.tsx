"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  // the editor lives under /presentaciones but belongs to a client
  { href: "/clientes", label: "Clients", match: ["/clientes", "/presentaciones"] },
  { href: "/calculadora", label: "Calculator", match: ["/calculadora"] },
  { href: "/presentar/demo", label: "Base presentation", match: ["/presentar/demo"] },
  { href: "/presentar/onboarding", label: "Onboarding", match: ["/presentar/onboarding"] },
  // the changes waiting for Alex's review; goes away once the draft is approved
  { href: "/presentar/borrador", label: "Draft presentation", match: ["/presentar/borrador"] },
];

/** The places this version has. Highlights the current one. */
export function TopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto">
      {ITEMS.map((item) => {
        const active = item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-lg px-2 py-1.5 text-sm sm:px-3 focus-visible:outline-2 focus-visible:outline-purple ${
              active ? "bg-purple-t1/50 font-bold text-purple" : "font-medium text-ink/75 hover:bg-mist hover:text-purple"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
