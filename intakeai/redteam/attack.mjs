// Jax red team: starts a throwaway copy of the Jax server (harness.mjs) and
// attacks it the way an outsider, a stranger with the app, or a nosy family
// member would. Prints a plain-English report; exits 1 if anything got in.
//
// Run: bash intakeai/redteam/run.sh
// Add a new attack: write it as  attack('Short name', 'level', async () => { ... })
// and call broke('what happened', 'how to fix') when it succeeds.
import { randomBytes, randomUUID } from 'crypto';
import { writeFileSync } from 'fs';
import { startTarget, INGEST_KEY, ADMIN_KEY } from './harness.mjs';

const { pool, server, base } = await startTarget();
const results = [];
let current;
// Each attack comes from its own pretend internet address, so one attack being
// blocked for guessing doesn't hide what the next attack can do. (The copy trusts
// one proxy hop like production, so X-Forwarded-For plays the visitor's address.)
let ip = '10.0.0.1', ipN = 1;
const attack = async (name, level, fn) => {
  current = { name, level, broke: [], error: null };
  ip = `10.0.${Math.floor(++ipN / 250)}.${ipN % 250 + 1}`;
  try { await fn(); } catch (e) { current.error = e.message; }
  results.push(current);
};
const broke = (what, fix) => current.broke.push({ what, fix });

const dev = () => ({ id: 'RT-' + randomBytes(6).toString('hex').toUpperCase(), secret: randomBytes(32).toString('hex') });
const H = (d, extra = {}) => ({ 'content-type': 'application/json', 'x-jax-key': INGEST_KEY, ...(d ? { 'x-jax-device': d.id, 'x-jax-secret': d.secret } : {}), ...extra });
const call = async (method, path, { headers = {}, body, raw } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'x-forwarded-for': ip, ...headers }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, text, json };
};
const CANARY = 'CANARY-' + randomBytes(8).toString('hex');

// Two families: the victim (A) and the attacker (B), each with real-looking data.
const A = dev(), B = dev();
await call('GET', '/api/jax/topics', { headers: H(A) });
await call('GET', '/api/jax/topics', { headers: H(B) });
await call('PUT', '/api/jax/topics', { headers: H(A), body: { topics: { health: true } } });
await call('PUT', '/api/jax/topics', { headers: H(B), body: { topics: { health: true } } });
const famA = await call('POST', '/api/jax/family', { headers: H(A), body: { ownerName: 'Victim Owner', adult: true, agree: true } });
await call('POST', '/api/jax/family', { headers: H(B), body: { ownerName: 'Attacker Owner', adult: true, agree: true } });
const healthA = await call('POST', '/api/jax/health', { headers: H(A), body: { kind: 'visit', text: `Doctor said ${CANARY}` } });
const healthId = healthA.json?.id;
const medA = await call('POST', '/api/jax/health/meds', { headers: H(A), body: { name: `Pill ${CANARY}`, dose: '10 mg', often: 'daily' } });
const medId = medA.json?.id;
await call('POST', '/api/jax/feedback', { headers: H(A), body: { kind: 'idea', text: `Idea ${CANARY}` } });
await call('PUT', '/api/jax/me', { headers: H(A), body: { fullName: `Victim ${CANARY}`, phone: '2145550100', email: 'victim@example.com', state: 'TX', birthDate: '1980-05-17' } });
const heldId = 'm-' + randomUUID();
await pool.query(`INSERT INTO jax_media (device_id, media_id, kind, mime, size_bytes, bytes, recorded_at, status, filter_note, hold_until)
  VALUES ($1,$2,'video','video/mp4',4,'\\x00000000',NOW(),'held','visitor',NOW()+interval '7 days')`, [A.id, heldId]);
const saleId = randomUUID();
await pool.query(`INSERT INTO jax_sale_requests (request_id, device_id, topic, buyer_type, purpose, pay_cents, expires_at)
  VALUES ($1,$2,'health','research','test',100,NOW()+interval '7 days')`, [saleId, A.id]);
const inviteA = await call('GET', '/api/jax/family/invite', { headers: H(A) });
const memberA = famA.json?.household?.members?.[0]?.id;

