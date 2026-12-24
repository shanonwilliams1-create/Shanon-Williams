// Brantvale Jax observer agents (first version — expect many rewrites).
//
// For each KEPT video clip from a family computer (jaxFamily.js):
//   1. Scene agent: answers the scene questions and works out which visible
//      person is which family member, using only the plain description the
//      owner wrote for each member ("older woman, short gray hair"). No face
//      matching or face data: it compares people to words, not to faces.
//   2. One person agent per family member it found: answers the 100 person
//      questions about that one person, compares with that person's last
//      observation, and for each answer says "same", "changed" (and why it
//      thinks it changed) or "?" (and why it couldn't tell).
//   3. Question agent: turns that person's changes and "?"s into at most a few
//      questions for them ("why"), multiple choice or yes/no with a write-in
//      box, or write-in only. Questions go to that person's own Jax phone if
//      they linked one, otherwise to the family computer, addressed to them.
//
// Runs on Claude's small model (Haiku). Cost guard: at most
// JAX_OBS_CLIPS_PER_DAY clips per computer per day (default 8). Off unless ANTHROPIC_API_KEY is set. Never names or identifies
// anyone, never diagnoses. Everything stored is encrypted.

import { getQuestionSettings } from './jaxSettings.js';
import { randomUUID } from 'crypto';
import { claude, splitVideo } from './jaxMedia.js';
import { familyRoster } from './jaxFamily.js';
import { isForbiddenQuestion } from './jaxStudy.js';
import { open, openBytes, seal } from './jaxSecure.js';
import { PERSON_QUESTIONS, SCENE_QUESTIONS } from './jaxQuestionBank.js';
import { registerJaxLightRoutes } from './jaxLights.js';

// Claude's small model: about 1/40th the price of the top model, good enough for
// describing what is visible. (The child/stranger safety filter in jaxMedia.js
// stays on the top model.) JAX_OBS_MODEL overrides it.
const OBSERVER_MODEL = () => process.env.JAX_OBS_MODEL || 'claude-haiku-5-5';
const CLIPS_PER_DAY = () => Number(process.env.JAX_OBS_CLIPS_PER_DAY) || 8;
const FRAMES = { everySec: 5, max: 12 }; // a 1-minute clip -> 12 pictures

