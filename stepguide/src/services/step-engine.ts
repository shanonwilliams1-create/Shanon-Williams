// The step engine is a pure state machine over a Guide and its GuideProgress.
// It has no DOM or chrome dependencies so it is fully unit-testable. The side
// panel owns side effects (persistence, messaging); this module only computes
// the next progress state.

import type { Guide, GuideProgress, GuideStep } from "../types";

/** A fresh progress object at step 0. `now` is injectable for testing. */
export function createProgress(guide: Guide, now: number = Date.now()): GuideProgress {
  return {
    guideId: guide.id,
    currentStepIndex: 0,
    completedStepIds: [],
    startedAt: now,
    updatedAt: now,
    done: guide.steps.length === 0,
  };
}

export function currentStep(guide: Guide, progress: GuideProgress): GuideStep | null {
  if (progress.done) return null;
  return guide.steps[progress.currentStepIndex] ?? null;
}

export function totalSteps(guide: Guide): number {
  return guide.steps.length;
}

/** 0–100 based on how many distinct steps are marked complete (100 when done). */
export function progressPercent(guide: Guide, progress: GuideProgress): number {
  const total = guide.steps.length;
  if (total === 0) return 100;
  if (progress.done) return 100;
  const completed = new Set(progress.completedStepIds).size;
  return Math.round((completed / total) * 100);
}

function withCompleted(progress: GuideProgress, stepId: string): string[] {
  return progress.completedStepIds.includes(stepId)
    ? progress.completedStepIds
    : [...progress.completedStepIds, stepId];
}

/** Mark a specific step complete without moving the pointer (used by auto-detection). */
export function markStepComplete(
  guide: Guide,
  progress: GuideProgress,
  stepId: string,
  now: number = Date.now(),
): GuideProgress {
  if (!guide.steps.some((s) => s.id === stepId)) return progress;
  return { ...progress, completedStepIds: withCompleted(progress, stepId), updatedAt: now };
}

/** Advance to the next step, marking the current one complete. */
export function next(guide: Guide, progress: GuideProgress, now: number = Date.now()): GuideProgress {
  if (progress.done) return progress;
  const step = guide.steps[progress.currentStepIndex];
  const completedStepIds = step ? withCompleted(progress, step.id) : progress.completedStepIds;
  const isLast = progress.currentStepIndex >= guide.steps.length - 1;
  return {
    ...progress,
    completedStepIds,
    currentStepIndex: isLast ? progress.currentStepIndex : progress.currentStepIndex + 1,
    done: isLast,
    updatedAt: now,
  };
}

/** Skip forward without marking the current step complete. */
export function skip(guide: Guide, progress: GuideProgress, now: number = Date.now()): GuideProgress {
  if (progress.done) return progress;
  const isLast = progress.currentStepIndex >= guide.steps.length - 1;
  return {
    ...progress,
    currentStepIndex: isLast ? progress.currentStepIndex : progress.currentStepIndex + 1,
    done: isLast,
    updatedAt: now,
  };
}

/** Go back one step. Clears the done flag if we were at the end. */
export function back(_guide: Guide, progress: GuideProgress, now: number = Date.now()): GuideProgress {
  if (progress.currentStepIndex === 0 && !progress.done) return progress;
  return {
    ...progress,
    currentStepIndex: Math.max(0, progress.currentStepIndex - (progress.done ? 0 : 1)),
    done: false,
    updatedAt: now,
  };
}

/** Restart from the beginning, clearing completion. */
export function restart(guide: Guide, now: number = Date.now()): GuideProgress {
  return createProgress(guide, now);
}

export function isFirstStep(progress: GuideProgress): boolean {
  return progress.currentStepIndex === 0 && !progress.done;
}

export function isLastStep(guide: Guide, progress: GuideProgress): boolean {
  return progress.currentStepIndex >= guide.steps.length - 1;
}
