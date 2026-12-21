import tokens from "../tokens.json" with { type: "json" };

export { tokens };
export type ThemeName = keyof typeof tokens.color;
export type ColorRole = keyof typeof tokens.color.dark;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function colorVars(theme: ThemeName, indent = "  "): string {
  return Object.entries(tokens.color[theme])
    .map(([role, value]) => `${indent}--color-${kebab(role)}: ${value};`)
    .join("\n");
}

/** Turns the Premiere tokens into CSS custom properties.
 *  Light is the base, dark applies when the device prefers dark (unless the user picked light),
 *  or when the user picked dark. `data-theme` on <html> carries the user's choice. */
export function tokensToCss(): string {
  const r = tokens.radius;
  const m = tokens.motion;
  return `/* GENERATED from packages/brand/tokens.json by \`pnpm brand:css\`. Do not edit by hand. */
:root {
  color-scheme: light;
${colorVars("light")}
  --radius-sm: ${r.sm}px;
  --radius-md: ${r.md}px;
  --radius-lg: ${r.lg}px;
  --radius-pill: ${r.pill}px;
  --motion-fast: ${m.fast};
  --motion-base: ${m.base};
  --motion-slow: ${m.slow};
  --motion-ease: ${m.ease};
  --touch-min: ${tokens.touch.minTarget}px;
  --max-width: ${tokens.layout.maxWidth}px;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
${colorVars("dark", "    ")}
  }
}

:root[data-theme="dark"] {
  color-scheme: dark;
${colorVars("dark")}
}
`;
}
