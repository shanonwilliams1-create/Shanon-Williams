# PROGRESS

_Last updated: 2026-11-20 — kids kept with a verified parent's yes; parent sign-up + owner approval page._

This repo holds several projects. Status below is per project.

## ✅ Built and working

**LeadForge** (`backend/`, `frontend/`, `scraping/`, deployed on Render)
- Auth: signup, login, token refresh, direct password reset
- User profile: read, zip codes (tier-limited), trades, tier upgrade
- Trial gate: starter users get 1 free lead detail view (HTTP 402 after)
- React dashboard UI for all pages; built `frontend/dist/` committed

**Brantvale / IntakeAI** (`intakeai/`, Railway)
- Law-firm intake chat widget (`widget.js`) and Bot Fleet
- Jax department: `/jax` page, APK download (build 6), short `/get` link
- Jax APIs: event ingest, study API, sensor/media uploads, AI filter, five analysis agents, camera-roll sharing filter, metadata stripping, owner collection view with device platform
- Book Covers page (`/covers` static images)

**Jax app code** (`jax-app/`)
- `mobile/` — Android phone app (Expo), build 5 is live
- `desktop/` — Windows computer app (Electron tray app)

**Jax computer version (Windows)**
- v1.6.0 installer built and installed on the Windows PC (`BrantvaleJax-Setup-1.6.0.exe`); installed app reports 1.6.0. Family is set up with 3 people and a clip has recorded. Earlier v1.1.0: consent screen, tray app, tracks which app is in front, idle/away, lock/unlock, startup/shutdown, sleep/wake
- Syncs to the same Railway backend as the phone every 15 minutes
- Owner collection view shows the device platform (android/windows)
- v1.3.0 code (includes the unreleased 1.2.0 camera/mic recording) adds **family recording**:
  - Tray → **Family…**: the owner agrees on the computer; each other adult joins on their own phone at `/jax/family` with a one-time 6-digit code (24 h) and agrees for themselves. Owner can remove people or end the family; members can leave from the page.
  - With a family set up, background clips can run when nobody is at the keyboard (never locked/asleep).
  - Every background clip shows a red **RECORDING** sign on top of the screen with a **Stop** button anyone can press (clip is thrown away).
  - Server AI filter keeps clips with up to as many people/voices as family members who had agreed at recording time; any child or more people → deleted.
  - Server: `intakeai/jaxFamily.js` (tables `jax_households`, `jax_household_members`, `jax_household_codes`), filter change in `jaxMedia.js`, page `src/pages/JaxFamilyPage.jsx`.
  - Tested: server routes against Postgres (join, one-use codes, leave, remove, end, family size over time); desktop app end to end under Electron (start family, member joins, clip with nobody at keyboard, sign shows on top, Stop discards clip).

**Other projects** — `stepguide/` (browser extension MVP + LinkedIn/Gmail guides), `analytics/`, `max/`, `max-extractor/` (Go), `sticker-drop/`

