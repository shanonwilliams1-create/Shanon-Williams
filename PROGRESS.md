# PROGRESS

_Last updated: 2026-11-19 — added progress-tracking rule to CLAUDE.md._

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

**Other projects** — `stepguide/` (browser extension MVP + LinkedIn/Gmail guides), `analytics/`, `max/`, `max-extractor/` (Go), `sticker-drop/`

## ⚠️ Broken or incomplete

**LeadForge**
- Leads, outreach, appointments, follow-ups, reviews, referrals routers serve in-memory mock data, not the DB
- Stripe, SendGrid, Twilio, Google Calendar are stubs only
- Scraping engine not connected to the backend in production (backend URL needs checking)

**StepGuide**
- LinkedIn/Gmail selectors are best-effort; real Chrome/Edge test pass still owed (see `stepguide/TODO.md`)

## ➡️ Next steps
1. LeadForge: move `leads` router onto real DB queries, then the other mock routers
2. LeadForge: wire up Stripe for tier upgrades
3. LeadForge: hook scraping pipeline to the live backend `/api/leads`
4. StepGuide: real-browser verification pass

## Change log
- 2026-11-19 — Created PROGRESS.md.
- 2026-11-19 — Added "Progress Tracking" rule to CLAUDE.md so every Claude Code session (phone, web, computer) reads, updates, commits and pushes PROGRESS.md.
