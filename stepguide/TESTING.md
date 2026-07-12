# StepGuide — Testing

## Automated tests

```bash
npm test
```

Covers the two pieces of pure logic:

- **step-engine** — create/next/back/skip/restart, done transitions, progress %,
  idempotent completion, guards on first/last step.
- **element-finder** — each strategy (aria-label, role, visible text, nearby
  heading, selector), priority order, hidden-element rejection, invalid-selector
  safety, non-existence.

`npm run build` also runs `tsc --noEmit`, so a green build means the whole
TypeScript project typechecks.

> The React side panel, the content-script messaging, and the on-page highlight
> need a real browser extension runtime, so they are covered by the manual
> checklist below rather than by unit tests.

## Manual test checklist

Build first: `npm run build`, then load `dist/` unpacked (see README).

### Setup / panel
- [ ] Clicking the toolbar icon opens the StepGuide side panel.
- [ ] The home screen lists **Build Your LinkedIn Profile** and **StepGuide Demo**.

### Demo guide (works on any page, e.g. `example.com` or a Wikipedia article)
- [ ] Start **StepGuide Demo**. Step 1 of 3 shows.
- [ ] Press **Show me** → a blue outline + “Click here” label appears over a link and
      it scrolls into view. You can still click the link (overlay does not block).
- [ ] Press **Next** → the old highlight clears; step 2 highlights a heading.
- [ ] Press **Back** → returns to step 1; **Back** is disabled on step 1.
- [ ] Press **Skip** → advances without marking complete.
- [ ] Reach step 3, press **Next** → “You finished” screen with **Start again** /
      **Back to guides**.
- [ ] Progress bar grows as steps complete.

### Read-aloud & accessibility
- [ ] **Read aloud** / **Repeat** speaks the current instruction.
- [ ] Ticking **Read each step out loud automatically** speaks on each new step.
- [ ] Tab key moves focus through all buttons; focused controls show a thick amber ring.
- [ ] Text is large and high-contrast; only one task is on screen at a time.

### Persistence
- [ ] Advance a few steps, close the panel, reopen, start the same guide → it resumes
      where you left off (unless the guide was finished).
- [ ] Finish the guide, start again → it begins at step 1.

### Fallback / error handling
- [ ] On a page where a step’s element is absent, press **Show me** → the panel shows
      “I cannot find that button on this version of the page,” the step’s fallback
      instruction, and **Try again** / **Skip step**.
- [ ] **Try again** re-attempts the highlight; **Skip step** advances.
- [ ] On a page that can’t be scripted (e.g. `chrome://extensions`), the panel shows
      “I can’t work on this page.”

### LinkedIn guide (needs a LinkedIn account)
- [ ] Start **Build Your LinkedIn Profile** while not on `/in/` → a notice says to open
      your profile.
- [ ] Step 1: navigating to your profile (URL contains `/in/`) auto-advances.
- [ ] Intro pencil, headline field, About edit, Skills add — each **Show me** outlines
      the right control (or shows the fallback if LinkedIn changed its markup).
- [ ] Saving the intro/About dialog nudges “It looks like you did it. Press Next.”
      (it never auto-advances on these).
- [ ] The extension never types or clicks for you at any point.

### Debug log
- [ ] After a not-found event, open the service worker / panel devtools console and run
      `chrome.storage.local.get('failures')` → the failed step is recorded locally
      (guideId, stepId, reason, url, timestamp).
