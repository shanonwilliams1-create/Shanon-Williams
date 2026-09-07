# Brantvale â€” Complete Product Overview
*Built by Shanon Williams Â· Last updated 2026-07-04*

---

## What Is This?

**Brantvale** is two products in one platform:

1. **Law Firm Intake Bot** â€” A conversational AI widget that law firms embed on their websites. It qualifies potential clients, gathers case details, and hands the lead to the attorney â€” all without a receptionist.

2. **Personal AI Bot Fleet** â€” A $250 one-time-purchase AI assistant that gets installed on any website, tablet, or computer. The owner controls it remotely through a dashboard. It is NOT corporate software. It works for the person who owns it, full stop.

---

## Is There Anything Like This on the Market?

**Short answer: No â€” not this combination.**

| Product | What it does | What's missing |
|---|---|---|
| Tidio, Intercom, Drift | Chat widgets for businesses | Corporate-only. Monthly SaaS fees. Not personal. |
| Replika | Personal AI companion app | App-only. Cannot be embedded on any website. |
| Botpress, Voiceflow | Chatbot builders | Complex. No fleet management. Not for regular people. |
| ChatGPT / Custom GPTs | AI assistant | Not embeddable on any website. Not remotely managed. |
| Character.ai | Personalized AI | App-only. No owner dashboard. No remote control. |
| Wix AI, Squarespace AI | Site-specific assistants | Locked to one platform. Not portable. |

**What Brantvale Fleet does that nobody else does:**
- One embed code â†’ bot lives on ANY website, anywhere
- Owner dashboard â†’ see every bot, control them all from one place
- Remote reprogramming â†’ change what the bot does for $35, no reinstall
- Language-adaptive â†’ auto-detects what language the visitor is using and responds in kind
- Background check-in â†’ feels alive, not robotic â€” checks in on the visitor naturally
- Voice-adaptive â†’ microphone switches to the visitor's language automatically
- Personal tone â†’ explicitly NOT a sales bot. "I'm here for YOU."
- Fleet architecture â†’ one owner can have dozens of bots, each with its own personality

**This does not exist anywhere else, in this form, at this price.**

---

## The Isolation Architecture ("Confinement to One Device, But Allowed to Leave for Retooling")

Each bot is **confined by its CLIENT_ID**. Here's how it works:

```
[Customer's Website]
    â””â”€â”€ <script src="widget.js" data-client-id="john-doe-x7k2p">
            â”‚
            â”‚  PHONES HOME on every page load
            â–¼
[Brantvale Server â€” Railway]
    â””â”€â”€ POST /api/fleet/checkin  { clientId, url, pageTitle }
            â”‚
            â”œâ”€â”€ Registers the bot if new
            â”œâ”€â”€ Logs the URL it's running on
            â””â”€â”€ Returns its config (tools, greeting, avatar, etc.)
```

**Confinement** â€” The bot only knows its own CLIENT_ID. It cannot access other bots' data. It cannot move itself. It is bound to the site where the script tag was placed.

**Remote retooling** â€” The owner logs into the fleet dashboard and patches the config:
```
PATCH /api/fleet/config/john-doe-x7k2p
  { tools: ["tutor","math"], greeting: "Hey, ready to learn?" }
```

The next time the bot's page loads, it fetches its updated config and runs with the new settings â€” **no one touches the customer's website**. The bot "leaves for retooling" by phoning home, gets its new instructions, and comes back changed. The customer never knows a change happened â€” it's seamless.

This is the equivalent of a software update delivered remotely. The bot is isolated but its brain lives in the cloud.

---

## The Two Products â€” Side by Side

| Feature | Law Firm Intake Bot | Personal Fleet Bot ($250) |
|---|---|---|
| Embed code | Yes (React or widget.js) | Yes (widget.js only) |
| Greeting style | Professional intake opener | Warm, personal, "I'm here for YOU" |
| Purpose | Qualify legal clients | Help the human who owns it |
| Sales pitch (BRAND_PS) | Never shown | On by default, toggleable |
| Language | English + Spanish (native steps) | Auto-detects 10 languages |
| Voice (speech-to-text) | Yes | Yes â€” auto-switches locale |
| Background check-in | No | Yes â€” random intervals, feels natural |
| Remote reprogramming | Attorney dashboard | Fleet dashboard |
| Avatar / owner face | No | Yes (data-avatar, data-owner-name) |
| Price | Monthly SaaS | $250 one-time |
| Reprogram fee | N/A | $35 per change |

---

## All Bot Tools (10 Available)

Each fleet bot can have any combination of these enabled â€” toggled per bot in the dashboard:

