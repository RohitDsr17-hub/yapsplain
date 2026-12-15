import React from "react";
import type { z } from "zod";
import type { LabeledDiagramProps } from "@yap/scene-schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useBeat, usePop, useTheme } from "../context";
import { Chip, IconBadge } from "../primitives";
import { CONTENT, EASE } from "../theme";

const CX = 540;
const CY = (CONTENT.top + CONTENT.bottom) / 2 + 30;
const SUBJECT = 360;

/** Where each label chip sits (its centre) relative to the subject. */
const SPOTS = {
  topLeft: { x: 290, y: CY - 360 },
  topRight: { x: 790, y: CY - 360 },
  left: { x: 230, y: CY },
  right: { x: 850, y: CY },
  bottomLeft: { x: 290, y: CY + 360 },
  bottomRight: { x: 790, y: CY + 360 },
} as const;

export const LabeledDiagram: React.FC<z.infer<typeof LabeledDiagramProps>> = ({ subject, labels }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const subj = usePop(0, { damping: 12 });
  const reveal = labels.map((_, i) => useBeat("revealLabel", i, labels.length));
  return (
    <div style={{ position: "absolute", inset: 0, fontFamily: t.font }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {labels.map((l, i) => {
          const spot = SPOTS[l.position];
          const dx = spot.x - CX;
          const dy = spot.y - CY;
          const d = Math.hypot(dx, dy);
          const sx = CX + (dx / d) * (SUBJECT / 2 + 16);
          const sy = CY + (dy / d) * (SUBJECT / 2 + 16);
          const ex = spot.x - (dx / d) * 70;
          const ey = spot.y - (dy / d) * 50;
          const p = interpolate(frame, [reveal[i], reveal[i] + 12], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: EASE,
          });
          return (
            <g key={i} opacity={p > 0 ? 1 : 0}>
              <line x1={sx} y1={sy} x2={sx + (ex - sx) * p} y2={sy + (ey - sy) * p} stroke={t.accent} strokeWidth={7} strokeLinecap="round" strokeDasharray="2 16" />
              <circle cx={sx} cy={sy} r={12 * p} fill={t.accent} />
            </g>
          );
        })}
      </svg>
      <div
        style={{
          position: "absolute",
          left: CX - SUBJECT / 2,
          top: CY - SUBJECT / 2 - 30,
          width: SUBJECT,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: `scale(${subj})`,
        }}
      >
        <IconBadge name={subject.icon} size={SUBJECT} glow={0.35} />
        <div style={{ marginTop: 16, fontSize: 46, fontWeight: 800, color: t.ink, whiteSpace: "nowrap" }}>{subject.label}</div>
      </div>
      {labels.map((l, i) => {
        const spot = SPOTS[l.position];
        const p = usePop(reveal[i] + 6);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: spot.x - 300,
              width: 600,
              top: spot.y - 50,
              display: "flex",
              justifyContent: "center",
              opacity: p,
              transform: `scale(${0.6 + 0.4 * p})`,
            }}
          >
            <Chip text={l.text} icon={l.icon} tone="accent" size={44} />
          </div>
        );
      })}
    </div>
  );
};
