"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/** Progress while the video is queued or being made. Checks for updates every few seconds. */
export function MakingVideo({ step, progress, ahead }: { step: string; progress: number; ahead: number }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  // The button that starts a video sits at the bottom of a long storyboard: bring the progress into view.
  useEffect(() => {
    box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);
  useEffect(() => {
    const poll = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(poll);
  }, [router]);
  const pct = Math.round(progress * 100);
  return (
    <div ref={box} className="flex flex-col gap-4 rounded-md bg-poster p-6 text-poster-ink sm:p-8" aria-live="polite">
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#22D3EE]">Making your video · {pct}%</p>
      <p className="font-display text-3xl uppercase leading-none sm:text-4xl">{step}</p>
      <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-[#FF5B1F] transition-[width] duration-700" style={{ width: `${Math.max(2, pct)}%` }} />
      </div>
      <p className="text-[15px] opacity-70">
        {ahead > 0 ? `${ahead} video${ahead === 1 ? " is" : "s are"} ahead of yours. ` : ""}
        A video takes about five minutes. You can leave this page; it keeps going.
      </p>
    </div>
  );
}
