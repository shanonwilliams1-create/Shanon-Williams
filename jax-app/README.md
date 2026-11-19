# Jax app

Copies of the Jax app code. The working copies live on Shanon's PC.

| Folder | What it is | Working copy on the PC |
|---|---|---|
| `mobile/` | Android phone app (Expo / React Native) | `~/brantvale-jax` (own git repo) |
| `desktop/` | Windows computer app (Electron, runs in the tray) | `~/brantvale-jax-desktop` |

There is no Mac version yet.

## Mobile
- Needs `.env.local` (see `.env.example`). It is not in git.
- Build: `EXPO_TOKEN=... eas build --platform android --profile preview`

## Desktop (Windows)
- `npm install`
- `npm run make-helper` builds `native/jax-fg.exe` (the binary is not in git).
- `npm start` runs it. `npm run dist` builds the installer into `dist/`.
- Building needs the `winCodeSign-2.6.0` cache folder unpacked by hand on this PC.
- It sends the same 6 event types as the phone. Desktop detail (startup, sleep, idle, browser) goes in `className`.
