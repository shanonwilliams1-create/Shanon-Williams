import { describe, it, expect } from "vitest";
import type { Guide } from "../../types";
import {
  back,
  createProgress,
  currentStep,
  isFirstStep,
  isLastStep,
  markStepComplete,
  next,
  progressPercent,
  restart,
  skip,
} from "../step-engine";

const guide: Guide = {
  id: "g",
  title: "Test",
  description: "",
  supportedDomains: ["*"],
  steps: [
    { id: "s1", title: "1", instruction: "one", pageMatch: [], target: {}, expectedAction: "manual_confirmation", fallbackInstruction: "" },
    { id: "s2", title: "2", instruction: "two", pageMatch: [], target: {}, expectedAction: "manual_confirmation", fallbackInstruction: "" },
    { id: "s3", title: "3", instruction: "three", pageMatch: [], target: {}, expectedAction: "manual_confirmation", fallbackInstruction: "" },
  ],
};

const T = 1000; // fixed timestamp for determinism

describe("step-engine", () => {
  it("creates fresh progress at step 0", () => {
    const p = createProgress(guide, T);
    expect(p.currentStepIndex).toBe(0);
    expect(p.completedStepIds).toEqual([]);
    expect(p.done).toBe(false);
    expect(currentStep(guide, p)?.id).toBe("s1");
    expect(isFirstStep(p)).toBe(true);
  });

  it("advances and marks the current step complete", () => {
    let p = createProgress(guide, T);
    p = next(guide, p, T);
    expect(p.currentStepIndex).toBe(1);
    expect(p.completedStepIds).toEqual(["s1"]);
    expect(currentStep(guide, p)?.id).toBe("s2");
  });

  it("marks done after the last step and reports 100%", () => {
    let p = createProgress(guide, T);
    p = next(guide, p, T); // -> s2
    p = next(guide, p, T); // -> s3
    expect(isLastStep(guide, p)).toBe(true);
    p = next(guide, p, T); // completes s3
    expect(p.done).toBe(true);
    expect(currentStep(guide, p)).toBeNull();
    expect(progressPercent(guide, p)).toBe(100);
  });

  it("skip advances without marking complete", () => {
    let p = createProgress(guide, T);
    p = skip(guide, p, T);
    expect(p.currentStepIndex).toBe(1);
    expect(p.completedStepIds).toEqual([]);
  });

  it("back moves one step and clears done", () => {
    let p = createProgress(guide, T);
    p = next(guide, p, T);
    p = next(guide, p, T);
    p = next(guide, p, T); // done at s3
    expect(p.done).toBe(true);
    p = back(guide, p, T); // from done -> stay on last step, not done
    expect(p.done).toBe(false);
    expect(currentStep(guide, p)?.id).toBe("s3");
    p = back(guide, p, T);
    expect(currentStep(guide, p)?.id).toBe("s2");
  });

  it("back does nothing on the first step", () => {
    const p = createProgress(guide, T);
    expect(back(guide, p, T)).toEqual(p);
  });

  it("markStepComplete is idempotent and ignores unknown steps", () => {
    let p = createProgress(guide, T);
    p = markStepComplete(guide, p, "s1", T);
    p = markStepComplete(guide, p, "s1", T);
    p = markStepComplete(guide, p, "unknown", T);
    expect(p.completedStepIds).toEqual(["s1"]);
  });

  it("progressPercent reflects distinct completed steps", () => {
    let p = createProgress(guide, T);
    expect(progressPercent(guide, p)).toBe(0);
    p = next(guide, p, T);
    expect(progressPercent(guide, p)).toBe(33);
  });

  it("restart returns to a clean state", () => {
    let p = createProgress(guide, T);
    p = next(guide, p, T);
    p = restart(guide, T);
    expect(p.currentStepIndex).toBe(0);
    expect(p.completedStepIds).toEqual([]);
    expect(p.done).toBe(false);
  });
});