export async function ensureJaxObserverTables(pool) {
  if (!pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS jax_observations (
        id            BIGSERIAL PRIMARY KEY,
        device_id     TEXT NOT NULL,
        media_id      TEXT NOT NULL,
        subject       TEXT NOT NULL,          -- 'scene' or a family member id
        subject_name  TEXT,
        recorded_at   TIMESTAMPTZ NOT NULL,
        answers_enc   BYTEA NOT NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (device_id, media_id, subject)
      );
      CREATE INDEX IF NOT EXISTS idx_jax_obs_subject ON jax_observations(device_id, subject, recorded_at);
      CREATE TABLE IF NOT EXISTS jax_observed_media (
        device_id     TEXT NOT NULL,
        media_id      TEXT NOT NULL,
        status        TEXT NOT NULL,          -- done | failed | skipped
        note          TEXT,
        observed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        recorded_at   TIMESTAMPTZ,
        PRIMARY KEY (device_id, media_id)
      );
      CREATE TABLE IF NOT EXISTS jax_ai_questions (
        question_id    TEXT PRIMARY KEY,      -- 'ai-<uuid>'
        target_device  TEXT NOT NULL,         -- who answers it
        source_device  TEXT NOT NULL,         -- the family computer whose clip raised it
        member_id      TEXT,
        for_name       TEXT,                  -- shown when a shared computer asks for a person
        kind           TEXT NOT NULL,         -- true_false | multiple_choice | text
        prompt         TEXT NOT NULL,
        choices        JSONB,
        about          TEXT,                  -- what Jax noticed that made it ask
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at     TIMESTAMPTZ NOT NULL,
        answered_at    TIMESTAMPTZ,
        skipped        BOOLEAN NOT NULL DEFAULT FALSE
      );
      CREATE INDEX IF NOT EXISTS idx_jax_aiq_target ON jax_ai_questions(target_device, answered_at, expires_at);
    `);
  } catch (e) {
    console.error('[jax] observer table setup failed:', e.message);
  }
}

// ── Claude calls ────────────────────────────────────────────────────────────

const ANSWER_ITEM = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'answer', 'sure', 'change', 'why'],
  properties: {
    id: { type: 'string' },
    answer: { type: 'string', description: 'The answer, or "?" if it cannot be told from the clip.' },
    sure: { type: 'number', description: '0 to 1: how sure.' },
    change: { type: 'string', enum: ['same', 'changed', '?', 'first'], description: 'Compared with the last observation. "first" if there is none.' },
    why: { type: 'string', description: 'If changed: why you think it changed. If "?": why you could not tell. Otherwise a few words of reasoning.' },
  },
};

const SCENE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['answers', 'people'],
  properties: {
    answers: { type: 'array', items: ANSWER_ITEM },
    people: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['member', 'where', 'sure', 'why'],
        properties: {
          member: { type: 'string', description: 'The family member key (m1, m2...) this person matches, or "unknown".' },
          where: { type: 'string', description: 'Where this person is in the picture and what they wear, so another agent can find them.' },
          sure: { type: 'number' },
          why: { type: 'string', description: 'Why you matched them to that description, or why not.' },
        },
      },
    },
  },
};

const PERSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['visible', 'answers'],
  properties: {
    visible: { type: 'boolean', description: 'False if this person cannot actually be found in the pictures.' },
    answers: { type: 'array', items: ANSWER_ITEM },
  },
};

const ASK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['questions'],
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'prompt', 'choices', 'about'],
        properties: {
          kind: { type: 'string', enum: ['true_false', 'multiple_choice', 'text'] },
          prompt: { type: 'string' },
          choices: { type: 'array', items: { type: 'string' }, description: 'For multiple_choice: 3 to 6 short choices, the last one "Something else". Otherwise empty.' },
          about: { type: 'string', description: 'One short sentence: what Jax noticed that made it ask. Shown to the person.' },
        },
      },
    },
  },
};

const RULES =
  'You observe a consented family in their own home for a paid research program. Every adult agreed for themselves; every child listed had their parent agree. ' +
  'Describe only what you can see or hear. Never name or identify anyone beyond the family member keys and descriptions given; ' +
  'never guess race, religion, sexuality or immigration status; never diagnose or name an illness: describe what is visible instead. ' +
  'If something cannot be told from the clip, answer "?" and say why. Be specific and concrete: counts, colors, durations.';

async function ask(client, { system, content, schema }) {
  // Claude Haiku 5.5 has no server-side refusal fallback; a refusal just
  // skips that clip (it is marked failed and not retried).
  const response = await client.messages.create({
    model: OBSERVER_MODEL(),
    max_tokens: 16000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
    system,
    messages: [{ role: 'user', content }],
  });
  if (response.stop_reason === 'refusal') throw new Error('model declined');
  const text = response.content.find(b => b.type === 'text')?.text ?? '';
  return JSON.parse(text);
}

const frameBlocks = frames => frames.map(f => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.toString('base64') } }));
const qList = qs => qs.map(x => `${x.id}: ${x.q}`).join('\n');

async function lastObservation(pool, deviceId, subject, before) {
  const { rows } = await pool.query(
    `SELECT recorded_at, answers_enc FROM jax_observations WHERE device_id=$1 AND subject=$2 AND recorded_at < $3 ORDER BY recorded_at DESC LIMIT 1`,
    [deviceId, subject, before]
  );
  if (!rows.length) return null;
  const a = open(rows[0].answers_enc);
  return { at: rows[0].recorded_at, answers: Object.fromEntries((a.answers || []).map(x => [x.id, x.answer])) };
}

const previousText = prev => (prev
  ? `Last observation (${new Date(prev.at).toISOString()}):\n${Object.entries(prev.answers).map(([k, v]) => `${k}: ${v}`).join('\n')}`
  : 'There is no earlier observation. Use change "first" for every answer.');

// ── One clip ────────────────────────────────────────────────────────────────

async function observeClip(pool, client, clip, roster) {
  const bytes = clip.encrypted ? openBytes(clip.bytes) : clip.bytes;
  const { frames } = await splitVideo(bytes, FRAMES);
  if (!frames.length) throw new Error('no frames');
  const at = clip.recorded_at;
  const keys = roster.map((m, i) => ({ ...m, key: `m${i + 1}` }));
  const rosterText = keys.map(m => `${m.key}: ${m.look || '(no description given)'}${m.isChild ? ` (a child, about ${m.age}; their parent agreed)` : ''}`).join('\n');

  // 1. Scene + who is who
  const prevScene = await lastObservation(pool, clip.device_id, 'scene', at);
  const scene = await ask(client, {
    system: RULES,
    content: [
      ...frameBlocks(frames),
      { type: 'text', text:
        `These are ${frames.length} pictures from a ${FRAMES.everySec * frames.length}-second home video, in order, ${FRAMES.everySec} seconds apart.\n\n` +
        `Family members who agreed to be recorded, described by the family:\n${rosterText}\n\n` +
        `Match each visible person to one key only if they clearly fit its description; otherwise "unknown".\n\n` +
        `${previousText(prevScene)}\n\nAnswer every one of these questions about the scene:\n${qList(SCENE_QUESTIONS)}` },
    ],
    schema: SCENE_SCHEMA,
  });
  await saveObservation(pool, clip, 'scene', 'scene', { answers: scene.answers, people: scene.people });

  // 2. One person agent per family member found (best match per member)
  const found = new Map();
  for (const p of scene.people || []) {
    const m = keys.find(k => k.key === p.member);
    if (m && (!found.has(m.id) || p.sure > found.get(m.id).p.sure)) found.set(m.id, { m, p });
  }
  for (const { m, p } of found.values()) {
    const prev = await lastObservation(pool, clip.device_id, m.id, at);
    const person = await ask(client, {
      system: RULES,
      content: [
        ...frameBlocks(frames),
        { type: 'text', text:
          `These are ${frames.length} pictures from a home video, ${FRAMES.everySec} seconds apart.\n\n` +
          `Focus ONLY on this one person: ${m.look || 'the person described here'}. In this clip they are: ${p.where}.\n` +
          `Ignore everyone else except where a question asks about them.\n\n${previousText(prev)}\n\n` +
          `Answer every one of these questions about this person:\n${qList(PERSON_QUESTIONS)}` },
      ],
      schema: PERSON_SCHEMA,
    });
    if (!person.visible) continue;
    await saveObservation(pool, clip, m.id, m.name, { answers: person.answers, where: p.where, matchWhy: p.why, matchSure: p.sure });
    await makeQuestions(pool, client, clip, m, person.answers, roster).catch(e => console.warn('[jax] observer questions', e.message));
  }
  return { people: found.size, frames: frames.length };
}

async function saveObservation(pool, clip, subject, name, value) {
  await pool.query(
    `INSERT INTO jax_observations (device_id, media_id, subject, subject_name, recorded_at, answers_enc) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (device_id, media_id, subject) DO UPDATE SET answers_enc=EXCLUDED.answers_enc, subject_name=EXCLUDED.subject_name`,
    [clip.device_id, clip.media_id, subject, name, clip.recorded_at, seal(value)]
  );
}

// ── Questions back to the person ────────────────────────────────────────────

async function makeQuestions(pool, client, clip, member, answers, roster) {
  const notable = (answers || []).filter(a => a.change === 'changed' || a.change === '?' || a.answer === '?');
  if (!notable.length) return;
  // Guests (visitors who joined through the invite link) are only asked on their own Jax phone.
  if (member.role === 'guest' && !member.phoneDeviceId) return;
  if (member.isChild) return; // kids: none under 8; age-8+ questions with a parent's yes are not built yet
  const target = member.phoneDeviceId || clip.device_id;
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS n FROM jax_ai_questions WHERE member_id=$1 AND created_at > NOW() - INTERVAL '1 day'`,
    [member.id]
  );
  const room = (await getQuestionSettings(pool)).aiPerDay - rows[0].n;
  if (room <= 0) return;
  const out = await ask(client, {
    system: RULES +
      ' You now write short, friendly questions for this family member, to learn WHY something changed or what you could not tell. ' +
      'Ask what the answer would add most to understanding their everyday life. Plain, simple words (some readers have reading difficulties). ' +
      'Prefer multiple choice (last choice "Something else") or yes/no; the person can always add their own words below. ' +
      'Never ask about children, immigration, crime, religion, sexuality or politics. Never suggest they are ill. ' +
      `Write at most ${Math.min(3, room)} questions, or none if nothing is worth asking.`,
    content: [{ type: 'text', text:
      `What the AI noticed about this person in a clip at ${new Date(clip.recorded_at).toLocaleString('en-US')}:\n` +
      notable.slice(0, 40).map(a => `- ${a.id}: ${a.answer} (${a.change}; ${a.why})`).join('\n') }],
    schema: ASK_SCHEMA,
  });
  const forName = target === clip.device_id && member.role !== 'owner' ? member.name : null;
  for (const q of (out.questions || []).slice(0, Math.min(3, room))) {
    const choices = q.kind === 'multiple_choice' ? (q.choices || []).map(c => String(c).slice(0, 80)).slice(0, 6) : null;
    const item = { prompt: String(q.prompt).slice(0, 300), choices };
    if (!item.prompt || isForbiddenQuestion(item) || (q.kind === 'multiple_choice' && (!choices || choices.length < 2))) continue;
    await pool.query(
      `INSERT INTO jax_ai_questions (question_id, target_device, source_device, member_id, for_name, kind, prompt, choices, about, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9, NOW() + INTERVAL '3 days')`,
      [`ai-${randomUUID()}`, target, clip.device_id, member.id, forName, q.kind, item.prompt, choices ? JSON.stringify(choices) : null, String(q.about || '').slice(0, 200) || null]
    );
  }
}

