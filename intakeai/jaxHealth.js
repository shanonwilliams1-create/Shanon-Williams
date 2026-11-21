// "My health / doctor visits": members write down what happened at the doctor
// (a new diagnosis, a new medicine, test results) and can add a photo of the
// after-visit summary. This is the "what it really was" that makes health data
// worth the most, so it is handled with the strongest protection Jax has:
//   - only when that device has turned on the Health topic,
//   - text and photos are encrypted, photos are re-saved with no hidden data
//     (location, camera details),
//   - every read and write is written to the audit log,
//   - the person can delete any entry, and Jax never tells anyone what the AI
//     thinks they have.
// A monthly check-in ("Did you see a doctor this month? Anything new?") keeps it current.
import { randomUUID } from 'crypto';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { audit, open, openBytes, seal, sealBytes } from './jaxSecure.js';
import { makeJaxDeviceAuth } from './jaxStudy.js';
import { FILTER_MODEL, claude, readLocation, run } from './jaxMedia.js';

const KINDS = ['visit', 'diagnosis', 'medicine', 'test', 'other'];
const MAX_PHOTO = 4 * 1024 * 1024;
const PROMPT_EVERY_DAYS = 30;

export async function ensureJaxHealthTables(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_health_entries (
      entry_id    TEXT PRIMARY KEY,
      device_id   TEXT NOT NULL,
      kind        TEXT NOT NULL,
      visit_date  DATE,
      text_enc    BYTEA,
      photo_enc   BYTEA,
      photo_mime  TEXT,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_jax_health_entries_device ON jax_health_entries(device_id, created_at);
    ALTER TABLE jax_health_entries ADD COLUMN IF NOT EXISTS location_enc BYTEA; -- where the photo was taken, sealed; never exported
    CREATE TABLE IF NOT EXISTS jax_health_meds (
      med_id      TEXT PRIMARY KEY,
      device_id   TEXT NOT NULL,
      data_enc    BYTEA NOT NULL,           -- sealed { name, dose, how, often, why, started, notes }
      stopped_at  TIMESTAMPTZ,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_jax_health_meds_device ON jax_health_meds(device_id, created_at);
    ALTER TABLE jax_health_meds ADD COLUMN IF NOT EXISTS photo_enc BYTEA;    -- pill bottle label, blacked-out copy only (no names/address/phone/Rx), sealed
    ALTER TABLE jax_health_meds ADD COLUMN IF NOT EXISTS photo_mime TEXT;
    ALTER TABLE jax_health_meds ADD COLUMN IF NOT EXISTS photo_blacked BOOLEAN NOT NULL DEFAULT FALSE;
    -- Photos saved before the blackout existed were originals: delete them.
    UPDATE jax_health_meds SET photo_enc=NULL, photo_mime=NULL WHERE photo_enc IS NOT NULL AND NOT photo_blacked;
    ALTER TABLE jax_health_meds ADD COLUMN IF NOT EXISTS location_enc BYTEA; -- where that photo was taken, sealed; never sold
    CREATE TABLE IF NOT EXISTS jax_health_checkins (
      device_id   TEXT NOT NULL,
      answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      answer      TEXT NOT NULL
    );
  `);
}

const healthOn = async (pool, id) => (await pool.query(
  `SELECT 1 FROM jax_topic_consents WHERE device_id=$1 AND topic='health' AND enabled`, [id])).rows.length > 0;

let stripOverride = null;
export const setHealthPhotoStripper = (fn) => { stripOverride = fn; }; // tests
// Re-save the picture so no hidden data (GPS, phone model, time) is kept.
async function cleanPhoto(bytes, mime) {
  if (stripOverride) return stripOverride(bytes, mime);
  const dir = await mkdtemp(join(tmpdir(), 'jaxh-'));
  try {
    const src = join(dir, mime === 'image/png' ? 'in.png' : 'in.jpg');
    const out = join(dir, 'out.jpg');
    await writeFile(src, bytes);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-map_metadata', '-1', '-vf', "scale='min(2000,iw)':-2", '-q:v', '3', out]);
    return { bytes: await readFile(out), mime: 'image/jpeg' };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export function registerJaxHealthRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] health', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  const gate = async (req, res) => {
    const d = await device(req, res); if (!d) return null;
    if (!(await healthOn(d.pool, d.id))) { res.status(403).json({ error: 'Turn on the Health topic first (Sensitive topics). Health notes are only kept with your yes.' }); return null; }
    return d;
  };

  // GET /api/jax/health — this device's own entries (text only; photo shown as "has photo").
  app.get('/api/jax/health', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const { rows } = await d.pool.query(
      `SELECT entry_id, kind, to_char(visit_date, 'YYYY-MM-DD') AS visit_date, text_enc, photo_enc IS NOT NULL AS has_photo, created_at FROM jax_health_entries WHERE device_id=$1 ORDER BY created_at DESC LIMIT 200`, [d.id]);
    if (rows.length) await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'health_notes', deviceId: d.id, records: rows.length, detail: 'own health notes' });
    res.json({ entries: rows.map((r) => ({ id: r.entry_id, kind: r.kind, visitDate: r.visit_date, text: r.text_enc ? open(r.text_enc) : '', hasPhoto: r.has_photo, createdAt: r.created_at })) });
  }));

  // POST /api/jax/health { kind, visitDate?, text, photo? (data URL) }
  app.post('/api/jax/health', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const kind = KINDS.includes(req.body?.kind) ? req.body.kind : 'other';
    const text = String(req.body?.text || '').trim().slice(0, 5000);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.visitDate || '')) ? req.body.visitDate : null;
    let photo = null, where = null;
    if (req.body?.photo) {
      const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.photo));
      if (!m) return res.status(400).json({ error: 'The photo must be a JPEG or PNG picture.' });
      const bytes = Buffer.from(m[2], 'base64');
      if (bytes.length > MAX_PHOTO) return res.status(400).json({ error: 'The photo is too big (4 MB at most).' });
      // Owner's rule: keep where it was taken (locked, never sold alone), then clean the file.
      where = await readLocation(bytes, m[1]);
      photo = await cleanPhoto(bytes, m[1]);
    }
    if (!text && !photo) return res.status(400).json({ error: 'Write what happened, or add a photo of the visit summary.' });
    const id = randomUUID();
    await d.pool.query(
      `INSERT INTO jax_health_entries (entry_id, device_id, kind, visit_date, text_enc, photo_enc, photo_mime, location_enc) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, d.id, kind, date, text ? seal(text) : null, photo ? sealBytes(photo.bytes) : null, photo ? photo.mime : null, where ? seal(where) : null]);
    await d.pool.query(`INSERT INTO jax_health_checkins (device_id, answer) VALUES ($1,'added')`, [d.id]);
    await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'health_notes', deviceId: d.id, detail: `${kind}${photo ? ' + photo' : ''}` });
    res.json({ ok: true, id });
  }));

  // GET /api/jax/health/:id/photo — the person's own photo back (to look at it).
  app.get('/api/jax/health/:id/photo', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const { rows } = await d.pool.query(`SELECT photo_enc, photo_mime FROM jax_health_entries WHERE device_id=$1 AND entry_id=$2`, [d.id, String(req.params.id)]);
    if (!rows[0]?.photo_enc) return res.status(404).json({ error: 'Not found' });
    await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'health_notes', deviceId: d.id, detail: 'own visit-summary photo' });
    res.json({ photo: `data:${rows[0].photo_mime};base64,${openBytes(rows[0].photo_enc).toString('base64')}` });
  }));

  // DELETE /api/jax/health/:id — gone for good.
  app.delete('/api/jax/health/:id', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const r = await d.pool.query(`DELETE FROM jax_health_entries WHERE device_id=$1 AND entry_id=$2`, [d.id, String(req.params.id)]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    await audit(d.pool, { actor: `device:${d.id}`, action: 'delete', dataKind: 'health_notes', deviceId: d.id });
    res.json({ ok: true });
  }));

  // GET /api/jax/health/checkin — is the monthly "Did you see a doctor?" due?
  app.get('/api/jax/health/checkin', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    if (!(await healthOn(d.pool, d.id))) return res.json({ due: false, healthOn: false });
    const { rows } = await d.pool.query(`SELECT MAX(answered_at) AS last FROM jax_health_checkins WHERE device_id=$1`, [d.id]);
    const last = rows[0]?.last ? new Date(rows[0].last).getTime() : 0;
    res.json({ due: Date.now() - last > PROMPT_EVERY_DAYS * 86400e3, healthOn: true });
  }));
  // POST /api/jax/health/checkin { answer: 'no' | 'later' } — "Nothing new this month."
  app.post('/api/jax/health/checkin', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const answer = req.body?.answer === 'later' ? 'later' : 'no';
    // "Later" asks again in about 3 days instead of a month.
    await d.pool.query(`INSERT INTO jax_health_checkins (device_id, answer, answered_at) VALUES ($1,$2, NOW() - ($3 || ' days')::interval)`,
      [d.id, answer, answer === 'later' ? String(PROMPT_EVERY_DAYS - 3) : '0']);
    res.json({ ok: true });
  }));

  // ── My medicines ──────────────────────────────────────────────────────────
  // A list of what the person takes: name, dose, how, how often, what it's for,
  // when started. Everything sealed. Stopping a medicine keeps it in the history.

  // GET /api/jax/health/meds — this device's medicines, taking first.
  app.get('/api/jax/health/meds', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const { rows } = await d.pool.query(
      `SELECT med_id, data_enc, stopped_at, created_at, photo_enc IS NOT NULL AS has_photo FROM jax_health_meds WHERE device_id=$1 ORDER BY stopped_at IS NOT NULL, created_at DESC LIMIT 300`, [d.id]);
    if (rows.length) await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'medicines', deviceId: d.id, records: rows.length, detail: 'own medicine list' });
    res.json({ meds: rows.map(r => ({ id: r.med_id, ...open(r.data_enc), hasPhoto: r.has_photo, stoppedAt: r.stopped_at, createdAt: r.created_at })) });
  }));

  // POST /api/jax/health/meds { name, dose, how, often, why, started, notes } — add one.
  app.post('/api/jax/health/meds', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const med = cleanMed(req.body);
    if (!med.name) return res.status(400).json({ error: 'Write the name of the medicine.' });
    const pic = await medPhoto(req.body?.photo);
    if (pic?.error) return res.status(400).json({ error: pic.error });
    const id = randomUUID();
    await d.pool.query(`INSERT INTO jax_health_meds (med_id, device_id, data_enc, photo_enc, photo_mime, location_enc, photo_blacked) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, d.id, seal(med), pic?.bytes ? sealBytes(pic.bytes) : null, pic?.bytes ? pic.mime : null, pic?.where ? seal(pic.where) : null, !!pic?.bytes]);
    await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'medicines', deviceId: d.id, detail: 'medicine added' });
    res.json({ ok: true, id, photoKept: pic ? !!pic.bytes : null });
  }));

  // PUT /api/jax/health/meds/:id { ...same fields } — fix or change one.
  app.put('/api/jax/health/meds/:id', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const med = cleanMed(req.body);
    if (!med.name) return res.status(400).json({ error: 'Write the name of the medicine.' });
    const pic = await medPhoto(req.body?.photo);
    if (pic?.error) return res.status(400).json({ error: pic.error });
    const r = pic?.bytes
      ? await d.pool.query(`UPDATE jax_health_meds SET data_enc=$3, photo_enc=$4, photo_mime=$5, location_enc=$6, photo_blacked=TRUE, updated_at=NOW() WHERE device_id=$1 AND med_id=$2`,
        [d.id, String(req.params.id), seal(med), sealBytes(pic.bytes), pic.mime, pic.where ? seal(pic.where) : null])
      : await d.pool.query(`UPDATE jax_health_meds SET data_enc=$3, updated_at=NOW() WHERE device_id=$1 AND med_id=$2`, [d.id, String(req.params.id), seal(med)]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'medicines', deviceId: d.id, detail: 'medicine changed' });
    res.json({ ok: true, photoKept: pic ? !!pic.bytes : null });
  }));

  // GET /api/jax/health/meds/:id/photo — the person's own (blacked-out) pill bottle photo back.
  app.get('/api/jax/health/meds/:id/photo', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const { rows } = await d.pool.query(`SELECT photo_enc, photo_mime FROM jax_health_meds WHERE device_id=$1 AND med_id=$2`, [d.id, String(req.params.id)]);
    if (!rows[0]?.photo_enc) return res.status(404).json({ error: 'Not found' });
    await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'medicines', deviceId: d.id, detail: 'own pill bottle photo' });
    res.json({ photo: `data:${rows[0].photo_mime};base64,${openBytes(rows[0].photo_enc).toString('base64')}` });
  }));

  // POST /api/jax/health/meds/:id/stop { stopped: true|false } — "I stopped taking it" (or undo).
  app.post('/api/jax/health/meds/:id/stop', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const stop = req.body?.stopped !== false;
    const r = await d.pool.query(`UPDATE jax_health_meds SET stopped_at=${stop ? 'NOW()' : 'NULL'}, updated_at=NOW() WHERE device_id=$1 AND med_id=$2`, [d.id, String(req.params.id)]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'medicines', deviceId: d.id, detail: stop ? 'medicine stopped' : 'medicine taking again' });
    res.json({ ok: true });
  }));

  // DELETE /api/jax/health/meds/:id — gone for good.
  app.delete('/api/jax/health/meds/:id', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const r = await d.pool.query(`DELETE FROM jax_health_meds WHERE device_id=$1 AND med_id=$2`, [d.id, String(req.params.id)]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    await audit(d.pool, { actor: `device:${d.id}`, action: 'delete', dataKind: 'medicines', deviceId: d.id });
    res.json({ ok: true });
  }));

  // POST /api/jax/health/meds/read-label { photo } — the AI reads a pill bottle
  // label and fills in the form. Nothing is saved here: the person checks the
  // answer and taps Save, which sends the photo again to be kept (sealed, never
  // sold). The AI is told to leave the patient's name, pharmacy, addresses,
  // phone numbers and Rx number out of the form fields.
  app.post('/api/jax/health/meds/read-label', wrap(async (req, res) => {
    const d = await gate(req, res); if (!d) return;
    const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.photo || ''));
    if (!m) return res.status(400).json({ error: 'The photo must be a JPEG or PNG picture.' });
    const bytes = Buffer.from(m[2], 'base64');
    if (bytes.length > MAX_PHOTO) return res.status(400).json({ error: 'The photo is too big (4 MB at most).' });
    const fields = await readLabel(bytes, m[1]);
    await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'medicines', deviceId: d.id, detail: 'AI read a medicine label (photo not kept)' });
    if (!fields) return res.status(503).json({ error: "Couldn't read the label right now. Type it in instead." });
    res.json({ med: fields });
  }));
}

// Pill bottle label photo (optional). Owner's rule: names never get sold, the
// rest of the label can, and we don't keep what we won't use. So the AI blacks
// out every name, address, phone number and Rx number, a second AI check looks
// at the result, and only that blacked-out copy is kept (sealed; sellable like
// other health data, after the person says yes). The original is never saved.
// If the blackout can't be confirmed clean, no photo is kept at all.
// Location is read first and kept sealed (never sold alone).
async function medPhoto(photo) {
  if (!photo) return null;
  const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(photo));
  if (!m) return { error: 'The photo must be a JPEG or PNG picture.' };
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > MAX_PHOTO) return { error: 'The photo is too big (4 MB at most).' };
  const where = await readLocation(bytes, m[1]);
  const clean = await cleanPhoto(bytes, m[1]);
  const blacked = await blackOutLabel(clean.bytes);
  return blacked ? { bytes: blacked, mime: 'image/jpeg', where } : { bytes: null, where };
}

const BOX_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['boxes'],
  properties: { boxes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['x', 'y', 'w', 'h'],
    properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } } } } },
};
const CHECK_SCHEMA = { type: 'object', additionalProperties: false, required: ['personal_info_visible'], properties: { personal_info_visible: { type: 'boolean' } } };
const PERSONAL = "any person's name (patient or doctor), any street address, any phone number, any Rx or prescription number, any barcode or QR code, and any date of birth";
let blackOutOverride = null;
export const setLabelBlackout = fn => { blackOutOverride = fn; }; // tests
async function askImage(client, jpeg, system, text, schema) {
  const r = await client.messages.create({
    model: FILTER_MODEL, max_tokens: 4000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
    system,
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg.toString('base64') } }, { type: 'text', text }] }],
  });
  if (r.stop_reason === 'refusal') return null;
  return JSON.parse(r.content.find(b => b.type === 'text')?.text || 'null');
}
async function blackOutLabel(jpeg) {
  if (blackOutOverride) return blackOutOverride(jpeg);
  const client = await claude();
  if (!client) return null;
  try {
    const found = await askImage(client, jpeg,
      `You find personal details on medicine labels so they can be blacked out. Mark ${PERSONAL}. ` +
      'Give each as a box with x, y, w, h as fractions of the image width and height (0 to 1), from the top-left corner. Be generous: cover the whole line of text. Do not mark the medicine name, strength, directions, pharmacy name, dates other than birth dates, quantity or refills.',
      'Mark every personal detail on this label.', BOX_SCHEMA);
    if (!found) return null;
    const pad = 0.01;
    const boxes = (found.boxes || []).map(b => {
      const x = Math.max(0, b.x - pad), y = Math.max(0, b.y - pad);
      return { x, y, w: Math.min(1 - x, b.w + 2 * pad), h: Math.min(1 - y, b.h + 2 * pad) };
    }).filter(b => b.w > 0 && b.h > 0).slice(0, 40);
    const dir = await mkdtemp(join(tmpdir(), 'jaxb-'));
    let out;
    try {
      const src = join(dir, 'in.jpg'), dst = join(dir, 'out.jpg');
      await writeFile(src, jpeg);
      const vf = boxes.length ? boxes.map(b => `drawbox=x=iw*${b.x.toFixed(4)}:y=ih*${b.y.toFixed(4)}:w=iw*${b.w.toFixed(4)}:h=ih*${b.h.toFixed(4)}:color=black:t=fill`).join(',') : 'null';
      await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', vf, '-q:v', '3', dst]);
      out = await readFile(dst);
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
    const check = await askImage(client, out,
      `You check that personal details were blacked out of a medicine label photo. Answer true if you can read ${PERSONAL} anywhere in the image, even partly.`,
      'Can you read any personal detail here?', CHECK_SCHEMA);
    return check && check.personal_info_visible === false ? out : null;
  } catch (e) {
    console.warn('[jax] label blackout failed:', e.message);
    return null;
  }
}

const MED_FIELDS = { name: 120, dose: 120, how: 300, often: 200, why: 300, started: 10, notes: 1000,
  pharmacy: 80, filled: 40, quantity: 60, refills: 40, prescriber: 80, // prescriber = kind of doctor only, never a name
  who: 40 }; // family computer: whose medicine (a first name). Private: never goes into any set.
function cleanMed(b) {
  const out = {};
  for (const [k, max] of Object.entries(MED_FIELDS)) out[k] = String(b?.[k] ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.started)) out.started = '';
  return out;
}

const LABEL_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['name', 'dose', 'how', 'often', 'why', 'pharmacy', 'filled', 'quantity', 'refills', 'prescriber', 'readable'],
  properties: {
    readable: { type: 'boolean' },
    name: { type: 'string' }, dose: { type: 'string' }, how: { type: 'string' }, often: { type: 'string' }, why: { type: 'string' },
    pharmacy: { type: 'string' }, filled: { type: 'string' }, quantity: { type: 'string' }, refills: { type: 'string' }, prescriber: { type: 'string' },
  },
};
let labelOverride = null;
export const setLabelReader = fn => { labelOverride = fn; }; // tests
async function readLabel(bytes, mime) {
  if (labelOverride) return labelOverride(bytes, mime);
  const client = await claude();
  if (!client) return null;
  try {
    const r = await client.messages.create({
      model: FILTER_MODEL,
      max_tokens: 2000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: LABEL_SCHEMA } },
      system: 'You read prescription and over-the-counter medicine labels for the person who takes the medicine, so they can fill in their own medicine list. ' +
        'Return only: the medicine name (with strength if shown), the dose per time (e.g. "1 tablet, 10 mg"), how to take it (e.g. "by mouth with food"), how often (e.g. "twice a day"), what it is for if the label says so, the pharmacy chain or store name only (e.g. "Walgreens"), the fill date, the quantity, the refills left, and the kind of doctor if shown (e.g. "family doctor", "cardiologist"; never a name). Leave anything not shown empty. ' +
        'Never include the patient\'s name, the doctor\'s name, any address or phone number, the Rx number, or dates of birth. If the label cannot be read, set readable to false and leave the rest empty. Use short plain words.',
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: mime, data: bytes.toString('base64') } },
        { type: 'text', text: 'Read this medicine label.' },
      ] }],
    });
    if (r.stop_reason === 'refusal') return null;
    const o = JSON.parse(r.content.find(b => b.type === 'text')?.text || '{}');
    if (!o.readable) return { readable: false };
    return { readable: true, ...cleanMed(o) };
  } catch (e) {
    console.warn('[jax] label read failed:', e.message);
    return null;
  }
}
