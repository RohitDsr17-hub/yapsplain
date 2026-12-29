import React from "react";
import * as Phosphor from "@phosphor-icons/react";
import type { CaptionPhrase, IconName } from "@yap/scene-schema";
import { AbsoluteFill, interpolate, random, useCurrentFrame } from "remotion";
import { useRamp, useTheme } from "./context";
import { CAPTIONS, EASE, FRAME, HEADLINE } from "./theme";

type Tone = "primary" | "accent" | "neutral";

export const Icon: React.FC<{ name: IconName; size: number; color: string }> = ({ name, size, color }) => {
  const C = (Phosphor as unknown as Record<string, React.FC<{ size: number; color: string; weight: string }>>)[name];
  if (!C) return null;
  return <C size={size} color={color} weight="fill" />;
};

/** The house icon: a duotone icon in a soft round badge. */
export const IconBadge: React.FC<{
  name: IconName;
  size: number;
  tone?: Tone;
  glow?: number;
  style?: React.CSSProperties;
}> = ({ name, size, tone = "primary", glow = 0, style }) => {
  const t = useTheme();
  const fg = tone === "accent" ? t.accent : tone === "neutral" ? t.ink : t.primary;
  const bg = tone === "accent" ? t.accentSoft : tone === "neutral" ? t.bgDeep : t.primarySoft;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        background: bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: glow > 0 ? `0 0 0 ${Math.round(10 * glow)}px ${fg}33, 0 0 ${Math.round(60 * glow)}px ${fg}66` : undefined,
        flexShrink: 0,
        ...style,
      }}
    >
      <Icon name={name} size={size * 0.58} color={fg} />
    </div>
  );
};

