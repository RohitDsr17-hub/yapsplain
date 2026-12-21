import { Sidebar } from "@/components/shell/sidebar";
import { TabBar } from "@/components/shell/tab-bar";
import { TopBar } from "@/components/shell/top-bar";

/** The signed-in app frame: sidebar on laptop, top bar everywhere, bottom tab bar on phone. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="mx-auto w-full max-w-[var(--max-width)] flex-1 px-5 pt-8 pb-[calc(96px+env(safe-area-inset-bottom))] sm:px-8 lg:px-10 lg:pb-12">
          {children}
        </main>
      </div>
      <TabBar />
    </div>
  );
}
