import { CONSENT_VERSION } from './config';
import { resetCollectionState, setConsent } from './storage';
import { registerBackgroundCollection, unregisterBackgroundCollection } from './backgroundTask';
import { clearStudyPrefs } from './prefs';
import { clearSamplesAndMedia } from './samples';
import { queueConsentRecord } from './study';

export { hasActiveConsent } from './storage';

// record: the read-through (how long each part was open, read aloud, ticked).
export async function grantConsent(record: unknown): Promise<void> {
  await setConsent({ granted: true, version: CONSENT_VERSION, updatedAt: Date.now() });
  await queueConsentRecord(record).catch(() => {});
  await registerBackgroundCollection();
}

// Withdrawal stops collection and deletes anything not yet sent.
export async function withdrawConsent(): Promise<void> {
  await setConsent({ granted: false, version: CONSENT_VERSION, updatedAt: Date.now() });
  await unregisterBackgroundCollection();
  await resetCollectionState();
  await clearStudyPrefs();
  await clearSamplesAndMedia();
}
