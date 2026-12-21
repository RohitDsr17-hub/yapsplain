import type { Metadata } from "next";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata: Metadata = { title: "New video · Yapsplain.ai" };

export default function CreatePage() {
  return (
    <PagePlaceholder
      label="Step 1 of 4 · Idea"
      title="New video"
      description="Type or speak your idea. The AI asks a question or two, then writes the storyboard."
      feature="F12"
    />
  );
}
