// Referral links. Every member gets their own link. When a friend joins with it
// and says yes to Jax, the member is credited $10. Nothing is paid until data
// sells: the owner marks that on /jax/referrals, pays, and marks it paid.
//   waiting (friend joined) -> ready (data sold, pay now) -> paid
// Family invite referrals (jax_referrals) are listed on the same owner page.
import { randomBytes } from 'crypto';
import { audit, open } from './jaxSecure.js';
import { makeJaxDeviceAuth } from './jaxStudy.js';

export const APP_REFERRAL_CENTS = 1000;
// A friend can add a code for this long after they first agree, so long-time
// members cannot be claimed after the fact.
const CLAIM_DAYS = 14;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const SITE = 'https://www.brantvale.com';
const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

export async function ensureJaxReferralTables(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_ref_codes (
      device_id   TEXT PRIMARY KEY,
      code        TEXT NOT NULL UNIQUE,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS jax_app_referrals (
      id               BIGSERIAL PRIMARY KEY,
      referrer_device  TEXT NOT NULL,
      friend_device    TEXT NOT NULL UNIQUE,   -- a phone can only be referred once
      amount_cents     INTEGER NOT NULL,
      status           TEXT NOT NULL DEFAULT 'waiting',  -- waiting | ready | paid | void
      created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      sold_at          TIMESTAMPTZ,
      paid_at          TIMESTAMPTZ
    );
  `);
}

async function codeFor(pool, deviceId) {
  for (let i = 0; i < 5; i++) {
    const { rows } = await pool.query(`SELECT code FROM jax_ref_codes WHERE device_id=$1`, [deviceId]);
    if (rows.length) return rows[0].code;
    const code = Array.from(randomBytes(7), b => ALPHABET[b % ALPHABET.length]).join('');
    await pool.query(`INSERT INTO jax_ref_codes (device_id, code) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [deviceId, code]);
  }
  throw new Error('could not make a referral code');
}

// When this device first agreed, if its yes still stands. Null otherwise.
async function agreedSince(pool, deviceId) {
  const { rows } = await pool.query(
    `SELECT MIN(received_at) AS first, COUNT(*) FILTER (WHERE withdrawn_at IS NULL)::int AS standing
     FROM jax_consent_records WHERE device_id=$1`, [deviceId]);
  return rows[0].standing > 0 ? new Date(rows[0].first) : null;
}

async function summary(pool, deviceId) {
  const code = await codeFor(pool, deviceId);
  const { rows } = await pool.query(
    `SELECT status, COUNT(*)::int AS n, SUM(amount_cents)::int AS cents
     FROM jax_app_referrals WHERE referrer_device=$1 AND status <> 'void' GROUP BY status`, [deviceId]);
  const by = Object.fromEntries(rows.map(r => [r.status, r]));
  const used = await pool.query(`SELECT 1 FROM jax_app_referrals WHERE friend_device=$1`, [deviceId]);
  const first = await agreedSince(pool, deviceId);
  return {
    code,
    link: `${SITE}/jax/r/${code}`,
    perFriendCents: APP_REFERRAL_CENTS,
    friends: rows.reduce((a, r) => a + r.n, 0),
    waitingCents: by.waiting?.cents ?? 0,
    readyCents: by.ready?.cents ?? 0,
    paidCents: by.paid?.cents ?? 0,
    canEnterCode: !used.rows.length && !!first && Date.now() - first.getTime() < CLAIM_DAYS * 86400000,
  };
}

// Returns { ok } or { error } in words the person can read.
export async function claimReferral(pool, friendDevice, rawCode) {
  const code = cleanCode(rawCode);
  const { rows } = await pool.query(`SELECT device_id FROM jax_ref_codes WHERE code=$1`, [code]);
  if (!rows.length) return { error: 'That code was not found. Check it and try again.' };
  const referrer = rows[0].device_id;
  if (referrer === friendDevice) return { error: 'That is your own code.' };
  const first = await agreedSince(pool, friendDevice);
  if (!first) return { error: 'Say yes to Jax first, then enter the code.' };
  if (Date.now() - first.getTime() >= CLAIM_DAYS * 86400000) return { error: `A code can only be added in your first ${CLAIM_DAYS} days.` };
  const circle = await pool.query(`SELECT 1 FROM jax_app_referrals WHERE referrer_device=$1 AND friend_device=$2`, [friendDevice, referrer]);
  if (circle.rows.length) return { error: 'You already referred that person.' };
  const added = await pool.query(
    `INSERT INTO jax_app_referrals (referrer_device, friend_device, amount_cents) VALUES ($1,$2,$3)
     ON CONFLICT (friend_device) DO NOTHING RETURNING id`, [referrer, friendDevice, APP_REFERRAL_CENTS]);
  if (!added.rows.length) return { error: 'This phone already used a friend code.' };
  return { ok: true };
}

