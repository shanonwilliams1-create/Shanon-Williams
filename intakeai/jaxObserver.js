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
  if (member.isChild) return; // never ask children questions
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

// POST /api/jax/observe-now — a family computer asks the observer to run now
// instead of waiting for its 10-minute timer (still under the daily limit).
export function registerJaxObserverRoutes(app, { getPool, ingestKey, codeMatches, makeDeviceAuth }) {
  const device = makeDeviceAuth({ getPool, ingestKey, codeMatches });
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
