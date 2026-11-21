// Routes for the read-through consent. The text and the checks live in
// jaxConsentCheck.js (kept free of other Jax imports to avoid import loops).
import { makeJaxDeviceAuth } from './jaxStudy.js';
import { CONSENT_TEXT, CONSENT_VERSION, checkConsentRecord, saveConsentRecord } from './jaxConsentCheck.js';
export { CONSENT_TEXT, CONSENT_VERSION, checkConsentRecord, saveConsentRecord, ensureJaxConsentTable, minSeconds } from './jaxConsentCheck.js';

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
