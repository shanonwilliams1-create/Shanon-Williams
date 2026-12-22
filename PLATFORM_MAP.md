# Brantvale Platform Map
Last updated: Dec 16 2026

---

## Repos — Where the Code Lives

| Folder | What It Is | Live URL |
|--------|-----------|----------|
| `shanon-williams/intakeai/` | Brantvale main site | brantvale.com |
| `shanon-williams/` (root) | LeadForge (contractor leads SaaS) | Render.com |
| `shanon-williams/jax-app/desktop/` | Jax desktop app (Electron) | Build locally — no server |
| `Desktop/Brain AI/brain_shanon.py` | Brain AI | Local only — run directly |

---

## Railway Projects — The Real Ones

### 1. IntakeAI → brantvale.com
- **Railway project ID:** f911e2ea-54b2-4374-98b1-d5cfccb52594
- **Service ID:** 2a63c81d-4bc6-4866-a8b9-bc159c4c4549
- **Source code:** `shanon-williams/intakeai/`
- **Deploy:** Manual only (GitHub auto-deploy is broken since Dec 4 2026)
- **Database:** Private Postgres — lives next to this service, never make it public

### 2. shanon-williams → LeadForge
- **Railway project ID:** b697aa11-ce48-4997-baeb-1a726f5d959f
- **Service ID:** 89244c2b-22a4-4497-8f34-97867e8b26ff
- **Source code:** `shanon-williams/` root
- **Deploy:** Render.com (not Railway — railway.toml at root is old/unused)

---

## Dead Railway Projects — Ignore These

These were created by accident. They cost nothing on Railway's free tier but are not used.

| Railway Name | Project ID | How It Got Created |
|-------------|-----------|-------------------|
| bv-deploy15 | ad12b9b4 | Accident — Dec 15 2026 deploy mishap |
| intakeai | db7bfdfc | Accident — earlier deploy mishap |
| intakeai | f246d244 | Accident — earlier deploy mishap |

---

## How to Deploy brantvale.com (IntakeAI)

GitHub auto-deploy is broken. Use this process every time:

**Step 1 — Pick a new folder number** (last used: 26)
```
mkdir C:\Users\shanon\AppData\Local\Temp\bv-deploy27\intakeai
```

**Step 2 — Copy the source** (Claude does this)
- Copy `shanon-williams/intakeai/` → `bv-deploy27/intakeai/`
- Exclude: `node_modules/`, `max/`, `redteam/`, `.git/`
- Include everything else: `public/covers/` (884 images), `covers/` (152 PDFs), `dist/`

**Step 3 — Add the config entry** (Claude does this)
- Add `bv-deploy27` entry to `C:\Users\shanon\.railway\config.json`
- Point it to project `f911e2ea`, service `2a63c81d`, environment `aa5c762c`

**Step 4 — Deploy**
```powershell
cd "C:\Users\shanon\AppData\Local\Temp\bv-deploy27"; railway up
```
- Run from `bv-deploy27/` (the PARENT folder, NOT from inside intakeai/)
- Railway's service root is set to `./intakeai/` on its end

**Step 5 — Watch Railway** until the build goes green (2–4 min)

---

## What Lives Where on brantvale.com

| URL path | What it is | File |
|----------|-----------|------|
| `/` | Main Brantvale landing | React SPA (dist/) |
| `/house-covers` | Cover store (bookshelf) | HouseCoversPage.jsx |
| `/order-cover` | Cover order form | CoverOrderPage.jsx |
| `/covers/*.webp` | Cover catalog images | public/covers/ (served static) |
| `/bookstore` | Knox + Book Store page | BookStorePage.jsx |
| `/knox/buy` | Knox number purchase | jaxKnox.js (server HTML) |
| `/knox/success` | Knox confirmation | jaxKnox.js (server HTML) |
| `/k/:code` | Knox barcode lookup | jaxKnox.js (server HTML) |
| `/api/knox/checkout` | Stripe checkout for Knox | server.js ~line 13622 |
| `/api/stripe/webhook` | Stripe webhook (Knox + subs) | server.js |
| `/m/*` | Max companion (DEAD — NOT FOUND) | max/ excluded from deploy |
| `/biz/*` | Max-built business sites | public/biz/ (served static) |

---

## Key Rules (Do Not Break These)

- **Never touch 844 Twilio number** — no compliance setup on that line
- **830 Twilio number** — tokenless demo by design, leave it
- **Never modify Max** — Alex is the site chatbot
- **Never make the Postgres DB public** — it lives private next to IntakeAI on Railway
- **Knox catalog/data** — lives on `Desktop\CUsersshanonBrantvale`, never in the Jax app
