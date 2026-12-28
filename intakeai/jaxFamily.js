// Brantvale Jax: family (household) recording.
//
// A Jax computer can set up a family. The computer's owner agrees on the
// computer. Every other adult joins for themselves: the computer shows a
// one-time code, and the person enters it on the /jax/family page on their own
// phone, with their own name and their own "I agree". Nobody can agree for
// someone else.
//
// What it changes: recordings from a family computer may hold as many people
// (and voices) as there are family members who had agreed at the time of the
// recording. More people than that, or any child, and the AI filter still
// deletes the recording. Any member can leave at any time from the same page,
// and the owner can remove anyone from the computer.

import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { makeJaxDeviceAuth } from './jaxStudy.js';
import { audit, open, seal, sealBytes, openBytes } from './jaxSecure.js';

import { CONSENT_VERSION, checkConsentRecord, ensureJaxConsentTable, saveConsentRecord } from './jaxConsentCheck.js';
export const FAMILY_CONSENT_VERSION = CONSENT_VERSION;
// Referral bonus per person who joins through a family's invite link (planned:
// shown as planned until payouts exist). JAX_REFERRAL_BONUS_CENTS changes it.
export const REFERRAL_BONUS_CENTS = () => Number(process.env.JAX_REFERRAL_BONUS_CENTS) || 1000;
const INVITE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_MEMBERS = 8;
const DEVICE_RE = /^[A-Z0-9-]{3,40}$/;
const sha = s => createHash('sha256').update(String(s)).digest();
const cleanName = n => String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);

