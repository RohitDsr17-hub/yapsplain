import React, { createContext, useContext } from "react";
import type { ResolvedCue } from "@yap/scene-schema";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, THEMES, type Theme } from "./theme";

export const ThemeContext = createContext<Theme>(THEMES.light);
export const useTheme = () => useContext(ThemeContext);

export interface SceneTiming {
  cues: ResolvedCue[];
  durationInFrames: number;
}
export const SceneContext = createContext<SceneTiming>({ cues: [], durationInFrames: 150 });
export const useScene = () => useContext(SceneContext);

/**
 * Frame at which a beat starts. Uses its cue if there is one; otherwise the beat gets an
 * even share of the scene so a missing cue never leaves a blank frame (design doc rule).
 */
export function useBeat(action: string, target?: number, count = 1): number {
  const { cues, durationInFrames } = useScene();
  const hit = cues.find((c) => c.action === action && (target === undefined || c.target === undefined || c.target === target));
  if (hit) return hit.frame;
  const i = target ?? 0;
  const lead = Math.min(18, durationInFrames * 0.1);
  const span = durationInFrames * 0.7;
  return Math.round(lead + (span * i) / Math.max(1, count));
}

/** Whether a cue exists at all for this action (used to decide default states). */
export function useHasCue(action: string, target?: number) {
  const { cues } = useScene();
  return cues.some((c) => c.action === action && (target === undefined || c.target === target));
}

/** 0 to 1 spring that starts at `start`. */
export function usePop(start: number, opts: { damping?: number; durationInFrames?: number } = {}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: frame - start,
    fps,
    config: { damping: opts.damping ?? 14, mass: 0.8, stiffness: 140 },
    durationInFrames: opts.durationInFrames,
  });
}

/** 0 to 1 eased ramp from `start` over `len` frames. */
export function useRamp(start: number, len = 14) {
  const frame = useCurrentFrame();
  return interpolate(frame, [start, start + len], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE,
  });
}

export const Center: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", ...style }}>{children}</div>
);
