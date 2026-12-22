import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { BACKGROUND_INTERVAL_MINUTES, BACKGROUND_TASK_NAME } from './config';
import { collectEvents } from './collector';
import { syncEvents } from './sync';
import { runNudges } from './nudges';
import { collectSensors } from './sensors';
import { collectWearable } from './wearable';
import { getQueuedSamples, syncSamples, syncObservations, uploadMedia, uploadTrips } from './samples';
import { runAgents } from './agents';
import { getQueuedEvents } from './storage';

// Must run at module load (global scope) so the task exists when Android
// wakes the app headlessly. index.ts imports this file first.
TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  try {
    await collectEvents();
    await syncEvents();
    // Each extra step is independent: one failing shouldn't stop the rest.
    await collectSensors().catch((e) => console.warn('[bvjax] sensors', e));
    await collectWearable().catch((e) => console.warn('[bvjax] wearable', e));
    await syncSamples().catch((e) => console.warn('[bvjax] samples sync', e));
    await uploadMedia().catch((e) => console.warn('[bvjax] media upload', e));
    await uploadTrips().catch((e) => console.warn('[bvjax] trip upload', e));
    await runNudges();
    const [samples, events] = await Promise.all([getQueuedSamples(), getQueuedEvents()]);
    await runAgents(samples, events).catch(e => console.warn('[bvjax] agents', e));
    await syncObservations().catch(e => console.warn('[bvjax] obs sync', e));
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (err) {
    console.warn('[bvjax] background task failed', err);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundCollection(): Promise<void> {
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
  if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME)) return;
  await BackgroundTask.registerTaskAsync(BACKGROUND_TASK_NAME, {
    minimumInterval: BACKGROUND_INTERVAL_MINUTES,
  });
}

export async function unregisterBackgroundCollection(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME)) {
    await BackgroundTask.unregisterTaskAsync(BACKGROUND_TASK_NAME);
  }
}

export const isBackgroundCollectionRegistered = () =>
  TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
