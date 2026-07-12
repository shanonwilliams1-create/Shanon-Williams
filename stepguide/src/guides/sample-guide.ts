import type { Guide } from "../types";

// A tiny three-step guide that works on almost any web page. Used to verify
// highlighting, scrolling, and the step controls without needing LinkedIn.
// pageMatch is empty, so it applies everywhere.
export const sampleGuide: Guide = {
  id: "sample-demo",
  title: "StepGuide Demo",
  description: "A quick three-step demo you can run on any web page.",
  supportedDomains: ["*"],
  steps: [
    {
      id: "demo-link",
      title: "Find a link",
      instruction: "Look at the blue box. It points to a link on this page. You do not have to click it.",
      spokenInstruction: "Look at the blue box. It points to a link on this page.",
      pageMatch: [],
      target: { roles: ["link"], selectors: ["a[href]"] },
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Look for any underlined or coloured word you could click. Then press Next.",
    },
    {
      id: "demo-heading",
      title: "Find a heading",
      instruction: "Now look at the big title of this page. The blue box points to it.",
      pageMatch: [],
      target: { roles: ["heading"], selectors: ["h1", "h2"] },
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Look for the largest text near the top of the page. Then press Next.",
    },
    {
      id: "demo-done",
      title: "All done",
      instruction: "Great job. You finished the demo. Press Next to complete it.",
      pageMatch: [],
      target: {},
      expectedAction: "manual_confirmation",
      completionCheck: { type: "manual" },
      fallbackInstruction: "Press Next to finish.",
    },
  ],
};