// Everything the owner needs to pay people. Family rows have ids starting "f".
export async function referralLedger(pool) {
  const { rows } = await pool.query(`
    SELECT 'a' || id AS id, referrer_device AS device, friend_device AS friend, amount_cents, status, created_at, sold_at, paid_at
      FROM jax_app_referrals
    UNION ALL
    SELECT 'f' || r.id, h.owner_device, NULL, r.bonus_cents,
           CASE r.bonus_status WHEN 'planned' THEN 'waiting' ELSE r.bonus_status END,
           r.created_at, r.sold_at, r.paid_at
      FROM jax_referrals r JOIN jax_households h USING (household_id)
    ORDER BY created_at DESC`);
  const ids = [...new Set(rows.flatMap(r => [r.device, r.friend]).filter(Boolean))];
  const contacts = new Map();
  const left = new Set();
  if (ids.length) {
    const c = await pool.query(`SELECT device_id, data_enc FROM jax_contacts WHERE device_id = ANY($1)`, [ids]);
    for (const r of c.rows) contacts.set(r.device_id, open(r.data_enc));
    const w = await pool.query(
      `SELECT device_id FROM jax_consent_records WHERE device_id = ANY($1)
       GROUP BY device_id HAVING COUNT(*) FILTER (WHERE withdrawn_at IS NULL) = 0`, [ids]);
    for (const r of w.rows) left.add(r.device_id);
  }
  const same = (a, b) => !!a && !!b && ['phone', 'email', 'payHandle'].some(k => a[k] && String(a[k]).toLowerCase() === String(b[k] ?? '').toLowerCase());
  return rows.map(r => {
    const me = contacts.get(r.device);
    const friend = contacts.get(r.friend);
    return {
      id: r.id,
      device: r.device,
      name: me?.fullName || '',
      pay: me?.payHandle ? `${me.payMethod}: ${me.payHandle}` : '',
      phone: me?.phone || '',
      email: me?.email || '',
      friend: r.friend ? (friend?.fullName || r.friend) : 'family guest',
      cents: r.amount_cents,
      status: r.status,
      joined: r.created_at,
      sold: r.sold_at,
      paid: r.paid_at,
      warning: same(me, friend) ? 'Same phone, email or pay name as the friend. Check before paying.'
        : left.has(r.friend) ? 'The friend has withdrawn.' : '',
    };
  });
}

