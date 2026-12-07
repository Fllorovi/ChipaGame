"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Управление игрой" },
  { href: "/admin/teams", label: "Управление командами" },
  { href: "/admin/stages", label: "Настройка туров" },
  { href: "/admin/devtools", label: "DevTools" },
];

export default function AdminNavigation() {
  const pathname = usePathname();

  return (
    <nav className="mb-7 flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
      {items.map((item) => {
        const isActive = pathname === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={
              isActive
                ? "rounded-lg bg-[#234C70] px-4 py-2 text-sm font-bold text-white shadow-md"
                : "rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/60 transition-colors hover:border-[#55A4FE]/30 hover:bg-[#55A4FE]/10 hover:text-white"
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}