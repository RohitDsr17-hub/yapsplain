"use client";

import Link from "next/link";
import { Bell, MagnifyingGlass, Plus, UserCircle } from "@phosphor-icons/react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "./logo";

const iconButton =
  "inline-flex size-11 items-center justify-center rounded-md text-muted transition-colors duration-[120ms] ease-premiere hover:bg-raised hover:text-ink";

/** Phone: logo, bell, avatar. Laptop: search, New video, theme, bell, avatar. */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ground/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-5 sm:px-8 lg:px-10">
        <Logo className="lg:hidden" />

        <label className="relative hidden w-full max-w-sm lg:block">
          <span className="sr-only">Search explainers</span>
          <MagnifyingGlass size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            placeholder="Search explainers"
            className="h-11 w-full rounded-md border border-line bg-surface pl-10 pr-3 text-[15px] text-ink placeholder:text-muted"
          />
        </label>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/create"
            className="mr-2 hidden h-11 items-center gap-2 rounded-md bg-primary px-4 text-[15px] font-bold uppercase tracking-[0.02em] text-on-primary transition-opacity duration-[120ms] ease-premiere hover:opacity-90 lg:inline-flex"
          >
            <Plus size={18} weight="bold" />
            New video
          </Link>
          <div className="hidden lg:block">
            <ThemeToggle compact />
          </div>
          <button type="button" aria-label="Notifications" className={iconButton}>
            <Bell size={22} />
          </button>
          <Link href="/settings" aria-label="Your profile and settings" className={iconButton}>
            <UserCircle size={26} />
          </Link>
        </div>
      </div>
    </header>
  );
}
