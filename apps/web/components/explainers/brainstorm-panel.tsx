"use client";

import { useState, useTransition } from "react";
import { Lightbulb, X } from "@phosphor-icons/react/dist/ssr";
import type { Brainstorm } from "@yap/providers";
import { IDEA_MAX, combineIdea } from "@yap/providers/src/combine";
import { brainstorm } from "@/app/(app)/explainers/actions";

const chip = (on: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-left text-[14px] ${on ? "border-primary bg-primary/10" : "border-line hover:border-primary"}`;

/** "Brainstorm with AI": tap answers and pick an angle, then they're added to the idea. */
export function BrainstormPanel({
  idea,
  disabled,
  onUse,
}: {
  idea: string;
  disabled: boolean;
  onUse: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Brainstorm | null>(null);
  const [error, setError] = useState<string>();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [angle, setAngle] = useState<number | null>(null);

  const run = () =>
    start(async () => {
      setError(undefined);
      let r: Awaited<ReturnType<typeof brainstorm>>;
      try {
        r = await brainstorm(idea);
      } catch {
        return setError(
          "Couldn't reach the server. Check your connection and try again.",
        );
      }
      if (r.error || !r.result)
        return setError(r.error ?? "Something went wrong.");
      setResult(r.result);
      setAnswers({});
      setAngle(null);
    });

  if (!result)
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={run}
          disabled={disabled || pending}
          className="inline-flex min-h-12 items-center gap-2 self-start rounded-md border border-line px-5 font-semibold disabled:opacity-50 hover:border-primary"
        >
          <Lightbulb
            size={18}
            weight="fill"
            className="text-primary"
            aria-hidden
          />
          {pending ? "Thinking..." : "Brainstorm with AI"}
        </button>
        {error && (
          <p role="alert" className="text-[14px] text-danger">
            {error}
          </p>
        )}
      </div>
    );

  const chosen = result.questions.map((q, i) => ({
    question: q.question,
    answer: answers[i] ?? "",
  }));
  const ready = chosen.some((a) => a.answer) || angle !== null;
  return (
    <section
      aria-label="Brainstorm"
      className="flex flex-col gap-5 rounded-md border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-cool">
          Brainstorm · tap what fits, skip the rest
        </p>
        <button
          type="button"
          onClick={() => setResult(null)}
          aria-label="Close brainstorm"
          className="-m-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>
      {result.questions.map((q, i) => (
        <fieldset key={i} className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">{q.question}</legend>
          <div className="flex flex-wrap gap-2">
            {q.options.map((o, j) => (
              <button
                key={`${j}-${o}`}
                type="button"
                aria-pressed={answers[i] === o}
                onClick={() =>
                  setAnswers((a) => ({ ...a, [i]: a[i] === o ? "" : o }))
                }
                className={chip(answers[i] === o)}
              >
                {o}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">Pick an angle</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {result.angles.map((a, i) => (
            <button
              key={`${i}-${a.title}`}
              type="button"
              aria-pressed={angle === i}
              onClick={() => setAngle(angle === i ? null : i)}
              className={`flex flex-col gap-1 rounded-md border p-4 text-left ${angle === i ? "border-primary bg-primary/10" : "border-line hover:border-primary"}`}
            >
              <span className="font-display text-xl uppercase leading-none">
                {a.title}
              </span>
              <span className="text-[14px] text-muted">{a.hook}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!ready}
          onClick={() => {
            // Combine with the idea as it is now, so anything typed meanwhile is kept.
            const next = combineIdea(
              idea,
              chosen,
              angle === null ? undefined : result.angles[angle],
            );
            if (next.length > IDEA_MAX)
              return setError(
                `That would make the idea longer than ${IDEA_MAX} characters. Shorten it a little first.`,
              );
            setError(undefined);
            onUse(next);
            setResult(null);
          }}
          className="inline-flex min-h-12 items-center rounded-md bg-primary px-5 font-semibold uppercase tracking-wide text-on-primary disabled:opacity-50"
        >
          Add to my idea
        </button>
        <button
          type="button"
          onClick={run}
          disabled={pending}
          className="inline-flex min-h-12 items-center rounded-md border border-line px-5 font-semibold disabled:opacity-50"
        >
          {pending ? "Thinking..." : "Other suggestions"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
