# StepGuide

**StepGuide** is a Chrome and Microsoft Edge browser extension (Manifest V3) that
guides a person through a website **one simple step at a time**. It opens in a
side panel next to the page, shows one short instruction, and highlights the exact
button or field to use — with an arrow that says *Click here*.

The user does everything themselves. StepGuide **never** clicks, types, submits,
connects, applies, messages, scrapes, or automates anything. It only *shows* and
*waits*.

Two guides ship in this MVP: **“Build Your LinkedIn Profile”** and **“Send Your
First Email in Gmail.”** The Gmail guide was added with *data only* (a guide file
plus one registry line) — no engine, finder, panel, or content-script changes —
to demonstrate the extensibility path below.

---

## What it does

- Explains one action at a time in very simple language.
- Highlights the correct button/field/section on the page and scrolls it into view.
- Waits for the user to do the action, then shows the next step.
- Detects reliable signals (like a page change) to move forward — but when it is
  unsure, it **never** moves on its own; it asks the user to press **Next**.
- Reads instructions aloud (browser speech), supports full keyboard use, uses large
  high-contrast text, and shows only one task at a time.
- Degrades gracefully: if a button can’t be found, it shows a plain-language
  fallback plus **Try again** and **Skip step** — it never crashes.

## What it will NOT do (by design)

No AI API. No backend. No accounts. No passwords. It does not read private
messages, scrape profiles, send connection requests, send messages, apply for
jobs, or fill/submit any field for you. It only runs on a page **after you start a
guide**.

---

## Install (load the unpacked extension)

1. **Build it** (produces the `dist/` folder the browser loads):
   ```bash
   cd stepguide
   npm install
   npm run build
   ```
2. Open your browser’s extensions page:
   - **Chrome:** go to `chrome://extensions`
   - **Edge:** go to `edge://extensions`
3. Turn on **Developer mode** (toggle, usually top-right).
4. Click **Load unpacked** and select the `stepguide/dist` folder.
5. StepGuide appears in your toolbar. Click its icon to open the side panel.
   (Pin it from the puzzle-piece menu if you don’t see it.)

> Requires a Chromium browser version **116+** (for the Side Panel API).

### Try it without LinkedIn

Open any normal web page, click the StepGuide icon, and choose **“StepGuide Demo.”**
It walks through three steps and highlights a link and a heading so you can see the
overlay, scrolling, and controls working.

### Run it on LinkedIn

1. Go to `https://www.linkedin.com` and sign in.
2. Click the StepGuide icon to open the side panel.
3. Choose **“Build Your LinkedIn Profile”** and follow along.

---

## How it works (architecture)

| Part | File | Job |
|---|---|---|
| Background service worker | `src/background.ts` | Opens the side panel when the toolbar icon is clicked. Nothing else. |
| Side panel (React) | `src/sidepanel/*` | The whole UI: guide list, current step, controls, progress, read-aloud, fallback. |
| Content script | `src/content.ts` | Injected **on demand** into the current tab. Finds elements, draws the highlight, and watches for a step’s completion. Read-only + overlay-only. |
| Element finder | `src/services/element-finder.ts` | Resilient, multi-strategy element location. Pure DOM, unit-tested. |
| Highlighter | `src/services/highlighter.ts` | Non-blocking outline + “Click here” arrow. |
| Step engine | `src/services/step-engine.ts` | Pure state machine over a guide + progress. Unit-tested. |
| Storage | `src/services/storage.ts` | `chrome.storage.local` progress + local failure log. |
| Speech | `src/services/speech.ts` | Read-aloud via the browser SpeechSynthesis API. |
| Guides | `src/guides/*` | Data-only guide definitions + a registry. |

The side panel and content script talk over a typed message protocol
(`src/types.ts`, `src/messaging.ts`).

### Why the build runs twice

MV3 content scripts cannot be ES modules, but the React side panel needs them.
So the build has two passes:

- `vite.config.ts` builds the **side panel** and **background** as ES modules.
- `vite.content.config.ts` builds the **content script** as a single self-contained
  IIFE (`content.js`) with everything inlined.

`npm run build` runs `icons → typecheck → panel → content` in order.

### On-demand injection & permissions

The extension declares **no host permissions** and no always-on content scripts.
When you start a guide, the side panel uses the `activeTab` grant (given when you
click the toolbar icon) plus `scripting` to inject `content.js`/`content.css` into
the current tab. This is the minimum footprint: StepGuide touches a page only while
you are actively running a guide on it.

Permissions requested: `sidePanel`, `storage`, `scripting`, `activeTab`.

---

## Privacy

StepGuide is private by design:

- **No profile data is transmitted.** Nothing you see or type is sent anywhere.
- **No private messages are read.** The content script only looks for the specific
  buttons/fields a step needs, and only to highlight them.
- **No automated LinkedIn actions occur.** It never clicks, types, connects,
  messages, or applies. You perform every action.
- **No external server is used.** There is no backend and no AI API.
- **Everything stays on your device.** Progress and a small local debug log of
  “couldn’t find element” events live in `chrome.storage.local` and never leave the
  browser. Removing the extension removes them.

---

## Adding another website guide later

The engine is generic — you only add **data**, no rewrites:

1. Create `src/guides/my-site-guide.ts` exporting a `Guide` (see `types.ts`):
   ```ts
   import type { Guide } from "../types";
   export const mySiteGuide: Guide = {
     id: "my-site",
     title: "Do the thing on My Site",
     description: "A short, friendly description.",
     supportedDomains: ["mysite.com"],   // "*" = any page
     steps: [
       {
         id: "step-1",
         title: "Open the page",
         instruction: "One short sentence telling the user what to do.",
         spokenInstruction: "Optional read-aloud wording.",
         pageMatch: ["mysite.com/settings"],
         target: {
           ariaLabels: ["Settings"],
           visibleTexts: ["Settings"],
           roles: ["button"],
           selectors: ["a[href*='settings']"],
           nearbyTexts: ["Account"],
         },
         expectedAction: "click",
         completionCheck: { type: "url_contains", value: "/settings" },
         fallbackInstruction: "Plain-language backup if the button can’t be found.",
       },
       // ...more steps
     ],
   };
   ```
2. Register it in `src/guides/index.ts`:
   ```ts
   import { mySiteGuide } from "./my-site-guide";
   export const guides: Guide[] = [linkedinProfileGuide, mySiteGuide, sampleGuide];
   ```
3. `npm run build` and reload the unpacked extension.

**Tips for resilient targets:** give several strategies, ordered strong→weak
(aria-label → role → visible text → nearby heading → data attribute → CSS
selector). Prefer `completionCheck: { type: "manual" }` whenever auto-detection
would be unreliable — the user’s **Next** button is always the safe fallback.
Only `url_contains` / `url_not_contains` auto-advance; other checks just nudge the
user to press Next.

---

## Development

```bash
npm install
npm run dev        # vite build --watch (rebuilds dist/ on change; reload the extension)
npm run typecheck  # tsc --noEmit
npm test           # vitest unit tests (step engine + element finder)
npm run build      # full production build into dist/
```

See **TESTING.md** for the manual test checklist, **CHANGELOG.md** for history, and
**TODO.md** for known gaps.
