// Jax "lights": eight changed copies of a photo or video that bring out what the eye
// misses, and what the AI finds in each, saved in jax_light_views.
//
// These are software views of ordinary recorded light. They are not ultraviolet,
// infrared or X-ray, and they cannot show anything the camera did not record.
//
// Only items that passed the filter, from devices whose consent still stands.
// Any item with a child in it is skipped. Runs by itself on every photo and video (the owner asked for that);
// JAX_LIGHTS_AUTO=off stops it. It pauses when a whole batch fails (usually the API budget is spent).

import { execFile } from 'child_process';
import { promisify } from 'util';
import { mkdtemp, writeFile, readFile, readdir, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { claude } from './jaxMedia.js';
import { open, openBytes, seal } from './jaxSecure.js';
import { consentedDevices } from './jaxProof.js';

const run = promisify(execFile);
const MODEL = () => process.env.JAX_LIGHTS_MODEL || 'claude-haiku-5-5';

export const VIEWS = [
  { id: 'dark', name: 'Dark view', what: 'shadows brightened', filter: 'eq=gamma=2.4' },
  { id: 'color', name: 'Color view', what: 'colors made much stronger', filter: 'eq=saturation=3' },
  { id: 'motion', name: 'Motion view', what: 'only what changed between one instant and the next; still things are black', filter: 'tblend=all_mode=difference,eq=contrast=4:brightness=0.1', videoOnly: true },
  { id: 'red', name: 'Red view', what: 'only the red part of the picture, shown as gray', filter: 'format=gbrp,extractplanes=r' },
  { id: 'uv', name: 'UV-style view', what: 'only the blue part of the picture, contrast raised (ordinary light, not real ultraviolet)', filter: 'format=gbrp,extractplanes=b,eq=contrast=1.8' },
  { id: 'fluorescent', name: 'Fluorescent-style view', what: 'strong colors made to glow (ordinary light, not real fluorescence)', filter: 'eq=saturation=3:contrast=1.3,format=gbrp,split[a][b];[b]gblur=sigma=8[c];[a][c]blend=all_mode=screen' },
  { id: 'green', name: 'Green view', what: 'only the green part of the picture, shown as gray', filter: 'format=gbrp,extractplanes=g,eq=contrast=1.6' },
  { id: 'edge', name: 'Edge view', what: 'outlines and fine detail only', filter: 'edgedetect=low=0.08:high=0.2' },
];

// Still pictures from one item with a filter applied. every / max match the other Jax agents.
export async function viewFrames(bytes, { isVideo, filter = '', every = 5, max = 6 }) {
  const dir = await mkdtemp(join(tmpdir(), 'jaxl-'));
  try {
    const src = join(dir, isVideo ? 'in.mp4' : 'in.img');
    await writeFile(src, bytes);
    // Motion has to compare neighbouring frames, so its filter runs before frames are thinned out.
    const pick = isVideo ? `fps=1/${every}` : '';
    const chain = (filter.startsWith('tblend') ? [filter, pick, 'scale=768:-2'] : [pick, 'scale=768:-2', filter]).filter(Boolean).join(',');
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', chain, '-frames:v', String(isVideo ? max : 1), join(dir, 'f%02d.jpg')]);
    const out = [];
    for (const f of (await readdir(dir)).filter(n => n.endsWith('.jpg')).sort()) out.push(await readFile(join(dir, f)));
    return out;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

const SYSTEM =
  'You look at material from a consented research program. Describe only what you can see. Never name or identify anyone; ' +
  'never guess race, religion, sexuality or immigration status; never diagnose or name an illness.';
const images = frames => frames.map(f => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.toString('base64') } }));
const object = properties => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });

async function ask(client, content, schema) {
  const r = await client.messages.create({
    model: MODEL(), max_tokens: 8000, system: SYSTEM,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
    messages: [{ role: 'user', content }],
  });
  if (r.stop_reason !== 'end_turn') throw new Error('no answer: ' + r.stop_reason);
  return JSON.parse(r.content.find(b => b.type === 'text')?.text ?? '');
}

