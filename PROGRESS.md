# PROGRESS

_Last updated: 2026-11-19 — added Jax app code (`jax-app/`) and computer version status._

This repo holds several projects. Status below is per project.

## ✅ Built and working

**LeadForge** (`backend/`, `frontend/`, `scraping/`, deployed on Render)
- Auth: signup, login, token refresh, direct password reset
- User profile: read, zip codes (tier-limited), trades, tier upgrade
- Trial gate: starter users get 1 free lead detail view (HTTP 402 after)
- React dashboard UI for all pages; built `frontend/dist/` committed

**Brantvale / IntakeAI** (`intakeai/`, Railway)
- Law-firm intake chat widget (`widget.js`) and Bot Fleet
- Jax department: `/jax` page, APK download (build 5), short `/get` link
- Jax APIs: event ingest, study API, sensor/media uploads, AI filter, five analysis agents, camera-roll sharing filter, metadata stripping, owner collection view with device platform
- Book Covers page (`/covers` static images)

**Jax app code** (`jax-app/`)
- `mobile/` — Android phone app (Expo), build 5 is live
- `desktop/` — Windows computer app (Electron tray app)

**Jax computer version (Windows)**
- v1.1.0 installer built and working: consent screen, tray app, tracks which app is in front, idle/away, lock/unlock, startup/shutdown, sleep/wake
- Syncs to the same Railway backend as the phone every 15 minutes
- Owner collection view shows the device platform (android/windows)

**Other projects** — `stepguide/` (browser extension MVP + LinkedIn/Gmail guides), `analytics/`, `max/`, `max-extractor/` (Go), `sticker-drop/`

## ⚠️ Broken or incomplete

**LeadForge**
- Leads, outreach, appointments, follow-ups, reviews, referrals routers serve in-memory mock data, not the DB
- Stripe, SendGrid, Twilio, Google Calendar are stubs only
- Scraping engine not connected to the backend in production (backend URL needs checking)

**Jax computer version**
- v1.2.0 code adds optional camera/microphone recording (Start/Stop and background clips). Code is done, but the 1.2.0 installer was never finished. Only the 1.1.0 installer exists.
- Installer is not code-signed, so Windows SmartScreen warns on install
- The 5 agents do not read desktop detail (startup, sleep, browser) from `className` yet. A change to `intakeai/jaxAgents.js` for this is on the PC but not committed.
- **Mac version: not started.** No Mac code exists yet.

**StepGuide**
- LinkedIn/Gmail selectors are best-effort; real Chrome/Edge test pass still owed (see `stepguide/TODO.md`)

## ➡️ Next steps
1. LeadForge: move `leads` router onto real DB queries, then the other mock routers
2. LeadForge: wire up Stripe for tier upgrades
3. LeadForge: hook scraping pipeline to the live backend `/api/leads`
4. StepGuide: real-browser verification pass
5. Jax computer: finish and test the v1.2.0 Windows installer
6. Jax computer: start the Mac version
7. Jax computer: code-sign the Windows installer

## Change log
- 2026-11-19 — Created PROGRESS.md.
- 2026-11-19 — Added "Progress Tracking" rule to CLAUDE.md so every Claude Code session (phone, web, computer) reads, updates, commits and pushes PROGRESS.md.
- 2026-11-19 — Added `jax-app/` (mobile + Windows desktop code) and Jax computer version status.
