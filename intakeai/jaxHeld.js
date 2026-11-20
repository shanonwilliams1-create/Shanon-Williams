// Brantvale Jax: HELD items — a clip or photo with someone in it who hasn't
// agreed (a visitor), but no child. See finish() in jaxMedia.js.
//
// While held (7 days) the item is locked: not analyzed, not used, not sold.
// The device that recorded it can:
//   - see a still picture of it (they were there; it is their own recording),
//   - send the visitor their permanent invite link (jaxFamily.js),
//   - once the visitor has joined, tap "Yes, that's them": the item is checked
//     again counting the new member, and released,
//   - or black the visitor out now.
// After 7 days with no release: everyone the AI can't match to a family
// member's description is blacked out and the sound removed, so the family
// keeps their part. Sound-only items can't be cut that way and are deleted.
// No face or voice matching: the AI matches people to the family's own written
// descriptions, the same way the observer does. Anything unsure is blacked out.

import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { claude, FILTER_MODEL, recheckClean, run } from './jaxMedia.js';
import { familyCountsAt, familyRoster } from './jaxFamily.js';
import { makeJaxDeviceAuth } from './jaxStudy.js';
import { openBytes, seal, sealBytes } from './jaxSecure.js';

const MAX_BLACKED_SHARE = 0.6; // more than this blacked out: nothing useful left, delete
const VIDEO_KINDS = new Set(['video', 'gallery_video']);
const IMAGE_KINDS = new Set(['photo', 'gallery_photo']);

const BOX_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['frames'],
  properties: {
    frames: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['frame', 'unsure', 'people'],
        properties: {
          frame: { type: 'integer' },
          unsure: { type: 'boolean', description: 'True if you cannot tell who someone is, or cannot place a box around everyone.' },
          people: {
            type: 'array',
            items: {
              type: 'object', additionalProperties: false, required: ['who', 'x', 'y', 'w', 'h'],
              properties: {
                who: { type: 'string', description: 'A family key (m1, m2...) only if the person clearly fits that description, otherwise "unknown".' },
                x: { type: 'number', description: 'Left edge, 0 to 1 of picture width.' },
                y: { type: 'number', description: 'Top edge, 0 to 1 of picture height.' },
                w: { type: 'number' }, h: { type: 'number' },
              },
            },
          },
        },
      },
    },
  },
};

let boxOverride = null;
export const setBoxFinder = fn => { boxOverride = fn; }; // tests: fn({ frames, roster }) -> { frames: [...] }

async function findBoxes(frames, roster) {
  if (boxOverride) return boxOverride({ frames, roster });
  const client = await claude();
  if (!client) return null;
  const keys = roster.map((m, i) => `m${i + 1}: ${m.look || '(no description given)'}${m.isChild ? ` (a child, about ${m.age})` : ''}`).join('\n');
  const content = [];
  frames.forEach((f, i) => {
    content.push({ type: 'text', text: `Frame ${i}:` });
    content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.toString('base64') } });
  });
  content.push({ type: 'text', text:
    `Family members who agreed to be recorded, described by the family:\n${keys}\n\n` +
    'For EVERY frame, put a generous box around EVERY person visible (whole body, including partly visible people and reflections) ' +
    'and say which family key they clearly match, or "unknown". If you are not sure, use "unknown". If you cannot box everyone, set unsure.' });
  const r = await client.beta.messages.create({
    model: FILTER_MODEL, max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: BOX_SCHEMA } },
    system: 'You mark where people are in pictures so people who did not agree to be recorded can be blacked out. Never name or identify anyone.',
    messages: [{ role: 'user', content }],
  });
  if (r.stop_reason === 'refusal') return { frames: frames.map((_, i) => ({ frame: i, unsure: true, people: [] })) };
  return JSON.parse(r.content.find(b => b.type === 'text')?.text ?? '{"frames":[]}');
}

const clamp = v => Math.max(0, Math.min(1, Number(v) || 0));
const PAD = 0.06; // grow every box so edges aren't missed