/** Kinetic headline: words rise in one after another, then an accent bar draws under them. */
export const Headline: React.FC<{ text: string }> = ({ text }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const words = text.split(/\s+/).filter(Boolean);
  const bar = useRamp(6 + words.length * 3, 16);
  return (
    <div
      style={{
        position: "absolute",
        top: HEADLINE.top,
        left: 80,
        right: 80,
        height: HEADLINE.height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: t.font,
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 20px" }}>
        {words.map((w, i) => {
          const p = interpolate(frame, [i * 3, i * 3 + 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: EASE,
          });
          return (
            <span
              key={i}
              style={{
                fontSize: 74,
                fontWeight: 800,
                color: t.ink,
                letterSpacing: -1.5,
                lineHeight: 1.1,
                opacity: p,
                transform: `translateY(${(1 - p) * 40}px)`,
                display: "inline-block",
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
      <div
        style={{
          marginTop: 18,
          height: 10,
          width: 160,
          borderRadius: 5,
          background: t.accent,
          transform: `scaleX(${bar})`,
        }}
      />
    </div>
  );
};

/** Soft drifting shapes and a dot grid. Deterministic: depends only on the frame. */
export const Background: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  // Soft blobs as radial gradients (a blur filter is far too slow to render per frame).
  const blobs = [0, 1, 2].map((i) => {
    const x = 200 + random(`bx${i}`) * 700 + Math.sin(frame / 90 + i * 2) * 60;
    const y = 300 + random(`by${i}`) * 1200 + Math.cos(frame / 110 + i) * 70;
    const r = 420 + random(`br${i}`) * 260;
    const c = i === 1 ? t.accentSoft : t.primarySoft;
    return `radial-gradient(circle ${r}px at ${x.toFixed(0)}px ${y.toFixed(0)}px, ${c}${t.name === "light" ? "cc" : "99"} 0%, ${c}00 100%)`;
  });
  return (
    <AbsoluteFill style={{ background: [...blobs, `linear-gradient(180deg, ${t.bg} 0%, ${t.bgDeep} 100%)`].join(", ") }}>
      <svg width={FRAME.width} height={FRAME.height} style={{ position: "absolute", opacity: 0.35 }}>
        <defs>
          <pattern id="dots" width="48" height="48" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="2" fill={t.line} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dots)" />
      </svg>
    </AbsoluteFill>
  );
};

/** Bottom captions: one phrase at a time, the spoken word highlighted. */
export const Captions: React.FC<{ phrases: CaptionPhrase[] }> = ({ phrases }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const phrase = phrases.find((p) => frame >= p.startFrame && frame < p.endFrame);
  if (!phrase) return null;
  const inP = interpolate(frame, [phrase.startFrame, phrase.startFrame + 5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        top: CAPTIONS.top,
        height: CAPTIONS.bottom - CAPTIONS.top,
        left: 110,
        right: 150,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: t.font,
      }}
    >
      <div
        style={{
          background: t.captionBg,
          borderRadius: 28,
          padding: "18px 30px",
          textAlign: "center",
          opacity: inP,
          transform: `translateY(${(1 - inP) * 12}px)`,
          lineHeight: 1.25,
        }}
      >
        {phrase.words.map((w, i) => {
          const active = frame >= w.startFrame && frame < (phrase.words[i + 1]?.startFrame ?? phrase.endFrame);
          return (
            <span
              key={i}
              style={{
                fontSize: 52,
                fontWeight: 700,
                color: active ? t.accent : t.captionInk,
                margin: "0 9px",
                display: "inline-block",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** A rounded label chip. */
/** How many lines `text` wraps to at `charsPerLine` (greedy by words; a long word takes its own lines). */
export function wrapLines(text: string, charsPerLine: number): number {
  const max = Math.max(1, charsPerLine);
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const len = word.length;
    if (used === 0) {
      lines += Math.floor((len - 1) / max);
      used = ((len - 1) % max) + 1;
    } else if (used + 1 + len <= max) {
      used += 1 + len;
    } else {
      lines += 1 + Math.floor((len - 1) / max);
      used = ((len - 1) % max) + 1;
    }
  }
  return lines;
}

/** Largest font size (from `base` down to `min`) at which `text` fits `width` px in `maxLines`
 *  lines. Character width is estimated from the font size (Poppins bold is about 0.6 em wide),
 *  so text never runs off the frame however close it is to the schema's length limits. */
export function fitFontSize(
  text: string,
  { width, maxLines, base, min, charEm = 0.6 }: { width: number; maxLines: number; base: number; min: number; charEm?: number },
): number {
  for (let size = base; size > min; size -= 1) {
    if (wrapLines(text, Math.floor(width / (size * charEm))) <= maxLines) return size;
  }
  return min;
}

export const Chip: React.FC<{
  text: string;
  icon?: IconName;
  tone?: Tone;
  style?: React.CSSProperties;
  size?: number;
  /** When set, the chip wraps to at most 2 lines inside this width and shrinks its text to fit. */
  maxWidth?: number;
}> = ({ text, icon, tone = "neutral", style, size: baseSize = 40, maxWidth }) => {
  const t = useTheme();
  const padX = icon ? 14 + 30 + 14 : 60;
  const size = maxWidth
    ? fitFontSize(text, { width: maxWidth - padX - (icon ? baseSize * 1.6 : 0) - 6, maxLines: 2, base: baseSize, min: Math.round(baseSize * 0.7) })
    : baseSize;
  const wraps = !!maxWidth && wrapLines(text, Math.floor((maxWidth - padX - (icon ? size * 1.6 : 0) - 6) / (size * 0.6))) > 1;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        background: t.surface,
        border: `3px solid ${tone === "accent" ? t.accent : tone === "primary" ? t.primary : t.line}`,
        borderRadius: wraps ? 32 : 999,
        padding: icon ? "12px 30px 12px 14px" : "14px 30px",
        maxWidth,
        boxSizing: "border-box",
        lineHeight: 1.15,
        boxShadow: t.shadow,
        fontFamily: t.font,
        fontSize: size,
        fontWeight: 700,
        color: t.ink,
        whiteSpace: maxWidth ? "normal" : "nowrap",
        ...style,
      }}
    >
      {icon && <IconBadge name={icon} size={size * 1.6} tone={tone === "neutral" ? "primary" : tone} style={{ flexShrink: 0 }} />}
      <span>{text}</span>
    </div>
  );
};
