// Brantvale Jax: sensor/wearable samples, and recordings/photos/videos with an
// AI filter that runs before anything can be used.
//
// Every uploaded file is stored as status 'pending' and is NOT usable until the
// filter has checked it. The filter removes (deletes the file's bytes, keeping
// only a record of why):
//   - any photo or video frame where Claude sees a person who looks under 18
//   - any recording with more than one speaker (Deepgram speaker detection), so
//     other people's voices are never kept
//   - any recording whose transcript Claude judges to involve a child
// If the filter can't run (no API keys, no ffmpeg), files simply stay pending.
// Nobody at Brantvale views the files; only these automated checks touch them.

import { spawn } from 'child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { makeJaxDeviceAuth } from './jaxStudy.js';
import { audit, isHealthMedia, isHealthSample, open, openBytes, seal, sealBytes } from './jaxSecure.js';

const SAMPLE_KINDS = new Set(['location', 'steps', 'motion', 'wearable_heart_rate', 'wearable_steps', 'wearable_sleep']);
const MEDIA_KINDS = new Set(['microphone', 'sleep_sounds', 'photo', 'video']);
const MEDIA_MIME = /^(audio\/(mp4|m4a|aac|mpeg|3gpp)|image\/(jpeg|png)|video\/(mp4|3gpp|quicktime))$/;
const MAX_MEDIA_BYTES = 80 * 1024 * 1024;
const FILTER_MODEL = 'claude-opus-5-5';

