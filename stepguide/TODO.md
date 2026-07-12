# TODO / Known gaps

Things intentionally left for later. None block the MVP.

## Verification still owed
- [ ] Real-browser pass of the manual checklist in **Chrome** and **Edge**
      (TESTING.md). The LinkedIn aria-labels/selectors are best-effort guesses and
      should be confirmed against the live site; update
      `src/guides/linkedin-profile-guide.ts` where they miss.

## Nice-to-haves
- [ ] A small in-panel viewer for the local failure log (currently only readable via
      `chrome.storage.local.get('failures')` in devtools).
- [ ] Remember the auto-read preference across sessions (store the toggle in
      `chrome.storage.local`).
- [ ] Re-highlight automatically on SPA navigation within a step (today the user
      presses **Show me** again after the page moves).
- [ ] Optional voice/rate picker for read-aloud.
- [ ] Replace placeholder icons with real branded artwork.
- [ ] A component test harness (e.g. React Testing Library + mocked `chrome`) for the
      side-panel control flow, to complement the manual checklist.
- [ ] More completion-detection strategies (e.g. detecting a toast/confirmation) where
      they can be made reliable enough to auto-advance.

## Future guides
- [x] Second website guide to prove the “data-only, no rewrite” extensibility path
      — added “Send Your First Email in Gmail” (`src/guides/gmail-send-email-guide.ts`).
- [ ] Confirm the Gmail aria-labels/selectors against the live site (same best-effort
      caveat as LinkedIn) and adjust where they miss.
