# Brantvale Jax

Android app (Expo SDK 58) that collects consented behavioral data and syncs it to the Brantvale API.

## What it collects (only after consent + Usage access)
From Android's usage log (`UsageStatsManager.queryEvents`), via the local module in `modules/usage-stats`:
- `SCREEN_ON` / `SCREEN_OFF` (Android 9+)
- `KEYGUARD_SHOWN` / `KEYGUARD_HIDDEN` (lock / unlock)
- `APP_FOREGROUND` / `APP_BACKGROUND` with package name

A background task (`expo-background-task`, about every 15 min) collects new events and syncs them. Withdrawing consent stops the task and deletes unsent data.

## Run
Expo Go can't load the native module, so you need a dev build:

```sh
cp .env.example .env.local        # set EXPO_PUBLIC_API_URL
npx eas-cli@latest build --profile development --platform android   # cloud build, install the APK
npx expo start --dev-client
```
(Or `npx expo run:android` with a local Android SDK + JDK 17.)

On the phone: give consent, tap **Grant usage access**, and enable Brantvale Jax in that list.

## API contract
`POST ${EXPO_PUBLIC_API_URL}/events` with header `X-Jax-Key: ${EXPO_PUBLIC_JAX_KEY}`, up to 500 events per request. The receiving route is `/api/jax/events` in the Brantvale server (`shanon-williams/intakeai/server.js`), which stores events in Postgres tables `jax_events` and `jax_participants`:
```json
{
  "participantId": "BV-NW-001",
  "device": { "platform": "android", "osVersion": "34", "appVersion": "1.0.0" },
  "sentAt": 1763300000000,
  "events": [
    { "id": "BV-NW-001:1763299000000:SCREEN_ON:-:0", "participantId": "BV-NW-001",
      "type": "SCREEN_ON", "timestamp": 1763299000000, "packageName": null,
      "className": null, "collectedAt": 1763300000000 }
  ]
}
```
Any 2xx response removes the batch locally. Anything else keeps it queued for the next try. The server should de-duplicate on `id`.