export async function ensureJaxLightTable(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS jax_light_views (
    device_id TEXT NOT NULL, media_id TEXT NOT NULL, view TEXT NOT NULL, findings_enc BYTEA,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (device_id, media_id, view))`);
}

let busy = false;
const tries = new Map();   // media_id -> failures, so one bad file is not retried for ever
export async function lightsBatch(pool, limit = 5, { client: given, frames = viewFrames } = {}) {
  if (!pool) return { skipped: 'no db' };
  if (busy) return { skipped: 'already running' };
  const client = given || (await claude());
  if (!client) return { skipped: 'no ANTHROPIC_API_KEY' };
  busy = true;
  const tally = { done: 0, childSkipped: 0, failed: 0 };
  try {
    await ensureJaxLightTable(pool);
    const yes = [...(await consentedDevices(pool)).keys()];
    if (!yes.length) return { ...tally, skipped: 'no device has a standing yes' };
    const n = Math.max(1, Math.min(Number(limit) || 5, 20));
    const { rows } = await pool.query(
      `SELECT device_id, media_id, kind, mime, bytes, encrypted FROM jax_media m
       WHERE status='clean' AND bytes IS NOT NULL AND device_id = ANY($1)
         AND (kind='video' OR mime LIKE 'image/%' OR kind LIKE '%photo%')
         AND NOT EXISTS (SELECT 1 FROM jax_light_views v WHERE v.device_id=m.device_id AND v.media_id=m.media_id AND v.view IN ('green','skipped-child','failed'))
       ORDER BY received_at DESC LIMIT $2`, [yes, n]);
    const save = (m, view, value) => pool.query(
      `INSERT INTO jax_light_views (device_id, media_id, view, findings_enc) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [m.device_id, m.media_id, view, value ? seal(value) : null]);
    for (const m of rows) {
      try {
        const bytes = m.encrypted ? openBytes(m.bytes) : m.bytes;
        const isVideo = m.kind === 'video' || String(m.mime || '').startsWith('video/');
        const plain = await frames(bytes, { isVideo });
        if (!plain.length) throw new Error('no frames');
        // Children first, on the plain pictures. If there is one, nothing else is looked at.
        const kid = await ask(client, [...images(plain), { type: 'text', text: 'Is anyone under 18, or anyone who might be, visible in any of these pictures?' }], object({ childVisible: { type: 'boolean' } }));
        if (kid.childVisible !== false) { await save(m, 'skipped-child', null); tally.childSkipped++; continue; }
        const views = VIEWS.filter(v => isVideo || !v.videoOnly);
        const content = [{ type: 'text', text: 'First the plain pictures.' }, ...images(plain)];
        for (const v of views) content.push({ type: 'text', text: `${v.name} (${v.id}): the same moments with ${v.what}.` }, ...images(await frames(bytes, { isVideo, filter: v.filter })));
        content.push({ type: 'text', text: 'For each view, list what it lets you see that the plain pictures do not. Say only what is really there. Use an empty list if the view adds nothing.' });
        const list = { type: 'array', items: { type: 'string' } };
        const found = await ask(client, content, object(Object.fromEntries(views.map(v => [v.id, list]))));
        for (const v of views) await save(m, v.id, { found: found[v.id] });
        tally.done++;
      } catch (e) {
        tally.failed++;
        console.warn('[jax] lights', m.media_id, e.message);
        tries.set(m.media_id, (tries.get(m.media_id) || 0) + 1);
        // Only give up on a file when other files are getting through; otherwise the trouble is not the file.
        if (tries.get(m.media_id) >= 3 && tally.done) await save(m, 'failed', null);
      }
    }
    return tally;
  } finally {
    busy = false;
  }
}

