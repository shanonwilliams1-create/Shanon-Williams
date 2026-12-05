// Brantvale Jax desktop collector — configuration.
// Posts the same event shape as the phone app to the same backend, so the
// existing 5-agent pipeline handles computer and phone data together.

module.exports = {
  // Same backend + endpoint the phone uses.
  // JAX_API_BASE overrides it for local testing only.
  API_BASE: process.env.JAX_API_BASE || 'https://intakeai-production.up.railway.app/api/jax',
  // Shared ingest key (matches JAX_INGEST_KEY on Railway and the phone app).
  INGEST_KEY: '1b32a12fbb6eed1da67e2ab9abeb69cc6b8accd7fa7ef27b89a0ac02dd8bcb4e',

  SYNC_INTERVAL_MS: 15 * 60 * 1000, // every 15 minutes, same as the phone
  APP_POLL_MS: 20 * 1000, // how often to check which app is in front
  IDLE_THRESHOLD_S: 300, // 5 minutes with no keyboard/mouse = "away"
  HEARTBEAT_MS: 60 * 1000, // last-seen time, used to date a shutdown or crash
  SYNC_BATCH_SIZE: 500,
  MAX_QUEUED_EVENTS: 50000,
  // 2.0: read-through agreement (same text as the phone and family page, from
  // consent-text.json), with "Read it to me" and a tick per part. Everyone agrees again.
  CONSENT_VERSION: require('./consent-text.json').version,

  // Recording (all off until the person turns it on in Recording settings).
  RECORD_MAX_MS: 10 * 60 * 1000, // Start/Stop recordings stop by themselves at 10 minutes, same as the phone
  BG_CLIP_MS: Number(process.env.JAX_TEST_CLIP_MS) || 60 * 1000, // background clips are 1 minute long
  BG_EVERY_MS: 30 * 60 * 1000, // at most one background clip every 30 minutes
  BG_FIRST_DELAY_MS: Number(process.env.JAX_TEST_BG_DELAY_MS) || 5 * 60 * 1000, // never right after start-up or turning it on
  VIDEO_BITS: 700_000, // ~55 MB for 10 minutes, under the server's 80 MB limit
  AUDIO_BITS: 64_000,

  COMPANY_PAUSE_MS: 3 * 60 * 60 * 1000, // "We have company" pauses everything for 3 hours

  // Family members open this page on their own phone to join and agree.
  FAMILY_PAGE_URL: process.env.JAX_FAMILY_PAGE_URL || 'https://intakeai-production.up.railway.app/jax/family',

  // Event types — exactly the set the server accepts and the agents understand.
  //   APP_FOREGROUND / APP_BACKGROUND  -> which app is in focus, and for how long
  //   SCREEN_ON / SCREEN_OFF           -> at the keyboard vs away/asleep
  //   KEYGUARD_SHOWN / KEYGUARD_HIDDEN -> locked / unlocked
  // Desktop detail (startup, shutdown, sleep, wake, idle, browser) rides in
  // `className` — see collectors.js.
};