// AI questions waiting for this device (newest first), shaped like pop-up questions.
export async function aiQuestionsFor(pool, deviceId, limit = 3) {
  const { rows } = await pool.query(
    `SELECT question_id, kind, prompt, choices, about, for_name FROM jax_ai_questions
     WHERE target_device=$1 AND answered_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC LIMIT $2`,
    [deviceId, limit]
  );
  return rows.map(r => ({ id: r.question_id, topic: null, kind: r.kind, prompt: r.prompt, choices: r.choices, category: 'ai', about: r.about, forName: r.for_name }));
}

export async function getAiQuestion(pool, questionId, deviceId) {
  const { rows } = await pool.query(
    `SELECT * FROM jax_ai_questions WHERE question_id=$1 AND target_device=$2 AND answered_at IS NULL`,
    [questionId, deviceId]
  );
  return rows[0] || null;
}

export async function markAiQuestion(pool, questionId, skipped) {
  await pool.query(`UPDATE jax_ai_questions SET answered_at=NOW(), skipped=$2 WHERE question_id=$1`, [questionId, !!skipped]);
}

// ── Loop ────────────────────────────────────────────────────────────────────

let running = false;
let clientOverride = null;
export const setObserverClient = c => { clientOverride = c; }; // tests
export async function observePending(pool) {
  if (running || !pool) return { skipped: 'busy' };
  const client = clientOverride || (await claude());
  if (!client) return { skipped: 'no ANTHROPIC_API_KEY' };
  running = true;
  const tally = { clips: 0, people: 0, failed: 0 };
  try {
    const { rows: clips } = await pool.query(
      `SELECT m.device_id, m.media_id, m.recorded_at, m.bytes, m.encrypted FROM jax_media m
       JOIN jax_households h ON h.owner_device = m.device_id AND h.ended_at IS NULL
       WHERE m.status='clean' AND m.kind='video' AND m.bytes IS NOT NULL
         AND m.recorded_at > NOW() - INTERVAL '2 days'
         AND NOT EXISTS (SELECT 1 FROM jax_observed_media o WHERE o.device_id=m.device_id AND o.media_id=m.media_id)
       ORDER BY m.recorded_at LIMIT 3`
    );
    for (const clip of clips) {
      const { rows: today } = await pool.query(
        `SELECT COUNT(*)::int AS n FROM jax_observed_media WHERE device_id=$1 AND status='done' AND recorded_at::date = $2::timestamptz::date`,
        [clip.device_id, clip.recorded_at]
      );
      const mark = (status, note) => pool.query(
        `INSERT INTO jax_observed_media (device_id, media_id, status, note, recorded_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
        [clip.device_id, clip.media_id, status, note, clip.recorded_at]
      );
      if (today[0].n >= CLIPS_PER_DAY()) { await mark('skipped', 'daily limit'); continue; }
      const roster = await familyRoster(pool, clip.device_id);
      if (!roster.length) { await mark('skipped', 'no family'); continue; }
      try {
        const r = await observeClip(pool, client, clip, roster);
        await mark('done', `${r.people} people, ${r.frames} frames`);
        tally.clips++; tally.people += r.people;
      } catch (e) {
        console.warn('[jax] observer', clip.media_id, e.message);
        await mark('failed', String(e.message).slice(0, 300));
        tally.failed++;
      }
    }
  } finally {
    running = false;
  }
  return tally;
}

export function startJaxObserver(getPool) {
  setTimeout(() => {
    const tick = () => observePending(getPool()).catch(e => console.error('[jax] observer', e.message));
    tick();
    setInterval(tick, 10 * 60 * 1000).unref();
  }, 3 * 60 * 1000).unref();
}

// ── Markup engine: the AI marks up each kept item as it comes in ────────────
// Owner-triggered, so it never runs up a bill on its own. For each clean item
// without a markup: one cheap Claude pass that ALWAYS guesses (with a
// confidence), notes what is MISSING, gives its reasoning, and rates the value
// (rare/odd = high). Then a REAL source lookup (live Wikipedia) attaches actual
// references — never invented. Stored sealed in jax_markup, and the item's
// value_tier is set so the "Your data" estimate reflects it.
const MARKUP_SYSTEM =
  'You mark up items for a consented research dataset. Describe exactly what you can see, concrete and specific (counts, colors, objects, any text, the setting). ' +
  'ALWAYS give your single best guess for each question, even when unsure, with a confidence from 0 to 1. ' +
  'Note what is MISSING: things shown but unexplained, or that cannot be told from the item. Give brief reasoning for your read. ' +
  'Rate the value: "high" for rare, odd, unusual or surprising content (the valuable stuff), "low" for common or mundane, "normal" otherwise, with a one-line reason. ' +
  'Never name or identify a real person; never guess race, religion, sexuality or immigration; never diagnose an illness.';

const MARKUP_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    topic: { type: 'string' },
    summary: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    observations: { type: 'array', items: { type: 'string' } },
    guesses: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { question: { type: 'string' }, answer: { type: 'string' }, confidence: { type: 'number' } }, required: ['question', 'answer', 'confidence'] } },
    missing: { type: 'array', items: { type: 'string' } },
    reasoning: { type: 'string' },
    valueTier: { type: 'string', enum: ['high', 'normal', 'low'] },
    valueReason: { type: 'string' },
  },
  required: ['topic', 'summary', 'tags', 'guesses', 'missing', 'reasoning', 'valueTier', 'valueReason'],
};

const markupPrompt = (isVideo, n) => isVideo
  ? `These are ${n} pictures from a short home video, in order. Mark up the whole clip per the schema.`
  : 'This is one photo from the dataset. Mark it up per the schema.';

// Real references only — a live Wikipedia search on the subject, never invented.
async function lookupSources(topic) {
  const q = String(topic || '').trim().slice(0, 100);
  if (!q) return [];
  try {
    const r = await fetch(`https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(q)}&limit=3`, { headers: { 'User-Agent': 'BrantvaleJax/1.0 (dataset markup)' } });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.pages || []).slice(0, 3).map(p => ({ title: p.title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.key)}`, note: p.description || '' }));
  } catch { return []; }
}