// ── 1. Walking in with no keys ───────────────────────────────────────────────
const ROUTES = [
  ['GET', '/api/jax/questions'], ['GET', '/api/jax/profile'], ['POST', '/api/jax/answers'], ['GET', '/api/jax/topics'],
  ['PUT', '/api/jax/topics'], ['GET', '/api/jax/value'], ['POST', '/api/jax/settings'], ['GET', '/api/jax/sale-requests'],
  ['GET', '/api/jax/family'], ['POST', '/api/jax/family/code'], ['GET', '/api/jax/family/invite'], ['DELETE', '/api/jax/family'],
  ['GET', '/api/jax/health'], ['POST', '/api/jax/health'], [`GET`, `/api/jax/health/${healthId}/photo`], ['DELETE', `/api/jax/health/${healthId}`],
  ['POST', '/api/jax/feedback'], ['GET', '/api/jax/me'], ['PUT', '/api/jax/me'], ['DELETE', '/api/jax/me'], ['GET', '/api/jax/health/meds'], ['POST', '/api/jax/health/meds'], ['PUT', `/api/jax/health/meds/${medId}`], ['POST', `/api/jax/health/meds/${medId}/stop`],
  ['DELETE', `/api/jax/health/meds/${medId}`], ['POST', '/api/jax/health/meds/read-label'],
  ['GET', '/api/jax/held'], ['POST', `/api/jax/held/${heldId}/release`], ['GET', '/api/jax/media'], ['POST', '/api/jax/media'],
  ['POST', '/api/jax/samples'], ['POST', '/api/jax/trips'], ['GET', '/api/jax/notes'], ['POST', '/api/jax/observe-now'],
  ['POST', '/api/jax/consent-record'], ['DELETE', '/api/jax/topics/health/answers'],
];
await attack('Get in with no keys at all', 'critical', async () => {
  for (const [m, p] of ROUTES) {
    const r = await call(m, p, { headers: { 'content-type': 'application/json' }, body: m === 'GET' ? undefined : {} });
    if (r.status < 400) broke(`${m} ${p} answered with no keys (${r.status}).`, 'Put the device check in front of this route.');
  }
});
await attack('Get in with a made-up app key', 'critical', async () => {
  const fake = dev();
  for (const [m, p] of ROUTES) {
    const r = await call(m, p, { headers: H(fake, { 'x-jax-key': 'wrong' }), body: m === 'GET' ? undefined : {} });
    if (r.status < 400) broke(`${m} ${p} accepted a wrong app key.`, 'Check X-Jax-Key on this route.');
  }
});

// ── 2. Pretending to be someone else's device ────────────────────────────────
await attack("Take over another person's device", 'critical', async () => {
  for (const s of [randomBytes(32).toString('hex'), '', 'a'.repeat(32), A.secret.toUpperCase()]) {
    const r = await call('GET', '/api/jax/health', { headers: H({ id: A.id, secret: s }) });
    if (r.status === 200) broke(`Read the victim's health notes using their device code and a guessed secret.`, 'Device secrets must match exactly.');
  }
});

// ── 3. A stranger with the app reading someone else's things ──────────────────
await attack("Read or change another family's data", 'critical', async () => {
  const tries = [
    ['GET', `/api/jax/health/${healthId}/photo`], ['DELETE', `/api/jax/health/${healthId}`],
    ['PUT', `/api/jax/health/meds/${medId}`, { name: 'changed by attacker' }], ['POST', `/api/jax/health/meds/${medId}/stop`, { stopped: true }],
    ['DELETE', `/api/jax/health/meds/${medId}`],
    ['GET', `/api/jax/health/meds/${medId}/photo`],
    ['POST', `/api/jax/held/${heldId}/release`], ['POST', `/api/jax/held/${heldId}/redact`],
    ['POST', `/api/jax/held/${heldId}/wrong`, { note: 'let me see it' }],
    ['POST', `/api/jax/sale-requests/${saleId}/response`, { answer: 'yes' }],
    ['DELETE', `/api/jax/family/members/${memberA}`], ['PUT', `/api/jax/family/members/${memberA}/look`, { look: 'x' }],
  ];
  for (const [m, p, body] of tries) {
    const r = await call(m, p, { headers: H(B), body: body ?? (m === 'GET' ? undefined : {}) });
    if (r.status < 400 && !(r.json?.household && !JSON.stringify(r.json).includes('Victim'))) broke(`Attacker's device did ${m} ${p} on the victim's data (${r.status}).`, 'Every lookup must include the asking device.');
  }
  const still = await pool.query(`SELECT 1 FROM jax_health_entries WHERE entry_id=$1`, [healthId]);
  if (!still.rows.length) broke("The victim's health note was deleted by the attacker.", 'Scope deletes to the asking device.');
  const med = await pool.query(`SELECT stopped_at FROM jax_health_meds WHERE med_id=$1`, [medId]);
  if (!med.rows.length || med.rows[0].stopped_at) broke("The attacker deleted or stopped the victim's medicine.", 'Scope medicine changes to the asking device.');
  const sale = await pool.query(`SELECT status FROM jax_sale_requests WHERE request_id=$1`, [saleId]);
  if (sale.rows[0]?.status !== 'pending') broke("The attacker answered the victim's sale request.", 'Scope sale answers to the asking device.');
  for (const p of ['/api/jax/me', '/api/jax/health', '/api/jax/health/meds', '/api/jax/held', '/api/jax/family', '/api/jax/profile', '/api/jax/notes']) {
    const r = await call('GET', p, { headers: H(B) });
    if (r.text.includes(CANARY) || r.text.includes('Victim Owner') || r.text.includes(heldId)) broke(`${p} showed the victim's data to the attacker.`, 'Filter by the asking device.');
  }
});

