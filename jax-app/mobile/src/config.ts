// Hardcoded until a login / enrollment screen exists.
// Each install generates its own device ID on first launch (see storage.ts).
// Installs that already stored an ID (e.g. BV-NW-001) keep it.
export const DEVICE_ID_PREFIX = 'BV-';

// Bumping this forces participants to re-consent. It comes from the shared
// agreement text (jax-app/consent/consent-v2.json); 2.0 = the read-through.
import { CONSENT_TEXT } from './consentText';
export const CONSENT_VERSION: string = CONSENT_TEXT.version;

// Set in .env.local / EAS env. API_URL is the Brantvale server + /api/jax.
// Falls back to the production server so sync never silently disables itself
// when a build is made without EXPO_PUBLIC_API_URL set (this is not a secret;
// the ingest KEY below still comes only from the build env).
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://intakeai-production.up.railway.app/api/jax';
// Shared ingest key; must match JAX_INGEST_KEY on the server.
export const INGEST_KEY = process.env.EXPO_PUBLIC_JAX_KEY ?? '';
export const API_BASE = API_URL.replace(/\/$/, '');
export const EVENTS_ENDPOINT = `${API_BASE}/events`;

export const BACKGROUND_TASK_NAME = 'brantvale-jax-collect-sync';
export const BACKGROUND_INTERVAL_MINUTES = 15; // Android/WorkManager minimum

export const SYNC_BATCH_SIZE = 500;
export const MAX_QUEUED_EVENTS = 50_000; // oldest events are dropped beyond this
export const INITIAL_LOOKBACK_MS = 24 * 60 * 60 * 1000; // first collection reaches back 24h

// Pop-up questions: asked only between these local hours, at least this far apart.
export const QUESTION_HOURS = { from: 9, to: 21 };
export const QUESTION_MIN_GAP_MS = 2 * 60 * 60 * 1000;
// Chance per background run (~every 15 min) of asking, once the gap has passed.
// About 3-4 questions a day.
export const QUESTION_CHANCE_PER_RUN = 0.12;
// A data type paused this long triggers a reminder (if reminders are on).
export const PAUSE_REMINDER_MS = 24 * 60 * 60 * 1000;
