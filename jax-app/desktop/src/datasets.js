// Brantvale Jax desktop — canonical schema for all 20 local datasets.
//
// Every dataset is a JSON file in Electron's userData folder, read and written
// by store.js with atomic rename (temp-write then rename) so a power cut can't
// corrupt a file. No collected data ever leaves the machine except through the
// 15-minute sync to the Brantvale backend.
//
// Each schema below shows the shape of the JSON plus a one-line purpose note.
// Use it as the reference when adding a new field — keep store.js in sync.

// ---------------------------------------------------------------------------
// 1. participant.json
//    The device's permanent identity. Created once; never changes unless the
//    owner resets the app. Same BV-XXXXXXXX shape as the phone app.
//
//  { id: "BV-XXXXXXXX", createdAt: <epoch ms> }

// ---------------------------------------------------------------------------
// 2. consent.json
//    Whether the person at this computer has agreed to data collection and
//    which version of the consent text they agreed to.
//
//  { granted: true, version: "2.0", updatedAt: <epoch ms> }

// ---------------------------------------------------------------------------
// 3. consentRecord.json
//    The read-through record (which parts they read aloud, in order) held here
//    until the server confirms it was saved. Null until the person goes through
//    the consent flow on this machine.
//
//  { participantId: "BV-…", version: "2.0", parts: ["intro","collect","use"],
//    completedAt: <epoch ms> } | null

// ---------------------------------------------------------------------------
// 4. secret.json
//    Per-install 64-hex-char secret sent with media uploads and settings calls.
//    The server ties the device ID to the first secret it sees; rotating it
//    here (by resetting the participant) counts as a new device.
//
//  { secret: "a1b2c3…" }   (64 hex chars)

// ---------------------------------------------------------------------------
// 5. heartbeat.json
//    Written every minute so a future startup can close out the previous run
//    cleanly — if `clean` is false the app was killed or the computer cut off.
//
//  { at: <epoch ms>, active: true, app: "chrome" | null, clean: false }

// ---------------------------------------------------------------------------
// 6. queue.json
//    Ring buffer of events waiting to sync. Capped at MAX_QUEUED_EVENTS (50 k).
//    Each event mirrors the phone's shape so the same 5-agent pipeline handles
//    both sources without changes.
//
//  Array<{
//    id: "<participantId>:<timestamp>:<type>:<app>:<seq>",
//    participantId: "BV-…",
//    type: "APP_FOREGROUND" | "APP_BACKGROUND" | "SCREEN_ON" | "SCREEN_OFF"
//        | "KEYGUARD_SHOWN" | "KEYGUARD_HIDDEN",
//    timestamp: <epoch ms>,
//    packageName: "chrome" | null,     // process name only, never a title
//    className: "browser" | "startup" | "wake" | "unlock" | "active"
//             | "shutdown" | "shutdown_unclean" | "sleep" | "lock" | "idle"
//             | "collector_start" | "collector_stop" | null,
//    collectedAt: <epoch ms>
//  }>

// ---------------------------------------------------------------------------
// 7. paused.json
//    Manual pause: collection stops immediately and stays off until unpaused or
//    until pauseUntil fires. Stored as a bare boolean.
//
//  true | false

// ---------------------------------------------------------------------------
// 8. pauseUntil.json
//    "We have company" timed pause: resume automatically at this epoch-ms time.
//    Zero or missing = not set.
//
//  <epoch ms> | 0

// ---------------------------------------------------------------------------
// 9. family.json
//    Local copy of the household member list fetched from the server. `on` is
//    true when the Family feature is enabled for this device.
//
//  { on: false, members: [{ name: "Taylor", role: "parent" }], updatedAt: <epoch ms> }

// ---------------------------------------------------------------------------
// 10. recording.json
//     What the person has allowed Jax to record on this machine. All flags are
//     off by default; the user turns them on in Recording settings. `until` is
//     a "Record for…" deadline (epoch ms) or null for 24/7.
//
//  { microphone: false, camera: false,
//    background: "off" | "audio" | "video",
//    until: <epoch ms> | null, updatedAt: <epoch ms> }

// ---------------------------------------------------------------------------
// 11. media.json
//     Recordings that finished but haven't been uploaded yet. Keeps the local
//     file path so the uploader knows what to send; the file is deleted after
//     a confirmed upload.
//
//  Array<{
//    id: "<uuid>",
//    kind: "audio" | "video",
//    mime: "audio/webm" | "video/webm",
//    file: "<absolute path in userData/media/>",
//    recordedAt: <epoch ms>,
//    background: true | false
//  }>