const MARKUP_PAGE_HTML = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Brantvale Jax — Markup</title>
<style>
 body{font-family:-apple-system,system-ui,'Segoe UI',sans-serif;margin:0;background:#FAF6EE;color:#22302E;padding:max(16px,env(safe-area-inset-left)) 16px 60px}
 .wrap{max-width:640px;margin:0 auto}
 h1{font-size:1.4rem;color:#103D3A;margin:18px 0 4px}
 input{width:100%;box-sizing:border-box;font-size:16px;padding:11px;border:1px solid #E4DDCE;border-radius:10px;margin-top:8px}
 .row{display:flex;gap:10px;margin:12px 0}
 button{flex:1;background:#103D3A;color:#fff;font-size:16px;font-weight:700;border:none;border-radius:10px;padding:13px;cursor:pointer}
 button.alt{background:#C98A1E}
 .item{background:#fff;border:1px solid #E4DDCE;border-radius:14px;padding:16px;margin:12px 0}
 .tier{display:inline-block;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:2px 8px;border-radius:99px;color:#fff}
 .high{background:#C98A1E}.normal{background:#3E8E82}.low{background:#8a8a8a}
 .k{font-weight:700;color:#103D3A;margin-top:10px}
 .muted{color:#566562;font-size:.92rem}
 a{color:#2563eb}
 #msg{margin:8px 0;font-weight:700}
</style></head><body><div class="wrap">
<h1>Jax markup</h1>
<p class="muted">The AI's markup of your items — best guesses, what's missing, its reasoning, real sources, and a value rating. Each run calls the AI, so you pick the count.</p>
<input id="code" type="password" placeholder="your code" autocomplete="off">
<div class="row"><button id="run">Mark up 5 more</button><button id="load" class="alt">Load latest</button></div>
<div id="msg"></div><div id="out"></div>
<script>
var out=document.getElementById('out'),msg=document.getElementById('msg');
function code(){return document.getElementById('code').value.trim();}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
document.getElementById('run').onclick=async function(){
 if(!code()){msg.textContent='Enter your code.';return;}
 msg.textContent='Marking up 5… (this calls the AI, give it a moment)';
 try{var r=await fetch('/api/jax/admin/markup-now',{method:'POST',headers:{'Content-Type':'application/json','X-Jax-Admin':code()},body:JSON.stringify({limit:5})});
 var j=await r.json();
 if(!r.ok){msg.textContent=j.error||('Error '+r.status);return;}
 msg.textContent='Done: '+(j.done||0)+' marked up'+(j.failed?(', '+j.failed+' failed'):'')+(j.skipped?(' ('+j.skipped+')'):'')+'. Tap Load latest.';
 }catch(e){msg.textContent=String(e);}
};
document.getElementById('load').onclick=async function(){
 if(!code()){msg.textContent='Enter your code.';return;}
 msg.textContent='Loading…';
 try{var r=await fetch('/api/jax/admin/markup',{headers:{'X-Jax-Admin':code()}});
 var j=await r.json();
 if(!r.ok){msg.textContent=j.error||('Error '+r.status);return;}
 msg.textContent=(j.markups||[]).length+' shown';out.innerHTML='';
 (j.markups||[]).forEach(function(it){
  var m=it.markup||{},d=document.createElement('div');d.className='item';
  var h='<span class="tier '+(it.valueTier||'normal')+'">'+(it.valueTier||'normal')+' value</span>';
  h+='<div class="k">'+esc(m.topic||'')+'</div><div class="muted">'+esc(m.summary||'')+'</div>';
  if(m.valueReason)h+='<div class="muted">Why: '+esc(m.valueReason)+'</div>';
  if(m.guesses&&m.guesses.length){h+='<div class="k">Best guesses</div>';m.guesses.forEach(function(g){h+='<div>'+esc(g.question)+' — <b>'+esc(g.answer)+'</b> <span class="muted">('+Math.round((g.confidence||0)*100)+'% sure)</span></div>';});}
  if(m.missing&&m.missing.length){h+='<div class="k">Missing / can&#39;t tell</div>';m.missing.forEach(function(x){h+='<div class="muted">• '+esc(x)+'</div>';});}
  if(m.reasoning)h+='<div class="k">Reasoning</div><div class="muted">'+esc(m.reasoning)+'</div>';
  if(m.sources&&m.sources.length){h+='<div class="k">Real sources</div>';m.sources.forEach(function(s){h+='<div><a href="'+esc(s.url)+'" target="_blank">'+esc(s.title)+'</a> <span class="muted">'+esc(s.note||'')+'</span></div>';});}
  d.innerHTML=h;out.appendChild(d);
 });
 }catch(e){msg.textContent=String(e);}
};
</script></div></body></html>`;

export async function markupBatch(pool, limit = 5) {
  if (!pool) return { skipped: 'no db' };
  const client = clientOverride || (await claude());
  if (!client) return { skipped: 'no ANTHROPIC_API_KEY' };
  await pool.query(`CREATE TABLE IF NOT EXISTS jax_markup (device_id TEXT NOT NULL, media_id TEXT NOT NULL, markup_enc BYTEA NOT NULL, value_tier TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (device_id, media_id))`);
  const n = Math.max(1, Math.min(Number(limit) || 5, 50));
  const { rows } = await pool.query(
    `SELECT device_id, media_id, kind, mime, bytes, encrypted FROM jax_media m
     WHERE status='clean' AND bytes IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM jax_markup k WHERE k.device_id=m.device_id AND k.media_id=m.media_id)
     ORDER BY received_at DESC LIMIT $1`, [n]);
  const tally = { done: 0, failed: 0, items: [] };
  for (const m of rows) {
    try {
      const bytes = m.encrypted ? openBytes(m.bytes) : m.bytes;
      const isImage = String(m.kind).includes('photo') || String(m.mime || '').startsWith('image/');
      let content;
      if (isImage) {
        const media_type = /^image\/(jpeg|png|webp|gif)$/.test(m.mime) ? m.mime : 'image/jpeg';
        content = [{ type: 'image', source: { type: 'base64', media_type, data: bytes.toString('base64') } }, { type: 'text', text: markupPrompt(false) }];
      } else {
        const { frames } = await splitVideo(bytes, FRAMES);
        if (!frames.length) throw new Error('no frames');
        content = [...frameBlocks(frames), { type: 'text', text: markupPrompt(true, frames.length) }];
      }
      const out = await ask(client, { system: MARKUP_SYSTEM, content, schema: MARKUP_SCHEMA });
      out.sources = await lookupSources(out.topic || (out.tags || [])[0]);
      const tier = ['high', 'normal', 'low'].includes(out.valueTier) ? out.valueTier : 'normal';
      await pool.query(
        `INSERT INTO jax_markup (device_id, media_id, markup_enc, value_tier) VALUES ($1,$2,$3,$4)
         ON CONFLICT (device_id, media_id) DO UPDATE SET markup_enc=$3, value_tier=$4, created_at=NOW()`,
        [m.device_id, m.media_id, seal(out), tier]);
      await pool.query(`UPDATE jax_media SET value_tier=$3, value_reason=$4 WHERE device_id=$1 AND media_id=$2`,
        [m.device_id, m.media_id, tier, String(out.valueReason || '').slice(0, 300)]);
      tally.done++; tally.items.push({ media_id: m.media_id, tier, topic: out.topic });
    } catch (e) {
      tally.failed++;
      console.warn('[jax] markup', m.media_id, e.message);
    }
  }
  return tally;
}

// ── Manager agent ────────────────────────────────────────────────────────────
// Oversees the markup workers: on a timer it marks up a batch of clean items,
// and declares a "set" ready each time the marked-up count crosses SET_SIZE.
// Idles when nothing is clean to process; pauses itself when markups start
// failing (usually the API budget is spent) so it doesn't thrash.
const SET_SIZE = Number(process.env.JAX_SET_SIZE || 100);
let managerPaused = false, managerBusy = false, lastManager = null, managerNotify = null;
async function ensureSetsTable(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS jax_sets (set_no INT PRIMARY KEY, item_count INT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
}
async function managerTick(pool) {
  if (!pool || managerBusy || managerPaused) return;
  managerBusy = true;
  try {
    await ensureSetsTable(pool);
    const res = await markupBatch(pool, 10);
    if ((res.done || 0) === 0 && (res.failed || 0) > 0) {
      managerPaused = true;
      console.warn('[jax] manager paused — markups failing (API budget spent?)');
      const { rows: [t] } = await pool.query(`SELECT COUNT(*)::int n FROM jax_markup`);
      const { rows: [s] } = await pool.query(`SELECT COUNT(*)::int n FROM jax_sets`);
      try { managerNotify && managerNotify('Brantvale Jax — processing done', `The markup manager has stopped — the API budget looks spent.\n\nMarked up so far: ${t.n || 0} items\nComplete sets: ${s.n || 0}\n\nLook here: /jax/manager`); } catch {}
    }
    const { rows: [c] } = await pool.query(`SELECT COUNT(*)::int n FROM jax_markup`);
    const marked = c.n || 0, ready = Math.floor(marked / SET_SIZE);
    const { rows: [m] } = await pool.query(`SELECT COALESCE(MAX(set_no),0)::int mx FROM jax_sets`);
    for (let k = (m.mx || 0) + 1; k <= ready; k++) {
      await pool.query(`INSERT INTO jax_sets (set_no, item_count) VALUES ($1,$2) ON CONFLICT (set_no) DO NOTHING`, [k, SET_SIZE]);
      console.log(`[jax] MANAGER: SET ${k} READY — ${SET_SIZE} items marked up`);
      try { managerNotify && managerNotify(`Brantvale Jax — Set ${k} ready`, `Set ${k} is ready: ${SET_SIZE} items marked up.\n\nLook here: /jax/manager`); } catch {}
    }
    lastManager = { at: new Date().toISOString(), marked, setsReady: ready, lastBatch: res, paused: managerPaused };
  } catch (e) {
    console.error('[jax] manager tick', e.message);
  } finally {
    managerBusy = false;
  }
}
export function startJaxManager(getPool, opts = {}) {
  managerNotify = typeof opts.notify === 'function' ? opts.notify : null;
  setInterval(() => managerTick(getPool()).catch(e => console.error('[jax] manager', e.message)), 2 * 60 * 1000).unref();
}
export function resumeManager() { managerPaused = false; }
export async function managerStatus(pool) {
  if (!pool) return { error: 'no db' };
  await ensureSetsTable(pool);
  const one = async sql => { try { return (await pool.query(sql)).rows[0]?.n || 0; } catch { return 0; } };
  const marked = await one(`SELECT COUNT(*)::int n FROM jax_markup`);
  const cleanReady = await one(`SELECT COUNT(*)::int n FROM jax_media WHERE status='clean' AND bytes IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jax_markup k WHERE k.device_id=jax_media.device_id AND k.media_id=jax_media.media_id)`);
  const pendingSafety = await one(`SELECT COUNT(*)::int n FROM jax_media WHERE status='pending'`);
  const high = await one(`SELECT COUNT(*)::int n FROM jax_markup WHERE value_tier='high'`);
  const { rows: sets } = await pool.query(`SELECT set_no, item_count, created_at FROM jax_sets ORDER BY set_no`);
  return { markedUp: marked, highValue: high, cleanWaitingForMarkup: cleanReady, stillInSafetyCheck: pendingSafety, setSize: SET_SIZE, setsReady: sets.length, sets, paused: managerPaused, last: lastManager };
}

const MANAGER_PAGE_HTML = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Brantvale Jax — Manager</title>
<style>
  :root{color-scheme:light}
  body{font-family:-apple-system,system-ui,'Segoe UI',sans-serif;margin:0;background:#FAF6EE;color:#22302E;padding:max(18px,env(safe-area-inset-left)) 18px 60px}
  .card{max-width:600px;margin:24px auto;background:#fff;border:1px solid #E4DDCE;border-radius:16px;padding:22px}
  h1{font-size:1.5rem;margin:0 0 6px;color:#103D3A}
  p{color:#566562;line-height:1.5}
  label{display:block;font-weight:700;margin:16px 0 6px}
  input[type=password]{width:100%;box-sizing:border-box;font-size:16px;padding:12px;border:1px solid #E4DDCE;border-radius:10px;background:#fff}
  button{margin-top:14px;width:100%;background:#103D3A;color:#fff;font-size:17px;font-weight:700;border:none;border-radius:12px;padding:15px;cursor:pointer}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}
  .tile{background:#F4F0E6;border:1px solid #E4DDCE;border-radius:12px;padding:12px}
  .tile .n{font-size:1.5rem;font-weight:800;color:#103D3A}
  .tile .l{font-size:.82rem;color:#566562}
  .sets{margin-top:16px}
  .set{background:#103D3A;color:#fff;border-radius:10px;padding:10px 12px;margin:6px 0;font-weight:700}
  .paused{color:#9a1c1c;font-weight:700;margin-top:12px}
  .err{color:#9a1c1c;font-weight:700;margin-top:12px}
  #out{display:none;margin-top:8px}
  .sub{color:#7a857f;font-size:.82rem;margin-top:14px}
</style></head><body>
<div class="card">
  <h1>Manager</h1>
  <p>The manager runs the markup workers through your data and calls a <b>set</b> ready every ${'$' + '{setSizePlaceholder}'} items. This page refreshes on its own.</p>
  <label for="code">Your code</label>
  <input id="code" type="password" autocomplete="off" placeholder="owner code">
  <button id="go">Show manager</button>
  <div id="err" class="err" style="display:none"></div>
  <div id="out">
    <div class="grid">
      <div class="tile"><div class="n" id="marked">0</div><div class="l">Marked up</div></div>
      <div class="tile"><div class="n" id="sets">0</div><div class="l">Sets ready</div></div>
      <div class="tile"><div class="n" id="high">0</div><div class="l">Rare / high value</div></div>
      <div class="tile"><div class="n" id="waiting">0</div><div class="l">Waiting for markup</div></div>
      <div class="tile"><div class="n" id="safety">0</div><div class="l">In safety check</div></div>
    </div>
    <div class="sets" id="setlist"></div>
    <div class="paused" id="paused" style="display:none">Manager paused — markups are failing (the API budget is likely spent). <button id="resume" style="margin-top:8px">Resume</button></div>
    <div class="sub" id="last"></div>
  </div>
</div>
<script>
var codeEl=document.getElementById('code'),err=document.getElementById('err'),out=document.getElementById('out'),timer=null;
async function refresh(){
  var code=codeEl.value.trim();
  if(!code){err.textContent='Enter your code first.';err.style.display='block';return;}
  try{
    var r=await fetch('/api/jax/admin/manager',{headers:{'X-Jax-Admin':code}});
    var j=await r.json();
    if(!r.ok){err.textContent=j.error||('Error '+r.status);err.style.display='block';return;}
    err.style.display='none';out.style.display='block';
    document.getElementById('marked').textContent=j.markedUp||0;
    document.getElementById('sets').textContent=j.setsReady||0;
    document.getElementById('high').textContent=j.highValue||0;
    document.getElementById('waiting').textContent=j.cleanWaitingForMarkup||0;
    document.getElementById('safety').textContent=j.stillInSafetyCheck||0;
    var sl=document.getElementById('setlist');sl.innerHTML='';
    (j.sets||[]).forEach(function(s){var d=document.createElement('div');d.className='set';d.textContent='\\u2713 Set '+s.set_no+' \\u2014 '+s.item_count+' items ready';sl.appendChild(d);});
    document.getElementById('paused').style.display=j.paused?'block':'none';
    document.getElementById('last').textContent=j.last?('Last run: '+j.last.at+' \\u00b7 batch: '+(j.last.lastBatch? (j.last.lastBatch.done+' done, '+j.last.lastBatch.failed+' failed'):'-')):'';
  }catch(e){err.textContent=''+e;err.style.display='block';}
}
document.getElementById('go').onclick=function(){refresh();if(timer)clearInterval(timer);timer=setInterval(refresh,10000);};
document.addEventListener('click',function(e){ if(e.target&&e.target.id==='resume'){ fetch('/api/jax/admin/manager/resume',{method:'POST',headers:{'X-Jax-Admin':codeEl.value.trim()}}).then(refresh); }});
</script></body></html>`.replace('${setSizePlaceholder}', String(SET_SIZE));

// POST /api/jax/observe-now — a family computer asks the observer to run now
// instead of waiting for its 10-minute timer (still under the daily limit).
export function registerJaxObserverRoutes(app, { getPool, ingestKey, codeMatches, makeDeviceAuth, adminKey }) {
  const device = makeDeviceAuth({ getPool, ingestKey, codeMatches });
  const owner = (req, res) => {
    if (!adminKey || !adminKey()) { res.status(503).json({ error: 'No admin key set' }); return false; }
    if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) { res.status(401).json({ error: 'Unauthorized' }); return false; }
    return true;
  };
  // Owner: mark up a batch of items now. You choose the count, so you control the cost.
  app.post('/api/jax/admin/markup-now', async (req, res) => {
    try { if (!owner(req, res)) return; res.json(await markupBatch(getPool(), (req.body || {}).limit)); }
    catch (e) { console.error('[jax] markup-now', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  });
  // Owner: read the latest markups — the sample to show buyers.
  app.get('/api/jax/admin/markup', async (req, res) => {
    try {
      if (!owner(req, res)) return;
      const { rows } = await getPool().query(`SELECT media_id, value_tier, markup_enc, created_at FROM jax_markup ORDER BY created_at DESC LIMIT 20`);
      res.json({ markups: rows.map(r => ({ mediaId: r.media_id, valueTier: r.value_tier, at: r.created_at, markup: open(r.markup_enc) })) });
    } catch (e) { console.error('[jax] markup read', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  });
  registerJaxLightRoutes(app, { getPool, owner }); // five "lights" views
  // The markup viewer page (enter code, trigger a batch, see the results).
  app.get('/jax/markup', (_req, res) => res.set('Cache-Control', 'no-store').type('html').send(MARKUP_PAGE_HTML));

  // Manager: status, resume, and its page.
  app.get('/api/jax/admin/manager', async (req, res) => {
    try { if (!owner(req, res)) return; res.json(await managerStatus(getPool())); }
    catch (e) { console.error('[jax] manager status', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  });
  app.post('/api/jax/admin/manager/resume', (req, res) => {
    if (!owner(req, res)) return; resumeManager(); res.json({ ok: true, paused: false });
  });
  app.get('/jax/manager', (_req, res) => res.set('Cache-Control', 'no-store').type('html').send(MANAGER_PAGE_HTML));

  app.post('/api/jax/observe-now', async (req, res) => {
    try {
      const d = await device(req, res); if (!d) return;
      const { rows } = await d.pool.query(`SELECT 1 FROM jax_households WHERE owner_device=$1 AND ended_at IS NULL`, [d.id]);
      if (!rows.length) return res.status(404).json({ error: 'Start a family first' });
      res.json(await observePending(d.pool));
    } catch (e) {
      console.error('[jax] observe-now', e.message);
      if (!res.headersSent) res.status(500).json({ error: 'Server error' });
    }
  });
}
