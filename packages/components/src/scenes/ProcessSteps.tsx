import React from "react";
import type { z } from "zod";
import type { ProcessStepsProps } from "@yap/scene-schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useBeat, usePop, useRamp, useScene, useTheme } from "../context";
import { IconBadge, fitFontSize, wrapLines } from "../primitives";
import { CONTENT } from "../theme";

type Step = z.infer<typeof ProcessStepsProps>["steps"][number];

const WIDTH = CONTENT.right - CONTENT.left;
const HEIGHT = CONTENT.bottom - CONTENT.top;
const arrowH = (count: number) => (count > 4 ? 36 : count > 3 ? 50 : 70);

/** Row height and text sizes so every step (label + detail) fits inside its card and all cards fit the area. */
function stepLayout(step: Step, count: number) {
  const rowH = Math.min(200, (HEIGHT - arrowH(count) * (count - 1)) / count);
  const badge = Math.round(Math.min(rowH - 40, 135));
  const textW = WIDTH - 22 - badge - 30 - 30 - 72 - 36;
  const inner = rowH - 24;
  // One line for the label if it stays readable (40px+); otherwise two lines.
  let label = fitFontSize(step.label, { width: textW, maxLines: 1, base: 52, min: 30 });
  if (label < 40 || !step.detail) {
    const two = fitFontSize(step.label, { width: textW, maxLines: 2, base: 52, min: 30 });
    const roomFor2 = step.detail ? inner - 2 * two * 1.1 - 26 : inner - 2 * two * 1.1;
    if (two > label && roomFor2 >= 0) label = two;
  }
  const labelLines = wrapLines(step.label, Math.floor(textW / (label * 0.6)));
  const room = inner - labelLines * label * 1.1 - 4;
  const detailLines = Math.max(1, Math.min(2, Math.floor(room / (30 * 1.15))));
  const detail = step.detail
    ? Math.min(34, fitFontSize(step.detail, { width: textW, maxLines: detailLines, base: 34, min: 22, charEm: 0.56 }), Math.floor(room / 1.15))
    : 0;
  return { rowH, badge, label, detail };
}

const StepRow: React.FC<{ step: Step; index: number; count: number; last: boolean }> = ({ step, index, count, last }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { cues } = useScene();
  const at = useBeat("revealStep", index, count);
  const nextBeat = useBeat("revealStep", Math.min(index + 1, count - 1), count);
  const nextAt = index + 1 < count ? nextBeat : Infinity;
  const p = usePop(at);
  const arrow = useRamp(Number.isFinite(nextAt) ? nextAt - 10 : 1e6, 12);
  const hlCue = cues.find((c) => c.action === "highlightStep" && c.target === index);
  // The newest step is "active" until the next one arrives; an explicit highlight also activates.
  const active = (frame >= at && frame < nextAt) || (hlCue ? frame >= hlCue.frame && frame < hlCue.frame + 45 : false);
  const glow = active ? 0.6 + 0.2 * Math.sin(frame / 8) : 0;
  const { rowH, badge, label, detail } = stepLayout(step, count);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "stretch" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 30,
          height: rowH,
          background: t.surface,
          borderRadius: 40,
          padding: "0 36px 0 22px",
          boxShadow: t.shadow,
          border: `4px solid ${active ? t.primary : "transparent"}`,
          opacity: p,
          transform: `translateY(${(1 - p) * 50}px) scale(${0.9 + 0.1 * p})`,
        }}
      >
        <IconBadge name={step.icon} size={badge} glow={glow} style={{ flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: label, fontWeight: 800, color: t.ink, lineHeight: 1.1 }}>{step.label}</div>
          {step.detail && (
            <div style={{ fontSize: detail, fontWeight: 600, color: t.muted, marginTop: 4, lineHeight: 1.15 }}>{step.detail}</div>
          )}
        </div>
        <div
          style={{
            width: 72,
            height: 72,
            flexShrink: 0,
            borderRadius: 36,
            background: active ? t.accent : t.accentSoft,
            color: active ? "#fff" : t.accent,
            fontSize: 38,
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {index + 1}
        </div>
      </div>
      {!last && (
        <div style={{ height: arrowH(count), display: "flex", justifyContent: "center" }}>
          <svg width="60" height={arrowH(count)} viewBox="0 0 60 70">
            <line
              x1="30"
              y1="6"
              x2="30"
              y2={6 + 46 * arrow}
              stroke={t.primary}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M14 44 L30 62 L46 44"
              fill="none"
              stroke={t.primary}
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={interpolate(arrow, [0.7, 1], [0, 1], { extrapolateLeft: "clamp" })}
            />
          </svg>
        </div>
      )}
    </div>
  );
};

export const ProcessSteps: React.FC<z.infer<typeof ProcessStepsProps>> = ({ steps }) => {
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
        fontFamily: t.font,
      }}
    >
      {steps.map((s, i) => (
        <StepRow key={i} step={s} index={i} count={steps.length} last={i === steps.length - 1} />
      ))}
    </div>
  );
};
