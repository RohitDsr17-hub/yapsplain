"use client";

import { useActionState, useState } from "react";
import { MagicWand } from "@phosphor-icons/react/dist/ssr";
import { askForChanges, type ReviewFormState } from "@/app/(app)/explainers/actions";

const SUGGESTIONS = ["Make it shorter", "Use simpler words for class 6", "Add a real-life example from India", "Make the opening more surprising"];

/** Ask the AI to change the whole storyboard in plain words. */
export function AskForChanges({ id, lastError, lastRequest }: { id: string; lastError?: string | null; lastRequest?: string | null }) {
  const [state, action, pending] = useActionState<ReviewFormState, FormData>(askForChanges, {});
  const [text, setText] = useState(state.text ?? (lastError ? (lastRequest ?? "") : ""));
  const error = state.error ?? lastError;
  return (
    <form action={action} className="flex flex-col gap-3 rounded-md border border-line bg-surface p-5 sm:p-6">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="request" className="font-mono text-[11px] uppercase tracking-[0.1em] text-cool">
        Ask the AI for changes
      </label>
      <textarea
        id="request"
        name="request"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="For example: make it shorter, or explain it with a cricket example."
        className="rounded-md border border-line bg-ground p-3 text-[15px] focus:border-primary focus:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setText(s)}
            className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-[14px] hover:border-primary"
          >
            {s}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-danger">
          {error}
        </p>
      )}
      <button
        disabled={pending || text.trim().length < 3}
        className="inline-flex min-h-12 items-center gap-2 self-start rounded-md bg-primary px-5 font-semibold uppercase tracking-wide text-on-primary disabled:opacity-50"
      >
        <MagicWand size={18} weight="fill" aria-hidden />
        {pending ? "Sending..." : "Change the storyboard"}
      </button>
    </form>
  );
}
