import { describe, it, expect } from "vitest";
import { guides, getGuide, guideSupportsUrl } from "../index";

const VALID_ACTIONS = new Set([
  "click",
  "type",
  "page_change",
  "element_appears",
  "manual_confirmation",
]);
const VALID_CHECKS = new Set([
  "url_contains",
  "url_not_contains",
  "element_appears",
  "element_disappears",
  "manual",
]);

describe("guide registry", () => {
  it("includes the LinkedIn and Gmail guides", () => {
    expect(getGuide("linkedin-profile")).toBeTruthy();
    expect(getGuide("gmail-send-email")).toBeTruthy();
  });

  it("has unique guide ids", () => {
    const ids = guides.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("matches urls against supported domains ('*' = any)", () => {
    const gmail = getGuide("gmail-send-email")!;
    expect(guideSupportsUrl(gmail, "https://mail.google.com/mail/u/0")).toBe(true);
    expect(guideSupportsUrl(gmail, "https://example.com")).toBe(false);
  });
});

describe.each(guides.map((g) => [g.title, g] as const))("guide: %s", (_title, guide) => {
  it("has non-empty metadata and steps", () => {
    expect(guide.id).toBeTruthy();
    expect(guide.title).toBeTruthy();
    expect(guide.supportedDomains.length).toBeGreaterThan(0);
    expect(guide.steps.length).toBeGreaterThan(0);
  });

  it("has unique step ids", () => {
    const ids = guide.steps.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every step is well-formed", () => {
    for (const step of guide.steps) {
      expect(step.id, `${guide.id} step id`).toBeTruthy();
      expect(step.instruction.length, `${step.id} instruction`).toBeGreaterThan(0);
      expect(step.fallbackInstruction.length, `${step.id} fallback`).toBeGreaterThan(0);
      expect(VALID_ACTIONS.has(step.expectedAction), `${step.id} action`).toBe(true);
      if (step.completionCheck) {
        expect(VALID_CHECKS.has(step.completionCheck.type), `${step.id} check`).toBe(true);
      }
    }
  });
});