// ---------------------------------------------------------------------------
// 12. importedVideos.json
//     Name|size fingerprints of videos from the "Jax videos" folder that were
//     already imported. Capped at 2 000 entries so it doesn't grow without
//     bound. Prevents the same file being sent twice if the move to "Sent"
//     failed (e.g. a locked file on Windows).
//
//  Array<string>  // "filename.mp4|12345678"

// ---------------------------------------------------------------------------
// 13. lastSync.json
//     Timestamp and counters from the most recent successful sync. Used to
//     calculate how stale the local queue is in the health-check panel.
//
//  { at: <epoch ms>, batchesSent: 2, eventsSent: 843 }

// ---------------------------------------------------------------------------
// 14. topicSettings.json  ← NEW
//     Local cache of which sensitive-topic flags are on for this device.
//     Fetched from the server at every sync and stored here so the Topics
//     window opens instantly without waiting for a network round-trip.
//
//  {
//    religion:                false,
//    politics:                false,
//    health:                  false,
//    race_ethnicity:          false,
//    sexual_orientation_gender: false,
//    sex_life:                false,
//    ethics_values:           false,
//    updatedAt: <epoch ms>
//  }

// ---------------------------------------------------------------------------
// 15. questionSettings.json  ← NEW
//     Pop-up question schedule, mirroring the server's /question-settings
//     response. Cached here so the ticker keeps the right cadence even when
//     the network is down.
//
//  { everyMinutes: 30, fromHour: 9, toHour: 21, updatedAt: <epoch ms> }

// ---------------------------------------------------------------------------
// 16. notificationLog.json  ← NEW
//     Rolling history of every system notification Jax has shown on this
//     machine. Capped at 500 entries. Useful for the owner to review what was
//     asked and when, without having to open each question window.
//
//  Array<{
//    id: "<uuid>",
//    title: "Jax has a question",
//    body: "How did you sleep last night?",
//    shownAt: <epoch ms>,
//    clickedAt: <epoch ms> | null
//  }>

// ---------------------------------------------------------------------------
// 17. appDailyStats.json  ← NEW
//     Running per-day totals of foreground time by app name, derived from
//     the APP_FOREGROUND / APP_BACKGROUND event pairs as they arrive. Keyed
//     by YYYY-MM-DD. Rolled forward each day; older entries pruned after 90 d.
//
//  {
//    "2026-11-25": { "chrome": 7200000, "code": 3600000, "slack": 1800000 },
//    "2026-11-26": { "chrome": 1200000 }
//  }

// ---------------------------------------------------------------------------
// 18. screenTimeDaily.json  ← NEW
//     Per-day totals of screen-on time (sum of SCREEN_ON → SCREEN_OFF spans)
//     and how many separate sessions that covered. Same 90-day window as #17.
//
//  {
//    "2026-11-25": { onMs: 36000000, sessions: 4 },
//    "2026-11-26": { onMs: 7200000,  sessions: 1 }
//  }

// ---------------------------------------------------------------------------
// 19. wellbeingLog.json  ← NEW
//     Wellbeing check-in answers (from /health/checkin) queued locally until
//     confirmed by the server. Each entry is removed after a successful sync.
//     Capped at 1 000 entries.
//
//  Array<{
//    id: "<uuid>",
//    memberId: "BV-…" | null,       // null = "me on this device"
//    questionId: "<server question id>",
//    answer: "yes" | "no" | "skip" | <string>,
//    note: "<free text>" | null,
//    answeredAt: <epoch ms>
//  }>

// ---------------------------------------------------------------------------
// 20. alertLog.json  ← NEW
//     Server-pushed admin alerts (e.g. "New consent version available") stored
//     here after the first sync that returns them. The UI shows unread alerts
//     with a badge; marking one read sets readAt.
//
//  Array<{
//    id: "<server alert id>",
//    type: "consent_update" | "firmware" | "info" | "warning",
//    message: "A new consent agreement is ready. Please review.",
//    receivedAt: <epoch ms>,
//    readAt: <epoch ms> | null
//  }>

module.exports = {}; // schema-only reference; all logic lives in store.js