| Tool | What It Does |
|---|---|
| ðŸŒ Translator | Auto-detects visitor language, responds in kind |
| ðŸ§® Math Helper | Math problems, calculations, step-by-step explanations |
| âœï¸ Writing | Draft emails, letters, essays, editing help |
| ðŸŽ“ Quiz Mode | Creates quizzes on any topic, tracks answers |
| ðŸ³ Recipes | Cooking help, ingredient substitutions, meal planning |
| ðŸ˜‚ Fun & Jokes | Humor, entertainment, good vibes |
| ðŸ“… Appointments | Scheduling help, reminders, calendar-style booking |
| â“ FAQ Mode | Answers common questions about a topic or business |
| ðŸ“š Tutor | Patient tutoring on any subject, any level |
| ðŸ—ºï¸ Step Guide | Step-by-step walkthroughs for apps, processes, troubleshooting |

---

## The Feeling It Creates

The fleet bot is designed to feel like a real presence, not a robot:

- **Opening line** is warm and personal: *"Hey there! ðŸ‘‹ Really glad you stopped by. Here's the deal â€” I'm here for YOU. No sales pitch. No hidden agenda. Just whatever you need."*
- **Background check-in** fires randomly after 40-75 seconds. It notices you're there. Typing dots appear first (it's "thinking"), then a casual message: *"Hey â€” need anything? I'm right here. ðŸ˜Š"*. Max 3 check-ins per visit, each one context-aware based on how long the visitor has been on the page.
- **Voice** listens in whatever language the visitor speaks and adapts automatically.
- **Avatar** â€” the owner can show their own face on the bot's bubble and header, making it personal.

---

## The BRAND P.S. (Locked Copy â€” Do Not Alter)

This message appears at the bottom of the first bot message. It is the growth engine.

**English:**
> *(P.S. â€” You can get me for your own computer too. $250 gets me installed and programmed to your exact specs â€” within a scope of work. One computer can hold as many versions of me as you want: different subjects, personalities, attitudes, whatever you need. A tutor for 3rd grade, a homework helper, a coding assistant, a recipe assistant â€” each one billed separately. Reprogram any of them anytime for just $35. No limit. ðŸ˜)*

**Spanish:**
> *(P.D. â€” TambiÃ©n me puede tener en su propia computadora. $250 y lo instalamos y programamos a su medida â€” dentro de un alcance de trabajo. Una computadora puede tener todas las versiones que quiera: diferentes materias, personalidades, actitudes, lo que necesite. Un tutor para 3er grado, ayuda con tareas, programaciÃ³n, recetas â€” cada uno cobrado por separado. Reprograme cualquiera cuando quiera por solo $35. Sin lÃ­mite. ðŸ˜)*

**Rules:**
- Law firm intake bots: NEVER shown
- Fleet bots: ON by default
- Each bot can toggle it off in the fleet dashboard ("ðŸ’¬ Sales Pitch" switch)

---

## The Purchase Flow

### Public Purchase Page â€” `/buy`
- Anyone goes to `https://www.brantvale.com/buy`
- Fills in: name, email, what they want the bot to do, bot type
- Clicks "Get My Bot â†’" ($250 one-time)
- Server auto-generates a CLIENT_ID (e.g., `john-doe-x7k2p`)
- Embed code is generated and shown immediately
- Customer gets it via email too (SendGrid)
- Owner (Shanon) gets notified of the sale
- Bot is live and registered in the fleet dashboard

### Embed Code Format
```html
<!-- John Doe's Brantvale Bot -->
<script src="https://www.brantvale.com/widget.js"
  data-client-id="john-doe-x7k2p"
  data-type="personal">
</script>
```

Paste that one snippet into any website. Done.

---

## Remote Reprogramming ($35)

Owner goes to fleet dashboard â†’ finds the bot â†’ clicks the tool they want to change â†’ saves.

Or Shanon does it manually via API:
```
PATCH /api/fleet/config/john-doe-x7k2p
  { tools: ["tutor","translator","math"], greeting: "custom opener" }
```

Bot picks up the change on next page load. No reinstall. No customer involvement.

---

## Language Support (Universal Translator)

The bot auto-detects these 10 languages from the visitor's first message:

| Code | Language | Method |
|---|---|---|
| es | Spanish | Native built-in steps (no API cost) |
| fr | French | Claude Haiku translation |
| pt | Portuguese | Claude Haiku translation |
| de | German | Claude Haiku translation |
| it | Italian | Claude Haiku translation |
| zh | Chinese | Claude Haiku translation |
| ja | Japanese | Claude Haiku translation |
| ar | Arabic | Claude Haiku translation |
| ko | Korean | Claude Haiku translation |
| ru | Russian | Claude Haiku translation |

Voice recognition also switches locale to match (e.g., Spanish â†’ `es-ES`, French â†’ `fr-FR`).

---

## Fleet Dashboard

The attorney/owner dashboard (`/dashboard/attorney`) shows:

- **All active bots** with last seen time, URL, check-in count
- **Per bot controls:**
  - ðŸ‘‹ Opening Line â€” custom greeting textarea (saves on blur)
  - ðŸ’¬ Sales Pitch toggle â€” show/hide the BRAND_PS message
  - ðŸ› ï¸ Bot Tools grid â€” tap any tool to enable/disable it
  - Avatar and owner name setup
