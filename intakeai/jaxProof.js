// Brantvale Jax: "Do you really have a yes?"
//
// Three things:
//   1. A device can show its own proof: the consent record and the chain of
//      custody (when data came in, who it went to).
//   2. Anyone given a proof code can check that the yes is real and still
//      standing. The answer holds no personal data.
//   3. A withdrawal is recorded here, so an old code stops saying yes.
import { createHash } from 'crypto';
import { makeJaxDeviceAuth } from './jaxStudy.js';
import { CONSENT_TEXT } from './jaxConsentCheck.js';
import { audit } from './jaxSecure.js';

export const NOTICE = [
  'This device has said YES to Brantvale. We are allowed to collect its data, and here is the proof.',
  'Do you really have a yes?',
  "If you can't show me the consent and the chain of custody, you should not be getting any data from this computer, phone or tablet.",
].join('\n\n');

// Ready to send: one tap, then the owner picks who gets it.
export function messages(agreedAt, version, checkUrl) {
  const proof = `Our yes: given ${new Date(agreedAt).toUTCString()}, agreement ${version}.\nCheck it here: ${checkUrl}`;
  return [
    { title: 'Do you really have a yes?', subject: 'Do you really have a yes?', body: `${NOTICE}\n\n${proof}` },
    { title: 'Show me your consent', subject: 'Show me your consent and chain of custody',
      body: `You are getting data from a device that is part of Brantvale Jax.\n\nSend me:\n1. The consent: who said yes, to what, and when.\n2. The chain of custody: where the data has gone and who has it now.\n\nIf you can't show both, stop getting data from this device.\n\n${proof}` },
    { title: 'Second ask: stop now', subject: 'Second request: stop collecting from this device',
      body: `I asked you to show the consent and chain of custody for data you get from this device. I have not seen them.\n\nStop collecting from this computer, phone or tablet. Delete what you hold from it, and tell me in writing that you did.\n\n${proof}` },
  ];
}

// Sent back on its own to anyone who asks Jax for data without permission.
export const ASK = "Do you really have a yes? If you can't show me the consent and the chain of custody, you should not be getting any data from this computer, phone or tablet.";

const fingerprint = r => createHash('sha256')
  .update([r.id, r.device_id, r.version, new Date(r.agreed_at).getTime()].join('|')).digest('hex').slice(0, 20);
export const proofCode = r => `${r.id}-${fingerprint(r)}`;

// Devices with a yes on file that has not been withdrawn: device id -> proof code.
export async function consentedDevices(pool) {
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (device_id) id, device_id, version, agreed_at FROM jax_consent_records
     WHERE device_id IS NOT NULL AND withdrawn_at IS NULL ORDER BY device_id, id DESC`);
  return new Map(rows.map(r => [r.device_id, proofCode(r)]));
}

const titles = () => new Map([[CONSENT_TEXT.note.id, CONSENT_TEXT.note.title], ...CONSENT_TEXT.sections.map(s => [s.id, s.title])]);
const RECEIVED = [
  ['App use', 'jax_events', 'participant_id'], ['Answers', 'jax_answers', 'device_id'], ['Shared items', 'jax_samples', 'device_id'],
  ['Drives', 'jax_trips', 'device_id'], ['Photos, video and sound', 'jax_media', 'device_id'],
];

export function registerJaxProofRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] proof', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  // GET /api/jax/me/proof — this device's consent and chain of custody.
  app.get('/api/jax/me/proof', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const r = (await d.pool.query(`SELECT * FROM jax_consent_records WHERE device_id=$1 ORDER BY id DESC LIMIT 1`, [d.id])).rows[0];
    const received = [];
    for (const [what, table, column] of RECEIVED) {
      try {
        const n = (await d.pool.query(`SELECT COUNT(*)::int AS n FROM ${table} WHERE ${column}=$1`, [d.id])).rows[0].n;
        if (n) received.push({ what, count: n });
      } catch { /* table not set up yet */ }
    }
    let log = [];
    try {
      log = (await d.pool.query(`SELECT at, actor, action, data_kind, records FROM jax_audit_log WHERE device_id=$1 ORDER BY at DESC LIMIT 50`, [d.id])).rows
        .map(x => ({ at: x.at, who: x.actor, did: x.action, what: x.data_kind, records: x.records }));
    } catch { /* audit table not set up yet */ }
    const allowed = !!r && !r.withdrawn_at;
    const names = titles();
    const checkUrl = allowed ? `https://${req.get('host')}/api/jax/permission/${proofCode(r)}` : null;
    res.json({
      allowed,
      code: allowed ? proofCode(r) : null,
      notice: allowed ? NOTICE : null,
      checkUrl,
      messages: allowed ? messages(r.agreed_at, r.version, checkUrl) : [],
      consent: r ? {
        version: r.version, kind: r.kind, agreedAt: r.agreed_at, receivedAt: r.received_at, withdrawnAt: r.withdrawn_at,
        parts: r.sections.map(s => ({ title: names.get(s.id) || s.id, seconds: s.seconds, listened: s.listened })),
      } : null,
      received,
      log,
    });
  }));

  // POST /api/jax/consent-withdraw — this device takes its yes back.
  app.post('/api/jax/consent-withdraw', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    await d.pool.query(`UPDATE jax_consent_records SET withdrawn_at=NOW() WHERE device_id=$1 AND withdrawn_at IS NULL`, [d.id]);
    await audit(d.pool, { actor: `device:${d.id}`, action: 'withdraw', dataKind: 'consent', deviceId: d.id });
    res.json({ ok: true });
  }));

  // GET /api/jax/permission/:code — public check of a proof code. No personal data.
  app.get('/api/jax/permission/:code', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    const m = /^(\d{1,15})-([0-9a-f]{20})$/.exec(String(req.params.code));
    const r = m && (await pool.query(`SELECT id, device_id, version, agreed_at, withdrawn_at, kind FROM jax_consent_records WHERE id=$1`, [m[1]])).rows[0];
    if (!r || fingerprint(r) !== m[2]) return res.status(404).json({ yes: false, message: 'No such permission on file.' });
    if (r.withdrawn_at) return res.json({ yes: false, message: 'This permission was withdrawn.', withdrawnAt: r.withdrawn_at });
    res.json({ yes: true, heldBy: 'Brantvale', agreementVersion: r.version, deviceKind: r.kind, agreedAt: r.agreed_at, message: 'Brantvale holds a yes for this device. It does not give any other company permission.' });
  }));
}