let paused = false;
export async function lightsTick(pool, opts) {
  if (paused) return { skipped: 'paused' };
  const res = await lightsBatch(pool, 10, opts);
  if (res.failed && !res.done && !res.childSkipped) { paused = true; console.warn('[jax] lights paused: a whole batch failed (API budget spent?)'); }
  return res;
}
export function startJaxLights(getPool) {
  if (process.env.JAX_LIGHTS_AUTO === 'off') return;
  const tick = () => lightsTick(getPool()).catch(e => console.error('[jax] lights', e.message));
  setTimeout(() => { tick(); setInterval(tick, 5 * 60 * 1000).unref(); }, 3 * 60 * 1000).unref();
}

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brantvale Jax lights</title>
<style>body{font-family:system-ui,sans-serif;background:#FAF6EE;color:#22302E;margin:0;padding:16px;max-width:640px}
input,button{font:inherit;padding:11px;border-radius:10px;border:1px solid #E4DDCE;width:100%;box-sizing:border-box;margin-top:8px}
button{background:#103D3A;color:#fff;font-weight:700}.item{background:#fff;border:1px solid #E4DDCE;border-radius:14px;padding:14px;margin-top:12px}</style></head><body>
<h1>Jax lights</h1>
<p>Eight views that bring out what the eye misses. They run by themselves on every photo and video. The button runs 5 right now.</p>
<input id="code" type="password" placeholder="your code" autocomplete="off">
<button id="run">Look at 5 now</button><button id="load">Show latest</button>
<p id="msg"></p><div id="out"></div>
<script>
var $=function(i){return document.getElementById(i)},names=${JSON.stringify(Object.fromEntries(VIEWS.map(v => [v.id, v.name])))};
function call(url,opts){opts=opts||{};opts.headers={'Content-Type':'application/json','X-Jax-Admin':$('code').value.trim()};return fetch(url,opts).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j})})}
$('run').onclick=function(){$('msg').textContent='Looking. This takes a moment.';call('/api/jax/admin/lights-now',{method:'POST',body:'{"limit":5}'}).then(function(j){$('msg').textContent=(j.done||0)+' done, '+(j.childSkipped||0)+' skipped for a child, '+(j.failed||0)+' failed. '+(j.skipped||'')}).catch(function(e){$('msg').textContent=e.message})};
$('load').onclick=function(){call('/api/jax/admin/lights').then(function(j){$('out').textContent='';$('msg').textContent=j.items.length+' shown';j.items.forEach(function(it){var d=document.createElement('div');d.className='item';var h=document.createElement('b');h.textContent=new Date(it.at).toLocaleString();d.appendChild(h);Object.keys(it.views).forEach(function(k){var p=document.createElement('p');p.textContent=(names[k]||k)+': '+(it.views[k].join('; ')||'nothing new');d.appendChild(p)});$('out').appendChild(d)})}).catch(function(e){$('msg').textContent=e.message})};
</script></body></html>`;

// `owner` is the admin-code check the other Jax owner pages use.
export function registerJaxLightRoutes(app, { getPool, owner }) {
  startJaxLights(getPool);
  const wrap = fn => async (req, res) => {
    try { if (owner(req, res)) await fn(req, res); } catch (e) { console.error('[jax] lights', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  app.post('/api/jax/admin/lights-now', wrap(async (req, res) => { paused = false; res.json(await lightsBatch(getPool(), (req.body || {}).limit)); }));
  app.get('/api/jax/admin/lights', wrap(async (_req, res) => {
    await ensureJaxLightTable(getPool());
    const { rows } = await getPool().query(`SELECT media_id, view, findings_enc, created_at FROM jax_light_views WHERE findings_enc IS NOT NULL ORDER BY created_at DESC LIMIT 100`);
    const items = new Map();
    for (const r of rows) {
      if (!items.has(r.media_id)) items.set(r.media_id, { mediaId: r.media_id, at: r.created_at, views: {} });
      items.get(r.media_id).views[r.view] = open(r.findings_enc).found || [];
    }
    res.json({ items: [...items.values()] });
  }));
  app.get('/jax/lights', (_req, res) => res.set('Cache-Control', 'no-store').type('html').send(PAGE));
}