// Black out everyone who isn't a family member; remove the sound.
// Returns { bytes, mime, blackedShare } or null if the AI isn't available.
export async function redact(bytes, mime, roster) {
  const isVideo = mime.startsWith('video/');
  const dir = await mkdtemp(join(tmpdir(), 'jaxr-'));
  try {
    const src = join(dir, isVideo ? 'in.mp4' : 'in.jpg');
    await writeFile(src, bytes);
    // one picture per second of video (max 120), or the photo itself
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, ...(isVideo ? ['-vf', 'fps=1,scale=768:-2', '-frames:v', '120'] : ['-vf', 'scale=768:-2', '-frames:v', '1']), join(dir, 'f%03d.jpg')]);
    const { readdir } = await import('fs/promises');
    const names = (await readdir(dir)).filter(n => /^f\d+\.jpg$/.test(n)).sort();
    const frames = [];
    for (const n of names) frames.push(await readFile(join(dir, n)));
    if (!frames.length) return { bytes: null, mime, blackedShare: 1 };
    const res = await findBoxes(frames, roster);
    if (!res) return null;
    const byFrame = new Map((res.frames || []).map(f => [f.frame, f]));
    const boxes = [];
    let fullBlack = 0;
    frames.forEach((_, i) => {
      const f = byFrame.get(i);
      const from = Math.max(0, i - 0.5), to = i + 1.0; // overlap neighbors so nobody slips between seconds
      const when = isVideo ? `:enable='between(t,${from},${to})'` : '';
      const strangers = (f?.people || []).filter(p => !/^m\d+$/.test(String(p.who)) || Number(String(p.who).slice(1)) > roster.length);
      if (!f || f.unsure) { fullBlack++; boxes.push(`drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill${when}`); return; }
      for (const p of strangers) {
        const x = clamp(p.x - PAD), y = clamp(p.y - PAD);
        const w = Math.min(1 - x, clamp(p.w) + 2 * PAD), h = Math.min(1 - y, clamp(p.h) + 2 * PAD);
        boxes.push(`drawbox=x=iw*${x.toFixed(4)}:y=ih*${y.toFixed(4)}:w=iw*${w.toFixed(4)}:h=ih*${h.toFixed(4)}:color=black:t=fill${when}`);
      }
    });
    const blackedShare = fullBlack / frames.length;
    if (blackedShare > MAX_BLACKED_SHARE) return { bytes: null, mime, blackedShare };
    const out = join(dir, isVideo ? 'out.mp4' : 'out.jpg');
    const vf = boxes.length ? boxes.join(',') : 'null';
    await writeFile(join(dir, 'filter.txt'), vf);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-filter_script:v', join(dir, 'filter.txt'),
      ...(isVideo ? ['-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-movflags', '+faststart', '-map_metadata', '-1'] : ['-q:v', '2', '-map_metadata', '-1']), out]);
    return { bytes: await readFile(out), mime: isVideo ? 'video/mp4' : 'image/jpeg', blackedShare };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// One held item → blacked out (kept) or deleted.
async function redactItem(pool, item, reason) {
  const bytes = item.encrypted ? openBytes(item.bytes) : item.bytes;
  const del = note => pool.query(
    `UPDATE jax_media SET status='removed', bytes=NULL, filter_note=$3, filtered_at=NOW(), hold_until=NULL WHERE device_id=$1 AND media_id=$2`,
    [item.device_id, item.media_id, note]);
  if (!VIDEO_KINDS.has(item.kind) && !IMAGE_KINDS.has(item.kind)) return del(`${reason}; sound with someone who didn't agree was deleted`);
  const roster = await familyRoster(pool, item.device_id);
  const r = await redact(bytes, item.mime, roster);
  if (!r) return null; // AI not available: stays held, tried again later
  if (!r.bytes) return del(`${reason}; too little left after blacking out, deleted`);
  // Checked twice: anyone who didn't agree (a child above all) still visible → deleted.
  const now = await familyCountsAt(pool, item.device_id, new Date());
  const clean = await recheckClean({ kind: item.kind, mime: r.mime, bytes: r.bytes }, now.total, now.kids);
  if (clean === null) return null;
  if (!clean) return del(`${reason}; someone who didn't agree was still visible after blacking out, deleted`);
  await pool.query(
    `UPDATE jax_media SET status='clean', redacted=TRUE, bytes=$3, mime=$4, size_bytes=$5, hold_until=NULL, transcript_enc=NULL, description_enc=NULL,
       filter_note=$6, filtered_at=NOW() WHERE device_id=$1 AND media_id=$2`,
    [item.device_id, item.media_id, sealBytes(r.bytes), r.mime, r.bytes.length,
     `${reason}; people who didn't agree were blacked out${VIDEO_KINDS.has(item.kind) ? ' and the sound removed' : ''}`]);
  return true;
}

let busy = false;
export async function processExpiredHolds(pool) {
  if (busy || !pool) return;
  busy = true;
  try {
    const { rows } = await pool.query(
      `SELECT device_id, media_id, kind, mime, bytes, encrypted FROM jax_media WHERE status='held' AND hold_until < NOW() AND bytes IS NOT NULL ORDER BY hold_until LIMIT 3`);
    for (const item of rows) {
      try { await redactItem(pool, item, 'no one joined within 7 days'); }
      catch (e) { console.warn('[jax] redact', item.media_id, e.message); }
    }
  } finally {
    busy = false;
  }
}

