// Brantvale Jax study features: pop-up questions, the profile questionnaire,
// sensitive-topic opt-ins, data-type settings, the data value estimate and
// ask-before-sale (including group sessions and route data).
//
// Everything here is keyed by device ID only. No names, contact or payment
// details are stored in these tables, by design. Answers are encrypted before
// they are stored, and every access to health answers is written to the audit
// log (see jaxSecure.js).
//
// Device auth: on first contact a device registers a random secret (trust on
// first use). Every later call must send the same secret, so knowing a device
// ID alone is not enough to read or delete that device's answers.

import { createHash, randomUUID, timingSafeEqual } from 'crypto';
import { audit, encryptionReady, isHealthTopic, open, seal } from './jaxSecure.js';
import { aiQuestionsFor, getAiQuestion, markAiQuestion } from './jaxObserver.js';
import { ALL_POPUP, REPEAT_DAYS } from './jaxQuestionPool.js';
import { ensureJaxSettingsTable, getQuestionSettings, setQuestionSettings } from './jaxSettings.js';

export const JAX_TOPICS = ['religion', 'sexual_orientation_gender', 'health', 'politics', 'race_ethnicity', 'sex_life', 'ethics_values'];
// Data kinds that are always asked about before sale, on top of the topics.
export const SENSITIVE_DATA = ['route', 'precise_location'];
const SALE_TOPICS = [...JAX_TOPICS, ...SENSITIVE_DATA];
export const DATA_TYPES = ['standard', 'questions', 'sensors', 'microphone', 'camera', 'wearable', 'sleep_sounds', 'car', 'groups', 'gallery'];
const KINDS = new Set(['true_false', 'multiple_choice', 'text']);
// A normal data point counts 1. Tick-box answers count 5, written answers 20.
// A write-in added under a tick-box answer adds NOTE_WEIGHT more.
const WEIGHT = { true_false: 5, multiple_choice: 5, text: 20 };
const NOTE_WEIGHT = 20;
const SALE_DEFAULT_HOURS = 72;

// ESTIMATES ONLY, in US cents per month. Placeholders until real sale prices
// are known after the test group; change them here. The app labels every
// amount as an estimate.
const ESTIMATED_CENTS = {
  dataType: { standard: 100, questions: 25, sensors: 75, microphone: 50, camera: 50, wearable: 200, sleep_sounds: 100, car: 150, groups: 25, gallery: 75 },
  topicOn: 50,
  profileAnswer: { true_false: 10, multiple_choice: 10, text: 40 },
  popupAnswer30d: { true_false: 2, multiple_choice: 2, text: 8 },
};

// Jax never asks about immigration status, criminal records, or children.
// Every question is checked against this before it is stored or served.
const FORBIDDEN = /\b(immigra\w*|visa|green card|citizenship|undocumented|deport\w*|asylum|refugee status|criminal|arrest\w*|convict\w*|felon\w*|jail|prison|probation|parole|child\w*|kids?|son|daughter|minor|baby|babies|toddler|teen\w*|pregnan\w*|grandchild\w*)\b/i;
export function isForbiddenQuestion(q) {
  return FORBIDDEN.test([q.prompt, ...(q.choices || [])].join(' '));
}

