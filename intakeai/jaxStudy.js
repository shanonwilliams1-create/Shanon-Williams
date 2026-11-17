// Brantvale Jax study features: pop-up questions, sensitive-topic opt-ins and
// ask-before-sale. Everything here is keyed by device ID only. No names,
// contact or payment details are stored in these tables, by design: answers
// and sensitive data must stay apart from anything that identifies a person.
//
// Device auth: on first contact a device registers a random secret (trust on
// first use). Every later call must send the same secret, so knowing a device
// ID alone is not enough to read or delete that device's answers.

import { createHash, randomUUID, timingSafeEqual } from 'crypto';

export const JAX_TOPICS = ['religion', 'sexual_orientation_gender', 'health', 'politics', 'race_ethnicity', 'sex_life'];
const KINDS = new Set(['true_false', 'multiple_choice', 'text']);
// A normal data point counts 1. Tick-box answers count 5, written answers 20.
const WEIGHT = { true_false: 5, multiple_choice: 5, text: 20 };
const SALE_DEFAULT_HOURS = 72;

// Jax never asks about immigration status, criminal records, or children.
// Every question is checked against this before it is stored or served.
const FORBIDDEN = /\b(immigra\w*|visa|green card|citizenship|undocumented|deport\w*|asylum|refugee status|criminal|arrest\w*|convict\w*|felon\w*|jail|prison|probation|parole|child\w*|kids?|son|daughter|minor|baby|babies|toddler|teen\w*|pregnan\w*|grandchild\w*)\b/i;
export function isForbiddenQuestion(q) {
  return FORBIDDEN.test([q.prompt, ...(q.choices || [])].join(' '));
}

// Question bank. General questions (topic null) can go to anyone; topic
// questions only to devices that turned that topic on.
const QUESTIONS = [
  { id: 'g-mood-today', kind: 'multiple_choice', prompt: 'How is your mood right now?', choices: ['Great', 'Good', 'Okay', 'Low', 'Very low'] },
  { id: 'g-slept-well', kind: 'true_false', prompt: 'Did you sleep well last night?' },
  { id: 'g-phone-too-much', kind: 'true_false', prompt: 'Do you feel you used your phone too much today?' },
  { id: 'g-doing-now', kind: 'multiple_choice', prompt: 'What are you mostly doing right now?', choices: ['Working', 'Relaxing', 'Travelling', 'Eating', 'Exercising', 'Something else'] },
  { id: 'g-stress', kind: 'multiple_choice', prompt: 'How stressed do you feel right now?', choices: ['Not at all', 'A little', 'Quite a bit', 'Very'] },
  { id: 'g-last-app-why', kind: 'text', prompt: 'Why did you open the last app you used?' },
  { id: 'g-best-part-day', kind: 'text', prompt: 'What has been the best part of your day so far?' },
  { id: 'g-outside', kind: 'true_false', prompt: 'Have you been outside today?' },
  { id: 'rel-practice', kind: 'true_false', topic: 'religion', prompt: 'Do you practise a religion or faith?' },
  { id: 'rel-importance', kind: 'multiple_choice', topic: 'religion', prompt: 'How important is religion or faith in your daily life?', choices: ['Very', 'Somewhat', 'A little', 'Not at all'] },
  { id: 'sog-describe', kind: 'text', topic: 'sexual_orientation_gender', prompt: 'In your own words, how do you describe your sexual orientation or gender identity?' },
  { id: 'health-rating', kind: 'multiple_choice', topic: 'health', prompt: 'How would you rate your health today?', choices: ['Excellent', 'Good', 'Fair', 'Poor'] },
  { id: 'health-pain', kind: 'true_false', topic: 'health', prompt: 'Are you in any physical pain right now?' },
  { id: 'health-exercise', kind: 'text', topic: 'health', prompt: 'What exercise, if any, did you do today?' },
  { id: 'pol-lean', kind: 'multiple_choice', topic: 'politics', prompt: 'Which best describes your political views?', choices: ['Left', 'Centre-left', 'Centre', 'Centre-right', 'Right', 'Prefer to describe in my own words'] },
  { id: 'pol-news', kind: 'true_false', topic: 'politics', prompt: 'Did you read or watch political news today?' },
  { id: 'race-describe', kind: 'text', topic: 'race_ethnicity', prompt: 'In your own words, how do you describe your race or ethnicity?' },
  { id: 'sex-satisfied', kind: 'multiple_choice', topic: 'sex_life', prompt: 'How satisfied are you with your sex life?', choices: ['Very', 'Somewhat', 'Not very', 'Not at all'] },
];

const sha = s => createHash('sha256').update(String(s)).digest();
const DEVICE_RE = /^[A-Z0-9-]{3,40}$/;