export async function ensureJaxFamilyTables(pool) {
  await ensureJaxConsentTable(pool); // joining saves a read-through record
  if (!pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS jax_households (
        household_id  UUID PRIMARY KEY,
        owner_device  TEXT NOT NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ended_at      TIMESTAMPTZ
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_jax_households_owner ON jax_households(owner_device) WHERE ended_at IS NULL;
      CREATE TABLE IF NOT EXISTS jax_household_members (
        member_id        UUID PRIMARY KEY,
        household_id     UUID NOT NULL,
        name             TEXT NOT NULL,
        role             TEXT NOT NULL,
        phone_device_id  TEXT,
        leave_hash       BYTEA,
        consent_version  TEXT NOT NULL,
        joined_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        left_at          TIMESTAMPTZ,
        left_reason      TEXT
      );
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS look TEXT;
      -- Children: added by their own parent/guardian, who must prove they're the
      -- parent before the child counts (verify_status 'verified'). Until then the
      -- child is treated like any visitor (held, then blacked out).
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS is_child BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS child_age INTEGER;
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS guardian_member_id UUID;
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS verify_status TEXT;      -- pending | verified | rejected
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS verify_method TEXT;      -- id | call | card | mail
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS verify_contact_enc BYTEA; -- phone + best time (call method)
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS id_image_enc BYTEA;      -- deleted as soon as it's reviewed
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS kid_split TEXT;          -- save_all | half_now (lawyer to confirm)
      ALTER TABLE jax_household_members ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
      -- A record of every parent check: who checked, what they decided, and their
      -- notes (e.g. what was confirmed on the call). No ID images are kept here.
      CREATE TABLE IF NOT EXISTS jax_parent_checks (
        id                  BIGSERIAL PRIMARY KEY,
        guardian_member_id  UUID NOT NULL,
        method              TEXT,
        decision            TEXT NOT NULL,
        reviewer            TEXT NOT NULL,
        notes_enc           BYTEA,
        children            INTEGER NOT NULL,
        decided_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_jax_household_members ON jax_household_members(household_id);
      CREATE TABLE IF NOT EXISTS jax_household_codes (
        code          TEXT PRIMARY KEY,
        household_id  UUID NOT NULL,
        expires_at    TIMESTAMPTZ NOT NULL,
        used_at       TIMESTAMPTZ
      );
      -- One permanent invite link per family. Anyone who opens it can join as a
      -- guest (for themselves only), so clips with them in it can be kept.
      CREATE TABLE IF NOT EXISTS jax_invite_links (
        code          TEXT PRIMARY KEY,
        household_id  UUID NOT NULL UNIQUE,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      -- Who joined through whose link, and the referral bonus planned for it.
      -- No payments exist yet: bonus_status stays 'planned' until payouts start.
      CREATE TABLE IF NOT EXISTS jax_referrals (
        id             BIGSERIAL PRIMARY KEY,
        household_id   UUID NOT NULL,
        member_id      UUID NOT NULL,
        bonus_cents    INTEGER NOT NULL,
        bonus_status   TEXT NOT NULL DEFAULT 'planned',
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE jax_referrals ADD COLUMN IF NOT EXISTS sold_at TIMESTAMPTZ;
      ALTER TABLE jax_referrals ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;
    `);
  } catch (e) {
    console.error('[jax] family table setup failed:', e.message);
  }
}

// How many family members had agreed (and not left) at the time of a recording
// from this device. 0 when the device has no family: the normal one-person rule applies.
// How many people had agreed at the time of a recording from this device:
// { total, kids }. Adults count from when they joined; children only once their
// parent was verified. { 0, 0 } when the device has no family.
export async function familyCountsAt(pool, deviceId, at) {
  const { rows } = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE NOT m.is_child)::int AS adults,
            COUNT(*) FILTER (WHERE m.is_child AND m.verify_status='verified' AND m.verified_at <= $2)::int AS kids
     FROM jax_household_members m JOIN jax_households h USING (household_id)
     WHERE h.owner_device=$1 AND h.created_at <= $2 AND (h.ended_at IS NULL OR h.ended_at > $2)
       AND m.joined_at <= $2 AND (m.left_at IS NULL OR m.left_at > $2)`,
    [deviceId, at]
  );
  const a = rows[0]?.adults || 0, k = rows[0]?.kids || 0;
  return { total: a + k, kids: k };
}
export const familySizeAt = async (pool, deviceId, at) => (await familyCountsAt(pool, deviceId, at)).total;

async function activeHousehold(pool, deviceId) {
  const { rows } = await pool.query(`SELECT household_id, created_at FROM jax_households WHERE owner_device=$1 AND ended_at IS NULL`, [deviceId]);
  return rows[0] || null;
}

async function members(pool, householdId) {
  const { rows } = await pool.query(
    `SELECT member_id, name, role, phone_device_id, joined_at, look, is_child, child_age, verify_status FROM jax_household_members
     WHERE household_id=$1 AND left_at IS NULL ORDER BY joined_at`,
    [householdId]
  );
  return rows.map(r => ({ id: r.member_id, name: r.name, role: r.role, phoneLinked: !!r.phone_device_id, joinedAt: r.joined_at, look: r.look || '',
    isChild: r.is_child, age: r.child_age, verify: r.verify_status }));
}

// Who is in the family on this computer right now, for the observer agents:
// [{ id, name, role, look, phoneDeviceId }]. Empty when there's no family.
// Children are included only once their parent is verified (others are visitors).
export async function familyRoster(pool, ownerDevice) {
  const { rows } = await pool.query(
    `SELECT m.member_id, m.name, m.role, m.look, m.phone_device_id, m.is_child, m.child_age FROM jax_household_members m JOIN jax_households h USING (household_id)
     WHERE h.owner_device=$1 AND h.ended_at IS NULL AND m.left_at IS NULL
       AND (NOT m.is_child OR m.verify_status='verified') ORDER BY m.joined_at`,
    [ownerDevice]
  );
  return rows.map(r => ({ id: r.member_id, name: r.name, role: r.role, look: r.look || '', phoneDeviceId: r.phone_device_id || null, isChild: r.is_child, age: r.child_age }));
}

// Simple per-IP limit for the public join/leave routes (guessing codes).
const tries = new Map();
function tooMany(ip) {
  const now = Date.now();
  for (const [k, v] of tries) if (now - v.start > 15 * 60 * 1000) tries.delete(k);
  const t = tries.get(ip) || { start: now, n: 0 };
  t.n++;
  tries.set(ip, t);
  return t.n > 20;
}

export function registerJaxFamilyRoutes(app, { getPool, ingestKey, codeMatches, adminKey = () => '' }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] family', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  const view = async (pool, h) => (h ? { household: { id: h.household_id, createdAt: h.created_at, members: await members(pool, h.household_id) } } : { household: null });

  // ── Computer (device-authenticated) ──────────────────────────────────────

  // GET /api/jax/family — this computer's family and who is in it.
  app.get('/api/jax/family', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    res.json(await view(d.pool, await activeHousehold(d.pool, d.id)));
  }));

  // POST /api/jax/family { ownerName, adult: true, agree: true } — the owner, at the computer, starts a family.
  app.post('/api/jax/family', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const name = cleanName(req.body?.ownerName);
    if (!name || req.body?.adult !== true || req.body?.agree !== true) return res.status(400).json({ error: 'Your name, age check and agreement are all needed' });
    const existing = await activeHousehold(d.pool, d.id);
    if (existing) return res.json(await view(d.pool, existing));
    const id = randomUUID();
    await d.pool.query(`INSERT INTO jax_households (household_id, owner_device) VALUES ($1,$2)`, [id, d.id]);
    await d.pool.query(
      `INSERT INTO jax_household_members (member_id, household_id, name, role, consent_version) VALUES ($1,$2,$3,'owner',$4)`,
      [randomUUID(), id, name, FAMILY_CONSENT_VERSION]
    );
    await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'family', deviceId: d.id, detail: 'family started; owner agreed' });
    res.json(await view(d.pool, await activeHousehold(d.pool, d.id)));
  }));

  // POST /api/jax/family/code — a one-time code (valid 24 hours) for one family member to join.
  app.post('/api/jax/family/code', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const h = await activeHousehold(d.pool, d.id);
    if (!h) return res.status(404).json({ error: 'Start a family first' });
    if ((await members(d.pool, h.household_id)).length >= MAX_MEMBERS) return res.status(400).json({ error: `A family can have up to ${MAX_MEMBERS} people` });
    await d.pool.query(`DELETE FROM jax_household_codes WHERE household_id=$1 AND used_at IS NULL`, [h.household_id]);
    let code;
    for (let i = 0; i < 5; i++) {
      code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      const r = await d.pool.query(
        `INSERT INTO jax_household_codes (code, household_id, expires_at) VALUES ($1,$2,$3)
         ON CONFLICT (code) DO UPDATE SET household_id=EXCLUDED.household_id, expires_at=EXCLUDED.expires_at, used_at=NULL
           WHERE jax_household_codes.used_at IS NOT NULL OR jax_household_codes.expires_at < NOW()
         RETURNING code`,
        [code, h.household_id, new Date(Date.now() + CODE_TTL_MS)]
      );
      if (r.rows.length) return res.json({ code, expiresAt: Date.now() + CODE_TTL_MS });
    }
    res.status(503).json({ error: 'Try again' });
  }));

  // DELETE /api/jax/family/members/:id — the owner removes someone (not themselves).
  app.delete('/api/jax/family/members/:id', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const h = await activeHousehold(d.pool, d.id);
    if (!h) return res.status(404).json({ error: 'No family' });
    const r = await d.pool.query(
      `UPDATE jax_household_members SET left_at=NOW(), left_reason='removed by owner', id_image_enc=NULL
       WHERE household_id=$1 AND (member_id::text=$2 OR guardian_member_id::text=$2) AND role<>'owner' AND left_at IS NULL`,
      [h.household_id, String(req.params.id)]
    );
    if (r.rowCount) await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'family', deviceId: d.id, detail: 'member removed by owner' });
    res.json(await view(d.pool, h));
  }));

  // PUT /api/jax/family/members/:id/look { look } — the owner describes how to
  // tell this person apart in the room ("older woman, short gray hair"), so the
  // AI can follow the right person without any face matching.
  app.put('/api/jax/family/members/:id/look', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const h = await activeHousehold(d.pool, d.id);
    if (!h) return res.status(404).json({ error: 'No family' });
    const look = String(req.body?.look ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 200);
    await d.pool.query(`UPDATE jax_household_members SET look=$3 WHERE household_id=$1 AND member_id::text=$2 AND left_at IS NULL`, [h.household_id, String(req.params.id), look || null]);
    res.json(await view(d.pool, h));
  }));

  // DELETE /api/jax/family — the owner ends the family. Everyone is removed.
  app.delete('/api/jax/family', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const h = await activeHousehold(d.pool, d.id);
    if (h) {
      await d.pool.query(`UPDATE jax_household_members SET left_at=NOW(), left_reason='family ended' WHERE household_id=$1 AND left_at IS NULL`, [h.household_id]);
      await d.pool.query(`UPDATE jax_households SET ended_at=NOW() WHERE household_id=$1`, [h.household_id]);
      await d.pool.query(`DELETE FROM jax_household_codes WHERE household_id=$1`, [h.household_id]);
      await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'family', deviceId: d.id, detail: 'family ended' });
    }
    res.json({ household: null });
  }));

  // GET /api/jax/family/invite — this family's permanent invite link code (made once).
  app.get('/api/jax/family/invite', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const h = await activeHousehold(d.pool, d.id);
    if (!h) return res.status(404).json({ error: 'Start a family first' });
    let { rows } = await d.pool.query(`SELECT code FROM jax_invite_links WHERE household_id=$1`, [h.household_id]);
    for (let i = 0; !rows.length && i < 5; i++) {
      const code = Array.from(randomBytes(7), b => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join('');
      rows = (await d.pool.query(
        `INSERT INTO jax_invite_links (code, household_id) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING code`, [code, h.household_id])).rows;
    }
    const { rows: refs } = await d.pool.query(
      `SELECT COUNT(*)::int AS n, COALESCE(SUM(bonus_cents),0)::int AS cents FROM jax_referrals WHERE household_id=$1`, [h.household_id]);
    res.json({ code: rows[0].code, referrals: refs[0].n, plannedBonusCents: refs[0].cents, bonusPerPersonCents: REFERRAL_BONUS_CENTS() });
  }));

  // GET /api/jax/family/invite/:code — public: is this link good, and whose family is it.
  app.get('/api/jax/family/invite/:code', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    const { rows } = await pool.query(
      `SELECT m.name FROM jax_invite_links l JOIN jax_households h USING (household_id)
       JOIN jax_household_members m ON m.household_id=h.household_id AND m.role='owner'
       WHERE l.code=$1 AND h.ended_at IS NULL`, [String(req.params.code).toUpperCase().slice(0, 20)]);
    if (!rows.length) return res.status(404).json({ error: 'This invite link is not active.' });
    res.json({ ok: true, ownerFirstName: String(rows[0].name).split(' ')[0] });
  }));

  // POST /api/jax/family/join-invite { invite, name, adult, agree, phoneDeviceId? }
  // A guest joins a family through its permanent link, agreeing for themselves.
  app.post('/api/jax/family/join-invite', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    if (tooMany(req.ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    const code = String(req.body?.invite ?? '').toUpperCase().slice(0, 20);
    const name = cleanName(req.body?.name);
    const phone = String(req.body?.phoneDeviceId ?? '').trim().toUpperCase();
    if (!code || !name || req.body?.adult !== true || req.body?.agree !== true) {
      return res.status(400).json({ error: 'Your name, the age check and your agreement are all needed' });
    }
    const consent = checkConsentRecord(req.body?.consent, 'member');
    if (consent.error) return res.status(400).json({ error: consent.error });
    if (phone && !DEVICE_RE.test(phone)) return res.status(400).json({ error: 'That phone ID does not look right. Leave it empty if unsure.' });
    const { rows } = await pool.query(
      `SELECT l.household_id, h.owner_device FROM jax_invite_links l JOIN jax_households h USING (household_id) WHERE l.code=$1 AND h.ended_at IS NULL`, [code]);
    if (!rows.length) return res.status(404).json({ error: 'This invite link is not active.' });
    if ((await members(pool, rows[0].household_id)).length >= MAX_MEMBERS * 2) return res.status(400).json({ error: 'This family is full.' });
    const memberId = randomUUID();
    const leaveToken = randomBytes(24).toString('hex');
    await pool.query(
      `INSERT INTO jax_household_members (member_id, household_id, name, role, phone_device_id, leave_hash, consent_version)
       VALUES ($1,$2,$3,'guest',$4,$5,$6)`,
      [memberId, rows[0].household_id, name, phone || null, sha(leaveToken), FAMILY_CONSENT_VERSION]);
    await saveConsentRecord(pool, { memberId, record: consent.record });
    await pool.query(`INSERT INTO jax_referrals (household_id, member_id, bonus_cents) VALUES ($1,$2,$3)`, [rows[0].household_id, memberId, REFERRAL_BONUS_CENTS()]);
    await audit(pool, { actor: 'family-page', action: 'write', dataKind: 'family', deviceId: rows[0].owner_device, detail: 'guest joined through invite link and agreed' });
    res.json({ ok: true, memberId, leaveToken });
  }));

  // ── Family members (public page, on their own phone) ─────────────────────

  // POST /api/jax/family/join { code, name, adult: true, agree: true, phoneDeviceId? }
  app.post('/api/jax/family/join', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    if (tooMany(req.ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    const code = String(req.body?.code ?? '').replace(/\D/g, '');
    const name = cleanName(req.body?.name);
    const phone = String(req.body?.phoneDeviceId ?? '').trim().toUpperCase();
    if (code.length !== 6 || !name || req.body?.adult !== true || req.body?.agree !== true) {
      return res.status(400).json({ error: 'The code, your name, the age check and your agreement are all needed' });
    }
    const consent = checkConsentRecord(req.body?.consent, 'member');
    if (consent.error) return res.status(400).json({ error: consent.error });
    if (phone && !DEVICE_RE.test(phone)) return res.status(400).json({ error: 'That phone ID does not look right. Leave it empty if unsure.' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `UPDATE jax_household_codes c SET used_at=NOW() FROM jax_households h
         WHERE c.code=$1 AND c.used_at IS NULL AND c.expires_at > NOW() AND h.household_id=c.household_id AND h.ended_at IS NULL
         RETURNING c.household_id, h.owner_device`,
        [code]
      );
      if (!rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'That code is wrong or used up. Ask for a new code on the computer.' }); }
      const memberId = randomUUID();
      const leaveToken = randomBytes(24).toString('hex');
      await client.query(
        `INSERT INTO jax_household_members (member_id, household_id, name, role, phone_device_id, leave_hash, consent_version)
         VALUES ($1,$2,$3,'member',$4,$5,$6)`,
        [memberId, rows[0].household_id, name, phone || null, sha(leaveToken), FAMILY_CONSENT_VERSION]
      );
      await saveConsentRecord(client, { memberId, record: consent.record });
      await client.query('COMMIT');
      await audit(pool, { actor: 'family-page', action: 'write', dataKind: 'family', deviceId: rows[0].owner_device, detail: 'member joined and agreed' });
      res.json({ ok: true, memberId, leaveToken });
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }));

  // RULE: proving you're the parent is ONLY about whether you're really the
  // child's parent or guardian and really agree. Jax never uses credit checks,
  // bankruptcies, arrest records or any "background" lookup to decide who can
  // join. Hard times are not a reason to keep anyone out.
  //
  // POST /api/jax/family/children — a parent/guardian who has joined (proved by
  // their leave token) adds their own children and picks how to prove they're
  // the parent. { memberId, leaveToken, guardian: true, children: [{ name, age, look }],
  //   method: 'id'|'doc'|'call'|'card'|'mail', idImage?: data URL (ID, or a paper showing you're the parent),
  //   phone?, bestTime?, split: 'save_all'|'half_now' }
  // Children don't count (they're treated as visitors) until Brantvale verifies the parent.
  app.post('/api/jax/family/children', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    if (tooMany(req.ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    const b = req.body || {};
    const { rows } = await pool.query(
      `SELECT member_id, household_id, leave_hash, is_child FROM jax_household_members WHERE member_id::text=$1 AND left_at IS NULL`, [String(b.memberId ?? '')]);
    const parent = rows[0];
    if (!parent || parent.is_child || !b.leaveToken || !timingSafeEqual(parent.leave_hash, sha(String(b.leaveToken)))) return res.status(404).json({ error: 'Join first, then add your children.' });
    if (b.guardian !== true) return res.status(400).json({ error: 'Only a parent or legal guardian can add a child.' });
    const kids = (Array.isArray(b.children) ? b.children : []).slice(0, 6).map(k => ({
      name: cleanName(k?.name), age: Math.round(Number(k?.age)), look: String(k?.look ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 200),
    }));
    if (!kids.length || kids.some(k => !k.name || !(k.age >= 0 && k.age < 18))) return res.status(400).json({ error: 'Each child needs a first name and an age under 18.' });
    const method = ['id', 'doc', 'call', 'card', 'mail'].includes(b.method) ? b.method : null;
    if (!method) return res.status(400).json({ error: 'Pick how you will prove you are the parent.' });
    let idImage = null;
    if (method === 'id' || method === 'doc') {
      const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.idImage || ''));
      if (!m) return res.status(400).json({ error: method === 'id' ? 'Add a clear photo of your ID.' : 'Add a clear photo of the paper.' });
      idImage = Buffer.from(m[2], 'base64');
      if (idImage.length > 1_500_000) return res.status(400).json({ error: 'That photo is too big. Try again.' });
    }
    const phone = String(b.phone ?? '').replace(/[^\d+() -]/g, '').slice(0, 30);
    if (method === 'call' && phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Add a phone number we can call.' });
    const split = b.split === 'half_now' ? 'half_now' : 'save_all';
    const contact = method === 'call' ? seal({ phone, bestTime: String(b.bestTime ?? '').slice(0, 100) }) : null;
    const added = [];
    for (const k of kids) {
      const id = randomUUID();
      await pool.query(
        `INSERT INTO jax_household_members (member_id, household_id, name, role, consent_version, is_child, child_age, look, guardian_member_id,
           verify_status, verify_method, verify_contact_enc, id_image_enc, kid_split)
         VALUES ($1,$2,$3,'child',$4,TRUE,$5,$6,$7,'pending',$8,$9,$10,$11)`,
        [id, parent.household_id, k.name, FAMILY_CONSENT_VERSION, k.age, k.look || null, parent.member_id, method, contact, idImage ? sealBytes(idImage) : null, split]);
      added.push({ id, name: k.name });
      idImage = null; // stored once, on the first child only
    }
    await audit(pool, { actor: 'family-page', action: 'write', dataKind: 'family', detail: `parent added ${added.length} child(ren); verification by ${method}` });
    res.json({ ok: true, children: added, verify: method });
  }));

  // ── Brantvale checks the parent (owner/admin: X-Jax-Admin = JAX_ADMIN_KEY) ─
  const admin = (req, res) => {
    const pool = getPool();
    if (!adminKey()) { res.status(503).json({ error: 'JAX_ADMIN_KEY is not set' }); return null; }
    if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) { res.status(401).json({ error: 'Wrong admin key' }); return null; }
    if (!pool) { res.status(503).json({ error: 'No database' }); return null; }
    return pool;
  };

  // GET /api/jax/admin/verify — parents waiting to be checked, with their ID photo
  // or call details. Viewing an ID is written to the audit log.
  app.get('/api/jax/admin/verify', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const { rows } = await pool.query(
      `SELECT k.member_id, k.name, k.child_age, k.verify_method, k.verify_contact_enc, k.id_image_enc, k.kid_split, k.joined_at,
              g.member_id AS guardian_id, g.name AS guardian_name, o.name AS owner_name
       FROM jax_household_members k
       JOIN jax_household_members g ON g.member_id = k.guardian_member_id
       JOIN jax_household_members o ON o.household_id = k.household_id AND o.role='owner' AND o.left_at IS NULL
       WHERE k.is_child AND k.verify_status='pending' AND k.left_at IS NULL ORDER BY k.joined_at`);
    const byParent = new Map();
    for (const r of rows) {
      const p = byParent.get(r.guardian_id) || { guardianId: r.guardian_id, parent: r.guardian_name, family: r.owner_name, method: r.verify_method, split: r.kid_split, askedAt: r.joined_at, children: [], idImage: null, contact: null };
      p.children.push({ name: r.name, age: r.child_age });
      if (r.id_image_enc && !p.idImage) p.idImage = `data:image/jpeg;base64,${openBytes(r.id_image_enc).toString('base64')}`;
      if (r.verify_contact_enc && !p.contact) p.contact = open(r.verify_contact_enc);
      byParent.set(r.guardian_id, p);
    }
    const list = [...byParent.values()];
    if (list.some(p => p.idImage)) await audit(pool, { actor: 'admin', action: 'read', dataKind: 'parent_id', records: list.filter(p => p.idImage).length, detail: 'parent ID review' });
    res.json({ waiting: list });
  }));

  // POST /api/jax/admin/verify/:guardianId { decision: 'approve' | 'reject', reviewer, notes? }
  // Approving makes that parent's children count from now on. Either way the ID
  // photo and call details are deleted right away.
  app.post('/api/jax/admin/verify/:guardianId', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const ok = req.body?.decision === 'approve';
    if (!ok && req.body?.decision !== 'reject') return res.status(400).json({ error: 'decision must be approve or reject' });
    const reviewer = cleanName(req.body?.reviewer);
    if (!reviewer) return res.status(400).json({ error: 'Type your name, so there is a record of who checked.' });
    const notes = String(req.body?.notes ?? '').trim().slice(0, 2000);
    const { rows: m } = await pool.query(
      `SELECT verify_method FROM jax_household_members WHERE guardian_member_id::text=$1 AND is_child AND verify_status='pending' LIMIT 1`, [String(req.params.guardianId)]);
    const r = await pool.query(
      `UPDATE jax_household_members SET verify_status=$2, verified_at = CASE WHEN $2='verified' THEN NOW() ELSE NULL END,
         id_image_enc=NULL, verify_contact_enc=NULL
       WHERE guardian_member_id::text=$1 AND is_child AND verify_status='pending' AND left_at IS NULL`,
      [String(req.params.guardianId), ok ? 'verified' : 'rejected']);
    if (r.rowCount) await pool.query(
      `INSERT INTO jax_parent_checks (guardian_member_id, method, decision, reviewer, notes_enc, children) VALUES ($1,$2,$3,$4,$5,$6)`,
      [String(req.params.guardianId), m[0]?.verify_method || null, ok ? 'approved' : 'rejected', reviewer, notes ? seal(notes) : null, r.rowCount]);
    await audit(pool, { actor: `admin:${reviewer}`, action: 'write', dataKind: 'parent_id', records: r.rowCount, detail: `parent ${ok ? 'approved' : 'rejected'}; ID deleted` });
    res.json({ ok: true, children: r.rowCount });
  }));

  // POST /api/jax/family/leave { memberId, leaveToken } — a member leaves. Takes effect at once.
  app.post('/api/jax/family/leave', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    if (tooMany(req.ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    const id = String(req.body?.memberId ?? '');
    const token = String(req.body?.leaveToken ?? '');
    const { rows } = await pool.query(`SELECT leave_hash FROM jax_household_members WHERE member_id::text=$1 AND left_at IS NULL`, [id]);
    const want = rows[0]?.leave_hash;
    if (!want || !token || !timingSafeEqual(want, sha(token))) return res.status(404).json({ error: 'Not found, or you already left' });
    await pool.query(`UPDATE jax_household_members SET left_at=NOW(), left_reason='left' WHERE member_id::text=$1`, [id]);
    await pool.query(`UPDATE jax_household_members SET left_at=NOW(), left_reason='parent left', id_image_enc=NULL WHERE guardian_member_id::text=$1 AND left_at IS NULL`, [id]);
    await audit(pool, { actor: 'family-page', action: 'write', dataKind: 'family', detail: 'member left' });
    res.json({ ok: true });
  }));
}
