import React from "react";
import type { z } from "zod";
import type { CycleDiagramProps } from "@yap/scene-schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useBeat, useHasCue, usePop, useRamp, useScene, useTheme } from "../context";
import { IconBadge, fitFontSize } from "../primitives";
import { CONTENT, EASE } from "../theme";

const CX = 540;
const CY = (CONTENT.top + CONTENT.bottom) / 2 + 10;
const R = 320;
const BADGE = 170;

const polar = (deg: number, r = R) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
};

/** SVG arc path from angle a to b (degrees, clockwise) on the main circle. */
const arcPath = (a: number, b: number) => {
  const s = polar(a);
  const e = polar(b);
  const large = b - a > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${R} ${R} 0 ${large} 1 ${e.x} ${e.y}`;
};

export const CycleDiagram: React.FC<z.infer<typeof CycleDiagramProps>> = ({ center, stages }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { cues } = useScene();
  const n = stages.length;
  const step = 360 / n;
  // Gap (degrees) left around each badge so arrows run between badges.
  const gap = ((BADGE / 2 + 22) / (2 * Math.PI * R)) * 360;
  const reveal = stages.map((_, i) => useBeat("revealStage", i, n + 1));
  const loopAt = useBeat("completeLoop", undefined, 1);
  const hasLoop = useHasCue("completeLoop");
  const loopRamp = useRamp(loopAt, 20);
  const loop = hasLoop ? loopRamp : 0;
  const centerP = usePop(4);
  const activeCues = cues.filter((c) => c.action === "activateStage");
  // Which stage is "lit": explicit activate cue wins, otherwise the most recently revealed.
  let lit = -1;
  reveal.forEach((f, i) => {
    if (frame >= f) lit = i;
  });
  for (const c of activeCues) if (frame >= c.frame && c.target !== undefined) lit = c.target;
  // After completeLoop, the light travels around the circle.
  const travel = loop > 0 ? (frame - loopAt) / 22 : -1;
  if (loop > 0) lit = Math.floor(travel) % n;

  return (
    <div style={{ position: "absolute", inset: 0, fontFamily: t.font }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill={t.primary} />
          </marker>
        </defs>
        <circle cx={CX} cy={CY} r={R} fill="none" stroke={t.line} strokeWidth={6} strokeDasharray="4 18" strokeLinecap="round" />
        {stages.map((_, i) => {
          const from = reveal[i];
          const to = reveal[(i + 1) % n];
          // Arrow i -> i+1 draws as the next stage arrives; the closing arrow draws on completeLoop.
          const start = i === n - 1 ? (hasLoop ? loopAt : to + 30) : to - 12;
          const p = interpolate(frame, [start, start + 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: EASE,
          });
          if (frame < from) return null;
          const a = i * step + gap;
          const b = (i + 1) * step - gap;
          const len = ((b - a) / 360) * 2 * Math.PI * R;
          return (
            <path
              key={i}
              d={arcPath(a, b)}
              fill="none"
              stroke={t.primary}
              strokeWidth={12}
              strokeLinecap="round"
              strokeDasharray={len}
              strokeDashoffset={len * (1 - p)}
              markerEnd={p > 0.95 ? "url(#arrowhead)" : undefined}
            />
          );
        })}
        {loop > 0 &&
          (() => {
            const pos = polar((travel * step) % 360);
            return <circle cx={pos.x} cy={pos.y} r={18} fill={t.accent} opacity={loop} />;
          })()}
      </svg>
      {center && (
        <div
          style={{
            position: "absolute",
            left: CX - 170,
            top: CY - 170,
            width: 340,
            height: 340,
            borderRadius: 170,
            background: t.surface,
            boxShadow: t.shadow,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            fontSize: 50,
            fontWeight: 800,
            lineHeight: 1.1,
            color: t.ink,
            padding: 30,
            transform: `scale(${centerP * (1 + loop * 0.04 * Math.sin(frame / 6))})`,
          }}
        >
          {center}
        </div>
      )}
      {stages.map((s, i) => {
        const pos = polar(i * step);
        const p = usePop(reveal[i]);
        const isLit = i === lit;
        const below = pos.y >= CY - 10;
        // Label box: as wide as the space to the nearer frame edge allows, wrapped to 2 lines if needed.
        const boxW = Math.min(360, 2 * (Math.min(pos.x, 1080 - pos.x) - 20));
        const labelSize = fitFontSize(s.label, { width: boxW - 40, maxLines: 2, base: 40, min: 28 });
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: pos.x - boxW / 2,
              top: pos.y - BADGE / 2,
              width: boxW,
              display: "flex",
              flexDirection: below ? "column" : "column-reverse",
              alignItems: "center",
              opacity: p,
              transform: `scale(${p * (isLit ? 1.08 : 1)})`,
              ...(below ? {} : { top: "auto", bottom: 1920 - (pos.y + BADGE / 2) }),
            }}
          >
            <IconBadge name={s.icon} size={BADGE} tone={isLit ? "accent" : "primary"} glow={isLit ? 0.7 : 0} />
            <div
              style={{
                margin: below ? "14px 0 0" : "0 0 14px",
                fontSize: labelSize,
                fontWeight: 800,
                lineHeight: 1.15,
                textAlign: "center",
                maxWidth: boxW,
                boxSizing: "border-box",
                color: isLit ? t.accent : t.ink,
                background: t.surface,
                borderRadius: 20,
                padding: "4px 18px",
                boxShadow: t.shadow,
              }}
            >
              {s.label}
            </div>
          </div>
        );
      })}
    </div>
  );
};
