// Brantvale Jax mobile agent observations.
//
// Receives labeled observations produced by the 10 on-device agent lenses
// (health, sleep, mood, movement, focus, body, social, family, finance, goals).
// Each observation has a signals dict of labels for data buyers, a confidence
// score, and an optional follow-up question for the participant.
//
// POST /api/jax/observations — authenticated by the ingest key (same as other
// device routes). Accepts up to 500 observations per batch. Stored in
// jax_mobile_obs and kept separate from the server-side agent findings.

import { makeJaxDeviceAuth } from './jaxStudy.js';

const VALID_LENSES = new Set(['health', 'sleep', 'mood', 'movement', 'focus', 'body', 'social', 'family', 'finance', 'goals']);
const MAX_PER_BATCH = 500;

export async function ensureJaxMobileObsTables(pool) {
  if (!pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS jax_mobile_obs (
        id            TEXT PRIMARY KEY,
        device_id     TEXT NOT NULL,
        lens          TEXT NOT NULL,
        observed_at   TIMESTAMPTZ NOT NULL,
        window_start  TIMESTAMPTZ NOT NULL,
        window_end    TIMESTAMPTZ NOT NULL,
        signals       JSONB NOT NULL DEFAULT '{}'::jsonb,
        confidence    REAL NOT NULL DEFAULT 0,
        needs_question BOOLEAN NOT NULL DEFAULT FALSE,
        question      TEXT,
        received_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_jax_mob_obs_device ON jax_mobile_obs(device_id, observed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_jax_mob_obs_lens ON jax_mobile_obs(lens, observed_at DESC);
    `);
  } catch (e) {
    console.error('[jax] mobile obs table setup failed:', e.message);
  }
}

export function registerJaxMobileObsRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] mobile-obs', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  // POST /api/jax/observations { observations: AgentObservation[] }
  app.post('/api/jax/observations', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const raw = req.body?.observations;
    if (!Array.isArray(raw) || !raw.length) return res.status(400).json({ error: 'observations must be a non-empty array' });
    if (raw.length > MAX_PER_BATCH) return res.status(400).json({ error: `At most ${MAX_PER_BATCH} observations per batch` });

    let inserted = 0, skipped = 0;
    for (const obs of raw) {
      const id = typeof obs.id === 'string' && obs.id.length <= 128 ? obs.id : null;
      const lens = VALID_LENSES.has(obs.lens) ? obs.lens : null;
      const at = Number.isFinite(Number(obs.at)) ? new Date(Number(obs.at)) : null;
      const wStart = Number.isFinite(Number(obs.windowStart)) ? new Date(Number(obs.windowStart)) : null;
      const wEnd = Number.isFinite(Number(obs.windowEnd)) ? new Date(Number(obs.windowEnd)) : null;
      const confidence = Number.isFinite(Number(obs.confidence)) ? Math.max(0, Math.min(1, Number(obs.confidence))) : 0;
      const signals = obs.signals && typeof obs.signals === 'object' && !Array.isArray(obs.signals) ? obs.signals : {};
      const needsQ = !!obs.needsQuestion;
      const question = typeof obs.question === 'string' ? obs.question.slice(0, 500) : null;

      if (!id || !lens || !at || !wStart || !wEnd) { skipped++; continue; }

      await d.pool.query(
        `INSERT INTO jax_mobile_obs (id, device_id, lens, observed_at, window_start, window_end, signals, confidence, needs_question, question)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [id, d.id, lens, at, wStart, wEnd, JSON.stringify(signals), confidence, needsQ, question]
      );
      inserted++;
    }

    res.json({ ok: true, inserted, skipped });
  }));
}
