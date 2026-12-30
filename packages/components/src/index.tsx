import React from "react";
import { COMPONENT_SPECS, type ComponentSpec, type RenderInput, type RenderScene } from "@yap/scene-schema";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/** Signed URLs (Lambda) pass through; bare names are files in the bundle's public folder (local). */
const src = (s: string) => (/^(https?:|data:|blob:)/.test(s) ? s : staticFile(s));
import { SceneContext, ThemeContext } from "./context";
import { Background, Captions, Headline } from "./primitives";
import { THEMES } from "./theme";
import { BulletReveal } from "./scenes/BulletReveal";
import { CycleDiagram } from "./scenes/CycleDiagram";
import { KeywordHighlight } from "./scenes/KeywordHighlight";
import { LabeledDiagram } from "./scenes/LabeledDiagram";
import { ParticleProcess } from "./scenes/ParticleProcess";
import { ProcessSteps } from "./scenes/ProcessSteps";
import { SummaryCard } from "./scenes/SummaryCard";
import { TitleCard } from "./scenes/TitleCard";

export { LIBRARY_VERSION } from "./version";

const VIEWS: Record<string, React.FC<any>> = {
  TitleCard,
  BulletReveal,
  KeywordHighlight,
  ProcessSteps,
  CycleDiagram,
  LabeledDiagram,
  ParticleProcess,
  SummaryCard,
};

/** The registry: each spec (from @yap/scene-schema) paired with how it draws. */
export const REGISTRY: (ComponentSpec<any> & { Component: React.FC<any> })[] = COMPONENT_SPECS.map((s) => ({
  ...(s as ComponentSpec<any>),
  Component: VIEWS[s.name],
}));

const ENTER = 12;
const EXIT = 8;

/** One scene: headline + component, easing in and out. */
const SceneView: React.FC<{ rs: RenderScene; isLast: boolean }> = ({ rs, isLast }) => {
  const frame = useCurrentFrame();
  const View = VIEWS[rs.scene.component];
  const d = rs.durationInFrames;
  const inP = interpolate(frame, [0, ENTER], [0, 1], { extrapolateRight: "clamp" });
  const outP = isLast ? 1 : interpolate(frame, [d - EXIT, d], [1, 0], { extrapolateLeft: "clamp" });
  return (
    <SceneContext.Provider value={{ cues: rs.cues, durationInFrames: d }}>
      <AbsoluteFill style={{ opacity: Math.min(inP, outP), transform: `translateY(${(1 - inP) * 30 + (1 - outP) * -30}px)` }}>
        {rs.scene.onScreenText && <Headline text={rs.scene.onScreenText} />}
        {View ? <View {...(rs.scene.props as object)} /> : null}
      </AbsoluteFill>
      {rs.audioSrc && <Audio src={src(rs.audioSrc)} />}
    </SceneContext.Provider>
  );
};

/** The whole explainer video. Reads only the render input. */
export const Explainer: React.FC<RenderInput> = (input) => {
  const theme = THEMES[input.theme];
  const { durationInFrames } = useVideoConfig();
  return (
    <ThemeContext.Provider value={theme}>
      <AbsoluteFill style={{ fontFamily: theme.font }}>
        <Background />
        {input.scenes.map((rs, i) => (
          <Sequence key={rs.scene.id} from={rs.startFrame} durationInFrames={rs.durationInFrames} name={`${i + 1}. ${rs.scene.component}`}>
            <SceneView rs={rs} isLast={i === input.scenes.length - 1} />
          </Sequence>
        ))}
        <Captions phrases={input.captions} />
        {input.musicSrc && (
          <Audio
            src={src(input.musicSrc)}
            volume={(f) => 0.12 * Math.min(1, f / 30, (durationInFrames - f) / 45)}
          />
        )}
      </AbsoluteFill>
    </ThemeContext.Provider>
  );
};

export { THEMES } from "./theme";
