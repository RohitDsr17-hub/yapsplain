# Yapsplain.ai

Turn an idea into a narrated 60 to 90 second educational explainer (1080x1920, motion graphics synced to an AI voice).

**What's built so far:** see [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md), the source of truth. Every feature PR updates it.

## Packages

| Package | What it does |
| --- | --- |
| `apps/web` | The Next.js web app (the dashboard). |
| `packages/db` | MongoDB connection, collection shapes and setup (`pnpm db:setup`). |
| `deploy/` | Docker Compose, Caddy (HTTPS) and scripts for our own AWS server. See `docs/PROJECT_STATUS.md`. |
| `packages/brand` | Premiere design tokens. `pnpm brand:css` regenerates the web app's colours from `tokens.json`. |
| `packages/scene-schema` | The scene plan (what Gemini writes) and render input (what Remotion reads), in Zod. Component specs: props, cue actions, LLM guide. |
| `packages/timing` | Voice timing to frames: characters to words, cues to frames, scene lengths, captions. |
| `packages/components` | The Remotion component library in the house style (light and dark themes) and the `Explainer` composition. |
| `packages/remotion-root` | Remotion entry point, hand-written storyboards, and the local render script. |

## Commands

```bash
pnpm install
docker run -d -p 27017:27017 mongo:8   # local database
MONGODB_URI=mongodb://localhost:27017 pnpm dev   # web app at http://localhost:3000
pnpm build:web
pnpm test                 # schema + timing tests
pnpm typecheck
pnpm studio               # Remotion Studio for live previews
# Silent preview (estimated timing, no voice): stills per scene and/or MP4
pnpm render --plan src/storyboards/water-cycle.json --theme dark --stills --mp4 --out out
```

Set `BROWSER_EXECUTABLE=/path/to/chrome` if Remotion can't download its own headless browser.

Design docs: PRD v1.1 and system design v1 (Claude Docs, linked from the project).
