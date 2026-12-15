# Yapsplain.ai

Turn an idea into a narrated 60 to 90 second educational explainer (1080x1920, motion graphics synced to an AI voice).

This is Phase 1 of the build plan: prove the animation and voice sync before building app screens.

## Packages

| Package | What it does |
| --- | --- |
| `packages/scene-schema` | The scene plan (what Gemini writes) and render input (what Remotion reads), in Zod. Component specs: props, cue actions, LLM guide. |
| `packages/timing` | Voice timing to frames: characters to words, cues to frames, scene lengths, captions. |
| `packages/components` | The Remotion component library in the house style (light and dark themes) and the `Explainer` composition. |
| `packages/remotion-root` | Remotion entry point, hand-written storyboards, and the local render script. |

## Commands

```bash
pnpm install
pnpm test                 # schema + timing tests
pnpm typecheck
pnpm studio               # Remotion Studio for live previews
# Silent preview (estimated timing, no voice): stills per scene and/or MP4
pnpm render --plan src/storyboards/water-cycle.json --theme dark --stills --mp4 --out out
```

Set `BROWSER_EXECUTABLE=/path/to/chrome` if Remotion can't download its own headless browser.

Design docs: PRD v1.1 and system design v1 (Claude Docs, linked from the project).
