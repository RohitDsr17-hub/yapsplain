"use client";

import { useSyncExternalStore } from "react";
import { Desktop, Moon, Sun } from "@phosphor-icons/react";

type Choice = "system" | "light" | "dark";
const KEY = "yap-theme";
const EVENT = "yap-theme-change";
const ORDER: Choice[] = ["system", "light", "dark"];
const ICON = { system: Desktop, light: Sun, dark: Moon };
const LABEL = { system: "Match device", light: "Light", dark: "Dark" };

// One shared theme choice for every toggle on the page: it lives on <html data-theme>
// (set before paint by the layout script) and every toggle re-reads it when it changes.
function read(): Choice {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "system";
}

function subscribe(onChange: () => void) {
  // Another tab changed the theme: copy its saved choice onto this page, then re-read.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== KEY) return;
    const root = document.documentElement;
    if (e.newValue === "light" || e.newValue === "dark") root.dataset.theme = e.newValue;
    else delete root.dataset.theme;
    onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function apply(value: Choice) {
  const root = document.documentElement;
  try {
    if (value === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
  } catch {
    // storage blocked: the choice still applies for this visit
  }
  if (value === "system") delete root.dataset.theme;
  else root.dataset.theme = value;
  window.dispatchEvent(new Event(EVENT));
}

/** Cycles Match device -> Light -> Dark. `compact` shows only the icon (top bar). */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const choice = useSyncExternalStore(subscribe, read, () => "system" as Choice);
  const Icon = ICON[choice];

  return (
    <button
      type="button"
      onClick={() => apply(ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length])}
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
