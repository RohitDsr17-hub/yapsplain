import type { Metadata } from "next";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata: Metadata = { title: "Team · Yapsplain.ai" };

export default function TeamPage() {
  return (
    <PagePlaceholder
      label="Admin"
      title="Team"
      description="Invite people, remove them, and set how many videos each person can make."
      feature="F11"
    />
  );
}
