import React from "react";
import type { z } from "zod";
import type { BulletRevealProps } from "@yap/scene-schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useBeat, useHasCue, usePop, useScene, useTheme } from "../context";
import { IconBadge } from "../primitives";
import { CONTENT } from "../theme";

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
  const hl = hasHl && frame >= hlAt && frame < nextHl ? interpolate(frame, [hlAt, hlAt + 8], [0, 1], { extrapolateRight: "clamp" }) : 0;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 34,
        background: t.surface,
        borderRadius: 36,
        padding: "26px 40px 26px 26px",
        border: `4px solid ${hl > 0 ? t.accent : "transparent"}`,
        boxShadow: t.shadow,
        opacity: p,
        transform: `translateX(${(1 - p) * -120}px) scale(${1 + hl * 0.04})`,
      }}
    >
      <IconBadge name={icon} size={124} tone={index % 2 ? "accent" : "primary"} />
      <div style={{ fontSize: 50, fontWeight: 700, color: t.ink, lineHeight: 1.15 }}>{text}</div>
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
        gap: bullets.length > 4 ? 26 : 40,
        fontFamily: t.font,
      }}
    >
      {bullets.map((b, i) => (
        <Bullet key={i} index={i} count={bullets.length} text={b.text} icon={b.icon} />
      ))}
    </div>
  );
};
