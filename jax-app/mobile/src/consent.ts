import { CONSENT_VERSION } from './config';
import { resetCollectionState, setConsent } from './storage';
import { registerBackgroundCollection, unregisterBackgroundCollection } from './backgroundTask';
import { clearStudyPrefs } from './prefs';
import { clearSamplesAndMedia } from './samples';

export { hasActiveConsent } from './storage';

export async function grantConsent(): Promise<void> {
  await setConsent({ granted: true, version: CONSENT_VERSION, updatedAt: Date.now() });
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
