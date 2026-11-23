// About me: how to reach and pay each person (name, phone, email, mailing
// address, birth date, and Venmo or PayPal for getting paid). Owner's rule: phone, email, address and payment details are never sold; a person's
// name goes into sets only if they turn on "Put my name on my data" (nameOnData). So all of this is
// sealed, shown only back to that device, and never in any export. The only
// parts that can ever go into a set are the age range (worked out from the
// birth date, e.g. "35-44") and the state, through ageRangeAndState().
import { audit, open, seal } from './jaxSecure.js';
import { makeJaxDeviceAuth } from './jaxStudy.js';

const FIELDS = { fullName: 120, phone: 30, email: 160, street: 160, city: 80, state: 2, zip: 10, birthDate: 10, payMethod: 10, payHandle: 80 };
// nameOnData (true/false) is handled separately below: the person's yes to their name going into sets.
const PAY_METHODS = new Set(['', 'venmo', 'paypal']); // owner can't use Cash App
export const US_STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR'.split(' '));

export async function ensureJaxContactTable(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_contacts (
      device_id   TEXT PRIMARY KEY,
      data_enc    BYTEA NOT NULL,           -- sealed { fullName, phone, email, street, city, state, zip, birthDate, payMethod, payHandle }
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
  me.payMethod = me.payMethod.toLowerCase();
  if (!PAY_METHODS.has(me.payMethod)) return { error: 'Pick Venmo or PayPal.' };
  if (me.payMethod && !me.payHandle) return { error: 'Write your Venmo or PayPal name.' };
  if (!me.payMethod) me.payHandle = '';
  me.nameOnData = b?.nameOnData === true;
  if (me.birthDate) {
    // Accept the natural American way (2/11/1957 or 02/11/1957) and store it as year-month-day.
    const us = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(String(me.birthDate).trim());
    if (us) me.birthDate = `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
    const t = Date.parse(me.birthDate + 'T00:00:00Z');
    const age = ageOn(me.birthDate, new Date());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(me.birthDate) || Number.isNaN(t) || age === null) return { error: 'Birth date should look like 2/11/1957.' };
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

// The only sellable parts: { ageRange, state, name (only if nameOnData) } for each device.
export async function ageRangeAndState(pool, deviceIds) {
  if (!deviceIds.length) return new Map();
  const { rows } = await pool.query(`SELECT device_id, data_enc FROM jax_contacts WHERE device_id = ANY($1)`, [deviceIds]);
  const out = new Map();
  for (const r of rows) {
    const me = open(r.data_enc);
    out.set(r.device_id, { ageRange: ageRange(ageOn(me.birthDate, new Date())), state: me.state || null,
      name: me.nameOnData === true && me.fullName ? me.fullName : null }); // name only with their yes
  }
  return out;
}

export function registerJaxContactRoutes(app, { getPool, ingestKey, codeMatches, adminKey = () => '' }) {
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

  // GET /api/jax/admin/contacts — owner only (X-Jax-Admin): everyone's contact
  // and payout info, to reach and pay members. Every look is logged.
  app.get('/api/jax/admin/contacts', wrap(async (req, res) => {
    const pool = getPool();
    if (!adminKey()) return res.status(503).json({ error: 'JAX_ADMIN_KEY is not set' });
    if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) return res.status(401).json({ error: 'Unauthorized' });
    if (!pool) return res.status(503).json({ error: 'No database' });
    const { rows } = await pool.query(`SELECT device_id, data_enc, updated_at FROM jax_contacts ORDER BY updated_at DESC`);
    await audit(pool, { actor: 'owner', action: 'read', dataKind: 'contact', records: rows.length, detail: 'owner contact list' });
    res.json({ people: rows.map(r => ({ deviceId: r.device_id, ...open(r.data_enc), updatedAt: r.updated_at })) });
  }));

  // DELETE /api/jax/me — remove it all.
  app.delete('/api/jax/me', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    await d.pool.query(`DELETE FROM jax_contacts WHERE device_id=$1`, [d.id]);
    await audit(d.pool, { actor: `device:${d.id}`, action: 'delete', dataKind: 'contact', deviceId: d.id });
    res.json({ ok: true });
  }));
}
