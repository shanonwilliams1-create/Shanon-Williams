import { CONSENT_VERSION } from './config';
import { resetCollectionState, setConsent } from './storage';
import { registerBackgroundCollection, unregisterBackgroundCollection } from './backgroundTask';
import { clearStudyPrefs } from './prefs';
import { clearSamplesAndMedia } from './samples';
import { queueConsentRecord, sendWithdraw } from './study';

export { hasActiveConsent } from './storage';

// record: the read-through (how long each part was open, read aloud, ticked).
export async function grantConsent(record: unknown): Promise<void> {
  await setConsent({ granted: true, version: CONSENT_VERSION, updatedAt: Date.now() });
  await queueConsentRecord(record).catch(() => {});
  await registerBackgroundCollection();
}

// Withdrawal stops collection and deletes anything not yet sent.
// Returns false when the server could not be told (so the app can say so).
export async function withdrawConsent(): Promise<boolean> {
  // Tell the server first, while this device still has its key.
  const told = await sendWithdraw().then(() => true).catch(() => false);
  await setConsent({ granted: false, version: CONSENT_VERSION, updatedAt: Date.now() });
  await unregisterBackgroundCollection();
  await resetCollectionState();
  await clearStudyPrefs();
  await clearSamplesAndMedia();
  return told;
}
