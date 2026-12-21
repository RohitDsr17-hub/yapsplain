import type { Metadata } from "next";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata: Metadata = { title: "Calendar · Yapsplain.ai" };

export default function CalendarPage() {
  return (
    <PagePlaceholder
      label="Schedule"
      title="Calendar"
      description="Scheduled Instagram and YouTube posts by day, week and month, in IST."
      feature="F30"
    />
  );
}
