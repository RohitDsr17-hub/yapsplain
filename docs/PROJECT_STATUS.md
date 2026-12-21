# Yapsplain.ai: Project Status

This file is the **source of truth** for what has been built. Every pull request that adds or changes a feature also updates this file, so the PR itself is the proof. If it is not marked Done here on `main`, it is not built.

Last updated: 21 Dec 2026 (F06 App shell, F07 live website)

**Run the app:** on gR's Mac at http://localhost:3000 (`cd ~/Documents/yapsplain && git pull && pnpm dev`). No cloud hosting yet; gR decided against Vercel on 21 Dec 2026.

## How we work

1. The project is split into small features (below). We build **one feature at a time**, in order.
2. Each feature gets its own branch and pull request.
3. That pull request updates this file: the feature's status, what was built, and how it was checked.
4. A feature counts as **Done** only once its pull request is merged into `main`. Because this file changes inside the same PR, `main` always tells the truth.
5. Automatic checks (tests, type checks, web build) run on every pull request.

Status key: ✅ Done · 🔍 In review (PR open) · 🚧 Building · ⏳ Not started · 🙋 Needs something from gR first

## Summary

| Phase | Done | Total |
|---|---|---|
| 1. Video engine | 3 | 4 |
| 2. Web app foundations | 3 | 7 |
| 3. Create a video | 0 | 11 |
| 4. Library and home | 0 | 3 |
| 5. Publishing | 0 | 5 |
| 6. Polish | 0 | 3 |
| **All** | **6** | **33** |

## Features

### Phase 1. Video engine (turn a plan into a video)

| # | Feature | Status | Proof |
|---|---|---|---|
| F01 | Scene plan format and voice timing maths | ✅ Done | commit `aacb5a3` |
| F02 | Animation library: 8 scene types, light and dark, local render | ✅ Done | commit `aacb5a3`, `d7db2af` |
| F03 | AI storyboard (Gemini) and AI voice (ElevenLabs), idea-to-video script | ✅ Done | commit `2f4e3b8`; test video "Why do we have day and night?" (66 s) |
| F04 | Survive busy AI servers and Gemini's schema limits | 🔍 In review | PR #1 |

### Phase 2. Web app foundations

| # | Feature | Status | Proof |
|---|---|---|---|
| F05 | App scaffold: Next.js web app, Premiere brand colours and fonts, light/dark theme, health check, automatic checks | ✅ Done | PR #2 |
| F06 | App shell: sidebar and top bar on laptop, bottom tab bar on phone, empty page for each section | ✅ Done | PR #3 |
| F07 | Run the app on gR's Mac (localhost); own server with a public IP later | ✅ Done (localhost) | http://localhost:3000 on gR's Mac |
| F08 | Database connection (MongoDB Atlas) | 🙋 Needs gR's Atlas account | |
| F09 | Sign in with Google, invite-only | 🙋 Needs a Google sign-in app | |
| F10 | Private workspace per user (nobody sees anyone else's data) | ⏳ Not started | |
| F11 | Admin Team screen: invite, remove, per-user limits | ⏳ Not started | |

### Phase 3. Create a video (Idea, Review storyboard, Generate)

| # | Feature | Status | Proof |
|---|---|---|---|
| F12 | New idea screen (type your idea) | ⏳ Not started | |
| F13 | Speak your idea (speech to text) | ⏳ Not started | |
| F14 | Background jobs (Inngest), so long steps run safely | ⏳ Not started | |
| F15 | Storyboard generation, with a "Still planning" screen | ⏳ Not started | |
| F16 | Review storyboard: approve, edit, ask AI for changes | ⏳ Not started | |
| F17 | Voice picker (Sarah, George for now) | ⏳ Not started | |
| F18 | Voiceover and captions step | ⏳ Not started | |
| F19 | File storage (Cloudflare R2) | 🙋 Needs gR's Cloudflare account | |
| F20 | Cloud rendering (Remotion Lambda on AWS) | 🙋 Needs gR's AWS account | |
| F21 | Render queue: fair turns, limits, stuck-render checks | ⏳ Not started | |
| F22 | Watch and download the finished video | ⏳ Not started | |

### Phase 4. Library and home

| # | Feature | Status | Proof |
|---|---|---|---|
| F23 | Explainers library: list, search, delete | ⏳ Not started | |
| F24 | Home dashboard | ⏳ Not started | |
| F25 | Settings: theme, default voice | ⏳ Not started | |

### Phase 5. Publishing (built last)

| # | Feature | Status | Proof |
|---|---|---|---|
| F26 | Connect Instagram accounts | 🙋 Needs a Meta developer app | |
| F27 | Publish to Instagram | ⏳ Not started | |
| F28 | Connect YouTube channels | 🙋 Needs a Google Cloud project with YouTube API | |
| F29 | Publish to YouTube Shorts | ⏳ Not started | |
| F30 | Schedule posts and Calendar | ⏳ Not started | |

### Phase 6. Polish

| # | Feature | Status | Proof |
|---|---|---|---|
| F31 | Loading, empty and error states on every screen | ⏳ Not started | |
| F32 | Usage limits and cost guardrails | ⏳ Not started | |
| F33 | Phone polish and native-app readiness pass | ⏳ Not started | |

## What each finished feature delivered

### F07 Run the app locally (21 Dec 2026)

**In plain words:** the app runs on gR's Mac at http://localhost:3000 (and on the same Wi-Fi at the Mac's local address, port 3000). We briefly put it on Vercel, but gR prefers to host it ourselves, so Vercel is not used. A server with a public IP comes later, when others need to use the app.

