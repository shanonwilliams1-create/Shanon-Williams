# Jax red team

Attacks a **throwaway copy** of the Jax server (same route code, fake people,
its own local database) and reports what got in. It never touches the live
server or real family data.

```bash
bash intakeai/redteam/run.sh     # prints the report, also saved to redteam/last-report.md (not committed)
```

Exit code 0 = every attack stopped, 1 = something got in.

## What it tries
- Getting in with no keys or a made-up app key, on every Jax route
- Taking over another person's device
- A stranger with the app reading or changing another family's health notes,
  held clips, sale answers or family members
- Getting into the owner tools and buyer exports
- Guessing the app key, admin key and invite links over and over, including
  faking a new internet address on every try
- Skipping the agreement read-through
- Database tricks (SQL injection), huge or broken requests, leaky error messages
- Reading private data straight out of the database (it must be stored locked)

## Adding an attack
In `attack.mjs`, add `await attack('Short name', 'critical|high|medium', async () => { ... })`
and call `broke('what happened', 'how to fix')` when the attack works.
When a new Jax route is added to the server, add it to `ROUTES` (and to
`harness.mjs` if it lives in a new file).

## Daily run
A scheduled Claude session runs this every night, adds attacks for anything
new, and tells the owner only when something gets in.