// Question bank.
//   section 'popup': short questions asked at random times.
//   section 'profile': the profile questionnaire, by category. Every question
//   is optional. 'health' questions show only if Health is on; 'views'
//   questions show only on the Sensitive Topics page, under their topic.
// topic: questions with a topic go only to devices that turned that topic on.
const QUESTIONS = [
  { id: 'g-mood-today', kind: 'multiple_choice', prompt: 'How is your mood right now?', choices: ['Great', 'Good', 'Okay', 'Low', 'Very low'] },
  { id: 'g-slept-well', kind: 'true_false', prompt: 'Did you sleep well last night?' },
  { id: 'g-phone-too-much', kind: 'true_false', prompt: 'Do you feel you used your phone too much today?' },
  { id: 'g-doing-now', kind: 'multiple_choice', prompt: 'What are you mostly doing right now?', choices: ['Working', 'Relaxing', 'Travelling', 'Eating', 'Exercising', 'Something else'] },
  { id: 'g-stress', kind: 'multiple_choice', prompt: 'How stressed do you feel right now?', choices: ['Not at all', 'A little', 'Quite a bit', 'Very'] },
  { id: 'g-last-app-why', kind: 'text', prompt: 'Why did you open the last app you used?' },
  { id: 'g-best-part-day', kind: 'text', prompt: 'What has been the best part of your day so far?' },
  { id: 'g-outside', kind: 'true_false', prompt: 'Have you been outside today?' },
  { id: 'rel-practice', kind: 'true_false', topic: 'religion', prompt: 'Do you practise a religion or faith?' },
  { id: 'rel-importance', kind: 'multiple_choice', topic: 'religion', prompt: 'How important is religion or faith in your daily life?', choices: ['Very', 'Somewhat', 'A little', 'Not at all'] },
  { id: 'sog-describe', kind: 'text', topic: 'sexual_orientation_gender', prompt: 'In your own words, how do you describe your sexual orientation or gender identity?' },
  { id: 'health-rating', kind: 'multiple_choice', topic: 'health', prompt: 'How would you rate your health today?', choices: ['Excellent', 'Good', 'Fair', 'Poor'] },
  { id: 'health-pain', kind: 'true_false', topic: 'health', prompt: 'Are you in any physical pain right now?' },
  { id: 'health-exercise', kind: 'text', topic: 'health', prompt: 'What exercise, if any, did you do today?' },
  { id: 'pol-lean', kind: 'multiple_choice', topic: 'politics', prompt: 'Which best describes your political views?', choices: ['Left', 'Centre-left', 'Centre', 'Centre-right', 'Right', 'Prefer to describe in my own words'] },
  { id: 'pol-news', kind: 'true_false', topic: 'politics', prompt: 'Did you read or watch political news today?' },
  { id: 'race-describe', kind: 'text', topic: 'race_ethnicity', prompt: 'In your own words, how do you describe your race or ethnicity?' },
  { id: 'sex-satisfied', kind: 'multiple_choice', topic: 'sex_life', prompt: 'How satisfied are you with your sex life?', choices: ['Very', 'Somewhat', 'Not very', 'Not at all'] },

  // Profile (a): lifestyle
  { id: 'p-bedtime', section: 'profile', category: 'lifestyle', kind: 'multiple_choice', prompt: 'What time do you usually go to bed?', choices: ['Before 10 pm', '10 pm to midnight', 'Midnight to 2 am', 'After 2 am', 'It changes a lot'] },
  { id: 'p-wake', section: 'profile', category: 'lifestyle', kind: 'multiple_choice', prompt: 'What time do you usually wake up?', choices: ['Before 6 am', '6 to 8 am', '8 to 10 am', 'After 10 am', 'It changes a lot'] },
  { id: 'p-sleep-hours', section: 'profile', category: 'lifestyle', kind: 'multiple_choice', prompt: 'How many hours do you usually sleep?', choices: ['Less than 5', '5 to 6', '7 to 8', 'More than 8'] },
  { id: 'p-exercise', section: 'profile', category: 'lifestyle', kind: 'multiple_choice', prompt: 'How many days a week do you exercise?', choices: ['None', '1 to 2', '3 to 4', '5 or more'] },
  { id: 'p-exercise-kind', section: 'profile', category: 'lifestyle', kind: 'text', prompt: 'What kind of exercise do you usually do?' },
  { id: 'p-alcohol', section: 'profile', category: 'lifestyle', kind: 'multiple_choice', prompt: 'How often do you drink alcohol?', choices: ['Never', 'A few times a year', 'A few times a month', 'A few times a week', 'Every day'] },
  { id: 'p-caffeine', section: 'profile', category: 'lifestyle', kind: 'multiple_choice', prompt: 'How many caffeinated drinks (coffee, tea, energy drinks, soda) do you have a day?', choices: ['None', '1', '2 to 3', '4 or more'] },
  // Profile (b): daily routine, open-ended
  { id: 'p-weekday', section: 'profile', category: 'routine', kind: 'text', prompt: 'Describe a normal weekday for you, from when you wake up to when you go to bed.' },
  { id: 'p-weekend', section: 'profile', category: 'routine', kind: 'text', prompt: 'How is a normal weekend day different?' },
  { id: 'p-evenings', section: 'profile', category: 'routine', kind: 'text', prompt: 'What do you usually do in the evenings?' },
  { id: 'p-phone-when', section: 'profile', category: 'routine', kind: 'text', prompt: 'When in the day do you use your phone the most, and what for?' },
  // Profile (c): health habits, only if Health is on
  { id: 'p-doctor', section: 'profile', category: 'health', topic: 'health', kind: 'multiple_choice', prompt: 'How often do you see a doctor?', choices: ['Less than once a year', 'Once a year', 'A few times a year', 'Monthly or more'] },
  { id: 'p-tired', section: 'profile', category: 'health', topic: 'health', kind: 'multiple_choice', prompt: 'How often do you feel tired during the day?', choices: ['Rarely', 'Sometimes', 'Often', 'Almost always'] },
  { id: 'p-stressed', section: 'profile', category: 'health', topic: 'health', kind: 'multiple_choice', prompt: 'How often do you feel stressed?', choices: ['Rarely', 'Sometimes', 'Often', 'Almost always'] },
  { id: 'p-daily-normal', section: 'profile', category: 'health', topic: 'health', kind: 'true_false', prompt: 'Do you take anything every day to feel normal, such as medicine, supplements or coffee?' },
  { id: 'p-daily-what', section: 'profile', category: 'health', topic: 'health', kind: 'text', prompt: 'If you do, what do you take each day?' },
  // Profile (d): personal views, only on the Sensitive Topics page. Each is a
  // pick-from-a-list the person sees only after turning the topic on.
  { id: 'p-politics', section: 'profile', category: 'views', topic: 'politics', kind: 'multiple_choice', prompt: 'What is your political affiliation?', choices: ['Democrat', 'Republican', 'Independent', 'Libertarian', 'Green Party', 'No affiliation', 'Prefer not to say'] },
  { id: 'p-religion', section: 'profile', category: 'views', topic: 'religion', kind: 'multiple_choice', prompt: 'What is your religious belief?', choices: ['Christian', 'Catholic', 'Muslim', 'Jewish', 'Hindu', 'Buddhist', 'Atheist', 'Agnostic', 'Spiritual but not religious', 'Other', 'Prefer not to say'] },
  { id: 'p-race', section: 'profile', category: 'views', topic: 'race_ethnicity', kind: 'multiple_choice', prompt: 'How would you describe your race or ethnicity?', choices: ['White / Caucasian', 'Black / African American', 'Hispanic / Latino', 'Asian', 'Native American / Indigenous', 'Pacific Islander', 'Middle Eastern / North African', 'Multiracial', 'Other', 'Prefer not to say'] },
  { id: 'p-orientation', section: 'profile', category: 'views', topic: 'sexual_orientation_gender', kind: 'multiple_choice', prompt: 'How would you describe your sexual orientation?', choices: ['Straight / Heterosexual', 'Gay', 'Lesbian', 'Bisexual', 'Pansexual', 'Asexual', 'Queer', 'Prefer not to say'] },
  { id: 'p-relationship', section: 'profile', category: 'views', topic: 'sex_life', kind: 'multiple_choice', prompt: 'What best describes your relationship status?', choices: ['Single', 'Dating', 'Married', 'Divorced', 'Widowed', 'In an open relationship', 'Prefer not to say'] },
  { id: 'p-values', section: 'profile', category: 'views', topic: 'ethics_values', kind: 'multiple_choice', prompt: 'How would you describe your core values?', choices: ['Traditional / Conservative', 'Progressive / Liberal', 'Moderate', 'Libertarian', 'Humanitarian', 'Spiritual / Faith-based', 'Other'] },
];

