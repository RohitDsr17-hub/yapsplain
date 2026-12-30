"use client";

import { startTransition, useActionState, useState } from "react";
import { FilmSlate } from "@phosphor-icons/react/dist/ssr";
import { makeVideo, type MakeVideoState } from "@/app/(app)/explainers/actions";

const VOICES = [
  { id: "sarah", label: "Sarah", description: "Female, warm and clear" },
  { id: "george", label: "George", description: "Male, calm storyteller" },
];
const THEMES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

// Controlled, so a refused request (signed out, daily limit) doesn't reset the picks to the defaults.
function Choice({
  name,
  value,
  label,
  description,
  checked,
  onPick,
}: {
  name: string;
  value: string;
  label: string;
  description?: string;
  checked: boolean;
  onPick: (v: string) => void;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line bg-ground px-4 py-3 has-[:checked]:border-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onPick(value)}
        className="accent-[var(--color-primary)]"
      />
      <span className="flex flex-col">
        <span className="font-semibold">{label}</span>
        {description && (
          <span className="text-[13px] text-muted">{description}</span>
        )}
      </span>
    </label>
  );
}

export function MakeVideoForm({
  id,
  note,
  retry,
  defaults,
}: {
  id: string;
  note?: string;
  retry?: boolean;
  defaults: { voice: string; theme: string };
}) {
  const [state, action, pending] = useActionState<MakeVideoState, FormData>(
    makeVideo,
    {},
  );
  const [voice, setVoice] = useState(defaults.voice);
  const [theme, setTheme] = useState(defaults.theme);
  return (
    // Submitted by hand rather than with action={...}: React resets a form after an action, which put
    // the radios back to the page's first values (and sent those) after a refused request.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-5 rounded-md border border-line bg-surface p-5 sm:p-6"
    >
      <input type="hidden" name="id" value={id} />
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-cool">
        Step 3 of 4 · Make the video
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[15px] font-semibold">Voice</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {VOICES.map((v) => (
            <Choice
              key={v.id}
              name="voice"
              value={v.id}
              label={v.label}
              description={v.description}
              checked={v.id === voice}
              onPick={setVoice}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[15px] font-semibold">Look</legend>
        <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
          {THEMES.map((t) => (
            <Choice
              key={t.id}
              name="theme"
              value={t.id}
              label={t.label}
              checked={t.id === theme}
              onPick={setTheme}
            />
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {note ? <p className="text-[14px] text-muted">{note}</p> : <span />}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-12 items-center gap-2 rounded-md bg-primary px-6 font-semibold uppercase tracking-wide text-on-primary disabled:opacity-50"
        >
          <FilmSlate size={18} weight="fill" aria-hidden />
          {pending ? "Starting..." : retry ? "Try again" : "Make the video"}
        </button>
      </div>
      {state.error && (
        <p
          role="alert"
          className="rounded-md border border-danger px-4 py-3 text-[15px]"
        >
          {state.error}
        </p>
      )}
    </form>
  );
}