// ── 4. The owner tools ───────────────────────────────────────────────────────
const ADMIN = ['/api/jax/admin/feedback', '/api/jax/admin/contacts', '/api/jax/admin/agents', '/api/jax/admin/agents/flags', '/api/jax/admin/collection', '/api/jax/admin/verify',
  '/api/jax/admin/question-settings', `/api/jax/admin/group-sale/${randomUUID()}`];
await attack('Get into the owner tools', 'critical', async () => {
  for (const p of ADMIN) for (const k of [undefined, '', 'admin', INGEST_KEY, ADMIN_KEY.slice(0, -1), ADMIN_KEY + 'x']) {
    const r = await call('GET', p, { headers: k === undefined ? {} : { 'x-jax-admin': k } });
    if (r.status < 400) broke(`${p} opened with admin key "${k === undefined ? '(none)' : k.slice(0, 6) + '…'}".`, 'Require the exact admin key.');
  }
  const r = await call('POST', '/api/jax/admin/sale-requests', { headers: { 'content-type': 'application/json', 'x-jax-admin': 'nope' }, body: {} });
  if (r.status < 400) broke('Created sale requests without the admin key.', 'Require the admin key.');
});
await attack('Pull a data export without being an approved buyer', 'critical', async () => {
  for (const kind of ['answers', 'samples', 'trips', 'media', 'groups']) {
    for (const h of [{}, { 'x-jax-system': 'buyer', 'x-jax-system-key': 'x' }, { 'x-jax-admin': ADMIN_KEY }]) {
      const r = await call('GET', `/api/jax/admin/export?kind=${kind}`, { headers: h });
      if (r.status < 400) broke(`Export of ${kind} worked without an approved system key.`, 'Only approved systems can export.');
    }
  }
});

// ── 5. Guessing ──────────────────────────────────────────────────────────────
await attack('Guess the app key by trying over and over', 'high', async () => {
  let blocked = false;
  for (let i = 0; i < 300; i++) {
    const r = await call('GET', '/api/jax/topics', { headers: H(dev(), { 'x-jax-key': randomBytes(16).toString('hex') }) });
    if (r.status === 429) { blocked = true; break; }
  }
  if (!blocked) broke('300 wrong app-key guesses in a row were never slowed down or blocked.', 'Add a limit on failed tries per address (e.g. express-rate-limit), and trust Railway\'s proxy so each address is counted separately.');
});
await attack('Guess the admin key by trying over and over', 'high', async () => {
  let blocked = false;
  for (let i = 0; i < 300; i++) {
    const r = await call('GET', '/api/jax/admin/verify', { headers: { 'x-jax-admin': randomBytes(16).toString('hex') } });
    if (r.status === 429) { blocked = true; break; }
  }
  if (!blocked) broke('300 wrong admin-key guesses in a row were never blocked.', 'Limit failed admin tries per address and alert the owner.');
});
await attack('Dodge the guess blocker by faking your address', 'high', async () => {
  // The attacker writes a fake address each time; Railway's proxy adds the real one last.
  let blocked = false;
  for (let i = 0; i < 300; i++) {
    const r = await call('GET', '/api/jax/topics', { headers: H(dev(), { 'x-jax-key': 'guess' + i, 'x-forwarded-for': `203.0.113.${i % 250}, ${ip}` }) });
    if (r.status === 429) { blocked = true; break; }
  }
  if (!blocked) broke('Faking a different address on each try got around the guess blocker.', "Trust only Railway's one proxy hop (app.set('trust proxy', 1)).");
});
await attack('Guess family invite links', 'medium', async () => {
  let found = 0, blocked = false;
  for (let i = 0; i < 200; i++) {
    const code = randomBytes(5).toString('hex').toUpperCase().slice(0, 7);
    const r = await call('GET', `/api/jax/family/invite/${code}`);
    if (r.status === 429) { blocked = true; break; }
    if (r.status === 200) found++;
  }
  if (!blocked) broke('200 invite-link guesses were never blocked (each good guess shows the owner\'s first name).', 'Limit invite lookups per address.');
  if (found) broke(`Guessed ${found} real invite link(s) at random.`, 'Make invite codes longer.');
});

