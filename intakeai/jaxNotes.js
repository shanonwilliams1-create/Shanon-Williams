// Brantvale Jax: "What the AI noted" — a device reads the AI's notes about its
// OWN data: the filter's verdict and one-line description of each recording,
// and what the analysis agents worked out, plus their open questions.
//
// Never the recordings themselves and never transcripts (that would be a person
// listening). Only the device that sent the data can read these notes, so
// nobody sees notes about anyone else's data. Health-related reads are audited.

import { makeJaxDeviceAuth } from './jaxStudy.js';
import { audit, open } from './jaxSecure.js';

const safeOpen = buf => { try { return buf ? open(buf) : null; } catch { return null; } };

export function registerJaxNotesRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] notes', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  // GET /api/jax/notes — this device's recent AI notes.
  app.get('/api/jax/notes', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const media = (await d.pool.query(
      `SELECT media_id, kind, status, filter_note, recorded_at, filtered_at, description_enc FROM jax_media
       WHERE device_id=$1 ORDER BY recorded_at DESC LIMIT 30`,
      [d.id]
    )).rows.map(r => {
      const desc = safeOpen(r.description_enc);
      return {
        id: r.media_id, kind: r.kind, recordedAt: r.recorded_at, checkedAt: r.filtered_at,
        status: r.status, // pending | clean | removed
        verdict: r.filter_note,
        caption: desc?.caption || null,
        tags: Array.isArray(desc?.tags) ? desc.tags : [],
      };
    });

    let findings = [], flags = [];
    try {
      findings = (await d.pool.query(
        `SELECT agent, day, finding_type, finding_enc, confidence, uses_health FROM jax_agent_findings
         WHERE device_id=$1 AND day >= CURRENT_DATE - 7 ORDER BY day DESC, agent LIMIT 60`,
        [d.id]
      )).rows.map(r => ({ agent: r.agent, day: r.day, type: r.finding_type, confidence: r.confidence, health: r.uses_health, value: safeOpen(r.finding_enc) }));
      flags = (await d.pool.query(
        `SELECT agent, day, question, reason FROM jax_agent_flags
         WHERE device_id=$1 AND resolved_at IS NULL ORDER BY day DESC LIMIT 30`,
        [d.id]
      )).rows;
    } catch { /* agent tables not set up yet */ }

    // Observer agents: newest observations of each clip (scene + each person).
    let observations = [], questions = [];
    try {
      observations = (await d.pool.query(
        `SELECT media_id, subject, subject_name, recorded_at, answers_enc FROM jax_observations
         WHERE device_id=$1 ORDER BY recorded_at DESC, subject LIMIT 40`,
        [d.id]
      )).rows.map(r => ({ mediaId: r.media_id, subject: r.subject === 'scene' ? 'scene' : 'person', name: r.subject_name, recordedAt: r.recorded_at, value: safeOpen(r.answers_enc) }));
      // Questions the AI asked on this device, with this device's answers.
      questions = (await d.pool.query(
        `SELECT q.question_id, q.prompt, q.about, q.for_name, q.kind, q.created_at, q.answered_at, q.skipped, a.answer_enc, a.note_enc
         FROM jax_ai_questions q LEFT JOIN LATERAL (
           SELECT answer_enc, note_enc FROM jax_answers x WHERE x.question_id=q.question_id AND x.device_id=$1 ORDER BY x.answered_at DESC LIMIT 1
         ) a ON TRUE
         WHERE q.target_device=$1 ORDER BY q.created_at DESC LIMIT 30`,
        [d.id]
      )).rows.map(r => ({ prompt: r.prompt, about: r.about, forName: r.for_name, askedAt: r.created_at, answeredAt: r.answered_at, skipped: r.skipped, answer: safeOpen(r.answer_enc), note: safeOpen(r.note_enc) }));
    } catch { /* observer tables not set up yet */ }

    const healthRead = findings.filter(f => f.health).length;
    if (healthRead) await audit(d.pool, { actor: `device:${d.id}`, action: 'read', dataKind: 'agent_findings', deviceId: d.id, records: healthRead, detail: 'own AI notes' });
    res.json({ media, findings, flags, observations, questions });
  }));
}
