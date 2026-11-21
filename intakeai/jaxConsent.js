// Read-through consent: proof that each person went through every part of the
// agreement (read it, or had it read out loud) before saying yes.
// The text lives in jax-app/consent/consent-v2.json and is copied into every
// app by jax-app/consent/sync.js, so phone, computer and family page all show
// the same words. Each app sends a record of how long each part was open,
// whether it was read aloud, and the "I read or listened to this part" tick.
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { makeJaxDeviceAuth } from './jaxStudy.js';

const here = dirname(fileURLToPath(import.meta.url));
export const CONSENT_TEXT = JSON.parse(readFileSync(join(here, 'src', 'data', 'jaxConsentText.json'), 'utf8'));
export const CONSENT_VERSION = CONSENT_TEXT.version;
const KINDS = new Set(['phone', 'computer', 'member']);

const words = (paras) => (Array.isArray(paras) ? paras : []).join(' ').split(/\s+/).filter(Boolean).length;
const parts = (kind) => [
  { id: CONSENT_TEXT.note.id, words: words(CONSENT_TEXT.note.body) },
  ...CONSENT_TEXT.sections.map((s) => ({ id: s.id, words: words(Array.isArray(s.body) ? s.body : s.body[kind]) })),
];
// Least time a part must be open: half of a slow reading pace (the apps hold
// "Next" for the full pace; this only rejects records that skipped through).
export const minSeconds = (w) => Math.max(3, Math.round((w / CONSENT_TEXT.readingWordsPerMinute) * 60 * 0.5));

// Returns { record } (cleaned) or { error }.
export function checkConsentRecord(rec, kind) {
  if (!KINDS.has(kind)) return { error: 'Unknown kind' };
  if (!rec || typeof rec !== 'object') return { error: 'Please go through the agreement first.' };
  if (String(rec.version) !== CONSENT_VERSION) return { error: 'The agreement was updated. Please go through it again.' };
  const given = new Map((Array.isArray(rec.sections) ? rec.sections : []).map((s) => [String(s?.id), s]));
  const out = [];
  for (const p of parts(kind)) {
    const s = given.get(p.id);
    const seconds = Math.max(0, Math.min(86400, Math.round(Number(s?.seconds) || 0)));
    const listened = s?.listened === true;
    if (!s || s.ticked !== true) return { error: 'Please tick "I read or listened to this part" on every part.' };
    if (!listened && seconds < minSeconds(p.words)) return { error: 'Please take the time to read each part, or tap "Read it to me".' };
    out.push({ id: p.id, ticked: true, seconds, listened });
  }
  if (rec.agreed !== true) return { error: 'Please agree at the end.' };
  const at = Number(rec.agreedAt);
  return { record: { version: CONSENT_VERSION, kind, sections: out, agreedAt: Number.isFinite(at) ? at : Date.now() } };
}

export async function ensureJaxConsentTable(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_consent_records (
      id          BIGSERIAL PRIMARY KEY,
      device_id   TEXT,
      member_id   TEXT,
      kind        TEXT NOT NULL,
      version     TEXT NOT NULL,
      sections    JSONB NOT NULL,
      agreed_at   TIMESTAMPTZ NOT NULL,
      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_jax_consent_records_device ON jax_consent_records(device_id);
    CREATE INDEX IF NOT EXISTS idx_jax_consent_records_member ON jax_consent_records(member_id);
  `);
}

export async function saveConsentRecord(db, { deviceId = null, memberId = null, record }) {
  await db.query(
    `INSERT INTO jax_consent_records (device_id, member_id, kind, version, sections, agreed_at) VALUES ($1,$2,$3,$4,$5::jsonb, to_timestamp($6 / 1000.0))`,
    [deviceId, memberId, record.kind, record.version, JSON.stringify(record.sections), record.agreedAt]);
}

export function registerJaxConsentRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] consent', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  // GET /api/jax/consent-text — the current agreement (public, so anyone can read it before joining).
  app.get('/api/jax/consent-text', (_req, res) => res.json(CONSENT_TEXT));
  // POST /api/jax/consent-record { kind: 'phone'|'computer', record } — a device finished the read-through.
  app.post('/api/jax/consent-record', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const kind = String(req.body?.kind || '');
    if (kind === 'member') return res.status(400).json({ error: 'Unknown kind' });
    const r = checkConsentRecord(req.body?.record, kind);
    if (r.error) return res.status(400).json({ error: r.error });
    await saveConsentRecord(d.pool, { deviceId: d.id, record: r.record });
    res.json({ ok: true, version: CONSENT_VERSION });
  }));
}
