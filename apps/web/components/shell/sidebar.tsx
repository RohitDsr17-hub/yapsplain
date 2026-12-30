"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, SIDEBAR } from "@/lib/nav";
import { NAV_ICONS } from "./icons";
import { Logo } from "./logo";

/** Laptop and desktop navigation (1024 px and up). Team shows for admins only. */
export function Sidebar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = SIDEBAR.filter((i) => i.key !== "team" || isAdmin);
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-ground px-4 py-5 lg:flex">
      <Logo className="px-3" />
      <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = NAV_ICONS[item.key];
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-[15px] font-semibold transition-colors duration-[120ms] ease-premiere ${
                active ? "bg-raised text-ink" : "text-muted hover:bg-surface hover:text-ink"
              }`}
            >
              <Icon size={22} weight={active ? "fill" : "regular"} className={active ? "text-primary" : ""} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <p className="mt-auto px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">V1 · Building</p>
    </aside>
  );
}
