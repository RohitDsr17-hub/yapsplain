"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, TAB_BAR } from "@/lib/nav";
import { NAV_ICONS } from "./icons";

/** Phone and tablet navigation (under 1024 px): fixed to the bottom, clear of the home indicator. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-xl grid-cols-5 items-center">
        {TAB_BAR.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = NAV_ICONS[item.key];
          if (item.key === "create") {
            return (
              <li key={item.key} className="flex justify-center">
                <Link
                  href={item.href}
                  aria-label="Create a new video"
                  aria-current={active ? "page" : undefined}
                  className="flex size-13 items-center justify-center rounded-lg bg-primary text-on-primary transition-transform duration-[120ms] ease-premiere active:scale-95"
                >
                  <Icon size={28} weight="bold" />
                </Link>
              </li>
            );
          }
          return (
            <li key={item.key} className="flex justify-center">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 min-w-16 flex-col items-center justify-center gap-0.5 ${
                  active ? "text-ink" : "text-muted"
                }`}
              >
                <Icon size={24} weight={active ? "fill" : "regular"} className={active ? "text-primary" : ""} />
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em]">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