export async function ensureJaxStudyTables(pool) {
  if (!pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS jax_devices (
        device_id    TEXT PRIMARY KEY,
        secret_hash  BYTEA NOT NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS jax_questions (
        question_id  TEXT PRIMARY KEY,
        topic        TEXT,
        kind         TEXT NOT NULL,
        prompt       TEXT NOT NULL,
        choices      JSONB,
        active       BOOLEAN NOT NULL DEFAULT TRUE
      );
      CREATE TABLE IF NOT EXISTS jax_answers (
        id           BIGSERIAL PRIMARY KEY,
        device_id    TEXT NOT NULL,
        question_id  TEXT NOT NULL,
        topic        TEXT,
        kind         TEXT NOT NULL,
        answer       JSONB,
        skipped      BOOLEAN NOT NULL DEFAULT FALSE,
        weight       INTEGER NOT NULL DEFAULT 0,
        answered_at  TIMESTAMPTZ NOT NULL,
        received_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_jax_answers_device ON jax_answers(device_id, answered_at);
      CREATE TABLE IF NOT EXISTS jax_topic_consents (
        device_id    TEXT NOT NULL,
        topic        TEXT NOT NULL,
        enabled      BOOLEAN NOT NULL,
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (device_id, topic)
      );
      CREATE TABLE IF NOT EXISTS jax_topic_consent_log (
        id           BIGSERIAL PRIMARY KEY,
        device_id    TEXT NOT NULL,
        topic        TEXT NOT NULL,
        enabled      BOOLEAN NOT NULL,
        changed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS jax_sale_requests (
        request_id   UUID PRIMARY KEY,
        device_id    TEXT NOT NULL,
        topic        TEXT NOT NULL,
        buyer_type   TEXT NOT NULL,
        purpose      TEXT NOT NULL,
        pay_cents    INTEGER NOT NULL,
        status       TEXT NOT NULL DEFAULT 'pending',
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at   TIMESTAMPTZ NOT NULL,
        decided_at   TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS idx_jax_sale_device ON jax_sale_requests(device_id, status);
      CREATE TABLE IF NOT EXISTS jax_sale_responses (
        id           BIGSERIAL PRIMARY KEY,
        request_id   UUID NOT NULL,
        device_id    TEXT NOT NULL,
        response     TEXT NOT NULL,
        responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    for (const q of QUESTIONS) {
      if (isForbiddenQuestion(q)) { console.error('[jax] refused forbidden question', q.id); continue; }
      if (!KINDS.has(q.kind) || (q.topic && !JAX_TOPICS.includes(q.topic))) { console.error('[jax] bad question', q.id); continue; }
      await pool.query(
        `INSERT INTO jax_questions (question_id, topic, kind, prompt, choices) VALUES ($1,$2,$3,$4,$5::jsonb)
         ON CONFLICT (question_id) DO UPDATE SET topic=EXCLUDED.topic, kind=EXCLUDED.kind, prompt=EXCLUDED.prompt, choices=EXCLUDED.choices`,
        [q.id, q.topic || null, q.kind, q.prompt, q.choices ? JSON.stringify(q.choices) : null]
      );
    }
  } catch (e) {
    console.error('[jax] study table setup failed:', e.message);
  }
}

// Unanswered sale requests past their deadline count as No.
async function expireSaleRequests(pool, deviceId) {
  const { rows } = await pool.query(
    `UPDATE jax_sale_requests SET status='no', decided_at=NOW()
     WHERE status='pending' AND expires_at < NOW() ${deviceId ? 'AND device_id=$1' : ''}
     RETURNING request_id, device_id`,
    deviceId ? [deviceId] : []
  );
  for (const r of rows) {
    await pool.query(`INSERT INTO jax_sale_responses (request_id, device_id, response) VALUES ($1,$2,'no_response')`, [r.request_id, r.device_id]);
  }
}

// Shared key (same as event ingest) + per-device secret. Resolves to { pool, id }
// or sends the error response and resolves to null.
export function makeJaxDeviceAuth({ getPool, ingestKey, codeMatches }) {
  return async function device(req, res) {
    const pool = getPool();
    if (!ingestKey()) { res.status(503).json({ error: 'Jax is not configured' }); return null; }
    if (!codeMatches(req.get('x-jax-key') || '', ingestKey())) { res.status(401).json({ error: 'Unauthorized' }); return null; }
    if (!pool) { res.status(503).json({ error: 'No database' }); return null; }
    const id = req.get('x-jax-device') || '';
    const secret = req.get('x-jax-secret') || '';
    if (!DEVICE_RE.test(id) || secret.length < 32) { res.status(400).json({ error: 'Missing device credentials' }); return null; }
    await pool.query(
      `INSERT INTO jax_devices (device_id, secret_hash) VALUES ($1,$2) ON CONFLICT (device_id) DO NOTHING`,
      [id, sha(secret)]
    );
    const { rows } = await pool.query(`SELECT secret_hash FROM jax_devices WHERE device_id=$1`, [id]);
    if (!rows.length || !timingSafeEqual(rows[0].secret_hash, sha(secret))) {
      res.status(403).json({ error: 'Device secret does not match' });
      return null;
    }
    return { pool, id };
  }
}

export function registerJaxStudyRoutes(app, { getPool, ingestKey, adminKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax]', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  // GET /api/jax/questions — a few questions this device may be asked now.
  app.get('/api/jax/questions', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const { rows } = await d.pool.query(
      `SELECT q.question_id, q.topic, q.kind, q.prompt, q.choices FROM jax_questions q
       WHERE q.active
         AND (q.topic IS NULL OR EXISTS (SELECT 1 FROM jax_topic_consents t WHERE t.device_id=$1 AND t.topic=q.topic AND t.enabled))
         AND NOT EXISTS (SELECT 1 FROM jax_answers a WHERE a.device_id=$1 AND a.question_id=q.question_id AND a.answered_at > NOW() - INTERVAL '14 days')
       ORDER BY random() LIMIT 3`,
      [d.id]
    );
    res.json({ questions: rows.filter(q => !isForbiddenQuestion(q)).map(q => ({ id: q.question_id, topic: q.topic, kind: q.kind, prompt: q.prompt, choices: q.choices })) });
  }));

  // POST /api/jax/answers — { questionId, answer, skipped, answeredAt }
  app.post('/api/jax/answers', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const { questionId, answer, skipped, answeredAt } = req.body || {};
    const { rows } = await d.pool.query(`SELECT * FROM jax_questions WHERE question_id=$1 AND active`, [String(questionId || '')]);
    const q = rows[0];
    if (!q) return res.status(400).json({ error: 'Unknown question' });
    if (q.topic) {
      const t = await d.pool.query(`SELECT enabled FROM jax_topic_consents WHERE device_id=$1 AND topic=$2`, [d.id, q.topic]);
      if (!t.rows[0]?.enabled) return res.status(403).json({ error: 'Topic not enabled on this device' });
    }
    let value = null;
    if (!skipped) {
      if (q.kind === 'true_false' && typeof answer === 'boolean') value = answer;
      else if (q.kind === 'multiple_choice' && (q.choices || []).includes(answer)) value = answer;
      else if (q.kind === 'text' && typeof answer === 'string' && answer.trim()) value = answer.trim().slice(0, 2000);
      else return res.status(400).json({ error: 'Answer does not fit the question' });
    }
    const at = Number.isFinite(answeredAt) && answeredAt < Date.now() + 86_400_000 ? new Date(answeredAt) : new Date();
    const weight = skipped ? 0 : WEIGHT[q.kind];
    await d.pool.query(
      `INSERT INTO jax_answers (device_id, question_id, topic, kind, answer, skipped, weight, answered_at)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)`,
      [d.id, q.question_id, q.topic, q.kind, JSON.stringify(value), !!skipped, weight, at]
    );
    res.json({ ok: true, weight });
  }));

  // GET /api/jax/topics — this device's sensitive-topic switches.
  app.get('/api/jax/topics', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const { rows } = await d.pool.query(`SELECT topic, enabled FROM jax_topic_consents WHERE device_id=$1`, [d.id]);
    res.json({ topics: Object.fromEntries(JAX_TOPICS.map(t => [t, !!rows.find(r => r.topic === t)?.enabled])) });
  }));

  // PUT /api/jax/topics — { topics: { religion: true, ... } }. Every change is logged with a date.
  app.put('/api/jax/topics', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const topics = req.body?.topics || {};
    for (const t of JAX_TOPICS) {
      if (typeof topics[t] !== 'boolean') continue;
      const prev = await d.pool.query(`SELECT enabled FROM jax_topic_consents WHERE device_id=$1 AND topic=$2`, [d.id, t]);
      if (prev.rows[0]?.enabled === topics[t] || (!prev.rows.length && !topics[t])) continue;
      await d.pool.query(
        `INSERT INTO jax_topic_consents (device_id, topic, enabled, updated_at) VALUES ($1,$2,$3,NOW())
         ON CONFLICT (device_id, topic) DO UPDATE SET enabled=EXCLUDED.enabled, updated_at=NOW()`,
        [d.id, t, topics[t]]
      );
      await d.pool.query(`INSERT INTO jax_topic_consent_log (device_id, topic, enabled) VALUES ($1,$2,$3)`, [d.id, t, topics[t]]);
      // Turning a topic off also refuses any sale still waiting on it.
      if (!topics[t]) {
        const { rows } = await d.pool.query(
          `UPDATE jax_sale_requests SET status='no', decided_at=NOW() WHERE device_id=$1 AND topic=$2 AND status='pending' RETURNING request_id`,
          [d.id, t]
        );
        for (const r of rows) await d.pool.query(`INSERT INTO jax_sale_responses (request_id, device_id, response) VALUES ($1,$2,'topic_turned_off')`, [r.request_id, d.id]);
      }
    }
    res.json({ ok: true });
  }));

  // DELETE /api/jax/topics/:topic/answers — delete this device's answers on one topic.
  app.delete('/api/jax/topics/:topic/answers', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    if (!JAX_TOPICS.includes(req.params.topic)) return res.status(400).json({ error: 'Unknown topic' });
    const r = await d.pool.query(`DELETE FROM jax_answers WHERE device_id=$1 AND topic=$2`, [d.id, req.params.topic]);
    res.json({ ok: true, deleted: r.rowCount });
  }));

  // GET /api/jax/sale-requests — requests waiting for this device's Yes/No.
  app.get('/api/jax/sale-requests', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    await expireSaleRequests(d.pool, d.id);
    const { rows } = await d.pool.query(
      `SELECT request_id, topic, buyer_type, purpose, pay_cents, expires_at FROM jax_sale_requests
       WHERE device_id=$1 AND status='pending' ORDER BY created_at`,
      [d.id]
    );
    res.json({ requests: rows.map(r => ({ id: r.request_id, topic: r.topic, buyerType: r.buyer_type, purpose: r.purpose, payCents: r.pay_cents, expiresAt: r.expires_at })) });
  }));

  // POST /api/jax/sale-requests/:id/response — { answer: 'yes' | 'no' }
  app.post('/api/jax/sale-requests/:id/response', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const answer = req.body?.answer;
    if (answer !== 'yes' && answer !== 'no') return res.status(400).json({ error: 'Answer must be yes or no' });
    await expireSaleRequests(d.pool, d.id);
    const { rows } = await d.pool.query(
      `UPDATE jax_sale_requests SET status=$3, decided_at=NOW() WHERE request_id=$1 AND device_id=$2 AND status='pending' RETURNING request_id`,
      [req.params.id, d.id, answer]
    );
    if (!rows.length) return res.status(409).json({ error: 'This request has already closed' });
    await d.pool.query(`INSERT INTO jax_sale_responses (request_id, device_id, response) VALUES ($1,$2,$3)`, [req.params.id, d.id, answer]);
    res.json({ ok: true });
  }));

  // POST /api/jax/admin/sale-requests — owner tool. Asks every device that has the
  // topic turned on. Header X-Jax-Admin must match JAX_ADMIN_KEY.
  // { topic, buyerType, purpose, payCents, expiresInHours? }
  app.post('/api/jax/admin/sale-requests', wrap(async (req, res) => {
    const pool = getPool();
    if (!adminKey()) return res.status(503).json({ error: 'JAX_ADMIN_KEY is not set' });
    if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) return res.status(401).json({ error: 'Unauthorized' });
    if (!pool) return res.status(503).json({ error: 'No database' });
    const { topic, buyerType, purpose, payCents, expiresInHours } = req.body || {};
    if (!JAX_TOPICS.includes(topic)) return res.status(400).json({ error: 'Unknown topic' });
    if (!buyerType || !purpose || !Number.isInteger(payCents) || payCents < 0) return res.status(400).json({ error: 'buyerType, purpose and payCents are required' });
    const hours = Math.min(Math.max(Number(expiresInHours) || SALE_DEFAULT_HOURS, 1), 24 * 30);
    const { rows: devices } = await pool.query(`SELECT device_id FROM jax_topic_consents WHERE topic=$1 AND enabled`, [topic]);
    for (const dv of devices) {
      await pool.query(
        `INSERT INTO jax_sale_requests (request_id, device_id, topic, buyer_type, purpose, pay_cents, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6, NOW() + make_interval(hours => $7))`,
        [randomUUID(), dv.device_id, topic, String(buyerType).slice(0, 200), String(purpose).slice(0, 1000), payCents, hours]
      );
    }
    res.json({ ok: true, asked: devices.length });
  }));

  // Hourly sweep so unanswered requests close as No even if the app never checks in.
  setInterval(() => { const p = getPool(); if (p) expireSaleRequests(p).catch(e => console.error('[jax] expiry sweep', e.message)); }, 60 * 60 * 1000).unref();
}
