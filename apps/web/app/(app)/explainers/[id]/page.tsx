import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EDITABLE, FREE_VIDEO_LIMIT, getDb, getExplainer, queuePosition, type User } from "@yap/db";
import { ScenePlan } from "@yap/scene-schema";
import { currentOwner } from "@/lib/current-user";
import { StillPlanning } from "@/components/explainers/still-planning";
import { Storyboard, estimateSeconds } from "@/components/explainers/storyboard";
import { MakeVideoForm } from "@/components/explainers/make-video-form";
import { AskForChanges } from "@/components/explainers/ask-for-changes";
import { MakingVideo } from "@/components/explainers/making-video";
import { retryPlanning } from "../actions";

export const metadata: Metadata = { title: "Storyboard · Yapsplain.ai" };

export default async function ExplainerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await currentOwner();
  const db = await getDb();
  const explainer = await getExplainer(db, owner.workspaceId, id);
  if (!explainer) notFound();
  const status = explainer.status;
  const hasPlan = !["planning", "planFailed"].includes(status);
  const plan = hasPlan ? ScenePlan.safeParse(explainer.plan) : null;
  const user = await db.collection<User>("users").findOne({ _id: owner.userId });
  const freeLeft = user && user.role !== "admin" && user.plan === "free" ? Math.max(0, FREE_VIDEO_LIMIT - user.freeVideosUsed) : null;
  const freeNote =
    freeLeft === null ? undefined : freeLeft > 0 ? `Uses 1 of your free videos (${freeLeft} of ${FREE_VIDEO_LIMIT} left).` : `You've used your ${FREE_VIDEO_LIMIT} free videos.`;
  const defaults = { voice: explainer.voice ?? "sarah", theme: explainer.theme ?? "light" };
  const ahead = status === "videoQueued" && explainer.queuedAt ? await queuePosition(db, explainer.queuedAt) : 0;
  const editable = EDITABLE.includes(status);
  const videoVersion = explainer.videoFinishedAt?.getTime() ?? 0;
  const stepLabel = status === "videoReady" ? "Step 4 of 4 · Watch and download" : hasPlan && status !== "planReady" && status !== "revising" ? "Step 3 of 4 · Make the video" : "Step 2 of 4 · Storyboard";

  return (
    <section className="flex max-w-4xl flex-col gap-6">
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-cool lg:text-xs">{stepLabel}</p>
      <h1 className="font-display text-[clamp(36px,6vw,56px)] uppercase leading-[0.95] [overflow-wrap:anywhere]">{explainer.title}</h1>

      {(status === "planning" || status === "revising") && (
        <StillPlanning
          startedAt={(explainer.planStartedAt ?? explainer.createdAt).toISOString()}
          idea={status === "revising" ? (explainer.revisionRequest ?? "") : explainer.idea}
          changing={status === "revising"}
        />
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

      {(status === "videoQueued" || status === "rendering") && (
        <MakingVideo step={explainer.renderStep ?? "Waiting for its turn"} progress={explainer.renderProgress ?? 0} ahead={ahead} />
      )}

      {status === "renderFailed" && (
        <p role="alert" className="rounded-md border border-danger bg-surface p-5 text-[17px]">
          {explainer.renderError ?? "Something went wrong while making the video."}
        </p>
      )}

      {status === "renderFailed" && <MakeVideoForm id={id} note="Trying again doesn't use another free video." retry defaults={defaults} />}

      {explainer.videoFile && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <video
            controls
            playsInline
            preload="metadata"
            src={`/api/explainers/${id}/video?v=${videoVersion}`}
            className="aspect-[9/16] w-full max-w-sm rounded-md border border-line bg-black"
          />
          <div className="flex flex-col gap-3">
            {status !== "videoReady" && <p className="font-mono text-[12px] uppercase tracking-[0.1em] text-cool">Your last video</p>}
            <p className="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">
              {Math.round(explainer.videoSeconds ?? 0)} seconds · {(explainer.videoVoice ?? explainer.voice) === "george" ? "George" : "Sarah"} ·{" "}
              {(explainer.videoTheme ?? explainer.theme) === "dark" ? "Dark" : "Light"}
            </p>
            <a
              href={`/api/explainers/${id}/video?v=${videoVersion}&download=1`}
              className="inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-6 font-semibold uppercase tracking-wide text-on-primary"
            >
              Download MP4
            </a>
          </div>
        </div>
      )}

      {plan?.success && (
        <>
          {status !== "planReady" && <h2 className="mt-4 font-display text-3xl uppercase leading-none">Storyboard</h2>}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[12px] uppercase tracking-[0.1em] text-muted">
            <span>{plan.data.scenes.length} scenes</span>
            <span>About {estimateSeconds(plan.data)} seconds</span>
          </div>
          {editable && <AskForChanges id={id} lastError={explainer.revisionError} lastRequest={explainer.revisionRequest} />}
          <Storyboard plan={plan.data} editId={editable ? id : undefined} />
          {status === "planReady" && (
            <MakeVideoForm id={id} note={explainer.freeRetry ? "This one is free, because the last video didn't finish." : freeNote} defaults={defaults} />
          )}
          {status === "videoReady" && (
            <MakeVideoForm id={id} note={freeLeft === null ? undefined : freeLeft > 0 ? `Making it again uses 1 of your free videos (${freeLeft} of ${FREE_VIDEO_LIMIT} left).` : `You've used your ${FREE_VIDEO_LIMIT} free videos.`} defaults={defaults} />
          )}
        </>
      )}
      {plan && !plan.success && <p role="alert">This storyboard couldn&apos;t be read. Please start a new one.</p>}

      <Link href="/explainers" className="text-[15px] text-muted underline underline-offset-4">
        All explainers
      </Link>
    </section>
  );
}
