"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const STEPS = ["Reading your idea", "Writing the narration", "Choosing visuals for each scene", "Checking the storyboard"];

/** Shown while the AI writes the storyboard. Checks for the result every few seconds. */
const CHANGE_STEPS = ["Reading your request", "Rewriting the scenes", "Checking the storyboard"];

export function StillPlanning({ startedAt, idea, changing = false }: { startedAt: string; idea: string; changing?: boolean }) {
  const steps = changing ? CHANGE_STEPS : STEPS;
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(() => router.refresh(), 4000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [router]);
  const seconds = Math.max(0, Math.round((now - new Date(startedAt).getTime()) / 1000));
  const step = Math.min(steps.length - 1, Math.floor(seconds / 20));
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="relative overflow-hidden rounded-md bg-poster p-6 text-poster-ink sm:p-10" aria-live="polite">
      <svg viewBox="0 0 200 200" className="absolute -right-12 -top-12 w-64 opacity-60 motion-safe:animate-[spin_24s_linear_infinite]" aria-hidden>
        <circle cx="100" cy="100" r="60" fill="none" stroke="currentColor" strokeOpacity=".15" />
        <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeOpacity=".12" strokeDasharray="3 6" />
        <circle cx="100" cy="100" r="22" fill="#FF5B1F" />
        <circle cx="160" cy="100" r="7" fill="#22D3EE" />
      </svg>
      <p className="relative font-mono text-[11px] uppercase tracking-[0.1em] text-[#22D3EE]">Still planning · {clock}</p>
      <p className="relative mt-3 max-w-xl font-display text-3xl uppercase leading-none sm:text-5xl">{changing ? "Changing your storyboard" : "Writing your storyboard"}</p>
      <ol className="relative mt-6 flex flex-col gap-2">
        {steps.map((s, i) => (
          <li key={s} className={`flex items-center gap-3 text-[15px] ${i <= step ? "opacity-100" : "opacity-40"}`}>
            <span className={`h-2 w-2 rounded-full ${i < step ? "bg-[#22D3EE]" : i === step ? "bg-[#FF5B1F] motion-safe:animate-pulse" : "bg-current"}`} />
            {s}
          </li>
        ))}
      </ol>
      <p className="relative mt-6 max-w-xl text-[15px] opacity-70">
        {changing ? "This usually takes one to four minutes." : "This usually takes one to five minutes."} You can leave this page and come back; it keeps going.
      </p>
      {seconds > (changing ? 240 : 300) && (
        <p className="relative mt-3 max-w-xl text-[15px] text-[#22D3EE]">
          {changing
            ? "Taking longer than usual: the AI is busy. If it can't finish within six minutes, it stops and your storyboard stays as it was."
            : "Taking longer than usual: the AI is busy. It keeps trying, and you can come back later."}
        </p>
      )}
      <p className="relative mt-4 line-clamp-2 max-w-xl text-[15px] italic opacity-60 [overflow-wrap:anywhere]">&ldquo;{idea}&rdquo;</p>
    </div>
  );
}