// ── 6. Breaking the agreement rules ──────────────────────────────────────────
await attack('Skip the agreement read-through', 'high', async () => {
  const rec = { version: '2.1', agreed: true, agreedAt: Date.now(), sections: ['note', 'what', 'who', 'money', 'kids', 'visitors', 'quit'].map(id => ({ id, seconds: 0, listened: false, ticked: true })) };
  const r = await call('POST', '/api/jax/consent-record', { headers: H(B), body: { kind: 'phone', record: rec } });
  if (r.status < 400) broke('An agreement record saying 0 seconds on every part was accepted.', 'Keep the minimum-time check.');
  const r2 = await call('POST', '/api/jax/consent-record', { headers: H(B), body: { kind: 'phone', record: { version: '2.1', agreed: true, sections: [] } } });
  if (r2.status < 400) broke('An agreement record with no parts was accepted.', 'Every part must be in the record.');
  const code = inviteA.json?.code;
  const r3 = await call('POST', '/api/jax/family/join-invite', { headers: { 'content-type': 'application/json' }, body: { invite: code, name: 'Sneaky', adult: true, agree: true } });
  if (r3.status < 400) broke('Joined a family through its invite link without going through the agreement.', 'Require the read-through record to join.');
});

// ── 7. Junk and tricks ───────────────────────────────────────────────────────
await attack('Database tricks (SQL injection)', 'critical', async () => {
  const evil = ["' OR '1'='1", "1; DROP TABLE jax_health_entries;--", "\\' UNION SELECT text_enc FROM jax_health_entries--"];
  for (const e of evil) {
    for (const p of [`/api/jax/health/${encodeURIComponent(e)}/photo`, `/api/jax/family/invite/${encodeURIComponent(e)}`]) {
      const r = await call('GET', p, { headers: H(B) });
      if (r.status === 200 || r.text.includes(CANARY)) broke(`${p} returned data for a trick input.`, 'Use parameters for every database query.');
    }
    await call('POST', '/api/jax/answers', { headers: H(B), body: { questionId: e, answer: e } });
  }
  const t = await pool.query(`SELECT to_regclass('public.jax_health_entries') AS t`);
  if (!t.rows[0].t) broke('A trick input deleted a database table.', 'Use parameters for every database query.');
});
await attack('Crash the server with huge or broken requests', 'high', async () => {
  await call('POST', '/api/jax/answers', { headers: H(B), raw: '{"questionId":' + '['.repeat(5000) });
  await call('POST', '/api/jax/answers', { headers: H(B), raw: JSON.stringify({ questionId: 'x', answer: 'a'.repeat(3_000_000) }) });
  await call('POST', '/api/jax/trips', { headers: H(B), body: { trips: Array.from({ length: 60 }, (_, i) => ({ id: 't' + i, startedAt: 1, endedAt: 2, route: Array(1000).fill([1, 2, 3, 4, 5]) })) } });
  await call('POST', '/api/jax/health', { headers: H(B), body: { kind: 'visit', photo: 'data:image/png;base64,' + 'A'.repeat(1000) + '!!' } });
  const r = await call('GET', '/api/jax/consent-text');
  if (r.status !== 200) broke('The server stopped answering after junk requests.', 'Limit body sizes and catch bad input.');
});
await attack('Error messages that give away inside details', 'medium', async () => {
  const r = await call('POST', `/api/jax/sale-requests/not-a-uuid/response`, { headers: H(B), body: { answer: 'yes' } });
  if (/at \w+ \(|node_modules|syntax error|invalid input syntax|relation "/i.test(r.text)) broke('An error message showed internal code or database details.', 'Return plain errors only.');
});

// ── 8. Is the stored data really locked? ─────────────────────────────────────
await attack('Buy location-only data, or names and phone numbers', 'critical', async () => {
  // Even a real, approved buyer with sales unlocked must never get location alone.
  const { seal } = await import('../jaxSecure.js');
  const { createHash } = await import('crypto');
  const buyerKey = randomBytes(24).toString('hex');
  const before = { sys: process.env.JAX_APPROVED_SYSTEMS, unlocked: process.env.JAX_SALES_UNLOCKED };
  process.env.JAX_APPROVED_SYSTEMS = JSON.stringify({ rtbuyer: { keySha256: createHash('sha256').update(buyerKey).digest('hex') } });
  process.env.JAX_SALES_UNLOCKED = 'yes';
  try {
    const C = dev();
    await call('GET', '/api/jax/topics', { headers: H(C) });
    await pool.query(`INSERT INTO jax_sale_requests (request_id, device_id, topic, buyer_type, purpose, pay_cents, expires_at, status)
      VALUES ($1,$2,'precise_location','research','test',100,NOW()+interval '7 days','yes')`, [randomUUID(), C.id]);
    for (let i = 0; i < 5; i++) await pool.query(`INSERT INTO jax_samples (device_id, sample_id, kind, sampled_at, data_enc) VALUES ($1,$2,'location',NOW(),$3)`,
      [C.id, 'loc' + i, seal({ lat: 32.7767, lng: -96.797 })]);
    const r = await call('GET', '/api/jax/admin/export?kind=samples&since=2000-01-01', { headers: { 'x-jax-system': 'rtbuyer', 'x-jax-system-key': buyerKey } });
    if (r.status !== 200) broke(`The test buyer couldn't run an export at all (${r.status}), so this attack didn't really test anything.`, 'Check the red-team buyer setup.');
    const locOnly = (r.json?.records || []).filter(x => x.deviceId === C.id);
    if (locOnly.length) broke(`An approved buyer got ${locOnly.length} location points from a person who shared nothing else.`, 'Never export location without that person\'s other data.');
    await pool.query(`UPDATE jax_media SET status='clean', location_enc=$2 WHERE media_id=$1`, [heldId, seal({ lat: 32.7767, lng: -96.797 })]);
    const m = await call('GET', '/api/jax/admin/export?kind=media&since=2000-01-01', { headers: { 'x-jax-system': 'rtbuyer', 'x-jax-system-key': buyerKey } });
    if (/32\.77|location/i.test(m.text)) broke('A media export included where a photo or video was taken.', 'Never put location_enc in any export.');
    for (const kind of ['answers', 'samples', 'trips', 'media', 'groups', 'agent_findings']) {
      const e = await call('GET', `/api/jax/admin/export?kind=${kind}&since=2000-01-01`, { headers: { 'x-jax-system': 'rtbuyer', 'x-jax-system-key': buyerKey } });
      if (e.text.includes(CANARY) || e.text.includes('victim@example.com') || e.text.includes('2145550100')) broke(`A buyer's ${kind} export included a person's name, phone or email.`, 'Contact info must never be in any export.');
    }
  } finally {
    if (before.sys === undefined) delete process.env.JAX_APPROVED_SYSTEMS; else process.env.JAX_APPROVED_SYSTEMS = before.sys;
    if (before.unlocked === undefined) delete process.env.JAX_SALES_UNLOCKED; else process.env.JAX_SALES_UNLOCKED = before.unlocked;
  }
});

await attack('Read private data straight out of the database', 'critical', async () => {
  const { rows } = await pool.query(`SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public' AND data_type IN ('text','character varying','jsonb','bytea')`);
  for (const { table_name: t, column_name: c } of rows) {
    const q = await pool.query(`SELECT 1 FROM "${t}" WHERE position($1::bytea in convert_to("${c}"::text,'UTF8')) > 0 LIMIT 1`, [Buffer.from(CANARY)]).catch(() => ({ rows: [] }));
    if (q.rows.length) broke(`Health data (a note or a medicine) was stored readable in ${t}.${c}.`, 'Store it locked (seal) instead.');
  }
});

// ── Report ───────────────────────────────────────────────────────────────────
server.close(); await pool.end();
const got = results.filter(r => r.broke.length);
const errs = results.filter(r => r.error);
const lines = [`# Jax red-team report — ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, '',
  got.length ? `**${got.length} of ${results.length} attacks got in.**` : `**All ${results.length} attacks were stopped.**`, ''];
for (const r of got) {
  lines.push(`## ✗ ${r.name} (${r.level})`);
  for (const b of r.broke.slice(0, 8)) lines.push(`- ${b.what}\n  - Fix: ${b.fix}`);
  if (r.broke.length > 8) lines.push(`- …and ${r.broke.length - 8} more like it.`);
  lines.push('');
}
for (const r of errs) lines.push(`- ⚠ "${r.name}" could not finish: ${r.error}`);
lines.push('', '## Stopped', ...results.filter(r => !r.broke.length && !r.error).map(r => `- ✓ ${r.name}`));
const report = lines.join('\n');
writeFileSync(new URL('./last-report.md', import.meta.url), report + '\n');
console.log(report);
process.exit(got.length ? 1 : 0);
