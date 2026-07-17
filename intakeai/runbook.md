# Rachel Runbook — what to do when you get an alert

This is a plain-language guide. You do **not** need to be a coder. When Rachel (the AI
phone assistant) breaks, you'll get a **text message**. Find the matching section
below and follow the steps in order. Stop as soon as it's working again.

**Where you do most of these fixes:** the **Railway dashboard** (railway.app) → your
project → the **IntakeAI** service. Two tabs matter:
- **Variables** — where API keys and settings live (this is where you swap a key).
- **Deployments** → **View Logs** — where you can read what's happening.

After changing any Variable, Railway **redeploys automatically** (takes ~1–3 minutes).
That redeploy is also how you "restart the service."

---

## The alert texts and what they mean

You'll get one of these. Match the first line of your text to a section below.

| The text says… | Go to |
|---|---|
| ⚠️ Rachel is broken: **ElevenLabs (voice)** is DOWN | [ElevenLabs / voice](#elevenlabs-voice-is-down) |
| ⚠️ Rachel is broken: **Deepgram (speech-to-text)** is DOWN | [Deepgram / hearing](#deepgram-speech-to-text-is-down) |
| ⚠️ Rachel is broken: **Twilio (calls)** is DOWN | [Twilio / calls](#twilio-calls-is-down) |
| 🔄 Rachel: … **failed over to the BACKUP key** | [Failover happened](#failover-happened) |
| ✅ Rachel recovered | Nothing to do — it fixed itself. |
| Callers say the audio is **distorted / robotic** | [Audio sounds wrong](#audio-sounds-wrong-distorted-or-robotic) |

The system **tries to fix itself first** (it retries, and swaps to a backup key if you
set one up). You only get a text when it **couldn't** fix it on its own.

---

## ElevenLabs (voice) is DOWN

**What it means:** Rachel can't generate speech, so callers hear silence or a cut-off voice.

The text will name the likely cause. Do the matching one:

1. **"character quota is used up" / "over quota"**
   - You've run out of ElevenLabs voice credits for the month.
   - Fix: log in to **elevenlabs.io** → **Subscription** → upgrade the plan, or wait
     for the monthly reset. Nothing to change in Railway.

2. **"rejected the key (401)"**
   - The API key is wrong or was changed.
   - Fix: get a fresh key at **elevenlabs.io → Profile → API Keys** (copy it), then in
     **Railway → Variables**, update **`ELEVENLABS_API_KEY`** with the new value and save.
     Railway redeploys automatically.

3. **"Can't reach ElevenLabs" / "outage" / "returned 5xx"**
   - ElevenLabs itself is having problems — not something you broke.
   - Fix: check **status.elevenlabs.io**. If they report an outage, wait it out; you'll
     get a ✅ recovered text when it's back. If you set up a backup key (see
     [Failover](#failover-happened)), it may already have switched over.

---

## Deepgram (speech-to-text) is DOWN

**What it means:** Rachel can't understand what callers say.

1. **"rejected the key (401/403)" / "out of credit"**
   - The key is wrong/expired, or the Deepgram account is out of credit.
   - Fix: log in to **console.deepgram.com** → check the balance (add credit if empty),
     or create a new API key. If you made a new key, update **`DEEPGRAM_API_KEY`** in
     **Railway → Variables** and save.

2. **"Can't reach Deepgram" / "outage" / "returned 5xx"**
   - Deepgram is having problems. Check **status.deepgram.com** and wait; you'll get a
     ✅ recovered text when it's back.

---

## Twilio (calls) is DOWN

**What it means:** the phone line itself may not be working.

1. **"rejected the credentials (401)"**
   - The Twilio auth token is wrong or was rotated.
   - Fix: log in to **console.twilio.com** → **Account → API keys & tokens** → copy the
     **Auth Token**, then update **`TWILIO_AUTH_TOKEN`** in **Railway → Variables**.
     (The account SID is **`TWILIO_ACCOUNT_SID`** if that's also wrong.)

2. **"Can't reach Twilio" / "outage" / "returned 5xx"**
   - Twilio is having problems. Check **status.twilio.com** and wait.

3. **Callers say it rings but Rachel never answers** (even with no alert)
   - The phone number's webhook may be misconfigured. In **console.twilio.com** →
     **Phone Numbers** → your number → the **"A call comes in"** webhook should point to
     your app's `/api/phone/inbound`. If unsure, contact whoever set it up.

---

## Failover happened

You got a **🔄 failed over to the BACKUP key** text.

**What it means:** the primary key for that service stopped working, and the system
automatically switched to the **backup key** you configured. **Rachel is still working
right now** on the backup — but you should fix the primary key when you get a chance,
because if the backup also fails there's nothing left.

- Fix the primary key using the matching section above (ElevenLabs / Deepgram).
- The switch to backup lasts until the next redeploy. After you fix and redeploy,
  it's back on the primary.

**To set up backup keys** (recommended, do this once): in **Railway → Variables**, add:
- **`ELEVENLABS_API_KEY_BACKUP`** — a second ElevenLabs key (e.g., from a second account).
- **`DEEPGRAM_API_KEY_BACKUP`** — a second Deepgram key.

If these aren't set, the system just retries and texts you (no auto-failover).

---

## Audio sounds wrong (distorted or robotic)

Callers report Rachel's voice is garbled, staticky, or robotic — but you may get **no**
alert (the services are technically "up").

1. **First, just restart the service:** in **Railway → Deployments**, open the latest
   deployment and click **Redeploy** (or push any change). This clears any bad cached
   audio and reconnects.
2. **Check the logs for the real format:** **Railway → View Logs**, type `ulaw-tts` in
   the search. A line like `[ulaw-tts] WAV fmt=1 rate=16000 …` tells you ElevenLabs is
   sending an unexpected audio format/rate (the app now auto-corrects this, but the line
   confirms the cause).
3. If it persists, it's likely an ElevenLabs-side change — check **status.elevenlabs.io**
   and consider the backup key.

---

## How to set up outside monitoring (recommended, 5 minutes)

The built-in monitor can't text you if the **whole server** is down (it's down too).
An outside monitor covers that. Free option — **UptimeRobot**:

1. Sign up at **uptimerobot.com**.
2. **Add New Monitor** → type **HTTP(s)**.
3. URL: **`https://www.myintakeai.com/api/health/rachel`**
4. Monitoring interval: **5 minutes**.
5. Under **"Alert When Down"**, add your phone/email.

That page returns **OK (200)** when Twilio, Deepgram, and ElevenLabs are all healthy,
and **error (503)** when any is down — so UptimeRobot will alert you either way.

---

## Quick reference

- **Alert phone:** set by the **`HEALTH_ALERT_PHONE`** variable in Railway. (If it's not
  set, alerts go to the owner number.)
- **How often it checks:** every 3 minutes.
- **How to restart everything:** Railway → Deployments → **Redeploy**.
- **How to swap any API key:** Railway → Variables → edit the value → save (auto-redeploys).
- **Health status page:** `https://www.myintakeai.com/api/health/rachel`
- **Logs:** Railway → your service → **View Logs** (search `[health]` to see each check).
