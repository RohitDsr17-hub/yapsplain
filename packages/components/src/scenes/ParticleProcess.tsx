import React from "react";
import type { z } from "zod";
import type { ParticleProcessProps } from "@yap/scene-schema";
import { interpolate, random, useCurrentFrame } from "remotion";
import { useBeat, useHasCue, usePop, useRamp, useScene, useTheme } from "../context";
import { Chip, IconBadge } from "../primitives";
import { CONTENT } from "../theme";

type Props = z.infer<typeof ParticleProcessProps>;

const BADGE = 230;
const SPEED_UP = 2.3;
const SPACING = 2.2; // τ-frames between particles
const TRAVEL = 52; // τ-frames for one particle to cross

const DROP = "M0,-1 C0.55,-0.25 0.72,0.2 0.72,0.42 A0.72,0.72 0 1 1 -0.72,0.42 C-0.72,0.2 -0.55,-0.25 0,-1Z";

const ends = (direction: Props["direction"]) => {
  const midY = (CONTENT.top + CONTENT.bottom) / 2;
  const top = { x: 540, y: CONTENT.top + BADGE / 2 + 70 };
  const bottom = { x: 540, y: CONTENT.bottom - BADGE / 2 - 60 };
  if (direction === "up") return { from: bottom, to: top };
  if (direction === "down") return { from: top, to: bottom };
  return { from: { x: 220, y: midY }, to: { x: 860, y: midY } };
};

export const ParticleProcess: React.FC<Props> = ({ from, to, particle, direction, particleLabel }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { durationInFrames } = useScene();
  const start = useBeat("start", undefined, 1);
  const hasSpeed = useHasCue("speedUp");
  const speedAt = useBeat("speedUp", undefined, 1);
  const hasArrive = useHasCue("arrive");
  const arriveBeat = useBeat("arrive", undefined, 1);
  const arriveAt = hasArrive ? arriveBeat : Math.round(durationInFrames * 0.6);
  const hasLabel = useHasCue("showLabel");
  const labelBeat = useBeat("showLabel", undefined, 1);
  const labelAt = hasLabel ? labelBeat : Math.round(durationInFrames * 0.35);

  const fromP = usePop(0, { damping: 13 });
  const toP = usePop(6, { damping: 13 });
  const arrive = useRamp(arriveAt, 12);
  const labelP = usePop(labelAt);

  const { from: A, to: B } = ends(direction);
  const vertical = direction !== "right";
  const tau = Math.max(0, frame - start) + (hasSpeed ? (SPEED_UP - 1) * Math.max(0, frame - speedAt) : 0);

  const parts: React.ReactNode[] = [];
  const first = Math.max(0, Math.floor((tau - TRAVEL) / SPACING));
  const last = Math.floor(tau / SPACING);
  for (let i = first; i <= last; i++) {
    const age = tau - i * SPACING;
    if (age < 0 || age > TRAVEL) continue;
    const p = age / TRAVEL;
    const lane = (random(`lane${i}`) - 0.5) * 300;
    const wob = Math.sin(age / 6 + random(`ph${i}`) * 6) * (particle === "vapour" || particle === "heat" ? 26 : 8);
    const gap = BADGE / 2 + 10;
    const along = vertical
      ? A.y + Math.sign(B.y - A.y) * (gap + p * (Math.abs(B.y - A.y) - 2 * gap))
      : A.x + gap + p * (B.x - A.x - 2 * gap);
    const across = lane * Math.sin(Math.PI * Math.min(1, p * 1.15)) + wob;
    const x = vertical ? A.x + across : along;
    const y = vertical ? along : A.y + across * 0.7;
    const fade = interpolate(p, [0, 0.12, 0.85, 1], [0, 1, 1, 0]);
    const size = 14 + random(`s${i}`) * 14;
    const key = `p${i}`;
    if (particle === "water") {
      parts.push(
        <path key={key} d={DROP} fill={t.primary} opacity={fade} transform={`translate(${x},${y}) scale(${size}) rotate(${direction === "right" ? 90 : 0})`} />,
      );
    } else if (particle === "vapour") {
      parts.push(<circle key={key} cx={x} cy={y} r={size * (0.7 + p)} fill={t.primary} opacity={fade * (0.55 - p * 0.3)} />);
    } else if (particle === "heat") {
      parts.push(
        <path
          key={key}
          d={`M ${x - 18} ${y} q 9 -14 18 0 t 18 0`}
          stroke={t.accent}
          strokeWidth={7}
          fill="none"
          strokeLinecap="round"
          opacity={fade}
        />,
      );
    } else if (particle === "energy") {
      parts.push(<circle key={key} cx={x} cy={y} r={size * 0.6} fill={t.accent} opacity={fade} style={{ filter: `drop-shadow(0 0 10px ${t.accent})` }} />);
    } else {
      parts.push(<circle key={key} cx={x} cy={y} r={size * 0.55} fill={particle === "gas" ? t.muted : t.primary} opacity={fade * 0.8} />);
    }
  }

  const badge = (end: { label: string; icon: any }, pos: { x: number; y: number }, pop: number, isTo: boolean) => {
    const labelBelow = !vertical || pos.y > 900;
    return (
      <div
        style={{
          position: "absolute",
          left: pos.x - 200,
          width: 400,
          top: labelBelow ? pos.y - BADGE / 2 : pos.y - BADGE / 2 - 80,
          display: "flex",
          flexDirection: labelBelow ? "column" : "column-reverse",
          alignItems: "center",
          transform: `scale(${pop * (isTo ? 1 + 0.08 * arrive * Math.abs(Math.sin((frame - arriveAt) / 7)) : 1)})`,
        }}
      >
        <IconBadge name={end.icon} size={BADGE} tone={isTo && arrive > 0.5 ? "accent" : "primary"} glow={isTo ? arrive * 0.8 : 0.2} />
        <div style={{ margin: labelBelow ? "14px 0 0" : "0 0 14px", fontSize: 46, fontWeight: 800, color: t.ink }}>{end.label}</div>
      </div>
    );
  };

  const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  return (
    <div style={{ position: "absolute", inset: 0, fontFamily: t.font }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {parts}
      </svg>
      {badge(from, A, fromP, false)}
      {badge(to, B, toP, true)}
      {particleLabel && (
        <div
          style={{
            position: "absolute",
            left: vertical ? mid.x + 60 : mid.x - 300,
            width: vertical ? 1080 - 30 - (mid.x + 60) : 600,
            top: vertical ? mid.y - 45 : mid.y + 190,
            display: "flex",
            justifyContent: vertical ? "flex-start" : "center",
            opacity: labelP,
            transform: `translateX(${(1 - labelP) * 40}px)`,
          }}
        >
          <Chip text={particleLabel} tone="primary" size={38} maxWidth={vertical ? 1080 - 30 - (mid.x + 60) : 600} />
        </div>
      )}
    </div>
  );
};
