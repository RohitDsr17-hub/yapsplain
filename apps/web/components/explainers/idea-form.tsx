"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Sparkle } from "@phosphor-icons/react/dist/ssr";
import { createIdea, type IdeaFormState } from "@/app/(app)/explainers/actions";
import { BrainstormPanel } from "./brainstorm-panel";

const EXAMPLES = [
  "Why do we have day and night?",
  "How does photosynthesis make food for plants?",
  "What causes the seasons?",
  "How do vaccines train our immune system?",
];
const MIN = 10;
const MAX = 2000;

export function IdeaForm() {
  const [state, action, pending] = useActionState<IdeaFormState, FormData>(createIdea, {});
  const [idea, setIdea] = useState(state.idea ?? "");
  const tooShort = idea.trim().length < MIN;

  return (
    <form action={action} className="flex flex-col gap-5">
      <label htmlFor="idea" className="sr-only">
        Your idea
      </label>
      <textarea
        id="idea"
        name="idea"
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        maxLength={MAX}
        rows={5}
        autoFocus
        placeholder="What should the video explain? A question, a topic, or your teaching notes."
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? "idea-error" : "idea-count"}
        className="min-h-40 w-full resize-y rounded-md border border-line bg-surface p-5 text-[17px] leading-relaxed text-ink placeholder:text-muted focus:border-primary focus:outline-none lg:text-lg"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id="idea-count" className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
          {idea.length} / {MAX}
        </p>
        <button
          type="submit"
          disabled={pending || tooShort}
          className="inline-flex min-h-12 items-center gap-2 rounded-md bg-primary px-6 font-semibold uppercase tracking-wide text-on-primary transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Starting..." : "Make the storyboard"}
          <ArrowRight size={18} weight="bold" aria-hidden />
        </button>
      </div>
      <BrainstormPanel idea={idea} disabled={tooShort} onUse={setIdea} />
      {state.error && (
        <p id="idea-error" role="alert" className="rounded-md border border-danger bg-surface px-4 py-3 text-[15px]">
          {state.error}
        </p>
      )}
      <div className="flex flex-col gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-cool">Or start from one of these</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setIdea(ex)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[15px] text-ink hover:border-primary"
            >
              <Sparkle size={16} weight="fill" className="text-primary" aria-hidden />
              {ex}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
