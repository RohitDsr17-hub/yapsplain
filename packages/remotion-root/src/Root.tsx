import React from "react";
import { Composition } from "remotion";
import { Explainer, LIBRARY_VERSION } from "@yap/components";
import { RenderInput, ScenePlan } from "@yap/scene-schema";
import { buildPreviewInput } from "@yap/timing";
import waterCycle from "./storyboards/water-cycle.json";

const plan = ScenePlan.parse(waterCycle);
const previewLight = buildPreviewInput(plan, { theme: "light", libraryVersion: LIBRARY_VERSION });

export const RemotionRoot: React.FC = () => (
  <>
    {/* The real composition: everything comes from the render input passed as props. */}
    <Composition
      id="Explainer"
      component={Explainer as unknown as React.FC<Record<string, unknown>>}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={previewLight.durationInFrames}
      defaultProps={previewLight as unknown as Record<string, unknown>}
      calculateMetadata={({ props }) => {
        const input = RenderInput.parse(props);
        return { durationInFrames: input.durationInFrames, fps: input.fps, width: input.width, height: input.height };
      }}
    />
  </>
);
