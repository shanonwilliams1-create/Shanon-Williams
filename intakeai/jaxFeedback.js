// Feedback: members send ideas, problems or "you should add..." from the phone
// or the computer, and the owner reads them on his members page. Text is sealed.
// The member can choose to leave their About me info attached (so the owner can
// reply) or send it without it.
import { randomUUID } from 'crypto';
import { audit, open, seal } from './jaxSecure.js';
import { makeJaxDeviceAuth } from './jaxStudy.js';

const KINDS = ['idea', 'problem', 'question', 'other'];
const PER_DAY = 20; // per device, to keep it from being flooded

export async function ensureJaxFeedbackTable(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_feedback (
      feedback_id  TEXT PRIMARY KEY,
      device_id    TEXT NOT NULL,
      kind         TEXT NOT NULL,
      text_enc     BYTEA NOT NULL,
      can_reply    BOOLEAN NOT NULL DEFAULT TRUE,  -- OK for the owner to contact them about it
      app          TEXT,                            -- 'phone' | 'computer'
      done_at      TIMESTAMPTZ,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_jax_feedback_created ON jax_feedback(created_at);
  `);
}

export function registerJaxFeedbackRoutes(app, { getPool, ingestKey, codeMatches, adminKey = () => '' }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] feedback', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  const admin = (req, res) => {
    if (!adminKey()) { res.status(503).json({ error: 'JAX_ADMIN_KEY is not set' }); return null; }
    if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) { res.status(401).json({ error: 'Unauthorized' }); return null; }
    const pool = getPool();
    if (!pool) { res.status(503).json({ error: 'No database' }); return null; }
    return pool;
  };

  // POST /api/jax/feedback { kind, text, canReply, app }
  app.post('/api/jax/feedback', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const text = String(req.body?.text || '').replace(/\u0000/g, '').trim().slice(0, 5000);
    if (text.length < 3) return res.status(400).json({ error: 'Write a few words first.' });
    const { rows } = await d.pool.query(`SELECT COUNT(*)::int AS n FROM jax_feedback WHERE device_id=$1 AND created_at > NOW() - interval '1 day'`, [d.id]);
    if (rows[0].n >= PER_DAY) return res.status(429).json({ error: 'That\'s a lot for one day. Try again tomorrow.' });
    const kind = KINDS.includes(req.body?.kind) ? req.body.kind : 'other';
    const appName = req.body?.app === 'computer' ? 'computer' : 'phone';
    await d.pool.query(`INSERT INTO jax_feedback (feedback_id, device_id, kind, text_enc, can_reply, app) VALUES ($1,$2,$3,$4,$5,$6)`,
      [randomUUID(), d.id, kind, seal(text), req.body?.canReply !== false, appName]);
    res.json({ ok: true });
  }));

  // GET /api/jax/admin/feedback — owner: everything sent, newest first, with
  // the sender's name/phone/email when they said OK to a reply.
  app.get('/api/jax/admin/feedback', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const { rows } = await pool.query(
      `SELECT f.feedback_id, f.kind, f.text_enc, f.can_reply, f.app, f.done_at, f.created_at, c.data_enc
       FROM jax_feedback f LEFT JOIN jax_contacts c ON c.device_id=f.device_id AND f.can_reply
       ORDER BY f.done_at IS NOT NULL, f.created_at DESC LIMIT 500`);
    await audit(pool, { actor: 'owner', action: 'read', dataKind: 'feedback', records: rows.length, detail: 'owner feedback list' });
    res.json({ feedback: rows.map(r => {
      const me = r.data_enc ? open(r.data_enc) : null;
      return { id: r.feedback_id, kind: r.kind, text: open(r.text_enc), canReply: r.can_reply, app: r.app, done: !!r.done_at, createdAt: r.created_at,
        from: me ? { fullName: me.fullName, phone: me.phone, email: me.email } : null };
    }) });
  }));

  // POST /api/jax/admin/feedback/:id/done { done: true|false } — owner marks it handled.
  app.post('/api/jax/admin/feedback/:id/done', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const r = await pool.query(`UPDATE jax_feedback SET done_at=${req.body?.done === false ? 'NULL' : 'NOW()'} WHERE feedback_id=$1`, [String(req.params.id)]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  }));
}
