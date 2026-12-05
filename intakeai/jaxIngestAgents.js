// Brantvale Jax ingest-time agents.
//
// Two lightweight checks that run fire-and-forget after each successful
// POST /api/jax/events, before any day is complete:
//
//   gap     – how long since the participant last synced. Flags if the gap
//             exceeds a threshold (e.g., power outage, 401 key mismatch,
//             app uninstalled). Tells the researcher how much may be missing.
//
//   quality – structural problems in the batch itself: events spanning an
//             unusually wide window, very high rejection rate, or a type
//             distribution that suggests a broken collector.
//
// Results go in jax_ingest_checks (this file's own table). They are separate
// from jax_agent_flags because they are per-batch, not per day.

const GAP_WARN_H = 4;        // flag if silent for more than this many hours
const GAP_ALERT_H = 24;      // escalate to 'alert' at this many hours
const SPAN_WARN_H = 26;      // flag if a single batch spans more than this
const REJECT_WARN = 0.2;     // flag if > 20 % of events were rejected

export async function ensureIngestCheckTable(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_ingest_checks (
      id              BIGSERIAL PRIMARY KEY,
      participant_id  TEXT NOT NULL,
      agent           TEXT NOT NULL,          -- 'gap' | 'quality'
      status          TEXT NOT NULL,          -- 'ok' | 'warn' | 'alert'
      checked_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      batch_size      INTEGER NOT NULL,
      detail          JSONB NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_jax_ic_participant
      ON jax_ingest_checks (participant_id, checked_at DESC);
  `).catch(e => console.error('[jax/ingest-agents] table setup failed:', e.message));
}

// ── Gap agent ────────────────────────────────────────────────────────────────
// Compares the earliest event in this batch against the last-seen event for
// this participant and flags long silences.

async function checkGap(pool, participantId, batch) {
  if (!batch.length) return;

  const firstAt = batch.reduce((min, e) => Math.min(min, e.timestamp ?? Infinity), Infinity);
  if (!Number.isFinite(firstAt)) return;

  const { rows } = await pool.query(
    `SELECT MAX(occurred_at) AS last_seen FROM jax_events WHERE participant_id = $1`,
    [participantId]
  );
  const lastSeen = rows[0]?.last_seen ? new Date(rows[0].last_seen).getTime() : null;
  if (lastSeen === null) {
    // First ever batch — no gap to report.
    await pool.query(
      `INSERT INTO jax_ingest_checks (participant_id, agent, status, batch_size, detail)
       VALUES ($1, 'gap', 'ok', $2, '{"note":"first batch"}'::jsonb)`,
      [participantId, batch.length]
    );
    return;
  }

  const gapMs = firstAt - lastSeen;
  const gapH = +(gapMs / 3600000).toFixed(1);

  let status = 'ok';
  if (gapH >= GAP_ALERT_H) status = 'alert';
  else if (gapH >= GAP_WARN_H) status = 'warn';

  await pool.query(
    `INSERT INTO jax_ingest_checks (participant_id, agent, status, batch_size, detail)
     VALUES ($1, 'gap', $2, $3, $4::jsonb)`,
    [participantId, status, batch.length, JSON.stringify({ gapHours: gapH, lastSeenAt: new Date(lastSeen).toISOString(), batchStartAt: new Date(firstAt).toISOString() })]
  );
}

// ── Quality agent ────────────────────────────────────────────────────────────
// Checks the accepted events for structural oddities.

async function checkQuality(pool, participantId, batch, inserted, rejected) {
  if (!batch.length) return;

  const accepted = batch.filter(e => Number.isFinite(e.timestamp));
  const times = accepted.map(e => e.timestamp).sort((a, b) => a - b);
  const spanH = times.length >= 2 ? +((times.at(-1) - times[0]) / 3600000).toFixed(1) : 0;
  const rejectRate = batch.length > 0 ? rejected / batch.length : 0;

  const typeCounts = {};
  for (const e of accepted) typeCounts[e.type] = (typeCounts[e.type] ?? 0) + 1;
  const types = Object.entries(typeCounts).map(([t, n]) => ({ type: t, count: n })).sort((a, b) => b.count - a.count);

  // A healthy batch has at least two event types (phone going in and out of apps).
  const singleType = types.length === 1 && accepted.length >= 10;

  const issues = [];
  if (spanH > SPAN_WARN_H) issues.push(`batch spans ${spanH}h — may include data from a long outage`);
  if (rejectRate > REJECT_WARN) issues.push(`${Math.round(rejectRate * 100)}% of events were rejected (bad IDs, wrong types or future timestamps)`);
  if (singleType) issues.push(`all ${accepted.length} events are type ${types[0].type} — collector may be stuck`);

  const status = issues.length ? (spanH > 72 || rejectRate > 0.5 ? 'alert' : 'warn') : 'ok';

  await pool.query(
    `INSERT INTO jax_ingest_checks (participant_id, agent, status, batch_size, detail)
     VALUES ($1, 'quality', $2, $3, $4::jsonb)`,
    [participantId, status, batch.length, JSON.stringify({ spanHours: spanH, rejectRate: +rejectRate.toFixed(3), inserted, rejected, types, issues })]
  );
}

// ── Public entry point ───────────────────────────────────────────────────────
// Called from the ingest endpoint after a successful commit.
// Never throws — a check failing must never break the ingest response.

export function runIngestChecks(pool, participantId, batch, inserted, rejected) {
  setImmediate(async () => {
    try {
      await Promise.all([
        checkGap(pool, participantId, batch),
        checkQuality(pool, participantId, batch, inserted, rejected),
      ]);
    } catch (e) {
      console.error('[jax/ingest-agents] check failed:', e.message);
    }
  });
}