export async function ensureJaxMediaTables(pool) {
  if (!pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS jax_samples (
        device_id    TEXT NOT NULL,
        sample_id    TEXT NOT NULL,
        kind         TEXT NOT NULL,
        sampled_at   TIMESTAMPTZ NOT NULL,
        data         JSONB,
        received_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (device_id, sample_id)
      );
      ALTER TABLE jax_samples ALTER COLUMN data DROP NOT NULL;
      ALTER TABLE jax_samples ADD COLUMN IF NOT EXISTS data_enc BYTEA;
      CREATE INDEX IF NOT EXISTS idx_jax_samples_device_time ON jax_samples(device_id, kind, sampled_at);
      CREATE TABLE IF NOT EXISTS jax_media (
        device_id     TEXT NOT NULL,
        media_id      TEXT NOT NULL,
        kind          TEXT NOT NULL,
        mime          TEXT NOT NULL,
        size_bytes    INTEGER NOT NULL,
        bytes         BYTEA,
        recorded_at   TIMESTAMPTZ NOT NULL,
        received_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        status        TEXT NOT NULL DEFAULT 'pending',
        filter_note   TEXT,
        filter_tries  INTEGER NOT NULL DEFAULT 0,
        filtered_at   TIMESTAMPTZ,
        PRIMARY KEY (device_id, media_id)
      );
      CREATE INDEX IF NOT EXISTS idx_jax_media_status ON jax_media(status, received_at);
      ALTER TABLE jax_media ADD COLUMN IF NOT EXISTS encrypted BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE jax_media ADD COLUMN IF NOT EXISTS transcript_enc BYTEA;
    `);
    // Encrypt anything stored before encryption was added.
    const { rows: s1 } = await pool.query(`SELECT device_id, sample_id, data FROM jax_samples WHERE data IS NOT NULL AND data_enc IS NULL`);
    for (const r of s1) await pool.query(`UPDATE jax_samples SET data_enc=$3, data=NULL WHERE device_id=$1 AND sample_id=$2`, [r.device_id, r.sample_id, seal(r.data)]);
    const { rows: m1 } = await pool.query(`SELECT device_id, media_id, bytes FROM jax_media WHERE bytes IS NOT NULL AND NOT encrypted`);
    for (const r of m1) await pool.query(`UPDATE jax_media SET bytes=$3, encrypted=TRUE WHERE device_id=$1 AND media_id=$2`, [r.device_id, r.media_id, sealBytes(r.bytes)]);
    if (s1.length || m1.length) console.log(`[jax] encrypted ${s1.length} samples and ${m1.length} files`);
  } catch (e) {
    console.error('[jax] media table setup failed:', e.message);
  }
}

// ── AI checks ──────────────────────────────────────────────────────────────

let anthropic = null;
async function claude() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!anthropic) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    anthropic = new Anthropic();
  }
  return anthropic;
}

const CHILD_SCHEMA = {
  type: 'object',
  properties: { child_present: { type: 'boolean' }, reason: { type: 'string' } },
  required: ['child_present', 'reason'],
  additionalProperties: false,
};

// One yes/no question to Claude. Any doubt, refusal or unreadable answer counts
// as "child present", so the item is removed rather than kept.
async function askChild(content) {
  const client = await claude();
  if (!client) return null;
  const response = await client.beta.messages.create({
    model: FILTER_MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: CHILD_SCHEMA } },
    system:
      'You screen material for a consented adult research data program. Children must never be included. ' +
      'Decide whether a child (anyone who appears under 18) is present. If you are unsure, answer child_present: true.',
    messages: [{ role: 'user', content }],
  });
  if (response.stop_reason === 'refusal') return { child: true, note: 'model declined; removed to be safe' };
  const text = response.content.find(b => b.type === 'text')?.text;
  try {
    const out = JSON.parse(text);
    return { child: out.child_present !== false, note: String(out.reason || '').slice(0, 300) };
  } catch {
    return { child: true, note: 'unreadable answer; removed to be safe' };
  }
}

const imageHasChild = (jpeg, mime = 'image/jpeg') =>
  askChild([
    { type: 'image', source: { type: 'base64', media_type: mime, data: jpeg.toString('base64') } },
    { type: 'text', text: 'Is a child (under 18) visible anywhere in this image?' },
  ]);

const transcriptHasChild = transcript =>
  askChild([
    {
      type: 'text',
      text: `This is a transcript of a recording. Does it show that a child (under 18) is speaking, or is being spoken to or about as present?\n\n<transcript>\n${transcript.slice(0, 20000)}\n</transcript>`,
    },
  ]);

// Deepgram speech-to-text with speaker detection.
async function transcribe(audio, mime) {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) return null;
  const r = await fetch('https://api.deepgram.com/v1/listen?model=nova-3&diarize=true&smart_format=true', {
    method: 'POST',
    headers: { Authorization: `Token ${key}`, 'Content-Type': mime },
    body: audio,
    signal: AbortSignal.timeout(120000),
  });
  if (!r.ok) throw new Error(`Deepgram ${r.status}`);
  const j = await r.json();
  const alt = j.results?.channels?.[0]?.alternatives?.[0] || {};
  const speakers = new Set((alt.words || []).map(w => w.speaker).filter(s => s != null));
  return { transcript: alt.transcript || '', speakers: speakers.size };
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: 'ignore' });
    p.on('error', reject);
    p.on('close', code => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });
}

// Splits a video into a few still frames and its sound track (needs ffmpeg).
async function splitVideo(bytes) {
  const dir = await mkdtemp(join(tmpdir(), 'jaxv-'));
  try {
    const src = join(dir, 'in.mp4');
    await writeFile(src, bytes);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', 'fps=1/5,scale=768:-2', '-frames:v', '6', join(dir, 'f%02d.jpg')]);
    let audio = null;
    try {
      await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vn', '-ac', '1', '-c:a', 'aac', '-b:a', '48k', join(dir, 'a.m4a')]);
      audio = await readFile(join(dir, 'a.m4a'));
    } catch { /* video without sound */ }
    const frames = [];
    for (const f of (await readdir(dir)).filter(n => n.endsWith('.jpg')).sort()) frames.push(await readFile(join(dir, f)));
    return { frames, audio };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function checkAudio(bytes, mime) {
  const t = await transcribe(bytes, mime);
  if (!t) return null;
  if (t.speakers > 1) return { remove: true, note: `${t.speakers} voices detected; other people's voices are not kept` };
  if (t.transcript.trim()) {
    const c = await transcriptHasChild(t.transcript);
    if (!c) return null;
    if (c.child) return { remove: true, note: `child: ${c.note}` };
  }
  return { remove: false, note: t.transcript.trim() ? 'one voice, no child' : 'no speech', transcript: t.transcript.trim() || null };
}

// Returns { remove, note }, or null when a needed service isn't available yet.
async function checkItem(item) {
  if (item.kind === 'photo') {
    const c = await imageHasChild(item.bytes, item.mime === 'image/png' ? 'image/png' : 'image/jpeg');
    return c && { remove: c.child, note: c.child ? `child: ${c.note}` : 'no child' };
  }
  if (item.kind === 'microphone' || item.kind === 'sleep_sounds') return checkAudio(item.bytes, item.mime);
  if (item.kind === 'video') {
    let parts;
    try { parts = await splitVideo(item.bytes); } catch (e) { console.warn('[jax] ffmpeg unavailable:', e.message); return null; }
    if (!parts.frames.length) return { remove: true, note: 'could not read video frames; removed to be safe' };
    for (const f of parts.frames) {
      const c = await imageHasChild(f);
      if (!c) return null;
      if (c.child) return { remove: true, note: `child in video: ${c.note}` };
    }
    let transcript = null;
    if (parts.audio) {
      const a = await checkAudio(parts.audio, 'audio/mp4');
      if (!a) return null;
      if (a.remove) return a;
      transcript = a.transcript ?? null;
    }
    return { remove: false, note: 'no child, one or no voice', transcript };
  }
  return { remove: true, note: 'unknown kind' };
}

let filtering = false;
async function filterPending(pool) {
  if (filtering || !pool) return;
  filtering = true;
  try {
    const { rows } = await pool.query(
      `SELECT device_id, media_id, kind, mime, bytes, encrypted FROM jax_media
       WHERE status='pending' AND filter_tries < 5 ORDER BY received_at LIMIT 3`
    );
    for (const item of rows) {
      let verdict = null;
      if (item.bytes && item.encrypted) item.bytes = openBytes(item.bytes);
      if (isHealthMedia(item.kind)) await audit(pool, { actor: 'filter', action: 'read', dataKind: item.kind, deviceId: item.device_id, detail: `AI filter check of ${item.media_id}` });
      try {
        verdict = await checkItem(item);
      } catch (e) {
        console.warn('[jax] filter error', item.media_id, e.message);
        await pool.query(`UPDATE jax_media SET filter_tries=filter_tries+1, filter_note=$3 WHERE device_id=$1 AND media_id=$2`, [item.device_id, item.media_id, `error: ${e.message}`.slice(0, 300)]);
        continue;
      }
      if (!verdict) continue; // services not configured: stays pending, never used
      await pool.query(
        `UPDATE jax_media SET status=$3, filter_note=$4, filtered_at=NOW(), bytes = CASE WHEN $3 = 'removed' THEN NULL ELSE bytes END,
           transcript_enc = $5
         WHERE device_id=$1 AND media_id=$2`,
        [item.device_id, item.media_id, verdict.remove ? 'removed' : 'clean', verdict.note.slice(0, 500),
         !verdict.remove && verdict.transcript ? seal(verdict.transcript) : null]
      );
    }
  } finally {
    filtering = false;
  }
}

// ── Routes ─────────────────────────────────────────────────────────────────

export function registerJaxMediaRoutes(app, express, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax]', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  // POST /api/jax/samples — { samples: [{ id, kind, at, data }] }
  app.post('/api/jax/samples', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const list = Array.isArray(req.body?.samples) ? req.body.samples.slice(0, 1000) : [];
    const ok = list.filter(s => typeof s?.id === 'string' && s.id.length <= 200 && SAMPLE_KINDS.has(s.kind) && Number.isFinite(s.at) && s.data && typeof s.data === 'object');
    if (ok.length) {
      await d.pool.query(
        `INSERT INTO jax_samples (device_id, sample_id, kind, sampled_at, data_enc)
         SELECT $1, u.id, u.kind, to_timestamp(u.at / 1000.0), u.enc
         FROM unnest($2::text[], $3::text[], $4::float8[], $5::bytea[]) AS u(id, kind, at, enc)
         ON CONFLICT (device_id, sample_id) DO NOTHING`,
        [d.id, ok.map(s => s.id), ok.map(s => s.kind), ok.map(s => s.at), ok.map(s => seal(s.data))]
      );
      const health = ok.filter(s => isHealthSample(s.kind)).length;
      if (health) await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'wearable', deviceId: d.id, records: health });
    }
    res.json({ ok: true, received: list.length, accepted: ok.length });
  }));

  // POST /api/jax/media — raw file body. Headers: X-Jax-Media-Kind, X-Jax-Media-Id, X-Jax-Recorded-At.
  app.post('/api/jax/media', express.raw({ type: () => true, limit: MAX_MEDIA_BYTES }), wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const kind = req.get('x-jax-media-kind');
    const id = req.get('x-jax-media-id') || '';
    const mime = (req.get('content-type') || '').split(';')[0].trim();
    const at = Number(req.get('x-jax-recorded-at'));
    if (!MEDIA_KINDS.has(kind) || !/^[\w.-]{1,120}$/.test(id) || !MEDIA_MIME.test(mime) || !Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ error: 'Bad media upload' });
    }
    await d.pool.query(
      `INSERT INTO jax_media (device_id, media_id, kind, mime, size_bytes, bytes, recorded_at, encrypted)
       VALUES ($1,$2,$3,$4,$5,$6, to_timestamp($7 / 1000.0), TRUE)
       ON CONFLICT (device_id, media_id) DO NOTHING`,
      [d.id, id, kind, mime, req.body.length, sealBytes(req.body), Number.isFinite(at) ? at : Date.now()]
    );
    if (isHealthMedia(kind)) await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: kind, deviceId: d.id, detail: id });
    res.json({ ok: true });
    filterPending(getPool()).catch(e => console.error('[jax] filter', e.message));
  }));

  // GET /api/jax/media — this device's uploads and their filter status (no file contents).
  app.get('/api/jax/media', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const { rows } = await d.pool.query(
      `SELECT media_id, kind, size_bytes, status, filter_note, recorded_at, filtered_at FROM jax_media
       WHERE device_id=$1 ORDER BY received_at DESC LIMIT 100`,
      [d.id]
    );
    res.json({ media: rows });
  }));

  // Keep working through anything still waiting (e.g. after keys are added).
  setInterval(() => filterPending(getPool()).catch(e => console.error('[jax] filter', e.message)), 2 * 60 * 1000).unref();
}
