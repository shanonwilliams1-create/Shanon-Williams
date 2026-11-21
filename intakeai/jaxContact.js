// About me: how to reach and pay each person (name, phone, email, mailing
// address, birth date). Owner's rule: names never get sold. So all of this is
// sealed, shown only back to that device, and never in any export. The only
// parts that can ever go into a set are the age range (worked out from the
// birth date, e.g. "35-44") and the state, through ageRangeAndState().
import { audit, open, seal } from './jaxSecure.js';
import { makeJaxDeviceAuth } from './jaxStudy.js';

const FIELDS = { fullName: 120, phone: 30, email: 160, street: 160, city: 80, state: 2, zip: 10, birthDate: 10 };
export const US_STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR'.split(' '));

export async function ensureJaxContactTable(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_contacts (
      device_id   TEXT PRIMARY KEY,
      data_enc    BYTEA NOT NULL,           -- sealed { fullName, phone, email, street, city, state, zip, birthDate }
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

// Checks and tidies what the person typed. Returns { me } or { error }.
export function cleanContact(b) {
  const me = {};
  for (const [k, max] of Object.entries(FIELDS)) me[k] = String(b?.[k] ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, max);
  me.state = me.state.toUpperCase();
  me.email = me.email.toLowerCase();
  const digits = me.phone.replace(/\D/g, '');
  if (!me.fullName) return { error: 'Write your full name.' };
  if (me.phone && !(digits.length === 10 || (digits.length === 11 && digits[0] === '1'))) return { error: 'Phone number should be 10 digits.' };
  if (me.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(me.email)) return { error: "That email doesn't look right." };
  if (me.state && !US_STATES.has(me.state)) return { error: 'State should be 2 letters, like TX.' };
  if (me.zip && !/^\d{5}(-\d{4})?$/.test(me.zip)) return { error: 'ZIP code should be 5 numbers.' };
  if (me.birthDate) {
    const t = Date.parse(me.birthDate + 'T00:00:00Z');
    const age = ageOn(me.birthDate, new Date());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(me.birthDate) || Number.isNaN(t) || age === null) return { error: 'Birth date should look like 1980-05-17.' };
    if (age < 18) return { error: 'Jax is only for people 18 and older.' };
    if (age > 120) return { error: 'Check the birth year.' };
  }
  if (digits.length === 11) me.phone = digits.slice(1); else if (digits.length === 10) me.phone = digits;
  return { me };
}

export function ageOn(birthDate, when) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthDate || ''));
  if (!m) return null;
  let age = when.getUTCFullYear() - Number(m[1]);
  if (when.getUTCMonth() + 1 < Number(m[2]) || (when.getUTCMonth() + 1 === Number(m[2]) && when.getUTCDate() < Number(m[3]))) age--;
  return Number.isFinite(age) ? age : null;
}
export function ageRange(age) {
  if (age === null || age < 18) return null;
  for (const [lo, hi] of [[18, 24], [25, 34], [35, 44], [45, 54], [55, 64], [65, 74]]) if (age <= hi) return `${lo}-${hi}`;
  return '75+';
}

// The only sellable parts: { ageRange, state } for each device (for set building).
export async function ageRangeAndState(pool, deviceIds) {
  if (!deviceIds.length) return new Map();
  const { rows } = await pool.query(`SELECT device_id, data_enc FROM jax_contacts WHERE device_id = ANY($1)`, [deviceIds]);
  const out = new Map();
  for (const r of rows) {
    const me = open(r.data_enc);
    out.set(r.device_id, { ageRange: ageRange(ageOn(me.birthDate, new Date())), state: me.state || null });
  }
  return out;
}

export function registerJaxContactRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] contact', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  // GET /api/jax/me — this person's own contact info (or empty).
  app.get('/api/jax/me', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const { rows } = await d.pool.query(`SELECT data_enc FROM jax_contacts WHERE device_id=$1`, [d.id]);
    if (rows.length) await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'contact', deviceId: d.id, detail: 'own contact info' });
    res.json({ me: rows.length ? open(rows[0].data_enc) : null });
  }));

  // PUT /api/jax/me { fullName, phone, email, street, city, state, zip, birthDate }
  app.put('/api/jax/me', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const r = cleanContact(req.body);
    if (r.error) return res.status(400).json({ error: r.error });
    await d.pool.query(
      `INSERT INTO jax_contacts (device_id, data_enc, updated_at) VALUES ($1,$2,NOW())
       ON CONFLICT (device_id) DO UPDATE SET data_enc=EXCLUDED.data_enc, updated_at=NOW()`, [d.id, seal(r.me)]);
    await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'contact', deviceId: d.id, detail: 'contact info saved' });
    res.json({ ok: true });
  }));

  // DELETE /api/jax/me — remove it all.
  app.delete('/api/jax/me', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    await d.pool.query(`DELETE FROM jax_contacts WHERE device_id=$1`, [d.id]);
    await audit(d.pool, { actor: `device:${d.id}`, action: 'delete', dataKind: 'contact', deviceId: d.id });
    res.json({ ok: true });
  }));
}
