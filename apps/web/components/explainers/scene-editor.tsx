"use client";

import { useActionState, useEffect, useState } from "react";
import { PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { saveSceneEdit, type ReviewFormState } from "@/app/(app)/explainers/actions";

/** "Edit" on a storyboard scene: change what the narrator says and the headline. */
export function SceneEditor({ id, sceneId, narration, onScreenText, hasHeadline }: { id: string; sceneId: string; narration: string; onScreenText?: string; hasHeadline: boolean }) {
  const [open, setOpen] = useState(false);
  // Controlled, so a refused save keeps what the person typed (React resets uncontrolled forms after an action).
  const [text, setText] = useState(narration);
  const [head, setHead] = useState(onScreenText ?? "");
  const [state, action, pending] = useActionState<ReviewFormState, FormData>(saveSceneEdit, {});
  // Close after a clean save; keep it open to show a warning or an error.
  useEffect(() => {
    if (state.saved && !state.warning) setOpen(false);
  }, [state]);

  if (!open)
    return (
      <div className="flex flex-col gap-2">
        {state.warning && (
          <p role="status" className="text-[14px] text-warning">
            {state.warning}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setText(narration);
            setHead(onScreenText ?? "");
            setOpen(true);
          }}
          className="inline-flex min-h-11 items-center gap-2 self-start rounded-md border border-line px-4 text-[14px] font-semibold hover:border-primary"
        >
          <PencilSimple size={16} aria-hidden /> Edit
        </button>
      </div>
    );

  return (
    <form action={action} className="flex flex-col gap-3 rounded-md border border-line bg-ground p-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="sceneId" value={sceneId} />
      {hasHeadline && (
        <label className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold">Headline on screen</span>
          <input
            name="onScreenText"
            value={head}
            onChange={(e) => setHead(e.target.value)}
            maxLength={40}
            className="min-h-11 rounded-md border border-line bg-surface px-3 text-[15px] focus:border-primary focus:outline-none"
          />
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold">What the narrator says</span>
        <textarea
          name="narration"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={400}
          rows={4}
          className="rounded-md border border-line bg-surface p-3 text-[15px] leading-relaxed focus:border-primary focus:outline-none"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-[14px] text-danger">
          {state.error}
        </p>
      )}
      {state.warning && (
        <p role="status" className="text-[14px] text-warning">
          {state.warning}
        </p>
      )}
      <div className="flex gap-2">
        <button disabled={pending} className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-[14px] font-semibold uppercase tracking-wide text-on-primary disabled:opacity-50">
          {pending ? "Saving..." : "Save"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center rounded-md border border-line px-5 text-[14px] font-semibold">
          {state.saved ? "Done" : "Cancel"}
        </button>
      </div>
    </form>
  );
}
