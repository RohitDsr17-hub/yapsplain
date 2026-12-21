"use client";

import { useEffect, useState } from "react";
import { Desktop, Moon, Sun } from "@phosphor-icons/react";

type Choice = "system" | "light" | "dark";
const KEY = "yap-theme";
const ORDER: Choice[] = ["system", "light", "dark"];
const ICON = { system: Desktop, light: Sun, dark: Moon };
const LABEL = { system: "Match device", light: "Light", dark: "Dark" };

function apply(value: Choice) {
  const root = document.documentElement;
  if (value === "system") {
    localStorage.removeItem(KEY);
    delete root.dataset.theme;
  } else {
    localStorage.setItem(KEY, value);
    root.dataset.theme = value;
  }
}

/** Cycles Match device -> Light -> Dark. `compact` shows only the icon (top bar). */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [choice, setChoice] = useState<Choice>("system");

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") setChoice(saved);
  }, []);

  function next() {
    const value = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length];
    setChoice(value);
    apply(value);
  }

  const Icon = ICON[choice];
  return (
    <button
      type="button"
      onClick={next}
      aria-label={`Theme: ${LABEL[choice]}. Change theme`}
      title={`Theme: ${LABEL[choice]}`}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md text-muted transition-colors duration-[120ms] ease-premiere hover:bg-raised hover:text-ink ${
        compact ? "" : "border border-line bg-surface px-3"
      }`}
    >
      <Icon size={20} />
      {!compact && (
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em]">{LABEL[choice]}</span>
      )}
    </button>
  );
}
