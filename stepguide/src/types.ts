// Shared data structures for StepGuide.
// These types are used by the side panel, the content script, and the
// background service worker. Keep them free of DOM/chrome references so the
// pure logic that imports them (step-engine) stays unit-testable.

/** How the user is expected to complete a step. */
export type ExpectedAction =
  | "click"
  | "type"
  | "page_change"
  | "element_appears"
  | "manual_confirmation";

/** Strategies the element-finder uses, in priority order. */
export type TargetSpec = {
  ariaLabels?: string[];
  visibleTexts?: string[];
  roles?: string[];
  selectors?: string[];
  nearbyTexts?: string[];
  /** Optional data-* attribute hints, e.g. { "data-control-name": "edit_topcard" }. */
  dataAttributes?: Record<string, string>;
};

/**
 * How the content script decides a step is done. When we cannot be confident,
 * we DO NOT auto-advance — the user confirms with the Next button instead.
 */
export type CompletionCheck = {
  /**
   * - "url_contains": page URL includes `value`
   * - "url_not_contains": page URL no longer includes `value`
   * - "element_appears": an element matching the step target now exists
   * - "element_disappears": the target element is gone (e.g. a dialog closed)
   * - "manual": never auto-detected; user presses Next
   */
  type:
    | "url_contains"
    | "url_not_contains"
    | "element_appears"
    | "element_disappears"
    | "manual";
  value?: string;
};

export type GuideStep = {
  id: string;
  title: string;
  /** One short instruction, plain language. */
  instruction: string;
  /** Optional read-aloud override; falls back to `instruction`. */
  spokenInstruction?: string;
  /** URL fragments this step applies to (any match = ok). Empty = any page. */
  pageMatch: string[];
  target: TargetSpec;
  expectedAction: ExpectedAction;
  completionCheck?: CompletionCheck;
  /** Shown when the element cannot be found, or when the user asks for help. */
  fallbackInstruction: string;
};

export type Guide = {
  id: string;
  title: string;
  description: string;
  supportedDomains: string[];
  steps: GuideStep[];
};

/** Persisted per-guide progress. */
export type GuideProgress = {
  guideId: string;
  currentStepIndex: number;
  completedStepIds: string[];
  startedAt: number;
  updatedAt: number;
  done: boolean;
};

/** A recorded element-finding failure, kept locally for debugging. */
export type FailureLog = {
  guideId: string;
  stepId: string;
  reason: string;
  url: string;
  at: number;
};

// ---------------------------------------------------------------------------
// Message protocol between side panel <-> content script.
// The side panel sends requests to the active tab's content script and listens
// for asynchronous events the content script pushes back.
// ---------------------------------------------------------------------------

/** Sent from the side panel to the content script (request/response). */
export type PanelToContent =
  | { type: "PING" }
  | { type: "GET_PAGE_INFO" }
  | { type: "HIGHLIGHT"; target: TargetSpec; label: string }
  | { type: "CLEAR_HIGHLIGHT" }
  | { type: "FIND_ELEMENT"; target: TargetSpec }
  | { type: "WATCH_STEP"; step: GuideStep }
  | { type: "STOP_WATCH" };

/** Content script responses to PanelToContent requests. */
export type ContentResponse =
  | { ok: true; type: "PONG" }
  | { ok: true; type: "PAGE_INFO"; url: string; title: string }
  | { ok: true; type: "HIGHLIGHTED" }
  | { ok: true; type: "CLEARED" }
  | { ok: true; type: "FIND_RESULT"; found: boolean; strategy?: string }
  | { ok: true; type: "WATCHING" }
  | { ok: false; error: string };

/** Pushed from the content script to the side panel (fire-and-forget event). */
export type ContentEvent =
  | { type: "STEP_COMPLETED"; stepId: string }
  | { type: "URL_CHANGED"; url: string };

export const isContentEvent = (m: unknown): m is ContentEvent =>
  typeof m === "object" &&
  m !== null &&
  "type" in m &&
  (m as { type: string }).type in { STEP_COMPLETED: 1, URL_CHANGED: 1 };
