import type { Metadata } from "next";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata: Metadata = { title: "Explainers · Yapsplain.ai" };

export default function ExplainersPage() {
  return (
    <PagePlaceholder
      label="Library"
      title="Explainers"
      description="Every video you've made, with search, filters and delete."
      feature="F23"
    />
  );
}
