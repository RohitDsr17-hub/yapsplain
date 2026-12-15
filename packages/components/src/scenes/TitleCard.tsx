import React from "react";
import type { z } from "zod";
import type { TitleCardProps } from "@yap/scene-schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useBeat, usePop, useRamp, useTheme } from "../context";
import { IconBadge } from "../primitives";
import { CONTENT, EASE } from "../theme";

export const TitleCard: React.FC<z.infer<typeof TitleCardProps>> = ({ title, subtitle, icon }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const badge = usePop(0, { damping: 11 });
  const subAt = useBeat("showSubtitle", undefined, 2);
  const sub = useRamp(Math.max(subAt, 20), 16);
  const words = title.split(/\s+/);
  const float = Math.sin(frame / 22) * 10;
  return (
    <div
      style={{
        position: "absolute",
        top: CONTENT.top - 200,
        bottom: 1920 - CONTENT.bottom,
        left: CONTENT.left,
        right: 1080 - CONTENT.right,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: t.font,
        textAlign: "center",
      }}
    >
      <div style={{ transform: `scale(${badge}) translateY(${float}px)` }}>
        <IconBadge name={icon} size={300} glow={0.5 + 0.2 * Math.sin(frame / 15)} />
      </div>
      <div style={{ marginTop: 70, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 26px" }}>
        {words.map((w, i) => {
          const p = interpolate(frame, [8 + i * 4, 24 + i * 4], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: EASE,
          });
          return (
            <span
              key={i}
              style={{
                fontSize: 104,
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: -2.5,
                color: i === words.length - 1 || i === words.length - 2 ? t.primary : t.ink,
                opacity: p,
                transform: `translateY(${(1 - p) * 60}px)`,
                display: "inline-block",
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
      {subtitle && (
        <div
          style={{
            marginTop: 40,
            fontSize: 48,
            fontWeight: 600,
            color: t.muted,
            opacity: sub,
            transform: `translateY(${(1 - sub) * 24}px)`,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};
