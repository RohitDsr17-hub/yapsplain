import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { getDb, listExplainers, type ExplainerStatus } from "@yap/db";
import { currentOwner } from "@/lib/current-user";

export const metadata: Metadata = { title: "Explainers · Yapsplain.ai" };

const STATUS: Record<ExplainerStatus, { label: string; cls: string }> = {
  planning: { label: "Planning", cls: "text-cool" },
  planFailed: { label: "Needs a retry", cls: "text-danger" },
  planReady: { label: "Storyboard ready", cls: "text-cool" },
  revising: { label: "Changing the storyboard", cls: "text-cool" },
  videoQueued: { label: "Waiting to be made", cls: "text-cool" },
  rendering: { label: "Making the video", cls: "text-cool" },
  renderFailed: { label: "Video needs a retry", cls: "text-danger" },
  videoReady: { label: "Video ready", cls: "text-success" },
};

const PAGE = 50;

export default async function ExplainersPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const { before } = await searchParams;
  const owner = await currentOwner();
  const items = await listExplainers(await getDb(), owner.workspaceId, { limit: PAGE, before });
  return (
    <section className="flex flex-col gap-6">
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-cool lg:text-xs">Library</p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-[clamp(44px,7vw,64px)] uppercase leading-[0.95]">Explainers</h1>
        <Link href="/create" className="inline-flex min-h-12 items-center gap-2 rounded-md bg-primary px-5 font-semibold uppercase tracking-wide text-on-primary">
          <Plus size={18} weight="bold" aria-hidden /> New video
        </Link>
      </div>
      {before && (
        <Link href="/explainers" className="text-[15px] text-muted underline underline-offset-4">
          Back to the newest
        </Link>
      )}
      {items.length === 0 ? (
        <div className="flex flex-col gap-3 rounded-md border border-dashed border-line bg-surface p-8">
          <p className="text-[17px]">No explainers yet.</p>
          <p className="text-muted">Start with an idea, and the AI writes the storyboard for you.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((e) => (
            <li key={e._id.toHexString()}>
              <Link href={`/explainers/${e._id.toHexString()}`} className="flex h-full flex-col gap-2 rounded-md border border-line bg-surface p-5 hover:border-primary">
                <span className={`font-mono text-[11px] uppercase tracking-[0.1em] ${STATUS[e.status].cls}`}>{STATUS[e.status].label}</span>
                <span className="font-display text-2xl uppercase leading-none [overflow-wrap:anywhere]">{e.title}</span>
                <span className="text-[13px] text-muted">
                  {e.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {items.length === PAGE && (
        <Link
          href={`/explainers?before=${items[items.length - 1]._id.toHexString()}`}
          className="inline-flex min-h-12 items-center self-start rounded-md border border-line px-5 font-semibold"
        >
          Older explainers
        </Link>
      )}
    </section>
  );
}
