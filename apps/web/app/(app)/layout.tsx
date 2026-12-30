import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signInUrl } from "@/lib/safe-path";
import { auth } from "@/auth";
import { Sidebar } from "@/components/shell/sidebar";
import { TabBar } from "@/components/shell/tab-bar";
import { TopBar } from "@/components/shell/top-bar";

/** The signed-in app frame: sidebar on laptop, top bar everywhere, bottom tab bar on phone. */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Every app page needs a signed-in person.
  const session = await auth();
  if (!session?.user) redirect(signInUrl((await headers()).get("x-path")));
  const isAdmin = session.user.role === "admin";
  return (
    <div className="flex min-h-dvh">
      <Sidebar isAdmin={isAdmin} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          name={session.user.name ?? session.user.email ?? ""}
          image={session.user.image ?? null}
        />
        <main className="mx-auto w-full max-w-[var(--max-width)] flex-1 px-5 pt-8 pb-[calc(96px+env(safe-area-inset-bottom))] sm:px-8 lg:px-10 lg:pb-12">
          {children}
        </main>
      </div>
      <TabBar />
    </div>
  );
}