const sha = s => createHash('sha256').update(String(s)).digest();
const DEVICE_RE = /^[A-Z0-9-]{3,40}$/;

export async function ensureJaxStudyTables(pool) {
  if (!pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS jax_devices (
        device_id    TEXT PRIMARY KEY,
        secret_hash  BYTEA NOT NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS jax_questions (
        question_id  TEXT PRIMARY KEY,
        topic        TEXT,
        kind         TEXT NOT NULL,
        prompt       TEXT NOT NULL,
        choices      JSONB,
        active       BOOLEAN NOT NULL DEFAULT TRUE
      );
      ALTER TABLE jax_questions ADD COLUMN IF NOT EXISTS section TEXT NOT NULL DEFAULT 'popup';
      ALTER TABLE jax_questions ADD COLUMN IF NOT EXISTS category TEXT;
      CREATE TABLE IF NOT EXISTS jax_answers (
        id           BIGSERIAL PRIMARY KEY,
        device_id    TEXT NOT NULL,
        question_id  TEXT NOT NULL,
        topic        TEXT,
        kind         TEXT NOT NULL,
        answer       JSONB,
        skipped      BOOLEAN NOT NULL DEFAULT FALSE,
        weight       INTEGER NOT NULL DEFAULT 0,
        answered_at  TIMESTAMPTZ NOT NULL,
        received_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE jax_answers ADD COLUMN IF NOT EXISTS answer_enc BYTEA;
      ALTER TABLE jax_answers ADD COLUMN IF NOT EXISTS note_enc BYTEA; -- optional write-in under any answer
      CREATE INDEX IF NOT EXISTS idx_jax_answers_device ON jax_answers(device_id, answered_at);
      CREATE TABLE IF NOT EXISTS jax_topic_consents (
        device_id    TEXT NOT NULL,
        topic        TEXT NOT NULL,
        enabled      BOOLEAN NOT NULL,
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (device_id, topic)
      );
      CREATE TABLE IF NOT EXISTS jax_topic_consent_log (
        id           BIGSERIAL PRIMARY KEY,
        device_id    TEXT NOT NULL,
        topic        TEXT NOT NULL,
        enabled      BOOLEAN NOT NULL,
        changed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS jax_device_settings (
        device_id    TEXT NOT NULL,
        data_type    TEXT NOT NULL,
        enabled      BOOLEAN NOT NULL,
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (device_id, data_type)
      );
      CREATE TABLE IF NOT EXISTS jax_device_settings_log (
        id           BIGSERIAL PRIMARY KEY,
        device_id    TEXT NOT NULL,
        data_type    TEXT NOT NULL,
        enabled      BOOLEAN NOT NULL,
        changed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS jax_sale_requests (
        request_id   UUID PRIMARY KEY,
        device_id    TEXT NOT NULL,
        topic        TEXT NOT NULL,
        buyer_type   TEXT NOT NULL,
        purpose      TEXT NOT NULL,
        pay_cents    INTEGER NOT NULL,
        status       TEXT NOT NULL DEFAULT 'pending',
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at   TIMESTAMPTZ NOT NULL,
        decided_at   TIMESTAMPTZ
      );
      ALTER TABLE jax_sale_requests ADD COLUMN IF NOT EXISTS group_id UUID;
      CREATE INDEX IF NOT EXISTS idx_jax_sale_device ON jax_sale_requests(device_id, status);
      CREATE TABLE IF NOT EXISTS jax_sale_responses (
        id           BIGSERIAL PRIMARY KEY,
        request_id   UUID NOT NULL,
        device_id    TEXT NOT NULL,
        response     TEXT NOT NULL,
        responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`ALTER TABLE jax_questions ADD COLUMN IF NOT EXISTS repeat_hours INTEGER`);
    await ensureJaxSettingsTable(pool);
    // Old pop-up questions now covered by the daily check-ins.
    await pool.query(`UPDATE jax_questions SET active=FALSE WHERE question_id = ANY($1)`, [['g-mood-today', 'g-stress', 'g-doing-now', 'g-slept-well']]);
    for (const q of [...QUESTIONS, ...ALL_POPUP]) {
      if (isForbiddenQuestion(q)) { console.error('[jax] refused forbidden question', q.id); continue; }
      if (!KINDS.has(q.kind) || (q.topic && !JAX_TOPICS.includes(q.topic))) { console.error('[jax] bad question', q.id); continue; }
      await pool.query(
        `INSERT INTO jax_questions (question_id, topic, kind, prompt, choices, section, category, repeat_hours) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)
         ON CONFLICT (question_id) DO UPDATE SET topic=EXCLUDED.topic, kind=EXCLUDED.kind, prompt=EXCLUDED.prompt,
           choices=EXCLUDED.choices, section=EXCLUDED.section, category=EXCLUDED.category, repeat_hours=EXCLUDED.repeat_hours`,
        [q.id, q.topic || null, q.kind, q.prompt, q.choices ? JSON.stringify(q.choices) : null, q.section || 'popup', q.category || null, q.repeatHours || null]
      );
    }
    // Encrypt any answers stored before encryption was added, then clear the plain copy.
    const { rows } = await pool.query(`SELECT id, answer FROM jax_answers WHERE answer IS NOT NULL AND answer_enc IS NULL`);
    for (const r of rows) await pool.query(`UPDATE jax_answers SET answer_enc=$2, answer=NULL WHERE id=$1`, [r.id, seal(r.answer)]);
    if (rows.length) console.log(`[jax] encrypted ${rows.length} older answers`);
  } catch (e) {
    console.error('[jax] study table setup failed:', e.message);
  }
}

// Unanswered sale requests past their deadline count as No. A No in a group
// request blocks the whole group's sale.
async function expireSaleRequests(pool, deviceId) {
  const { rows } = await pool.query(
    `UPDATE jax_sale_requests SET status='no', decided_at=NOW()
     WHERE status='pending' AND expires_at < NOW() ${deviceId ? 'AND device_id=$1' : ''}
     RETURNING request_id, device_id, group_id`,
    deviceId ? [deviceId] : []
  );
  for (const r of rows) {
    await pool.query(`INSERT INTO jax_sale_responses (request_id, device_id, response) VALUES ($1,$2,'no_response')`, [r.request_id, r.device_id]);
    if (r.group_id) await blockGroup(pool, r.group_id, r.request_id);
  }
}

// One No (or no answer) in a group sale closes everyone else's request too.
async function blockGroup(pool, groupId, exceptRequestId) {
  const { rows } = await pool.query(
    `UPDATE jax_sale_requests SET status='blocked_by_group', decided_at=NOW()
     WHERE group_id=$1 AND request_id<>$2 AND status IN ('pending','yes') RETURNING request_id, device_id`,
    [groupId, exceptRequestId]
  );
  for (const r of rows) await pool.query(`INSERT INTO jax_sale_responses (request_id, device_id, response) VALUES ($1,$2,'blocked_by_group')`, [r.request_id, r.device_id]);
}

// Shared key (same as event ingest) + per-device secret. Resolves to { pool, id }
// or sends the error response and resolves to null.
export function makeJaxDeviceAuth({ getPool, ingestKey, codeMatches }) {
  return async function device(req, res) {
    const pool = getPool();
    if (!ingestKey()) { res.status(503).json({ error: 'Jax is not configured' }); return null; }
    if (!codeMatches(req.get('x-jax-key') || '', ingestKey())) { res.status(401).json({ error: 'Unauthorized' }); return null; }
    if (!pool) { res.status(503).json({ error: 'No database' }); return null; }
    if (!encryptionReady()) { res.status(503).json({ error: 'Jax encryption key is not configured' }); return null; }
    const id = req.get('x-jax-device') || '';
    const secret = req.get('x-jax-secret') || '';
    if (!DEVICE_RE.test(id) || secret.length < 32) { res.status(400).json({ error: 'Missing device credentials' }); return null; }
    await pool.query(
      `INSERT INTO jax_devices (device_id, secret_hash) VALUES ($1,$2) ON CONFLICT (device_id) DO NOTHING`,
      [id, sha(secret)]
    );
    const { rows } = await pool.query(`SELECT secret_hash FROM jax_devices WHERE device_id=$1`, [id]);
    if (!rows.length || !timingSafeEqual(rows[0].secret_hash, sha(secret))) {
      res.status(403).json({ error: 'Device secret does not match' });
      return null;
    }
    return { pool, id };
  };
}

export async function enabledTypes(pool, deviceId) {
  const { rows } = await pool.query(`SELECT data_type FROM jax_device_settings WHERE device_id=$1 AND enabled`, [deviceId]);
  return new Set(rows.map(r => r.data_type));
}
async function enabledTopics(pool, deviceId) {
  const { rows } = await pool.query(`SELECT topic FROM jax_topic_consents WHERE device_id=$1 AND enabled`, [deviceId]);
  return new Set(rows.map(r => r.topic));
}

export function registerJaxStudyRoutes(app, { getPool, ingestKey, adminKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax]', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  const shape = q => ({ id: q.question_id, topic: q.topic, kind: q.kind, prompt: q.prompt, choices: q.choices, category: q.category });

  // GET /api/jax/questions — a few pop-up questions this device may be asked now.
  app.get('/api/jax/questions', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const n = Math.min(10, Math.max(1, Number(req.query.n) || 3));
    // Every pop-up question this device may get, with when it last answered it.
    const { rows: all } = await d.pool.query(
      `SELECT q.*, (SELECT MAX(a.answered_at) FROM jax_answers a WHERE a.device_id=$1 AND a.question_id=q.question_id) AS last_at
       FROM jax_questions q
       WHERE q.active AND q.section='popup'
         AND (q.topic IS NULL OR EXISTS (SELECT 1 FROM jax_topic_consents t WHERE t.device_id=$1 AND t.topic=q.topic AND t.enabled))`,
      [d.id]
    );
    const now = Date.now();
    const ok = all.filter(q => !isForbiddenQuestion(q));
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // 1. One daily check-in that's due (mood, energy, what you're doing...).
    const checkIns = shuffle(ok.filter(q => q.repeat_hours && (!q.last_at || now - new Date(q.last_at) > q.repeat_hours * 3600e3)));
    // 2. Pool questions not asked in REPEAT_DAYS.
    const fresh = shuffle(ok.filter(q => !q.repeat_hours && (!q.last_at || now - new Date(q.last_at) > REPEAT_DAYS * 86400e3)));
    // 3. Never run out: if the pool is used up, the ones answered longest ago come back (not within 2 days).
    const oldest = ok.filter(q => !q.repeat_hours && q.last_at && now - new Date(q.last_at) > 2 * 86400e3)
      .sort((a, b) => new Date(a.last_at) - new Date(b.last_at));
    // 4. Last resort, so the list is never empty: whatever was answered longest ago.
    const lastResort = [...ok].sort((a, b) => (a.last_at ? new Date(a.last_at) : 0) - (b.last_at ? new Date(b.last_at) : 0));
    const picked = [...new Set([...checkIns.slice(0, 1), ...fresh, ...oldest, ...checkIns.slice(1), ...lastResort])].slice(0, n);
    // Questions the observer agents want answered come first.
    const ai = await aiQuestionsFor(d.pool, d.id, 5).catch(() => []);
    res.json({ questions: [...ai, ...picked.map(shape)] });
  }));

  // GET /api/jax/question-settings — how often the apps pop up a question.
  app.get('/api/jax/question-settings', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    res.json(await getQuestionSettings(d.pool));
  }));

  // GET /api/jax/profile — the profile questionnaire with this device's current answers.
  // Health questions only if Health is on; views questions only for turned-on topics.
  app.get('/api/jax/profile', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const topics = await enabledTopics(d.pool, d.id);
    const { rows: qs } = await d.pool.query(`SELECT * FROM jax_questions WHERE active AND section='profile' ORDER BY question_id`);
    const visible = qs.filter(q => !isForbiddenQuestion(q) && (!q.topic || topics.has(q.topic)));
    const { rows: ans } = await d.pool.query(
      `SELECT DISTINCT ON (question_id) question_id, answer_enc, skipped FROM jax_answers
       WHERE device_id=$1 AND question_id = ANY($2) ORDER BY question_id, answered_at DESC`,
      [d.id, visible.map(q => q.question_id)]
    );
    const byQ = Object.fromEntries(ans.filter(a => !a.skipped && a.answer_enc).map(a => [a.question_id, open(a.answer_enc)]));
    const healthRead = visible.filter(q => isHealthTopic(q.topic) && byQ[q.question_id] !== undefined).length;
    if (healthRead) await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'health_answers', deviceId: d.id, records: healthRead, detail: 'own profile answers' });
    const order = ['lifestyle', 'routine', 'health', 'views'];
    visible.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category) || QUESTIONS.findIndex(x => x.id === a.question_id) - QUESTIONS.findIndex(x => x.id === b.question_id));
    res.json({ questions: visible.map(q => ({ ...shape(q), answer: byQ[q.question_id] ?? null })) });
  }));

  // POST /api/jax/answers — { questionId, answer, note, skipped, answeredAt }
  // note: optional write-in under any answer (worth more). Profile answers
  // replace the previous answer; pop-up and AI answers are kept as a history.
  app.post('/api/jax/answers', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const { questionId, answer, skipped, answeredAt } = req.body || {};
    const note = !skipped && typeof req.body?.note === 'string' && req.body.note.trim() ? req.body.note.trim().slice(0, 5000) : null;
    const qid = String(questionId || '');
    const aiQ = qid.startsWith('ai-') ? await getAiQuestion(d.pool, qid, d.id) : null;
    const { rows } = aiQ ? { rows: [{ ...aiQ, topic: null, section: 'ai' }] } : await d.pool.query(`SELECT * FROM jax_questions WHERE question_id=$1 AND active`, [qid]);
    const q = rows[0];
    if (!q) return res.status(400).json({ error: 'Unknown question' });
    if (q.topic && !(await enabledTopics(d.pool, d.id)).has(q.topic)) return res.status(403).json({ error: 'Topic not enabled on this device' });
    let value = null;
    if (!skipped) {
      if (q.kind === 'true_false' && typeof answer === 'boolean') value = answer;
      else if (q.kind === 'multiple_choice' && (q.choices || []).includes(answer)) value = answer;
      else if (q.kind === 'text' && typeof answer === 'string' && answer.trim()) value = answer.trim().slice(0, 5000);
      else if (q.kind !== 'text' && answer == null && note) value = null; // write-in only, no box ticked
      else return res.status(400).json({ error: 'Answer does not fit the question' });
    }
    const at = Number.isFinite(answeredAt) && answeredAt < Date.now() + 86_400_000 ? new Date(answeredAt) : new Date();
    const weight = skipped ? 0 : (value == null ? 0 : WEIGHT[q.kind]) + (note && q.kind !== 'text' ? NOTE_WEIGHT : 0);
    if (q.section === 'profile') await d.pool.query(`DELETE FROM jax_answers WHERE device_id=$1 AND question_id=$2`, [d.id, q.question_id]);
    await d.pool.query(
      `INSERT INTO jax_answers (device_id, question_id, topic, kind, answer_enc, note_enc, skipped, weight, answered_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [d.id, q.question_id, q.topic, q.kind, skipped ? null : seal(value), note ? seal(note) : null, !!skipped, weight, at]
    );
    if (aiQ) await markAiQuestion(d.pool, aiQ.question_id, skipped);
    if (isHealthTopic(q.topic) && !skipped) await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'health_answers', deviceId: d.id, detail: q.question_id });
    res.json({ ok: true, weight });
  }));

  // GET /api/jax/topics — this device's sensitive-topic switches.
  app.get('/api/jax/topics', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const on = await enabledTopics(d.pool, d.id);
    res.json({ topics: Object.fromEntries(JAX_TOPICS.map(t => [t, on.has(t)])) });
  }));

  // PUT /api/jax/topics — { topics: { religion: true, ... } }. Every change is logged with a date.
  app.put('/api/jax/topics', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const topics = req.body?.topics || {};
    for (const t of JAX_TOPICS) {
      if (typeof topics[t] !== 'boolean') continue;
      const prev = await d.pool.query(`SELECT enabled FROM jax_topic_consents WHERE device_id=$1 AND topic=$2`, [d.id, t]);
      if (prev.rows[0]?.enabled === topics[t] || (!prev.rows.length && !topics[t])) continue;
      await d.pool.query(
        `INSERT INTO jax_topic_consents (device_id, topic, enabled, updated_at) VALUES ($1,$2,$3,NOW())
         ON CONFLICT (device_id, topic) DO UPDATE SET enabled=EXCLUDED.enabled, updated_at=NOW()`,
        [d.id, t, topics[t]]
      );
      await d.pool.query(`INSERT INTO jax_topic_consent_log (device_id, topic, enabled) VALUES ($1,$2,$3)`, [d.id, t, topics[t]]);
      // Turning a topic off also refuses any sale still waiting on it.
      if (!topics[t]) await refusePending(d.pool, d.id, t, 'topic_turned_off');
    }
    res.json({ ok: true });
  }));

  // DELETE /api/jax/topics/:topic/answers — delete this device's answers on one topic.
  app.delete('/api/jax/topics/:topic/answers', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    if (!JAX_TOPICS.includes(req.params.topic)) return res.status(400).json({ error: 'Unknown topic' });
    const r = await d.pool.query(`DELETE FROM jax_answers WHERE device_id=$1 AND topic=$2`, [d.id, req.params.topic]);
    if (isHealthTopic(req.params.topic)) await audit(d.pool, { actor: `device:${d.id}`, action: 'delete', dataKind: 'health_answers', deviceId: d.id, records: r.rowCount });
    res.json({ ok: true, deleted: r.rowCount });
  }));

  // POST /api/jax/settings — { dataTypes: { car: true, groups: false, ... } }. Logged with a date.
  app.post('/api/jax/settings', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const types = req.body?.dataTypes || {};
    for (const t of DATA_TYPES) {
      if (typeof types[t] !== 'boolean') continue;
      const prev = await d.pool.query(`SELECT enabled FROM jax_device_settings WHERE device_id=$1 AND data_type=$2`, [d.id, t]);
      if (prev.rows[0]?.enabled === types[t]) continue;
      await d.pool.query(
        `INSERT INTO jax_device_settings (device_id, data_type, enabled, updated_at) VALUES ($1,$2,$3,NOW())
         ON CONFLICT (device_id, data_type) DO UPDATE SET enabled=EXCLUDED.enabled, updated_at=NOW()`,
        [d.id, t, types[t]]
      );
      await d.pool.query(`INSERT INTO jax_device_settings_log (device_id, data_type, enabled) VALUES ($1,$2,$3)`, [d.id, t, types[t]]);
      // Turning off car or sensors refuses pending route / location sales.
      if (!types[t] && t === 'car') await refusePending(d.pool, d.id, 'route', 'data_type_turned_off');
      if (!types[t] && t === 'sensors') await refusePending(d.pool, d.id, 'precise_location', 'data_type_turned_off');
    }
    res.json({ ok: true });
  }));

  // GET /api/jax/value — ESTIMATED data value, now and if every open question were answered.
  app.get('/api/jax/value', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const types = await enabledTypes(d.pool, d.id);
    const topics = await enabledTopics(d.pool, d.id);
    const { rows: qs } = await d.pool.query(`SELECT question_id, topic, kind FROM jax_questions WHERE active AND section='profile'`);
    const visible = qs.filter(q => !q.topic || topics.has(q.topic));
    const { rows: answered } = await d.pool.query(
      `SELECT DISTINCT question_id, kind FROM jax_answers WHERE device_id=$1 AND NOT skipped AND question_id = ANY($2)`,
      [d.id, visible.map(q => q.question_id)]
    );
    const answeredSet = new Set(answered.map(a => a.question_id));
    const { rows: popup } = await d.pool.query(
      `SELECT a.kind, COUNT(*)::int AS n FROM jax_answers a JOIN jax_questions q USING (question_id)
       WHERE a.device_id=$1 AND q.section='popup' AND NOT a.skipped AND a.answered_at > NOW() - INTERVAL '30 days' GROUP BY a.kind`,
      [d.id]
    );
    let now = 0;
    for (const t of types) now += ESTIMATED_CENTS.dataType[t] || 0;
    now += topics.size * ESTIMATED_CENTS.topicOn;
    for (const q of visible) if (answeredSet.has(q.question_id)) now += ESTIMATED_CENTS.profileAnswer[q.kind];
    for (const p of popup) now += p.n * ESTIMATED_CENTS.popupAnswer30d[p.kind];
    const perQuestion = Object.fromEntries(visible.filter(q => !answeredSet.has(q.question_id)).map(q => [q.question_id, ESTIMATED_CENTS.profileAnswer[q.kind]]));
    const potential = now + Object.values(perQuestion).reduce((a, b) => a + b, 0);
    res.json({ estimate: true, monthlyNowCents: now, monthlyIfAllAnsweredCents: potential, perQuestionCents: perQuestion });
  }));

  // GET /api/jax/sale-requests — requests waiting for this device's Yes/No.
  app.get('/api/jax/sale-requests', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    await expireSaleRequests(d.pool, d.id);
    const { rows } = await d.pool.query(
      `SELECT r.request_id, r.topic, r.buyer_type, r.purpose, r.pay_cents, r.expires_at, r.group_id,
              (SELECT COUNT(*)::int FROM jax_sale_requests g WHERE g.group_id = r.group_id) AS group_size
       FROM jax_sale_requests r WHERE r.device_id=$1 AND r.status='pending' ORDER BY r.created_at`,
      [d.id]
    );
    res.json({
      requests: rows.map(r => ({
        id: r.request_id, topic: r.topic, buyerType: r.buyer_type, purpose: r.purpose, payCents: r.pay_cents,
        expiresAt: r.expires_at, groupSize: r.group_id ? r.group_size : null,
      })),
    });
  }));

  // POST /api/jax/sale-requests/:id/response — { answer: 'yes' | 'no' }
  app.post('/api/jax/sale-requests/:id/response', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const answer = req.body?.answer;
    if (answer !== 'yes' && answer !== 'no') return res.status(400).json({ error: 'Answer must be yes or no' });
    await expireSaleRequests(d.pool, d.id);
    const { rows } = await d.pool.query(
      `UPDATE jax_sale_requests SET status=$3, decided_at=NOW() WHERE request_id=$1 AND device_id=$2 AND status='pending' RETURNING request_id, group_id`,
      [req.params.id, d.id, answer]
    );
    if (!rows.length) return res.status(409).json({ error: 'This request has already closed' });
    await d.pool.query(`INSERT INTO jax_sale_responses (request_id, device_id, response) VALUES ($1,$2,$3)`, [req.params.id, d.id, answer]);
    if (answer === 'no' && rows[0].group_id) await blockGroup(d.pool, rows[0].group_id, req.params.id);
    res.json({ ok: true });
  }));

  // ── Owner tools (header X-Jax-Admin = JAX_ADMIN_KEY) ──────────────────────
  const admin = (req, res) => {
    const pool = getPool();
    if (!adminKey()) { res.status(503).json({ error: 'JAX_ADMIN_KEY is not set' }); return null; }
    if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) { res.status(401).json({ error: 'Unauthorized' }); return null; }
    if (!pool) { res.status(503).json({ error: 'No database' }); return null; }
    return pool;
  };

  // GET / PUT /api/jax/admin/question-settings — { everyMinutes, fromHour, toHour, aiPerDay }
  app.get('/api/jax/admin/question-settings', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    res.json(await getQuestionSettings(pool));
  }));
  app.put('/api/jax/admin/question-settings', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const r = await setQuestionSettings(pool, req.body);
    if (r.error) return res.status(400).json({ error: r.error });
    res.json(r.settings);
  }));

  // POST /api/jax/admin/sale-requests — { topic, buyerType, purpose, payCents, expiresInHours?, groupId? }
  // topic: a sensitive topic, 'route' (devices with Car on) or 'precise_location' (Sensors on).
  // groupId: ask every member of that group session; one No blocks the whole group sale.
  app.post('/api/jax/admin/sale-requests', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const { topic, buyerType, purpose, payCents, expiresInHours, groupId } = req.body || {};
    if (!SALE_TOPICS.includes(topic)) return res.status(400).json({ error: 'Unknown topic' });
    if (!buyerType || !purpose || !Number.isInteger(payCents) || payCents < 0) return res.status(400).json({ error: 'buyerType, purpose and payCents are required' });
    const hours = Math.min(Math.max(Number(expiresInHours) || SALE_DEFAULT_HOURS, 1), 24 * 30);
    const eligibleSql =
      topic === 'route' ? `SELECT device_id FROM jax_device_settings WHERE data_type='car' AND enabled`
      : topic === 'precise_location' ? `SELECT device_id FROM jax_device_settings WHERE data_type='sensors' AND enabled`
      : `SELECT device_id FROM jax_topic_consents WHERE topic=$1 AND enabled`;
    const { rows: eligible } = await pool.query(eligibleSql, SENSITIVE_DATA.includes(topic) ? [] : [topic]);
    let devices = eligible.map(r => r.device_id);
    let gid = null;
    if (groupId) {
      const { rows: members } = await pool.query(`SELECT device_id FROM jax_group_members WHERE group_id=$1`, [groupId]);
      if (!members.length) return res.status(404).json({ error: 'Unknown group' });
      // Every member must be asked; if any member never opted in, the group sale can't happen.
      const missing = members.filter(m => !devices.includes(m.device_id));
      if (missing.length) return res.status(409).json({ error: `${missing.length} group member(s) have not opted in to this data; group sale is blocked` });
      devices = members.map(m => m.device_id);
      gid = groupId;
    }
    for (const dv of devices) {
      await pool.query(
        `INSERT INTO jax_sale_requests (request_id, device_id, topic, buyer_type, purpose, pay_cents, expires_at, group_id)
         VALUES ($1,$2,$3,$4,$5,$6, NOW() + make_interval(hours => $7), $8)`,
        [randomUUID(), dv, topic, String(buyerType).slice(0, 200), String(purpose).slice(0, 1000), payCents, hours, gid]
      );
    }
    res.json({ ok: true, asked: devices.length, groupId: gid });
  }));

  // GET /api/jax/admin/group-sale/:groupId — may this group's data be sold? Only if every member said yes.
  app.get('/api/jax/admin/group-sale/:groupId', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    await expireSaleRequests(pool);
    const { rows } = await pool.query(`SELECT status, COUNT(*)::int AS n FROM jax_sale_requests WHERE group_id=$1 GROUP BY status`, [req.params.groupId]);
    const counts = Object.fromEntries(rows.map(r => [r.status, r.n]));
    const total = rows.reduce((a, r) => a + r.n, 0);
    res.json({ groupId: req.params.groupId, counts, allowed: total > 0 && counts.yes === total });
  }));

  // Hourly sweep so unanswered requests close as No even if the app never checks in.
  setInterval(() => { const p = getPool(); if (p) expireSaleRequests(p).catch(e => console.error('[jax] expiry sweep', e.message)); }, 60 * 60 * 1000).unref();
}

async function refusePending(pool, deviceId, topic, reason) {
  const { rows } = await pool.query(
    `UPDATE jax_sale_requests SET status='no', decided_at=NOW() WHERE device_id=$1 AND topic=$2 AND status='pending' RETURNING request_id, group_id`,
    [deviceId, topic]
  );
  for (const r of rows) {
    await pool.query(`INSERT INTO jax_sale_responses (request_id, device_id, response) VALUES ($1,$2,$3)`, [r.request_id, deviceId, reason]);
    if (r.group_id) await blockGroup(pool, r.group_id, r.request_id);
  }
}
