# Yapsplain.ai: Project Status

This file is the **source of truth** for what has been built. Every pull request that adds or changes a feature also updates this file, so the PR itself is the proof. If it is not marked Done here on `main`, it is not built.

Last updated: 30 Dec 2026 (F08 Database, F07 own server setup, Daily Picks and paid plans added to the plan)

**Production:** our own AWS server (Mumbai) running Docker, HTTPS by Caddy, database on a MongoDB Atlas cluster. Everything is built; it goes live as soon as gR creates the AWS and Atlas accounts (see "Accounts" below). Every merge to `main` then deploys automatically.

**Run it on a laptop:** `docker run -d -p 27017:27017 mongo:8`, then `MONGODB_URI=mongodb://localhost:27017 pnpm dev` and open http://localhost:3000. Health check: http://localhost:3000/api/health.

## How we work

1. The project is split into small features (below). We build **one feature at a time**, in order.
2. Each feature gets its own branch and pull request.
3. That pull request updates this file: the feature's status, what was built, and how it was checked.
4. A feature counts as **Done** only once its pull request is merged into `main`. Because this file changes inside the same PR, `main` always tells the truth.
5. Automatic checks (tests against a real MongoDB, type checks, web build, production Docker image) run on every pull request.

Status key: ✅ Done · 🔍 In review (PR open) · 🚧 Building · ⏳ Not started · 🙋 Needs something from gR first

## Summary

| Phase | Done | Total |
|---|---|---|
| 1. Video engine | 4 | 4 |
| 2. Web app foundations | 5 | 9 |
| 3. Create a video | 10 | 14 |
| 4. Library and home | 0 | 4 |
| 5. Daily Picks | 0 | 4 |
| 6. Publishing | 0 | 5 |
| 7. Paid plans | 0 | 1 |
| 8. Learning from results | 0 | 1 |
| 9. Polish | 0 | 3 |
| **All** | **19** | **45** |

**Build order (gR chose "Daily Picks, then paid plans", 30 Dec 2026):** finish the main app (sign-in, idea to video, saved videos: phases 2 to 4), then Daily Picks, then Instagram and YouTube posting, then paid plans, then learning from each user's results. **Pricing (gR agreed 30 Dec 2026):** everyone gets 3 free videos (invite-only at first); subscriptions switch on as soon as posting works, starting around ₹999 a month; early subscribers keep a lower founder price while they stay subscribed; prices rise for new users as the product improves. The database already records each person's plan and free videos used. Exact prices and the first niche are still drafts. Plan: https://claude.ai/artifact/LaS4qFJQ1FuJ8kFVHsbYgi

## Features

### Phase 1. Video engine (turn a plan into a video)

| # | Feature | Status | Proof |
|---|---|---|---|
| F01 | Scene plan format and voice timing maths | ✅ Done | commit `aacb5a3` |
| F02 | Animation library: 8 scene types, light and dark, local render | ✅ Done | commit `aacb5a3`, `d7db2af` |
| F03 | AI storyboard (Gemini) and AI voice (ElevenLabs), idea-to-video script | ✅ Done | commit `2f4e3b8`; test video "Why do we have day and night?" (66 s) |
| F04 | Survive busy AI servers and Gemini's schema limits | ✅ Done (PR #1 was replaced by PR #5, which includes its fixes and more) | PR #5 |

### Phase 2. Web app foundations