**Jax computer v1.4.0 — "What the AI noted"** (tray → *What the AI noted…*)
- Shows the AI's notes about this computer's own data: each clip's status (kept / deleted / waiting), the filter's one-line description and tags, why it was kept or deleted, the 5 agents' findings for the last 7 days, and their open questions. Never the clips or transcripts.
- Server: `intakeai/jaxNotes.js` (`GET /api/jax/notes`, device-authenticated, returns only that device's notes; health reads audited). Desktop: `src/notes.js`, `renderer/notes.html`.
- Tested against Postgres with sample data (other devices' notes excluded) and rendered in Electron.

**Jax observer agents + AI questions (v1.5.0 computer installed on the PC; phone build 6 live)** — first version, expect many rewrites
- Server `intakeai/jaxObserver.js` + question lists `intakeai/jaxQuestionBank.js`. Every 10 min, for each KEPT video clip from a family computer: a **scene agent** answers 40 scene questions and matches people to the family's own descriptions (no face matching); a **person agent per family member** answers 100 questions about that one person (clothes, skin, hair, eating, movement, mood…), compares with that person's last observation and marks each answer same / changed (+ why) / ? (+ why); a **question agent** turns changes and ?s into up to 3 "why" questions per person per day. Questions go to the person's linked Jax phone, else to the family computer ("For Nita"). Children/immigration/crime/etc. questions are refused.
- Cost guard: `JAX_OBS_CLIPS_PER_DAY` (default 8 clips per computer per day), 12 frames per clip (1 every 5 s). Needs `ANTHROPIC_API_KEY` and ffmpeg on Railway (same as the clip filter). `POST /api/jax/observe-now` runs it on demand for a family computer.
- Every answer can now carry a **write-in** (`note`, stored encrypted in `jax_answers.note_enc`): +20 weight on top of the tick. Write-in-only answers allowed. Included in agent input and the export.
- Family members get a "how to tell them apart" description (`look`), set by the owner in the Family window.
- Computer: tray **Questions…** window (choices + write-in), notice when Jax asks; Family window description boxes; "What the AI noted" shows observations (changed / ? first, all 100 on demand) and the AI's questions with answers.
- Phone: question screen has a write-in box under every question, shows "what Jax noticed", and a notification when Jax asks something. Built as **phone build 6** (EAS, from this cloud session using the saved Expo token).
- Tested: server chain against Postgres with a stand-in for Claude (clip → scene → 2 people → questions routed to mom's phone and the PC → answer with write-in → notes); computer windows in Electron; phone app type-checks.

**Jax AI cost cut (cheap Claude)**
- Safety filter (`intakeai/jaxMedia.js`): ONE check per clip (all its pictures + transcript together) instead of one per picture plus a separate transcript check. Still the top model (`claude-opus-5-5`) because it guards against children and strangers. Sent through the **Message Batches API (half price)** by default; items stay pending until the batch finishes (usually minutes, max 24 h). Errored/expired → retried (max 5 tries). `JAX_FILTER_BATCH=off` = send immediately at full price with refusal fallback. Batches are sent through the SDK client's request helpers because SDK 0.30's batch helpers use an old beta header (upgrading the SDK would touch 20+ calls in server.js).
- Observer agents (`intakeai/jaxObserver.js`): **Claude Haiku 5.5** (`JAX_OBS_MODEL` to change), not batched (it's already cheap and batching would delay questions by hours).
- Rough estimate for one family PC recording every 30 min: filter ~$15/month, observer (8 clips/day) ~$5/month, Deepgram ~$4/month. Was roughly $300+/month. Not yet measured against real bills.
- Tested with stand-ins for Claude and Deepgram: one request per clip with 4 pictures + transcript, kept / child removed / 2 voices removed without Claude / family of 3 kept / 4 people removed / errored batch retried / immediate mode / refusal removed. **Not yet run against the real Anthropic API.**

**Jax visitors: hold → invite → keep or black out (computer v1.6.0)**
- Filter (`jaxMedia.js`): a clip/photo/sound with more people or voices than agreed, but no child, is now **HELD** for 7 days (status `held`): locked, not analyzed, not used, not sold. Kids, nudity and documents are still deleted.
- `intakeai/jaxHeld.js`: `GET /api/jax/held` (own items + still picture), `POST /held/:id/release` ("Yes, that's them" — only after someone new joined; rechecked counting everyone who agreed), `POST /held/:id/redact` (black out now). After 7 days: everyone the AI can't match to a family description is **blacked out** (solid boxes, padded; unsure frames fully black) and the **sound removed**; more than 60% blacked → deleted; sound-only → deleted. No face/voice matching.
- Permanent family **invite link** (`GET /api/jax/family/invite`, `/jax/family?invite=CODE`): visitors join as **guests** for themselves; each join records a **referral** with a planned **$20** bonus (`JAX_REFERRAL_BONUS_CENTS`; no payouts exist yet, shown as planned).
- **Selling lock**: the export refuses (423) unless `JAX_SALES_UNLOCKED=yes` is set on Railway — set it only after the lawyer review.
- Computer v1.6.0: tray **Held clips & invite link** window (still, copy/email link, "Yes, that's them", "Black them out now"), notice for new held clips, **"We have company — pause 3 hours"** (resumes on its own), guests shown in Family.
- Phone app: holds work server-side (phone users see nothing yet; they get blacked out/deleted after 7 days). Phone held-clip screen + invite link still to build.
- Tested against Postgres with stand-ins for Claude/Deepgram: visitor → held → still → release refused before join → guest joins via link (+referral) → release → kept; black out now (video re-encoded with no sound, visitor box black, family visible); sound-only expired → deleted; expired video → blacked out; mostly-unsure → deleted; kid → deleted; export locked. Held window rendered in Electron.
- **Lawyer follow-up:** about a dozen states (e.g. California, Florida, Illinois, Pennsylvania, Washington) require ALL people in a conversation to agree to recording. Holding a visitor's voice even for 7 days may not be OK there. Until answered: Texas only.

**Jax kids with a parent's yes (computer v1.6.1)**
- Rule now: a child whose **parent agreed and was verified** is kept (like child actors). Any other child (e.g. a friend sleeping over) is **held** like a visitor (7 days) → parent signs up → kept; otherwise blacked out + sound removed, then **checked again** — if a child who didn't agree is still visible, deleted. Nudity/documents still deleted. The filter now reports `child_count`.
- Sign-up page: after joining (also on someone else's phone — several sign-ups kept per phone, "Done — someone else can sign up on this phone"), a parent can **add their children** (name, age, description), tick "I am the parent or legal guardian", choose the child's money (all saved / half now, half saved), and prove they're the parent: **ID photo** (shrunk, encrypted, deleted on decision) or **phone call**; $1 card check and mailed form shown as coming soon.
- Owner approval page **`/jax/admin/verify`** (needs `JAX_ADMIN_KEY` on Railway): shows each waiting parent with ID photo or phone number; Approve/Reject; ID and call details deleted immediately; ID views and decisions audited. Children count from the moment of approval.
- When a parent leaves (or is removed), their children leave too. Observer never asks children questions.
- Tested against Postgres with stand-ins for Claude: sleepover kid held; mom joins via invite link and adds her boy with ID; early release stays held; admin sees ID, approves, ID deleted; release → kept; new clips with him kept; extra unknown kid → blacked out → still visible → deleted; black-out worked → kept; call method + reject; parent leaves → child leaves.
- Lawyer questions now include: parent consent for kids, kid money split, holding a non-consented child's clip for 7 days, ID handling.
- Proof options now: **ID photo**, **a paper showing you're the parent** (child's birth certificate, school paper, Medicaid/CHIP card or letter, custody paper — for people without ID), **phone call**; card check + mailed form coming later. Every decision is logged in `jax_parent_checks` (who checked, method, decision, encrypted notes such as what was confirmed on the call); the reviewer must type their name.
- **Rule (in code and here): Jax never uses credit checks, bankruptcies, arrest records or any background lookup to decide who can join.** The only question is "are you this child's parent/guardian, and do you agree?"
- **Later — 24/7 parent-check team:** a few trained people covering calls around the clock (365/24/7); calls through a business phone number (e.g. Twilio) that **records every call with a spoken notice** ("this call is recorded for quality and protection" — needed in all-party-consent states), recordings kept with the check record. Needs money + a Twilio account; the reviewer name + notes log is ready for it.

## ⚠️ Broken or incomplete

**LeadForge**
- Leads, outreach, appointments, follow-ups, reviews, referrals routers serve in-memory mock data, not the DB
- Stripe, SendGrid, Twilio, Google Calendar are stubs only
- Scraping engine not connected to the backend in production (backend URL needs checking)

**Jax computer version**
- Not checked yet: whether the real family clip passed the server's AI filter.
- Building on the PC: the electron-builder NSIS cache folder is corrupted and cannot be deleted. Build with `ELECTRON_BUILDER_CACHE=%LOCALAPPDATA%\electron-builder-cache2`.
- Background clips are still 1 minute, at most every 30 minutes (not nonstop).
- Family sign-up is on the website; the Android app itself doesn't show family yet.
- Installer is not code-signed, so Windows SmartScreen warns on install
- The 5 agents now read desktop detail (startup, sleep, browser) from `className`, but this is not tested on live data yet.
- **Mac version: not started.** No Mac code exists yet.

**StepGuide**
- LinkedIn/Gmail selectors are best-effort; real Chrome/Edge test pass still owed (see `stepguide/TODO.md`)

## ➡️ Next steps
1. LeadForge: move `leads` router onto real DB queries, then the other mock routers
2. LeadForge: wire up Stripe for tier upgrades
3. LeadForge: hook scraping pipeline to the live backend `/api/leads`
4. StepGuide: real-browser verification pass
5. Jax computer: check the first real family clip passed the AI filter
6. Jax computer: start the Mac version
7. Jax computer: code-sign the Windows installer

### Jax ideas on hold (owner wants to think first — don't build yet)
- **Kid apps (phone app):** at sign-up ask "Does a child ever use this phone?" If yes, the parent picks the child's apps; Jax collects nothing while those apps are open (dropped on the phone, never sent). Every 3 months a pop-up: "Are these still your child's apps?" Still right / Update. Safety net: if a known kids' app that isn't listed opens, ask "Is a kid using this phone?" and pause. Plus a "Kid using phone" pause button. Needs a new phone build.
- **Invite people outside the family:** when a family clip has more people than the family, it is still deleted, but the owner gets a notice ("someone outside your family was in a clip at 3:15 PM — invite them?") with a link to text. They join on their own phone; guest pass option (e.g. 1 day). No face scanning. Only show a dollar value if participant pay is real.
- **Kids in family recordings:** goal is that young families earn from everything except the child. Options: (a) blur the child and cut their voice and name on the family's own computer before upload, delete anything uncertain; (b) parent consents for the child (verifiable parental consent, like Nielsen family panels / child actors), likely with extra rules such as the child's share saved for them and deletion when they grow up. Both need the legal clinic first. Safe now: keep "child in clip = deleted" and add a "kids asleep / away" switch.
- **Long-term selling plan: data clean room / compute-to-data.** Buyers send a question or model; it runs inside Brantvale's locked system; buyers get only results (patterns, answers, improved model), never raw data. Lets the same data be sold many times, protects participants, lowers legal risk. Selling point: consented data plus the *why* (pop-up question answers). Rent rather than build (AWS Clean Rooms, Snowflake). Safeguards: only return results covering large groups, never small groups; extra protection when training buyers' models (models can memorize). Start once there are a few hundred participants.
- **To come — emergency alert (opt-in, not a diagnosis):** if a clip shows something obviously wrong (someone collapsed, not moving, calling for help), Jax texts the family's emergency contact right away ("Check on Dad — it looked like he may have fallen"). Not a medical prediction (that would make Jax an FDA medical device). Needs near-real-time checking (today clips are checked later), false-alarm handling and the lawyer's OK. Meanwhile, smartwatches with FDA-cleared heart alerts and fall detection are the best protection.
- **Sleep data (builds on the existing Sleep sounds option):** months of real nights at home (snoring, breathing pauses, waking, restlessness; heart rate with a smartwatch) vs. the 1–2 lab nights of a normal sleep study. Members who have had sleep studies (e.g. the owner's dad) can add their **sleep-study results** — that pairing (results + months of home nights) is the most valuable sleep data. Buyers: sleep researchers, sleep-tech and sleep-apnea companies. **Jax is never a doctor:** research data only; it never tells anyone what they might have.
- **Health study (digital biomarkers):** people with a condition (e.g. diabetes) opt in to record daily care on camera (e.g. their shot), paid more. Researchers run their AI via the clean room and get patterns back, never videos. Rules: never tell a participant "the AI found something" (that makes Jax an FDA medical device); at most "you can share this with your doctor". Hire an independent ethics review board (IRB) before selling to drug companies. HIPAA mostly doesn't apply (Jax isn't a provider) but keep HIPAA-level protection.
- **Disability & learning studies:** consented, paid recordings from people with learning disabilities, autism, cerebral palsy, epilepsy, etc. Their data is rare and AI is weakest for them. Precedent: Speech Accessibility Project (pays participants), Google Project Euphonia, seizure-detecting watches. Learning-disability angle: how people actually learn (multisensory methods, the owner's own system); owner could be the first participant. Rules: plain-language consent, fair pay, quit anytime, involve the community in design. Adults with a legal guardian: guardian consents and the person agrees too. Participants on SSI or other income-tested benefits: Jax pay may affect benefits, so point them to a free benefits counselor (WIPA). Live seizure alerts = medical device; partner with an approved company instead.
- **Kids' money saved for the kids:** if the legal clinic OKs kids with parent consent, each child's share goes into a custodial account in the child's name (UTMA/UGMA), held by a partner (e.g. Fidelity, Schwab, Greenlight, Acorns Early); Jax does not hold the money itself (that needs money-transmitter licenses). The interest belongs to the child, not Jax. Jax can earn a disclosed per-account referral fee or a clearly stated fee instead.
- **For the investor paper — "Jax Pro" equipment program:** ready-made bundles (e.g. camera + computer + phone setup, around $750) for families who want to earn more but can't buy the gear. Brantvale buys it and ships it; the family pays it back from their data earnings (by the hour of video) with interest; when it's paid off, it's theirs. Optional warranty plan (another income line). Families who can pay cash buy it outright. Revenue: interest + warranty + more data from better equipment. Mission: lets lower-income families take part and earn. **Legal note:** this is consumer lending — Texas (OCCC) and federal Truth-in-Lending rules apply (license, interest limits, clear disclosures); simplest path is partnering with a licensed lender or financing company at first. Keep interest fair: investors and the public watch how low-income customers are treated. **Revolving equipment fund:** set aside a slice of any big raise (e.g. $5M of a $50M investment) only for equipment loans; when it's all lent out, wait for repayments, then lend again. Start with one family as a pilot. Interest **10%**. **Funded with Brantvale's own money, not a bank's. No credit checks:** members qualify by their Jax track record (e.g. about 2 months active with steady earnings), and repay from their data earnings by the hour of video (like ride-share car programs paid from driving). Still needs Texas lending-rule compliance (license or a license-holding partner) — on the lawyer list (for comparison: car loans ~6–9%, community lenders/CDFIs ~6–12%, credit cards ~20–35%, rent-to-own often 50–100%+). A CDFI could advise or hold the license, but the money and the rules are Brantvale's.
- **For the investor paper — sales model: one-of-a-kind exclusive sets, once per industry.** Each set (a family, a group, or a stretch of time: clips + AI notes + the people's own *why* answers) is sold exclusively — but once per industry ("field-of-use" exclusivity): once to an AI company, once to medical research, once to insurance, once to government research. Exclusive = higher price; buyers may buy many sets (e.g. 10) to have enough. Every sale is recorded so a set is never sold twice in the same industry; each set's money is split 50/50 with the people in it, by their share of the set. Works alongside the clean-room "results only" option.
  - Likely buyers to approach (none contacted yet), in the owner's order of preference:
    1. **Home-robot makers — owner's favorite** (Figure, 1X, Tesla Optimus, Physical Intelligence): real first-person home video is exactly what home robots need.
       - **Apple** too: Apple Intelligence (privacy-first, mostly on-device) and Apple's home-device/robot work; harder to reach (secretive), but a strong fit for the privacy message.
    2. **AI companies — Anthropic first** (owner's preferred AI company, because of Claude), then OpenAI, Google DeepMind, Meta, Microsoft, Amazon, Apple, Nvidia; data sellers Scale AI, Defined.ai, Datarade.
    3. **Medical research** (universities, NIH-funded researchers, drug companies, health-AI companies); **insurance**; **government research** (NIH, CDC, VA research, NSF).
  - Guardrails: insurance and government buy for **research only**, results about groups, never to price, deny or target an individual member; no law-enforcement use. Written into every contract and the member consent.
- **For the investor paper — future flagship: stadium concert dataset.** A concert at a large stadium (e.g. Dallas, ~80,000 seats), several artists doing 3–5 songs each over ~5 hours, every attendee opted in through the ticket, filmed by multiple professional crews with top cameras. Owner's estimate: ~$40M for the 5-hour dataset to one buyer before AI notes, more with them. Owner's thesis: buyers pay far more when results are many times better than what they use now. Plan: (1) prove prices with the family data sale first; (2) pre-sell the concert dataset to a buyer before booking (spend their money); (3) maybe start with a smaller local show. Needs: stadium + artist + label permissions for the music and performances, consent built into every ticket, a no-filming section for people who say no, kids excluded or with parent consent, security and insurance.
- **For the investor paper — long-term: Brantvale secure data facility.** Buyers (AI companies, health researchers, insurers, government) send their model or question; it runs on Brantvale's machines; they get results only, never raw data. Start in a rented clean room (AWS/Snowflake), later Brantvale's own facility. Protections: results only; only large-group results; limited questions per buyer; differential-privacy noise; give back scores/findings rather than trained models at first; hidden decoy records to catch leaks; contracts banning copying, re-identification and reverse engineering.
- **For the investor paper — a data broker as a possible strategic investor or sales partner.** Brings buyers they already know, real pricing knowledge, maybe money. Rules: (1) **get to know them first** — check whether they've been in trouble: FTC or state attorney-general actions, lawsuits, data breaches; look them up in the state data-broker registries (Texas, California, Vermont); ask for references from people who've worked with them; (2) **NDA signed before showing anything**; (3) **one deal first**, no playbook; (4) if they invest, a **small stake only — never control**; (5) prefer a clean one — a broker known for taking data without asking could hurt the "we ask first, we pay half" name. Also: commission salespeople (10–20% per sale) later to find buyers. Lawyer yes/no: does Jax need to register as a data broker in Texas (probably not — members sign up directly)?
- **For the investor paper — instant camera-roll payout (advance pool).** "Share your camera roll, get paid today." Paid from an investor-funded **advance pool**, recovered when the photos sell (like ride-share sign-up bonuses). Flow: the AI filter checks first; **photos with no people** (food, pets, places, things) are **paid right away**; **photos with people** are **held** (most camera-roll photos show other people, not the owner who took them) — the owner gets a list of people in their photos who aren't signed up, with their invite link; grown-ups join for themselves, parents add kids; when they join, those photos are released and **paid then** at the group rate; if nobody joins, people are blacked out or the photo is dropped. Needs: simple price per kept photo/video with a per-person cap (starts low, rises with real sales); instant payout via Cash App/PayPal/Venmo/debit (e.g. Stripe); fraud guards (one bonus per person, phone-verified, originals only, no duplicates); tax forms above the yearly threshold (payment company handles). Investor ask: "fund the advance pool — every dollar brings members and data, and comes back when the data sells."
- **For the investor paper — growth: get paid today, family bonus, market to moms.** Money the same day is what makes people tell everyone. Rules: pay today only for something real (data that passes the check — camera-roll photos without people, profile answers), never just for signing up (stops fake accounts); a referral pays the moment the referred friend gets their first payout, so both get paid the same day; **one-time family bonus** (e.g. $20–25) when everyone in a home signs up, instead of per-person referrals inside a family; **children never count** toward any bonus. **Marketing targets moms first** (moms make or influence most household spending decisions — often cited ~70–80%): mom groups, parenting pages, side-income communities. Never market to children. Referral bonus stays $20 for people outside your home (planned until payouts exist).
- **Path to money:** test a few rounds → sell the family's sample once (proof) → legal clinic review → investor. Investor fit: Hivers & Strivers (veteran-founder angels), Bunker Labs (veteran founder support), accelerators (e.g. Y Combinator), SBIR grants (NIH/NSF, health and disability research). Berkshire Hathaway doesn't fit (doesn't do startups or kids' savings accounts). Investors will want: the family data sample + AI findings, the first sale, the consent records, the legal note, the founder story.
- **NEXT UPGRADE — better video data (after the family test week; owner approves first):**
  - Zoom in on faces: cut each family member's face out at full sharpness before the AI looks, so expression, squinting, lips moving while reading, skin color are visible.
  - More pictures per clip (about 1 per second instead of 1 per 5 s) for the observer.
  - Measure, not just ask (on the family computer, from the video itself): heart rate from tiny skin-color changes, blink rate, breathing rate. A pulse can't be seen in stills.
  - Better question list: the owner found the current answers shallow ("bald man, glasses, gray shirt, on his phone"). Rewrite around subtle signs (face movement, squinting, color, breathing, fidgeting, energy) — owner reads and approves the new list before it goes live.
  - Questions every 30 minutes during the test, adjustable from the server so changes don't need a new phone build.
- **NEXT UPGRADE — "My health / doctor visits" section (phone + computer):** members can add what happened at the doctor (new diagnosis, new medicine, test results), monthly prompt "Did you see a doctor this month? Anything new?", a photo of the after-visit summary, and later linking their own medical records (patients' legal right to their records; the same kind of link iPhone Health uses). Paid extra — this "what it really was" (ground truth) is the most valuable data. Only with the Health topic turned on; HIPAA-level protection; Jax never tells anyone what the AI thinks they have.
- **Blur/cut out non-consenting people and voices instead of deleting** (match against family faces/voiceprints): legal question first. Texas biometric law (CUBI) names face geometry and voiceprints. Ask a free clinic (Texas A&M Entrepreneurship Law Clinic, UT Austin clinic, Texas Lawyers for Texas Veterans) before building.

## Change log
- 2026-11-20 — Growth notes: paid-today rules, one-time family bonus, kids never count, market to moms first.
- 2026-11-20 — Investor notes: instant camera-roll payout from an advance pool; group photos held for invites.
- 2026-11-20 — Investor notes: data broker as strategic investor/partner — vet them, NDA first, one deal first, small stake only.
- 2026-11-20 — Notes: sleep data + sleep-study results as a premium health dataset (research only, never diagnose).
- 2026-11-20 — Investor notes: exclusive one-of-a-kind sets sold once per industry, buyer list, insurance/government guardrails.
- 2026-11-20 — Investor notes: stadium concert flagship dataset; Brantvale secure data facility.
- 2026-11-20 — Investor notes: Jax Pro equipment bundles financed and paid back from data earnings, with interest and warranty.
- 2026-11-20 — Planned (not built): face zoom, more frames, measured heart/blink/breathing, rewritten questions, 30-min questions adjustable from server, doctor-visit/medical-records section.
- 2026-11-20 — Parent proof: added "paper showing you're the parent"; check log with reviewer name + notes; no-credit-check rule; noted the future 24/7 recorded-call team.
- 2026-11-20 — Kids: kept with a verified parent's yes, otherwise held/blacked out and rechecked; parents add kids on the sign-up page (ID photo or phone call); owner approval page /jax/admin/verify; sign-ups on someone else's phone.
- 2026-11-20 — Built and installed Jax computer v1.6.0 on the Windows PC from `jax-app/desktop` on main (held clips with visitors, invite links, black-out after 7 days). Installed app reports 1.6.0; family kept.
- 2026-11-20 — Visitor flow (hold 7 days → invite → release or black out + remove sound), permanent family invite links with planned $20 referral, selling lock (`JAX_SALES_UNLOCKED`), computer v1.6.0 (Held clips window, We have company pause).
- 2026-11-20 — Built and installed Jax computer v1.5.0 on the Windows PC from `jax-app/desktop` on main (includes v1.4.0 notes window and the v1.3.1 Family window fix). Installed app reports 1.5.0; family of 3 kept.
- 2026-11-20 — Added notes: kids' money in custodial accounts via a partner; path to money and investor list.
- 2026-11-20 — Merged PR #23 (observer agents, AI questions, write-ins, cheap Claude). Built phone app build 6 on EAS from the cloud session and pointed `/download/jax-android`, `/get` and `/api/jax/app-latest` at it (JAX_APK_BUILD default 6). Computer v1.5.0 still needs installing on the PC.
- 2026-11-20 — Cost cut: safety filter now one Opus check per clip via half-price Message Batches; observer agents on Claude Haiku 5.5. Est. ~$25/month instead of ~$300+.
- 2026-11-20 — Jax observer agents (scene + one per family member, 100 questions), AI "why" questions with write-ins, computer v1.5.0 (Questions window, family descriptions, notes), phone question screen write-in. Needs merge, Railway deploy, PC rebuild and a new phone build.
- 2026-11-20 — Jax computer v1.4.0: "What the AI noted" window + `/api/jax/notes` (own device only, no clips or transcripts). Needs merge to main, Railway deploy, and a rebuild on the PC.
- 2026-11-19 — Created PROGRESS.md.
- 2026-11-19 — Added "Progress Tracking" rule to CLAUDE.md so every Claude Code session (phone, web, computer) reads, updates, commits and pushes PROGRESS.md.
- 2026-11-19 — Added `jax-app/` (mobile + Windows desktop code) and Jax computer version status.
- 2026-11-20 — Added on-hold note: disability & learning studies.
- 2026-11-20 — Added on-hold note: health study (digital biomarkers).
- 2026-11-20 — Added long-term plan note: data clean room / compute-to-data.
- 2026-11-20 — Added on-hold note: kids in family recordings (blur on device, or parental consent).
- 2026-11-20 — v1.3.0 installed on the PC; family (owner + 2 parents) set up; first family clip recorded. Noted on-hold ideas: kid apps, invites, blur instead of delete.
- 2026-11-20 — Jax computer v1.3.0: family recording (computer + `/jax/family` page + server), red on-screen Recording sign with Stop, filter allows family-size groups.
- 2026-11-20 — Built and installed the Jax computer v1.3.0 installer on the Windows PC.
- 2026-11-20 — Jax computer v1.3.1: the Family window opened behind other windows and was taller than a laptop screen (Start button hidden), so the tray button looked like it did nothing. It now pops to the front and fits the screen. Built and installed on the PC.
