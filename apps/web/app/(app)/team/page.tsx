import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata: Metadata = { title: "Team · Yapsplain.ai" };

export default async function TeamPage() {
  if ((await auth())?.user.role !== "admin") notFound();
  return (
    <PagePlaceholder
      label="Admin"
      title="Team"
      description="Invite people, remove them, and set how many videos each person can make."
      feature="F11"
    />
  );
}