| # | Feature | Status | Proof |
|---|---|---|---|
| F05 | App scaffold: Next.js web app, Premiere brand colours and fonts, light/dark theme, health check, automatic checks | ✅ Done | PR #2 |
| F06 | App shell: sidebar and top bar on laptop, bottom tab bar on phone, empty page for each section | ✅ Done | PR #3 |
| F07 | Own server on AWS: Docker image, HTTPS, auto-deploy on every merge | 🙋 Built, needs gR's AWS account to go live | PR #4 |
| F08 | Database: MongoDB connection, first 7 collections and indexes, health check | ✅ Done (connects to Atlas once gR gives the connection string) | PR #4 |
| F09 | Sign in with Google, invite-only, private workspace created on first sign-in | ✅ Done (needs gR's Google sign-in keys to work on the server); safety fixes in review | PR #5, PR #8 |
| F10 | Private workspace per user (nobody sees anyone else's data) | 🚧 Workspace is created at sign-in; per-workspace data rules come with the first saved data (F12) | PR #5 |
| F44 | Sign in with a one-time code by email (Google stays too; still invite-only) | ✅ Done (needs gR's Gmail app password to send codes) | PR #9 |
| F45 | Sign in with a phone number and one-time SMS code | ⏳ Later (SMS costs per message; India needs DLT registration) | |
| F11 | Admin Team screen: invite, remove, per-user limits | ⏳ Not started | |

### Phase 3. Create a video (Idea, Review storyboard, Generate)

| # | Feature | Status | Proof |
|---|---|---|---|
| F12 | New idea screen (type your idea) | ✅ Done | PR #5 |
| F40 | Brainstorm the idea with the AI before the storyboard (it asks a question or two, suggests angles) | ✅ Done | PR #7 |
| F41 | Idea autosave (a half-typed idea is kept if you leave the page) | ⏳ Not started | |
| F13 | Speak your idea (speech to text) | ⏳ Not started | |
| F14 | Background jobs, so long steps run safely | ✅ Done for storyboards (runs inside our server; Inngest not needed on our own server) | PR #5 |
| F15 | Storyboard generation, with a "Still planning" screen | ✅ Done | PR #5 |
| F16 | Review storyboard: approve, edit, ask AI for changes | ✅ Done | PR #6 |
| F17 | Voice picker (Sarah, George for now) | ✅ Done (with a Light or Dark look) | PR #5 |
| F18 | Voiceover and captions step | ✅ Done | PR #5 |
| F19 | File storage | ✅ Videos are kept on the server's disk for now; cloud storage (S3 or R2) when we outgrow it | PR #5 |
| F20 | Making the video (rendering) | ✅ Done on our own server (video maker container). Remotion Lambda can be switched in later | PR #5 |
| F21 | Render queue: fair turns, limits, stuck-render checks | 🚧 One at a time, oldest first; stuck or interrupted renders handled; 3 free videos, a daily video limit per person (default 10) and 20 storyboards a day enforced. Fair turns between people still to do | PR #5 |
| F22 | Watch and download the finished video | ✅ Done | PR #5 |
| F42 | Caption and video changes after the video is made (caption style, fix a word, swap a scene's look) | ⏳ Not started | |

### Phase 4. Library and home

| # | Feature | Status | Proof |
|---|---|---|---|
| F23 | Explainers library: list, search, delete | ⏳ Not started | |
| F43 | Rename an explainer | ⏳ Not started | |
| F24 | Home dashboard | ⏳ Not started | |
| F25 | Settings: theme, default voice | ⏳ Not started | |

### Phase 5. Daily Picks (five ready-to-make short ideas a day)

| # | Feature | Status | Proof |
|---|---|---|---|
| F34 | Niche setup: pick your subject and audience | ⏳ Not started | |
| F35 | Five ideas a day, plus Surprise me | ⏳ Not started | |
| F36 | Three opening lines (hooks) to choose from | ⏳ Not started | |
| F37 | Approve each video before it's made | ⏳ Not started | |

### Phase 6. Publishing

| # | Feature | Status | Proof |
|---|---|---|---|
| F26 | Connect Instagram accounts | 🙋 Needs a Meta developer app | |
| F27 | Publish to Instagram | ⏳ Not started | |
| F28 | Connect YouTube channels | 🙋 Needs a Google Cloud project with YouTube API | |
| F29 | Publish to YouTube Shorts | ⏳ Not started | |
| F30 | Schedule posts and Calendar | ⏳ Not started | |

### Phase 7. Paid plans

| # | Feature | Status | Proof |
|---|---|---|---|
| F38 | Paid plans with Razorpay (from about ₹999 a month), video limits per plan, founder price kept by early subscribers | ⏳ Not started | |

### Phase 8. Learning from results

| # | Feature | Status | Proof |
|---|---|---|---|
| F39 | Learn from each user's views and likes to improve their picks | ⏳ Not started | |

### Phase 9. Polish

| # | Feature | Status | Proof |
|---|---|---|---|
| F31 | Loading, empty and error states on every screen | ⏳ Not started | |
| F32 | Usage limits and cost guardrails | ⏳ Not started | |
| F33 | Phone polish and native-app readiness pass | ⏳ Not started | |

## What each finished feature delivered

### F44 Sign in with an email code (PR #9, 30 Dec 2026)

**In plain words:** on the sign-in page, under Continue with Google, an invited person can type their email and press **Send me a code**. A 6-digit code arrives by email; they type it and they're in. The same email always opens the same account, whether they used Google or a code. It's still invite-only, and Google sign-in stays.

What was added
- Codes work for 10 minutes and only once. Only the newest code works, five wrong guesses use it up, and one email can get at most 10 codes a day. Only a scrambled (hashed) copy of each code is stored.
- Sending uses any email account that can send mail (SMTP). For now that's free with your own Gmail and an app password (about 500 emails a day); steps are in deploy/README.md. With a domain later, a service like Brevo or Resend can send from codes@yapsplain.ai by changing two settings.
- The code store is built so a phone number can use it later (F45).
- If email sending isn't set up, the email option is simply hidden.
- After code review and hand testing: guesses sent all at once still get only 5 tries; asking many times at once leaves one code; a code (or a link with one) only works in the browser that asked for it; everyone sees the same "If this email is invited, we've sent a code" page, so it doesn't reveal who is invited; asking for a code changes nothing in anyone's account; a typo keeps you on the code page; a pasted "123 456" works; someone who joined by code gets their name and photo from Google the first time they use it.

How it was checked
- 79 tests pass, including: a code works once, only the newest works, five wrong guesses use it up (also when 41 arrive at once), asking 10 times at once leaves one code, someone else's code doesn't work, and asking for a code changes nothing.
- In a browser on a phone size, with a local test mail server: an uninvited email got "This account isn't invited yet"; an invited one got the code email, a wrong code showed "That code didn't work or has expired", and the right code then signed in and went to the page they wanted (/explainers), creating their account and workspace and using up their invite.

### F09 follow-up: sign-in safety fixes (PR #8, 30 Dec 2026)

**In plain words:** fixes from a security review of sign-in, before anyone is invited or Instagram is connected.

- **Shared browser:** if one person is signed in and another person finishes a Google sign-in in the same browser, the first person is signed out and the second signs in to their own account. Before, the second Google account could be attached to the first person's account.
- **Admin role** now follows the ADMIN_EMAIL setting at every sign-in, not only the first.
- **A removed person who is invited again** can sign in again.
- **Google must confirm the email is verified.** A linked Google account still works if its email changes.
- **Coming back to the page you wanted:** a signed-out visit returns there after sign-in (only pages on this site).
- **Signed out while editing:** saving or asking for changes shows a message and keeps your text, instead of jumping to the sign-in page.
- A finished video is kept in the browser's cache for 1 hour instead of a day.

How it was checked
- 73 tests pass, including: another person's session is ended before a different Google account signs in; the role follows ADMIN_EMAIL; a removed person comes back with a new invite; a linked account works after an email change; return links refuse other sites ("//evil.com", tabs, backslashes, line breaks); a second Google account with the same email is not linked.
- In the built app, a signed-out visit to /explainers?x=1 goes to /signin?callbackUrl=%2Fexplainers%3Fx%3D1.

### F40 Brainstorm with the AI (PR #7, 30 Dec 2026)

**In plain words:** on the New video screen, after typing an idea, you can press **Brainstorm with AI**. In a second or two it asks one or two questions that would change the video most (usually who it's for and what to focus on), each with answers you just tap, and offers three different angles: a working title and an opening line. Tap what fits, skip the rest, press **Add to my idea**, and your choices are added to the idea before you make the storyboard. **Other suggestions** gives a fresh set.

What was added
- A quick Gemini call with its own short instructions and answer shape. It uses a fast model first (Gemini 3.5 Flash Lite), then the backup models, waits at most 8 seconds per model and 20 seconds in all.
- Up to 30 brainstorms a day per person (no limit for admins). You can always skip it and make the storyboard straight away.
- After code review and hand testing: Add to my idea keeps anything you typed meanwhile; brainstorming again replaces the earlier angle and answers instead of stacking them; it warns instead of going past 2,000 characters; a failed "Other suggestions" or a lost connection shows a message and keeps your idea; a slightly-off AI answer is tidied, or the next model tries; it gives up after 20 seconds in all, so Make the storyboard never waits long behind it; the close button is a full phone-size target.

How it was checked
- Tests: the quick model is asked first, a busy one falls back to the next, it gives up after one round, and answers and the angle are combined into the idea correctly.
- In a browser with real Gemini, on a laptop and on a phone: "How do volcanoes erupt?" got two questions and three angles in 1.4 to 1.8 seconds. Tapping an answer and an angle, then Add to my idea, filled the idea box with them.

### F16 Review the storyboard (PR #6, 30 Dec 2026)

**In plain words:** before making the video (or after, to make a better one), you can now change the storyboard two ways. **Edit** on any scene lets you rewrite what the narrator says and the headline on screen. **Ask the AI for changes** takes a plain request ("make it shorter", "use simpler words for class 6", "add a real-life example from India") and rewrites the whole storyboard, with a "Changing your storyboard" screen while it works. If the AI fails, your storyboard stays exactly as it was, with a message. After any change you press Make the video again; your last video stays watchable until then.

What was added
- Hand edits keep the animations working: if you remove the word a visual was timed to, it moves to a word at the same place in your new sentence. Too-long or empty text gets a plain message. If an edit makes the video much longer or shorter than 60 to 90 seconds, you see a warning, but it still saves.
- AI changes send the idea, the current storyboard and your request to Gemini, with the same checks, backup models and retry as a new storyboard. They count towards the 20 storyboard requests a day (no limit for admins).
- A change interrupted by a restart goes back to the storyboard it started from.
- After code review: a video that failed stays free to retry even after you edit the storyboard; edits can't make a video longer than 2 minutes; a refused edit keeps what you typed; a failed AI change on a finished video keeps it "Video ready"; a late answer to an older AI request is ignored.
- After hand testing: clearing a headline works (and any storyboard saved that way earlier opens again); pressing Save with no changes leaves a finished video as it is; a narration of only symbols gets a plain message; an AI change gives up after 6 minutes and keeps your storyboard, and after 4 minutes the screen says it's taking longer than usual.

How it was checked
- 62 tests pass, including edits that rewrite a narration (every visual still lands on its own spoken word, in order), refusals for bad text, the warning for length, an AI change only while the storyboard isn't busy, another workspace being refused, and a failed or interrupted change keeping the old storyboard.
- In a browser with real Gemini: a headline and narration edit saved and showed straight away; a 2-character narration got the plain message; "Make it shorter" turned an 8-scene, 85-second storyboard into 6 scenes, about 59 seconds (in 3 minutes 22 seconds while Gemini was busy, through the backup model).

### F17 to F22 Idea to finished video (30 Dec 2026)

**In plain words:** after the storyboard, you pick a voice (Sarah or George) and a look (Light or Dark) and press Make the video. A progress bar shows "Recording the voiceover", then "Animating the scenes". About four minutes later the video plays right on the page, with a Download MP4 button. Free accounts see how many of their 3 free videos are left; a retry after a failure doesn't use another one. Admins aren't limited.

What was added
- A video maker (`packages/remotion-root/scripts/worker.ts`) that runs as its own container on the server. It takes queued videos one at a time, voices each scene with ElevenLabs, times the visuals to the voice, renders the MP4 with Remotion, and reports progress. If it stops mid-video, that video is marked "needs a retry" within 3 minutes.
- Videos are saved on the server's disk and streamed only to their owner (seeking works, and so does downloading).
- The video font (Poppins) is now bundled, so renders don't depend on Google Fonts.
- Server setup: `Dockerfile.worker`, a `worker` service in docker compose, `ELEVENLABS_API_KEY` and `GEMINI_API_KEY` secrets, and rollback covers the worker too. CI builds the worker image and checks that its Chrome renders a frame.

How it was checked
- 41 tests pass (counted before a build copy was excluded: really 37), including the queue (oldest first, only ready storyboards, nobody else's), stuck renders being freed, and the free-video limit (3 for members, none for admins).
- End to end in a browser with real Gemini and ElevenLabs: "What causes the seasons?" became a 65-second video with George's voice in the Dark look, made in 3 minutes 49 seconds. It played in the page and supported seeking. Signed-out requests for the video got "401".
- Both production images were built here and started: the web app reported a healthy database, and the worker connected and rendered a frame.
- After code review and hand testing (30 Dec): a remade video gets a new address, so browsers never show the old one, and the last good video stays watchable while a remake runs or if it fails. The video maker survives a database restart mid-video. A deploy puts the video being made back in the queue. Deploys now also check that the video maker is healthy. Temporary render files are deleted. There are daily limits for storyboards and videos. Signing in again recovers a half-finished first sign-in. The Explainers list has pages, long titles wrap, and the app has an icon. 45 tests pass, including the Gemini fallbacks and daily limits. A remake was checked end to end: the old video kept playing during it, MongoDB was restarted mid-render, the voice was reused (0 new characters), and the video came out with a new address.

### F12 + F14 + F15 Idea to storyboard (30 Dec 2026)

**In plain words:** you type an idea (or tap an example), press Make the storyboard, and watch a "Still planning" screen. About a minute later the storyboard appears: every scene's narration, the words that will be on screen, and "Double-check" notes on facts a teacher should verify. If the AI is busy, you get a plain message and a Try again button. Your explainers are listed under Explainers, and nobody else can see them.

What was added
- `explainers` collection: idea, title, status (planning, needs a retry, ready), storyboard, always tied to one workspace.
- Storyboards run in the background inside the web server. If the server restarts mid-way, that storyboard is marked "needs a retry" instead of hanging forever.
- Gemini calls now have a time limit, try backup models (3.7 Flash, then 3.5 Flash) when the main one is busy, and wait and try once more if all are busy. Gemini's "schema too complex" refusal is fixed, and refused or cut-off answers get a clear message. This includes the fix from PR #1.
- The ElevenLabs voice call retries busy answers and dropped connections.

How it was checked
- 34 tests pass, including real-database tests showing that another workspace can't see your explainer, and that planning, failing, retrying and finishing all work.
- End to end in a browser with the real Gemini: "What causes the seasons?" gave a 7-scene, about 68-second storyboard in 36 seconds. An earlier run while Gemini was overloaded showed the "AI is busy" message and Try again button.

### F09 Sign in with Google (PR #5, 30 Dec 2026)

**In plain words:** the app now has a front door. Everyone signs in with Google, and only invited people get in (plus the admin, set by `ADMIN_EMAIL`). On first sign-in, the person gets their own private workspace. Everyone else sees "This Google account isn't invited yet". Team is visible to admins only. Settings shows who is signed in and has a Sign out button.

What was added
- Auth.js (NextAuth 5) with Google, storing sign-ins in our own MongoDB collections (`users`, `authAccounts`, `sessions`) through a small adapter written to match the database design: first sign-in creates the user and their workspace together and uses up their invite; a removed person is signed out on their next click.
- `/signin` page in the Premiere look (poster panel, Continue with Google, error messages), light and dark, phone and laptop.
- Every app page requires sign-in. `/team` answers "not found" for non-admins.
- `pnpm db:dev-session <email> [admin]` signs someone in without Google, for testing on a laptop.
- The server deploy fills in the sign-in settings from GitHub secrets and makes its own session secret.

How it was checked
- 28 tests pass, including real-database tests: admin always allowed; strangers, expired and cancelled invites refused; first sign-in creates the workspace and marks the invite used; removed people refused.
- In a browser: a signed-out visit goes to /signin; the not-invited message shows; a member sees no Team link and gets 404 on /team; an admin sees Team; Sign out works. The Google button sends the browser to Google.

### F08 Database and F07 own server (PR #4, 30 Dec 2026)

**In plain words:** the app can now talk to a database, and it is packed up to run on our own server. When the app starts, it creates the tables it needs by itself. The health page (`/api/health`) says whether the database is reachable. For the server, there is a ready-made recipe: one script prepares a fresh AWS machine, and after that every merge to `main` updates the live app automatically, with a free HTTPS certificate. Nothing is live yet because the AWS and Atlas accounts don't exist yet.

What was added
- `packages/db`: MongoDB connection, the shapes of users, workspaces, invites and app settings (from the database design doc, plus each person's plan, free videos used and founder price), and setup for 7 collections with their indexes: users, authAccounts, sessions, invites, workspaces, rateLimits, appSettings. The other collections come with the features that use them.
- The app sets up the database when it starts (`apps/web/instrumentation.ts`). `pnpm db:setup` does the same by hand.
- `/api/health` now reports the database: `ok`, `not_configured` or `error`. On the server a missing or broken database makes it fail (503), so a bad deploy is caught; error details stay in the server log.
- Database setup retries in the background if the database is down when the app starts, and the app only reports healthy once setup has finished.
- `Dockerfile`: the production image (about 320 MB).
- `deploy/`: Docker Compose (app and Caddy for HTTPS), `server-setup.sh` (one-time setup for an Ubuntu server), `deploy.sh` (update and restart, wait for the health check, and put the previous version back if it fails), `.env.example`, and `README.md` with every click for gR.
- `.github/workflows/deploy.yml`: after every merge to `main` whose checks pass, logs in to the server, writes its settings from GitHub secrets and runs `deploy.sh`. It is skipped until the server's address and key are saved as GitHub secrets.
- Fonts now ship with the app instead of being fetched from Google at build time, so server builds work offline.
- Fixes from the first hand test: the two theme buttons now always agree; Team can be reached from Settings on phone and tablet; placeholder pages say "Coming soon" instead of a developer note; the search box and bell are hidden until they work.

How it was checked
- Code review fixes (deploy waits for checks, rollback, setup retry, health strictness, no error text in public, lower-case invite emails, theme in a second tab, pinned deploy action) are in.
- `pnpm test`: 20 tests pass against a real MongoDB 8, including "setup is safe to run twice" and "two users can't share an email". CI now starts MongoDB for these.
- `pnpm typecheck` and `pnpm build:web` pass.
- The production image was built and run with Docker Compose and Caddy, exactly as on the server. `https://localhost/api/health` answered `ok: true` with the database `ok`, and plain http redirects to https.
- In a browser: both theme buttons stay in sync, and the Team link shows on phone.

### Earlier: running the app on gR's Mac (21 Dec 2026)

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

| For | What | Needed by | Cost per month |
|---|---|---|---|
| Server | AWS account, one EC2 t3.medium in Mumbai (web app + video maker), with a budget alert | F07 | about $35 to $40 (server, 30 GB disk, public IP; estimate. Long busy stretches of rendering can add a little in CPU credits) |
| Database | MongoDB Atlas account, cluster on AWS Mumbai | F08 | free (M0, 512 MB) to start |
| Domain (optional) | yapsplain.ai or a subdomain; until then the server's IP + sslip.io works | F07 | yearly fee |
| Sign in | Google Cloud OAuth client | F09 | free |
| Video files | Cloudflare R2 bucket | F19 | free up to 10 GB |
| Rendering | Remotion Lambda on the same AWS account | F20 | about $0.02 a video |
| Instagram | Meta developer app (stays in dev mode) | F26 | free |
| YouTube | YouTube Data API project | F28 | free |
| Payments | Razorpay account | F38 | fee per payment |

Already set up: Gemini API key, ElevenLabs API key (free plan; a paid plan, from $6 a month, is needed before the product earns money, because the free plan has no commercial licence).

## Decisions log

- 21 Dec 2026: build one small feature per pull request; this file is updated in every PR and is the source of truth.
- 21 Dec 2026: no Vercel. Self-host on our own server.
- 30 Dec 2026: production on our own AWS server (EC2, Mumbai) with Docker and Caddy, database on MongoDB Atlas; gR wants to test once, when something real works.
- 30 Dec 2026: 3 free videos per person, subscriptions once posting works (from about ₹999 a month), founder price for early subscribers.
- 30 Dec 2026: gR agreed to add four features from their course list: AI brainstorming (F40, next), idea autosave (F41), caption and video changes (F42) and renaming (F43). Back to one small feature per PR after PR #5 bundled several.
- 30 Dec 2026: videos are made on our own server (a video maker container next to the web app) instead of Remotion Lambda, so there's no extra AWS setup. The server moves from t3.small to t3.medium (about $35 to $40 a month). One video at a time, about 5 minutes each. Rendering sits behind one function (`renderVideo`, RENDERER=local), so Lambda can be switched in when demand grows. Finished videos stay on the server's disk for now.
- 30 Dec 2026: gR chose "Daily Picks, then paid plans". Order: main app, Daily Picks, posting, paid plans, learning.
- 21 Dec 2026: Premiere is the app's brand (see `packages/brand/tokens.json`). Videos keep their own look.