How to run it: `cd ~/Documents/yapsplain && git pull && pnpm dev`. Stop it with `pkill -f "next dev"`.

How it was checked: on gR's Mac, the home page, `/calendar`, `/settings` and `/api/health` all load.

### F06 App shell (PR #3, 21 Dec 2026)

**In plain words:** the app now has its frame and you can move around it. On a laptop there is a sidebar (Home, Explainers, Calendar, Settings, Team) and a top bar with search, a New video button, theme, notifications and profile. On a phone there is a bottom tab bar (Home, Explainers, a big orange Create button, Calendar, Profile), like a native app. Every section has its own page, with a note saying which feature will fill it.

What was added
- One navigation list (`apps/web/lib/nav.ts`) that drives both the sidebar and the phone tab bar, so they never disagree. The native apps can copy it later.
- Pages: Home `/`, Explainers `/explainers`, New video `/create`, Calendar `/calendar`, Settings `/settings`, Team `/team`, plus a "page not found" screen.
- Phosphor icons: outline normally, filled orange for the section you're on.
- Theme button is now an icon (Match device, Light, Dark) in the laptop top bar and on Settings.
- Phone details: 44 px touch targets, tab bar clears the iPhone home indicator, content never hides under it.

Not real yet (comes later): search, notifications and profile are buttons with nothing behind them; Team will be admin-only after sign-in (F09, F11).

How it was checked
- `pnpm test`: 13 tests pass, including new ones for which tab is highlighted.
- `pnpm typecheck` and `pnpm build:web` pass.
- Opened every page in a browser at laptop and iPhone sizes, light and dark. Tapping Calendar in the phone tab bar opens `/calendar` and highlights it. An unknown address shows the 404 page.
- Screenshots: `previews/app/f06-shell-desktop-dark.png`, `previews/app/f06-shell-phone-light.png` in project files.

### F05 App scaffold (PR #2, 21 Dec 2026)

**In plain words:** the empty shell of the website now exists. It runs, it uses the chosen Premiere look (Anton headlines, Geist text, orange and teal), it switches between light and dark, and it works on phone and laptop. There are no real screens yet; the home page is a placeholder.

What was added
- `apps/web`: the Next.js 16 web app (React 19, Tailwind CSS 4).
- `packages/brand`: the Premiere design tokens (`tokens.json`, copied from the brand guidelines). The web app's colours are generated from this one file with `pnpm brand:css`, so the future iPhone and Android apps can reuse the same values.
- Light and dark theme: follows the device by default, a Theme button overrides it, the choice is remembered, and there is no flash on load.
- `/api/health`: a simple "the app is alive" check.
- Automatic checks on every pull request: tests, type checks and a full web build.

How it was checked
- `pnpm test`: 9 tests pass, including a new one that fails if the colours in the app drift from `tokens.json`.
- `pnpm typecheck` and `pnpm build:web` pass.
- Opened the app in a real browser at laptop and phone sizes, in light and dark. The Theme button switches to dark and the choice survives a reload. `/api/health` answers `{"ok": true}`.
- Screenshots: `previews/app/f05-scaffold-desktop-dark.png`, `previews/app/f05-scaffold-phone-light.png` in project files.

## Accounts and keys gR will need to set up (when we reach them)

| For | What | Needed by |
|---|---|---|
| Database | MongoDB Atlas account, free M0 cluster | F08 |
| Sign in | Google Cloud OAuth client | F09 |
| Video files | Cloudflare R2 bucket | F19 |
| Rendering | AWS account with a budget alert | F20 |
| Instagram | Meta developer app (stays in dev mode) | F26 |
| YouTube | YouTube Data API project, plus audit request | F28 |

Already set up: Gemini API key, ElevenLabs API key (free plan), the app runs locally on gR's Mac.

## Decisions log

- 21 Dec 2026: build one small feature per pull request; this file is updated in every PR and is the source of truth.
- 21 Dec 2026: no Vercel. Test on localhost (gR's Mac); self-host on our own server with a public IP later.
- 21 Dec 2026: Premiere is the app's brand (see `packages/brand/tokens.json`). Videos keep their own look.
