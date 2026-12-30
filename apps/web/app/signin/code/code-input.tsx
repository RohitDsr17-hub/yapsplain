"use client";

import { useState } from "react";

/** The 6-digit box. Keeps digits only, so a pasted "123 456" becomes "123456". */
export function CodeInput() {
  const [value, setValue] = useState("");
  return (
    <input
      id="code"
      name="token"
      required
      autoFocus
      autoComplete="one-time-code"
      inputMode="numeric"
      pattern="[0-9]{6}"
      title="The 6-digit code from the email"
      placeholder="123456"
      value={value}
      onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 6))}
      className="h-14 rounded-lg border border-line bg-surface px-4 text-center font-mono text-2xl tracking-[0.4em] text-ink placeholder:text-muted focus:border-primary focus:outline-none"
    />
  );
}
