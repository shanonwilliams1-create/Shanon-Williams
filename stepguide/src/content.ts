// Content script (injected on demand when the user starts a guide).
//
// Responsibilities — all read-only / overlay-only:
//   * find an element with the resilient finder
//   * highlight it (outline + "Click here" arrow) and scroll it into view
//   * watch for a step's completion signal and notify the side panel
//
// It NEVER types, clicks, submits, or reads private data. It only observes the
// page and draws overlays. The user performs every real action.

import "./content.css";
import { findElement } from "./services/element-finder";
import { highlight, clearHighlight } from "./services/highlighter";
import type {
  ContentEvent,
  ContentResponse,
  GuideStep,
  PanelToContent,
  TargetSpec,
} from "./types";

// Guard against duplicate injection: chrome.scripting may inject this file more
// than once. Running the listener setup twice would double-handle messages.
declare global {
  interface Window {
    __stepguideLoaded__?: boolean;
  }
}

if (!window.__stepguideLoaded__) {
  window.__stepguideLoaded__ = true;
  initStepGuide();
}

function initStepGuide(): void {
  let stopWatch: (() => void) | null = null;

  function sendEvent(event: ContentEvent): void {
    chrome.runtime.sendMessage(event).catch(() => {
      /* side panel may be closed; ignore */
    });
  }

  // Build a loose TargetSpec from a completion-check `value` string so we can
  // look for a dialog title / button by its text or aria-label.
  function specFromValue(value: string): TargetSpec {
    return { ariaLabels: [value], visibleTexts: [value], nearbyTexts: [value] };
  }

  function countMatches(spec: TargetSpec): number {
    // Count is coarse; we only care whether it goes up or down vs baseline.
    return findElement(spec) ? 1 : 0;
  }

  function watchStep(step: GuideStep): void {
    stopWatch?.();
    const check = step.completionCheck;
    if (!check || check.type === "manual") {
      stopWatch = null;
      return;
    }

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      sendEvent({ type: "STEP_COMPLETED", stepId: step.id });
      stopWatch?.();
    };

    if (check.type === "url_contains" || check.type === "url_not_contains") {
      const target = check.value ?? "";
      const test = () => {
        const has = window.location.href.includes(target);
        if (check.type === "url_contains" ? has : !has) finish();
      };
      const id = window.setInterval(test, 600);
      test();
      stopWatch = () => window.clearInterval(id);
      return;
    }

    // element_appears / element_disappears: compare against a baseline so we
    // react to a CHANGE, not to state that was already true when we started.
    const spec = check.value ? specFromValue(check.value) : step.target;
    const baseline = countMatches(spec);
    const test = () => {
      const now = countMatches(spec);
      if (check.type === "element_appears" && now > baseline) finish();
      if (check.type === "element_disappears" && now < baseline) finish();
    };
    const id = window.setInterval(test, 600);
    const observer = new MutationObserver(test);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
    stopWatch = () => {
      window.clearInterval(id);
      observer.disconnect();
    };
  }

  chrome.runtime.onMessage.addListener(
    (msg: PanelToContent, _sender, sendResponse: (r: ContentResponse) => void) => {
      try {
        switch (msg.type) {
          case "PING":
            sendResponse({ ok: true, type: "PONG" });
            return;

          case "GET_PAGE_INFO":
            sendResponse({ ok: true, type: "PAGE_INFO", url: window.location.href, title: document.title });
            return;

          case "FIND_ELEMENT": {
            const res = findElement(msg.target);
            sendResponse({ ok: true, type: "FIND_RESULT", found: !!res, strategy: res?.strategy });
            return;
          }

          case "HIGHLIGHT": {
            const res = findElement(msg.target);
            if (!res) {
              sendResponse({ ok: false, error: "not_found" });
              return;
            }
            highlight(res.element, msg.label);
            sendResponse({ ok: true, type: "HIGHLIGHTED" });
            return;
          }

          case "CLEAR_HIGHLIGHT":
            clearHighlight();
            sendResponse({ ok: true, type: "CLEARED" });
            return;

          case "WATCH_STEP":
            watchStep(msg.step);
            sendResponse({ ok: true, type: "WATCHING" });
            return;

          case "STOP_WATCH":
            stopWatch?.();
            stopWatch = null;
            sendResponse({ ok: true, type: "CLEARED" });
            return;

          default:
            sendResponse({ ok: false, error: "unknown_message" });
        }
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
      }
    },
  );

  // Notify the panel of SPA navigations so it can re-check page matches.
  let lastUrl = window.location.href;
  window.setInterval(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      sendEvent({ type: "URL_CHANGED", url: lastUrl });
    }
  }, 800);
}
