import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb, getExplainer } from "@yap/db";
import { ScenePlan } from "@yap/scene-schema";
import { currentOwner } from "@/lib/current-user";
import { StillPlanning } from "@/components/explainers/still-planning";
import { Storyboard, estimateSeconds } from "@/components/explainers/storyboard";
import { retryPlanning } from "../actions";

export const metadata: Metadata = { title: "Storyboard · Yapsplain.ai" };

export default async function ExplainerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await currentOwner();
  const explainer = await getExplainer(await getDb(), owner.workspaceId, id);
  if (!explainer) notFound();
  const plan = explainer.status === "planReady" ? ScenePlan.safeParse(explainer.plan) : null;

  return (
    <section className="flex max-w-4xl flex-col gap-6">
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-cool lg:text-xs">Step 2 of 4 · Storyboard</p>
      <h1 className="font-display text-[clamp(36px,6vw,56px)] uppercase leading-[0.95]">{explainer.title}</h1>

      {explainer.status === "planning" && (
        <StillPlanning startedAt={(explainer.planStartedAt ?? explainer.createdAt).toISOString()} idea={explainer.idea} />
      )}

      {explainer.status === "planFailed" && (
        <div role="alert" className="flex flex-col gap-4 rounded-md border border-danger bg-surface p-6">
          <p className="text-[17px]">{explainer.planError ?? "Something went wrong while planning."}</p>
          <form action={retryPlanning}>
            <input type="hidden" name="id" value={id} />
            <button className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 font-semibold uppercase tracking-wide text-on-primary">
              Try again
            </button>
          </form>
        </div>
      )}

      {plan?.success && (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[12px] uppercase tracking-[0.1em] text-muted">
            <span>{plan.data.scenes.length} scenes</span>
            <span>About {estimateSeconds(plan.data)} seconds</span>
          </div>
          <Storyboard plan={plan.data} />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface p-4">
            <p className="text-[15px] text-muted">Next: pick a voice and make the video. That step is being built now.</p>
            <button disabled className="inline-flex min-h-12 cursor-not-allowed items-center rounded-md bg-primary px-6 font-semibold uppercase tracking-wide text-on-primary opacity-50">
              Make the video
            </button>
          </div>
        </>
      )}
      {plan && !plan.success && <p role="alert">This storyboard couldn&apos;t be read. Please start a new one.</p>}

      <Link href="/explainers" className="text-[15px] text-muted underline underline-offset-4">
        All explainers
      </Link>
    </section>
  );
}
