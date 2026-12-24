// Brantvale Jax: car trips, group sessions, and the controlled export.
//
// Car trips: recorded on the phone while it's connected to a car; summary and
//   route are encrypted. Route and precise location are sensitive: they're only
//   released for devices that said Yes to a sale request for 'route' /
//   'precise_location'.
// Group sessions: every 15 minutes, devices with Group sessions + Sensors on
//   that were within GROUP_RADIUS_M of each other in the same 15-minute slot
//   are tagged as a group session with a shared group ID. Back-to-back slots
//   with the same members extend the same session.
// Export: the only way for an outside system to read Jax data. Needs a key
//   listed in JAX_APPROVED_SYSTEMS; health data only for systems marked
//   health:true; every export is written to the audit log.

import { randomUUID } from 'crypto';
import { makeJaxDeviceAuth } from './jaxStudy.js';
import { exportFindings } from './jaxAgents.js';
import { ASK, consentedDevices } from './jaxProof.js';
import { approvedSystem, audit, isHealthMedia, isHealthSample, isHealthTopic, open, seal } from './jaxSecure.js';

const GROUP_RADIUS_M = 60;
const SLOT_MS = 15 * 60 * 1000;
const EXPORT_MAX = 5000;

export async function ensureJaxDataTables(pool) {
  if (!pool) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS jax_trips (
        device_id    TEXT NOT NULL,
        trip_id      TEXT NOT NULL,
        started_at   TIMESTAMPTZ NOT NULL,
        ended_at     TIMESTAMPTZ NOT NULL,
        summary_enc  BYTEA NOT NULL,
        route_enc    BYTEA,
        received_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (device_id, trip_id)
      );
      CREATE TABLE IF NOT EXISTS jax_groups (
        group_id     UUID PRIMARY KEY,
        started_at   TIMESTAMPTZ NOT NULL,
        ended_at     TIMESTAMPTZ NOT NULL,
        members_key  TEXT NOT NULL,
        member_count INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_jax_groups_key ON jax_groups(members_key, ended_at);
      CREATE TABLE IF NOT EXISTS jax_group_members (
        group_id     UUID NOT NULL,
        device_id    TEXT NOT NULL,
        PRIMARY KEY (group_id, device_id)
      );
      CREATE TABLE IF NOT EXISTS jax_group_runs (
        slot_start   TIMESTAMPTZ PRIMARY KEY
      );
    `);
  } catch (e) {
    console.error('[jax] data table setup failed:', e.message);
  }
}

const toRad = x => (x * Math.PI) / 180;
export function metres(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// Groups devices that were near each other in one 15-minute slot.
export async function matchGroupsForSlot(pool, slotStart) {
  const slotEnd = new Date(slotStart.getTime() + SLOT_MS);
  const { rows } = await pool.query(
    `SELECT s.device_id, s.data_enc, s.sampled_at FROM jax_samples s
     WHERE s.kind='location' AND s.sampled_at >= $1 AND s.sampled_at < $2
       AND EXISTS (SELECT 1 FROM jax_device_settings g WHERE g.device_id=s.device_id AND g.data_type='groups' AND g.enabled)
     ORDER BY s.sampled_at DESC`,
    [slotStart, slotEnd]
  );
  const pos = new Map(); // latest position per device in the slot
  for (const r of rows) {
    if (pos.has(r.device_id)) continue;
    const d = open(r.data_enc);
    if (Number.isFinite(d?.latitude) && Number.isFinite(d?.longitude)) pos.set(r.device_id, { lat: d.latitude, lng: d.longitude });
  }
  const ids = [...pos.keys()].sort();
  const parent = Object.fromEntries(ids.map(i => [i, i]));
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++)
      if (metres(pos.get(ids[i]), pos.get(ids[j])) <= GROUP_RADIUS_M) parent[find(ids[i])] = find(ids[j]);
  const groups = {};
  for (const i of ids) (groups[find(i)] ||= []).push(i);
  let made = 0;
  for (const members of Object.values(groups)) {
    if (members.length < 2) continue;
    const key = members.join(',');
    // Same members in the slot just before: extend that session.
    const prev = await pool.query(
      `SELECT group_id FROM jax_groups WHERE members_key=$1 AND ended_at >= $2 ORDER BY ended_at DESC LIMIT 1`,
      [key, slotStart]
    );
    if (prev.rows.length) {
      await pool.query(`UPDATE jax_groups SET ended_at=GREATEST(ended_at,$2) WHERE group_id=$1`, [prev.rows[0].group_id, slotEnd]);
    } else {
      const gid = randomUUID();
      await pool.query(`INSERT INTO jax_groups (group_id, started_at, ended_at, members_key, member_count) VALUES ($1,$2,$3,$4,$5)`, [gid, slotStart, slotEnd, key, members.length]);
      for (const m of members) await pool.query(`INSERT INTO jax_group_members (group_id, device_id) VALUES ($1,$2)`, [gid, m]);
      made++;
    }
  }
  return made;
}

// Runs every finished slot from the last 6 hours that hasn't been run yet.
async function runGroupMatcher(pool) {
  const now = Date.now();
  const lastDone = Math.floor(now / SLOT_MS) * SLOT_MS - SLOT_MS; // newest fully finished slot
  for (let t = lastDone - 23 * SLOT_MS; t <= lastDone; t += SLOT_MS) {
    const slot = new Date(t);
    const ins = await pool.query(`INSERT INTO jax_group_runs (slot_start) VALUES ($1) ON CONFLICT DO NOTHING RETURNING slot_start`, [slot]);
    if (ins.rows.length) await matchGroupsForSlot(pool, slot);
  }
}

export function registerJaxDataRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax]', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  // POST /api/jax/trips — { trips: [{ id, startedAt, endedAt, distanceM, maxSpeedMps, avgSpeedMps,
  //   hardBrakes, hardTurns, car: { name, type }, route: [[t, lat, lng, speedMps, heading], ...] }] }
  app.post('/api/jax/trips', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const trips = Array.isArray(req.body?.trips) ? req.body.trips.slice(0, 50) : [];
    let stored = 0;
    for (const t of trips) {
      if (typeof t?.id !== 'string' || t.id.length > 120 || !Number.isFinite(t.startedAt) || !Number.isFinite(t.endedAt)) continue;
      const route = Array.isArray(t.route) ? t.route.slice(0, 20000) : [];
      const summary = {
        distanceM: Number(t.distanceM) || 0, maxSpeedMps: Number(t.maxSpeedMps) || 0, avgSpeedMps: Number(t.avgSpeedMps) || 0,
        hardBrakes: Number(t.hardBrakes) || 0, hardTurns: Number(t.hardTurns) || 0,
        car: { name: String(t.car?.name || '').slice(0, 120), type: String(t.car?.type || '').slice(0, 40) },
        points: route.length,
      };
      const r = await d.pool.query(
        `INSERT INTO jax_trips (device_id, trip_id, started_at, ended_at, summary_enc, route_enc)
         VALUES ($1,$2,to_timestamp($3/1000.0),to_timestamp($4/1000.0),$5,$6) ON CONFLICT DO NOTHING`,
        [d.id, t.id, t.startedAt, t.endedAt, seal(summary), seal(route)]
      );
      stored += r.rowCount;
    }
    res.json({ ok: true, received: trips.length, stored });
  }));

  // GET /api/jax/admin/export?kind=answers|samples|trips|media|groups&since=ISO
  // Headers: X-Jax-System (name) and X-Jax-System-Key. Only approved systems; health data
  // only for systems approved for health; sensitive topics, route and precise location only
  // for devices that said Yes to that sale. Every export is audited.
  app.get('/api/jax/admin/export', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    const sys = approvedSystem(req.get('x-jax-system') || '', req.get('x-jax-system-key') || '');
    if (!sys) {
      await audit(pool, { actor: `refused:${String(req.get('x-jax-system') || 'unknown').slice(0, 60)}`, action: 'refused', dataKind: 'export' }).catch(() => {});
      return res.status(401).json({ error: 'Not an approved system', message: ASK });
    }
    // Selling lock: nothing leaves Jax until a lawyer has reviewed consent, kids
    // and visitors. The owner unlocks it by setting JAX_SALES_UNLOCKED=yes on Railway.
    if (process.env.JAX_SALES_UNLOCKED !== 'yes') return res.status(423).json({ error: 'Sales are locked until legal review (JAX_SALES_UNLOCKED)' });
    const kind = String(req.query.kind || '');
    const since = new Date(String(req.query.since || 0));
    if (Number.isNaN(since.getTime())) return res.status(400).json({ error: 'Bad since' });
    const actor = `system:${sys.name}`;
    const yesFor = async topic => new Set((await pool.query(`SELECT DISTINCT device_id FROM jax_sale_requests WHERE topic=$1 AND status='yes'`, [topic])).rows.map(r => r.device_id));
    let out = [];

    if (kind === 'answers') {
      const { rows } = await pool.query(
        `SELECT a.device_id, a.question_id, a.topic, a.kind, a.answer_enc, a.note_enc, a.answered_at FROM jax_answers a
         WHERE NOT a.skipped AND a.answered_at >= $1 ORDER BY a.answered_at LIMIT $2`, [since, EXPORT_MAX]);
      const yes = {};
      for (const r of rows) {
        if (r.topic) {
          if (isHealthTopic(r.topic) && !sys.health) continue;
          yes[r.topic] ||= await yesFor(r.topic);
          if (!yes[r.topic].has(r.device_id)) continue;
        }
        out.push({ deviceId: r.device_id, questionId: r.question_id, topic: r.topic, answer: open(r.answer_enc), note: r.note_enc ? open(r.note_enc) : null, answeredAt: r.answered_at });
      }
      const health = out.filter(o => isHealthTopic(o.topic)).length;
      if (health) await audit(pool, { actor, action: 'export', dataKind: 'health_answers', records: health });
    } else if (kind === 'samples') {
      const { rows } = await pool.query(`SELECT device_id, sample_id, kind, sampled_at, data_enc FROM jax_samples WHERE sampled_at >= $1 ORDER BY sampled_at LIMIT $2`, [since, EXPORT_MAX]);
      const locYes = await yesFor('precise_location');
      for (const r of rows) {
        if (isHealthSample(r.kind) && !sys.health) continue;
        if (r.kind === 'location' && !locYes.has(r.device_id)) continue;
        out.push({ deviceId: r.device_id, kind: r.kind, at: r.sampled_at, data: open(r.data_enc) });
      }
      // Owner's rule: never sell location data alone. A person's location points go
      // out only alongside their other data in the same export, never by themselves.
      const hasOther = new Set(out.filter(o => o.kind !== 'location').map(o => o.deviceId));
      out = out.filter(o => o.kind !== 'location' || hasOther.has(o.deviceId));
      const health = out.filter(o => isHealthSample(o.kind)).length;
      if (health) await audit(pool, { actor, action: 'export', dataKind: 'wearable', records: health });
    } else if (kind === 'trips') {
      const routeYes = await yesFor('route');
      const { rows } = await pool.query(`SELECT device_id, trip_id, started_at, ended_at, summary_enc, route_enc FROM jax_trips WHERE started_at >= $1 ORDER BY started_at LIMIT $2`, [since, EXPORT_MAX]);
      out = rows.map(r => ({
        deviceId: r.device_id, tripId: r.trip_id, startedAt: r.started_at, endedAt: r.ended_at, ...open(r.summary_enc),
        route: routeYes.has(r.device_id) ? open(r.route_enc) : null, // route only with that device's Yes
      }));
    } else if (kind === 'media') {
      const { rows } = await pool.query(`SELECT device_id, media_id, kind, mime, recorded_at FROM jax_media WHERE status='clean' AND recorded_at >= $1 ORDER BY recorded_at LIMIT $2`, [since, EXPORT_MAX]);
      out = rows.filter(r => sys.health || !isHealthMedia(r.kind)).map(r => ({ deviceId: r.device_id, mediaId: r.media_id, kind: r.kind, mime: r.mime, recordedAt: r.recorded_at }));
      const health = out.filter(o => isHealthMedia(o.kind)).length;
      if (health) await audit(pool, { actor, action: 'export', dataKind: 'sleep_sounds', records: health, detail: 'list only' });
    } else if (kind === 'groups') {
      const { rows } = await pool.query(
        `SELECT g.group_id, g.started_at, g.ended_at, array_agg(m.device_id ORDER BY m.device_id) AS members
         FROM jax_groups g JOIN jax_group_members m USING (group_id) WHERE g.started_at >= $1 GROUP BY g.group_id ORDER BY g.started_at LIMIT $2`, [since, EXPORT_MAX]);
      out = rows.map(r => ({ groupId: r.group_id, startedAt: r.started_at, endedAt: r.ended_at, members: r.members }));
    } else if (kind === 'agent_findings') {
      out = await exportFindings(pool, since, sys, yesFor);
      const health = out.length && sys.health ? (await pool.query(`SELECT COUNT(*)::int n FROM jax_agent_findings WHERE uses_health AND day >= $1`, [since])).rows[0].n : 0;
      if (health) await audit(pool, { actor, action: 'export', dataKind: 'agent_findings_health', records: health });
    } else {
      return res.status(400).json({ error: 'kind must be answers, samples, trips, media, groups or agent_findings' });
    }
    // No yes on file, or a yes that was taken back: that device's data does not leave.
    const yes = await consentedDevices(pool);
    const who = o => o.members || [o.deviceId];
    out = out.filter(o => who(o).every(id => yes.has(id)));
    // Chain of custody: every device's release is written down under that device.
    const counts = new Map();
    for (const o of out) for (const id of who(o)) counts.set(id, (counts.get(id) || 0) + 1);
    for (const [id, n] of counts) await audit(pool, { actor, action: 'export', dataKind: kind, deviceId: id, records: n });
    await audit(pool, { actor, action: 'export', dataKind: kind, records: out.length, detail: `since ${since.toISOString()}` });
    res.json({ kind, count: out.length, records: out, consent: Object.fromEntries([...counts.keys()].map(id => [id, yes.get(id)])) });
  }));

  setInterval(() => { const p = getPool(); if (p) runGroupMatcher(p).catch(e => console.error('[jax] group matcher', e.message)); }, 5 * 60 * 1000).unref();
}
