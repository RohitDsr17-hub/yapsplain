import type { Metadata } from "next";
import { PagePlaceholder } from "@/components/page-placeholder";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: "Settings · Yapsplain.ai" };

export default async function SettingsPage() {
  const session = await auth();
  const isAdmin = session?.user.role === "admin";
  async function doSignOut() {
    "use server";
    await signOut({ redirectTo: "/signin" });
  }
  return (
    <PagePlaceholder
      label="Profile"
      title="Settings"
      description="Connected Instagram and YouTube accounts, default voice and video theme. The app theme already works:"
      feature="F25"
    >
      <div className="flex flex-wrap gap-3">
        <ThemeToggle />
        {/* Phone and tablet have no sidebar, so admins reach Team from here. */}
        {isAdmin && (
        <Link
          href="/team"
          className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-muted hover:bg-raised hover:text-ink lg:hidden"
        >
          Team
        </Link>
        )}
        <form action={doSignOut}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-muted hover:bg-raised hover:text-ink"
          >
            Sign out
          </button>
        </form>
      </div>
      {session?.user.email && (
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Signed in as {session.user.email}</p>
      )}
    </PagePlaceholder>
  );
}