// action: sold (waiting -> ready) | paid (ready -> paid) | void (not paid yet -> void)
export async function markReferrals(pool, ids, action) {
  const step = { sold: ["'ready', sold_at=NOW()", ['waiting']], paid: ["'paid', paid_at=NOW()", ['ready']], void: ["'void'", ['waiting', 'ready']] }[action];
  if (!step) return 0;
  const [set, from] = step;
  const num = p => ids.filter(i => String(i).startsWith(p)).map(i => Number(String(i).slice(1))).filter(Number.isSafeInteger);
  const a = await pool.query(`UPDATE jax_app_referrals SET status=${set} WHERE id = ANY($1) AND status = ANY($2)`, [num('a'), from]);
  const f = await pool.query(`UPDATE jax_referrals SET bonus_status=${set} WHERE id = ANY($1) AND bonus_status = ANY($2)`,
    [num('f'), from.map(s => (s === 'waiting' ? 'planned' : s))]);
  return a.rowCount + f.rowCount;
}

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>body{font-family:system-ui,sans-serif;background:#FAF6EE;color:#22302E;margin:0 auto;padding:20px;max-width:640px;font-size:18px;line-height:1.5}
input,button,a.btn{font:inherit;padding:14px;border-radius:12px;border:1px solid #E4DDCE;width:100%;box-sizing:border-box;margin-top:10px;display:block;text-align:center}
button,a.btn{background:#103D3A;color:#fff;font-weight:700;text-decoration:none;cursor:pointer}
.card{background:#fff;border:1px solid #E4DDCE;border-radius:14px;padding:16px;margin-top:14px}
.code{font-size:40px;font-weight:800;letter-spacing:4px;text-align:center}.warn{color:#b42318;font-weight:700}</style></head><body>${body}</body></html>`;

const joinPage = code => page('Join Brantvale Jax', `
<h1>A friend invited you to Jax</h1>
<p>Jax pays you a share when your data sells. Nothing starts until you read the agreement and say yes. You must be 18 or older.</p>
<div class="card"><p><b>1.</b> Get the app.</p><a class="btn" href="/download/jax-android">Get it for Android</a>
<p>iPhone version is coming soon.</p></div>
<div class="card"><p><b>2.</b> Open Jax and say yes to the agreement.</p></div>
<div class="card"><p><b>3.</b> Give your friend credit. Tap the button, or type this code in Jax:</p>
<p class="code">${code}</p><a class="btn" href="brantvalejax://ref/${code}">Open Jax with this code</a></div>`);

const OWNER_PAGE = page('Jax referrals: who to pay', `
<h1>Referrals: who to pay</h1>
<p>1. When data sells, tap <b>Data sold</b>.<br>2. Send the money.<br>3. Tap <b>I paid</b>.</p>
<input id="code" type="password" placeholder="your code" autocomplete="off">
<button id="load">Show</button><p id="msg"></p><div id="out"></div>
<script>
var $=function(i){return document.getElementById(i)};
function call(url,opts){opts=opts||{};opts.headers={'Content-Type':'application/json','X-Jax-Admin':$('code').value.trim()};return fetch(url,opts).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j})})}
function el(tag,text,cls){var e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function money(c){return '$'+(c/100).toFixed(2)}
function day(d){return d?new Date(d).toLocaleDateString():''}
function mark(ids,action,ask){if(!confirm(ask))return;call('/api/jax/admin/referrals',{method:'POST',body:JSON.stringify({ids:ids,action:action})}).then(load).catch(function(e){$('msg').textContent=e.message})}
function button(text,ids,action,ask){var b=el('button',text);b.onclick=function(){mark(ids,action,ask)};return b}
function section(title,rows,status){var mine=rows.filter(function(r){return r.status===status});var total=mine.reduce(function(a,r){return a+r.cents},0);
$('out').appendChild(el('h2',title+' ('+money(total)+')'));if(!mine.length){$('out').appendChild(el('p','Nobody.'));return}
var people={};mine.forEach(function(r){(people[r.device]=people[r.device]||[]).push(r)});
Object.keys(people).forEach(function(d){var list=people[d],p=list[0],card=el('div','','card'),ids=list.map(function(r){return r.id}),sum=list.reduce(function(a,r){return a+r.cents},0);
card.appendChild(el('b',(p.name||'No name yet')+' — '+money(sum)));card.appendChild(el('div',p.pay||'No Venmo or PayPal yet'));
card.appendChild(el('div',[p.phone,p.email,p.device].filter(Boolean).join(' · ')));
list.forEach(function(r){card.appendChild(el('div','Friend: '+r.friend+' · joined '+day(r.joined)+(r.sold?' · sold '+day(r.sold):'')+(r.paid?' · paid '+day(r.paid):'')));
if(r.warning)card.appendChild(el('div',r.warning,'warn'));
if(status!=='paid')card.appendChild(button('Do not count '+r.friend,[r.id],'void','Remove this referral? It will not be paid.'))});
if(status==='waiting')card.appendChild(button('Data sold',ids,'sold','Mark '+money(sum)+' ready to pay?'));
if(status==='ready')card.appendChild(button('I paid '+money(sum),ids,'paid','Did you send '+money(sum)+'?'));
$('out').appendChild(card)})}
function load(){call('/api/jax/admin/referrals').then(function(j){$('out').textContent='';$('msg').textContent=j.referrals.length+' referrals';
section('Pay now',j.referrals,'ready');section('Waiting for data to sell',j.referrals,'waiting');section('Paid',j.referrals,'paid')}).catch(function(e){$('msg').textContent=e.message})}
$('load').onclick=load;
</script>`);

export function registerJaxReferralRoutes(app, { getPool, ingestKey, codeMatches, adminKey = () => '' }) {
  const device = makeJaxDeviceAuth({ getPool, ingestKey, codeMatches });
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.error('[jax] referral', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  const owner = (req, res) => {
    if (!adminKey()) res.status(503).json({ error: 'JAX_ADMIN_KEY is not set' });
    else if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) res.status(401).json({ error: 'Unauthorized' });
    else if (!getPool()) res.status(503).json({ error: 'No database' });
    else return true;
    return false;
  };

  app.get('/api/jax/referral', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    res.json(await summary(d.pool, d.id));
  }));

  app.post('/api/jax/referral/claim', wrap(async (req, res) => {
    const d = await device(req, res); if (!d) return;
    const r = await claimReferral(d.pool, d.id, req.body?.code);
    if (r.error) return res.status(400).json({ error: r.error });
    await audit(d.pool, { actor: `device:${d.id}`, action: 'write', dataKind: 'referral', deviceId: d.id, detail: 'joined with a friend code' });
    res.json(await summary(d.pool, d.id));
  }));

  app.get('/api/jax/admin/referrals', wrap(async (req, res) => {
    if (!owner(req, res)) return;
    const referrals = await referralLedger(getPool());
    await audit(getPool(), { actor: 'owner', action: 'read', dataKind: 'contact', records: referrals.length, detail: 'referral pay list' });
    res.json({ referrals });
  }));

  app.post('/api/jax/admin/referrals', wrap(async (req, res) => {
    if (!owner(req, res)) return;
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 500) : [];
    const changed = await markReferrals(getPool(), ids, req.body?.action);
    await audit(getPool(), { actor: 'owner', action: 'write', dataKind: 'referral', records: changed, detail: `referrals marked ${String(req.body?.action).slice(0, 10)}` });
    res.json({ changed });
  }));

  app.get('/jax/referrals', (_req, res) => res.set('Cache-Control', 'no-store').type('html').send(OWNER_PAGE));
  app.get('/jax/r/:code', (req, res) => res.type('html').send(joinPage(cleanCode(req.params.code))));
}