async function still(item) {
  const bytes = item.encrypted ? openBytes(item.bytes) : item.bytes;
  const dir = await mkdtemp(join(tmpdir(), 'jaxst-'));
  try {
    const isVideo = VIDEO_KINDS.has(item.kind);
    if (!isVideo && !IMAGE_KINDS.has(item.kind)) return null;
    const src = join(dir, 'in.bin'), out = join(dir, 'still.jpg');
    await writeFile(src, bytes);
    await run('ffmpeg', ['-y', '-loglevel', 'error', ...(isVideo ? ['-ss', '5'] : []), '-i', src, '-vf', 'scale=480:-2', '-frames:v', '1', out]).catch(async () => {
      await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', 'scale=480:-2', '-frames:v', '1', out]);
    });
    return `data:image/jpeg;base64,${(await readFile(out)).toString('base64')}`;
  } catch {
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export function registerJaxHeldRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] held', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  const getItem = async (d, id) => (await d.pool.query(
    `SELECT device_id, media_id, kind, mime, bytes, encrypted, recorded_at, hold_until, filter_note FROM jax_media
     WHERE device_id=$1 AND media_id=$2 AND status='held'`, [d.id, String(id)])).rows[0];

  // GET /api/jax/held — this device's held items, each with a still picture.
  app.get('/api/jax/held', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const { rows } = await d.pool.query(
      `SELECT device_id, media_id, kind, mime, bytes, encrypted, recorded_at, hold_until, filter_note FROM jax_media
       WHERE device_id=$1 AND status='held' ORDER BY recorded_at DESC LIMIT 20`, [d.id]);
    const withStill = req.query.stills !== '0';
    const items = [];
    for (const r of rows) {
      items.push({ id: r.media_id, kind: r.kind, recordedAt: r.recorded_at, holdUntil: r.hold_until, why: r.filter_note, still: withStill ? await still(r) : null });
    }
    res.json({ held: items });
  }));

  // POST /api/jax/held/:id/release — "Yes, that's them": someone new joined the
  // family after this was recorded. Checked again counting everyone who has agreed now.
  app.post('/api/jax/held/:id/release', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const item = await getItem(d, req.params.id);
    if (!item) return res.status(404).json({ error: 'Not found' });
    // Someone new must have agreed since: an adult who joined, or a child whose parent was verified.
    const { rows } = await d.pool.query(
      `SELECT COUNT(*)::int AS n FROM jax_household_members m JOIN jax_households h USING (household_id)
       WHERE h.owner_device=$1 AND h.ended_at IS NULL AND m.left_at IS NULL
         AND ((NOT m.is_child AND m.joined_at > $2) OR (m.is_child AND m.verify_status='verified' AND m.verified_at > $2))`, [d.id, item.recorded_at]);
    if (!rows[0].n) {
      const { rows: p } = await d.pool.query(
        `SELECT COUNT(*)::int AS n FROM jax_household_members m JOIN jax_households h USING (household_id)
         WHERE h.owner_device=$1 AND h.ended_at IS NULL AND m.left_at IS NULL AND m.is_child AND m.verify_status='pending'`, [d.id]);
      return res.status(400).json({ error: p[0].n
        ? 'A parent has signed their child up. Brantvale is checking that they are the parent. Try again after that.'
        : 'Nobody new has joined yet. Send them your invite link first.' });
    }
    const now = await familyCountsAt(d.pool, d.id, new Date());
    await d.pool.query(
      `UPDATE jax_media SET status='pending', hold_until=NULL, filter_tries=0, consent_override_size=$3, consent_override_kids=$4, filter_note='released: checking again'
       WHERE device_id=$1 AND media_id=$2`, [d.id, item.media_id, now.total, now.kids]);
    res.json({ ok: true });
  }));

  // POST /api/jax/held/:id/wrong { note } — "The AI got it wrong": the family
  // writes what the AI missed (e.g. "nobody else was there, that was the TV").
  // The clip is checked again with the note; the AI still decides. Every note is
  // kept (jax_filter_feedback) to improve the filter. At most 3 per clip.
  app.post('/api/jax/held/:id/wrong', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const note = String(req.body?.note || '').trim().slice(0, 1000);
    if (note.length < 3) return res.status(400).json({ error: 'Write a few words about what the AI got wrong.' });
    const item = await getItem(d, req.params.id);
    if (!item) return res.status(404).json({ error: 'Not found' });
    const { rows } = await d.pool.query(`SELECT COUNT(*)::int AS n FROM jax_filter_feedback WHERE device_id=$1 AND media_id=$2`, [d.id, item.media_id]);
    if (rows[0].n >= 3) return res.status(400).json({ error: 'This clip has been checked again 3 times already. Invite the person or black them out.' });
    await d.pool.query(`INSERT INTO jax_filter_feedback (device_id, media_id, before_note, note_enc) VALUES ($1,$2,$3,$4)`,
      [d.id, item.media_id, item.filter_note, seal(note)]);
    await d.pool.query(
      `UPDATE jax_media SET status='pending', hold_until=NULL, filter_tries=0, owner_note_enc=$3, filter_note='your note was sent: checking again'
       WHERE device_id=$1 AND media_id=$2`, [d.id, item.media_id, seal(note)]);
    res.json({ ok: true });
  }));

  // POST /api/jax/held/:id/redact — black out the visitor now instead of waiting.
  app.post('/api/jax/held/:id/redact', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const item = await getItem(d, req.params.id);
    if (!item) return res.status(404).json({ error: 'Not found' });
    const r = await redactItem(d.pool, item, 'owner chose to black out the visitor');
    if (r === null) return res.status(503).json({ error: 'Not available right now. It will happen on its own after 7 days.' });
    res.json({ ok: true });
  }));

  setInterval(() => processExpiredHolds(getPool()).catch(e => console.error('[jax] holds', e.message)), 30 * 60 * 1000).unref();
}