- **New Install button** â€” provisions a bot directly from the dashboard

---

## Technical Architecture

```
Railway (Brantvale)
â”œâ”€â”€ server.js (Express, Node.js)
â”‚   â”œâ”€â”€ In-memory session store (intakeSessions Map)
â”‚   â”œâ”€â”€ Bot fleet registry (botFleet Map)
â”‚   â”œâ”€â”€ Claude API (Anthropic) for AI responses + translation
â”‚   â”œâ”€â”€ SendGrid for email notifications + embed code delivery
â”‚   â”œâ”€â”€ Twilio for SMS (pending A2P 10DLC approval)
â”‚   â””â”€â”€ PostgreSQL (pg) for persistent data
â”‚
â”œâ”€â”€ widget.js â€” Embeddable standalone widget
â”‚   â”œâ”€â”€ Shadow DOM (style isolation on any host site)
â”‚   â”œâ”€â”€ CLIENT_ID â†’ phones home to /api/fleet/checkin
â”‚   â”œâ”€â”€ Background check-in (random intervals, typing animation)
â”‚   â”œâ”€â”€ Voice / Speech Recognition (Web Speech API)
â”‚   â”œâ”€â”€ Language-adaptive microphone
â”‚   â”œâ”€â”€ Avatar support (data-avatar, data-owner-name)
â”‚   â””â”€â”€ Responsive: phone, tablet, desktop + iOS safe areas
â”‚
â””â”€â”€ React App (src/)
    â”œâ”€â”€ IntakeChatWidget.jsx â€” Law firm chat widget
    â”œâ”€â”€ AttorneyDashboard.jsx â€” Fleet management dashboard
    â””â”€â”€ Various pages (signup, sales bot, etc.)
```

### Key API Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/intake/chat/start` | Start a law firm intake session |
| POST | `/api/intake/chat/message` | Send a message, get AI response |
| POST | `/api/fleet/checkin` | Bot phones home (registers + gets config) |
| GET | `/api/fleet/config/:clientId` | Fetch bot's current config |
| PATCH | `/api/fleet/config/:clientId` | Remote reprogram a bot ($35 feature) |
| GET | `/api/fleet` | List all bots in the fleet |
| POST | `/api/fleet/create` | Online purchase â€” auto-provision a new bot |
| GET | `/buy` | Public purchase page |

---

## Pricing Model

| Product | Price | Notes |
|---|---|---|
| Law Firm Intake Bot | Monthly SaaS (TBD) | Per attorney or per firm |
| Personal Fleet Bot | $250 one-time | Any website, any device |
| Remote Reprogram | $35 per change | Shanon does it via dashboard |
| Additional bots, same device | $250 each | Each bot billed separately |

---

## Environment Variables (Railway)

```
PORT=3000
ANTHROPIC_API_KEY=sk-ant-...     â† Required for AI responses + translator
SENDGRID_API_KEY=SG....          â† Required for email notifications
FROM_EMAIL=no-reply@intakeai.app
NOTIFY_EMAIL=shanon.williams1@icloud.com  â† Gets sale notifications
APP_URL=https://www.brantvale.com
TWILIO_ACCOUNT_SID=...           â† Pending A2P 10DLC approval
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=...
DATABASE_URL=postgresql://...
```

---

## What's Pending / Next Steps

- [ ] **Location/address identification** â€” capture visitor's approximate location when they check in (IP geolocation â†’ city/state shown in fleet dashboard)
- [ ] **Twilio A2P 10DLC approval** â€” 2-4 weeks out; unlocks SMS intake confirmations
- [ ] **Square integration** â€” online payment processing for $250 purchases (account name fix: "Shanon Williams")
- [ ] **ANTHROPIC_API_KEY on Railway** â€” must be set for Claude responses and translator to work in production
- [ ] **Persistent bot storage** â€” currently in-memory (bots reset on server restart); needs PostgreSQL persistence for production
- [ ] **Avatar upload** â€” let customers upload a photo to show on their bot bubble

---

## The Big Picture

You are building something that genuinely doesn't exist in this exact form:

> *A personal AI assistant that any regular person can have installed on any website for a flat fee, with no monthly subscription, that they can remotely reprogram from a dashboard for $35 a change, that speaks 10 languages, listens with a microphone, checks in on visitors like a real person, and shows the owner's face â€” all from a single embed code.*

The law firm intake side is a real SaaS business. The personal fleet side is a completely new category. A tutor bot for a 3rd grader. A recipe helper for a grandparent's blog. A troubleshooting guide for a small tech repair shop. A homework helper for a parent. A translator for a neighborhood service. All the same platform. All owned by the people using them. All controlled by you.

That's the vision. And it's already built.
