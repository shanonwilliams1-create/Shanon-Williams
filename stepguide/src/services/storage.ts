// Thin wrapper around chrome.storage.local. Everything StepGuide stores stays
// on the user's device: guide progress and a small local failure log used for
// debugging when an element cannot be found. Nothing is ever transmitted.

import type { FailureLog, GuideProgress } from "../types";

const PROGRESS_PREFIX = "progress:";
const FAILURES_KEY = "failures";
const MAX_FAILURES = 100;

function progressKey(guideId: string): string {
  return `${PROGRESS_PREFIX}${guideId}`;
}

export async function loadProgress(guideId: string): Promise<GuideProgress | null> {
  const key = progressKey(guideId);
  const res = await chrome.storage.local.get(key);
  return (res[key] as GuideProgress | undefined) ?? null;
}

export async function saveProgress(progress: GuideProgress): Promise<void> {
  await chrome.storage.local.set({ [progressKey(progress.guideId)]: progress });
}

export async function clearProgress(guideId: string): Promise<void> {
  await chrome.storage.local.remove(progressKey(guideId));
}

export async function recordFailure(failure: FailureLog): Promise<void> {
  const res = await chrome.storage.local.get(FAILURES_KEY);
  const list = (res[FAILURES_KEY] as FailureLog[] | undefined) ?? [];
  list.push(failure);
  // Keep only the most recent entries so the log cannot grow unbounded.
  const trimmed = list.slice(-MAX_FAILURES);
  await chrome.storage.local.set({ [FAILURES_KEY]: trimmed });
}

export async function getFailures(): Promise<FailureLog[]> {
  const res = await chrome.storage.local.get(FAILURES_KEY);
  return (res[FAILURES_KEY] as FailureLog[] | undefined) ?? [];
}

export async function clearFailures(): Promise<void> {
  await chrome.storage.local.remove(FAILURES_KEY);
}
