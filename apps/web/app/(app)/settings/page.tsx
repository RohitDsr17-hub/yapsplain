import type { Metadata } from "next";
import { PagePlaceholder } from "@/components/page-placeholder";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: "Settings · Yapsplain.ai" };

export default function SettingsPage() {
  return (
    <PagePlaceholder
      label="Profile"
      title="Settings"
      description="Connected Instagram and YouTube accounts, default voice and video theme. The app theme already works:"
      feature="F25"
    >
      <div>
        <ThemeToggle />
      </div>
    </PagePlaceholder>
  );
}
