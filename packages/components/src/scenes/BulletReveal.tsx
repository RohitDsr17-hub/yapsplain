import React from "react";
import type { z } from "zod";
import type { BulletRevealProps } from "@yap/scene-schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useBeat, useHasCue, usePop, useScene, useTheme } from "../context";
import { IconBadge, fitFontSize, wrapLines } from "../primitives";
import { CONTENT } from "../theme";

const WIDTH = CONTENT.right - CONTENT.left;
const HEIGHT = CONTENT.bottom - CONTENT.top;
const gapFor = (count: number) => (count > 4 ? 22 : 36);

/** Badge and text size for one bullet so all bullets fit the content area (no overlap with the headline). */
function bulletLayout(text: string, count: number) {
  const rowH = (HEIGHT - gapFor(count) * (count - 1)) / count;
  const badge = Math.min(124, Math.round(rowH - 44));
  const textW = WIDTH - 26 - badge - 34 - 40;
  const lineH = 1.15;
  // As many lines as fit the row height at the base size, at most 3.
  const maxLines = Math.max(1, Math.min(3, Math.floor((rowH - 40) / (50 * lineH))));
  const size = fitFontSize(text, { width: textW, maxLines, base: 50, min: 34 });
  const lines = wrapLines(text, Math.floor(textW / (size * 0.6)));
  return { badge, size, lines, rowH };
}

const Bullet: React.FC<{ index: number; count: number; text: string; icon: any }> = ({ index, count, text, icon }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { cues } = useScene();
  const at = useBeat("revealBullet", index, count);
  const p = usePop(at);
  const hlAt = useBeat("highlightBullet", index, count);
  const hasHl = useHasCue("highlightBullet", index);
  // Highlight lasts until another bullet is highlighted.
  const nextHl = cues.filter((c) => c.action === "highlightBullet" && c.frame > hlAt).map((c) => c.frame)[0] ?? Infinity;
  const layout = bulletLayout(text, count);
  const hl = hasHl && frame >= hlAt && frame < nextHl ? interpolate(frame, [hlAt, hlAt + 8], [0, 1], { extrapolateRight: "clamp" }) : 0;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 34,
        background: t.surface,
        borderRadius: 36,
        padding: layout.rowH < 170 ? "18px 40px 18px 22px" : "26px 40px 26px 26px",
        maxHeight: layout.rowH,
        boxSizing: "border-box",
        border: `4px solid ${hl > 0 ? t.accent : "transparent"}`,
        boxShadow: t.shadow,
        opacity: p,
        transform: `translateX(${(1 - p) * -120}px) scale(${1 + hl * 0.04})`,
      }}
    >
      <IconBadge name={icon} size={layout.badge} tone={index % 2 ? "accent" : "primary"} style={{ flexShrink: 0 }} />
      <div style={{ fontSize: layout.size, fontWeight: 700, color: t.ink, lineHeight: 1.15 }}>{text}</div>
    </div>
  );
};

export const BulletReveal: React.FC<z.infer<typeof BulletRevealProps>> = ({ bullets }) => {
  const t = useTheme();
  return (
    <div
      style={{
        position: "absolute",
        top: CONTENT.top,
        bottom: 1920 - CONTENT.bottom,
        left: CONTENT.left,
        right: 1080 - CONTENT.right,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: gapFor(bullets.length),
        fontFamily: t.font,
      }}
    >
      {bullets.map((b, i) => (
        <Bullet key={i} index={i} count={bullets.length} text={b.text} icon={b.icon} />
      ))}
    </div>
  );
};
