"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "⬡" },
  { href: "/risks", label: "Risks", icon: "⚠" },
  { href: "/people", label: "People", icon: "◎" },
  { href: "/decisions", label: "Decisions", icon: "⌘" },
  { href: "/analytics", label: "Analytics", icon: "◱" },
];

export function Sidebar() {
  const path = usePathname();

  return (
    <aside className="w-14 flex flex-col items-center py-4 bg-[var(--surface)] border-r border-[var(--border)] gap-1">
      <div className="mb-6">
        <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center text-white text-sm font-bold">
          S
        </div>
      </div>

      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={clsx(
            "w-10 h-10 flex items-center justify-center rounded-lg text-lg transition-all",
            path === item.href
              ? "bg-brand-600/20 text-brand-600 dark:text-brand-400"
              : "text-[var(--text-subtle)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
          )}
          title={item.label}
        >
          {item.icon}
        </Link>
      ))}
    </aside>
  );
}
