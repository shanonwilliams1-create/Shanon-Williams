// Settings the owner can change from the server without rebuilding the apps
// (PUT /api/jax/admin/question-settings with the admin key).
const DEFAULTS = {
  everyMinutes: 30, // a question pops up this often while people are awake
  fromHour: 9,      // no questions before this hour (phone/computer local time)
  toHour: 21,       // ...or from this hour on
  aiPerDay: 10,     // most "why" questions the observer agents ask one person per day
};
const LIMITS = { everyMinutes: [10, 240], fromHour: [0, 23], toHour: [1, 24], aiPerDay: [0, 30] };

export async function ensureJaxSettingsTable(pool) {
  if (!pool) return;
  await pool.query(`CREATE TABLE IF NOT EXISTS jax_settings (key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
}

export async function getQuestionSettings(pool) {
  try {
    const { rows } = await pool.query(`SELECT value FROM jax_settings WHERE key='questions'`);
    return { ...DEFAULTS, ...(rows[0]?.value || {}) };
  } catch {
    return { ...DEFAULTS };
  }
}

// Returns { settings } or { error }.
export async function setQuestionSettings(pool, patch) {
  const next = await getQuestionSettings(pool);
  for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
    if (patch?.[k] === undefined) continue;
    const v = Number(patch[k]);
    if (!Number.isInteger(v) || v < lo || v > hi) return { error: `${k} must be a whole number from ${lo} to ${hi}` };
    next[k] = v;
  }
  if (next.fromHour >= next.toHour) return { error: 'fromHour must be before toHour' };
  await pool.query(
    `INSERT INTO jax_settings (key, value, updated_at) VALUES ('questions', $1::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=NOW()`, [JSON.stringify(next)]);
  return { settings: next };
}
