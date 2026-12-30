import { z } from "zod";
import { Scene } from "./plan";

export const ThemeName = z.enum(["light", "dark"]);
export type ThemeName = z.infer<typeof ThemeName>;

export const ResolvedCue = z.object({
  /** Frame relative to the scene's start. */
  frame: z.number().int().min(0),
  action: z.string(),
  target: z.number().int().optional(),
});
export type ResolvedCue = z.infer<typeof ResolvedCue>;

export const CaptionWord = z.object({
  text: z.string(),
  startFrame: z.number().int(),
  endFrame: z.number().int(),
});
export const CaptionPhrase = z.object({
  text: z.string(),
  /** Absolute frames in the whole video. */
  startFrame: z.number().int(),
  endFrame: z.number().int(),
  words: z.array(CaptionWord),
});
export type CaptionPhrase = z.infer<typeof CaptionPhrase>;

export const RenderScene = z.object({
  scene: Scene,
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().min(1),
  /** URL (signed link on Lambda, file served by Studio locally) of this scene's voice. */
  audioSrc: z.string().optional(),
  cues: z.array(ResolvedCue),
  /** Cues that had to be moved because their word wasn't found ("cue moved" in the PRD). */
  cueWarnings: z.array(z.string()).default([]),
});
export type RenderScene = z.infer<typeof RenderScene>;

export const RenderInput = z.object({
  title: z.string(),
  fps: z.literal(30),
  width: z.literal(1080),
  height: z.literal(1920),
  theme: ThemeName,
  libraryVersion: z.string(),
  durationInFrames: z.number().int().min(1),
  scenes: z.array(RenderScene).min(1),
  captions: z.array(CaptionPhrase),
  musicSrc: z.string().optional(),
});
export type RenderInput = z.infer<typeof RenderInput>;
