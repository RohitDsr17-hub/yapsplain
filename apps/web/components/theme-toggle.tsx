"use client";

import { useEffect, useState } from "react";

type Choice = "system" | "light" | "dark";
const KEY = "yap-theme";
const ORDER: Choice[] = ["system", "light", "dark"];

/** Cycles System -> Light -> Dark. "System" follows the device setting. */
export function ThemeToggle() {
  const [choice, setChoice] = useState<Choice>("system");

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") setChoice(saved);
  }, []);

  function next() {
    const value = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length];
    setChoice(value);
    const root = document.documentElement;
    if (value === "system") {
      localStorage.removeItem(KEY);
      delete root.dataset.theme;
    } else {
      localStorage.setItem(KEY, value);
      root.dataset.theme = value;
    }
  }

  return (
    <button
      type="button"
      onClick={next}
      aria-label={`Theme: ${choice}. Change theme`}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-surface px-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-muted transition-colors duration-[120ms] ease-premiere hover:bg-raised hover:text-ink"
    >
      Theme: {choice}
    </button>
  );
}
