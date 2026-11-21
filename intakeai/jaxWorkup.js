// Brantvale Jax: a person's "workup" — a live tally of everything THIS device
// has contributed, how complete they are, and an ESTIMATED value.
//
// Device-authenticated: a device only ever sees its own workup. Worked up fresh
// from the database on every request, so the numbers are always current.
//
// The value is an ESTIMATE, not money earned. Nothing has sold yet; people are
// paid their 50/50 share (after costs) when their data actually sells. The
// per-unit cents below are a rough guess meant to motivate, and are easy to
// change once real sales set real prices. Never present this as money owed.

import { makeJaxDeviceAuth } from './jaxStudy.js';

// Rough ESTIMATE value per item, in cents. Tune freely — not a promise.
const VALUE_CENTS = {
  event: 1,         // a usage event (app opened, etc.)
  answer: 15,       // an answered question
  photo: 25,        // a kept photo
  clip: 60,         // a kept video or sound clip
  sample: 20,       // a shared gallery item
  trip: 20,         // a recorded drive
  healthEntry: 150, // a doctor-visit / health note (premium)
  medicine: 100,    // a medicine on file
};

export function registerJaxWorkupRoutes(app, { getPool, ingestKey, codeMatches }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] workup', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };

  app.get('/api/jax/me/workup', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const one = async (sql, params = [d.id]) => { try { return (await d.pool.query(sql, params)).rows[0] || {}; } catch { return {}; } };
    const rows = async (sql, params = [d.id]) => { try { return (await d.pool.query(sql, params)).rows; } catch { return []; } };

    const events = Number((await one(`SELECT COUNT(*)::int AS n FROM jax_events WHERE participant_id=$1`)).n || 0);
    const ans = await one(`SELECT COUNT(*) FILTER (WHERE NOT skipped)::int AS answered, COUNT(*) FILTER (WHERE skipped)::int AS skipped FROM jax_answers WHERE device_id=$1`);
    const answered = Number(ans.answered || 0), skipped = Number(ans.skipped || 0);
    const samples = Number((await one(`SELECT COUNT(*)::int AS n FROM jax_samples WHERE device_id=$1`)).n || 0);
    const trips = Number((await one(`SELECT COUNT(*)::int AS n FROM jax_trips WHERE device_id=$1`)).n || 0);
    const healthEntries = Number((await one(`SELECT COUNT(*)::int AS n FROM jax_health_entries WHERE device_id=$1`)).n || 0);
    const medicines = Number((await one(`SELECT COUNT(*)::int AS n FROM jax_health_meds WHERE device_id=$1`)).n || 0);
    const aboutMe = ((await rows(`SELECT 1 FROM jax_contacts WHERE device_id=$1 LIMIT 1`)).length > 0);

    // Kept media, split into photos vs clips, and weighted by the AI's value
    // rating (rare/odd = high, common = low). The weight is what makes "odd shit
    // is high value" show up in the estimate.
    const TIER_WEIGHT = { high: 3, normal: 1, low: 0.3 };
    const media = await rows(`SELECT kind, status, COALESCE(value_tier,'normal') AS tier, COUNT(*)::int AS n FROM jax_media WHERE device_id=$1 GROUP BY 1,2,3`);
    let photos = 0, clips = 0, held = 0, mediaTotal = 0, highValue = 0, lowValue = 0, mediaCents = 0;
    for (const m of media) {
      const n = Number(m.n || 0); mediaTotal += n;
      if (m.status === 'held') held += n;
      if (m.status !== 'clean') continue;
      const isPhoto = String(m.kind).toLowerCase() === 'photo';
      if (isPhoto) photos += n; else clips += n;
      if (m.tier === 'high') highValue += n; else if (m.tier === 'low') lowValue += n;
      mediaCents += n * (isPhoto ? VALUE_CENTS.photo : VALUE_CENTS.clip) * (TIER_WEIGHT[m.tier] ?? 1);
    }

    const cents =
      events * VALUE_CENTS.event +
      answered * VALUE_CENTS.answer +
      mediaCents +
      samples * VALUE_CENTS.sample +
      trips * VALUE_CENTS.trip +
      healthEntries * VALUE_CENTS.healthEntry +
      medicines * VALUE_CENTS.medicine;

    // Completion: the areas a person can contribute. Each done or not.
    const items = [
      { key: 'aboutMe', label: 'About me filled in', done: aboutMe, hint: 'Add your name, contact and payout.' },
      { key: 'questions', label: 'Answered questions', done: answered > 0, hint: 'Answer a few questions — each one adds value.' },
      { key: 'shared', label: 'Shared photos or videos', done: (samples + photos + clips) > 0, hint: 'Share from your gallery to get paid for it.' },
      { key: 'recording', label: 'Recording used', done: mediaTotal > 0, hint: 'Turn on recording when you want to.' },
      { key: 'health', label: 'Health added', done: (healthEntries + medicines) > 0, hint: 'Add doctor visits or medicines (paid extra).' },
    ];
    const percent = Math.round((items.filter(i => i.done).length / items.length) * 100);

    res.json({
      estimate: {
        cents,
        dollars: Math.round(cents) / 100,
        note: 'An estimate only — a rough guess, not money earned. Nothing has sold yet. When your data sells, you get half of what is left after costs.',
      },
      paidSoFarCents: 0, // real money paid; stays 0 until payouts exist
      completion: { percent, items },
      counts: { events, answered, skipped, photos, clips, held, highValue, lowValue, samples, trips, healthEntries, medicines },
    });
  }));
}
