"use client";

import Link from "next/link";
import { Plus, UserCircle } from "@phosphor-icons/react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "./logo";

const iconButton =
  "inline-flex size-11 items-center justify-center rounded-md text-muted transition-colors duration-[120ms] ease-premiere hover:bg-raised hover:text-ink";

/** Phone: logo and profile. Laptop: New video, theme and profile.
 *  Search and notifications are added with the features that make them work (F23, F31). */
export function TopBar({ name, image }: { name: string; image: string | null }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ground/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-5 sm:px-8 lg:px-10">
        <Logo className="lg:hidden" />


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
          <Link href="/settings" aria-label={`${name}: profile and settings`} className={iconButton}>
            {image ? (
              // Google profile photo; small and already sized by Google, so a plain img is fine.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" width={30} height={30} referrerPolicy="no-referrer" className="size-[30px] rounded-full" />
            ) : (
              <UserCircle size={26} />
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
