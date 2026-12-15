import React from "react";
import type { z } from "zod";
import type { SummaryCardProps } from "@yap/scene-schema";
import { useBeat, usePop, useTheme } from "../context";
import { Icon, IconBadge } from "../primitives";
import { CONTENT } from "../theme";

const Point: React.FC<{ text: string; index: number; count: number }> = ({ text, index, count }) => {
  const t = useTheme();
  const at = useBeat("revealPoint", index, count);
  const p = usePop(at);
  const tick = usePop(at + 6, { damping: 9 });
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 28,
        padding: "22px 0",
        borderTop: index === 0 ? "none" : `3px dashed ${t.line}`,
        opacity: p,
        transform: `translateY(${(1 - p) * 30}px)`,
      }}
    >
      <div style={{ transform: `scale(${tick})` }}>
        <Icon name="CheckCircle" size={84} color={t.accent} />
      </div>
      <div style={{ fontSize: 50, fontWeight: 700, color: t.ink, lineHeight: 1.15 }}>{text}</div>
    </div>
  );
};

export const SummaryCard: React.FC<z.infer<typeof SummaryCardProps>> = ({ points, icon }) => {
  const t = useTheme();
  const card = usePop(0, { damping: 15 });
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
        fontFamily: t.font,
      }}
    >
      <div
        style={{
          position: "relative",
          background: t.surface,
          borderRadius: 48,
          padding: "110px 56px 40px",
          boxShadow: t.shadow,
          transform: `scale(${0.85 + 0.15 * card})`,
          opacity: card,
        }}
      >
        <div style={{ position: "absolute", top: -90, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
          <IconBadge name={icon} size={180} glow={0.4} style={{ border: `8px solid ${t.surface}` }} />
        </div>
        {points.map((pt, i) => (
          <Point key={i} text={pt} index={i} count={points.length} />
        ))}
      </div>
    </div>
  );
};
