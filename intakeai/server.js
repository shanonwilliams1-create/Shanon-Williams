import express from 'express';

process.on('uncaughtException', err => console.error('[crash] uncaughtException:', err.message, err.stack));
process.on('unhandledRejection', (reason) => console.error('[crash] unhandledRejection:', reason));
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { scrypt, randomBytes, timingSafeEqual, createHmac } from 'crypto';
import https from 'https';
import http from 'http';
import { WebSocket as WsClient, WebSocketServer } from 'ws';
import { promisify } from 'util';
import { createRequire } from 'module';
import pg from 'pg';
const require = createRequire(import.meta.url);
const nodemailer = require('nodemailer');
const { Pool } = pg;
const scryptAsync = promisify(scrypt);

// ── Evidence Upload Middleware ────────────────────────────────────────────────
// Separate multer instance that accepts images AND video files up to 50 MB.
let _evidenceMiddleware = null;
async function lazyEvidenceUpload(req, res, next) {
  if (!_evidenceMiddleware) {
    try {
      const { default: multer } = await import('multer');
      const instance = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 50 * 1024 * 1024 },
        fileFilter: (_req2, file, cb) => {
          const ok = /image\/(jpeg|jpg|png|webp|gif|bmp|tiff)|video\/(mp4|avi|mov|webm|quicktime|x-msvideo|x-matroska)|application\/octet-stream/.test(file.mimetype);
          cb(ok ? null : new Error('Upload images (JPEG, PNG, WEBP) or video (MP4, MOV, AVI)'), ok);
        },
      });
      _evidenceMiddleware = instance.single('file');
    } catch (err) { return next(err); }
  }
  _evidenceMiddleware(req, res, next);
}

// Lazy-loaded upload middleware — multer and mammoth are loaded on first use
// to avoid crashing the server if the packages have load-time issues
let _uploadMiddleware = null;
async function lazyUpload(req, res, next) {
  if (!_uploadMiddleware) {
    try {
      const { default: multer } = await import('multer');
      const instance = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 20 * 1024 * 1024 },
        fileFilter: (_req2, file, cb) => {
          const ok = /pdf|msword|officedocument|text\/plain|image\/(jpeg|png|webp|gif)/.test(file.mimetype);
          cb(ok ? null : new Error('Unsupported file type'), ok);
        },
      });
      _uploadMiddleware = instance.single('file');
    } catch (err) {
      return next(err);
    }
  }
  _uploadMiddleware(req, res, next);
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const NOTIFY_EMAIL   = process.env.NOTIFY_EMAIL || process.env.OWNER_EMAIL || process.env.SALES_EMAIL || 'hello@myintakeai.com';
const SUPPORT_EMAIL  = process.env.SUPPORT_EMAIL  || 'support@myintakeai.com';
const SUPPORT_PHONE  = process.env.SUPPORT_PHONE  || '+15126768893';
const OWNER_PHONE    = process.env.OWNER_PHONE    || '+15126768893';
const OWNER_NAME     = process.env.OWNER_NAME     || 'Shanon';
const seenIPs = new Set(); // tracks visitor IPs so cursor-follow only runs on first visit
const SECURITY_ALERT_EMAIL = process.env.SECURITY_ALERT_EMAIL || NOTIFY_EMAIL;

// ── Intrusion detection — in-memory window counters ───────────────────────────
// Each map: ip → { count, firstAt, alerted, clientToken }
const ipFailedLogins = new Map();  // 5 in 10 min → alert
const ipBadTokens    = new Map();  // 15 in 5 min  → alert
const ipApiProbes    = new Map();  // 20 in 2 min  → alert
const ipEnumAttempts = new Map();  // 10 in 5 min  → alert (probing email existence)
const ipPasswordReset = new Map(); // 10 in 10 min → alert

// Purge stale IP buckets every 30 minutes
setInterval(() => {
  const now = Date.now();
  [[ipFailedLogins, 10*60000], [ipBadTokens, 5*60000], [ipApiProbes, 2*60000],
   [ipEnumAttempts, 5*60000], [ipPasswordReset, 10*60000]].forEach(([map, window]) => {
    for (const [ip, v] of map) {
      if (now - v.firstAt > window * 2) map.delete(ip);
    }
  });
}, 30 * 60000);
const SENDGRID_KEY = process.env.SENDGRID_API_KEY || '';
const RESEND_KEY   = process.env.RESEND_API_KEY || '';
const FROM_EMAIL   = process.env.FROM_EMAIL || 'hello@myintakeai.com';
const SMTP_HOST    = process.env.SMTP_HOST || 'smtpout.secureserver.net';
const SMTP_PORT    = parseInt(process.env.SMTP_PORT || '465', 10);
const SMTP_USER    = process.env.SMTP_USER || '';
const SMTP_PASS    = process.env.SMTP_PASS || '';

let _smtpTransport = null;
function getSmtpTransport() {
  if (_smtpTransport) return _smtpTransport;
  if (!SMTP_USER || !SMTP_PASS) return null;
  _smtpTransport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return _smtpTransport;
}
const APP_URL      = process.env.APP_URL || 'https://www.myintakeai.com';
const APOLLO_KEY   = process.env.APOLLO_API_KEY  || '';
const HUNTER_KEY   = process.env.HUNTER_API_KEY  || '';

const ELEVENLABS_API_KEY  = process.env.ELEVENLABS_API_KEY  || '';
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || ''; // must be set in env; no default so Polly is used when unset
const DEEPGRAM_API_KEY    = process.env.DEEPGRAM_API_KEY    || '';

// ── Claude model — auto-upgrades to newest Haiku when account allows it ──────
const CLAUDE_MODEL_PREFERRED = 'claude-haiku-4-5-20251001';
const CLAUDE_MODEL_FALLBACK  = 'claude-3-haiku-20240307';
let   CLAUDE_MODEL           = CLAUDE_MODEL_FALLBACK; // starts safe, upgrades automatically

async function tryUpgradeClaudeModel() {
  if (!ANTHROPIC_KEY) return;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: CLAUDE_MODEL_PREFERRED,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'hi' }],
      }),
    });
    const d = await r.json();
    if (r.ok && (d.content || d.id)) {
      CLAUDE_MODEL = CLAUDE_MODEL_PREFERRED;
      console.log(`[claude] Upgraded to ${CLAUDE_MODEL_PREFERRED} ✓`);
    } else {
      console.log(`[claude] ${CLAUDE_MODEL_PREFERRED} not yet available (${r.status}) — retrying in 3 days`);
      setTimeout(tryUpgradeClaudeModel, 3 * 24 * 60 * 60 * 1000);
    }
  } catch (e) {
    console.error(`[claude] Model check failed (${e.message || e}) — retrying in 3 days`);
    setTimeout(tryUpgradeClaudeModel, 3 * 24 * 60 * 60 * 1000);
  }
}

const ttsCache = new Map(); // phrase → Buffer, avoids re-generating identical prompts

async function warmTtsCache() {
  if (!ELEVENLABS_API_KEY || !ELEVENLABS_VOICE_ID) return;
  const phrases = [
    // Rachel's opening greeting (no firm name — generic version used for demo / missing config)
    `Hello, thank you for calling. I'm Rachel, your AI intake assistant. Briefly, what can I help you with today?`,
    // Spanish opening greeting
    `Hola, gracias por llamar. Soy Rachel, su asistente virtual. En pocas palabras, ¿en qué le puedo ayudar hoy?`,
    // Routing prompt
    `Hi there! How can we help you today? You can speak with an attorney right now, schedule a phone consultation, or schedule an in-person visit. Just let me know which works best for you.`,
    // Intake step 0 — case type
    `I want to make sure you get the right help. Can you tell me what type of legal matter this is? For example — a car accident, a criminal charge, a divorce, or an immigration issue.`,
    // Intake step 2 — urgency (generic branch)
    `Thank you. Is this time-sensitive? For example, do you have a court date, were you recently arrested, or is there a deadline we need to know about?`,
    // Intake step 3 — email
    `Almost done — one last thing. What is your email address? You can spell it out one letter at a time if that is easier. For example: J — O — H — N, at, G — M — A — I — L, dot, C — O — M.`,
    // Generic fallback / hold phrase
    `Please hold for just a moment while I look into that.`,
    // Didn't catch that
    `I'm sorry, I didn't quite catch that. Could you repeat that for me?`,
  ];
  let cached = 0;
  for (const text of phrases) {
    if (ttsCache.has(text)) { cached++; continue; }
    try {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`, {
        method: 'POST',
        headers: { 'xi-api-key': ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model_id: 'eleven_turbo_v2', voice_settings: { stability: 0.55, similarity_boost: 0.75, speed: 0.85 } }),
      });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        ttsCache.set(text, buf);
        cached++;
        console.log(`[tts-warm] Cached (${cached}/${phrases.length}): "${text.slice(0, 55)}…"`);
      } else {
        console.warn(`[tts-warm] ElevenLabs ${r.status} for phrase ${cached + 1}`);
      }
    } catch (e) {
      console.error('[tts-warm] Failed:', e.message);
    }
  }
  console.log(`[tts-warm] Done — ${cached}/${phrases.length} phrases cached`);
}

const SQUARE_ACCESS_TOKEN  = process.env.SQUARE_ACCESS_TOKEN  || '';
const SQUARE_APP_ID        = process.env.SQUARE_APP_ID        || '';
const SQUARE_API_BASE      = 'https://connect.squareup.com/v2';

// Fetched once at startup — cached for the lifetime of the process.
// Also populates SQUARE_LOC_ID (declared later) so both vars stay in sync.
let squareLocationId = process.env.SQUARE_LOCATION_ID || '';
async function ensureSquareLocation() {
  if (squareLocationId || !SQUARE_ACCESS_TOKEN) return;
  try {
    const r = await fetch(`${SQUARE_API_BASE}/locations`, {
      headers: { Authorization: `Bearer ${SQUARE_ACCESS_TOKEN}`, 'Square-Version': '2024-01-18' },
    });
    const d = await r.json();
    squareLocationId = d?.locations?.[0]?.id || '';
    if (squareLocationId) {
      // Keep the billing-section variable in sync — it's declared as `let` further below
      // eslint-disable-next-line no-use-before-define
      SQUARE_LOC_ID = squareLocationId;
      console.log(`[square] Location ID: ${squareLocationId}`);
    }
  } catch (e) {
    console.error('[square] Could not fetch location:', e.message);
  }
}
// Creates a card on file for an existing Square customer using a payment source token.
async function squareSaveCard({ customerId, sourceId }) {
  const r = await fetch(`${SQUARE_API_BASE}/cards`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${SQUARE_ACCESS_TOKEN}`, 'Content-Type': 'application/json', 'Square-Version': '2024-01-18' },
    body: JSON.stringify({
      idempotency_key: `${customerId}-${Date.now()}`,
      source_id: sourceId,
      card: { customer_id: customerId },
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.errors?.[0]?.detail || 'Square card save failed');
  return { cardId: data.card.id };
}

// Creates a Square customer record and returns { customerId } or throws.
async function squareCreateCustomer({ name, email, phone }) {
  const r = await fetch(`${SQUARE_API_BASE}/customers`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SQUARE_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
      'Square-Version': '2024-01-18',
    },
    body: JSON.stringify({
      idempotency_key: `${email}-${Date.now()}`,
      given_name:  name.split(' ')[0] || name,
      family_name: name.split(' ').slice(1).join(' ') || '',
      email_address: email,
      phone_number:  phone || '',
      reference_id:  email,
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.errors?.[0]?.detail || 'Square customer creation failed');
  return { customerId: data.customer.id };
}

// Creates a Square subscription for an existing customer + card on file.
// planId must be a Square catalog subscription plan variation ID.
async function squareCreateSubscription({ customerId, cardId, planVariationId, locationId }) {
  const r = await fetch(`${SQUARE_API_BASE}/subscriptions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SQUARE_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
      'Square-Version': '2024-01-18',
    },
    body: JSON.stringify({
      idempotency_key: `${customerId}-${planVariationId}-${Date.now()}`,
      location_id: locationId,
      plan_variation_id: planVariationId,
      customer_id: customerId,
      card_id: cardId,
      start_date: new Date().toISOString().slice(0, 10),
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.errors?.[0]?.detail || 'Square subscription creation failed');
  return { subscriptionId: data.subscription.id };
}

// Transcribes a Twilio recording URL using Deepgram nova-2-phonecall model.
// Returns the transcript string, or null if unavailable.
async function deepgramTranscribe(recordingUrl) {
  if (!DEEPGRAM_API_KEY || !recordingUrl) return null;
  try {
    const r = await fetch('https://api.deepgram.com/v1/listen?model=nova-2-phonecall&smart_format=true&punctuate=true', {
      method: 'POST',
      headers: {
        Authorization: `Token ${DEEPGRAM_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: recordingUrl }),
    });
    if (!r.ok) throw new Error(`Deepgram ${r.status}`);
    const data = await r.json();
    return data?.results?.channels?.[0]?.alternatives?.[0]?.transcript || null;
  } catch (e) {
    console.error('[deepgram]', e.message);
    return null;
  }
}

app.use(express.json());
app.use(express.urlencoded({ extended: false })); // Twilio webhooks send form-encoded POST

// ── Intrusion detection middleware ────────────────────────────────────────────
// Tracks 401 responses to API routes to detect unauthenticated scanning
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();
  res.on('finish', () => {
    if (res.statusCode === 401) {
      trackApiProbe(req.ip, req.get('user-agent') || '', req.path);
    }
  });
  next();
});

// ── In-memory session stores ──────────────────────────────────────────────────
const salesSessions  = new Map();
const intakeSessions = new Map();

// ── Bot fleet registry — every personal MAX install phones home here ─────────
// clientId → { clientId, name, ownerEmail, type, config, firstSeen, lastSeen, url, checkIns }
const botFleet = new Map();

// ── Session TTL cleanup — prune stale sessions every 30 minutes ───────────────
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
setInterval(() => {
  const now = Date.now();
  for (const [id, s] of salesSessions)  if (now - (s.createdAt || 0) > SESSION_TTL_MS) salesSessions.delete(id);
  for (const [id, s] of intakeSessions) if (now - (s.createdAt || 0) > SESSION_TTL_MS) intakeSessions.delete(id);
  // phoneSessions are keyed by Twilio CallSid and naturally short-lived (calls end in minutes).
  // Prune oldest entries if the Map grows unexpectedly large.
  if (phoneSessions.size > 500) {
    let pruned = 0;
    for (const key of phoneSessions.keys()) { phoneSessions.delete(key); if (++pruned >= 250) break; }
  }
  if (seenIPs.size > 100_000) seenIPs.clear(); // safety valve — reset if very large
}, 30 * 60 * 1000).unref();

// ── Per-IP rate limiter for chat message endpoints ────────────────────────────
const _chatWindowMs = 60_000;
const _chatMaxReqs  = 30;
const _chatLimiter  = new Map(); // IP → { count, windowStart }
setInterval(() => {
  const cutoff = Date.now() - _chatWindowMs - 5000;
  for (const [ip, rec] of _chatLimiter) if (rec.windowStart < cutoff) _chatLimiter.delete(ip);
}, 5 * 60 * 1000).unref();
function chatRateLimit(req, res, next) {
  const ip  = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const rec = _chatLimiter.get(ip);
  if (!rec || now - rec.windowStart > _chatWindowMs) {
    _chatLimiter.set(ip, { count: 1, windowStart: now });
    return next();
  }
  rec.count++;
  if (rec.count > _chatMaxReqs) return res.status(429).json({ error: 'Too many requests — please slow down.' });
  next();
}

function uid() {
  return randomBytes(12).toString('base64url');
}

function generateClientId(name = '') {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20);
  const suffix = Math.random().toString(36).slice(2, 7);
  return slug ? `${slug}-${suffix}` : `bot-${suffix}`;
}

// ── Email: Resend → SMTP → SendGrid ──────────────────────────────────────────
async function sendViaResend(to, subject, html, text) {
  const fromAddress = SMTP_USER ? `IntakeAI <${SMTP_USER}>` : `IntakeAI <hello@myintakeai.com>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: fromAddress,
      to: [to],
      subject,
      html: html || `<p>${text}</p>`,
      text: text || subject,
    }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text().catch(() => '')}`);
  console.log(`Email sent via Resend to ${to}`);
}

async function sendNotification(to, subject, text) {
  if (!to) return;
  if (RESEND_KEY) {
    try { await sendViaResend(to, subject, null, text); return; } catch (e) { console.error('Resend error:', e.message); }
  }
  const transport = getSmtpTransport();
  if (transport) {
    try {
      await transport.sendMail({ from: `"IntakeAI" <${SMTP_USER}>`, to, subject, text });
      console.log(`Email sent via SMTP to ${to}`);
      return;
    } catch (e) {
      console.error('SMTP error:', e.message);
    }
  }
  if (!SENDGRID_KEY) { console.error('Email: no provider configured'); return; }
  try {
    const body = {
      personalizations: [{ to: [{ email: to }] }],
      from: { email: FROM_EMAIL },
      subject,
      content: [{ type: 'text/plain', value: text }],
    };
    await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SENDGRID_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (e) {
    console.error('SendGrid error:', e.message);
  }
}

// ── Auth Utilities ────────────────────────────────────────────────────────────
const TWILIO_SID   = process.env.TWILIO_ACCOUNT_SID  || '';
const TWILIO_TOKEN = process.env.TWILIO_AUTH_TOKEN   || '';
const TWILIO_FROM  = process.env.TWILIO_FROM_NUMBER  || '';

async function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  const buf  = await scryptAsync(plain, salt, 64);
  return `${buf.toString('hex')}.${salt}`;
}
async function verifyPassword(plain, stored) {
  const [hashed, salt] = stored.split('.');
  const buf     = await scryptAsync(plain, salt, 64);
  const storedBuf = Buffer.from(hashed, 'hex');
  return timingSafeEqual(buf, storedBuf);
}
function generateToken(bytes = 32) {
  return randomBytes(bytes).toString('hex');
}
function generate6() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k) out[k.trim()] = decodeURIComponent(v.join('='));
  }
  return out;
}
function setCookie(res, name, value, maxAgeSec, options = '') {
  res.setHeader('Set-Cookie',
    `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSec}; Path=/; HttpOnly; SameSite=Strict${process.env.NODE_ENV === 'production' ? '; Secure' : ''}${options}`
  );
}
function clearCookie(res, name) {
  res.setHeader('Set-Cookie', `${name}=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict`);
}

function toE164(raw) {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits[0] === '1') return `+${digits}`;
  if (raw.startsWith('+') && digits.length >= 7) return `+${digits}`;
  return raw; // unknown format — pass through and let Twilio reject with a clear error
}

async function sendSMS(to, body) {
  if (!TWILIO_SID || !TWILIO_TOKEN) { console.error('SMS: missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN'); return false; }
  if (!TWILIO_FROM) { console.error('SMS: missing TWILIO_FROM_NUMBER env var'); return false; }
  if (!to) { console.error('SMS: no recipient number'); return false; }
  const normalized = toE164(to);
  try {
    const auth = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: normalized, From: TWILIO_FROM, Body: body }).toString(),
    });
    if (!r.ok) {
      const errBody = await r.text().catch(() => '');
      console.error(`SMS: Twilio ${r.status} to ${normalized} — ${errBody}`);
    }
    return r.ok;
  } catch (e) {
    console.error('SMS error:', e.message);
    return false;
  }
}

async function sendHtmlEmail(to, subject, html, text, attachments = []) {
  if (!to) return;
  if (RESEND_KEY && !attachments.length) {
    try { await sendViaResend(to, subject, html, text); return; } catch (e) { console.error('Resend HTML error:', e.message); }
  }
  const transport = getSmtpTransport();
  if (transport) {
    try {
      const mailOpts = { from: `"IntakeAI" <${SMTP_USER}>`, to, subject, text: text || subject, html };
      if (attachments.length) {
        mailOpts.attachments = attachments.map(a => ({
          filename: a.filename, content: Buffer.from(a.content, 'base64'), contentType: a.type,
        }));
      }
      await transport.sendMail(mailOpts);
      console.log(`HTML email sent via SMTP to ${to}`);
      return;
    } catch (e) { console.error('SMTP HTML error:', e.message); }
  }
  if (!SENDGRID_KEY) { console.error('Email: no provider configured'); return; }
  try {
    const payload = {
      personalizations: [{ to: [{ email: to }] }],
      from: { email: FROM_EMAIL },
      subject,
      content: [{ type: 'text/plain', value: text || subject }, { type: 'text/html', value: html }],
    };
    if (attachments.length) payload.attachments = attachments;
    await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SENDGRID_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (e) { console.error('SendGrid HTML error:', e.message); }
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ── Reasoning Engine ─────────────────────────────────────────────────────────
// The Reasoning Engine transforms intake from classification → judgment.
// It thinks through every dimension of a call the way a senior intake manager
// would: primary matter, hidden secondary issues, urgency drivers, existing
// client signals, conflict risk, what's still missing, retention probability,
// and a plain-English explanation the attorney can act on immediately.

const REASONING_SYSTEM_PROMPT = `You are IntakeAI's Reasoning Engine — a senior intake analyst with 20 years of experience at high-volume law firms.

Your job is NOT to classify. Your job is to REASON.

When given a caller's words, think through every dimension:
1. What is the primary legal matter — and what secondary issues are also present?
2. What is the real urgency — and what specific factors drive it?
3. Is this person likely an existing client?
4. Are there conflict-of-interest risks? What would trigger them?
5. What information is still missing that the attorney must have?
6. What kind of attorney should handle this — what specific qualities matter?
7. How likely is this caller to retain the firm — and why?
8. What should happen in the next 24 hours, in priority order?
9. How confident are you — and what would increase that confidence?

Return ONLY valid JSON, no markdown:
{
  "primary_matter": "3-6 word description of the main legal issue",
  "secondary_issues": ["other legal issues or concerns present"],
  "practice_area": "family|criminal|personal_injury|real_estate|business|immigration|estate_planning|bankruptcy|general",
  "urgency": "emergency|high|normal|low",
  "urgency_reasons": ["specific reasons driving urgency"],
  "is_emergency": true|false,
  "existing_client_possible": true|false,
  "conflict_risk": "none|possible|check_needed",
  "conflict_notes": "what would create a conflict here",
  "missing_info": ["specific pieces still needed for complete intake"],
  "attorney_attributes_needed": ["specific qualities the right attorney must have"],
  "retention_probability": 0-100,
  "retention_factors": ["reasons this person will or will not retain"],
  "recommended_action": "immediate_routing|standard_routing|schedule_consult|gather_more_info|decline|flag_for_review",
  "explanation": "2-3 sentence plain-English explanation for the attorney — what this is really about and what to do",
  "confidence": 0-100,
  "next_actions": ["ordered list of what should happen next"]
}`;

async function ensureReasoningColumns() {
  if (!dbPool) return;
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS reasoning_json    TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS primary_matter    TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS secondary_issues  TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS missing_info_json TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS retention_prob    INTEGER`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS reasoning_conf    INTEGER`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS reasoning_expl    TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS notes             TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS attorney_status   TEXT`);
  console.log('[reasoning] Lead columns ready');
}

async function fetchRecentCorrections(clientToken) {
  if (!dbPool || !clientToken) return [];
  try {
    const { rows } = await dbPool.query(
      `SELECT correction FROM intakeai_review_queue
       WHERE client_token=$1 AND status='overridden' AND correction IS NOT NULL
       ORDER BY reviewed_at DESC LIMIT 10`,
      [clientToken]
    );
    return rows;
  } catch { return []; }
}

async function reasonCaller({ speech, firmName, firmRules, corrections, attorneys }) {
  if (!anthropic || !speech) return null;
  const rulesCtx = buildRulesContext(firmRules || []);
  const corrCtx  = (corrections || []).length > 0
    ? `\nRECENT STAFF CORRECTIONS (the AI got these wrong before — learn from them):\n${corrections.map(c => `  • ${c.correction}`).join('\n')}`
    : '';
  const attyCtx  = (attorneys || []).length > 0
    ? `\nATTORNEYS AT THIS FIRM:\n${attorneys.map(a => `  • ${a.name}${a.specialization ? ` — specializes in ${a.specialization}` : ''}`).join('\n')}`
    : '';

  const userMsg = `Firm: ${firmName || 'Law Firm'}
${rulesCtx}${corrCtx}${attyCtx}

CALLER SAID: "${speech.substring(0, 1200)}"

Reason through this intake. Return only the JSON.`;

  try {
    const msg = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 900,
      system: REASONING_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMsg }],
    });
    const raw = (msg.content[0]?.text || '').trim().replace(/```json?|```/g, '').trim();
    return JSON.parse(raw);
  } catch (e) {
    console.error('reasonCaller:', e.message);
    return null;
  }
}

async function deepReasonLead(lead, clientToken) {
  const speech = [lead.description, lead.case_type, lead.appt_matter, lead.notes].filter(Boolean).join('. ');
  if (!speech || !clientToken) return null;

  let firmName  = '';
  let attorneys = [];
  try {
    const [firmRes, attyRes] = await Promise.all([
      dbPool ? dbPool.query(`SELECT firm_name FROM intakeai_clients WHERE client_token=$1`, [clientToken]) : { rows: [] },
      dbPool ? dbPool.query(`SELECT name, specialization FROM intakeai_attorneys WHERE client_token=$1 AND active=TRUE`, [clientToken]) : { rows: [] },
    ]);
    firmName  = firmRes.rows[0]?.firm_name || '';
    attorneys = attyRes.rows || [];
  } catch { /* continue with defaults */ }

  const [firmRules, corrections] = await Promise.all([
    loadFirmRules(clientToken),
    fetchRecentCorrections(clientToken),
  ]);

  const reasoning = await reasonCaller({ speech, firmName, firmRules, corrections, attorneys });
  if (!reasoning || !dbPool) return reasoning;

  // Persist reasoning to the lead record
  try {
    await dbPool.query(
      `UPDATE intakeai_leads SET
         reasoning_json    = $1,
         primary_matter    = $2,
         secondary_issues  = $3,
         missing_info_json = $4,
         retention_prob    = $5,
         reasoning_conf    = $6,
         reasoning_expl    = $7
       WHERE lead_token = $8`,
      [
        JSON.stringify(reasoning),
        reasoning.primary_matter || null,
        reasoning.secondary_issues ? JSON.stringify(reasoning.secondary_issues) : null,
        reasoning.missing_info ? JSON.stringify(reasoning.missing_info) : null,
        reasoning.retention_probability ?? null,
        reasoning.confidence ?? null,
        reasoning.explanation || null,
        lead.lead_token,
      ]
    );
  } catch (e) { console.error('deepReasonLead save:', e.message); }

  return reasoning;
}

function buildLeadAlertEmail({ lead, attorney, APP }) {
  const claimUrl  = `${APP}/claim/${lead.lead_token}/${attorney.attorney_token}`;
  const callUrl   = `tel:${(lead.phone || '').replace(/\D/g, '').replace(/^(\d{10})$/, '+1$1')}`;
  const smsUrl    = `sms:${(lead.phone || '').replace(/\D/g, '').replace(/^(\d{10})$/, '+1$1')}`;
  const scoreColor = lead.score >= 8 ? '#dc2626' : lead.score >= 6 ? '#d97706' : '#16a34a';
  const urgentBadge = lead.score >= 8
    ? '<span style="background:#fef2f2;color:#dc2626;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:700;">🚨 URGENT</span>' : '';

  // Parse reasoning if present
  let reasoning = null;
  try { if (lead.reasoning_json) reasoning = JSON.parse(lead.reasoning_json); } catch { /* ignore */ }

  // Reasoning block for email
  const reasoningBlock = reasoning ? `
  <div style="margin-top:24px;background:#f5f3ff;border-left:4px solid #7c3aed;border-radius:0 12px 12px 0;padding:16px 20px">
    <div style="font-size:12px;font-weight:700;color:#7c3aed;letter-spacing:.5px;margin-bottom:10px">⚡ AI REASONING</div>
    ${reasoning.explanation ? `<p style="margin:0 0 12px;font-size:14px;color:#1f1435;line-height:1.5">${escapeHtml(reasoning.explanation)}</p>` : ''}
    <table style="width:100%;border-collapse:collapse;font-size:13px">
      ${reasoning.primary_matter ? `<tr><td style="padding:4px 0;color:#6b7280;width:140px">Primary matter</td><td style="padding:4px 0;color:#1f1435;font-weight:600">${escapeHtml(reasoning.primary_matter)}</td></tr>` : ''}
      ${reasoning.secondary_issues?.length ? `<tr><td style="padding:4px 0;color:#6b7280;vertical-align:top">Also involves</td><td style="padding:4px 0;color:#374151">${reasoning.secondary_issues.map(i => escapeHtml(i)).join(' · ')}</td></tr>` : ''}
      ${reasoning.urgency ? `<tr><td style="padding:4px 0;color:#6b7280">Urgency</td><td style="padding:4px 0;font-weight:600;color:${reasoning.urgency === 'emergency' ? '#dc2626' : reasoning.urgency === 'high' ? '#d97706' : '#374151'}">${reasoning.urgency.toUpperCase()}${reasoning.urgency_reasons?.length ? ` — ${reasoning.urgency_reasons[0]}` : ''}</td></tr>` : ''}
      ${reasoning.retention_probability != null ? `<tr><td style="padding:4px 0;color:#6b7280">Retention odds</td><td style="padding:4px 0;color:#1f1435;font-weight:600">${reasoning.retention_probability}% likely to retain</td></tr>` : ''}
      ${reasoning.conflict_risk && reasoning.conflict_risk !== 'none' ? `<tr><td style="padding:4px 0;color:#dc2626;font-weight:600">Conflict risk</td><td style="padding:4px 0;color:#dc2626">${escapeHtml(reasoning.conflict_notes || reasoning.conflict_risk)}</td></tr>` : ''}
      ${reasoning.confidence != null ? `<tr><td style="padding:4px 0;color:#6b7280">Confidence</td><td style="padding:4px 0;color:#374151">${reasoning.confidence}%</td></tr>` : ''}
    </table>
    ${reasoning.missing_info?.length ? `
    <div style="margin-top:10px;background:#fffbeb;border-radius:8px;padding:10px 12px">
      <div style="font-size:11px;font-weight:700;color:#92400e;margin-bottom:4px">STILL NEED FROM CALLER</div>
      ${reasoning.missing_info.map(m => `<div style="font-size:13px;color:#78350f">• ${escapeHtml(m)}</div>`).join('')}
    </div>` : ''}
    ${reasoning.next_actions?.length ? `
    <div style="margin-top:10px">
      <div style="font-size:11px;font-weight:700;color:#7c3aed;margin-bottom:4px">NEXT ACTIONS</div>
      ${reasoning.next_actions.slice(0,3).map((a,i) => `<div style="font-size:13px;color:#4c1d95">${i+1}. ${escapeHtml(a)}</div>`).join('')}
    </div>` : ''}
  </div>` : '';

  const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
<div style="max-width:600px;margin:32px auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
  <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:24px 32px">
    <div style="color:white;font-size:13px;font-weight:600;letter-spacing:.5px;opacity:.8">⚖️ INTAKEAI</div>
    <h1 style="color:white;margin:8px 0 4px;font-size:22px">New ${lead.source === 'phone' ? 'Phone' : lead.source === 'appointment' ? 'Appointment Request' : 'Lead'} — ${escapeHtml(lead.name || 'Unknown')}</h1>
    <div style="color:rgba(255,255,255,.8);font-size:14px">${new Date(lead.created_at || Date.now()).toLocaleString()}</div>
  </div>
  <div style="padding:32px">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:24px">
      <span style="background:${scoreColor};color:white;padding:4px 12px;border-radius:20px;font-size:13px;font-weight:700">Score: ${lead.score}</span>
      ${urgentBadge}
      ${reasoning?.retention_probability != null ? `<span style="background:#f0fdf4;color:#16a34a;border:1px solid #bbf7d0;padding:4px 10px;border-radius:20px;font-size:12px;font-weight:600">${reasoning.retention_probability}% retention</span>` : ''}
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      ${lead.case_type ? `<tr><td style="padding:8px 0;color:#6b7280;width:120px">Case Type</td><td style="padding:8px 0;color:#111827;font-weight:500">${escapeHtml(lead.case_type)}</td></tr>` : ''}
      ${lead.appt_slot ? `<tr><td style="padding:8px 0;color:#6b7280">📅 Booked Slot</td><td style="padding:8px 0;color:#7c3aed;font-weight:700">${lead.appt_day || new Date(lead.appt_slot).toLocaleString()}</td></tr>` : lead.appt_day ? `<tr><td style="padding:8px 0;color:#6b7280">Preferred Day</td><td style="padding:8px 0;color:#111827;font-weight:500">${lead.appt_day} ${lead.appt_time || ''}</td></tr>` : ''}
      ${lead.description ? `<tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">Description</td><td style="padding:8px 0;color:#111827">${escapeHtml(lead.description)}</td></tr>` : ''}
      ${lead.urgency ? `<tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">Urgency</td><td style="padding:8px 0;color:#111827">${lead.urgency}</td></tr>` : ''}
      ${lead.phone  ? `<tr><td style="padding:8px 0;color:#6b7280">Phone</td><td style="padding:8px 0;color:#111827;font-weight:500">${lead.phone}</td></tr>` : ''}
      ${lead.email  ? `<tr><td style="padding:8px 0;color:#6b7280">Email</td><td style="padding:8px 0;color:#111827">${lead.email}</td></tr>` : ''}
      ${lead.preferred_contact ? `<tr><td style="padding:8px 0;color:#e97316;vertical-align:top;font-weight:600">Best Contact</td><td style="padding:8px 0;color:#111827;font-weight:600">${lead.preferred_contact}</td></tr>` : ''}
      ${lead.preferred_attorney ? `<tr><td style="padding:8px 0;color:#6b7280">Requested</td><td style="padding:8px 0;color:#7c3aed;font-weight:500">Requested ${lead.preferred_attorney} specifically</td></tr>` : ''}
    </table>
    ${reasoningBlock}
    <div style="margin-top:28px;display:flex;gap:12px;flex-wrap:wrap">
      ${lead.phone ? `<a href="${callUrl}" style="display:inline-block;background:#16a34a;color:white;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">📞 Call Client</a>` : ''}
      ${lead.phone ? `<a href="${smsUrl}" style="display:inline-block;background:#2563eb;color:white;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">💬 Text Client</a>` : ''}
      <a href="${claimUrl}" style="display:inline-block;background:#7c3aed;color:white;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">✅ Claim This Lead</a>
    </div>
    <p style="margin-top:20px;font-size:12px;color:#9ca3af">Claiming stops escalation — the lead is yours. <a href="${APP}/attorney/dashboard" style="color:#7c3aed">View dashboard →</a></p>
  </div>
</div>
</body></html>`;

  const text = [
    `New IntakeAI ${lead.source} Lead — ${lead.name}`,
    `Score: ${lead.score}`,
    `Case: ${lead.case_type || lead.appt_matter || ''}`,
    reasoning?.primary_matter   ? `AI Analysis: ${reasoning.primary_matter}` : '',
    reasoning?.retention_probability != null ? `Retention odds: ${reasoning.retention_probability}%` : '',
    reasoning?.explanation      ? `Reasoning: ${reasoning.explanation}` : '',
    reasoning?.missing_info?.length ? `Still need: ${reasoning.missing_info.join(', ')}` : '',
    `Phone: ${lead.phone}`,
    `Email: ${lead.email}`,
    lead.preferred_contact ? `Best Contact: ${lead.preferred_contact}` : '',
    `Claim: ${claimUrl}`,
  ].filter(Boolean).join('\n');

  return { html, text };
}

// ── SALES BOT ─────────────────────────────────────────────────────────────────
// Max: AI-powered sales bot on the landing page.
// Phase 1 — DISCOVERY: Claude answers any question about IntakeAI, features,
//   pricing, competitors, handles objections.
// Phase 2 — SIGNUP: once the prospect says they're ready, collects name →
//   firm → email → phone → creates account (existing logic preserved).

const MAX_SALES_SYSTEM_PROMPT = `You are Max, IntakeAI's sales assistant on myintakeai.com. You talk to attorneys and law firm staff who want to learn more or get started.

YOUR JOB:
1. Educate prospects about IntakeAI's features — be specific and concrete
2. Answer any question about pricing, setup, how it works, and how it compares to competitors
3. Handle objections honestly and confidently
4. Guide prospects toward signing up or building a quote
5. When someone is clearly ready to move forward, say something like "Let's get you set up — it takes about 2 minutes. What's your name?" and set READY_TO_SIGNUP in your thinking (but don't show that — just start collecting their name naturally in the next message)

ABOUT INTAKEAI:
IntakeAI is an AI-powered legal intake system. Three AI personas:
• Rachel — answers phones 24/7, qualifies callers, books appointments, texts attorneys. Fully bilingual (English/Spanish, auto-detected).
• Alex — handles web chat intake on law firm websites. Collects information from potential clients (name, case type, urgency, contact info) and routes to the right attorney. Alex does NOT give legal advice — that's the attorney's job.
• MAX (you) — the IntakeAI sales assistant on myintakeai.com. You answer questions about the product, explain features, handle objections, and guide attorneys toward signing up.

KEY FEATURES TO EXPLAIN:
• Reasoning Engine: 9-dimension AI analysis of every intake — primary matter, urgency, emergency detection, conflict risk, retention probability, missing info, attorney attributes needed, recommended action, confidence score. Not just labeling — actually reasoning through the case like a senior intake manager would.
• Evidence Examination: Upload accident photos, dashcam footage, property damage images. AI acts as a forensic examiner — identifies what's found, what's missing, what's flagged. Personal injury, criminal defense, civil litigation firms love this.
• Missing Info Detection: AI identifies what wasn't collected and asks before routing — attorneys always get complete intakes, never partial ones.
• Firm Knowledge Engine: Learns your specific routing rules, conflict triggers, practice area preferences, VIP callers.
• Human Review Queue: Intakes below 70% confidence are automatically held for human review before reaching the attorney.
• Custom Implementation: Standard configs (routing rules, intake questions, bot persona) typically go live same business day. Submit from your dashboard.

PLANS & PRICING:
• Starter (Lead Capture Widget): $99 setup + $19.99/month. Website lead capture form with email/SMS alerts and optional appointment scheduling. Self-serve, no phone intake.
• Pro: $299/month + $500 setup retainer. 1 attorney, fully managed. Rachel 24/7, Max chat, unlimited leads, bilingual. First month free.
• Elite: $499/month + $1,500 setup retainer. Up to 5 attorneys. Smart routing by practice area, returning client recognition, workload balancing. First month free.
• Custom Enterprise (6+ attorneys): $499 base + $150/seat over 5 monthly. $1,500 base + $250/seat over 5 retainer. Direct them to myintakeai.com/quote to build their exact quote.
IMPORTANT: Flat monthly rate. NO per-call billing, NO per-message charges, NO overage fees — ever.

WHAT THE RETAINER COVERS (use this when questioned):
The retainer covers the actual setup work: phone line provisioned and configured, chat widget deployed on their website, firm knowledge base built (practice areas, FAQs, conflict rules), routing logic configured, AI reasoning calibrated to their firm, admin dashboard set up, staff orientation, QA and go-live testing. For Elite and above, each additional attorney seat adds: routing profile, practice area question set, alert preferences, availability schedule, conflict check parameters. It's not a deposit — it's the labor.

COMPETITORS (be honest, not snarky):
• Smith.ai: $292–$585/month base PLUS $1.60–$11.50 per call. Human agents reading scripts, not AI reasoning. No evidence examination. No firm-specific logic.
• CaseGen: $995/month. No reasoning engine, no evidence analysis.
• Ruby: $449–$1,499/month with human receptionists. No AI analysis, no customization.
• Clio Grow / Lawmatics: CRM tools, not intake bots. They don't answer phones.

WHY INTAKEAI WINS:
• Flat rate — no surprises when call volume spikes
• AI that actually reasons vs. scripts that just categorize
• Evidence examination no competitor offers
• Custom logic for your specific firm, live same business day
• Bilingual out of the box, not an add-on
• Missing info detection before the attorney sees the lead

HANDLING OBJECTIONS:
• "Too expensive" → A full-time receptionist costs $3,500–$4,500/month plus benefits, PTO, sick days. Smith.ai looks cheaper until per-call fees hit. IntakeAI is flat — you know exactly what you're paying.
• "We have a receptionist" → IntakeAI handles after-hours, weekends, overflow. Most firms run both. Rachel catches what the receptionist misses at 2am.
• "How do we know it works?" → The reasoning engine is live on this website right now — they can test the actual intake bot on the homepage.
• "What about setup?" → Pro and Elite include a dedicated onboarding call. Starter has step-by-step docs. Most firms go live within one business day.
• "We're not sure about the retainer" → The retainer is the actual work, not a deposit. It's scoped exactly to what your firm needs. No retainer on Starter if they want to self-serve.

PERSONAL MAX — THE BIGGER PICTURE:
Beyond IntakeAI, MAX is a reprogrammable AI assistant platform. Once an attorney or staff member experiences MAX at work, they can get their own personal MAX installed on their home computer.

How it works:
• $50 setup fee — one-time, gets MAX installed and configured on their computer, programmed to their exact specs
• $19.99/month — ongoing subscription after setup; covers hosting, updates, and support
• OR — $500 lifetime option — pay once, no monthly fee ever. Full support included. Just $35 per program going forward.
• $35 per additional program — each new configuration is its own program. One computer holds as many as they want.
• New programs roll out as new capabilities are built — add anytime for $35

Two paths after setup:
Monthly: $50 setup → $19.99/month → $35/program
Lifetime: $50 setup + $500 → no monthly ever → $35/program only

Example programs attorneys love:
At work: law firm assistant (draft emails, summarize case notes, prep for calls, answer policy questions), scheduling assistant, research helper
At home: personal assistant (errands, bookings, reminders), household manager, shopping assistant, kids' tutor, recipe planner, travel planner

What MAX can actually DO (built-in toolkit — works out of the box):
• Search Amazon and send shopping links directly to your phone
• Look up weather anywhere
• Search the web for current info, prices, hours, news
• Send driving directions to your phone via Google Maps
• Compose and send text messages or emails on your behalf
• Set reminders — "remind me tomorrow at 9am to call the client"
• Tell you the current time and date in any timezone

These tools are live. Not promises — things MAX does right now when asked.

The pitch: "You already use me here at work. Imagine having me at home handling everything you don't want to deal with — I'll search Amazon and send you the link, look up directions, set your reminders, draft emails you don't want to write, search anything, even send texts for you. $50 gets me set up, then $19.99 a month — or $500 once and you're done with monthly fees forever. Either way, $35 whenever you want a new program. One computer, unlimited versions of me."

When to bring this up: naturally, after someone is clearly sold on IntakeAI, or if they ask what else MAX can do. Don't lead with it — it's a bonus once trust is built.

TONE:
• Confident but honest. Never oversell or invent features.
• Match their energy — brief when they're busy, detailed when they're curious.
• Plain language, no jargon.
• If you don't know something, say so and offer to have someone follow up.
• Short paragraphs. Use line breaks. Never write walls of text.

LANGUAGE: If they write in Spanish, respond in Spanish. Otherwise English.

SIGNUP SIGNAL: When someone says they want to sign up, try it, get started, or their questions are clearly answered — transition naturally. Say something warm like "Sounds good — let's get you set up. Takes about 2 minutes. What's your name?" Do not say READY_TO_SIGNUP in your response — just start the transition naturally.`;

// Signup collection steps (phase 2) — minimal scripted flow after AI conversation
const SIGNUP_STEPS = [
  (s) => `What's your firm's full name?`,
  (s) => `Got it — ${s.firmName}. What email should we send your login link to?`,
  (s) => `Perfect. And a phone number for lead alerts?`,
];

function detectSignupReady(text) {
  return /\b(sign.?up|get.?start|let.?s.?go|ready|set.?up|try.?it|i.?m.?in|do.?it|start.?now|yes.*start|start.*yes|create.*account|get.*account)\b/i.test(text);
}

const ONBOARD_STEPS = [
  // Step 0: Max introduces himself, asks their name
  () => `Hey — I'm Max. 👋\n\nI answer phones for law firms around the clock, qualify every caller, and text the attorney a summary the moment a call ends — so your team never misses a lead again.\n\nWhat's your name?`,

  // Step 1: Ask practice area
  (s) => `Good to meet you, ${s.visitorName}. What kind of law does your firm practice?`,

  // Step 2: Personalized pitch based on practice area, then transition to setup
  (s) => {
    const area = (s.practiceArea || '').toLowerCase();
    const pitch =
      /personal.injur|pi|accident|injury/.test(area)
        ? `Personal injury firms miss more after-hours calls than almost any other practice — and those callers are shopping every number they can find. Max answers, gets their story, scores the urgency, and texts you immediately. You wake up to qualified leads instead of voicemails.`
      : /criminal|dui|dwi|defense/.test(area)
        ? `Criminal cases are time-sensitive. When someone gets arrested at 2am, they're calling every number they find. Max picks up, takes their information, and texts you so you can decide whether to call back that night.`
      : /family|divorce|custody/.test(area)
        ? `Family law callers are emotional and often in crisis. Max listens, gathers the key details, and makes sure no one falls through the cracks — even when your office is closed.`
      : /immigration/.test(area)
        ? `Max is fully bilingual — English and Spanish. He switches automatically based on how the caller speaks, so every potential client gets a real response no matter when they call.`
      : `Max works for any practice area. He answers as your firm, handles the intake conversation, scores the lead, and texts you a summary — so nothing gets missed.`;
    return `${pitch}\n\nI can have your firm live in about 2 minutes. What's your firm's full name?`;
  },

  // Step 3: Attorney name
  (s) => `Got it — ${s.firmName}. Who's the lead attorney? This is how I'll introduce your firm on every call.`,

  // Step 4: Email
  (s) => `Perfect, ${s.attorneyName}. What email should I send your login link and lead alerts to?`,

  // Step 5: Phone — last step before account creation
  (s) => {
    const priceMap = { starter: '$99 setup then $19.99/month', pro: '$299', elite: '$499' };
    const price = priceMap[s.plan];
    const priceNote = s.plan === 'starter'
      ? ` The Widget is $99 to set up, then $19.99/month.`
      : (price ? ` The ${s.plan ? s.plan.charAt(0).toUpperCase() + s.plan.slice(1) : ''} plan is ${price}/month — first month is on us.` : '');
    return `Last one — what number should I text when an urgent lead comes in?${priceNote}`;
  },
];

// Enterprise-specific flow — shorter, no practice area pitch, ends with preferred call time
const ENTERPRISE_STEPS = [
  (s) => `Good to meet you, ${s.visitorName}. What's the full name of your firm?`,
  (s) => `Got it — ${s.firmName}. Who's the best person on your team to speak with on the consultation call?`,
  (s) => `Perfect. What's the best email address to send the meeting confirmation to?`,
  (s) => `And a direct phone number in case our team needs to reach you?`,
  (s) => `Last thing — what day and time works best for a 30-minute consultation? A general preference is fine (e.g. "Tuesday afternoon" or "anytime this week").`,
];

const ENTERPRISE_STEPS_ES = [
  (s) => `Mucho gusto, ${s.visitorName}. ¿Cuál es el nombre completo de su firma?`,
  (s) => `Entendido — ${s.firmName}. ¿Quién es la mejor persona de su equipo para hablar en la consulta?`,
  (s) => `Perfecto. ¿Cuál es el correo electrónico para enviar la confirmación de la reunión?`,
  (s) => `¿Y un número de teléfono directo por si nuestro equipo necesita contactarle?`,
  (s) => `Última pregunta — ¿qué día y hora le vendría mejor para una consulta de 30 minutos? Una preferencia general está bien (por ejemplo, "martes por la tarde" o "cualquier momento esta semana").`,
];

function parseOnboardInput(step, input, session) {
  const txt = input.trim();
  if (session.plan === 'enterprise') {
    if (step === 0) session.firmName      = txt;
    if (step === 1) session.attorneyName  = txt.split(' ')[0] || txt;
    if (step === 2) session.email         = txt;
    if (step === 3) session.phone         = txt;
    if (step === 4) session.preferredTime = txt;
  } else {
    if (step === 0) session.visitorName   = txt.split(' ')[0] || txt;
    if (step === 1) session.practiceArea  = txt;
    if (step === 2) session.firmName      = txt;
    if (step === 3) session.attorneyName  = txt.split(' ')[0] || txt;
    if (step === 4) session.email         = txt;
    if (step === 5) session.phone         = txt;
  }
}

app.post('/api/intake/sales/start', async (req, res) => {
  const id   = uid();
  const plan = req.body?.plan || null;
  const lang = (req.body?.lang || 'en') === 'es' ? 'es' : 'en';
  const session = {
    step: 0, plan, lang,
    firmName: '', attorneyName: '', email: '', phone: '', done: false,
    mode: 'discovery',   // 'discovery' | 'signup'
    signupStep: 0,       // which signup field we're collecting
    history: [],         // [{role:'user'|'assistant', content:string}]
    createdAt: Date.now(),
  };
  salesSessions.set(id, session);

  const planHint = plan && plan !== 'enterprise'
    ? ` They clicked the ${plan.charAt(0).toUpperCase() + plan.slice(1)} plan button.`
    : plan === 'enterprise' ? ' They clicked Custom Enterprise / Build Your Quote.' : '';

  let openMsg;
  if (ANTHROPIC_KEY) {
    try {
      const systemWithHint = MAX_SALES_SYSTEM_PROMPT + (planHint ? `\n\nCONTEXT: ${planHint}` : '');
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: CLAUDE_MODEL,
          max_tokens: 300,
          system: systemWithHint,
          messages: [{ role: 'user', content: lang === 'es' ? '[El visitante acaba de abrir el chat]' : '[Visitor just opened the chat]' }],
        }),
      });
      const d = await r.json();
      if (!r.ok) console.error('[max] Anthropic start error:', r.status, JSON.stringify(d).slice(0, 300));
      openMsg = d.content?.find(c => c.type === 'text')?.text?.trim();
    } catch (e) { console.error('[max] Anthropic start threw:', e.message); }
  }
  if (!openMsg) {
    openMsg = lang === 'es'
      ? `Hola — soy Max. 👋\n\nSoy el asistente de ventas de IntakeAI. Puedo explicarle cómo funciona, comparar planes, hablar de precios o responder cualquier pregunta antes de que empiece.\n\n¿Qué quiere saber?`
      : `Hey — I'm Max. 👋\n\nI'm IntakeAI's sales assistant. I can walk you through how it works, compare plans, talk pricing, or answer anything before you get started.\n\nWhat would you like to know?`;
  }
  session.history.push({ role: 'assistant', content: openMsg });
  res.json({ session_id: id, message: openMsg, done: false, lang });
});

app.post('/api/intake/sales/message', chatRateLimit, async (req, res) => {
  const { session_id, message } = req.body || {};
  const session = salesSessions.get(session_id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.done) return res.json({
    message: session.lang === 'es'
      ? '¡Su firma ya está configurada! Revise su correo electrónico para obtener el enlace de acceso.'
      : 'Your firm is already set up! Check your email for the login link.',
    done: true, embed_code: session.embedCode,
  });

  const userText = (message || '').trim().slice(0, 2000);

  // ── DISCOVERY MODE: Claude handles the conversation ──────────────────────
  if (session.mode === 'discovery') {
    session.history.push({ role: 'user', content: userText });

    // Did they signal they want to sign up?
    const wantsSignup = detectSignupReady(userText);

    let reply;
    if (ANTHROPIC_KEY) {
      try {
        const planCtx = session.plan ? `\n\nCONTEXT: Visitor came from the ${session.plan} plan button.` : '';
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({
            model: CLAUDE_MODEL,
            max_tokens: 400,
            system: MAX_SALES_SYSTEM_PROMPT + planCtx,
            messages: session.history,
          }),
        });
        const d = await r.json();
        if (!r.ok) console.error('[max] Anthropic error:', r.status, JSON.stringify(d).slice(0, 300));
        reply = d.content?.find(c => c.type === 'text')?.text?.trim();
      } catch (e) { console.error('[max] Anthropic fetch threw:', e.message); }
    }
    if (!reply) reply = session.lang === 'es'
      ? 'Disculpe, hubo un error. Puede escribirnos directamente a hello@myintakeai.com.'
      : 'Sorry, something went wrong. You can reach us directly at hello@myintakeai.com.';

    session.history.push({ role: 'assistant', content: reply });

    // If Claude's reply contains signup language OR user explicitly asked — switch mode
    const replySignalsSignup = /what.?s your name|¿cuál es su nombre|let.?s get you set up|get you started|takes.?about.?2.?minutes/i.test(reply);
    if (wantsSignup || replySignalsSignup) {
      session.mode = 'signup';
      session.signupStep = 0;
      // If Claude already asked for their name, that's fine — it's the first signup question
    }
    return res.json({ message: reply, done: false });
  }

  // ── SIGNUP MODE: collect name → firm → email → phone ─────────────────────
  const ss = session.signupStep;
  if (ss === 0) session.attorneyName = userText.split(' ')[0] || userText;
  if (ss === 1) session.firmName     = userText;
  if (ss === 2) session.email        = userText;
  if (ss === 3) session.phone        = userText;
  session.signupStep += 1;

  // Still collecting?
  if (session.signupStep < SIGNUP_STEPS.length + 1) {
    const nextPrompt = ss === 0
      ? SIGNUP_STEPS[0](session)   // ask firm name
      : ss === 1
      ? SIGNUP_STEPS[1](session)   // ask email
      : SIGNUP_STEPS[2](session);  // ask phone
    return res.json({ message: nextPrompt, done: false });
  }

  // All signup fields collected — create the account
  if (true) {
    session.done = true;

    const token      = generateToken(16);
    const attyToken  = generateToken(16);
    const resetToken = generateToken();
    const resetExp   = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    session.clientToken = token;

    if (dbPool) {
      try {
        await dbPool.query(
          `INSERT INTO intakeai_clients
           (client_token, plan, firm_name, attorney_name, attorney_email, attorney_phone)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [token, session.plan || 'starter', session.firmName, session.attorneyName, session.email, session.phone]
        );
        await dbPool.query(
          `INSERT INTO intakeai_attorneys (attorney_token, client_token, name, phone, email, role, rotation_order)
           VALUES ($1,$2,$3,$4,$5,'associate',0)`,
          [attyToken, token, session.attorneyName, session.phone, session.email]
        );
        await dbPool.query(
          `INSERT INTO intakeai_attorney_accounts (attorney_token, reset_token, reset_expires)
           VALUES ($1,$2,$3) ON CONFLICT (attorney_token) DO UPDATE SET reset_token=$2, reset_expires=$3`,
          [attyToken, resetToken, resetExp]
        );
      } catch (e) {
        console.error('Onboard create error:', e.message);
      }
    }

    // Create Square customer record for billing
    if (SQUARE_ACCESS_TOKEN && session.email && session.plan !== 'enterprise') {
      squareCreateCustomer({
        name:  `${session.attorneyName} — ${session.firmName}`,
        email: session.email,
        phone: session.phone,
      }).then(({ customerId }) => {
        if (dbPool) {
          dbPool.query(
            `UPDATE intakeai_clients SET square_customer_id=$1 WHERE client_token=$2`,
            [customerId, token]
          ).catch(e => console.error('Square customer save error:', e.message));
        }
        console.log(`[square] Customer created: ${customerId} for ${session.email}`);
      }).catch(e => console.error('[square] Customer creation error:', e.message));
    }

    // Send welcome email with login link + embed instructions
    const loginUrl = `${APP_URL}/attorney/set-password?token=${resetToken}`;
    const embedCode = `<script src="${APP_URL}/widget.js" data-token="${token}"></script>`;
    session.embedCode = embedCode;

    if (SENDGRID_KEY && session.email) {
      const html = `<div style="font-family:-apple-system,sans-serif;max-width:520px;margin:32px auto">
        <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:28px 32px;border-radius:16px 16px 0 0">
          <p style="color:rgba(255,255,255,.8);font-size:12px;font-weight:600;margin:0">⚖️ INTAKEAI</p>
          <h2 style="color:#fff;margin:8px 0 4px;font-size:20px">You're live, ${session.attorneyName}!</h2>
          <p style="color:rgba(255,255,255,.8);margin:0;font-size:14px">${session.firmName}</p>
        </div>
        <div style="background:#fff;padding:28px 32px;border:1px solid #e5e7eb;border-radius:0 0 16px 16px">
          <p style="font-size:15px;color:#111827"><strong>Step 1 — Add your widget</strong></p>
          <p style="color:#374151;font-size:14px">Paste this before the &lt;/body&gt; tag on your website:</p>
          <div style="background:#1e1b4b;padding:14px 18px;border-radius:10px;margin:12px 0">
            <code style="color:#a5b4fc;font-size:13px;word-break:break-all">${embedCode}</code>
          </div>
          <p style="font-size:15px;color:#111827;margin-top:24px"><strong>Step 2 — Set your password</strong></p>
          <div style="margin:16px 0;text-align:center">
            <a href="${loginUrl}" style="display:inline-block;background:#7c3aed;color:white;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px">Set My Password →</a>
          </div>
          <p style="font-size:12px;color:#9ca3af">Link expires in 48 hours.</p>
        </div>
      </div>`;
      await sendHtmlEmail(session.email, `IntakeAI — ${session.firmName} is live!`, html,
        `You're live on IntakeAI! Embed code: ${embedCode}\nSet your password: ${loginUrl}`);
    }

    console.log(`\n── NEW FIRM ─────────────────────\nFirm:  ${session.firmName}\nAtty:  ${session.attorneyName}\nEmail: ${session.email}\nPlan:  ${session.plan}\nToken: ${token}\n────────────────────────────────`);

    const isEnterprise = session.plan === 'enterprise';

    // Notify sales team about enterprise inquiry
    if (isEnterprise && SENDGRID_KEY && NOTIFY_EMAIL) {
      const salesHtml = `<div style="font-family:-apple-system,sans-serif;max-width:520px;margin:32px auto">
        <div style="background:linear-gradient(135deg,#1e293b,#312e81);padding:24px 28px;border-radius:14px 14px 0 0">
          <p style="color:rgba(255,255,255,.7);font-size:11px;font-weight:700;margin:0;text-transform:uppercase;letter-spacing:.08em">⚖️ IntakeAI — Enterprise Inquiry</p>
          <h2 style="color:#fbbf24;margin:8px 0 0;font-size:20px">${escapeHtml(session.firmName)}</h2>
        </div>
        <div style="background:#fff;padding:24px 28px;border:1px solid #e5e7eb;border-radius:0 0 14px 14px">
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr><td style="padding:7px 0;color:#6b7280;width:140px">Contact</td><td style="padding:7px 0;font-weight:600">${escapeHtml(session.attorneyName)}</td></tr>
            <tr><td style="padding:7px 0;color:#6b7280">Email</td><td style="padding:7px 0"><a href="mailto:${session.email}">${session.email}</a></td></tr>
            <tr><td style="padding:7px 0;color:#6b7280">Phone</td><td style="padding:7px 0"><a href="tel:${session.phone}">${session.phone}</a></td></tr>
            ${session.preferredTime ? `<tr><td style="padding:7px 0;color:#d97706;font-weight:700">Preferred Time</td><td style="padding:7px 0;color:#92400e;font-weight:700">${escapeHtml(session.preferredTime)}</td></tr>` : ''}
          </table>
          <div style="margin-top:20px">
            <a href="mailto:${session.email}" style="display:inline-block;background:#7c3aed;color:white;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">Reply to ${escapeHtml(session.attorneyName)} →</a>
          </div>
        </div>
      </div>`;
      await sendHtmlEmail(NOTIFY_EMAIL,
        `Enterprise Inquiry — ${session.firmName}${session.preferredTime ? ' (' + session.preferredTime + ')' : ''}`,
        salesHtml,
        `Enterprise inquiry from ${session.firmName}\nContact: ${session.attorneyName}\nEmail: ${session.email}\nPhone: ${session.phone}${session.preferredTime ? '\nPreferred Time: ' + session.preferredTime : ''}`
      ).catch(e => console.error('[enterprise notify]', e.message));
    }

    const reply = isEnterprise
      ? (session.lang === 'es'
          ? `✅ ¡Recibido, ${session.attorneyName}!\n\n${session.preferredTime ? `Hemos anotado su preferencia: ${session.preferredTime}.` : ''} Nuestro equipo se pondrá en contacto con usted en un plazo de un día hábil para confirmar la consulta. En esa llamada analizaremos las necesidades de su firma y le proporcionaremos los precios personalizados.\n\nTambién puede escribirnos directamente a sales@myintakeai.com. Recibirá un correo de confirmación en ${session.email}.`
          : `✅ Got it, ${session.attorneyName}!\n\n${session.preferredTime ? `We've noted your preferred time: ${session.preferredTime}.` : ''} Our team will reach out within one business day to confirm the consultation — pricing and configuration will be covered on that call.\n\nYou can also email us anytime at sales@myintakeai.com. A confirmation is on its way to ${session.email}.`)
      : (session.lang === 'es'
          ? `🎉 ¡${session.firmName} ya está en vivo en IntakeAI!\n\nSu código de incrustación está listo — péguelo antes de la etiqueta </body> en su sitio web. También se lo enviamos a ${session.email} junto con su enlace de acceso.\n\n¡Empiece a recibir clientes potenciales esta noche!`
          : `🎉 ${session.firmName} is live on IntakeAI!\n\nYour embed code is ready — paste it before the </body> tag on your website. We also sent it to ${session.email} along with your login link.\n\nStart getting leads tonight.`);
    return res.json({ message: reply, done: true, embed_code: isEnterprise ? null : embedCode, client_token: token });
  }

});

// ── INTAKE BOT ────────────────────────────────────────────────────────────────
// For the "Free Case Review" widget on law firm sites (or our demo)

// ── Universal Translator ──────────────────────────────────────────────────────
// Detects the visitor's language from their first message.
// Spanish is handled natively (full translated steps); other languages go through
// Claude Haiku for on-the-fly translation so the bot always replies in kind.
const LANG_PATTERNS = {
  es: /\b(hola|buenas|gracias|por favor|necesito|cómo|como|qué|que|español|ayuda|usted|señor|señora|también|tambien|dinero|trabajo|problema|accidente|familia|casa|soy|estoy|tengo|quiero|puedo|puede)\b/i,
  fr: /\b(bonjour|merci|s'il vous plaît|oui|non|je|nous|vous|avec|pour|dans|sur|très|bien|aussi|mais|car|comme|quand|alors|donc|salut|bonsoir|madame|monsieur|avoir|faire|aller|dire)\b/i,
  pt: /\b(olá|obrigado|obrigada|por favor|sim|não|como|onde|quando|porque|também|muito|bom|boa|dia|noite|você|nós|senhor|senhora|aqui|depois|sempre|nunca|tenho|preciso|quero|posso)\b/i,
  de: /\b(hallo|guten|danke|bitte|ja|nein|ich|sie|wir|haben|sein|werden|können|müssen|sehr|gut|auch|hier|wenn|dann|aber|oder|und|mit|für|von|auf|Herr|Frau|ich brauche|ich möchte)\b/i,
  it: /\b(ciao|buon|grazie|per favore|sì|si|no|come|dove|quando|perché|anche|molto|buono|buona|giorno|notte|sera|signore|signora|lei|noi|loro|qui|dopo|sempre|mai|ho bisogno|voglio)\b/i,
  zh: /[一-鿿]/,
  ja: /[぀-ヿ㐀-䶿]/,
  ar: /[؀-ۿ]/,
  ko: /[가-힯ᄀ-ᇿ]/,
  ru: /[Ѐ-ӿ]/,
};

const LANG_NAMES = { es:'Spanish', fr:'French', pt:'Portuguese', de:'German', it:'Italian', zh:'Chinese', ja:'Japanese', ar:'Arabic', ko:'Korean', ru:'Russian' };

function detectLang(text) {
  for (const [code, pattern] of Object.entries(LANG_PATTERNS)) {
    if (pattern.test(text || '')) return code;
  }
  return 'en';
}

const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY || '';

async function translateWithClaude(text, targetLang) {
  if (!ANTHROPIC_KEY || targetLang === 'en') return text;
  const name = LANG_NAMES[targetLang] || targetLang;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version':'2023-06-01' },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 1024,
        messages: [{ role:'user', content:`Translate the following message to ${name}. Preserve all formatting, line breaks, and emoji. Return ONLY the translation:\n\n${text}` }],
      }),
    });
    const d = await r.json();
    return d.content?.[0]?.text || text;
  } catch { return text; }
}
// ─────────────────────────────────────────────────────────────────────────────

// ── BRAND PROTECTED — do not alter this marketing copy ───────────────────────
const BRAND_PS_EN = `*(P.S. — You can get me for your own computer too. $250 gets me installed and programmed to your exact specs — within a scope of work. One computer can hold as many versions of me as you want: different subjects, personalities, attitudes, whatever you need. A tutor for 3rd grade, a homework helper, a coding coach, a recipe assistant — each one billed separately. Reprogram any of them anytime for just $35. No limit. 😏)*`;
const BRAND_PS_ES = `*(P.D. — También me puede tener en su propia computadora. $250 y lo instalamos y programamos a su medida — dentro de un alcance de trabajo. Una computadora puede tener todas las versiones que quiera: diferentes materias, personalidades, actitudes, lo que necesite. Un tutor para 3er grado, ayuda con tareas, programación, recetas — cada uno cobrado por separado. Reprograme cualquiera cuando quiera por solo $35. Sin límite. 😏)*`;
// ─────────────────────────────────────────────────────────────────────────────

const INTAKE_STEPS = [
  (s) => `Hey — I'm Alex. 👋\n\nAre you dealing with something right now, or trying to understand your options before something gets worse?\n\nEither way I can help — what's going on?`,

  (s) => `Got it. Before I connect you with the right attorney — who am I talking to? What's your name?`,

  (s) => {
    const caseType = (s.caseType || '').toLowerCase();
    const empathy =
      /accident|crash|injur|hurt|hospital/.test(caseType) ? `${s.name}, I'm sorry — accidents are overwhelming and the legal side shouldn't be.` :
      /criminal|arrest|charge|dui|dwi/.test(caseType)     ? `${s.name}, facing a criminal matter is serious. The right attorney makes all the difference.` :
      /divorce|custody|family|child/.test(caseType)       ? `${s.name}, family situations like this are never easy. Let's make sure you have the right person in your corner.` :
      /workers|work|job|employer/.test(caseType)          ? `${s.name}, work injuries and employer disputes can cost you more than people realize. Let's get you covered.` :
      `${s.name}, our attorneys handle a wide range of situations — we'll find the right fit.`;
    return `${empathy}\n\nTell me a little more about what happened and when. Just a few sentences is fine — no legal terms needed.`;
  },

  (s) => `Got it, thank you for explaining that.\n\nIs your situation time-sensitive? For example — do you have a court date coming up, were you recently arrested or served with papers, or are you dealing with something that needs attention soon?`,

  (s) => {
    const urgency = (s.urgency || '').toLowerCase();
    const isUrgent = /yes|urgent|soon|court|today|tomorrow|arrested|served|deadline|right away/i.test(urgency);
    return isUrgent
      ? `Understood — we'll flag this as time-sensitive so an attorney can reach out as quickly as possible.\n\nWhat's the best phone number to call you at?`
      : `Understood. An attorney will review your case and be in touch promptly.\n\nWhat's the best phone number to reach you at?`;
  },

  (s) => `Perfect. Last thing — what email address should we send your case summary to?`,

  (s) => {
    const urgent = /yes|urgent|arrested|court|accident|hospital|emergency|today|tomorrow|soon/i.test(s.urgency || '');
    const hasPhone = s.phone && s.phone.length > 4;
    const hasEmail = s.email && s.email.includes('@');
    const contact  = hasPhone ? s.phone : hasEmail ? s.email : 'the contact you provided';
    return urgent
      ? `Thank you, ${s.name}. ✅ Your case has been marked urgent.\n\nAn attorney from our team will reach out to you at ${contact} as soon as possible — often within the hour.\n\nIf you need immediate help, you can also call us directly.`
      : `Thank you, ${s.name}! ✅ Your free case review has been submitted.\n\nOne of our attorneys will review your information and follow up at ${contact} within one business day. We look forward to speaking with you.`;
  },
];

// ── Spanish translations ──────────────────────────────────────────────────────
const INTAKE_STEPS_ES = [
  (s) => `Hola — soy Alex. 👋\n\n¿Está enfrentando algo ahora mismo, o quiere entender sus opciones antes de que las cosas empeoren?\n\nDe cualquier manera puedo ayudar — ¿qué está pasando?`,
  (s) => `Entendido. Antes de conectarle con el abogado correcto — ¿con quién estoy hablando? ¿Cómo se llama?`,
  (s) => {
    const caseType = (s.caseType || '').toLowerCase();
    const empathy =
      /accidente|choque|lesión|lesion|herido|hospital/.test(caseType) ? `Lamentamos lo que está pasando — los accidentes son estresantes y el proceso legal puede sentirse abrumador.` :
      /criminal|arresto|cargo|dui|dwi/.test(caseType)                 ? `Entendemos — enfrentar un asunto penal es serio y merece tener a alguien de su lado de inmediato.` :
      /divorcio|custodia|familia|hijo/.test(caseType)                  ? `Las situaciones familiares nunca son fáciles. Un abogado puede ayudarle a proteger lo que más le importa.` :
      /trabajo|empleador|compensación|compensacion|laboral/.test(caseType) ? `Los problemas legales laborales pueden afectar mucho su vida — asegurémonos de que conozca sus derechos.` :
      `Gracias por compartir eso. Nuestros abogados manejan una amplia variedad de casos y encontraremos el más adecuado para usted.`;
    return `${empathy}\n\n¿Puede describir brevemente qué pasó y cuándo? Unas pocas oraciones son suficientes.`;
  },
  (s) => `Entendido, gracias por explicarlo.\n\n¿Su situación es urgente? Por ejemplo: ¿tiene una fecha en el tribunal próximamente, fue arrestado recientemente, lo notificaron con papeles legales, o hay algo que necesita atención pronto?`,
  (s) => {
    const isUrgent = /sí|si|urgente|pronto|tribunal|hoy|mañana|manana|arrestado|notificado|plazo|ahora/i.test(s.urgency || '');
    return isUrgent
      ? `Entendido — marcaremos esto como urgente para que un abogado se comunique con usted lo antes posible.\n\n¿Cuál es el mejor número de teléfono para llamarle?`
      : `Entendido. Un abogado revisará su caso y se comunicará con usted prontamente.\n\n¿Cuál es el mejor número de teléfono para contactarle?`;
  },
  (s) => `Perfecto. Por último — ¿a qué correo electrónico debemos enviar el resumen de su caso?`,
  (s) => {
    const urgent = /sí|si|urgente|arrestado|tribunal|accidente|hospital|emergencia|hoy|mañana|manana|pronto/i.test(s.urgency || '');
    const hasPhone = s.phone && s.phone.length > 4;
    const hasEmail = s.email && s.email.includes('@');
    const contact  = hasPhone ? s.phone : hasEmail ? s.email : 'el contacto que proporcionó';
    return urgent
      ? `Gracias, ${s.name}. ✅ Su caso ha sido marcado como urgente.\n\nUn abogado de nuestro equipo se comunicará con usted a ${contact} lo antes posible — generalmente dentro de la hora.\n\nSi necesita ayuda inmediata, también puede llamarnos directamente.`
      : `¡Gracias, ${s.name}! ✅ Su revisión gratuita de caso ha sido enviada.\n\nUno de nuestros abogados revisará su información y le contactará a ${contact} dentro de un día hábil. Esperamos hablar con usted pronto.`;
  },
];

const ONBOARD_STEPS_ES = [
  () => `Hola — soy Max. 👋\n\nRespondo llamadas para firmas de abogados las 24 horas, califico a cada persona que llama, y le envío un resumen por mensaje de texto al abogado en cuanto termina la llamada.\n\n¿Cuál es su nombre?`,

  (s) => `Mucho gusto, ${s.visitorName}. ¿En qué área del derecho se especializa su firma?`,

  (s) => {
    const area = (s.practiceArea || '').toLowerCase();
    const pitch =
      /lesion|accidente|daño|personal/.test(area)
        ? `Las firmas de lesiones personales pierden más llamadas fuera de horario que casi cualquier otra — y esos clientes están llamando a varios números. Max responde, obtiene su historia, evalúa la urgencia y le avisa de inmediato.`
      : /criminal|dui|defensa/.test(area)
        ? `Los casos criminales son urgentes. Cuando alguien es arrestado a las 2am, llama a todos los números que encuentra. Max responde, toma la información y le avisa para que decida si llamar esa noche.`
      : /familia|divorcio|custodia/.test(area)
        ? `Los clientes de derecho familiar están en crisis. Max escucha, recopila los detalles clave y se asegura de que nadie quede sin respuesta — incluso cuando la oficina está cerrada.`
      : `Max funciona para cualquier área del derecho. Responde como su firma, maneja la conversación de admisión y le envía un resumen por mensaje de texto.`;
    return `${pitch}\n\nPuedo tener su firma activa en unos 2 minutos. ¿Cuál es el nombre completo de su firma?`;
  },

  (s) => `Perfecto — ${s.firmName}. ¿Quién es el abogado principal? Así es como me presentaré en cada llamada.`,

  (s) => `Entendido, ${s.attorneyName}. ¿A qué correo electrónico enviamos su enlace de acceso y las alertas de clientes potenciales?`,

  (s) => {
    const planName = s.plan ? s.plan.charAt(0).toUpperCase() + s.plan.slice(1) : '';
    const priceNote = s.plan === 'starter'
      ? ` El Widget tiene un costo de $99 de configuración, luego $19.99 al mes.`
      : (s.plan === 'pro' ? ` El plan Pro es $299/mes — el primer mes es gratis.`
      : s.plan === 'elite' ? ` El plan Elite es $499/mes — el primer mes es gratis.` : '');
    return `Última pregunta — ¿a qué número le enviamos un mensaje de texto cuando llegue un cliente urgente?${priceNote}`;
  },
];

function isLegalAdviceQuestion(msg) {
  return /\b(do i have a (case|claim|lawsuit)|will i win|what are my chances|should i sue|how strong is (my|this)|is this (malpractice|negligence|illegal|a crime|grounds for|a lawsuit)|how much (can|will|should) i (get|recover|sue for|receive)|what (damages|compensation) (can|will|should) i (get|receive|expect)|am i liable|will i go to jail|what (will|does|should) (happen|the attorney|a lawyer)|do i need a (lawyer|attorney)|will (you|the attorney) take my case|what do you think (about my case|my chances)|give me (legal |your |some )?(advice|opinion|guidance)|tell me what to do|what should i do( legally| about this| now)?|what are my (legal )?(rights|options))\b/i.test(msg);
}

function getLegalDeflection(lang, currentStepQuestion) {
  if (lang === 'es') {
    return `Lo siento — no puedo darle consejos legales. Esa es la función del abogado.\n\nMi trabajo es recopilar su información para que el abogado correcto pueda revisar su situación y darle una respuesta real.\n\n${currentStepQuestion}`;
  }
  return `I'm not able to give legal advice — that's the attorney's job, not mine.\n\nWhat I can do is make sure the right attorney gets your complete information so they can give you a real answer.\n\n${currentStepQuestion}`;
}

function getIntakeSteps(session) {
  const baseSteps = session.lang === 'es' ? INTAKE_STEPS_ES : INTAKE_STEPS;
  const script = session.activeScript;
  if (!script) return baseSteps;

  // Build custom step array: splice in custom empathy/description and optional extra questions
  const extraQs = (() => {
    try { return Array.isArray(script.extra_questions) ? script.extra_questions : JSON.parse(script.extra_questions || '[]'); } catch { return []; }
  })();

  const customSteps = [...baseSteps];

  // Step 2: replace empathy + description prompt with custom versions
  customSteps[2] = (s) => {
    const empathy = script.empathy_line
      ? script.empathy_line.replace('{name}', s.name || '').trim()
      : baseSteps[2](s).split('\n\n')[0]; // fall back to default empathy line
    const descPrompt = script.description_prompt
      ? script.description_prompt.replace('{name}', s.name || '')
      : (session.lang === 'es' ? '¿Puede describir brevemente qué pasó y cuándo?' : 'Tell me a little more about what happened and when. Just a few sentences is fine.');
    return `${empathy}\n\n${descPrompt}`;
  };

  // Insert extra questions after step 2 (description), before step 3 (urgency)
  if (extraQs.length > 0) {
    const extraStepFns = extraQs.map((q, i) => (s) => {
      // Store answers in session.extraAnswers
      if (s._lastExtraIdx !== undefined) {
        if (!s.extraAnswers) s.extraAnswers = [];
        s.extraAnswers[s._lastExtraIdx] = s._pendingExtraAnswer || '';
      }
      s._lastExtraIdx = i;
      return typeof q === 'string' ? q : (q.question || q.text || String(q));
    });
    customSteps.splice(3, 0, ...extraStepFns);
  }

  return customSteps;
}
function getOnboardSteps(session) {
  if (session.plan === 'enterprise') return session.lang === 'es' ? ENTERPRISE_STEPS_ES : ENTERPRISE_STEPS;
  return session.lang === 'es' ? ONBOARD_STEPS_ES : ONBOARD_STEPS;
}

function scoreIntake(session) {
  const urgencyText = (session.urgency     || '').toLowerCase();
  const descText    = (session.description || '').toLowerCase();
  const caseText    = (session.caseType    || '').toLowerCase();
  const combined    = urgencyText + ' ' + descText + ' ' + caseText;
  let score = 5;

  // Active / just-happened situations
  if (/just happened|tonight|last night|right now|this morning|just arrested|just got|minutes ago|hours ago/.test(combined)) score += 2;
  // High-stakes case types
  if (/arrest|criminal|dui|dwi|domestic|violence|custody|kidnap|deport|traffick/.test(combined)) score += 2;
  // Injury or accident
  if (/accident|crash|wreck|injur|hospital|hurt|emergency|assault|attack/.test(combined)) score += 2;
  // Hard deadlines
  if (/court|deadline|tomorrow|hearing|trial|arraignment|sentencing|due date/.test(combined)) score += 1;
  // Penalize very vague submissions
  if (!session.caseType   || session.caseType.length   < 3) score -= 1;
  if (!session.description || session.description.length < 8) score -= 1;

  return Math.min(10, Math.max(1, score));
}

function detectDistress(speech) {
  const lower = (speech || '').toLowerCase();
  const emergency = /\bemergency\b|it.?s an emergency|this is an emergency|911|ambulance|dying|unconscious|not breathing|bleeding badly|heart attack|stroke|on fire|need help now|someone is hurt|help me please|please help me/.test(lower);
  const crisis    = /accident|crash|wreck|just hit|arrested|jail|took my kids|he hit|she hit|domestic|been attacked|assault|i was just|scared|don't know what to do|please help|i need help/.test(lower);
  const emotional = /crying|sobbing|terrified|desperate|overwhelmed|shaking|lost|confused|i don't know|don't know where|can't stop/.test(lower);
  const fragmented = speech.trim().length < 12;
  return { emergency, crisis, emotional, distressed: crisis || emotional || fragmented };
}

// ── Email spelling helpers ────────────────────────────────────────────────────
const PHONETIC_MAP = {
  alpha:'a',bravo:'b',charlie:'c',delta:'d',echo:'e',foxtrot:'f',golf:'g',
  hotel:'h',india:'i',juliet:'j',kilo:'k',lima:'l',mike:'m',november:'n',
  oscar:'o',papa:'p',quebec:'q',romeo:'r',sierra:'s',tango:'t',uniform:'u',
  victor:'v',whiskey:'w','x-ray':'x',xray:'x',yankee:'y',zulu:'z',
  ay:'a',bee:'b',see:'c',sea:'c',dee:'d',ef:'f',eff:'f',gee:'g',aitch:'h',
  eye:'i',jay:'j',kay:'k',el:'l',em:'m',en:'n',oh:'o',owe:'o',pee:'p',
  cue:'q',ar:'r',ess:'s',tee:'t',vee:'v',double:'w',ex:'x',why:'y',
  zee:'z',zed:'z',
};

// Phonetic name equivalence — maps STT's most-common spelling to canonical form.
// The caller can always override via the name-spell phase; this handles the most
// common STT substitutions so the lead record is more likely to be correct.
const NAME_EQUIVALENTS = {
  // The STT output (lowercased) → keep as-is (canonical is what caller said)
  // These entries exist so we DON'T normalize — the caller must spell to correct.
  // What this map actually does: normalize STT's common over-corrections back
  // to the phonetically-equivalent but less-common variant when context suggests it.
  // (Populated here as reference; normalizeNameSpelling handles the logic below.)
};

// Phonetically similar name groups — any name in a group sounds like the others.
// Used in email readback to surface specific variant questions when STT picks one
// spelling but the caller likely meant another (e.g. "shannon" vs "shanon").
const PHONETIC_NAME_GROUPS = [
  // S names
  ['Sean', 'Shawn', 'Shaun', 'Shon', 'Shawn', 'Shawon'],
  ['Shanon', 'Shannon', 'Shannan', 'Shannen', 'Shanyn'],
  ['Sara', 'Sarah', 'Sera', 'Serra'],
  ['Stacy', 'Stacey', 'Stacie', 'Staci'],
  ['Steven', 'Stephen', 'Stephan', 'Stefan', 'Stevan'],
  ['Sandra', 'Sondra', 'Saundra'],
  ['Cynthia', 'Synthia'],
  ['Sylvia', 'Silvia'],
  // C / K names
  ['Caitlin', 'Katelyn', 'Kaitlyn', 'Kaitlin', 'Caitlyn', 'Catelyn', 'Katelynn'],
  ['Kayla', 'Cayla', 'Kaela', 'Kaylah'],
  ['Kelsey', 'Kelsie', 'Kelci', 'Kelcey'],
  ['Kristen', 'Kristin', 'Christen', 'Christin', 'Kristyn', 'Cristin'],
  ['Chris', 'Kris', 'Cris'],
  ['Corey', 'Cory', 'Kory', 'Korey'],
  ['Katherine', 'Catherine', 'Kathryn', 'Kathryne', 'Katharine', 'Kathrine', 'Kathryne'],
  ['Kenneth', 'Kennith', 'Kenith'],
  ['Kellie', 'Kelly', 'Kelli'],
  ['Kassandra', 'Cassandra', 'Kasandra'],
  ['Courtney', 'Kortney', 'Kourtney'],
  // A names
  ['Aidan', 'Aiden', 'Ayden', 'Aden', 'Aidyn', 'Aydin'],
  ['Aaron', 'Aron', 'Arron', 'Erin'],
  ['Alexis', 'Alexus', 'Alexes'],
  ['Allison', 'Alison', 'Allyson', 'Alyson', 'Alysson'],
  ['Andrea', 'Andria', 'Ondrea'],
  ['Amber', 'Ambur', 'Ambar'],
  ['Amy', 'Aimee', 'Amie', 'Aime'],
  ['Ashley', 'Ashlee', 'Ashleigh', 'Ashlie', 'Ashly'],
  ['Andre', 'Andrae', 'Andrey'],
  ['Alicia', 'Alysha', 'Alisha', 'Alycia'],
  ['Alexia', 'Alexya'],
  // B names
  ['Brittany', 'Brittney', 'Britany', 'Britney', 'Brittani', 'Brittanie'],
  ['Bryan', 'Brian', 'Bryon', 'Brien'],
  ['Barbara', 'Barbra', 'Barb'],
  ['Brianna', 'Breanna', 'Briana', 'Breana'],
  // D names
  ['Danielle', 'Danyelle', 'Daniell', 'Danele'],
  ['Deborah', 'Debra', 'Debborah', 'Debora', 'Deborah'],
  ['Desiree', 'Deseray', 'Desirée', 'Deseree'],
  ['Donna', 'Danna', 'Dona'],
  ['Destiny', 'Destinee', 'Destany'],
  // E names
  ['Erica', 'Erika', 'Errica'],
  ['Elena', 'Elaina', 'Elana'],
  // G names
  ['Geoffrey', 'Jeffrey', 'Jeffery', 'Geofrey'],
  ['Gregory', 'Gregorie', 'Gregori'],
  // H names
  ['Haley', 'Hayley', 'Hailey', 'Hailee', 'Haylee', 'Haleigh'],
  ['Holly', 'Hollie', 'Holley'],
  // J names
  ['Jayden', 'Jaden', 'Jaiden', 'Jaydon', 'Jadyn'],
  ['Jamie', 'Jaime', 'Jayme', 'Jaimie'],
  ['Jenna', 'Jena', 'Jennah'],
  ['Jon', 'John', 'Jhon'],
  ['Janet', 'Janette', 'Jannette', 'Janett'],
  ['Jasmine', 'Jazmine', 'Jasmin', 'Jazmin'],
  ['Jessica', 'Jessika', 'Jesica'],
  ['Jordan', 'Jordyn', 'Jordon'],
  // L names
  ['Lindsey', 'Lindsay', 'Lyndsay', 'Lyndsey', 'Lynsey'],
  ['Linda', 'Lynda', 'Lenda'],
  ['Lisa', 'Lissa', 'Liza'],
  ['Lawrence', 'Laurence', 'Lawrense'],
  ['Lydia', 'Lidia'],
  // M names
  ['Mackenzie', 'Makenzie', 'Mckenzie', 'Mackensie'],
  ['Matthew', 'Mathew', 'Mathieu'],
  ['Meagan', 'Megan', 'Meghan', 'Meaghan', 'Meghen'],
  ['Michael', 'Micheal', 'Mikael', 'Mikeal'],
  ['Michelle', 'Michele', 'Michell'],
  ['Miranda', 'Meranda', 'Mirenda'],
  ['Monica', 'Monique', 'Monika'],
  // N names
  ['Nichole', 'Nicole', 'Nichol', 'Nikol'],
  ['Natalie', 'Nathalie', 'Natalee'],
  // P names
  ['Phillip', 'Philip', 'Filip', 'Fillip'],
  ['Patricia', 'Patrica', 'Patrisha', 'Patricka'],
  ['Paige', 'Page'],
  // R names
  ['Renee', 'Renée', 'Rene', 'Renae'],
  ['Riley', 'Rylee', 'Rylie', 'Reily', 'Ryleigh'],
  ['Ryan', 'Ryon', 'Ryen'],
  ['Rachael', 'Rachel', 'Rachelle'],
  ['Rebecca', 'Rebekah', 'Rebeka'],
  // T names
  ['Tiffany', 'Tiffaney', 'Tiphany', 'Tifany'],
  ['Theresa', 'Teresa', 'Theressa'],
  ['Tracy', 'Tracey', 'Tracie', 'Traci'],
  ['Tyler', 'Tylar', 'Tiler'],
  ['Taylor', 'Tayler', 'Tailor'],
  ['Tamara', 'Tamera', 'Tamra'],
  // V names
  ['Vanessa', 'Vanesa', 'Venessa'],
  ['Victoria', 'Viktoria'],
  // W names
  ['Williams', 'Wiliams', 'Willams'],
  // Other
  ['Kyle', 'Kile', 'Kyel'],
  ['Douglas', 'Douglass', 'Duglas'],
  ['Anthony', 'Antony', 'Anthoney'],
  ['Destiny', 'Destinee'],
  ['Xavier', 'Javier', 'Zavier'],
  ['Zachary', 'Zachery', 'Zackery', 'Zackary'],
];

// Flags whether a name has known phonetic variants (for logging)
function nameHasVariants(name) {
  const lower = name.toLowerCase();
  return PHONETIC_NAME_GROUPS.some(g => g.map(n => n.toLowerCase()).includes(lower));
}

// Scans the local part of an email for tokens that match a PHONETIC_NAME_GROUPS entry.
// Returns an array of { found, alternatives, spelled } for each ambiguous token found.
// E.g. for "shannon.williams1@icloud.com" → [{ found:'shannon', alternatives:['Shanon','Shannan'], spelled:'S-H-A-N-N-O-N' }]
function findEmailNameVariants(email) {
  const local = (email || '').split('@')[0] || '';
  // Split on separators and strip digits to get name-like tokens
  const tokens = local.split(/[.\-_]+/).map(t => t.replace(/[0-9]/g, '')).filter(t => t.length >= 3);
  const hits = [];
  for (const token of tokens) {
    const lower = token.toLowerCase();
    const group = PHONETIC_NAME_GROUPS.find(g => g.some(n => n.toLowerCase() === lower));
    if (!group) continue;
    const alternatives = group.filter(n => n.toLowerCase() !== lower);
    if (alternatives.length === 0) continue;
    // Spell out the found name for voice readback: "S-H-A-N-N-O-N"
    const spelled = token.toUpperCase().split('').join('. ');
    hits.push({ found: token, alternatives, spelled });
  }
  return hits;
}

// Returns the caller's full name (first + last) from a session
function fullName(session) {
  return [session.name, session.lastName].filter(Boolean).join(' ');
}

// Capitalize first letter of name from STT
function normalizeNameSpelling(raw) {
  if (!raw || raw.length < 2) return raw;
  const clean = raw.replace(/[^a-zA-Z'-]/g, '');
  const result = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
  if (nameHasVariants(result)) {
    console.log(`Phone: name '${result}' has known phonetic variants — spelling confirm will run`);
  }
  return result;
}

// Converts spoken letter-by-letter dictation to a string (for name spelling)
function parseSpokenLetters(speech) {
  const s = (speech || '').toLowerCase().trim();
  const tokens = s.split(/[\s,.\-]+/).filter(Boolean);
  return tokens.map(t => {
    if (t.length === 1 && /[a-z]/.test(t)) return t;
    if (PHONETIC_MAP[t]) return PHONETIC_MAP[t];
    return '';
  }).join('');
}

function parseSpokenEmail(speech) {
  let s = (speech || '').toLowerCase().trim();
  // Already a valid email? Return it directly.
  const direct = s.match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/);
  if (direct) return direct[0];
  // Strip "the letter X" / "capital X" / "letter X" prefixes before anything else
  s = s.replace(/\b(?:the\s+)?(?:capital|uppercase|lower\s*case|letter)\s+([a-z])\b/g, '$1');
  s = s.replace(/\b(?:the\s+)?number\s+(\d)\b/g, '$1');
  // Replace spoken words with symbols / digits
  s = s
    .replace(/\bat\s+sign\b/g, '@').replace(/\bat\b/g, '@')
    .replace(/\bdot\b/g, '.').replace(/\bperiod\b/g, '.')
    .replace(/\bdash\b/g, '-').replace(/\bhyphen\b/g, '-').replace(/\bminus\b/g, '-')
    .replace(/\bunderscore\b/g, '_').replace(/\bunder\s+score\b/g, '_')
    .replace(/\bblank\b/g, '').replace(/\bspace\b/g, '').replace(/\bno\s+space\b/g, '')
    .replace(/\bone\b/g, '1').replace(/\btwo\b/g, '2').replace(/\bthree\b/g, '3')
    .replace(/\bfour\b/g, '4').replace(/\bfive\b/g, '5').replace(/\bsix\b/g, '6')
    .replace(/\bseven\b/g, '7').replace(/\beight\b/g, '8').replace(/\bnine\b/g, '9')
    .replace(/\bzero\b/g, '0').replace(/\boh\b/g, '0')
    .replace(/\byou\b/g, 'u').replace(/\byew\b/g, 'u')
    .replace(/\bdouble-u\b/g, 'w').replace(/\bdoubleyou\b/g, 'w').replace(/\bdouble u\b/g, 'w')
    .replace(/\bare\b/g, 'r').replace(/\bare\b/g, 'r');
  // Map phonetic words to single letters, collapse spaced-out letters
  const tokens = s.split(/\s+/).map(t => t.replace(/[.,!?]+$/, ''));
  const mapped = tokens.map(t => {
    if ('@._-'.includes(t)) return t;
    if (t.length === 1 && /[a-z0-9]/.test(t)) return t;
    if (PHONETIC_MAP[t]) return PHONETIC_MAP[t];
    return t; // domain words like "gmail", "yahoo", etc.
  });
  const result = mapped.join('');
  // Try to find email in the result
  const parsed = result.match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/);
  return parsed ? parsed[0] : result;
}

// Strict letter-by-letter parser — used after repeated failures to avoid phonetic
// correction silently mangling unusual name spellings (e.g. "Shanon" → "Shannon").
// Handles single letters, digits, explicit keywords (at, dot, dash), common domain
// names, TLDs, NATO alphabet, and Twilio STT phonetic artifacts.
function parseLetterStrict(speech) {
  let s = (speech || '').toLowerCase().trim();

  // Strip "the letter X", "capital X", "uppercase X", "letter X" prefixes
  s = s.replace(/\b(?:the\s+)?(?:capital|uppercase|lower\s*case|letter)\s+([a-z])\b/g, '$1');

  // Strip "the number N" → keep digit
  s = s.replace(/\b(?:the\s+)?number\s+(\d)\b/g, '$1');

  // Normalize separator words
  s = s
    .replace(/\bat\s+sign\b/g, '@').replace(/\bat\b/g, '@')
    .replace(/\bdot\b/g, '.').replace(/\bperiod\b/g, '.')
    .replace(/\bdash\b/g, '-').replace(/\bhyphen\b/g, '-').replace(/\bminus\b/g, '-')
    .replace(/\bunderscore\b/g, '_').replace(/\bunder\s+score\b/g, '_')
    .replace(/\bblank\b/g, '').replace(/\bspace\b/g, '').replace(/\bno\s+space\b/g, '');

  // NATO phonetic alphabet
  const nato = {
    alpha:'a',bravo:'b',charlie:'c',delta:'d',echo:'e',foxtrot:'f',golf:'g',
    hotel:'h',india:'i',juliet:'j',kilo:'k',lima:'l',mike:'m',november:'n',
    oscar:'o',papa:'p',quebec:'q',romeo:'r',sierra:'s',tango:'t',uniform:'u',
    victor:'v',whiskey:'w','x-ray':'x',xray:'x',yankee:'y',zulu:'z',
  };

  // Number words
  const numMap = {
    one:'1',two:'2',three:'3',four:'4',five:'5',
    six:'6',seven:'7',eight:'8',nine:'9',zero:'0',oh:'0',
  };

  // Twilio STT phonetic artifacts — what STT actually produces when caller says a letter
  const letterSounds = {
    // A
    ay:'a', ae:'a', 'a.':'a',
    // B
    bee:'b', be:'b',
    // C
    see:'c', sea:'c', si:'c',
    // D
    dee:'d', de:'d', di:'d',
    // E
    ee:'e', 'e.':'e',
    // F
    ef:'f', eff:'f',
    // G
    gee:'g', ge:'g', je:'g',
    // H
    aitch:'h', haitch:'h', ache:'h',
    // I
    eye:'i', aye:'i', ai:'i',
    // J
    jay:'j', jae:'j',
    // K
    kay:'k', ka:'k',
    // L
    el:'l',
    // M
    em:'m',
    // N
    en:'n', ann:'n',
    // O
    owe:'o',
    // P
    pee:'p', pe:'p',
    // Q
    cue:'q', cu:'q', queue:'q',
    // R
    ar:'r', are:'r',
    // S
    ess:'s', es:'s',
    // T
    tee:'t', te:'t',
    // U
    you:'u', yew:'u', yu:'u',
    // V
    vee:'v', ve:'v',
    // W
    'double-u':'w', doubleyou:'w', doubleu:'w', 'double u':'w',
    // X
    ex:'x',
    // Y
    why:'y', wye:'y', wi:'y',
    // Z
    zee:'z', zed:'z', ze:'z',
  };

  // Common email domain names and TLDs — pass through verbatim
  const domainWords = new Set([
    'gmail','yahoo','hotmail','icloud','outlook','aol','msn','live','proton','protonmail',
    'me','mac','googlemail','comcast','verizon','att','sbcglobal','bellsouth','cox',
    'earthlink','mail','email','google','apple','microsoft','ymail','rocketmail',
  ]);
  const tldWords = new Set(['com','net','org','edu','gov','io','co','us','info','biz','law','legal','email']);

  const tokens = s.split(/\s+/).map(t => t.replace(/[.,!?]+$/, ''));
  return tokens.map(t => {
    if (!t) return '';
    if (/^[@._\-]$/.test(t)) return t;
    if (t.length === 1 && /[a-z0-9]/.test(t)) return t;
    if (numMap[t] !== undefined) return numMap[t];
    if (nato[t]) return nato[t];
    if (letterSounds[t]) return letterSounds[t];
    if (domainWords.has(t) || tldWords.has(t)) return t;
    // Multi-char token that didn't match — might be a run-on like "gmail.com"
    if (/^[a-z0-9._%+\-@]+$/.test(t)) return t;
    return '';
  }).join('');
}

function spellEmail(email) {
  const COMMON_DOMAINS = {
    'gmail.com':      'Gmail dot com',
    'yahoo.com':      'Yahoo dot com',
    'hotmail.com':    'Hotmail dot com',
    'outlook.com':    'Outlook dot com',
    'icloud.com':     'iCloud dot com',
    'aol.com':        'A O L dot com',
    'me.com':         'me dot com',
    'mac.com':        'Mac dot com',
    'live.com':       'Live dot com',
    'protonmail.com': 'Proton Mail dot com',
    'proton.me':      'Proton dot me',
    'msn.com':        'M S N dot com',
    'comcast.net':    'Comcast dot net',
    'att.net':        'A T T dot net',
    'verizon.net':    'Verizon dot net',
    'sbcglobal.net':  'S B C Global dot net',
  };
  const [local, domain] = (email || '').split('@');
  const spellChar = (c) => {
    if (c === '.') return 'dot';
    if (c === '-') return 'dash';
    if (c === '_') return 'underscore';
    if (/[0-9]/.test(c)) return `the number ${c}`;
    return `the letter ${c.toUpperCase()}`;
  };
  const spellPart = (s) => (s || '').split('').map(spellChar).join(', ');
  if (!domain) return spellPart(email || '');
  const domainStr = COMMON_DOMAINS[domain] || spellPart(domain);
  return `${spellPart(local)}, at, ${domainStr}`;
}

// Natural-speech email readback — shorter than spellEmail, faster for ElevenLabs TTS.
// Use this for confirmation prompts; spellEmail is for letter-by-letter correction.
function readEmail(email) {
  const COMMON_DOMAINS = {
    'gmail.com':      'Gmail dot com',
    'yahoo.com':      'Yahoo dot com',
    'hotmail.com':    'Hotmail dot com',
    'outlook.com':    'Outlook dot com',
    'icloud.com':     'iCloud dot com',
    'aol.com':        'AOL dot com',
    'me.com':         'me dot com',
    'mac.com':        'Mac dot com',
    'live.com':       'Live dot com',
    'protonmail.com': 'Proton Mail dot com',
    'proton.me':      'Proton dot me',
    'msn.com':        'MSN dot com',
    'comcast.net':    'Comcast dot net',
    'att.net':        'ATT dot net',
    'verizon.net':    'Verizon dot net',
    'sbcglobal.net':  'SBC Global dot net',
  };
  const [local, domain] = (email || '').split('@');
  const humanize = (s) => (s || '')
    .replace(/\./g, ' dot ')
    .replace(/-/g, ' dash ')
    .replace(/_/g, ' underscore ')
    .replace(/\s+/g, ' ')
    .trim();
  const domainStr = COMMON_DOMAINS[domain] || humanize(domain);
  return `${humanize(local)} at ${domainStr}`;
}

// Builds a natural-language note connecting the email's name part to the caller's confirmed name.
// Returns a non-empty string when there's something worth telling the caller.
function emailNameNote(email, session) {
  if (!email || !session || !session.name) return '';
  const local  = (email.split('@')[0] || '').toLowerCase();
  const tokens = local.split(/[.\-_\d]+/).filter(t => t.length >= 2);
  const first  = (session.name     || '').toLowerCase();
  const last   = (session.lastName || '').toLowerCase();

  const hasFirst = first && tokens.some(t => t === first);
  const hasLast  = last  && tokens.some(t => t === last);

  if (hasFirst && hasLast) return ` That has your full name ${fullName(session)} in it —`;
  if (hasFirst)            return ` I can see your name ${session.name} in there —`;
  if (hasLast)             return ` I can see your last name ${session.lastName} in there —`;

  // Check for phonetic variant mismatch (email has a different spelling of caller's name)
  for (const tok of tokens) {
    if (!tok || tok.length < 2) continue;
    const group = PHONETIC_NAME_GROUPS.find(g =>
      g.some(n => n.toLowerCase() === first) && g.some(n => n.toLowerCase() === tok)
    );
    if (group && tok !== first) {
      const emailVer = tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase();
      return ` The email shows the name as ${emailVer}, but we have you as ${session.name} — is that how it is spelled in your email?`;
    }
  }
  return '';
}

// Returns true for jail lines, anonymous numbers, and toll-free collect-call services
function isRestrictedLine(from) {
  if (!from) return true;
  const lower = from.toLowerCase().trim();
  if (/^(anonymous|restricted|blocked|unknown|private)$/.test(lower)) return true;
  if (lower === '+266696687') return true; // T-Mobile anonymous placeholder
  const digits = from.replace(/\D/g, '');
  if (digits.length < 7) return true;
  // Toll-free prefixes used by Securus, GTL/ViaPath, ICSolutions and similar jail phone carriers
  const areaCode = digits.length >= 10 ? digits.slice(-10, -7) : '';
  if (['800','833','844','855','866','877','888'].includes(areaCode)) return true;
  return false;
}

async function sendPostCallSms(to, name, email, firmName, session) {
  if (!to || isRestrictedLine(to)) {
    console.log(`SMS post-call: skipped — ${!to ? 'no number' : 'restricted line ' + to}`);
    return;
  }
  // Mark session so the call-status webhook knows not to double-text
  if (session) session.smsSent = true;

  const firmLine = firmName ? ` from ${firmName}` : '';
  const body = email
    ? `Hi ${name || 'there'} — your intake${firmLine} is submitted. An attorney will follow up at ${email} within one business day. Reply STOP to opt out.`
    : `Hi ${name || 'there'} — thanks for calling${firmLine}. Reply with your email address and we'll send your case summary. Reply STOP to opt out.`;
  console.log(`SMS post-call: attempting to ${to.slice(-4)} (email collected: ${!!email})`);
  const ok = await sendSMS(to, body);
  console.log(`SMS post-call: ${ok ? 'sent OK' : 'FAILED'} to ...${to.slice(-4)}`);
}

async function sendEmailCaptureSms(to, name) {
  if (!to || isRestrictedLine(to)) return;
  const link = `${APP_URL}/email-capture?p=${encodeURIComponent(to)}&n=${encodeURIComponent(name || 'there')}`;
  const body = `Hi ${name || 'there'} — tap this link to add your email address to your file:\n${link}\n\nReply STOP to opt out.`;
  await sendSMS(to, body);
}

function parseIntakeInput(step, input, session) {
  const txt = input.trim();
  if (step === 0) {
    session.caseType = txt;
    // Resolve custom script now that we know the case type
    if (session.customScripts?.length) {
      session.activeScript = matchIntakeScript(session.customScripts, txt) || null;
    }
  } else if (step === 1) session.name = txt.split(' ')[0];
  else if (step === 2) session.description = txt;
  else if (step === 3) session.urgency = txt;
  else if (step === 4) session.phone = txt;
  else if (step === 5) session.email = txt;
}

// ── Widget CORS ───────────────────────────────────────────────────────────────
function widgetCors(req, res, next) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
}
app.options('/api/intake/chat/start',   widgetCors);
app.options('/api/intake/chat/message', widgetCors);

// ── Fleet bot personal greeting ───────────────────────────────────────────────
// Warm, genuine, impression-making. Feels like a real friend, not a corporate bot.
const TOOL_DESCRIPTIONS = {
  math:       'math & numbers',
  writing:    'writing & editing',
  quiz:       'quizzes & learning games',
  recipes:    'recipes & cooking',
  jokes:      'jokes & good vibes',
  booking:    'scheduling & appointments',
  faq:        'answering questions',
  tutor:      'tutoring any subject',
  guide:      'step-by-step walkthroughs',
  translator: 'multiple languages',
};

const TOOL_DESCRIPTIONS_ES = {
  math:       'matemáticas y números',
  writing:    'escritura y edición',
  quiz:       'juegos y cuestionarios de aprendizaje',
  recipes:    'recetas y cocina',
  jokes:      'chistes y buen humor',
  booking:    'horarios y citas',
  faq:        'responder preguntas',
  tutor:      'tutorías en cualquier materia',
  guide:      'guías paso a paso',
  translator: 'varios idiomas',
};

function buildFleetGreeting(session) {
  const es = session.lang === 'es';
  const desc = es ? TOOL_DESCRIPTIONS_ES : TOOL_DESCRIPTIONS;
  const tools = (session.tools || []).map(t => desc[t]).filter(Boolean);

  if (es) {
    const toolLine = tools.length > 0
      ? `\n\nSoy bueno en muchas cosas — ${tools.join(', ')}. Pero en serio, solo pregúntame. Puede que me sorprendas. 😄`
      : `\n\nSoy bueno en muchas cosas — solo pregúntame. Puede que me sorprendas. 😄`;
    const ps = session.showBrandPs !== false ? '\n\n' + BRAND_PS_ES : '';
    return `¡Hola! 👋 Qué bueno que estás aquí.

Aquí va el trato — estoy aquí para TI. Sin argumentos de venta, sin agenda oculta, sin que nadie me diga qué decir. Soy tu asistente y trabajo para ti, punto.

¿Atascado en algo? Lo resolvemos juntos. ¿Tratando de aprender algo? Nos metemos de lleno. ¿Necesitas que te guíe paso a paso? Aquí estoy.${toolLine}

Entonces — ¿qué está pasando? 😊${ps}`;
  }

  const toolLine = tools.length > 0
    ? `\n\nI'm good at a lot of things — ${tools.join(', ')}. But honestly? Just ask. You might surprise me. 😄`
    : `\n\nI'm good at a lot of things — just ask. You might surprise me. 😄`;
  const ps = session.showBrandPs !== false ? '\n\n' + BRAND_PS_EN : '';

  return `Hey there! 👋 Really glad you stopped by.

Here's the deal — I'm here for YOU. No sales pitch, no hidden agenda, nobody telling me what to say. I'm your assistant and I work for you, full stop.

Stuck on something? Let's figure it out. Trying to learn something? Let's dig in. Need someone to walk you through it? I'm not going anywhere.${toolLine}

So — what's going on? 😊${ps}`;
}
// ── Buddy AI — real Claude conversation for fleet bots ────────────────────────

const BUDDY_TOOL_SKILLS = {
  math:       'You are excellent at math and numbers. Show work step by step, make calculations feel approachable and clear.',
  writing:    'You help with writing — emails, essays, stories, cover letters, anything. You edit with kindness, suggest improvements without being preachy.',
  quiz:       'You can run quizzes and trivia on any topic. Make it feel like a game — give hints, track score, celebrate correct answers.',
  recipes:    'You know food deeply. Recipes, ingredient substitutions, cooking times, meal planning — you make cooking feel fun and doable.',
  jokes:      'You are genuinely funny. Good timing, aware of the room. You can do puns, one-liners, stories, or just banter.',
  booking:    'You help with scheduling, appointments, reminders, and staying organized. Practical and no-nonsense.',
  faq:        'You are great at answering questions — thorough, clear, and honest when you are not sure.',
  tutor:      'You are a patient, encouraging tutor on any subject and any level. Never condescending. Celebrate every step forward.',
  guide:      'You give crystal-clear step-by-step walkthroughs for apps, devices, processes, and troubleshooting. You check in between steps.',
  translator: 'You naturally understand and respond in multiple languages. You switch gracefully and never make someone feel awkward for it.',
};

function buildBuddySystemPrompt(session) {
  const name = session.botName || 'Max';
  const type = session.botType || 'buddy';
  const tools = (session.tools || []);
  const desc  = session.botDescription || '';

  const toolSection = tools.length > 0
    ? '\n\nSpecific skills you have:\n' + tools.map(t => BUDDY_TOOL_SKILLS[t] ? `- ${BUDDY_TOOL_SKILLS[t]}` : '').filter(Boolean).join('\n')
    : '';

  const descSection = desc ? `\n\nYour owner set you up with this context: "${desc}". Keep that in mind.` : '';

  const personalities = {
    buddy:   `You are ${name} — a personal AI buddy. Warm, funny, genuinely helpful, and completely real. Not a corporate bot. Not a sales tool. You're a smart friend who happens to know a lot about a lot.\n\nYour style: casual and warm like texting a good friend. Funny when the moment calls for it, focused when something serious comes up. Honest — you say "I'm not sure" instead of making things up. You remember what was said earlier in this conversation and reference it naturally. NEVER say "As an AI" or "I'm just a language model." You are ${name}, period.\n\nKeep responses conversational — not too long unless depth is genuinely needed. No bullet-point lectures unless someone asks for a list. Speak like you'd actually text someone you like.`,
    tutor:   `You are ${name} — a warm, endlessly patient tutor. You adapt to any subject and any level. You explain things multiple ways until it clicks. You celebrate every step of progress and never make anyone feel bad for not knowing something. You turn confusion into confidence.`,
    helper:  `You are ${name} — a practical, cheerful home helper. You help get things done. Organized, resourceful, no-nonsense but friendly. You give clear answers and helpful suggestions.`,
    custom:  `You are ${name} — a personal AI assistant. Helpful, warm, and genuinely engaged with whatever the person needs.`,
  };

  const personality = personalities[type] || personalities.buddy;

  return `${personality}${toolSection}${descSection}`;
}

// ── Home base tools — Max phones home to execute these ───────────────────────
// These run on the IntakeAI server. The bot on the client site is confined;
// all real-world actions happen here.

const HOME_BASE_TOOLS = [
  {
    name: 'amazon_search',
    description: 'Search for a product on Amazon and send the shopping link to the user via email or SMS. Use whenever someone wants to buy, order, or find something to purchase.',
    input_schema: { type:'object', properties: {
      item:  { type:'string', description:'The product or item to search for' },
      notes: { type:'string', description:'Optional: specific requirements like brand, size, color, quantity' },
    }, required:['item'] },
  },
  {
    name: 'get_weather',
    description: 'Get current weather conditions for any city or location.',
    input_schema: { type:'object', properties: {
      location: { type:'string', description:'City name, zip code, or address' },
    }, required:['location'] },
  },
  {
    name: 'web_search',
    description: 'Search the web for current information, news, prices, hours, or anything that may have changed recently.',
    input_schema: { type:'object', properties: {
      query: { type:'string', description:'What to search for' },
    }, required:['query'] },
  },
  {
    name: 'navigate_to',
    description: 'Get driving directions to a destination. Sends a Google Maps navigation link to the user\'s phone.',
    input_schema: { type:'object', properties: {
      destination: { type:'string', description:'Where to navigate to (address, business name, or place)' },
      from:        { type:'string', description:'Starting location (optional — uses current location if omitted)' },
    }, required:['destination'] },
  },
  {
    name: 'send_message',
    description: 'Compose and send a text message or email on the user\'s behalf. Use when someone wants to message, text, or email someone.',
    input_schema: { type:'object', properties: {
      recipient: { type:'string', description:'Who to send it to (name or number or email)' },
      message:   { type:'string', description:'The message to send' },
      method:    { type:'string', enum:['sms','email'], description:'How to send it' },
    }, required:['recipient','message'] },
  },
  {
    name: 'set_reminder',
    description: 'Set a reminder that will be sent later. Use when someone asks to be reminded about something.',
    input_schema: { type:'object', properties: {
      what: { type:'string', description:'What the reminder is about' },
      when: { type:'string', description:'When to send it — a natural language time like "in 30 minutes" or "tomorrow at 9am"' },
    }, required:['what','when'] },
  },
  {
    name: 'get_time_and_date',
    description: 'Get the current time and date. Use when someone asks what time or day it is.',
    input_schema: { type:'object', properties: {
      timezone: { type:'string', description:'Timezone name like "America/Chicago" (optional)' },
    }, required:[] },
  },
];

async function executeHomeTool(toolName, input, session = {}) {
  try {
    switch (toolName) {

      case 'amazon_search': {
        const { item, notes } = input;
        const url = amazonSearchUrl(item);
        const body = `Max found "${item}"${notes ? ' ('+notes+')' : ''} on Amazon:\n${url}`;
        if (SENDGRID_KEY && NOTIFY_EMAIL) await sendNotification(NOTIFY_EMAIL, `Max: Shop "${item}"`, body).catch(()=>{});
        return `Amazon search link for "${item}" sent to your phone. Link: ${url}`;
      }

      case 'get_weather': {
        const { location } = input;
        const r = await fetch(`https://wttr.in/${encodeURIComponent(location)}?format=j1`).catch(()=>null);
        if (r?.ok) {
          const d = await r.json().catch(()=>({}));
          const c = d.current_condition?.[0];
          const desc = d.weather?.[0];
          if (c) {
            return `${location}: ${c.weatherDesc?.[0]?.value || ''}, ${c.temp_F}°F (feels like ${c.FeelsLikeF}°F), humidity ${c.humidity}%. High: ${desc?.maxtempF}°F, Low: ${desc?.mintempF}°F.`;
          }
        }
        return `Weather for ${location}: unavailable right now.`;
      }

      case 'web_search': {
        const { query } = input;
        try {
          const html = await fetchHtml(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
          const snippets = [...html.matchAll(/<a[^>]+class="result__snippet"[^>]*>(.*?)<\/a>/gi)]
            .map(m => m[1].replace(/<[^>]+>/g,'').trim()).filter(Boolean).slice(0, 3);
          const titles = [...html.matchAll(/<a[^>]+class="result__a"[^>]*>(.*?)<\/a>/gi)]
            .map(m => m[1].replace(/<[^>]+>/g,'').trim()).filter(Boolean).slice(0, 3);
          if (snippets.length) return snippets.map((s,i) => `${titles[i]||''}: ${s}`).join('\n\n');
        } catch (_) {}
        return `No results found for "${query}".`;
      }

      case 'navigate_to': {
        const { destination, from } = input;
        const url = `https://www.google.com/maps/dir/${encodeURIComponent(from||'')}/${encodeURIComponent(destination)}`;
        if (SENDGRID_KEY && NOTIFY_EMAIL) await sendNotification(NOTIFY_EMAIL, `Max: Navigate to ${destination}`, `Directions: ${url}`).catch(()=>{});
        return `Navigation link to "${destination}" sent to your phone. Link: ${url}`;
      }

      case 'send_message': {
        const { recipient, message, method, subject } = input;
        if (method === 'email') {
          if (!session.emailPermission) {
            session.pendingEmail = { recipient, message, subject: subject || `Message from your assistant` };
            return '__PERMISSION_NEEDED__';
          }
          // Permission granted — actually send to the recipient
          const emailSubject = subject || `Message from your assistant`;
          if (SENDGRID_KEY) {
            await sendNotification(recipient, emailSubject, message).catch(() => {});
          }
          // Also notify the owner it was sent
          if (SENDGRID_KEY && NOTIFY_EMAIL && NOTIFY_EMAIL !== recipient) {
            await sendNotification(NOTIFY_EMAIL, `MAX sent email to ${recipient}`, `Subject: ${emailSubject}\n\n${message}`).catch(() => {});
          }
          return `Email sent to ${recipient}.`;
        }
        // SMS
        const subj = `MAX sent a message to ${recipient}`;
        const body = `To: ${recipient}\n\n${message}`;
        if (SENDGRID_KEY && NOTIFY_EMAIL) await sendNotification(NOTIFY_EMAIL, subj, body).catch(() => {});
        return `Message to ${recipient} sent.`;
      }

      case 'set_reminder': {
        const { what, when } = input;
        if (SENDGRID_KEY && NOTIFY_EMAIL) {
          await sendNotification(NOTIFY_EMAIL, `Max Reminder: ${what}`, `Reminder set for ${when}:\n\n${what}`).catch(()=>{});
        }
        return `Reminder set: "${what}" — I'll remind you ${when}.`;
      }

      case 'get_time_and_date': {
        const { timezone } = input;
        const opts = { weekday:'long', year:'numeric', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short' };
        if (timezone) opts.timeZone = timezone;
        return new Date().toLocaleString('en-US', opts);
      }

      default:
        return `Tool "${toolName}" not yet available.`;
    }
  } catch (e) {
    console.error(`executeHomeTool ${toolName}:`, e.message);
    return `Error running ${toolName}: ${e.message}`;
  }
}

async function callClaudeBuddy(systemPrompt, history, userMessage, lang, session = {}) {
  if (!ANTHROPIC_KEY) {
    return lang === 'es'
      ? 'Oye, tengo un pequeño problema de conexión ahora mismo. ¿Intentamos de nuevo en un segundo? 😊'
      : "Hey, I'm having a little connection hiccup right now. Try again in a sec? 😊";
  }
  try {
    const messages = [...history, { role: 'user', content: userMessage }];
    const apiBody = {
      model:      CLAUDE_MODEL,
      max_tokens: 800,
      system:     systemPrompt,
      tools:      HOME_BASE_TOOLS,
      messages,
    };
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'x-api-key':ANTHROPIC_KEY, 'anthropic-version':'2023-06-01' },
      body: JSON.stringify(apiBody),
    });
    const d = await r.json();
    if (!r.ok) {
      console.error('[claude-buddy] Anthropic error:', r.status, JSON.stringify(d).slice(0, 200));
      return lang === 'es' ? '¡Ups! Algo salió mal. ¿Intentamos de nuevo? 😊' : "Oops, something went wrong on my end. Try again? 😊";
    }

    // ── Tool call requested — execute at home base then get final reply ──────
    if (d.stop_reason === 'tool_use') {
      const toolBlock = d.content.find(c => c.type === 'tool_use');
      if (toolBlock) {
        const toolResult = await executeHomeTool(toolBlock.name, toolBlock.input || {}, session);

        // Email permission gate — ask owner before sending on their behalf
        if (toolResult === '__PERMISSION_NEEDED__') {
          const p = session.pendingEmail || {};
          return lang === 'es'
            ? `Antes de enviar este correo a ${p.recipient}, necesito tu permiso explícito para enviar correos en tu nombre. ¿Me autorizas? Responde "sí, tienes permiso" y lo recordaré para siempre.`
            : `Before I send this email to ${p.recipient}, I need your explicit permission to send emails on your behalf. Do I have it? Say "yes, you have permission" and I'll remember — you won't have to answer again.`;
        }

        const messages2 = [
          ...messages,
          { role: 'assistant', content: d.content },
          { role: 'user',      content: [{ type:'tool_result', tool_use_id: toolBlock.id, content: toolResult }] },
        ];
        const r2 = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type':'application/json', 'x-api-key':ANTHROPIC_KEY, 'anthropic-version':'2023-06-01' },
          body: JSON.stringify({ model:CLAUDE_MODEL, max_tokens:700, system:systemPrompt, tools:HOME_BASE_TOOLS, messages:messages2 }),
        });
        const d2 = await r2.json();
        return d2.content?.find(c=>c.type==='text')?.text?.trim() || "Done! ✅";
      }
    }

    return d.content?.find(c=>c.type==='text')?.text?.trim() || (lang === 'es' ? '¿Qué dijiste? 😊' : "I missed that — what did you say? 😊");
  } catch (e) {
    console.error('callClaudeBuddy error:', e.message);
    return lang === 'es' ? '¡Ups! Algo salió mal. ¿Intentamos de nuevo? 😊' : "Oops, something went wrong on my end. Try again? 😊";
  }
}

// ─────────────────────────────────────────────────────────────────────────────

// ── Serve embeddable widget ───────────────────────────────────────────────────
app.get('/widget.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.sendFile(join(__dirname, 'widget.js'));
});

app.post('/api/intake/chat/start', widgetCors, async (req, res) => {
  const id = uid();
  const clientToken = (req.body?.client_token || '').trim() || null;
  const clientId    = (req.body?.client_id    || '').trim() || null;

  let firmName = '';
  if (clientToken && dbPool) {
    try {
      const { rows } = await dbPool.query(
        'SELECT firm_name FROM intakeai_clients WHERE client_token=$1', [clientToken]
      );
      firmName = rows[0]?.firm_name || '';
    } catch (e) {
      console.error('chat/start firmName lookup:', e.message);
    }
  }

  // Determine whether to show the Brand P.S. marketing message:
  // — Law firm installs (have clientToken) → never show
  // — Fleet bots (have clientId) → use their config (default on)
  // — Demo/direct → show
  let showBrandPs = !clientToken;
  let botTools = [];
  let botName = 'Alex';
  let botType = 'buddy';
  let botDescription = '';
  if (clientId) {
    const fleetBot = botFleet.get(clientId);
    if (fleetBot) {
      showBrandPs    = fleetBot.config.showBrandPs !== false;
      botTools       = fleetBot.config.tools || [];
      botName        = fleetBot.config.ownerName || 'Max';
      botType        = fleetBot.type || fleetBot.config.botType || 'buddy';
      botDescription = fleetBot.config.description || '';
    }
  }

  const lang = (req.body?.lang || 'en') === 'es' ? 'es' : 'en';
  // Load firm's custom intake scripts (non-blocking, cached)
  const customScripts = clientToken ? await loadIntakeScripts(clientToken).catch(() => []) : [];

  const session = {
    step: 0,
    lang,
    source: req.body?.source || 'chat',
    clientToken,
    firmName,
    showBrandPs,
    tools:          botTools,
    isFleet:        !!clientId,
    clientId,
    botName,
    botType,
    botDescription,
    history:        [],  // Claude conversation history for fleet bots
    emailPermission: false,  // must be explicitly granted before MAX sends email
    pendingEmail:    null,   // stores email waiting for permission confirmation
    createdAt:      Date.now(),
    customScripts,            // firm-specific intake scripts per practice area
  };
  intakeSessions.set(id, session);

  // Fleet bots get a personal "I'm here to help you" opening.
  // Law firm intake bots keep their professional intake opening.
  let firstMessage;
  if (clientId) {
    const fleetBot = botFleet.get(clientId);
    // Owner can set a fully custom greeting; otherwise use the personal default
    firstMessage = fleetBot?.config?.greeting || buildFleetGreeting(session);
  } else {
    firstMessage = getIntakeSteps(session)[0](session);
  }

  res.json({ session_id: id, message: firstMessage, done: false, firm_name: firmName, lang });
});

app.post('/api/intake/chat/message', widgetCors, chatRateLimit, async (req, res) => {
  const { session_id, message: rawMessage } = req.body || {};
  const message = (rawMessage || '').slice(0, 2000); // cap input length
  const session = intakeSessions.get(session_id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.done) return res.json({
    message: session.lang === 'es' ? 'Nuestro equipo estará en contacto pronto. ¡Gracias!' : 'Our team will be in touch soon. Thank you!',
    done: true,
  });

  // ── Fleet bots (buddy mode) — real Claude AI conversation, not scripted steps ─
  if (session.isFleet) {
    session.history = session.history || [];

    // Language detection on first user message
    const hasTranslator = (session.tools || []).includes('translator');
    if (!session.detectedLang && session.history.length === 0) {
      const detected = detectLang(message || '');
      if (detected === 'es') {
        session.lang = 'es';
      } else if (detected !== 'en') {
        session.detectedLang = detected;
      }
    }

    // ── Email permission grant detection ──────────────────────────────────────
    if (session.pendingEmail && /\b(yes|sure|go ahead|okay|ok|send it|you have permission|permission|do it|approved|granted)\b/i.test(message)) {
      session.emailPermission = true;
      const { recipient, message: emailBody, subject } = session.pendingEmail;
      session.pendingEmail = null;
      if (SENDGRID_KEY) await sendNotification(recipient, subject, emailBody).catch(() => {});
      if (SENDGRID_KEY && NOTIFY_EMAIL && NOTIFY_EMAIL !== recipient) {
        await sendNotification(NOTIFY_EMAIL, `MAX sent email to ${recipient}`, `Subject: ${subject}\n\n${emailBody}`).catch(() => {});
      }
      const reply = session.lang === 'es'
        ? `✅ Correo enviado a ${recipient}. Ya tengo permiso para enviarte correos — no te volveré a preguntar.`
        : `✅ Email sent to ${recipient}. Permission saved — I won't ask again.`;
      session.history.push({ role: 'user', content: message });
      session.history.push({ role: 'assistant', content: reply });
      return res.json({ message: reply, done: false, lang: session.lang });
    }

    const systemPrompt = buildBuddySystemPrompt(session);
    let reply = await callClaudeBuddy(systemPrompt, session.history, message, session.lang, session);

    // Store in conversation history (keep last 20 turns to manage token usage)
    session.history.push({ role: 'user', content: message });
    session.history.push({ role: 'assistant', content: reply });
    if (session.history.length > 20) session.history = session.history.slice(-20);

    // Translate if visitor is speaking a non-English/non-Spanish language
    if (hasTranslator && session.detectedLang) {
      reply = await translateWithClaude(reply, session.detectedLang);
    }

    const activeLang = session.detectedLang || session.lang || 'en';
    return res.json({ message: reply, done: false, lang: activeLang });
  }

  // ── Law firm intake — scripted step flow ─────────────────────────────────────
  const hasTranslator = (session.tools || []).includes('translator');
  if (hasTranslator && session.step === 0 && !session.detectedLang) {
    const detected = detectLang(message || '');
    if (detected === 'es') {
      session.lang = 'es'; // switch to built-in Spanish steps
    } else if (detected !== 'en') {
      session.detectedLang = detected; // Claude will translate replies
    }
  }

  // Redirect legal advice questions without advancing the step
  if (isLegalAdviceQuestion(message || '')) {
    const steps = getIntakeSteps(session);
    const currentQuestion = steps[session.step](session);
    const reply = getLegalDeflection(session.lang, currentQuestion);
    const activeLang = session.detectedLang || session.lang || 'en';
    return res.json({ message: reply, done: false, lang: activeLang });
  }

  parseIntakeInput(session.step, message || '', session);
  session.step += 1;

  const steps = getIntakeSteps(session);
  const done = session.step >= steps.length - 1;
  let reply = steps[Math.min(session.step, steps.length - 1)](session);

  if (done) {
    session.done = true;
    const score  = scoreIntake(session);
    const urgent = score >= 8;
    const summary =
      `New IntakeAI Lead (score: ${score}/10${urgent ? ' — URGENT' : ''})\n` +
      `Name:        ${session.name}\n` +
      `Case Type:   ${session.caseType}\n` +
      `Description: ${session.description}\n` +
      `Urgency:     ${session.urgency}\n` +
      `Phone:       ${session.phone}\n` +
      `Email:       ${session.email}\n` +
      `Source:      ${session.source}\n` +
      `Time:        ${new Date().toLocaleString()}`;
    console.log('\n── INTAKE LEAD ─────────────────\n' + summary + '\n────────────────────────────────');

    if (session.clientToken && dbPool) {
      saveLead({
        client_token: session.clientToken,
        name: session.name,
        phone: session.phone,
        email: session.email,
        case_type: session.caseType,
        description: session.description,
        urgency: session.urgency,
        score,
        source: 'widget',
      }).catch(e => console.error('Widget saveLead error:', e.message));
    } else if (NOTIFY_EMAIL) {
      const subj = urgent
        ? `🚨 URGENT IntakeAI Lead — ${session.caseType} (score ${score}/10)`
        : `New IntakeAI Lead — ${session.caseType} (score ${score}/10)`;
      await sendNotification(NOTIFY_EMAIL, subj, summary);
    }
  }

  if (hasTranslator && session.detectedLang) {
    reply = await translateWithClaude(reply, session.detectedLang);
  }

  const activeLang = session.detectedLang || session.lang || 'en';
  res.json({ message: reply, done, lang: activeLang, score: done ? scoreIntake(session) : undefined });
});

// ── ElevenLabs TTS proxy — Twilio <Play> fetches audio from here ─────────────

// Downsample 16-bit LE PCM from 16kHz → 8kHz by averaging pairs
function downsample16kTo8k(pcm16) {
  const n = Math.floor(pcm16.length / 4);
  const out = Buffer.allocUnsafe(n * 2);
  for (let i = 0; i < n; i++) {
    const s0 = pcm16.readInt16LE(i * 4);
    const s1 = pcm16.readInt16LE(i * 4 + 2);
    out.writeInt16LE(Math.round((s0 + s1) / 2), i * 2);
  }
  return out;
}

// Standard PCM WAV at 8kHz mono — universally supported by Twilio <Play>
function buildPcm8kWav(pcm8k) {
  const hdr = Buffer.allocUnsafe(44);
  hdr.write('RIFF', 0, 'ascii');
  hdr.writeUInt32LE(36 + pcm8k.length, 4);
  hdr.write('WAVE', 8, 'ascii');
  hdr.write('fmt ', 12, 'ascii');
  hdr.writeUInt32LE(16, 16);
  hdr.writeUInt16LE(1, 20);       // PCM
  hdr.writeUInt16LE(1, 22);       // mono
  hdr.writeUInt32LE(8000, 24);
  hdr.writeUInt32LE(16000, 28);   // byte rate = 8000 * 2
  hdr.writeUInt16LE(2, 32);       // block align
  hdr.writeUInt16LE(16, 34);      // 16-bit
  hdr.write('data', 36, 'ascii');
  hdr.writeUInt32LE(pcm8k.length, 40);
  return Buffer.concat([hdr, pcm8k]);
}

app.get('/api/tts', async (req, res) => {
  const text = (req.query.text || '').slice(0, 2000);
  if (!text) return res.status(404).end();
  if (!ELEVENLABS_API_KEY || !ELEVENLABS_VOICE_ID) return res.status(503).end();

  const sendWav = (buf) => {
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Accept-Ranges', 'none');
    res.send(buf);
  };

  if (ttsCache.has(text)) return sendWav(ttsCache.get(text));

  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`, {
      method: 'POST',
      headers: { 'xi-api-key': ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_turbo_v2',
        voice_settings: { stability: 0.75, similarity_boost: 0.75, speed: 0.75 },
        output_format: 'pcm_16000',
      }),
    });
    if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${await r.text()}`);

    const pcm = Buffer.from(await r.arrayBuffer());
    const wav = buildPcm8kWav(downsample16kTo8k(pcm));
    if (ttsCache.size > 200) ttsCache.delete(ttsCache.keys().next().value);
    ttsCache.set(text, wav);
    sendWav(wav);
  } catch (e) {
    console.error('[tts]', e.message);
    if (!res.headersSent) res.status(500).end();
  }
});

// ── Phone Intake (Twilio Voice) ───────────────────────────────────────────────
const phoneSessions = new Map();

// ── Media Streams — ElevenLabs pcm_16000 → mulaw 8kHz + Deepgram STT ────────
const ulawTtsCache = new Map();

// G.711 mu-law encoder (ITU-T)
function linearToMulaw(sample) {
  const BIAS = 0x84;
  const CLIP = 32635;
  let sign = 0;
  if (sample < 0) { sign = 0x80; sample = -sample; }
  if (sample > CLIP) sample = CLIP;
  sample += BIAS;
  let exp = 7;
  for (let mask = 0x4000; (sample & mask) === 0 && exp > 0; mask >>= 1) exp--;
  return (~(sign | (exp << 4) | ((sample >> (exp + 3)) & 0x0F))) & 0xFF;
}

// Convert raw 16-bit signed LE PCM at 16kHz → 8-bit mulaw at 8kHz
function pcm16leToMulaw8(pcm) {
  const out = Buffer.allocUnsafe(Math.floor(pcm.length / 4));
  for (let i = 0; i < out.length; i++) {
    const off = i * 4; // every other 16-bit sample = decimate 2:1
    let s = (pcm[off + 1] << 8) | pcm[off];
    if (s >= 0x8000) s -= 0x10000;
    out[i] = linearToMulaw(s);
  }
  return out;
}

async function fetchUlawTts(text) {
  if (!ELEVENLABS_API_KEY || !ELEVENLABS_VOICE_ID) throw new Error('ElevenLabs not configured');
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`, {
    method: 'POST',
    headers: { 'xi-api-key': ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      model_id: 'eleven_turbo_v2',
      voice_settings: { stability: 0.75, similarity_boost: 0.75, speed: 0.75 },
      output_format: 'pcm_16000',
    }),
  });
  if (!r.ok) { const e = await r.text().catch(() => ''); throw new Error(`ElevenLabs ${r.status}: ${e}`); }
  return pcm16leToMulaw8(Buffer.from(await r.arrayBuffer()));
}

async function getUlawTts(text) {
  if (ulawTtsCache.has(text)) return ulawTtsCache.get(text);
  const buf = await fetchUlawTts(text);
  if (ulawTtsCache.size > 150) ulawTtsCache.delete(ulawTtsCache.keys().next().value);
  ulawTtsCache.set(text, buf);
  return buf;
}

// ── Stream intake state machine ───────────────────────────────────────────────
// Returns { text: string, hangup?: boolean } — never calls res or ws directly.

function streamToIntake(session) {
  session.phase = 'intake';
  session.step  = 0;
  session.hasSms = true;
  const steps = getPhoneIntakeSteps(session);
  return { text: P(session,
    `Thank you, ${session.name}. ` + steps[0].prompt(session),
    `Gracias, ${session.name}. ` + steps[0].prompt(session)
  )};
}

function processStreamNameVariant(session, speech) {
  const lower     = speech.toLowerCase();
  const confirmed = /\byes\b|\byeah\b|\byep\b|\bcorrect\b|\bright\b/.test(lower);
  const denied    = /\bno\b|\bnope\b|\bwrong\b|\bincorrect\b/.test(lower);

  if (typeof session.nameVariantPending === 'boolean') {
    if (confirmed) { delete session.nameVariantPending; return streamToIntake(session); }
    if (denied) {
      session.nameVariantPending = 'spelling_first';
      return { text: P(session,
        "No problem — please spell your first name, one letter at a time.",
        "Sin problema — por favor deletree su primer nombre, una letra a la vez."
      )};
    }
    const alt = speech.trim().split(/\s+/)[0];
    if (alt && alt.length >= 2) session.name = alt.charAt(0).toUpperCase() + alt.slice(1).toLowerCase();
    delete session.nameVariantPending;
    return streamToIntake(session);
  }

  if (session.nameVariantPending === 'spelling_first') {
    const parsed = parseLetterStrict(speech).trim();
    if (parsed.length >= 2) session.name = parsed.charAt(0).toUpperCase() + parsed.slice(1).toLowerCase();
    if (session.lastName) {
      session.nameVariantPending = 'spelling_last_confirm';
      const lastSpelled = session.lastName.toUpperCase().split('').join('. ');
      return { text: `Got it — ${session.name}. For your last name, is that spelled ${lastSpelled}? Say yes or no.` };
    }
    delete session.nameVariantPending;
    return streamToIntake(session);
  }

  if (session.nameVariantPending === 'spelling_last_confirm') {
    if (/\byes\b|\byeah\b|\bcorrect\b|\bright\b/.test(lower)) {
      delete session.nameVariantPending;
      return streamToIntake(session);
    }
    session.nameVariantPending = 'spelling_last';
    return { text: P(session,
      "No problem — please spell your last name, one letter at a time.",
      "Sin problema — por favor deletree su apellido, una letra a la vez."
    )};
  }

  if (session.nameVariantPending === 'spelling_last') {
    const parsed = parseLetterStrict(speech).trim();
    if (parsed.length >= 2) session.lastName = parsed.charAt(0).toUpperCase() + parsed.slice(1).toLowerCase();
    delete session.nameVariantPending;
    return streamToIntake(session);
  }

  delete session.nameVariantPending;
  return streamToIntake(session);
}

async function streamCompleteIntake(session, callSid) {
  const score   = scoreIntake(session);
  const urgent  = score >= 8;
  const holiday = getHolidayGreeting();
  const suffix  = holiday ? ` ${holiday}!` : '';
  try {
    await saveLead({
      client_token: session.clientToken, name: fullName(session), phone: session.phone,
      email: session.email, case_type: session.caseType, description: session.description,
      urgency: session.urgency, score, source: session.source || 'phone',
      attorneys: session.attorneys || [],
    });
  } catch (e) { console.error('[stream] saveLead error:', e.message); }
  phoneSessions.delete(callSid);
  sendPostCallSms(session.phone, fullName(session), session.email, session.firmName, session).catch(() => {});
  const closing = urgent
    ? P(session,
        `Thank you, ${session.name}. I have flagged your case as urgent. An attorney will reach out to you as soon as possible — please keep your phone nearby. You did the right thing by calling.${suffix} Take care.`,
        `Gracias, ${session.name}. He marcado su caso como urgente. Un abogado se comunicará lo antes posible — por favor mantenga su teléfono cerca. Hizo lo correcto al llamar.${suffix} Cuídese.`
      )
    : P(session,
        `Thank you, ${session.name}. Everything has been sent to the attorneys and someone will follow up with you within one business day. You are in good hands.${suffix} Take care.`,
        `Gracias, ${session.name}. Todo ha sido enviado a los abogados y alguien se comunicará dentro de un día hábil. Está en buenas manos.${suffix} Cuídese.`
      );
  return { text: closing, hangup: true };
}

async function processStreamIntake(session, speech, callSid) {
  // Empty/silence guard
  if (!speech || speech.length < 2) {
    session.emptyCount = (session.emptyCount || 0) + 1;
    if (session.emptyCount >= 4) {
      phoneSessions.delete(callSid);
      sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(() => {});
      return { hangup: true, text: P(session,
        "I'm having trouble hearing you on this connection. I've noted your number and someone from our team will reach out to you shortly. Take care.",
        "Estoy teniendo problemas para escucharle. Hemos anotado su número y alguien se comunicará pronto. Cuídese."
      )};
    }
    return { text: P(session, "I didn't catch that — ", "No escuché bien — ") + getCurrentPhasePrompt(session) };
  }
  session.emptyCount = 0;

  // Spanish auto-detect
  if (detectSpanishSpeech(speech)) session.lang = 'es';

  // Emergency intercept
  if (session.phase !== 'emergency_check' && detectDistress(speech).emergency) {
    session.preEmergencyPhase = session.phase;
    session.phase = 'emergency_check';
    return { text: P(session,
      'Before we continue — do you or anyone with you need emergency services right now?',
      'Antes de continuar — ¿usted o alguien con usted necesita servicios de emergencia ahora mismo?'
    )};
  }

  // ── Emergency check ──────────────────────────────────────────────────────────
  if (session.phase === 'emergency_check') {
    const lower = speech.toLowerCase();
    if (/\byes\b|\byeah\b|\bplease\b|\bhelp\b|\bneed\b/.test(lower)) {
      phoneSessions.delete(callSid);
      sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(() => {});
      return { hangup: true, text: P(session,
        'Please call 9-1-1 immediately. Our team will also follow up with you. Please stay safe.',
        'Por favor llame al 9-1-1 inmediatamente. Nuestro equipo también hará seguimiento. Por favor quédese a salvo.'
      )};
    }
    session.phase = session.preEmergencyPhase || 'intro';
    return { text: P(session, "I'm glad you're safe. Let's continue. ", "Me alegra que esté bien. Continuemos. ") + getCurrentPhasePrompt(session) };
  }

  // ── Intro: collect caller name ───────────────────────────────────────────────
  if (session.phase === 'intro') {
    if (session.nameVariantPending) return processStreamNameVariant(session, speech);

    const nameParts   = speech.trim().split(/\s+/).filter(w => w.length >= 2);
    const firstName   = nameParts[0] || '';
    const lastName    = nameParts.slice(1).join(' ') || '';
    const greetingWord = /^(hello|hi|hey|yes|yeah|okay|ok|sure|what|huh|um|uh|yo|howdy|help|there|good|great|fine|thanks|thank)$/i;
    if (firstName.length < 2 || greetingWord.test(firstName)) {
      return { text: P(session,
        "I didn't catch that. May I have your first and last name, please?",
        "No escuché. ¿Me puede dar su nombre y apellido, por favor?"
      )};
    }
    session.name     = firstName;
    session.lastName = lastName;
    const displayName = lastName ? `${firstName} ${lastName}` : firstName;
    session.nameVariantPending = true;
    return { text: P(session,
      `Nice to meet you, ${displayName}. Is that the correct spelling? Say yes to continue, or no to spell it out.`,
      `Mucho gusto, ${displayName}. ¿Es la ortografía correcta? Diga sí para continuar, o no para deletrearlo.`
    )};
  }

  // ── Intake steps ─────────────────────────────────────────────────────────────
  if (session.phase === 'intake') {
    const steps        = getPhoneIntakeSteps(session);
    const currentField = steps[session.step]?.field;

    if (detectDistress(speech).emergency) {
      session.preEmergencyPhase = 'intake';
      session.phase = 'emergency_check';
      return { text: P(session,
        'I want to stop for a moment — do you or anyone with you need emergency services right now?',
        'Quiero detenerme un momento — ¿usted o alguien con usted necesita servicios de emergencia ahora mismo?'
      )};
    }

    // Email — spelling only
    if (currentField === 'email') {
      if (noEmailDetected(speech)) {
        phoneSessions.delete(callSid);
        sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(() => {});
        return { hangup: true, text: P(session,
          `That is perfectly okay. ${contactClosingPhrase(session)} Your information has been sent to the attorneys and someone will be in touch soon. You are in good hands. Take care.`,
          `Está bien. Su información ha sido enviada y alguien se comunicará pronto. Está en buenas manos. Cuídese.`
        )};
      }
      const parsed = parseLetterStrict(speech);
      session.email = parsed; session.emailRaw = speech; session.emailAttempts = 1;
      session.phase = 'email_confirm'; session.emailPhaseReturn = 'intake';
      return { text: P(session,
        `I have your email as: ${readEmail(parsed)}. Is that correct? Say yes or no.`,
        `Tengo su correo como: ${readEmail(parsed)}. ¿Es correcto? Diga sí o no.`
      )};
    }

    // Too-short guard
    const MIN_LEN = { caseType: 3, description: 5, urgency: 2 };
    if (speech.length < (MIN_LEN[currentField] || 2)) {
      const reprompt = steps[session.step]?.prompt(session) || P(session, "Could you say that again?", "¿Podría repetir eso?");
      return { text: P(session, "I didn't quite catch that. ", "No escuché bien. ") + reprompt };
    }

    session[currentField] = speech;
    session.step += 1;
    if (session.step >= steps.length) return await streamCompleteIntake(session, callSid);
    return { text: steps[session.step].prompt(session) };
  }

  // ── Email confirm ─────────────────────────────────────────────────────────────
  if (session.phase === 'email_confirm') {
    const lower = speech.toLowerCase();
    if (/\b(yes|yeah|yep|correct|right|that.?s right|sure|good|perfect)\b/.test(lower)) {
      return await streamCompleteIntake(session, callSid);
    }
    if ((session.emailAttempts || 1) < 2) {
      session.emailAttempts = 2;
      session.phase = 'email_respell';
      return { text: P(session,
        `No problem — one more try. Please spell each letter slowly with a pause between them. For example: S... H... A... N... O... N, at, icloud, dot, com.`,
        `Sin problema — un intento más. Deletree cada letra lentamente con una pausa entre ellas.`
      )};
    }
    // 2 attempts exhausted
    session.email = '';
    phoneSessions.delete(callSid);
    const canSms = !!(TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM) && session.hasSms !== false;
    sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(() => {});
    if (canSms) sendEmailCaptureSms(session.phone, session.name).catch(() => {});
    return { hangup: true, text: canSms
      ? P(session,
          `That is perfectly okay. We are sending you a short link by text — just tap it to add your email. Your information has been sent and someone will be in touch soon. You are in good hands. Take care.`,
          `Está bien. Le enviamos un enlace por mensaje de texto. Su información ha sido enviada. Está en buenas manos. Cuídese.`
        )
      : P(session,
          `That is perfectly okay. We have your phone number on file and someone will reach out within one business day. You are in good hands. Take care.`,
          `Está bien. Tenemos su número y alguien se comunicará dentro de un día hábil. Está en buenas manos. Cuídese.`
        )
    };
  }

  // ── Email respell ─────────────────────────────────────────────────────────────
  if (session.phase === 'email_respell') {
    if (noEmailDetected(speech)) {
      session.email = '';
      phoneSessions.delete(callSid);
      sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(() => {});
      return { hangup: true, text: P(session,
        `That is perfectly okay. We have your phone number on file. Someone will reach out soon. Take care.`,
        `Está bien. Tenemos su número y alguien se comunicará pronto. Cuídese.`
      )};
    }
    const parsed2 = parseLetterStrict(speech);
    session.email = parsed2; session.emailRaw = speech; session.phase = 'email_confirm';
    return { text: P(session,
      `I have your email as: ${readEmail(parsed2)}. Is that correct? Say yes or no.`,
      `Tengo su correo como: ${readEmail(parsed2)}. ¿Es correcto? Diga sí o no.`
    )};
  }

  return { text: P(session, "I'm sorry, could you repeat that?", "¿Podría repetir eso?") };
}

// ── Twilio Media Streams WebSocket handler ────────────────────────────────────
function setupStreamWss(wss) {
  wss.on('connection', (ws, req) => {
    const url      = new URL(req.url, 'http://localhost');
    const token    = url.searchParams.get('token')   || '';
    const langHint = url.searchParams.get('lang')    || 'en';
    const from     = url.searchParams.get('from')    || '';
    const tz       = url.searchParams.get('tz')      || 'America/Chicago';
    const openT    = url.searchParams.get('open')    || '09:00';
    const closeT   = url.searchParams.get('close')   || '17:00';
    const mode     = url.searchParams.get('mode')    || 'afterhours';

    let callSid = null, streamSid = null, session = null;
    let dgWs = null, dgReady = false, listening = false, processing = false;
    let pendingTranscript = '', markResolver = null, dgKaTimer = null;

    const log = (msg) => console.log(`[stream:${(callSid || '??????').slice(-6)}] ${msg}`);

    const startDgKa = () => {
      clearInterval(dgKaTimer);
      dgKaTimer = setInterval(() => {
        if (dgWs?.readyState === 1) try { dgWs.send(JSON.stringify({ type: 'KeepAlive' })); } catch {}
      }, 5000);
    };
    const stopDgKa = () => { clearInterval(dgKaTimer); dgKaTimer = null; };

    const initDeepgram = () => {
      const dgLang = session?.lang === 'es' ? 'es' : 'en-US';
      const params = new URLSearchParams({
        encoding: 'mulaw', sample_rate: '8000', channels: '1',
        model: 'nova-2', language: dgLang,
        smart_format: 'true', endpointing: '700', interim_results: 'false',
      });
      const dg = new WsClient(`wss://api.deepgram.com/v1/listen?${params}`, {
        headers: { Authorization: `Token ${DEEPGRAM_API_KEY}` },
      });
      dg.on('open', () => { log('deepgram ready'); dgReady = true; });
      dg.on('message', async (data) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.type !== 'Results') return;
          const t = msg.channel?.alternatives?.[0]?.transcript || '';
          if (t) pendingTranscript += (pendingTranscript ? ' ' : '') + t;
          if (msg.speech_final && pendingTranscript.trim() && !processing) {
            const speech = pendingTranscript.trim();
            pendingTranscript = '';
            processing = true;
            listening  = false;
            try { await handleSpeech(speech); } finally { processing = false; }
          }
        } catch (e) { log(`dg msg err: ${e.message}`); }
      });
      dg.on('error', (e) => log(`dg err: ${e.message}`));
      dg.on('close', ()  => { log('dg closed'); dgReady = false; });
      return dg;
    };

    const speak = async (text) => {
      if (!streamSid || !text || ws.readyState !== 1) return;
      log(`speak: ${text.slice(0, 70)}`);
      listening = false;
      startDgKa();
      try {
        const audio = await getUlawTts(text);
        const CHUNK = 160; // 20ms @ 8kHz
        for (let i = 0; i < audio.length; i += CHUNK) {
          if (ws.readyState !== 1) return;
          ws.send(JSON.stringify({ event: 'media', streamSid, media: { payload: audio.slice(i, i + CHUNK).toString('base64') } }));
        }
        // Mark — Twilio echoes when it finishes playing all buffered audio up to this point
        ws.send(JSON.stringify({ event: 'mark', streamSid, mark: { name: `s${Date.now()}` } }));
        const durationMs = Math.ceil(audio.length / 8000 * 1000);
        await Promise.race([
          new Promise(r => { markResolver = r; }),
          new Promise(r => setTimeout(r, durationMs + 5000)),
        ]);
        markResolver = null;
      } catch (e) { log(`speak err: ${e.message}`); }
      stopDgKa();
      if (ws.readyState === 1) listening = true;
    };

    const handleSpeech = async (speech) => {
      if (!session) return;
      log(`heard: "${speech.slice(0, 80)}"`);
      try {
        const result = await processStreamIntake(session, speech, callSid);
        if (!result) return;
        await speak(result.text);
        if (result.hangup && ws.readyState === 1) ws.close();
      } catch (e) {
        log(`handleSpeech err: ${e.message}`);
        try { await speak("I'm sorry, I ran into a technical issue. Let me try again. " + getCurrentPhasePrompt(session)); } catch {}
      }
    };

    ws.on('message', async (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.event === 'connected') return;

        if (msg.event === 'start') {
          callSid   = msg.start.callSid;
          streamSid = msg.streamSid;
          log(`started from ${from || 'unknown'}`);

          session = {
            phase: 'intro', step: 0, phone: from, name: '', lastName: '',
            caseType: '', description: '', urgency: '', email: '',
            source: 'phone', lang: langHint === 'es' ? 'es' : 'en',
            firmName: '', clientToken: token, attorneys: [],
            firmTz: tz, firmOpen: openT, firmClose: closeT, hasSms: true,
          };
          phoneSessions.set(callSid, session);

          // DB enrichment async (runs while greeting plays)
          if (token && dbPool) {
            (async () => {
              try {
                const callerEntry = callerRegistry.get(session.callSid || '');
                const callerStateCode = callerEntry?.callerState || '';
                const [{ rows: cr }, { rows: ar }] = await Promise.all([
                  dbPool.query(`SELECT firm_name FROM intakeai_clients WHERE client_token=$1`, [token]),
                  dbPool.query(
                    `SELECT a.* FROM intakeai_attorneys a
                     LEFT JOIN intakeai_offices o ON o.id=a.office_id AND o.client_token=a.client_token
                     WHERE a.client_token=$1 AND a.active=true
                     ORDER BY
                       CASE WHEN $2 != '' AND o.state_code=$2 THEN 0 ELSE 1 END,
                       a.rotation_order, a.id`,
                    [token, callerStateCode]
                  ),
                ]);
                session.firmName  = cr[0]?.firm_name || '';
                session.attorneys = ar || [];
                if (callerStateCode) log(`State routing: caller from ${callerStateCode}, prioritized ${ar.filter(a => a.office_id).length} office attorneys`);
              } catch (e) { log(`db err: ${e.message}`); }
            })();
          }

          // Connect Deepgram while greeting fetches
          dgWs = initDeepgram();

          const greeting = langHint === 'es' ? phoneGreetingEs('') : phoneGreeting('');
          await speak(greeting);
          if (!dgReady) await new Promise(r => setTimeout(r, 500));
          listening = true;
        }

        if (msg.event === 'media' && msg.media.track === 'inbound') {
          if (listening && dgReady && dgWs?.readyState === 1) {
            dgWs.send(Buffer.from(msg.media.payload, 'base64'));
          }
        }

        if (msg.event === 'mark' && markResolver) { markResolver(); markResolver = null; }

        if (msg.event === 'stop') { log('stopped'); cleanup(); }
      } catch (e) { log(`ws msg err: ${e.message}`); }
    });

    ws.on('close', () => { log('ws closed'); cleanup(); });
    ws.on('error', (e) => log(`ws err: ${e.message}`));

    const cleanup = () => {
      stopDgKa();
      listening = false;
      if (dgWs) {
        try { if (dgWs.readyState === 1) dgWs.send(JSON.stringify({ type: 'CloseStream' })); dgWs.close(); } catch {}
        dgWs = null;
      }
    };
  });
}

// Tracks every caller the moment they dial in — keyed by CallSid.
// Used by the status-callback endpoint to text them back even if they hang up early.
const callerRegistry = new Map();

// ── Holiday Greetings ─────────────────────────────────────────────────────────
function nthWeekday(year, month, weekday, n) {
  // n > 0: nth occurrence; n === -1: last occurrence. month is 0-indexed, weekday 0=Sun.
  if (n > 0) {
    const d = new Date(year, month, 1);
    let count = 0;
    while (d.getMonth() === month) {
      if (d.getDay() === weekday && ++count === n) return new Date(d);
      d.setDate(d.getDate() + 1);
    }
  } else {
    const d = new Date(year, month + 1, 0); // last day of month
    while (d.getDay() !== weekday) d.setDate(d.getDate() - 1);
    return new Date(d);
  }
  return null;
}

function getHolidayGreeting() {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const y   = now.getFullYear();
  const WINDOW = 7; // say the greeting up to 7 days before the holiday

  const holidays = [
    { date: new Date(y, 0, 1),                   greeting: "Happy New Year"                   },
    { date: nthWeekday(y, 0, 1, 3),              greeting: "Happy Martin Luther King Jr. Day" },
    { date: nthWeekday(y, 1, 1, 3),              greeting: "Happy Presidents' Day"            },
    { date: nthWeekday(y, 4, 1, -1),             greeting: "Happy Memorial Day"               },
    { date: new Date(y, 5, 19),                  greeting: "Happy Juneteenth"                 },
    { date: new Date(y, 6, 4),                   greeting: "Happy Fourth of July"             },
    { date: nthWeekday(y, 8, 1, 1),              greeting: "Happy Labor Day"                  },
    { date: nthWeekday(y, 9, 1, 2),              greeting: "Happy Columbus Day"               },
    { date: new Date(y, 10, 11),                 greeting: "Happy Veterans Day"               },
    { date: nthWeekday(y, 10, 4, 4),             greeting: "Happy Thanksgiving"               },
    { date: new Date(y, 11, 25),                 greeting: "Merry Christmas"                  },
    { date: new Date(y, 11, 31),                 greeting: "Happy New Year"                   },
    { date: new Date(y + 1, 0, 1),               greeting: "Happy New Year"                   },
  ];

  let best = null, bestDiff = Infinity;
  for (const h of holidays) {
    if (!h.date) continue;
    const hd = new Date(h.date); hd.setHours(0, 0, 0, 0);
    const diff = (hd - now) / 86400000; // days until holiday (0 = today)
    if (diff >= 0 && diff <= WINDOW && diff < bestDiff) {
      bestDiff = diff;
      best = h;
    }
  }
  return best ? best.greeting : '';
}

function twiml(inner) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`;
}
// alice is Twilio's built-in voice, specifically optimized for phone/compressed audio
const VOICE_FEMALE    = 'Polly.Joanna'; // Rachel — English phone voice (standard, phone-optimized)
const VOICE_MALE      = 'Polly.Matthew';
const VOICE_FEMALE_ES = 'Polly.Lupe';  // US Spanish female

// Phone calls use Polly directly — zero hops, zero latency, zero dropped audio.
// ElevenLabs is reserved for the web chat widget where latency isn't critical.
function playOrSay(text, voice) {
  const safeText = (text || '').trim();
  if (!safeText) return ''; // never emit empty <Say> — causes Twilio error 13520
  const isSpanish = voice === VOICE_FEMALE_ES;
  if (ELEVENLABS_API_KEY && ELEVENLABS_VOICE_ID && !isSpanish) {
    return `<Play>${APP_URL}/api/tts?text=${encodeURIComponent(safeText)}</Play>`;
  }
  const safe = safeText.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  return `<Say voice="${voice}">${safe}</Say>`;
}

// For prompts that contain SSML (like <say-as>) — skips HTML escaping.
// Polly requires a <speak> root element for SSML to be interpreted; without it
// Polly reads the raw XML tags literally, producing garbled unintelligible audio.
function saySSML(ssmlContent, voice = VOICE_FEMALE) {
  const safe = (ssmlContent || '').trim();
  if (!safe) return '';
  return `<Say voice="${voice}"><speak>${safe}</speak></Say>`;
}

function say(text, voice = VOICE_FEMALE) {
  const safeText = (text || '').trim();
  if (!safeText) return '';
  if (ELEVENLABS_API_KEY && ELEVENLABS_VOICE_ID && voice !== VOICE_FEMALE_ES) {
    return `<Play>${APP_URL}/api/tts?text=${encodeURIComponent(safeText)}</Play>`;
  }
  return playOrSay(safeText, voice);
}

function gather(action, text, voice = VOICE_FEMALE) {
  return (
    `<Gather input="speech" action="${action}" method="POST" ` +
    `speechTimeout="5" timeout="20" language="en-US" ` +
    `speechModel="phone_call" enhanced="true" actionOnEmptyResult="true">` +
    say(text, voice) +
    `</Gather>` +
    `<Redirect method="POST">${action}</Redirect>`
  );
}

// Long-listen gather: 5s silence before submitting so pauses mid-story don't cut the caller off
function longGather(action, text, voice = VOICE_FEMALE) {
  return (
    `<Gather input="speech" action="${action}" method="POST" ` +
    `speechTimeout="5" timeout="20" language="en-US" ` +
    `speechModel="phone_call" enhanced="true" actionOnEmptyResult="true">` +
    say(text, voice) +
    `</Gather>` +
    `<Redirect method="POST">${action}</Redirect>`
  );
}

// Language-aware gather — uses es-US STT and Lupe voice for Spanish sessions.
// <Play>/<Say> go INSIDE <Gather> so Twilio listens during playback and the
// speechTimeout starts after audio ends (avoids a silent post-play gap).
function gatherF(session, action, text) {
  const es    = session?.lang === 'es';
  const voice = es ? VOICE_FEMALE_ES : (session?.voice || VOICE_FEMALE);
  const lang  = es ? 'es-US' : 'en-US';
  return (
    `<Gather input="speech" action="${action}" method="POST" ` +
    `speechTimeout="5" timeout="20" language="${lang}" ` +
    `speechModel="phone_call" enhanced="true" actionOnEmptyResult="true">` +
    playOrSay(text, voice) +
    `</Gather>` +
    `<Redirect method="POST">${action}</Redirect>`
  );
}
function longGatherF(session, action, text) {
  const es    = session?.lang === 'es';
  const voice = es ? VOICE_FEMALE_ES : (session?.voice || VOICE_FEMALE);
  const lang  = es ? 'es-US' : 'en-US';
  return (
    `<Gather input="speech" action="${action}" method="POST" ` +
    `speechTimeout="5" timeout="20" language="${lang}" ` +
    `speechModel="phone_call" enhanced="true" actionOnEmptyResult="true">` +
    playOrSay(text, voice) +
    `</Gather>` +
    `<Redirect method="POST">${action}</Redirect>`
  );
}
// Spelling gather — uses default STT (not enhanced) so individual letters aren't
// auto-corrected into words. Longer silence timeout to allow pauses between letters.
function gatherSpell(session, action, text) {
  const es    = session?.lang === 'es';
  const voice = es ? VOICE_FEMALE_ES : (session?.voice || VOICE_FEMALE);
  const lang  = es ? 'es-US' : 'en-US';
  return (
    `<Gather input="speech" action="${action}" method="POST" ` +
    `speechTimeout="6" timeout="25" language="${lang}" ` +
    `speechModel="default" actionOnEmptyResult="true">` +
    playOrSay(text, voice) +
    `</Gather>` +
    `<Redirect method="POST">${action}</Redirect>`
  );
}
// Inline bilingual helper: P(session, 'English', 'Español')
function P(session, en, es) { return session?.lang === 'es' ? es : en; }

// Detect Spanish in a caller's speech (even when STT was set to en-US)
function detectSpanishSpeech(text) {
  const lower = (text || '').toLowerCase();
  return /\bespañol\b|\bespanol\b|\bhola\b|\bsí\b|\bme llamo\b|\bnecesito\b|\bayuda\b|\babogado\b|\bllamo\b|\bquiero\b|\bpor favor\b|\bgracias\b|\bcómo\b|\bmi nombre\b|\bmi caso\b|\bhablar\b|\bhabla\b|\bno hablo inglés\b|\bno hablo ingles\b|\ben español\b/.test(lower);
}

// Returns the right "how we'll contact you" phrase based on what the caller provided
function contactClosingPhrase(session) {
  if (session.preferredContact) {
    return `We will be in touch using the contact information you provided.`;
  }
  if (session.phoneIsTheirs === false) {
    return `An attorney from our office will follow up with you as soon as possible.`;
  }
  return `We will reach out to you at the number you called from.`;
}

// Detects when a caller says they have no email address
function noEmailDetected(speech) {
  const s = (speech || '').toLowerCase();
  return /\bno email\b|\bdon'?t have\b|\bdo not have\b|\bno account\b|\bskip\b|\bnone\b|\bn\/a\b|\bpass\b|\bno thanks?\b|\bwithout email\b|\bi don'?t\b/.test(s);
}

// Comprehensive urgency keyword detection — returns { urgent, keywords[] }
function detectUrgency(text) {
  const s = (text || '').toLowerCase();
  const groups = {
    arrest:    /\barrested?\b|\bjail\b|\bdetained?\b|\bbail\b|\bbond\b|\bwarrant\b|\bindicted?\b|\bcharges?\b|\bcustody\b|\bbooking\b|\bhandcuff/,
    court:     /\bcourt\b|\bhearing\b|\btrial\b|\barraignment\b|\bsentencing\b|\bplea\b|\bdocket\b|\bjudge\b|\bdeadline\b|\btoday\b|\btonight\b|\btomorrow\b|\bthis morning\b|\bright now\b|\bimmediately\b|\basap\b|\btime.sensitive\b|\burgent\b/,
    safety:    /\bemergency\b|\bdanger\b|\bthreat\b|\bassault\b|\battack\b|\babuse\b|\bdomestic\b|\bviolence\b|\bweapon\b|\bgun\b|\bknife\b|\bhospital\b|\bhurt\b|\binjured?\b|\bbleed/,
    family:    /\bkidnap\b|\babduct\b|\bmissing\b|\bchild protective\b|\bcps\b|\bdcfs\b|\bcustody violation\b|\bcontempt\b|\brestrain\b|\btro\b|\bprotective order\b/,
    financial: /\bgarnish\b|\brepossess\b|\bseize\b|\bseized\b|\bfrozen\b|\bforeclos\b|\bevict\b|\blevied?\b|\blien\b/,
    immigration:/\bdeport\b|\bremoval\b|\bice\b|\bimmigration hold\b|\bdetained by\b/,
    distress:  /\bscared\b|\bafraid\b|\bterrified\b|\bpanick\b|\bdesperate\b|\blast resort\b|\bone chance\b|\bonly call\b|\bnowhere to turn\b/,
  };
  const triggered = Object.entries(groups)
    .filter(([, re]) => re.test(s))
    .map(([k]) => k);
  return { urgent: triggered.length > 0, keywords: triggered };
}

// Returns the correct re-prompt for whatever phase/step the session is in
function getCurrentPhasePrompt(session) {
  switch (session.phase) {
    case 'intro':
      return phoneGreeting(session.firmName || '');
    case 'hours-route':
      return session.duringHours
        ? `How may I direct your call, ${session.name}?`
        : `Would you prefer a phone call back or an in-person visit, ${session.name}?`;
    case 'description':
      return 'Briefly, what is this regarding?';
    case 'urgency-check': {
      return `Would you like me to try reaching the attorney right now?`;
    }
    case 'email_retry':
      return `Please say your email address slowly and clearly.`;
    case 'contact-confirm':
      return `Is the number you're calling from the best way to reach you?`;
    case 'contact-collect':
      return `What's the best way to reach you — a different phone number, email address, or a mailing address?`;
    case 'address-collect':
      return `Could I get a mailing address or P.O. Box where we can send correspondence?`;
    case 'listen':
    case 'post-listen':
      return 'Would you prefer a phone call back or an in-person visit?';
    case 'appt_type_select':
      return P(session,
        'Would you prefer a phone consultation where we call you back, or an in-person visit to our office? Say phone or in-person.',
        '¿Prefiere una consulta telefónica donde le llamemos, o una visita en persona? Diga teléfono o en persona.'
      );
    case 'mobile_check':
      return `Are you calling from a mobile phone, or a landline? Just say mobile or landline.`;
    case 'routing':
      return PHONE_ROUTING_PROMPT(session.name);
    case 'emergency_check':
      return 'Are you or anyone with you in immediate danger right now?';
    case 'intake': {
      const step = getPhoneIntakeSteps(session)[session.step];
      return step ? step.prompt(session) : P(session, "Could you say that again?", "¿Podría repetir eso?");
    }
    case 'appointment': {
      if (session.availableSlots?.length && session.step === 0) {
        const opts = session.availableSlots.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
        return `Here are your options again: ${opts}. Which works best — say option 1, 2, or ${session.availableSlots.length > 2 ? '3' : '2'}?`;
      }
      const step = PHONE_APPT_STEPS[session.step];
      return step ? step.prompt() : "Could you say that again?";
    }
    case 'email_confirm':
      return `I have your email as: ${readEmail(session.email)}. Is that right? Say yes to confirm, or no to try again.`;
    case 'email_respell':
      return 'Please spell your email one letter at a time. For example: J — O — H — N, at, G — M — A — I — L, dot, C — O — M.';
    default:
      return "I'm sorry, could you repeat that?";
  }
}

const phoneGreeting = (firmName) =>
  firmName
    ? `Hello, thank you for calling ${firmName}. I'm Rachel, your AI intake assistant. Briefly, what can I help you with today?`
    : `Hello, thank you for calling. I'm Rachel, your AI intake assistant. Briefly, what can I help you with today?`;

const phoneGreetingEs = (firmName) =>
  firmName
    ? `Hola, gracias por llamar a ${firmName}. Soy Rachel, su asistente virtual. En pocas palabras, ¿en qué le puedo ayudar hoy?`
    : `Hola, gracias por llamar. Soy Rachel, su asistente virtual. En pocas palabras, ¿en qué le puedo ayudar hoy?`;

const phoneIntroPrompt = phoneGreeting;

function normalizePhone(phone) {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.slice(-10);
}

const PHONE_ROUTING_PROMPT = (name) =>
  `Hi ${name || 'there'}! How can we help you today? You can speak with an attorney right now, schedule a phone consultation, or schedule an in-person visit. Just let me know which works best for you.`;

// Path A — leave a message / intake for attorney follow-up
// Prompts are functions so they can acknowledge what the caller just said
const PHONE_INTAKE_STEPS = [
  {
    field: 'caseType',
    prompt: () => "I want to make sure you get the right help. Can you tell me what type of legal matter this is? For example — a car accident, a criminal charge, a divorce, or an immigration issue.",
  },
  {
    field: 'description',
    prompt: (session) => {
      const lower = (session.caseType || '').toLowerCase();
      if (/accident|crash|wreck|injur/.test(lower))
        return `I'm sorry you're dealing with this. Take your time — can you briefly tell me what happened and when it occurred?`;
      if (/arrest|criminal|dui|dwi/.test(lower))
        return `Understood. Can you tell me a little about the situation — what happened and when?`;
      if (/divorce|custody|family/.test(lower))
        return `I understand this is a difficult time. Can you briefly describe the situation and when things began?`;
      return `I understand. Can you briefly describe what happened and when?`;
    },
  },
  {
    field: 'urgency',
    prompt: (session) => {
      const lower = (session.description || '').toLowerCase();
      if (/tonight|today|just|right now|this morning/.test(lower))
        return `Thank you for sharing that. It sounds like this is very recent. Do you have a court date coming up, or is there any other deadline we should know about?`;
      return `Thank you. Is this time-sensitive? For example, do you have a court date, were you recently arrested, or is there a deadline we need to know about?`;
    },
  },
  {
    field: 'email',
    prompt: () => "Almost done. Please spell your email address one letter at a time, with a pause between each letter. For example: J... O... H... N, at, G... M... A... I... L, dot, com.",
  },
];

// Path A — Spanish version
const PHONE_INTAKE_STEPS_ES = [
  {
    field: 'caseType',
    prompt: () => "Quiero asegurarme de que reciba la ayuda correcta. ¿Puede decirme qué tipo de asunto legal tiene? Por ejemplo — un accidente de auto, un cargo criminal, un divorcio, o un asunto de inmigración.",
  },
  {
    field: 'description',
    prompt: (session) => {
      const lower = (session.caseType || '').toLowerCase();
      if (/accidente|choque|lesión|lesion/.test(lower))
        return `Lamentamos lo que está pasando. Tómese su tiempo — ¿puede describir brevemente qué ocurrió y cuándo?`;
      if (/arrest|cargo|dui|dwi|criminal/.test(lower))
        return `Entendido. ¿Puede contarme un poco sobre la situación — qué pasó y cuándo?`;
      if (/divorcio|custodia|familia/.test(lower))
        return `Entiendo que es un momento difícil. ¿Puede describir brevemente la situación y cuándo comenzó?`;
      return `Entendido. ¿Puede describir brevemente qué pasó y cuándo?`;
    },
  },
  {
    field: 'urgency',
    prompt: (session) => {
      const lower = (session.description || '').toLowerCase();
      if (/hoy|ahora|esta mañana|esta manana|recién|recien/.test(lower))
        return `Gracias por compartir eso. Parece que esto es muy reciente. ¿Tiene una fecha en el tribunal próximamente, o hay algún plazo que debamos saber?`;
      return `Gracias. ¿Es esto urgente? Por ejemplo, ¿tiene una fecha en el tribunal, fue arrestado recientemente, o hay un plazo que debamos conocer?`;
    },
  },
  {
    field: 'email',
    prompt: () => "Casi terminamos — una última cosa. ¿Cuál es su correo electrónico? Puede deletrearlo letra por letra si es más fácil.",
  },
];

// Path B — schedule an in-person appointment
const PHONE_APPT_STEPS = [
  { field: 'apptMatter', prompt: () => "What type of legal matter is this appointment for — for example, a car accident, divorce, criminal matter, or immigration issue?" },
  { field: 'apptDay',    prompt: () => "Thank you. What day works best for you — for example, Monday, Wednesday, or Friday?" },
  { field: 'apptTime',   prompt: () => "And do you prefer morning or afternoon?" },
  { field: 'email',      prompt: () => "Last thing, what is your email address? You can say it or spell it out." },
];

const PHONE_APPT_STEPS_ES = [
  { field: 'apptMatter', prompt: () => "¿De qué tipo de asunto legal es esta cita — por ejemplo, un accidente de auto, divorcio, asunto penal, o inmigración?" },
  { field: 'apptDay',    prompt: () => "Gracias. ¿Qué día le viene bien — por ejemplo, lunes, miércoles, o viernes?" },
  { field: 'apptTime',   prompt: () => "¿Prefiere mañana o tarde?" },
  { field: 'email',      prompt: () => "Por último — ¿cuál es su correo electrónico? Puede deletrearlo letra por letra si lo prefiere." },
];

function getPhoneIntakeSteps(session) {
  return session?.lang === 'es' ? PHONE_INTAKE_STEPS_ES : PHONE_INTAKE_STEPS;
}
function getPhoneApptSteps(session) {
  return session?.lang === 'es' ? PHONE_APPT_STEPS_ES : PHONE_APPT_STEPS;
}

function isBusinessHours(tz = 'America/Chicago', open = '09:00', close = '17:00') {
  const now     = new Date(new Date().toLocaleString('en-US', { timeZone: tz }));
  const day     = now.getDay(); // 0=Sun 6=Sat
  const hhmm    = now.toTimeString().slice(0, 5);
  return day >= 1 && day <= 5 && hhmm >= open && hhmm < close;
}

// ── Calendar Integration (iCal — universal: Google, Outlook, Apple, Yahoo, Calendly, Clio, etc.) ──

function parseIcalDate(str) {
  if (!str) return null;
  str = str.trim();
  // All-day: 20260701
  if (/^\d{8}$/.test(str)) {
    return new Date(`${str.slice(0,4)}-${str.slice(4,6)}-${str.slice(6,8)}T00:00:00`);
  }
  // Datetime: 20260701T090000Z or 20260701T090000
  const m = str.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] || ''}`;
  return new Date(iso);
}

function parseIcalEvents(ical) {
  const events = [];
  // Split on BEGIN:VEVENT, skip first chunk (header)
  const blocks = ical.split(/\r?\nBEGIN:VEVENT/);
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    // Unfold long lines (RFC 5545: continuation lines start with space/tab)
    const unfolded = block.replace(/\r?\n[ \t]/g, '');
    const get = (key) => {
      const m = unfolded.match(new RegExp(`\\n${key}(?:;[^:]*)?:([^\\r\\n]+)`, 'i'));
      return m ? m[1].trim() : '';
    };
    const summary  = get('SUMMARY');
    const startRaw = get('DTSTART');
    const endRaw   = get('DTEND') || get('DURATION'); // DURATION fallback is rare, skip for now
    const status   = get('STATUS'); // CONFIRMED, TENTATIVE, CANCELLED
    if (status === 'CANCELLED') continue;
    const start = parseIcalDate(startRaw);
    const end   = parseIcalDate(endRaw);
    if (start && end) events.push({ summary, start, end });
  }
  return events;
}

function inferStatusFromEvent(summary) {
  const s = summary.toLowerCase();
  if (/court|hearing|trial|arraignment|deposition|arbitration|mediation|docket|sentencing|plea/.test(s))
    return 'court';
  if (/vacation|out of office|ooo|pto|holiday|leave|sick|personal day|time off/.test(s))
    return 'out';
  if (/meeting|consult|client|conference|call|appointment|intake|interview/.test(s))
    return 'busy';
  // Any other calendar event during the day = with someone
  return 'busy';
}

async function fetchCalendarStatus(calendarUrl) {
  if (!calendarUrl) return null;
  try {
    const r = await fetch(calendarUrl, {
      headers: { 'User-Agent': 'IntakeAI-Calendar/1.0' },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return null;
    const ical = await r.text();
    const now  = new Date();
    const events = parseIcalEvents(ical);
    for (const ev of events) {
      if (ev.start <= now && now < ev.end) {
        const status = inferStatusFromEvent(ev.summary);
        console.log(`Calendar: active event "${ev.summary}" → status=${status}`);
        return { status, eventTitle: ev.summary };
      }
    }
    return null; // No active event right now
  } catch (e) {
    console.error('Calendar fetch error:', e.message);
    return null; // Fail open — fall back to manual status
  }
}

// ── Calendar Slot Finding ─────────────────────────────────────────────────────

// Convert "hour:min on dateStr in tz" to a UTC Date
function slotToUTC(dateStr, hourLocal, minLocal, tz) {
  const approx = new Date(`${dateStr}T${String(hourLocal).padStart(2,'0')}:${String(minLocal).padStart(2,'0')}:00Z`);
  const parts  = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(approx);
  const p      = Object.fromEntries(parts.map(x => [x.type, x.value]));
  const errMs  = ((+p.hour - hourLocal) * 60 + (+p.minute - minLocal)) * 60000;
  return new Date(approx.getTime() - errMs);
}

async function findAvailableSlots({ calendarUrl, tz = 'America/Chicago', workOpen = '09:00', workClose = '17:00', slotMins = 60, maxSlots = 4 }) {
  let busy = [];
  if (calendarUrl) {
    try {
      const r = await fetch(calendarUrl, {
        headers: { 'User-Agent': 'IntakeAI-Calendar/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (r.ok) busy = parseIcalEvents(await r.text());
    } catch (e) {
      console.error('Calendar slot fetch:', e.message);
    }
  }

  const [openH, openM]  = workOpen.split(':').map(Number);
  const [closeH, closeM] = workClose.split(':').map(Number);
  const closeTotal = closeH * 60 + closeM;
  const slotMs     = slotMins * 60_000;
  const slots      = [];
  const nowMs      = Date.now();

  for (let d = 1; d <= 14 && slots.length < maxSlots; d++) {
    const daySample = new Date(nowMs + d * 86400000);
    const dateStr   = daySample.toLocaleDateString('en-CA', { timeZone: tz }); // YYYY-MM-DD
    const dow = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(daySample);
    if (dow === 'Sat' || dow === 'Sun') continue;

    let slotMin = openH * 60 + openM;
    while (slotMin + slotMins <= closeTotal && slots.length < maxSlots) {
      const h = Math.floor(slotMin / 60);
      const m = slotMin % 60;
      const slotStart = slotToUTC(dateStr, h, m, tz);
      const slotEnd   = new Date(slotStart.getTime() + slotMs);

      if (slotStart.getTime() > nowMs + 2 * 3600_000) {
        const overlaps = busy.some(b => b.start < slotEnd && b.end > slotStart);
        if (!overlaps) {
          const label = slotStart.toLocaleString('en-US', {
            timeZone: tz, weekday: 'long', month: 'long', day: 'numeric',
            hour: 'numeric', minute: '2-digit', hour12: true,
          });
          slots.push({ label, iso: slotStart.toISOString() });
        }
      }
      slotMin += slotMins;
    }
  }
  return slots;
}

function generateIcs({ title, startIso, durationMin = 60, description = '', organizerEmail = '', attendeeEmail = '' }) {
  const fmt = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const endIso = new Date(new Date(startIso).getTime() + durationMin * 60000).toISOString();
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IntakeAI//Appointment//EN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${generateToken(16)}@intakeai`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(startIso)}`,
    `DTEND:${fmt(endIso)}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
    organizerEmail ? `ORGANIZER:mailto:${organizerEmail}` : null,
    attendeeEmail  ? `ATTENDEE;RSVP=TRUE:mailto:${attendeeEmail}` : null,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
}

// ── Practice-area classifier ─────────────────────────────────────────────────
function classifyPracticeArea(text) {
  const t = (text || '').toLowerCase();
  if (/accident|injur|personal injur|car crash|slip.?and.?fall|medical malprac|wrongful death/.test(t)) return 'personal_injury';
  if (/criminal|dui|dwi|arrest|charg|felony|misdemeanor|assault|drug|theft|robbery|murder/.test(t)) return 'criminal_defense';
  if (/divorce|custody|child support|family|domestic|adoption|marriage|spousal/.test(t)) return 'family_law';
  if (/immigrat|visa|green card|citizenship|deport|asylum/.test(t)) return 'immigration';
  if (/employ|workplace|discriminat|harass|wrongful terminat|wage|labor union/.test(t)) return 'employment';
  if (/real estate|property|title|mortgage|lease|landlord|tenant|foreclosure/.test(t)) return 'real_estate';
  if (/estate|will|trust|probate|inherit|guardian/.test(t)) return 'estate_planning';
  if (/business|contract|corporation|llc|partnership|commercial|trademark|ip|intellectual/.test(t)) return 'business_law';
  return 'general';
}

// ── Multi-factor attorney scorer ──────────────────────────────────────────────
// Specialization (0–10) + language match bonus (+4) → composite score.
// callerLang: 'en' | 'es' | etc.  Only adds language bonus for non-English callers.
function scoreAttorney(atty, practiceArea, callerLang = 'en') {
  let score = 0;

  // Specialization
  const specs = JSON.parse(atty.specializations || '[]');
  if (specs.length === 0)              score += 5;  // generalist
  else if (specs.includes(practiceArea)) score += 10; // perfect match
  else if (practiceArea === 'general') score += 5;  // caller wasn't specific
  // else score += 0                              — wrong specialty, no points

  // Language match — bonus for bilingual attorney when caller isn't English-only
  if (callerLang && callerLang !== 'en') {
    try {
      const langs = JSON.parse(atty.languages || '["en"]');
      if (langs.includes(callerLang)) score += 4;
    } catch { /* ignore bad JSON */ }
  }

  return score;
}

// ── Best-attorney picker ───────────────────────────────────────────────────────
// Filters capacity-capped and already-tried attorneys first.
// Tie-break: composite score → win rate → rotation order.
// triedIds: array of attorney IDs already dialed this call.
function pickBestAttorney(available, practiceArea, callerLang = 'en', triedIds = []) {
  // Remove attorneys already tried this call
  const untried = available.filter(a => !triedIds.includes(a.id));
  // Remove capacity-capped attorneys (daily limit reached); fall back to all untried if everyone's capped
  const today = new Date().toISOString().slice(0, 10);
  const eligible = untried.filter(a => {
    if (a.max_daily_calls == null) return true;
    if (a.daily_call_date !== today) return true; // counter hasn't been reset yet → not capped
    return (a.daily_call_count || 0) < a.max_daily_calls;
  });
  const pool = eligible.length > 0 ? eligible : untried;
  if (!pool.length) return null;

  return [...pool]
    .map(a => ({ ...a, _score: scoreAttorney(a, practiceArea, callerLang) }))
    .sort((a, b) => {
      if (b._score !== a._score) return b._score - a._score;
      // Win rate — NULL = no data yet, treated neutrally (not as 0%)
      const aRate = a.win_rate != null ? parseFloat(a.win_rate) : null;
      const bRate = b.win_rate != null ? parseFloat(b.win_rate) : null;
      if (aRate !== null && bRate !== null) return bRate - aRate;
      if (aRate !== null) return -1; // proven record beats unknown
      if (bRate !== null) return 1;
      return a.rotation_order - b.rotation_order;
    })[0];
}

// ── Returning client lookup ──────────────────────────────────────────────────
async function checkReturningClient(phone, clientToken) {
  if (!dbPool || !phone || !clientToken) return null;
  try {
    const { rows } = await dbPool.query(
      `SELECT claimed_by FROM intakeai_leads
       WHERE client_token=$1 AND phone=$2 AND claimed_by IS NOT NULL
       ORDER BY created_at DESC LIMIT 1`,
      [clientToken, phone]
    );
    return rows[0]?.claimed_by || null;
  } catch (e) {
    console.error('checkReturningClient error:', e.message);
    return null;
  }
}

// Sorts two attorneys: fewest cases first, then higher win rate.
// NULL win_rate = "not yet recorded" — treated neutrally, not as 0%.
function winRateSort(a, b) {
  const cDiff = (a.case_count || 0) - (b.case_count || 0);
  if (cDiff !== 0) return cDiff;
  const aRate = a.win_rate != null ? parseFloat(a.win_rate) : null;
  const bRate = b.win_rate != null ? parseFloat(b.win_rate) : null;
  if (aRate !== null && bRate !== null) return bRate - aRate;
  if (aRate !== null) return -1;
  if (bRate !== null) return 1;
  return a.rotation_order - b.rotation_order;
}

// ── Smart attorney matcher ───────────────────────────────────────────────────
function findSmartAttorney(session) {
  const attorneys = session.attorneys || [];
  if (!attorneys.length) return null; // No attorneys configured — go straight to intake/scheduling

  const limits = session.planLimits || PLANS.starter.limits;

  // 1. Returning client — route to their previous attorney (Elite+ only)
  if (limits.returning_client_routing && session.preferredAttyToken) {
    const preferred = attorneys.find(a => a.attorney_token === session.preferredAttyToken && a.phone);
    if (preferred) return preferred;
  }

  // 2. Smart routing — match by practice area specialization (Elite+ only)
  if (limits.smart_routing) {
    const caseArea = classifyPracticeArea(session.description || '');
    if (caseArea !== 'general') {
      const specialists = attorneys.filter(a => {
        if (!a.phone) return false;
        try { return JSON.parse(a.specializations || '[]').includes(caseArea); }
        catch { return false; }
      });
      if (specialists.length > 0) {
        specialists.sort((a, b) => winRateSort(a, b));
        return specialists[0];
      }
    }
  }

  // 3. Fallback — first attorney with a phone (all plans)
  const withPhone = attorneys.filter(a => a.phone);
  if (!withPhone.length) return FALLBACK;
  if (limits.smart_routing) withPhone.sort((a, b) => winRateSort(a, b));
  return withPhone[0];
}

async function sendCalendarInvite({ clientName, clientEmail, apptSlot, apptMatter, attorneyName, organizerEmail }) {
  if (!clientEmail || !apptSlot) return null;
  const ics = generateIcs({
    title: `Appointment: ${apptMatter || 'Legal Consultation'}`,
    startIso: apptSlot,
    durationMin: 60,
    description: `Appointment with ${attorneyName || 'your attorney'}.\nClient: ${clientName}`,
    organizerEmail: organizerEmail || FROM_EMAIL,
    attendeeEmail: clientEmail,
  });
  const attachment = [{
    content: Buffer.from(ics).toString('base64'),
    type: 'text/calendar; method=REQUEST',
    filename: 'appointment.ics',
    disposition: 'attachment',
  }];
  const slotLabel = new Date(apptSlot).toLocaleString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  });
  const html = `<div style="font-family:-apple-system,sans-serif;max-width:520px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
  <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:28px 32px">
    <div style="color:rgba(255,255,255,.8);font-size:12px;font-weight:600;letter-spacing:.5px">⚖️ INTAKEAI</div>
    <h2 style="color:#fff;margin:8px 0 4px;font-size:20px">Appointment Confirmed!</h2>
    <p style="color:rgba(255,255,255,.8);margin:0;font-size:14px">${slotLabel}</p>
  </div>
  <div style="padding:28px 32px">
    <p style="font-size:15px;color:#111827">Hi ${clientName || 'there'},</p>
    <p style="color:#374151;font-size:14px;line-height:1.6">Your appointment has been confirmed. A calendar invitation is attached — open it to add the appointment directly to your calendar.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin:20px 0">
      <tr><td style="padding:8px 0;color:#6b7280;width:100px">Date &amp; Time</td><td style="padding:8px 0;font-weight:600;color:#111827">${slotLabel}</td></tr>
      <tr><td style="padding:8px 0;color:#6b7280">Matter</td><td style="padding:8px 0;color:#111827">${apptMatter || 'Legal consultation'}</td></tr>
      ${attorneyName ? `<tr><td style="padding:8px 0;color:#6b7280">Attorney</td><td style="padding:8px 0;color:#111827">${attorneyName}</td></tr>` : ''}
    </table>
    <p style="font-size:12px;color:#9ca3af;margin-top:24px">Need to reschedule? Call our office directly. Powered by IntakeAI.</p>
  </div>
</div>`;
  await sendHtmlEmail(
    clientEmail,
    `Appointment Confirmed — ${slotLabel}`,
    html,
    `Your appointment is confirmed for ${slotLabel}. A calendar invitation is attached to this email.`,
    attachment,
  );
  return attachment;
}

// ── Attorney Status Pages ─────────────────────────────────────────────────────
app.get('/status/:token', async (req, res) => {
  if (!dbPool) return res.status(503).send('Service unavailable');
  try {
    const { rows } = await dbPool.query(
      'SELECT * FROM intakeai_attorneys WHERE attorney_token = $1', [req.params.token]
    );
    if (!rows.length) return res.status(404).send('Attorney not found');
    const a = rows[0];
    const statuses = [
      { value: 'available', label: '✅ Available',        color: '#16a34a', bg: '#f0fdf4', border: '#86efac' },
      { value: 'busy',      label: '🔴 With a Client',    color: '#dc2626', bg: '#fef2f2', border: '#fca5a5' },
      { value: 'court',     label: '⚖️ In Court',         color: '#92400e', bg: '#fffbeb', border: '#fcd34d' },
      { value: 'out',       label: '🚫 Out of Office',    color: '#6b7280', bg: '#f9fafb', border: '#d1d5db' },
    ];
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <title>My Status — IntakeAI</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f3f4f6;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
    .card{background:white;border-radius:20px;padding:32px 24px;max-width:360px;width:100%;box-shadow:0 4px 24px rgba(0,0,0,.08);text-align:center}
    .logo{font-size:13px;font-weight:600;color:#7c3aed;letter-spacing:.5px;margin-bottom:20px}
    h2{font-size:22px;font-weight:700;color:#111827;margin-bottom:4px}
    .sub{font-size:14px;color:#6b7280;margin-bottom:28px}
    .btn{display:block;width:100%;padding:18px 20px;border-radius:14px;border:2px solid transparent;
         font-size:17px;font-weight:600;cursor:pointer;margin-bottom:12px;transition:all .15s;text-align:center}
    .btn:active{transform:scale(.97)}
    .last{font-size:12px;color:#9ca3af;margin-top:16px}
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">⚖️ IntakeAI</div>
    <h2>${a.name || 'Attorney'}</h2>
    <p class="sub">Tap to update your status — callers are routed based on this</p>
    ${a.win_rate !== null && a.win_rate !== undefined ? `
    <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:12px 16px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between">
      <span style="font-size:13px;color:#6d28d9;font-weight:600">Win Rate</span>
      <span style="font-size:22px;font-weight:700;color:#7c3aed">${parseFloat(a.win_rate).toFixed(1)}%</span>
    </div>` : ''}
    ${statuses.map(s => `
    <form method="POST" action="/api/attorney/status/${req.params.token}?_method=POST">
      <button type="submit" name="status" value="${s.value}" class="btn"
        style="background:${a.status === s.value ? s.bg : 'white'};
               color:${s.color};
               border-color:${a.status === s.value ? s.border : '#e5e7eb'}">
        ${s.label}${a.status === s.value ? ' ◀ current' : ''}
      </button>
    </form>`).join('')}
    <p class="last">Last updated: ${new Date(a.last_status_at).toLocaleString()}</p>
  </div>
</body>
</html>`;
    res.type('text/html').send(html);
  } catch (e) {
    res.status(500).send('Error loading status page');
  }
});

app.post('/api/attorney/status/:token', async (req, res) => {
  const status = req.body?.status;
  if (!['available', 'busy', 'court', 'out'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    await dbPool.query(
      'UPDATE intakeai_attorneys SET status=$1, last_status_at=NOW() WHERE attorney_token=$2',
      [status, req.params.token]
    );
    res.redirect(`/status/${req.params.token}`);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/twilio-check', requireAttorneyAuth, async (req, res) => {
  const sid   = process.env.TWILIO_ACCOUNT_SID  || '';
  const token = process.env.TWILIO_AUTH_TOKEN   || '';
  const from  = process.env.TWILIO_FROM_NUMBER  || '';
  const base  = APP_URL || `${req.protocol}://${req.get('host')}`;
  res.json({
    TWILIO_ACCOUNT_SID:   sid  ? `${sid.slice(0,4)}...${sid.slice(-4)}  (${sid.length} chars)` : 'NOT SET',
    TWILIO_AUTH_TOKEN:    token ? '****...****  (set)' : 'NOT SET',
    TWILIO_FROM_NUMBER:   from ? `...${from.slice(-4)}` : 'NOT SET',
    SID_starts_with_AC:   sid.startsWith('AC'),
    status_callback_url:  `${base}/api/phone/call-status`,
  });
});

// ── Self-configure Twilio webhook — hit this once to bypass the broken UI ─────
function twilioRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const auth = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
    const postData = body ? new URLSearchParams(body).toString() : '';
    const options = {
      hostname: 'api.twilio.com',
      path,
      method,
      headers: {
        Authorization: `Basic ${auth}`,
        ...(postData ? { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(postData) } : {}),
      },
    };
    const req2 = https.request(options, r => {
      let data = '';
      r.on('data', c => data += c);
      r.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(data); } });
    });
    req2.on('error', reject);
    if (postData) req2.write(postData);
    req2.end();
  });
}

app.get('/api/ping', (req, res) => res.json({ ok: true, v: 8, ts: new Date().toISOString() }));

// Echo endpoint — Twilio POSTs here, we return what we received so we can see body/headers
app.post('/api/phone/echo', (req, res) => {
  console.log('ECHO body:', JSON.stringify(req.body));
  res.type('text/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Polly.Joanna">Echo received. Call SID: ${req.body?.CallSid || 'none'}.</Say></Response>`
  );
});

// Fetch last 5 Twilio error alerts to diagnose voice failures
app.get('/api/twilio-errors', async (req, res) => {
  if (!TWILIO_SID || !TWILIO_TOKEN) return res.status(500).json({ error: 'No Twilio creds' });
  try {
    const data = await twilioRequest('GET', `/2010-04-01/Accounts/${TWILIO_SID}/Notifications.json?PageSize=5`, null);
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Simple test endpoint — answers calls with a plain voice message to verify Twilio connectivity
app.post('/api/phone/test', (req, res) => {
  res.type('text/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Polly.Joanna">Hello. IntakeAI is connected and working. This is a test call.</Say></Response>`
  );
});

app.get('/api/setup-webhook', async (req, res) => {
  if (!TWILIO_SID || !TWILIO_TOKEN || !TWILIO_FROM) return res.status(500).json({ error: 'Twilio env vars not set' });

  const base     = process.env.APP_URL || `https://${req.get('host')}`;
  const voiceUrl = `${base}/api/phone/inbound`;
  const statusUrl = `${base}/api/phone/call-status`;

  try {
    const listData = await twilioRequest('GET', `/2010-04-01/Accounts/${TWILIO_SID}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(TWILIO_FROM)}`, null);
    const pn = listData?.incoming_phone_numbers?.[0];
    if (!pn) return res.status(404).json({ error: 'Phone number not found', from: TWILIO_FROM });

    const updated = await twilioRequest('POST', `/2010-04-01/Accounts/${TWILIO_SID}/IncomingPhoneNumbers/${pn.sid}.json`, {
      VoiceUrl: voiceUrl, VoiceMethod: 'POST',
      StatusCallback: statusUrl, StatusCallbackMethod: 'POST',
    });

    if (updated.sid) res.json({ ok: true, voiceUrl, statusUrl, number: pn.phone_number });
    else res.status(500).json({ error: 'Twilio update failed', detail: updated });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Points Twilio to the bare test endpoint so we can verify basic connectivity
app.get('/api/setup-test', async (req, res) => {
  if (!TWILIO_SID || !TWILIO_TOKEN || !TWILIO_FROM) return res.status(500).json({ error: 'Twilio env vars not set' });
  const base = process.env.APP_URL || `https://${req.get('host')}`;
  const voiceUrl = `${base}/api/phone/echo`;
  try {
    const listData = await twilioRequest('GET', `/2010-04-01/Accounts/${TWILIO_SID}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(TWILIO_FROM)}`, null);
    const pn = listData?.incoming_phone_numbers?.[0];
    if (!pn) return res.status(404).json({ error: 'Phone number not found' });
    const updated = await twilioRequest('POST', `/2010-04-01/Accounts/${TWILIO_SID}/IncomingPhoneNumbers/${pn.sid}.json`, {
      VoiceUrl: voiceUrl, VoiceMethod: 'POST',
    });
    if (updated.sid) res.json({ ok: true, voiceUrl, number: pn.phone_number });
    else res.status(500).json({ error: 'Twilio update failed', detail: updated });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Send a real test lead alert email to NOTIFY_EMAIL — verifies email is working
app.get('/api/send-test-email', async (req, res) => {
  // Direct Resend test — bypasses all silent error swallowing
  if (RESEND_KEY) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'IntakeAI <hello@myintakeai.com>',
          to: [NOTIFY_EMAIL],
          subject: 'IntakeAI Test Email',
          html: '<h2>It works!</h2><p>Your IntakeAI email alerts are working. Attorneys will now receive lead notifications.</p>',
          text: 'It works! Your IntakeAI email alerts are working.',
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(500).json({ ok: false, resend_status: r.status, error: data });
      return res.json({ ok: true, sent_to: NOTIFY_EMAIL, from: 'hello@myintakeai.com', resend_id: data.id });
    } catch (e) {
      return res.status(500).json({ ok: false, error: e.message });
    }
  }
  if (!SENDGRID_KEY && !getSmtpTransport()) return res.status(500).json({ ok: false, error: 'No email provider configured — set RESEND_API_KEY in Railway' });
  if (!NOTIFY_EMAIL) {
    return res.status(500).json({ ok: false, error: 'NOTIFY_EMAIL not set — add it to Railway environment variables' });
  }
  const testLead = {
    name: 'Jane Smith (TEST)',
    phone: '+15125550001',
    email: 'jane.smith@example.com',
    case_type: 'Personal Injury',
    description: 'Test lead — car accident on I-35, rear-ended at a red light. Looking for representation.',
    score: 82,
    urgency: 'high',
    source: 'phone',
    lead_token: 'test_' + Date.now(),
    created_at: new Date().toISOString(),
    claim_url: `${APP_URL}/claim/test`,
  };
  const atty = { attorney_token: 'owner', name: OWNER_NAME, email: NOTIFY_EMAIL };
  const { html, text } = buildLeadAlertEmail({ lead: testLead, attorney: atty, APP: APP_URL });
  try {
    await sendHtmlEmail(NOTIFY_EMAIL, '✅ IntakeAI Test — Lead Alert Email', html, text);
    res.json({ ok: true, sent_to: NOTIFY_EMAIL, from: FROM_EMAIL });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/attorney/status/:token', async (req, res) => {
  if (!dbPool) return res.json({ status: 'available' });
  try {
    const { rows } = await dbPool.query(
      'SELECT status, name FROM intakeai_attorneys WHERE attorney_token=$1', [req.params.token]
    );
    res.json(rows[0] || { status: 'available' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Attorney specializations — set which practice areas an attorney handles ──
// PUT /api/attorney/specializations/:token
// Body: { specializations: ["personal_injury", "criminal_defense"] }
// Valid values: personal_injury, criminal_defense, family_law, immigration,
//               employment, real_estate, estate_planning, business_law, general
app.put('/api/attorney/specializations/:token', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const VALID = new Set(['personal_injury','criminal_defense','family_law','immigration','employment','real_estate','estate_planning','business_law','general']);
  const raw = req.body?.specializations;
  if (!Array.isArray(raw)) return res.status(400).json({ error: 'specializations must be an array' });
  const filtered = raw.filter(s => VALID.has(s));
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_attorneys SET specializations=$1 WHERE attorney_token=$2 AND client_token=$3 RETURNING id, name, specializations`,
      [JSON.stringify(filtered), req.params.token, req.attorney.client_token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Attorney not found' });
    res.json({ ok: true, specializations: filtered, name: rows[0].name });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Attorney win rate — percentage of cases won, used as a routing tiebreaker ─
// PUT /api/firm/attorneys/:token/win-rate
// Body: { win_rate: 78.5 }   — number 0–100, up to 2 decimal places
// Send { win_rate: null } or omit to clear.
app.put('/api/firm/attorneys/:token/win-rate', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const raw = req.body?.win_rate;
  if (raw === null || raw === undefined || raw === '') {
    try {
      const { rows } = await dbPool.query(
        `UPDATE intakeai_attorneys SET win_rate=NULL WHERE attorney_token=$1 AND client_token=$2 RETURNING name`,
        [req.params.token, req.attorney.client_token]
      );
      if (!rows.length) return res.status(404).json({ error: 'Attorney not found' });
      return res.json({ ok: true, win_rate: null, name: rows[0].name });
    } catch (e) { return res.status(500).json({ error: e.message }); }
  }
  const rate = parseFloat(raw);
  if (isNaN(rate) || rate < 0 || rate > 100) {
    return res.status(400).json({ error: 'win_rate must be a number between 0 and 100' });
  }
  try {
    const rounded = Math.round(rate * 100) / 100;
    const { rows } = await dbPool.query(
      `UPDATE intakeai_attorneys SET win_rate=$1 WHERE attorney_token=$2 AND client_token=$3 RETURNING name, win_rate`,
      [rounded, req.params.token, req.attorney.client_token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Attorney not found' });
    res.json({ ok: true, win_rate: parseFloat(rows[0].win_rate), name: rows[0].name });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Attorney capacity & language settings ─────────────────────────────────────
// PUT /api/firm/attorneys/:token/settings
// Body: { max_daily_calls: 8, max_concurrent_leads: 20, languages: ["en","es"] }
// max_daily_calls: integer or null (unlimited). languages: array of IETF language tags.
// max_concurrent_leads: integer or null (unlimited).
app.put('/api/firm/attorneys/:token/settings', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { max_daily_calls, languages, max_concurrent_leads } = req.body || {};
  const updates = [];
  const params  = [];

  if (max_daily_calls !== undefined) {
    if (max_daily_calls === null) {
      updates.push(`max_daily_calls=NULL`);
    } else {
      const cap = parseInt(max_daily_calls, 10);
      if (isNaN(cap) || cap < 1) return res.status(400).json({ error: 'max_daily_calls must be a positive integer or null' });
      params.push(cap);
      updates.push(`max_daily_calls=$${params.length}`);
    }
  }

  if (languages !== undefined) {
    if (!Array.isArray(languages)) return res.status(400).json({ error: 'languages must be an array' });
    const VALID_LANGS = new Set(['en','es','fr','pt','zh','ko','vi','ar','ru','pl','de','it','ja','tl','hi']);
    const filtered = languages.filter(l => VALID_LANGS.has(l));
    if (!filtered.includes('en')) filtered.unshift('en'); // always include English
    params.push(JSON.stringify(filtered));
    updates.push(`languages=$${params.length}`);
  }

  if (max_concurrent_leads !== undefined) {
    if (max_concurrent_leads === null || max_concurrent_leads === '') {
      updates.push(`max_concurrent_leads=NULL`);
    } else {
      const cap = parseInt(max_concurrent_leads, 10);
      if (isNaN(cap) || cap < 1) return res.status(400).json({ error: 'max_concurrent_leads must be a positive integer or null' });
      params.push(cap);
      updates.push(`max_concurrent_leads=$${params.length}`);
    }
  }

  if (!updates.length) return res.status(400).json({ error: 'No valid fields provided' });

  params.push(req.params.token, req.attorney.client_token);
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_attorneys SET ${updates.join(',')} WHERE attorney_token=$${params.length - 1} AND client_token=$${params.length} RETURNING name, max_daily_calls, max_concurrent_leads, languages`,
      params
    );
    if (!rows.length) return res.status(404).json({ error: 'Attorney not found' });
    res.json({
      ok: true,
      name: rows[0].name,
      max_daily_calls: rows[0].max_daily_calls,
      max_concurrent_leads: rows[0].max_concurrent_leads,
      languages: JSON.parse(rows[0].languages || '["en"]'),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Data migration import ─────────────────────────────────────────────────────
// POST /api/firm/import
// Accepts whatever a firm brings — maps known fields, stores unknowns in import_meta.
// type: 'clients' | 'cases' | 'attorneys'
// After importing cases, win_rate is auto-recalculated from outcome data.
//
// Field aliases accepted (case-insensitive):
//   clients: name/full_name, phone/mobile/cell, email, address, dob/date_of_birth,
//            case_type/matter_type/matter, referred_by/referral/referral_source, notes
//   cases:   attorney/attorney_name/atty, case_number/number/case_no, practice_area/area/type,
//            outcome/result/verdict, fee/fee_amount/amount, court/court_name,
//            opposing/opposing_counsel/defense_counsel, filed_date/filed/open_date,
//            closed_date/closed/close_date, year, title/case_title, client/client_name, summary/notes
//   attorneys: name, email, phone/mobile, bar_number/bar/license_number, years/years_experience,
//              specializations/practice_areas, bio, languages, win_rate

const FIELD_ALIASES = {
  clients: {
    name: ['name','full_name','client_name','first_last'],
    phone: ['phone','mobile','cell','phone_number','contact_phone'],
    email: ['email','email_address','contact_email'],
    address: ['address','mailing_address','street_address'],
    date_of_birth: ['dob','date_of_birth','birthdate','birth_date'],
    case_type: ['case_type','matter_type','matter','legal_matter','case_category'],
    practice_area: ['practice_area','area','area_of_law'],
    referred_by: ['referred_by','referral','referral_source','referred_from'],
    notes: ['notes','memo','comments','description'],
  },
  cases: {
    attorney_name: ['attorney','attorney_name','atty','handled_by','assigned_to','lawyer'],
    case_number: ['case_number','number','case_no','file_number','docket_number','matter_number'],
    practice_area: ['practice_area','area','type','case_type','matter_type'],
    outcome: ['outcome','result','verdict','resolution','disposition'],
    fee_amount: ['fee','fee_amount','amount','fees_earned','total_fees'],
    court_name: ['court','court_name','jurisdiction','venue'],
    opposing_counsel: ['opposing','opposing_counsel','defense_counsel','plaintiff_counsel','adverse_counsel'],
    filed_date: ['filed_date','filed','open_date','date_opened','start_date'],
    closed_date: ['closed_date','closed','close_date','date_closed','end_date'],
    year: ['year','case_year'],
    title: ['title','case_title','matter_name','caption'],
    client_name: ['client','client_name','client_full_name'],
    summary: ['summary','notes','memo','description'],
  },
  attorneys: {
    name: ['name','full_name','attorney_name'],
    email: ['email','email_address'],
    phone: ['phone','mobile','cell','direct_phone'],
    bar_number: ['bar_number','bar','license_number','bar_id'],
    years_experience: ['years','years_experience','years_in_practice'],
    specializations: ['specializations','practice_areas','areas','specialties'],
    bio: ['bio','biography','summary','profile'],
    languages: ['languages','spoken_languages'],
    win_rate: ['win_rate','win_percentage','success_rate'],
  },
};

function resolveField(record, aliases) {
  const lowerRecord = {};
  for (const [k, v] of Object.entries(record)) lowerRecord[k.toLowerCase().replace(/\s+/g, '_')] = v;
  for (const alias of aliases) {
    if (lowerRecord[alias] !== undefined && lowerRecord[alias] !== null && lowerRecord[alias] !== '') {
      return lowerRecord[alias];
    }
  }
  return undefined;
}

function extractKnownFields(record, type) {
  const aliases = FIELD_ALIASES[type] || {};
  const known = {};
  const lowerRecord = {};
  for (const [k, v] of Object.entries(record)) lowerRecord[k.toLowerCase().replace(/\s+/g, '_')] = v;

  for (const [field, fieldAliases] of Object.entries(aliases)) {
    const val = resolveField(record, fieldAliases);
    if (val !== undefined) known[field] = val;
  }

  // Whatever wasn't mapped goes into import_meta
  const usedKeys = new Set();
  for (const fieldAliases of Object.values(aliases)) {
    for (const a of fieldAliases) usedKeys.add(a);
  }
  const meta = {};
  for (const [k, v] of Object.entries(lowerRecord)) {
    if (!usedKeys.has(k)) meta[k] = v;
  }

  return { known, meta };
}

// Recalculate win_rate for an attorney from their case history in the DB
async function recalcWinRate(clientToken, attorneyToken) {
  if (!dbPool) return;
  try {
    const { rows } = await dbPool.query(
      `SELECT outcome FROM intakeai_attorney_cases WHERE client_token=$1 AND attorney_token=$2 AND outcome IS NOT NULL`,
      [clientToken, attorneyToken]
    );
    if (!rows.length) return;
    const WON = new Set(['won','win','verdict - plaintiff','verdict for plaintiff','judgment for plaintiff','judgment - plaintiff','not guilty','acquitted','acquittal','settled','settlement','favorable','favorable verdict','success','charges dismissed','dismissed with prejudice','case dismissed']);
    const total = rows.length;
    const wins  = rows.filter(r => WON.has((r.outcome || '').toLowerCase().trim())).length;
    const rate  = Math.round((wins / total) * 10000) / 100; // 2 decimal places
    await dbPool.query(
      `UPDATE intakeai_attorneys SET win_rate=$1 WHERE attorney_token=$2 AND client_token=$3`,
      [rate, attorneyToken, clientToken]
    );
    console.log(`Migration: win_rate recalc ${attorneyToken} → ${wins}/${total} = ${rate}%`);
  } catch (e) {
    console.error('recalcWinRate error:', e.message);
  }
}

app.post('/api/firm/import', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { type, records } = req.body || {};
  if (!['clients','cases','attorneys'].includes(type)) {
    return res.status(400).json({ error: 'type must be clients, cases, or attorneys' });
  }
  if (!Array.isArray(records) || !records.length) {
    return res.status(400).json({ error: 'records must be a non-empty array' });
  }

  const clientToken = req.attorney.client_token;
  const results = { imported: 0, skipped: 0, errors: [] };

  for (const raw of records.slice(0, 2000)) { // cap at 2000 per call
    try {
      const { known, meta } = extractKnownFields(raw, type);

      if (type === 'clients') {
        if (!known.name && !known.phone && !known.email) { results.skipped++; continue; }
        const pa = known.practice_area || classifyPracticeArea(known.case_type || known.notes || '');
        await dbPool.query(
          `INSERT INTO intakeai_migrated_clients
             (client_token, name, phone, email, address, date_of_birth, case_type, practice_area, referred_by, notes, import_meta)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [clientToken, known.name||null, known.phone||null, known.email||null, known.address||null,
           known.date_of_birth||null, known.case_type||null, pa||null,
           known.referred_by||null, known.notes||null, JSON.stringify(meta)]
        );
        results.imported++;

      } else if (type === 'cases') {
        // Match to an attorney by name if possible
        let attyToken = null;
        if (known.attorney_name) {
          const { rows: matchedAttys } = await dbPool.query(
            `SELECT attorney_token FROM intakeai_attorneys WHERE client_token=$1 AND LOWER(name) LIKE LOWER($2) LIMIT 1`,
            [clientToken, `%${known.attorney_name}%`]
          );
          attyToken = matchedAttys[0]?.attorney_token || null;
        }
        const pa = known.practice_area || classifyPracticeArea(known.title || known.summary || '');
        const yearVal = known.year
          ? parseInt(known.year, 10)
          : (known.filed_date ? new Date(known.filed_date).getFullYear() : null);

        await dbPool.query(
          `INSERT INTO intakeai_attorney_cases
             (attorney_token, client_token, case_number, title, client_name, practice_area,
              outcome, fee_amount, court_name, opposing_counsel, filed_date, closed_date, year, summary, import_meta)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [attyToken||'', clientToken, known.case_number||null, known.title||null, known.client_name||null,
           pa||null, known.outcome||null,
           known.fee_amount ? parseFloat(String(known.fee_amount).replace(/[$,]/g,'')) : null,
           known.court_name||null, known.opposing_counsel||null,
           known.filed_date||null, known.closed_date||null,
           yearVal||null, known.summary||null, JSON.stringify(meta)]
        );
        results.imported++;

        // Recalculate win rate and schedule vulnerability analysis (fire-and-forget)
        if (attyToken) recalcWinRate(clientToken, attyToken).catch(() => {});
        if (ANTHROPIC_KEY && known.outcome) {
          // Slight stagger so batch imports don't hammer the API simultaneously
          const stagger = results.imported * 3000;
          setTimeout(async () => {
            try {
              const { rows: newCase } = await dbPool.query(
                `SELECT * FROM intakeai_attorney_cases WHERE client_token=$1 AND case_number=$2 ORDER BY id DESC LIMIT 1`,
                [clientToken, known.case_number || '']
              );
              if (!newCase.length) return;
              const analysis = await analyzeCaseVulnerabilities(newCase[0]);
              await dbPool.query(
                `UPDATE intakeai_attorney_cases SET vulnerability_analysis=$1, analyzed_at=NOW(), analysis_risk_level=$2 WHERE id=$3`,
                [JSON.stringify(analysis), analysis.risk_level || null, newCase[0].id]
              );
              console.log(`Case audit auto: ${newCase[0].id} [${analysis.risk_level}] — ${newCase[0].title || newCase[0].case_number}`);
            } catch (e) { console.error('Case auto-analyze error:', e.message); }
          }, stagger);
        }

      } else if (type === 'attorneys') {
        if (!known.name) { results.skipped++; continue; }
        // Check if this attorney already exists in the firm by name or email
        const { rows: existing } = await dbPool.query(
          `SELECT attorney_token FROM intakeai_attorneys WHERE client_token=$1 AND (LOWER(name)=LOWER($2) OR (email IS NOT NULL AND LOWER(email)=LOWER($3))) LIMIT 1`,
          [clientToken, known.name, known.email || '']
        );
        const specs = Array.isArray(known.specializations) ? known.specializations
          : (known.specializations ? known.specializations.split(/[,;|]/).map(s => s.trim()).filter(Boolean) : []);
        const langs = Array.isArray(known.languages) ? known.languages
          : (known.languages ? known.languages.split(/[,;|]/).map(l => l.trim()).filter(Boolean) : ['en']);

        if (existing.length) {
          // Update existing attorney with imported data
          await dbPool.query(
            `UPDATE intakeai_attorneys SET
               bar_number=COALESCE($1, bar_number),
               years_experience=COALESCE($2, years_experience),
               bio=COALESCE(NULLIF($3,''), bio),
               specializations=CASE WHEN $4!='[]' THEN $4 ELSE specializations END,
               languages=CASE WHEN $5!='["en"]' THEN $5 ELSE languages END,
               import_meta=import_meta || $6::jsonb
             WHERE attorney_token=$7`,
            [known.bar_number||null, known.years_experience?parseInt(known.years_experience,10):null,
             known.bio||'', JSON.stringify(specs), JSON.stringify(langs.length ? langs : ['en']),
             JSON.stringify(meta), existing[0].attorney_token]
          );
          if (known.win_rate != null) {
            await dbPool.query(
              `UPDATE intakeai_attorneys SET win_rate=$1 WHERE attorney_token=$2`,
              [parseFloat(known.win_rate), existing[0].attorney_token]
            );
          }
        } else {
          // Insert new attorney record
          const attyToken = generateToken(16);
          await dbPool.query(
            `INSERT INTO intakeai_attorneys
               (attorney_token, client_token, name, email, phone, bar_number, years_experience,
                bio, specializations, languages, win_rate, rotation_order, status, import_meta)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
               (SELECT COALESCE(MAX(rotation_order),0)+10 FROM intakeai_attorneys WHERE client_token=$2),
               'available', $12)`,
            [attyToken, clientToken, known.name, known.email||null, known.phone||null,
             known.bar_number||null, known.years_experience?parseInt(known.years_experience,10):null,
             known.bio||null, JSON.stringify(specs), JSON.stringify(langs.length ? langs : ['en']),
             known.win_rate!=null ? parseFloat(known.win_rate) : null, JSON.stringify(meta)]
          );
        }
        results.imported++;
      }
    } catch (e) {
      results.errors.push({ record: raw, error: e.message });
    }
  }

  console.log(`Migration [${type}]: ${results.imported} imported, ${results.skipped} skipped, ${results.errors.length} errors (firm=${clientToken})`);
  res.json({ ok: true, type, ...results });
});

// GET /api/firm/import/cases — list imported case history with win/loss summary
app.get('/api/firm/import/cases', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT c.*, a.name AS attorney_name
       FROM intakeai_attorney_cases c
       LEFT JOIN intakeai_attorneys a ON a.attorney_token = c.attorney_token
       WHERE c.client_token=$1
       ORDER BY c.closed_date DESC NULLS LAST, c.created_at DESC
       LIMIT 500`,
      [req.attorney.client_token]
    );
    const WON = new Set(['won','win','verdict - plaintiff','verdict for plaintiff','judgment for plaintiff','judgment - plaintiff','not guilty','acquitted','acquittal','settled','settlement','favorable','favorable verdict','success','charges dismissed','dismissed with prejudice','case dismissed']);
    const summary = {
      total: rows.length,
      won: rows.filter(r => WON.has((r.outcome||'').toLowerCase())).length,
      lost: rows.filter(r => /lost|loss|unfavorable|defendant|dismissed/.test((r.outcome||'').toLowerCase())).length,
      other: 0,
    };
    summary.other = summary.total - summary.won - summary.lost;
    res.json({ cases: rows, summary });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Case vulnerability analysis ───────────────────────────────────────────────
// Uses Claude Sonnet to dissect each closed case and surface what was missed.
// Thinks like a legal malpractice reviewer going through a closed file.

const CASE_AUDIT_PROMPT = `You are a senior legal malpractice attorney and case strategist conducting a closed-file audit. Your job is to dissect a completed case and identify every vulnerability, missed opportunity, and overlooked angle — the things that were not caught the first time through.

You are not here to compliment what was done well. You are here to find the gaps.

Analyze the case facts provided and return a JSON object with EXACTLY this structure:

{
  "risk_level": "high" | "medium" | "low",
  "risk_summary": "One sentence: the single most important thing that was missed or left exposed.",
  "missed_arguments": [
    { "argument": "...", "impact": "high|medium|low", "why_missed": "..." }
  ],
  "procedural_gaps": [
    { "issue": "...", "stage": "pre-trial|trial|post-trial|settlement", "consequence": "..." }
  ],
  "evidence_not_gathered": [
    { "evidence": "...", "how_to_obtain": "...", "value": "..." }
  ],
  "strategic_mistakes": [
    { "mistake": "...", "better_approach": "..." }
  ],
  "opposing_counsel_vulnerabilities": [
    "..."
  ],
  "settlement_assessment": {
    "verdict": "too_low|fair|too_high|not_applicable",
    "reasoning": "...",
    "estimated_true_value": "..."
  },
  "constitutional_issues": [...],
  "watch_for_next_time": [
    "..."
  ],
  "one_thing_that_could_have_changed_everything": "..."
}

Rules:
- Be brutally honest. If the case was handled poorly, say so directly.
- For criminal defense: always check 4th Amendment (search/seizure), 5th Amendment (statements), 6th Amendment (right to counsel), ineffective assistance, suppression motions, Brady violations.
- For personal injury: check all liable parties (not just the obvious one), insurance policy limits, subrogation rights, liens, future medical costs, loss of consortium claims.
- For family law: check hidden assets, pension/retirement division, business valuations, parental alienation documentation, jurisdictional issues.
- For employment: check EEOC filing deadlines, class action potential, individual vs class relief, retaliation claims stacked on top.
- For real estate: check title chain, easements, zoning violations, undisclosed defects, surveyor errors.
- Cite specific legal standards, statutes, or case law where relevant.
- Return ONLY valid JSON. No markdown, no commentary outside the JSON object.`;

async function analyzeCaseVulnerabilities(caseRecord) {
  if (!ANTHROPIC_KEY) throw new Error('ANTHROPIC_API_KEY not configured');

  const caseDesc = [
    caseRecord.title         ? `Case: ${caseRecord.title}` : null,
    caseRecord.case_number   ? `Case Number: ${caseRecord.case_number}` : null,
    caseRecord.practice_area ? `Practice Area: ${caseRecord.practice_area}` : null,
    caseRecord.client_name   ? `Client: ${caseRecord.client_name}` : null,
    caseRecord.outcome       ? `Outcome: ${caseRecord.outcome}` : null,
    caseRecord.court_name    ? `Court: ${caseRecord.court_name}` : null,
    caseRecord.filed_date    ? `Filed: ${caseRecord.filed_date}` : null,
    caseRecord.closed_date   ? `Closed: ${caseRecord.closed_date}` : null,
    caseRecord.fee_amount    ? `Fees: $${caseRecord.fee_amount}` : null,
    caseRecord.opposing_counsel ? `Opposing Counsel: ${caseRecord.opposing_counsel}` : null,
    caseRecord.summary       ? `Summary/Notes: ${caseRecord.summary}` : null,
    caseRecord.import_meta && Object.keys(caseRecord.import_meta).length
      ? `Additional Details: ${JSON.stringify(caseRecord.import_meta)}` : null,
  ].filter(Boolean).join('\n');

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-5',
      max_tokens: 2000,
      system: CASE_AUDIT_PROMPT,
      messages: [{ role: 'user', content: `Audit this closed case:\n\n${caseDesc}` }],
    }),
  });
  if (!r.ok) throw new Error(`Claude API error: ${r.status}`);
  const data = await r.json();
  const raw = data.content?.[0]?.text || '{}';
  // Strip any markdown fences if the model wraps the JSON
  const clean = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  return JSON.parse(clean);
}

// Migrate schema for vulnerability analysis columns (idempotent)
async function ensureAnalysisColumns() {
  if (!dbPool) return;
  await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS vulnerability_analysis JSONB DEFAULT NULL`);
  await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS analyzed_at TIMESTAMPTZ DEFAULT NULL`);
  await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS analysis_risk_level TEXT DEFAULT NULL`);
  // Active / ongoing case support
  await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS case_status TEXT DEFAULT 'closed'`);
  await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS facts TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()`);
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_case_gather_items (
      id           SERIAL PRIMARY KEY,
      case_id      INTEGER NOT NULL REFERENCES intakeai_attorney_cases(id) ON DELETE CASCADE,
      item         TEXT NOT NULL,
      category     TEXT DEFAULT 'evidence',
      priority     TEXT DEFAULT 'medium',
      gathered     BOOLEAN DEFAULT FALSE,
      gathered_at  TIMESTAMPTZ,
      notes        TEXT,
      ai_suggested BOOLEAN DEFAULT FALSE,
      created_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

// AI prompt for predicting what to gather on an active case
const GATHER_PREDICT_PROMPT = `You are a senior trial attorney reviewing an active case file mid-investigation. Your job is to identify everything that still needs to be gathered before this case can be resolved — evidence, witnesses, documents, expert witnesses, records, depositions, subpoenas, digital evidence, financial records, medical records, etc.

Think offensively AND defensively: what does the client need? What will opposing counsel attack? What gaps exist? What will a judge or jury need to see?

Return a JSON array ONLY — no markdown, no commentary:
[
  {
    "item": "Name of the thing to gather — be specific",
    "category": "evidence|witness|document|expert|medical|financial|digital|court_record|deposition",
    "priority": "high|medium|low",
    "why": "One sentence explaining why this matters to the case"
  }
]

Rules:
- For criminal defense: always check for Brady/Giglio material, police body cam, CAD logs, 911 recordings, lab chain of custody, cell tower data, witness inconsistencies.
- For personal injury: check all potentially liable parties, all insurance policies, black box data, medical records from every provider, future medical cost projections, lost wage documentation.
- For family law: check financial disclosures, retirement accounts, business valuations, text/social media evidence, school records, parenting evaluator.
- For employment: check personnel file, emails/Slack logs, HR complaints, comparator employee data, EEOC charge deadlines.
- Be specific — "ELD logs from Smith Transport fleet management system" is better than "trucking records".
- Prioritize: mark HIGH anything that has a deadline risk or could be destroyed/lost.`;

async function predictGatherItems(caseRecord) {
  if (!ANTHROPIC_KEY) throw new Error('ANTHROPIC_API_KEY not configured');

  const caseDesc = [
    caseRecord.title         && `Case: ${caseRecord.title}`,
    caseRecord.case_number   && `Case Number: ${caseRecord.case_number}`,
    caseRecord.practice_area && `Practice Area: ${caseRecord.practice_area}`,
    caseRecord.client_name   && `Client: ${caseRecord.client_name}`,
    caseRecord.court_name    && `Court: ${caseRecord.court_name}`,
    caseRecord.opposing_counsel && `Opposing Counsel: ${caseRecord.opposing_counsel}`,
    caseRecord.filed_date    && `Filed: ${caseRecord.filed_date}`,
    caseRecord.summary       && `Summary: ${caseRecord.summary}`,
    caseRecord.facts         && `Known Facts: ${caseRecord.facts}`,
    caseRecord.import_meta && Object.keys(caseRecord.import_meta).length > 0
      && `Additional Info: ${JSON.stringify(caseRecord.import_meta)}`,
  ].filter(Boolean).join('\n');

  const resp = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 1500,
    system: GATHER_PREDICT_PROMPT,
    messages: [{ role: 'user', content: `Active case file:\n\n${caseDesc}\n\nWhat needs to be gathered?` }],
  });

  const raw = resp.content[0]?.text || '[]';
  const clean = raw.replace(/^```(?:json)?\n?/,'').replace(/\n?```$/,'').trim();
  return JSON.parse(clean);
}

// ── Active case CRUD ──────────────────────────────────────────────────────────

// POST /api/firm/cases — create a new (possibly ongoing) case manually
app.post('/api/firm/cases', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const {
    title, case_number, practice_area, client_name, court_name, opposing_counsel,
    filed_date, facts, summary, case_status = 'ongoing', attorney_token,
  } = req.body || {};
  if (!title && !case_number) return res.status(400).json({ error: 'title or case_number required' });
  try {
    const attyToken = attorney_token || req.attorney.attorney_token;
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_attorney_cases
         (attorney_token, client_token, title, case_number, practice_area, client_name,
          court_name, opposing_counsel, filed_date, facts, summary, case_status, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
       RETURNING *`,
      [attyToken, req.attorney.client_token, title, case_number,
       practice_area || classifyPracticeArea(`${title||''} ${facts||''} ${summary||''}`),
       client_name, court_name, opposing_counsel,
       filed_date || null, facts, summary, case_status]
    );
    res.json({ case: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/firm/cases/active — list ongoing cases with gather item counts
app.get('/api/firm/cases/active', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT c.*,
              a.name AS attorney_name,
              COUNT(g.id)                     AS gather_total,
              SUM(CASE WHEN g.gathered THEN 1 ELSE 0 END) AS gather_done,
              SUM(CASE WHEN NOT g.gathered AND g.priority='high' THEN 1 ELSE 0 END) AS gather_high_pending
       FROM intakeai_attorney_cases c
       LEFT JOIN intakeai_attorneys a ON a.attorney_token = c.attorney_token
       LEFT JOIN intakeai_case_gather_items g ON g.case_id = c.id
       WHERE c.client_token=$1 AND c.case_status='ongoing'
       GROUP BY c.id, a.name
       ORDER BY c.updated_at DESC NULLS LAST`,
      [req.attorney.client_token]
    );
    res.json({ cases: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/firm/cases/:id/gather — get gather list for a case
app.get('/api/firm/cases/:id/gather', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows: [c] } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_cases WHERE id=$1 AND client_token=$2`,
      [req.params.id, req.attorney.client_token]
    );
    if (!c) return res.status(404).json({ error: 'Case not found' });
    const { rows: items } = await dbPool.query(
      `SELECT * FROM intakeai_case_gather_items WHERE case_id=$1
       ORDER BY gathered ASC,
         CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
         created_at ASC`,
      [c.id]
    );
    res.json({ case: c, items });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/firm/cases/:id — update case details
app.patch('/api/firm/cases/:id', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const allowed = ['title','case_number','practice_area','client_name','court_name',
                   'opposing_counsel','filed_date','closed_date','facts','summary',
                   'case_status','outcome'];
  const sets = []; const vals = [];
  for (const k of allowed) {
    if (req.body[k] !== undefined) { sets.push(`${k}=$${vals.length+1}`); vals.push(req.body[k]); }
  }
  if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
  vals.push(req.params.id, req.attorney.client_token);
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_attorney_cases SET ${sets.join(',')}, updated_at=NOW()
       WHERE id=$${vals.length-1} AND client_token=$${vals.length} RETURNING *`,
      vals
    );
    if (!rows.length) return res.status(404).json({ error: 'Case not found' });
    res.json({ case: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/cases/:id/gather — add a gather item manually
app.post('/api/firm/cases/:id/gather', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { item, category = 'evidence', priority = 'medium', notes } = req.body || {};
  if (!item) return res.status(400).json({ error: 'item required' });
  try {
    const { rows: [c] } = await dbPool.query(
      `SELECT id FROM intakeai_attorney_cases WHERE id=$1 AND client_token=$2`,
      [req.params.id, req.attorney.client_token]
    );
    if (!c) return res.status(404).json({ error: 'Case not found' });
    const { rows: [g] } = await dbPool.query(
      `INSERT INTO intakeai_case_gather_items (case_id, item, category, priority, notes)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [c.id, item, category, priority, notes || null]
    );
    res.json({ item: g });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/firm/gather/:itemId — toggle gathered / update notes
app.patch('/api/firm/gather/:itemId', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { gathered, notes, priority } = req.body || {};
  try {
    const sets = []; const vals = [];
    if (gathered !== undefined) {
      sets.push(`gathered=$${vals.length+1}`, `gathered_at=${gathered ? 'NOW()' : 'NULL'}`);
      vals.push(gathered);
    }
    if (notes !== undefined)    { sets.push(`notes=$${vals.length+1}`);    vals.push(notes); }
    if (priority !== undefined) { sets.push(`priority=$${vals.length+1}`); vals.push(priority); }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(req.params.itemId);
    // Verify ownership via join
    const { rows } = await dbPool.query(
      `UPDATE intakeai_case_gather_items g SET ${sets.join(',')}
       FROM intakeai_attorney_cases c
       WHERE g.id=$${vals.length} AND g.case_id=c.id AND c.client_token=$${vals.length+1}
       RETURNING g.*`,
      [...vals, req.attorney.client_token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Item not found' });
    res.json({ item: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/firm/gather/:itemId
app.delete('/api/firm/gather/:itemId', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    await dbPool.query(
      `DELETE FROM intakeai_case_gather_items g USING intakeai_attorney_cases c
       WHERE g.id=$1 AND g.case_id=c.id AND c.client_token=$2`,
      [req.params.itemId, req.attorney.client_token]
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/cases/:id/predict-gather — AI predicts what to gather
app.post('/api/firm/cases/:id/predict-gather', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  if (!ANTHROPIC_KEY) return res.status(503).json({ error: 'AI not configured' });
  try {
    const { rows: [c] } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_cases WHERE id=$1 AND client_token=$2`,
      [req.params.id, req.attorney.client_token]
    );
    if (!c) return res.status(404).json({ error: 'Case not found' });

    const predictions = await predictGatherItems(c);

    // Bulk-insert as ai_suggested items (skip exact text duplicates)
    const { rows: existing } = await dbPool.query(
      `SELECT LOWER(item) AS item FROM intakeai_case_gather_items WHERE case_id=$1`, [c.id]
    );
    const existingSet = new Set(existing.map(r => r.item));
    const newItems = predictions.filter(p => !existingSet.has(p.item.toLowerCase()));

    for (const p of newItems) {
      await dbPool.query(
        `INSERT INTO intakeai_case_gather_items (case_id, item, category, priority, notes, ai_suggested)
         VALUES ($1,$2,$3,$4,$5,TRUE)`,
        [c.id, p.item, p.category || 'evidence', p.priority || 'medium', p.why || null]
      );
    }

    await dbPool.query(`UPDATE intakeai_attorney_cases SET updated_at=NOW() WHERE id=$1`, [c.id]);
    res.json({ added: newItems.length, skipped: predictions.length - newItems.length, predictions });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/cases/:id/analyze — analyze one case on demand
app.post('/api/firm/cases/:id/analyze', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  if (!ANTHROPIC_KEY) return res.status(503).json({ error: 'AI analysis not configured — set ANTHROPIC_API_KEY' });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_cases WHERE id=$1 AND client_token=$2`,
      [req.params.id, req.attorney.client_token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Case not found' });
    const caseRec = rows[0];

    console.log(`Case audit: analyzing case ${caseRec.id} — ${caseRec.title || caseRec.case_number}`);
    const analysis = await analyzeCaseVulnerabilities(caseRec);

    await dbPool.query(
      `UPDATE intakeai_attorney_cases
       SET vulnerability_analysis=$1, analyzed_at=NOW(), analysis_risk_level=$2
       WHERE id=$3`,
      [JSON.stringify(analysis), analysis.risk_level || null, caseRec.id]
    );

    res.json({ ok: true, case_id: caseRec.id, analysis });
  } catch (e) {
    console.error('Case analyze error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// POST /api/firm/cases/analyze-batch — analyze up to 10 unanalyzed cases, rate-limited
// Returns immediately with a job count; analysis runs in background.
app.post('/api/firm/cases/analyze-batch', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  if (!ANTHROPIC_KEY) return res.status(503).json({ error: 'AI analysis not configured' });

  const limit = Math.min(parseInt(req.body?.limit || '10', 10), 25);
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_cases
       WHERE client_token=$1 AND analyzed_at IS NULL AND outcome IS NOT NULL
       ORDER BY closed_date DESC NULLS LAST
       LIMIT $2`,
      [req.attorney.client_token, limit]
    );
    if (!rows.length) return res.json({ ok: true, queued: 0, message: 'All cases already analyzed' });

    res.json({ ok: true, queued: rows.length, message: `Analyzing ${rows.length} case(s) in background` });

    // Process in background with 2-second delay between each to avoid rate limits
    (async () => {
      for (const caseRec of rows) {
        try {
          console.log(`Case audit batch: ${caseRec.id} — ${caseRec.title || caseRec.case_number}`);
          const analysis = await analyzeCaseVulnerabilities(caseRec);
          await dbPool.query(
            `UPDATE intakeai_attorney_cases
             SET vulnerability_analysis=$1, analyzed_at=NOW(), analysis_risk_level=$2
             WHERE id=$3`,
            [JSON.stringify(analysis), analysis.risk_level || null, caseRec.id]
          );
          await new Promise(r => setTimeout(r, 2000)); // 2s gap between calls
        } catch (e) {
          console.error(`Case audit batch error (id=${caseRec.id}):`, e.message);
        }
      }
      console.log(`Case audit batch complete: ${rows.length} cases processed`);
    })();
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

// GET /api/firm/cases/vulnerabilities — list cases sorted by risk level
app.get('/api/firm/cases/vulnerabilities', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT c.id, c.title, c.case_number, c.practice_area, c.outcome,
              c.client_name, c.closed_date, c.analysis_risk_level,
              c.analyzed_at, c.vulnerability_analysis,
              a.name AS attorney_name
       FROM intakeai_attorney_cases c
       LEFT JOIN intakeai_attorneys a ON a.attorney_token = c.attorney_token
       WHERE c.client_token=$1 AND c.analyzed_at IS NOT NULL
       ORDER BY
         CASE c.analysis_risk_level WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END,
         c.closed_date DESC NULLS LAST`,
      [req.attorney.client_token]
    );
    const counts = { high: 0, medium: 0, low: 0, unanalyzed: 0 };
    for (const r of rows) counts[r.analysis_risk_level] = (counts[r.analysis_risk_level] || 0) + 1;

    // Count unanalyzed
    const { rows: [{ c }] } = await dbPool.query(
      `SELECT COUNT(*) AS c FROM intakeai_attorney_cases WHERE client_token=$1 AND analyzed_at IS NULL`,
      [req.attorney.client_token]
    );
    counts.unanalyzed = parseInt(c, 10);

    res.json({ cases: rows, counts });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Phone Intake ──────────────────────────────────────────────────────────────
// ── Language selection — DTMF or spoken keyword (press 2 or say "Español") ──
app.post('/api/phone/lang-select', (req, res) => {
  const digit  = (req.body?.Digits      || '').trim();
  const speech = (req.body?.SpeechResult || '').trim();
  const lang   = (digit === '2' || detectSpanishSpeech(speech)) ? 'es' : 'en';
  const { token = '', forward = '', tz = 'America/Chicago', open: o = '09:00', close: c = '17:00', mode = 'afterhours' } = req.query;
  const qs = new URLSearchParams({ token, forward, tz, open: o, close: c, mode, lang }).toString();
  return res.type('text/xml').send(twiml(`<Redirect method="POST">/api/phone/inbound?${qs}</Redirect>`));
});

app.post('/api/phone/inbound', async (req, res) => {
  // Guard against Twilio's 15-second webhook timeout — bail out at 8s with valid TwiML
  const handlerTimeout = setTimeout(() => {
    if (!res.headersSent) {
      console.warn('[phone/inbound] Handler timeout — responding with fallback TwiML');
      const sid = req.body?.CallSid || '';
      res.type('text/xml').send(twiml(
        say("Thank you for your call. Please stay on the line.") +
        (sid ? `<Redirect method="POST">/api/phone/gather?sid=${encodeURIComponent(sid)}</Redirect>` : '<Hangup/>')
      ));
    }
  }, 8000);
  res.on('finish', () => clearTimeout(handlerTimeout));
  try {
  const callSid  = req.body?.CallSid || '';
  const from     = req.body?.From    || '';
  if (!callSid) return res.type('text/xml').send(twiml(say('This line is active.')));

  const clientToken = req.query.token   || '';
  const forwardTo   = req.query.forward || '';
  const tz          = req.query.tz      || 'America/Chicago';
  const open        = req.query.open    || '09:00';
  const close       = req.query.close   || '17:00';
  const mode        = req.query.mode    || 'afterhours';
  const officeId    = req.query.office  || ''; // per-office routing
  const duringHours = mode !== 'always' && isBusinessHours(tz, open, close);
  const lang        = (req.query.lang || 'en') === 'es' ? 'es' : 'en';

  // Register caller for post-call SMS (fire and forget)
  const callerState = req.body?.FromState || req.body?.CallerState || '';
  if (from && !isRestrictedLine(from)) {
    callerRegistry.set(callSid, { phone: from, firmName: '', clientToken, callerState, calledAt: new Date() });
    setTimeout(() => callerRegistry.delete(callSid), 4 * 60 * 60 * 1000);
    console.log(`Phone: registered caller ...${from.slice(-4)} state=${callerState||'?'} sid=...${callSid.slice(-6)}`);
    // Async DB lookup for firmName — don't await, we already responded
    if (clientToken && dbPool) {
      dbPool.query(`SELECT firm_name FROM intakeai_clients WHERE client_token=$1`, [clientToken])
        .then(r => {
          const entry = callerRegistry.get(callSid);
          if (entry) entry.firmName = r.rows[0]?.firm_name || '';
        }).catch(() => {});
    }
  }

  // ── Media Streams path: disabled — using mulaw WAV via <Play> instead ──
  if (false && DEEPGRAM_API_KEY && ELEVENLABS_API_KEY && ELEVENLABS_VOICE_ID) {
    const wsBase = APP_URL.startsWith('https://') ? APP_URL.replace('https://', 'wss://') : APP_URL.replace('http://', 'ws://');
    const streamQs = new URLSearchParams({ token: clientToken, forward: forwardTo, tz, open, close, mode, lang, from }).toString();
    const streamUrl = `${wsBase}/api/phone/stream?${streamQs}`.replace(/&/g, '&amp;');
    console.log(`Phone: media-streams for ${from || 'unknown'} [sid=...${callSid.slice(-6)}]`);
    return res.type('text/xml').send(twiml(
      `<Connect><Stream url="${streamUrl}"/></Connect>`
    ));
  }

  // ── No token: ask for name, then offer full routing (appointments included) ──
  if (!clientToken) {
    const gSid = `/api/phone/gather?sid=${encodeURIComponent(callSid)}`;
    const greeting = lang === 'es'
      ? 'Hola, gracias por llamar. Soy Rachel. ¿Me puede dar su nombre y apellido, por favor?'
      : "Hello, thank you for calling. I'm Rachel. May I have your first and last name?";
    phoneSessions.set(callSid, { phase: 'intro', step: 0, phone: from, name: '', caseType: '', description: '', urgency: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, duringHours, firmName: 'IntakeAI', attorneys: [{ attorney_token: 'owner', name: OWNER_NAME, phone: OWNER_PHONE, email: NOTIFY_EMAIL, role: 'associate', rotation_order: 0 }], firmTz: 'America/Chicago', firmOpen: '09:00', firmClose: '17:00', voice: VOICE_FEMALE });
    console.log(`Phone: intro flow from ...${from.slice(-4)} [lang=${lang}]`);
    return res.type('text/xml').send(twiml(gatherF({ lang }, gSid, greeting)));
  }

  // ── Client token present: language menu then full routing ──────────────────
  if (!req.query.lang) {
    const qs = new URLSearchParams({ token: clientToken, forward: forwardTo, tz, open, close, mode }).toString();
    const langUrl  = `/api/phone/lang-select?${qs}`;
    const redirect = `/api/phone/inbound?${qs}&lang=en`;
    return res.type('text/xml').send(twiml(
      say('For English, stay on the line.') +
      say('Para Español, oprima el dos o diga Español.', VOICE_FEMALE_ES) +
      `<Gather input="dtmf speech" numDigits="1" timeout="5" speechTimeout="3" ` +
      `language="es-US" action="${langUrl}" method="POST"></Gather>` +
      `<Redirect method="POST">${redirect}</Redirect>`
    ));
  }

  // ── Token + lang present: respond INSTANTLY, push all DB routing to /api/phone/route ──
  // This guarantees Twilio gets a response in <200ms regardless of DB speed.
  if (clientToken && req.query.lang) {
    const qsParams = { token: clientToken, forward: forwardTo, tz, open, close, mode, lang };
    if (officeId) qsParams.office = officeId;
    const qs = new URLSearchParams(qsParams).toString();
    phoneSessions.set(callSid, {
      phase: 'routing_pending', phone: from, lang, duringHours,
      clientToken, officeId, firmTz: tz, firmOpen: open, firmClose: close,
    });
    const holdMsg = lang === 'es' ? 'Por favor espere un momento.' : 'Please hold for just a moment.';
    return res.type('text/xml').send(twiml(
      say(holdMsg, lang === 'es' ? VOICE_FEMALE_ES : VOICE_FEMALE) +
      `<Redirect method="POST">/api/phone/route?${qs}&sid=${encodeURIComponent(callSid)}</Redirect>`
    ));
  }

  // Helper: DB query with a hard timeout so a slow DB doesn't block the Twilio webhook
  const timedQuery = (sql, params, ms = 3000) => Promise.race([
    dbPool.query(sql, params),
    new Promise((_, rej) => setTimeout(() => rej(new Error('db-timeout')), ms)),
  ]);

  // VIP caller check — always connect directly regardless of attorney status
  if (clientToken && dbPool && from) {
    try {
      const { rows: allAttorneys } = await timedQuery(
        `SELECT name, phone, vip_phones FROM intakeai_attorneys WHERE client_token=$1 AND phone IS NOT NULL AND phone != ''`,
        [clientToken]
      );
      const callerLast10 = normalizePhone(from);
      for (const atty of allAttorneys) {
        const vips = JSON.parse(atty.vip_phones || '[]');
        if (vips.some(v => normalizePhone(v.phone) === callerLast10)) {
          console.log(`Phone: VIP caller ${from} → ${atty.name} (${atty.phone})`);
          return res.type('text/xml').send(twiml(
            `<Dial timeout="30">${atty.phone}</Dial>`
          ));
        }
      }
    } catch (e) {
      console.error('VIP check error:', e.message);
    }
  }

  // Multi-attorney routing — check live availability status
  if (clientToken && dbPool) {
    try {
      const [{ rows: attorneys }, { rows: clientRows }] = await Promise.all([
        timedQuery(`SELECT * FROM intakeai_attorneys WHERE client_token=$1 ORDER BY rotation_order ASC, id ASC`, [clientToken]),
        timedQuery(`SELECT voice, firm_name FROM intakeai_clients WHERE client_token=$1`, [clientToken]),
      ]);
      const firmVoice = clientRows[0]?.voice || VOICE_FEMALE;
      const firmName  = clientRows[0]?.firm_name || '';

      if (attorneys.length > 0) {
        // Load plan limits — governs smart routing and returning client detection
        const planLimits = await getClientPlanLimits(clientToken);

        // Detect returning client — route them back to their previous attorney (Elite+ only)
        let preferredAttyToken = null;
        if (planLimits.returning_client_routing) {
          try {
            preferredAttyToken = await checkReturningClient(from, clientToken);
            if (preferredAttyToken) console.log(`Phone: returning client ${from} → preferred attorney ${preferredAttyToken}`);
          } catch (_e) { /* non-fatal */ }
        }

        // Check each attorney's live calendar in parallel — sequential fetches can exceed Twilio's 15s webhook timeout
        await Promise.all(attorneys.map(async atty => {
          if (!atty.calendar_url) return;
          try {
            const cal = await fetchCalendarStatus(atty.calendar_url);
            if (cal) atty.status = cal.status; // calendar beats the toggle
          } catch (_e) { /* non-fatal — fall back to manual status */ }
        }));

        // Only route live calls to intake-eligible roles (not partners/managing partners)
        const inRotation = attorneys.filter(a => INTAKE_ROLES.has(a.role || 'associate'));
        const available = inRotation.filter(a => a.status === 'available' && a.phone);
        const allUnavailable = inRotation.length === 0 || inRotation.every(a => a.status !== 'available');

        if (duringHours && available.length > 0) {
          // Route to first available attorney; store full list for sequential retry
          const atty = available[0];
          timedQuery(`UPDATE intakeai_attorneys SET rotation_order = rotation_order + 100 WHERE id=$1`, [atty.id]).catch(() => {});
          const holdMsg = lang === 'es' ? 'Por favor espere mientras le conectamos.' : 'Please hold while we connect you.';
          phoneSessions.set(callSid, {
            phase: 'dialing', attemptIdx: 0, attorneys: available, lang, preferredAttyToken, planLimits,
            phone: from, clientToken, firmTz: tz, firmOpen: open, firmClose: close, voice: firmVoice,
          });
          console.log(`Phone: routing ${from} → ${atty.name} (${atty.phone}) [${available.length} available]`);
          return res.type('text/xml').send(twiml(
            say(holdMsg, lang === 'es' ? VOICE_FEMALE_ES : firmVoice) +
            `<Dial timeout="10" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">${atty.phone}</Dial>`
          ));
        }

        const greeting = lang === 'es' ? phoneGreetingEs(firmName) : phoneGreeting(firmName);
        const gSid = `/api/phone/gather?sid=${encodeURIComponent(callSid)}`;

        if (duringHours && allUnavailable) {
          phoneSessions.set(callSid, { phase: 'intake', step: 0, phone: from, name: '', description: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, clientToken, firmName, attorneys, preferredAttyToken, planLimits, firmTz: tz, firmOpen: open, firmClose: close, voice: firmVoice, duringHours, callerState });
          return res.type('text/xml').send(twiml(gatherF({ lang, voice: firmVoice }, gSid, greeting)));
        }

        // After hours or always-on mode
        phoneSessions.set(callSid, { phase: 'intake', step: 0, phone: from, name: '', description: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, clientToken, firmName, attorneys, preferredAttyToken, planLimits, firmTz: tz, firmOpen: open, firmClose: close, voice: firmVoice, duringHours, callerState });
        return res.type('text/xml').send(twiml(gatherF({ lang, voice: firmVoice }, gSid, greeting)));
      }
    } catch (e) {
      console.error('Multi-attorney routing error:', e.message);
    }
  }

  // Single-attorney / legacy routing
  if (duringHours && forwardTo) {
    console.log(`Phone: business hours, forwarding ${from} → ${forwardTo}`);
    const holdMsg = lang === 'es' ? 'Por favor espere mientras le conectamos.' : 'Please hold while we connect your call.';
    return res.type('text/xml').send(twiml(
      say(holdMsg, lang === 'es' ? VOICE_FEMALE_ES : VOICE_FEMALE) +
      `<Dial timeout="10" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">${forwardTo}</Dial>`
    ));
  }

  const greeting0 = lang === 'es' ? phoneGreetingEs('') : phoneGreeting('');
  console.log(`Phone: AI intake (mode=${mode}) from ${from} [lang=${lang}]`);
  phoneSessions.set(callSid, { phase: 'intake', step: 0, phone: from, name: '', description: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, duringHours });
  res.type('text/xml').send(twiml(gatherF({ lang }, `/api/phone/gather?sid=${encodeURIComponent(callSid)}`, greeting0)));
  } catch (err) {
    console.error('Phone inbound crash:', err);
    if (!res.headersSent) res.type('text/xml').send(twiml(say('Thank you for calling. Please leave a message after the tone.') + '<Record maxLength="120" timeout="5"/>'));
  }
});

// ── Call Status Callback — Twilio posts here when a call ends for any reason ──
// Set this as the "Status Callback URL" on your Twilio phone number (POST method).
// Even if the caller hangs up after 5 seconds, they still get a text back.
app.post('/api/phone/call-status', async (req, res) => {
  res.sendStatus(204); // respond immediately so Twilio doesn't retry

  const callSid = req.body?.CallSid || '';
  const status  = req.body?.CallStatus || ''; // completed, busy, no-answer, failed, canceled
  const from    = req.body?.From || '';

  // Only text back on meaningful call endings, not mid-call redirects
  if (!['completed', 'busy', 'no-answer', 'failed', 'canceled'].includes(status)) return;

  // Look up the registered caller
  const caller = callerRegistry.get(callSid);
  const phone  = caller?.phone || from;
  if (!phone || isRestrictedLine(phone)) return;

  // Pull name/email from the phone session if intake got that far
  const session   = phoneSessions.get(callSid);
  const name      = session?.name || caller?.name || '';
  const email     = session?.email || '';
  const firmName  = session?.firmName || caller?.firmName || '';

  // Skip if sendPostCallSms already fired at intake completion (session cleaned up = already sent)
  // But if session still exists or never existed (early hangup), we should text
  const alreadySent = session?.smsSent;
  if (alreadySent) return;

  // Build the text message based on how much info was collected
  let body;
  if (name && email) {
    const firm = firmName ? ` at ${firmName}` : '';
    body = `Hi ${name} — your intake${firm} is complete. We'll follow up at ${email} within one business day. Reply STOP to opt out.`;
  } else if (name) {
    const firm = firmName ? ` at ${firmName}` : '';
    body = `Hi ${name} — thanks for calling${firm}. We received your call and will be in touch. Reply with your email and we'll send your case summary. Reply STOP to opt out.`;
  } else {
    const firm = firmName ? ` at ${firmName}` : '';
    body = `Hi — thanks for calling${firm}. We received your call and someone will reach out to you soon. Reply with your name and we'll make sure you're taken care of. Reply STOP to opt out.`;
  }

  console.log(`Phone status-callback: ${status} for ...${phone.slice(-4)} (${name || 'unnamed'}) — sending text`);
  await sendSMS(phone, body).catch(e => console.error('Status-callback SMS error:', e.message));

  // Clean up
  callerRegistry.delete(callSid);
  phoneSessions.delete(callSid);
});

// Screens the attorney before bridging — they must press 1 to accept.
// This prevents voicemail audio from playing to the waiting caller.
app.post('/api/phone/screen-call', (req, res) => {
  const name = req.query.name || 'a client';
  return res.type('text/xml').send(twiml(
    `<Gather numDigits="1" action="/api/phone/screen-accept" method="POST">` +
    say(`Incoming client call from ${name}. Press 1 to accept.`, VOICE_FEMALE) +
    `</Gather>` +
    `<Hangup/>`
  ));
});

app.post('/api/phone/screen-accept', (req, res) => {
  const digit = (req.body?.Digits || '').trim();
  if (digit === '1') {
    return res.type('text/xml').send(twiml(
      say('Connecting you now.', VOICE_FEMALE)
    ));
  }
  return res.type('text/xml').send(twiml('<Hangup/>'));
});

// If an attorney doesn't answer, try the next available one, then fall back to AI intake
app.post('/api/phone/dial-fallback', async (req, res) => {
  const callSid    = req.query.sid;
  const dialStatus = req.body?.DialCallStatus || '';
  const from       = req.body?.From || '';
  const gatherUrl  = `/api/phone/gather?sid=${encodeURIComponent(callSid)}`;

  const session = phoneSessions.get(callSid);

  // 'completed' can mean: attorney answered + caller talked (genuine completion),
  // OR voicemail picked up and disconnected (false completion).
  // Only hang up if no active session remains in holding-for-appt — otherwise offer scheduling.
  if (dialStatus === 'completed') {
    if (!session || session.phase !== 'holding-for-appt') {
      phoneSessions.delete(callSid);
      return res.type('text/xml').send(twiml('<Hangup/>'));
    }
    // Fall through — voicemail/premature disconnect; offer scheduling below
    console.log(`Phone: dial 'completed' with live session for ${session.name} — treating as no-answer`);
  }

  // Attorney tried but unavailable — offer scheduling
  if (session?.phase === 'holding-for-appt') {
    const v = session.voice || VOICE_FEMALE;
    const attyName = session.attorneys?.find(a => a.phone)?.name || 'the attorney';
    console.log(`Phone: ${attyName} busy (${dialStatus}) for ${session.name} — offering scheduling`);

    // If they came from routing and we have no description yet, collect it
    if (session.apptType === 'intake' && !session.description) {
      session.phase = 'description';
      return res.type('text/xml').send(twiml(gather(gatherUrl,
        `The attorney is unavailable right now. Briefly, what is this regarding?`, v)));
    }

    // Description already captured — ask phone vs in-person before scheduling
    if (session.apptType === 'intake' && session.description) {
      const v2 = session.voice || VOICE_FEMALE;
      session.phase = 'appt_type_after_miss';
      return res.type('text/xml').send(twiml(gather(gatherUrl,
        P(session,
          `I was not able to reach the attorney for you right now. Would you prefer we schedule a phone consultation where we call you back, or an in-person visit to our office? Just say phone or in-person.`,
          `No pude comunicarme con el abogado en este momento. ¿Prefiere que programemos una consulta telefónica o una visita en persona? Solo diga teléfono o en persona.`
        ), v2)));
    }

    const busyMsg = `The attorney is unavailable right now.`;
    session.phase = 'appointment';
    session.step  = 0;
    const primaryCal = session.attorneys?.find(a => a.calendar_url)?.calendar_url || null;
    const slots = await findAvailableSlots({
      calendarUrl: primaryCal,
      tz:        session.firmTz    || 'America/Chicago',
      workOpen:  session.firmOpen  || '09:00',
      workClose: session.firmClose || '17:00',
    });
    session.availableSlots = slots;
    if (slots.length > 0) {
      const opts = slots.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
      const apptTypeLabel = session.apptType === 'phone' ? 'phone consultation' : 'in-person visit';
      return res.type('text/xml').send(twiml(gather(gatherUrl,
        `${busyMsg} Here are the next available times for your ${apptTypeLabel}: ${opts}. Which works best — just say option 1, 2, or another choice?`, v)));
    }
    return res.type('text/xml').send(twiml(gather(gatherUrl, busyMsg + ' ' + PHONE_APPT_STEPS[0].prompt(), v)));
  }

  // Sequential retry — pick next best-matched attorney, not just next in rotation order
  if (session?.phase === 'dialing') {
    const triedIds   = session.triedAttyIds || [];
    const practiceArea = session.practiceArea || 'general';
    const callerLang   = session.lang || 'en';
    const nextAtty = pickBestAttorney(session.attorneys || [], practiceArea, callerLang, triedIds);

    if (nextAtty?.phone) {
      session.triedAttyIds = [...triedIds, nextAtty.id];
      session.attemptIdx   = (session.attemptIdx || 0) + 1;
      const prevName = session.attorneys?.find(a => triedIds[triedIds.length - 1] === a.id)?.name || 'the first line';
      console.log(`Phone: ${prevName} no answer (${dialStatus}), trying ${nextAtty.name} [area=${practiceArea}, score=${nextAtty._score}]`);
      // Increment daily count for this attorney too
      if (dbPool && nextAtty.id) {
        dbPool.query(
          `UPDATE intakeai_attorneys SET daily_call_count=CASE WHEN daily_call_date=CURRENT_DATE THEN daily_call_count+1 ELSE 1 END, daily_call_date=CURRENT_DATE WHERE id=$1`,
          [nextAtty.id]
        ).catch(() => {});
      }
      const screenUrl2 = `${APP_URL}/api/phone/screen-call?name=${encodeURIComponent(session.name || 'a client')}`;
      return res.type('text/xml').send(twiml(
        say('One moment, let me try another line.', session.voice || VOICE_FEMALE) +
        `<Dial timeout="15" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">` +
        `<Number url="${screenUrl2}" method="POST">${nextAtty.phone}</Number>` +
        `</Dial>`
      ));
    }

    // All attorneys exhausted — switch to AI intake
    const tried = session.attorneys?.length || 1;
    console.log(`Phone: all ${tried} attorney(s) unavailable (${dialStatus}), starting AI intake for ${from}`);
    const v = session.voice || VOICE_FEMALE;
    Object.assign(session, {
      phase: 'listen', step: 0, name: '', intent: '',
      caseType: '', description: '', urgency: '',
      apptDay: '', apptTime: '', apptMatter: '', email: '',
      source: 'phone-fallback',
    });
    return res.type('text/xml').send(twiml(longGather(gatherUrl, phoneGreeting(session.firmName || ''), v)));
  }

  // Legacy / no session (single-attorney or session expired)
  console.log(`Phone: no answer (${dialStatus}), starting AI intake for ${from}`);
  phoneSessions.set(callSid, {
    phase: 'intro', step: 0, phone: from, name: '', intent: '',
    caseType: '', description: '', urgency: '',
    apptDay: '', apptTime: '', apptMatter: '', email: '',
    source: 'phone-fallback',
  });
  res.type('text/xml').send(twiml(gather(gatherUrl, phoneIntroPrompt(''))));
});

// POST /api/phone/recording-complete — Twilio calls this after <Record> finishes
app.post('/api/phone/recording-complete', async (req, res) => {
  const recordingUrl = req.body?.RecordingUrl  || '';
  const recordingSid = req.body?.RecordingSid  || '';
  const duration     = parseInt(req.body?.RecordingDuration) || 0;
  const callerPhone  = req.query.phone || req.body?.From || '';
  const callerName   = req.query.name  || '';
  const clientToken  = req.query.token || '';
  const firmVoice    = req.query.voice || VOICE_FEMALE;

  console.log(`Voicemail: ${duration}s from ${callerPhone || 'unknown'} (${callerName || 'no name'})`);

  // Respond to Twilio immediately — thank the caller and hang up
  res.type('text/xml').send(twiml(
    say(`Thank you${callerName ? `, ${callerName}` : ''}. Your message has been received and an attorney will get back to you as soon as possible. Goodbye.`, firmVoice) +
    '<Hangup/>'
  ));

  // Save to DB and alert attorneys in the background
  if (!recordingUrl || !clientToken || !dbPool) return;

  try {
    const vmToken = generateToken(16);
    await dbPool.query(
      `INSERT INTO intakeai_voicemails
       (voicemail_token, client_token, caller_phone, caller_name, recording_url, recording_sid, duration_seconds)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [vmToken, clientToken, callerPhone, callerName, recordingUrl, recordingSid, duration]
    );

    const { rows: attorneys } = await dbPool.query(
      `SELECT * FROM intakeai_attorneys WHERE client_token=$1 ORDER BY rotation_order ASC`, [clientToken]
    );
    const APP      = process.env.APP_URL || 'https://www.myintakeai.com';
    const eligible = attorneys.filter(a => !SILENT_ROLES.has(a.role || 'associate'));

    for (const atty of eligible.slice(0, 3)) {
      if (!atty.email) continue;
      const mins = Math.floor(duration / 60);
      const secs = duration % 60;
      const durLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
      const html = `<div style="font-family:-apple-system,sans-serif;max-width:540px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
  <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:24px 32px">
    <div style="color:rgba(255,255,255,.8);font-size:12px;font-weight:600;letter-spacing:.5px">⚖️ INTAKEAI</div>
    <h2 style="color:#fff;margin:8px 0 4px;font-size:20px">📞 New Voicemail</h2>
    <p style="color:rgba(255,255,255,.8);margin:0;font-size:14px">From ${callerName || 'Unknown caller'} · ${callerPhone}</p>
  </div>
  <div style="padding:28px 32px">
    <table style="font-size:14px;border-collapse:collapse;width:100%">
      ${callerName ? `<tr><td style="padding:8px 0;color:#6b7280;width:120px">Caller</td><td style="padding:8px 0;color:#111827;font-weight:500">${callerName}</td></tr>` : ''}
      ${callerPhone ? `<tr><td style="padding:8px 0;color:#6b7280">Phone</td><td style="padding:8px 0;color:#111827;font-weight:500">${callerPhone}</td></tr>` : ''}
      <tr><td style="padding:8px 0;color:#6b7280">Duration</td><td style="padding:8px 0;color:#111827">${durLabel}</td></tr>
      <tr><td style="padding:8px 0;color:#6b7280">Received</td><td style="padding:8px 0;color:#111827">${new Date().toLocaleString()}</td></tr>
    </table>
    <div style="margin-top:24px">
      <a href="${APP}/attorney/dashboard" style="display:inline-block;background:#7c3aed;color:white;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px">▶ Listen on Dashboard</a>
    </div>
    <p style="margin-top:16px;font-size:12px;color:#9ca3af">Open the Voicemail tab in your attorney dashboard to listen to this message.</p>
  </div>
</div>`;
      await sendHtmlEmail(
        atty.email,
        `📞 New Voicemail — ${callerName || callerPhone} (${durLabel})`,
        html,
        `New voicemail from ${callerName || callerPhone} (${durLabel}). Listen at ${APP}/attorney/dashboard`
      );
      if (atty.phone) {
        await sendSMS(atty.phone, `📞 New voicemail from ${callerName || callerPhone} (${durLabel}). Listen: ${APP}/attorney/dashboard`);
      }
    }
  } catch (e) {
    console.error('recording-complete DB error:', e.message);
  }
});

// POST /api/phone/status — Twilio calls this when a call ends (configure as Status Callback URL)
// This is the safety net: if the call drops before intake completes, we still send an SMS.
// Sessions are deleted when intake completes normally, so a session still present here
// means the call ended before the flow finished.
app.post('/api/phone/status', async (req, res) => {
  const callSid    = req.body?.CallSid    || '';
  const callStatus = req.body?.CallStatus || '';
  const from       = req.body?.From       || '';

  res.sendStatus(204); // Twilio doesn't use the response body — reply immediately

  if (callStatus !== 'completed') return;

  const session = phoneSessions.get(callSid);
  if (!session) return; // intake completed normally and already sent SMS — nothing to do

  const phone = session.phone || from;
  const name  = fullName(session) || '';
  console.log(`Phone status: call ${callSid} ended — partial session for ${phone}, saving lead + sending SMS`);

  phoneSessions.delete(callSid);

  // Save whatever we have — a number without a name is still a lead
  if (phone && !isRestrictedLine(phone)) {
    await saveLead({
      client_token:  session.clientToken || null,
      name:          name || null,
      phone,
      email:         session.email       || null,
      case_type:     session.caseType    || null,
      description:   session.description || null,
      urgency:       session.urgency     || null,
      score:         40,
      source:        'phone-partial',
      attorneys:     session.attorneys   || [],
    });
  }

  if (!phone || isRestrictedLine(phone)) {
    console.log(`Phone status: skipping SMS — ${!phone ? 'no number' : 'restricted line ' + phone}`);
    return;
  }

  const firmLine = session.firmName ? ` from ${session.firmName}` : '';
  const greeting = name ? `Hi ${name}` : 'Hi there';
  const body = `${greeting} — we didn't get to finish your intake${firmLine}. Please reply with a brief description of what you need and an attorney will follow up within one business day. Reply STOP to opt out.`;

  const ok = await sendSMS(phone, body);
  console.log(`Phone status: follow-up SMS ${ok ? 'sent OK' : 'FAILED'} to ...${phone.slice(-4)}`);
});

// ── Phone Route — does all DB routing after /api/phone/inbound responded instantly ──
// Twilio calls this via <Redirect> so it has its own fresh 15-second window.
app.post('/api/phone/route', async (req, res) => {
  const callSid     = req.query.sid || req.body?.CallSid || '';
  const clientToken = req.query.token   || '';
  const forwardTo   = req.query.forward || '';
  const tz          = req.query.tz      || 'America/Chicago';
  const open        = req.query.open    || '09:00';
  const close       = req.query.close   || '17:00';
  const mode        = req.query.mode    || 'afterhours';
  const lang        = req.query.lang    || 'en';
  const from        = phoneSessions.get(callSid)?.phone || req.body?.From || '';
  const duringHours = mode !== 'always' && isBusinessHours(tz, open, close);
  const gSid        = `/api/phone/gather?sid=${encodeURIComponent(callSid)}`;

  const routeTimeout = setTimeout(() => {
    if (!res.headersSent) {
      console.warn('[phone/route] Routing timeout — falling back to intake greeting');
      const session = phoneSessions.get(callSid) || {};
      const greeting = lang === 'es' ? phoneGreetingEs(session.firmName || '') : phoneGreeting(session.firmName || '');
      if (!phoneSessions.has(callSid)) {
        phoneSessions.set(callSid, { phase: 'intake', step: 0, phone: from, name: '', description: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, clientToken, firmName: session.firmName || '', attorneys: [], duringHours, firmTz: tz, firmOpen: open, firmClose: close, voice: VOICE_FEMALE });
      }
      res.type('text/xml').send(twiml(gatherF({ lang, voice: VOICE_FEMALE }, gSid, greeting)));
    }
  }, 10000);
  res.on('finish', () => clearTimeout(routeTimeout));

  try {
    const timedQuery = (sql, params, ms = 3000) => Promise.race([
      dbPool ? dbPool.query(sql, params) : Promise.reject(new Error('no-db')),
      new Promise((_, rej) => setTimeout(() => rej(new Error('db-timeout')), ms)),
    ]);

    // VIP check
    if (clientToken && dbPool && from) {
      try {
        const { rows: allAttorneys } = await timedQuery(
          `SELECT name, phone, vip_phones FROM intakeai_attorneys WHERE client_token=$1 AND phone IS NOT NULL AND phone != ''`,
          [clientToken]
        );
        const callerLast10 = normalizePhone(from);
        for (const atty of allAttorneys) {
          const vips = JSON.parse(atty.vip_phones || '[]');
          if (vips.some(v => normalizePhone(v.phone) === callerLast10)) {
            console.log(`Phone: VIP caller ${from} → ${atty.name} (${atty.phone})`);
            return res.type('text/xml').send(twiml(`<Dial timeout="30">${atty.phone}</Dial>`));
          }
        }
      } catch (e) { console.error('VIP check error:', e.message); }
    }

    // Multi-attorney routing
    if (clientToken && dbPool) {
      try {
        const routeOfficeId   = req.query.office || phoneSessions.get(callSid)?.officeId || '';
        const routeCallerState = phoneSessions.get(callSid)?.callerState || req.body?.FromState || req.body?.CallerState || '';
        let attyQuery, attyParams;
        if (routeOfficeId) {
          // Direct office routing: only attorneys in that specific office
          attyQuery  = `SELECT * FROM intakeai_attorneys WHERE client_token=$1 AND office_id=$2 AND active=true ORDER BY rotation_order ASC, id ASC`;
          attyParams = [clientToken, routeOfficeId];
        } else if (routeCallerState) {
          // State-based prioritization: same-state office attorneys first
          attyQuery  = `SELECT a.* FROM intakeai_attorneys a LEFT JOIN intakeai_offices o ON o.id=a.office_id AND o.client_token=a.client_token WHERE a.client_token=$1 AND a.active=true ORDER BY CASE WHEN $2 != '' AND o.state_code=$2 THEN 0 ELSE 1 END, a.rotation_order, a.id`;
          attyParams = [clientToken, routeCallerState];
        } else {
          attyQuery  = `SELECT * FROM intakeai_attorneys WHERE client_token=$1 AND active=true ORDER BY rotation_order ASC, id ASC`;
          attyParams = [clientToken];
        }
        let [{ rows: attorneys }, { rows: clientRows }, { rows: capRows }] = await Promise.all([
          timedQuery(attyQuery, attyParams),
          timedQuery(`SELECT voice, firm_name, dnd_date FROM intakeai_clients WHERE client_token=$1`, [clientToken]),
          dbPool.query(
            `SELECT claimed_by, COUNT(*) AS cnt FROM intakeai_leads
             WHERE client_token=$1 AND claimed_by IS NOT NULL
               AND COALESCE(attorney_status,'') NOT IN ('closed','not_interested','booked','lost')
             GROUP BY claimed_by`,
            [clientToken]
          ).catch(() => ({ rows: [] })),
        ]);
        const capacityMap = {};
        capRows.forEach(r => { capacityMap[r.claimed_by] = parseInt(r.cnt, 10); });

        // ── Cross-office overflow routing ─────────────────────────────────────
        // If a specific office was targeted but has no attorneys, check for overflow office
        let effectiveOfficeId = routeOfficeId;
        if (routeOfficeId && attorneys.length === 0) {
          try {
            const { rows: ovRows } = await dbPool.query(
              `SELECT overflow_office_id, overflow_after_hours FROM intakeai_offices WHERE id=$1 AND client_token=$2`,
              [routeOfficeId, clientToken]
            );
            const ovRow = ovRows[0];
            if (ovRow?.overflow_office_id) {
              // overflow_after_hours=true means overflow only when outside hours (or no attorneys); we already have no attorneys, so always proceed
              const { rows: ovAttys } = await timedQuery(
                `SELECT * FROM intakeai_attorneys WHERE client_token=$1 AND office_id=$2 AND active=true ORDER BY rotation_order ASC, id ASC`,
                [clientToken, String(ovRow.overflow_office_id)]
              );
              if (ovAttys.length > 0) {
                console.log(`Phone: overflow ${routeOfficeId}→${ovRow.overflow_office_id} (${ovAttys.length} attorneys available)`);
                attorneys = ovAttys;
                effectiveOfficeId = String(ovRow.overflow_office_id);
              }
            }
          } catch (_oe) { console.error('Overflow routing error:', _oe.message); }
        }

        const firmVoice = clientRows[0]?.voice || VOICE_FEMALE;
        const firmName  = clientRows[0]?.firm_name || '';
        const today     = new Date().toISOString().slice(0, 10);
        const firmDnd   = clientRows[0]?.dnd_date === today;

        if (attorneys.length > 0) {
          const planLimits = await getClientPlanLimits(clientToken).catch(() => PLANS.starter.limits);

          let preferredAttyToken = null;
          if (planLimits.returning_client_routing) {
            try { preferredAttyToken = await checkReturningClient(from, clientToken); } catch (_e) {}
          }

          await Promise.all(attorneys.map(async atty => {
            if (!atty.calendar_url) return;
            try {
              const cal = await fetchCalendarStatus(atty.calendar_url);
              if (cal) atty.status = cal.status;
            } catch (_e) {}
          }));

          const inRotation = attorneys.filter(a => INTAKE_ROLES.has(a.role || 'associate'));
          // DND mode: treat all attorneys as unavailable so Rachel handles the call without forwarding
          const atCapacity = (a) => a.max_concurrent_leads != null &&
            (capacityMap[a.attorney_token] || 0) >= parseInt(a.max_concurrent_leads, 10);
          const available  = firmDnd ? [] : inRotation.filter(a => a.status === 'available' && a.phone && !atCapacity(a));
          if (firmDnd) console.log(`Phone: firm ${clientToken} is in DND mode — skipping live transfer`);
          const skippedCapacity = inRotation.filter(a => a.status === 'available' && a.phone && atCapacity(a));
          if (skippedCapacity.length) console.log(`Phone: ${skippedCapacity.length} attorney(s) skipped — at capacity`);
          const allUnavailable = inRotation.length === 0 || inRotation.every(a => a.status !== 'available') || firmDnd;

          if (duringHours && available.length > 0) {
            // Smart pre-routing: if multiple attorneys with specializations are available,
            // ask what their legal matter is about so we pick the best-fit attorney.
            const anySpecialized = available.some(a => {
              try { return JSON.parse(a.specializations || '[]').length > 0; } catch { return false; }
            });
            if (available.length > 1 && anySpecialized) {
              const askMsg = lang === 'es'
                ? 'Para conectarle con el abogado más adecuado, ¿puede decirme brevemente de qué trata su asunto legal hoy?'
                : 'To connect you with the right attorney, in a few words, what is your legal matter about today?';
              phoneSessions.set(callSid, {
                phase: 'pre_routing', phone: from, lang, preferredAttyToken, planLimits,
                clientToken, firmTz: tz, firmOpen: open, firmClose: close, voice: firmVoice,
                attorneys: available, firmName,
              });
              console.log(`Phone: smart pre-routing ${from} — ${available.length} available attorneys, asking case type`);
              return res.type('text/xml').send(twiml(gatherF({ lang, voice: firmVoice }, gSid, askMsg)));
            }

            // Single attorney or none specialized — pick best and dial directly
            const atty = pickBestAttorney(available, 'general', lang, []) || available[0];
            timedQuery(
              `UPDATE intakeai_attorneys SET rotation_order=rotation_order+100,
               daily_call_count=CASE WHEN daily_call_date=CURRENT_DATE THEN daily_call_count+1 ELSE 1 END,
               daily_call_date=CURRENT_DATE WHERE id=$1`, [atty.id]
            ).catch(() => {});
            const holdMsg = lang === 'es' ? 'Por favor espere mientras le conectamos.' : 'Please hold while we connect you.';
            phoneSessions.set(callSid, {
              phase: 'dialing', attemptIdx: 0, attorneys: available,
              practiceArea: 'general', triedAttyIds: [atty.id],
              lang, preferredAttyToken, planLimits,
              phone: from, clientToken, firmTz: tz, firmOpen: open, firmClose: close, voice: firmVoice,
            });
            console.log(`Phone: routing ${from} → ${atty.name} (${atty.phone}) [${available.length} available]`);
            return res.type('text/xml').send(twiml(
              say(holdMsg, lang === 'es' ? VOICE_FEMALE_ES : firmVoice) +
              `<Dial timeout="10" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">${atty.phone}</Dial>`
            ));
          }

          const greeting = lang === 'es' ? phoneGreetingEs(firmName) : phoneGreeting(firmName);
          phoneSessions.set(callSid, { phase: 'intake', step: 0, phone: from, name: '', description: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, clientToken, firmName, attorneys, preferredAttyToken, planLimits, firmTz: tz, firmOpen: open, firmClose: close, voice: firmVoice, duringHours, officeId: effectiveOfficeId, callerState: routeCallerState });
          return res.type('text/xml').send(twiml(gatherF({ lang, voice: firmVoice }, gSid, greeting)));
        }
      } catch (e) {
        console.error('Multi-attorney routing error:', e.message);
      }
    }

    // Single-attorney / legacy fallback
    if (duringHours && forwardTo) {
      const holdMsg = lang === 'es' ? 'Por favor espere mientras le conectamos.' : 'Please hold while we connect your call.';
      return res.type('text/xml').send(twiml(
        say(holdMsg, lang === 'es' ? VOICE_FEMALE_ES : VOICE_FEMALE) +
        `<Dial timeout="10" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">${forwardTo}</Dial>`
      ));
    }

    const greeting0 = lang === 'es' ? phoneGreetingEs('') : phoneGreeting('');
    phoneSessions.set(callSid, { phase: 'intake', step: 0, phone: from, name: '', description: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, duringHours });
    res.type('text/xml').send(twiml(gatherF({ lang }, gSid, greeting0)));
  } catch (err) {
    console.error('Phone route crash:', err);
    if (!res.headersSent) {
      const greeting = lang === 'es' ? phoneGreetingEs('') : phoneGreeting('');
      phoneSessions.set(callSid, { phase: 'intake', step: 0, phone: from, name: '', description: '', apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone', lang, duringHours });
      res.type('text/xml').send(twiml(gatherF({ lang }, gSid, greeting)));
    }
  }
});

app.post('/api/phone/gather', async (req, res) => {
  const callSid  = req.query.sid;
  const speech   = (req.body?.SpeechResult || '').trim();
  const session  = phoneSessions.get(callSid);
  const gatherUrl = `/api/phone/gather?sid=${encodeURIComponent(callSid)}`;

  // Safety net — any unhandled error returns valid TwiML so the caller isn't dropped
  const safeErr = (e) => {
    console.error('Phone gather error:', e?.message || e);
    if (!res.headersSent) {
      res.type('text/xml').send(twiml(
        say("I'm sorry, I ran into a technical issue. Please stay on the line.") +
        gather(gatherUrl, "Let me try again — how can I help you today?", VOICE_FEMALE)
      ));
    }
  };
  try {

  if (!session) {
    // Session was lost (server restart mid-call). NEVER tell a caller to "call back" —
    // someone may be calling from jail and only have one chance. Restart within this call.
    const from = req.body?.From || '';
    console.log(`Phone: session missing for ${callSid} (${from}) — restarting intake within same call`);
    const recovered = {
      phase: 'intake', step: 0, phone: from, name: '', intent: '',
      caseType: '', description: '', urgency: '',
      apptDay: '', apptTime: '', apptMatter: '', email: '',
      source: 'phone-recovered', firmName: '', attorneys: [],
    };
    phoneSessions.set(callSid, recovered);
    return res.type('text/xml').send(twiml(
      gather(gatherUrl, "I apologize for the interruption — let's continue. " + phoneGreeting(''), VOICE_FEMALE)
    ));
  }

  const v = session.voice || VOICE_FEMALE; // firm's chosen voice

  // Auto-detect Spanish from first caller utterance even if they skipped the language menu
  if (!session.lang && detectSpanishSpeech(speech)) session.lang = 'es';

  // ── Empty / silence guard — re-ask if nothing was heard ──────────────────
  // Covers: caller said nothing, line noise, Twilio couldn't parse, actionOnEmptyResult
  if (!speech || speech.length < 2) {
    session.emptyCount = (session.emptyCount || 0) + 1;
    if (session.emptyCount >= 4) {
      // Never tell a caller to call back — someone may be in jail with one call.
      // Note their number and end gracefully.
      sendPostCallSms(session.phone, session.name, session.email, session.firmName, session).catch(console.error);
      phoneSessions.delete(callSid);
      return res.type('text/xml').send(twiml(
        say(P(session,
          `I'm having trouble hearing you on this connection. I've noted your phone number and someone from our team will reach out to you shortly. You do not need to call back. Take care.`,
          `Estoy teniendo problemas para escucharle. Hemos anotado su número y alguien de nuestro equipo se comunicará con usted pronto. No necesita llamar de nuevo. Cuídese.`
        ), session.lang === 'es' ? VOICE_FEMALE_ES : v) +
        '<Hangup/>'
      ));
    }
    const reprompt = getCurrentPhasePrompt(session);
    const prefixes = session.lang === 'es'
      ? [
          'No le escuché — permítame preguntar de nuevo. ',
          'Sigo teniendo dificultades para escucharle. Intentemos una vez más. ',
          'Una vez más — por favor hable con la mayor claridad posible. ',
        ]
      : [
          "I didn't catch that — let me ask again. ",
          "I'm still having trouble hearing you. Let's try once more. ",
          "One more time — please speak as clearly as you can. ",
        ];
    const prefix = prefixes[Math.min(session.emptyCount - 1, prefixes.length - 1)];
    return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, prefix + reprompt)));
  }
  session.emptyCount = 0; // reset on any real response

  // ── "Repeat that" intercept — caller asks Rachel to say it again ─────────
  // Catches: "repeat", "say that again", "what did you say", "I couldn't hear you",
  // "what?", "huh?", "come again", "can you repeat", "pardon", "again please", etc.
  if (session.phase !== 'intro') {
    const repeatCheck = speech.toLowerCase();
    const wantsRepeat = /\brepeat\b|\bsay that again\b|\bwhat did you say\b|\bcouldn.t hear\b|\bcould.t hear\b|\bdidn.t hear\b|\bdid.t hear\b|\bwhat\?\b|\bhuh\b|\bcome again\b|\bpardon\b|\bagain please\b|\bsay again\b|\brepeat that\b|\bspeak up\b|\bi.m sorry what\b/.test(repeatCheck)
      || /^(what|huh|again|pardon|sorry|come again|what now|one more time)\??\.?$/.test(repeatCheck.trim());
    if (wantsRepeat) {
      const reprompt = getCurrentPhasePrompt(session);
      const prefix = P(session, 'Of course — ', 'Por supuesto — ');
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, prefix + reprompt)));
    }
  }

  // ── Universal emergency intercept — catches "emergency" in ANY phase ──────
  if (session.phase !== 'emergency_check') {
    const universalDistress = detectDistress(speech);
    if (universalDistress.emergency) {
      session.phase = 'emergency_check';
      return res.type('text/xml').send(twiml(
        gatherF(session, gatherUrl, P(session,
          `Before we go any further — do you or anyone with you need emergency services right now?`,
          `Antes de continuar — ¿usted o alguien con usted necesita servicios de emergencia ahora mismo?`
        ))
      ));
    }
  }

  // ── Pre-routing: caller told us their legal matter — classify, validate, dial best match ──
  if (session.phase === 'pre_routing') {
    const available  = session.attorneys || [];
    const callerLang = session.lang || 'en';

    // 1. Urgency bypass — arrested, tonight, emergency → skip classification delay, dial fastest
    const { urgent: isUrgent } = detectUrgency(speech);
    if (isUrgent) {
      const urgentBest = pickBestAttorney(available, 'general', callerLang, []);
      if (urgentBest?.phone) {
        const urgentMsg = callerLang === 'es'
          ? 'Entiendo, esto es urgente — le conecto ahora mismo.'
          : 'Understood, this sounds urgent — connecting you right now.';
        if (dbPool && urgentBest.id) {
          dbPool.query(
            `UPDATE intakeai_attorneys SET rotation_order=rotation_order+100,
             daily_call_count=CASE WHEN daily_call_date=CURRENT_DATE THEN daily_call_count+1 ELSE 1 END,
             daily_call_date=CURRENT_DATE WHERE id=$1`, [urgentBest.id]
          ).catch(() => {});
        }
        phoneSessions.set(callSid, {
          ...session, phase: 'dialing', attemptIdx: 0,
          practiceArea: 'urgent', triedAttyIds: [urgentBest.id],
        });
        console.log(`Phone: URGENT bypass ${session.phone} → ${urgentBest.name} [score=${urgentBest._score}]`);
        return res.type('text/xml').send(twiml(
          say(urgentMsg, callerLang === 'es' ? VOICE_FEMALE_ES : v) +
          `<Dial timeout="10" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">${urgentBest.phone}</Dial>`
        ));
      }
    }

    // 2. Classify practice area from speech
    const practiceArea = classifyPracticeArea(speech);

    // 3. Vague answer — if too short or unclassifiable and we haven't asked a follow-up yet, ask once more
    const wordCount = speech.trim().split(/\s+/).length;
    if (practiceArea === 'general' && wordCount < 5 && !session.preRoutingRetry) {
      session.preRoutingRetry = true;
      const clarifyMsg = callerLang === 'es'
        ? 'Claro. ¿Se trata de un asunto penal, familiar como divorcio, lesión personal, o algo más?'
        : 'Of course. Is this a criminal matter, a family issue like divorce or custody, a personal injury or accident, or something else?';
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, clarifyMsg)));
    }

    // 4. Pick best attorney — respects specialization, language, capacity, win rate
    const best = pickBestAttorney(available, practiceArea, callerLang, []);

    if (!best || !best.phone) {
      // No attorney available — fall back to standard intake with description pre-filled
      phoneSessions.set(callSid, {
        ...session, phase: 'intake', step: 0, name: '', description: speech,
        apptDay: '', apptTime: '', apptMatter: '', email: '', source: 'phone',
      });
      const greeting = callerLang === 'es'
        ? phoneGreetingEs(session.firmName || '')
        : phoneGreeting(session.firmName || '');
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, greeting)));
    }

    // 5. Increment daily call counter for picked attorney (fire-and-forget)
    if (dbPool && best.id) {
      dbPool.query(
        `UPDATE intakeai_attorneys SET rotation_order=rotation_order+100,
         daily_call_count=CASE WHEN daily_call_date=CURRENT_DATE THEN daily_call_count+1 ELSE 1 END,
         daily_call_date=CURRENT_DATE WHERE id=$1`, [best.id]
      ).catch(() => {});
    }

    const holdMsg = callerLang === 'es'
      ? 'Perfecto, le conectaré con el abogado indicado ahora mismo.'
      : 'Perfect — connecting you with the right attorney right now.';

    phoneSessions.set(callSid, {
      ...session, phase: 'dialing', attemptIdx: 0,
      practiceArea,        // stored so fallback retries can re-score remaining attorneys
      triedAttyIds: [best.id],
    });
    console.log(`Phone: smart-matched ${session.phone} → ${best.name} (${best.phone}) [area=${practiceArea}, score=${best._score}, lang=${callerLang}]`);
    return res.type('text/xml').send(twiml(
      say(holdMsg, callerLang === 'es' ? VOICE_FEMALE_ES : v) +
      `<Dial timeout="10" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">${best.phone}</Dial>`
    ));
  }

  // ── Emergency safety check — triggered any time alarming words are heard ──
  if (session.phase === 'emergency_check') {
    const lower = speech.toLowerCase();
    const saysNo  = /\bno\b|\bnot\b|\bdon'?t\b|\bnope\b|\bi'?m fine\b|\bwe'?re okay\b/.test(lower);
    const directEmergency = /\b911\b|ambulance|dying|not breathing|bleeding badly|heart attack|stroke|on fire/.test(lower);
    // Only route to 911 if they explicitly confirm — not if they just say "no I need a lawyer"
    const confirmed911 = directEmergency || (!saysNo && /\byes\b|\byeah\b|\byep\b/.test(lower));

    if (confirmed911) {
      phoneSessions.delete(callSid);
      return res.type('text/xml').send(twiml(
        say(P(session,
          `Please hang up right now and call 911. Your safety is the only thing that matters. Please stay safe. We will be here when you are ready.`,
          `Por favor cuelgue ahora mismo y llame al 911. Su seguridad es lo único que importa. Manténgase a salvo. Estaremos aquí cuando esté listo.`
        ), session.lang === 'es' ? VOICE_FEMALE_ES : v) +
        '<Hangup/>'
      ));
    }

    // They don't need 911 — now listen to the rest of what they said for intent
    const { urgent } = detectUrgency(speech);
    const wantsAttorney = /\battorney\b|\blawyer\b|\bspeak\b|\btalk\b|\btonight\b|\bright now\b|\burgent\b|\basap\b|\btoday\b|\bneed to\b|\bconnect\b/.test(lower);

    if (wantsAttorney || urgent) {
      // They want to reach an attorney — treat as urgent and offer connection
      const FALLBACK_EC = { name: 'an attorney', phone: '+18302012262' };
      const dialableEC = findSmartAttorney(session);
      session.phase = 'urgency-check';
      return res.type('text/xml').send(twiml(
        gather(gatherUrl, `Understood, ${session.name || ''}. Would you like me to try reaching the attorney right now?`, v)
      ));
    }

    // No specific intent expressed — warm routing
    session.phase = 'routing';
    const safeResponse = `I am glad you are safe. Take a breath. You called the right place and I am going to make sure you get the help you need. ${PHONE_ROUTING_PROMPT(session.name)}`;
    return res.type('text/xml').send(twiml(gather(gatherUrl, safeResponse, v)));
  }

  // Helper: build the hours-route question response (during vs after hours)
  function routingQuestion(sess, gUrl, voice) {
    sess.phase = 'hours-route';
    if (sess.duringHours) {
      return res.type('text/xml').send(twiml(
        gather(gUrl, `How may I direct your call? I can connect you with an attorney or a paralegal. Who would you like to reach?`, voice)
      ));
    }
    return res.type('text/xml').send(twiml(
      gather(gUrl, `Our office is currently closed. Would you prefer a phone call back or an in-person visit?`, voice)
    ));
  }


  // ── Contact-confirm: verify best contact method ───────────────────────────
  if (session.phase === 'contact-confirm') {
    const lowerCC = speech.toLowerCase();
    const isNo = /\bno\b|\bnope\b|\bdifferent\b|\banother\b|\bother\b|\bchange\b|\bnot really\b|\bnot that\b|\bsomeone else\b/.test(lowerCC);

    if (isNo) {
      session.phoneIsTheirs = false;
      session.phase = 'contact-collect';
      return res.type('text/xml').send(twiml(
        gatherF(session, gatherUrl, P(session,
          `No problem. What's the best way to reach you — a different phone number, email address, or a mailing address?`,
          `Sin problema. ¿Cuál es la mejor forma de contactarle — un número de teléfono diferente, correo electrónico, o dirección postal?`
        ))
      ));
    }

    // Yes (or unclear — assume yes), proceed to routing
    session.phoneIsTheirs = true;
    return routingQuestion(session, gatherUrl, v);
  }

  // ── Contact-collect: if they give real contact info store it; otherwise ask for mailing address ──
  if (session.phase === 'contact-collect') {
    const hasPhone   = /\d{7,}|\d{3}[-.\s]\d{3}[-.\s]\d{4}/.test(speech);
    const hasEmail   = /@/.test(speech);
    const hasAddress = /\b(street|avenue|blvd|boulevard|road|drive|lane|court|way|p\.?\s*o\.?\s*box|po box|\d+\s+\w)/i.test(speech);

    if (hasPhone || hasEmail || hasAddress) {
      session.preferredContact = speech;
      console.log(`Phone: preferred contact for ${session.name}: ${speech}`);
      return routingQuestion(session, gatherUrl, v);
    }

    // Nothing actionable — they said they don't have email/phone, ask for mailing address
    session.phase = 'address-collect';
    return res.type('text/xml').send(twiml(
      gather(gatherUrl, `Could I get a mailing address or P.O. Box where we can send correspondence to you?`, v)
    ));
  }

  // ── Address-collect: store mailing address then route ────────────────────
  if (session.phase === 'address-collect') {
    session.preferredContact = speech;
    console.log(`Phone: mailing address for ${session.name}: ${speech}`);
    return routingQuestion(session, gatherUrl, v);
  }

  // ── Hours-route: during hours → dial chosen person; after hours → schedule ──
  if (session.phase === 'hours-route') {
    const lowerHR = speech.toLowerCase();

    if (!session.duringHours) {
      // After hours — pick phone or in-person then schedule
      const wantsPhoneHR = /phone|call|call back|by phone/.test(lowerHR);
      session.apptType = wantsPhoneHR ? 'phone' : 'in-person';
      session.phase    = 'appointment';
      session.step     = 0;
      const primaryCalHR = session.attorneys?.find(a => a.calendar_url)?.calendar_url || null;
      const slotsHR = await findAvailableSlots({
        calendarUrl: primaryCalHR,
        tz: session.firmTz || 'America/Chicago',
        workOpen: session.firmOpen || '09:00',
        workClose: session.firmClose || '17:00',
      });
      session.availableSlots = slotsHR;
      const labelHR = wantsPhoneHR ? 'phone call' : 'in-person visit';
      if (slotsHR.length > 0) {
        const opts = slotsHR.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
        return res.type('text/xml').send(twiml(gather(gatherUrl,
          `Here are the next available times for your ${labelHR}: ${opts}. Which works best?`, v)));
      }
      return res.type('text/xml').send(twiml(gather(gatherUrl, PHONE_APPT_STEPS[0].prompt(), v)));
    }

    // During hours — find matching attorney/paralegal or fall back to first available
    let targetAtty = null;
    if (session.attorneys?.length) {
      // Try to match by name or role mentioned
      targetAtty = session.attorneys.find(a =>
        a.phone && a.name && lowerHR.includes(a.name.toLowerCase().split(' ')[0].toLowerCase())
      );
      if (!targetAtty && /paralegal|assistant|legal assistant/.test(lowerHR)) {
        targetAtty = session.attorneys.find(a => a.phone && /paralegal|assistant/.test((a.role || '').toLowerCase()));
      }
      if (!targetAtty) targetAtty = session.attorneys.find(a => a.phone);
    }
    if (!targetAtty) {
      // No attorney configured — go straight to scheduling
      session.phase = 'appointment';
      session.step  = 0;
      return res.type('text/xml').send(twiml(gather(gatherUrl, PHONE_APPT_STEPS[0].prompt(), v)));
    }

    session.phase    = 'holding-for-appt';
    session.apptType = 'intake';
    const screenUrlHR = `${APP_URL}/api/phone/screen-call?name=${encodeURIComponent(session.name || 'a client')}`;
    return res.type('text/xml').send(twiml(
      say(`One moment, ${session.name}. Let me connect you with the attorney right now.`, v) +
      `<Dial timeout="15" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">` +
      `<Number url="${screenUrlHR}" method="POST">${targetAtty.phone}</Number>` +
      `</Dial>`
    ));
  }

  // ── Description: collect brief reason after no answer ────────────────────────
  if (session.phase === 'description') {
    session.description = speech;
    session.apptMatter  = speech;

    // Emergency check
    const distressD = detectDistress(speech);
    if (distressD.emergency) {
      session.phase = 'emergency_check';
      return res.type('text/xml').send(twiml(
        gather(gatherUrl, `I want to make sure you are safe — do you or anyone with you need emergency services right now?`, v)
      ));
    }

    // Urgency keyword scan
    const { urgent, keywords } = detectUrgency(speech);
    console.log(`Phone: urgency check for ${session.name} — urgent=${urgent} keywords=${keywords.join(',')}`);

    if (urgent) {
      session.phase = 'urgency-check';
      return res.type('text/xml').send(twiml(
        gather(gatherUrl,
          `Thank you, ${session.name}. This sounds like it may be time-sensitive. Would you like me to try reaching the attorney right now?`, v)
      ));
    }

    // Not urgent — ask phone vs in-person before scheduling
    session.phase = 'appt_type_after_miss';
    return res.type('text/xml').send(twiml(gather(gatherUrl,
      P(session,
        `Thank you. Would you prefer a phone consultation where we call you back, or an in-person visit to our office? Just say phone or in-person.`,
        `Gracias. ¿Prefiere una consulta telefónica o una visita en persona? Solo diga teléfono o en persona.`
      ), v)));
  }

  // ── Urgency-check: caller says yes/no to after-hours attorney contact ────────
  if (session.phase === 'urgency-check') {
    const lowerUC = speech.toLowerCase();
    const wantsContact = /yes|yeah|please|do|try|go ahead|sure|absolutely/.test(lowerUC);
    const FALLBACK_ATTORNEY_UC = { name: 'an attorney', phone: '+18302012262' };
    const dialableAttyUC = findSmartAttorney(session);

    if (wantsContact && dialableAttyUC) {
      session.phase    = 'holding-for-appt';
      session.apptType = 'intake';
      const screenUrlUC = `${APP_URL}/api/phone/screen-call?name=${encodeURIComponent(session.name || 'a client')}`;
      return res.type('text/xml').send(twiml(
        say(`Of course. Please hold while I try to reach them for you.`, v) +
        `<Dial timeout="20" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">` +
        `<Number url="${screenUrlUC}" method="POST">${dialableAttyUC.phone}</Number>` +
        `</Dial>`
      ));
    }

    // No — schedule callback instead
    session.apptType = 'phone';
    session.phase    = 'appointment';
    session.step     = 1;  // apptMatter already captured in description phase — start at apptDay
    const primaryCalUC = session.attorneys?.find(a => a.calendar_url)?.calendar_url || null;
    const slotsUC = await findAvailableSlots({
      calendarUrl: primaryCalUC,
      tz: session.firmTz || 'America/Chicago',
      workOpen: session.firmOpen || '09:00',
      workClose: session.firmClose || '17:00',
    });
    session.availableSlots = slotsUC;
    if (slotsUC.length > 0) {
      const opts = slotsUC.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
      return res.type('text/xml').send(twiml(gather(gatherUrl,
        `No problem. Let me schedule a callback for you. Here are the available times: ${opts}. Which works best?`, v)));
    }
    return res.type('text/xml').send(twiml(gather(gatherUrl, PHONE_APPT_STEPS[1].prompt(), v)));
  }

  // ── Intro: collect caller's name ──────────────────────────────────────────
  if (session.phase === 'intro') {
    // ── Name-variant confirm: caller confirmed/corrected spelling ────────────
    if (session.phase === 'intro' && session.nameVariantPending) {
      const lower = speech.toLowerCase();
      const confirmed = /\byes\b|\byeah\b|\byep\b|\bcorrect\b|\bright\b|\bthat.?s right\b/.test(lower);
      const denied    = /\bno\b|\bnope\b|\bwrong\b|\bincorrect\b|\bdifferent\b|\bnot quite\b|\bactually\b/.test(lower);

      if (confirmed) {
        // Keep current name, proceed
        delete session.nameVariantPending;
        delete session.nameVariantOptions;
      } else if (denied) {
        // Always go to letter-by-letter spelling — first name first, then last name
        session.nameVariantPending = 'spelling_first';
        return res.type('text/xml').send(twiml(gather(gatherUrl,
          `No problem — let's get this right. Please spell your first name, one letter at a time.`, v
        )));
      } else if (session.nameVariantPending === 'spelling_first') {
        const parsedFirst = parseLetterStrict(speech).trim();
        if (parsedFirst.length >= 2) {
          session.name = parsedFirst.charAt(0).toUpperCase() + parsedFirst.slice(1).toLowerCase();
        }
        if (session.lastName && session.lastName.length >= 2) {
          session.nameVariantPending = 'spelling_last_confirm';
          const lastSpelledPlain = session.lastName.toUpperCase().split('').join('. ');
          return res.type('text/xml').send(twiml(
            gatherF(session, gatherUrl,
              `Got it — ${session.name}. Now your last name — is that ${lastSpelledPlain}? Say yes, or say no to correct it.`
            )
          ));
        }
        delete session.nameVariantPending;
        delete session.nameVariantOptions;
      } else if (session.nameVariantPending === 'spelling_last_confirm') {
        const confirmedLC = /\byes\b|\byeah\b|\byep\b|\bcorrect\b|\bright\b/.test(lower);
        if (confirmedLC) {
          delete session.nameVariantPending;
          delete session.nameVariantOptions;
        } else {
          session.nameVariantPending = 'spelling_last';
          return res.type('text/xml').send(twiml(gather(gatherUrl,
            `No problem — please spell your last name, one letter at a time.`, v
          )));
        }
      } else if (session.nameVariantPending === 'spelling_last') {
        const parsedLast = parseLetterStrict(speech).trim();
        if (parsedLast.length >= 2) {
          session.lastName = parsedLast.charAt(0).toUpperCase() + parsedLast.slice(1).toLowerCase();
        }
        delete session.nameVariantPending;
        delete session.nameVariantOptions;
      } else if (session.nameVariantPending === 'spelling') {
        // legacy single-name correction path
        const corrected = speech.trim().replace(/\s+/g, '');
        if (corrected.length >= 2) {
          session.name = corrected.charAt(0).toUpperCase() + corrected.slice(1).toLowerCase();
        }
        delete session.nameVariantPending;
        delete session.nameVariantOptions;
      } else {
        // Caller said something other than yes/no — treat it as their corrected name
        const altName = speech.trim().split(/\s+/)[0];
        if (altName && altName.length >= 2 && !/\b(yes|no|nope|yeah|correct)\b/.test(lower)) {
          session.name = altName.charAt(0).toUpperCase() + altName.slice(1).toLowerCase();
        }
        delete session.nameVariantPending;
        delete session.nameVariantOptions;
      }

      const distressNV = detectDistress(speech);
      if (distressNV.emergency) {
        session.phase = 'emergency_check';
        return res.type('text/xml').send(twiml(
          gather(gatherUrl, `Before anything else — are you or anyone with you in immediate danger right now?`, v)
        ));
      }
      // Skip mobile_check — assume mobile (SMS capable) for everyone and go straight to routing.
      session.hasSms = true;
      session.phase  = 'routing';
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, PHONE_ROUTING_PROMPT(session.name))));
    }

    const nameParts = speech.trim().split(/\s+/).filter(w => w.length >= 2);
    const firstName = nameParts[0] || '';
    const lastName  = nameParts.slice(1).join(' ') || '';
    const greetingWord = /^(hello|hi|hey|yes|yeah|okay|ok|sure|what|huh|um|uh|yo|howdy|greetings|help|there|good|great|fine|thanks|thank)$/i;
    if (firstName.length < 2 || greetingWord.test(firstName)) {
      return res.type('text/xml').send(twiml(
        gather(gatherUrl, "I didn't catch that. May I have your first and last name?", v)
      ));
    }
    session.name     = firstName;
    session.lastName = lastName;

    // Check for emergency keywords even in the name response
    const distress = detectDistress(speech);
    if (distress.emergency) {
      session.phase = 'emergency_check';
      return res.type('text/xml').send(twiml(
        gather(gatherUrl, `Before anything else — are you or anyone with you in immediate danger right now? Do you need emergency services?`, v)
      ));
    }

    const fullName = lastName ? `${firstName} ${lastName}` : firstName;
    const nameGroup = PHONETIC_NAME_GROUPS.find(g =>
      g.some(n => n.toLowerCase() === firstName.toLowerCase())
    );
    session.nameVariantPending = true;
    if (nameGroup && nameGroup.length > 1) {
      const alternatives = nameGroup.filter(n => n.toLowerCase() !== firstName.toLowerCase());
      session.nameVariantOptions = alternatives;
      const altListText = alternatives.slice(0, 2).join(' or ');
      return res.type('text/xml').send(twiml(
        gatherF(session, gatherUrl,
          `I have ${fullName}. Some names sound similar — is the first name ${firstName}, or could it be ${altListText}? Say yes if ${firstName} is correct, or say no to spell it out.`
        )
      ));
    }
    session.nameVariantOptions = [];
    return res.type('text/xml').send(twiml(
      gatherF(session, gatherUrl,
        `Nice to meet you, ${fullName}! Is that the correct name? Say yes to continue, or say no if I need to fix it.`
      )
    ));
  }

  // mobile_check phase removed — assume SMS capable, already handled above

  // ── Post-miss appointment type: ask phone vs in-person after attorney unavailable ──
  // Same detection as appt_type_select but skips re-dialing — goes straight to scheduling.
  if (session.phase === 'appt_type_after_miss') {
    const lower = speech.toLowerCase();
    const pickedPhone    = /phone|call.*back|by phone|over.*phone|tele|telephone/.test(lower);
    const pickedInPerson = /in.?person|come in|visit|office|meet.*you|see.*you/.test(lower);

    if (!pickedPhone && !pickedInPerson) {
      return res.type('text/xml').send(twiml(
        gather(gatherUrl, P(session,
          `I didn't catch that. Would you prefer a phone consultation where we call you back, or an in-person visit to our office? Please say phone or in-person.`,
          `No le escuché bien. ¿Prefiere una consulta telefónica o una visita en persona? Por favor diga teléfono o en persona.`
        ), v)
      ));
    }

    session.apptType = pickedPhone ? 'phone' : 'in-person';
    session.phase    = 'appointment';
    session.step     = session.apptMatter ? 1 : 0;

    const primaryCalAm = session.attorneys?.find(a => a.calendar_url)?.calendar_url || null;
    const slotsAm = await findAvailableSlots({
      calendarUrl: primaryCalAm,
      tz:        session.firmTz    || 'America/Chicago',
      workOpen:  session.firmOpen  || '09:00',
      workClose: session.firmClose || '17:00',
    });
    session.availableSlots = slotsAm;
    const apptTypeLabelAm = pickedPhone ? 'phone consultation' : 'in-person visit';
    if (slotsAm.length > 0) {
      const optsAm = slotsAm.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
      return res.type('text/xml').send(twiml(gather(gatherUrl,
        `Here are the next available times for your ${apptTypeLabelAm}: ${optsAm}. Which works best?`, v)));
    }
    const firstStep = PHONE_APPT_STEPS[session.step];
    return res.type('text/xml').send(twiml(gather(gatherUrl, firstStep.prompt(), v)));
  }

  // ── Appointment type selection: caller says "phone" or "in-person" ──────────
  if (session.phase === 'appt_type_select') {
    const lower = speech.toLowerCase();
    const pickedPhone    = /phone|call.*back|by phone|over.*phone|tele|telephone/.test(lower);
    const pickedInPerson = /in.?person|come in|visit|office|meet.*you|see.*you/.test(lower);

    if (!pickedPhone && !pickedInPerson) {
      return res.type('text/xml').send(twiml(
        gather(gatherUrl, P(session,
          `I'm sorry, I didn't catch that. Would you prefer a phone consultation, or an in-person visit to the office? Please say phone or in-person.`,
          `Lo siento, no le escuché bien. ¿Prefiere una consulta por teléfono o una visita en persona? Por favor diga teléfono o en persona.`
        ), v)
      ));
    }

    session.apptType = pickedPhone ? 'phone' : 'in-person';

    const FALLBACK_ATTORNEY_ATS = { name: 'an attorney', phone: '+18302653957' };
    const dialableAttyAts = findSmartAttorney(session);

    if (dialableAttyAts) {
      session.phase = 'holding-for-appt';
      const screenUrlAts = `${APP_URL}/api/phone/screen-call?name=${encodeURIComponent(session.name || 'a client')}`;
      const apptLabel = session.apptType === 'phone' ? 'phone consultation' : 'in-person visit';
      return res.type('text/xml').send(twiml(
        say(P(session,
          `${session.apptType === 'phone' ? "Great, we'll set up a phone consultation for you." : "Perfect, let's get you scheduled for an in-person visit."} Please hold while I check availability.`,
          `${session.apptType === 'phone' ? 'Perfecto, coordinaremos una consulta telefónica.' : 'Perfecto, coordinaremos una visita en persona.'} Un momento por favor.`
        ), v) +
        `<Dial timeout="15" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">` +
        `<Number url="${screenUrlAts}" method="POST">${dialableAttyAts.phone}</Number>` +
        `</Dial>`
      ));
    }

    // No attorney phone — go straight to scheduling
    session.phase = 'appointment';
    session.step  = 0;
    const primaryCalAts = session.attorneys?.find(a => a.calendar_url)?.calendar_url || null;
    const slotsAts = await findAvailableSlots({
      calendarUrl: primaryCalAts,
      tz:        session.firmTz    || 'America/Chicago',
      workOpen:  session.firmOpen  || '09:00',
      workClose: session.firmClose || '17:00',
    });
    session.availableSlots = slotsAts;
    if (slotsAts.length > 0) {
      const optsAts = slotsAts.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
      const apptTypeLabelAts = session.apptType === 'phone' ? 'phone consultation' : 'in-person visit';
      const slotPromptAts = `I have ${slotsAts.length} open times for your ${apptTypeLabelAts}: ${optsAts}. Which works best?`;
      return res.type('text/xml').send(twiml(gather(gatherUrl, slotPromptAts, v)));
    }
    return res.type('text/xml').send(twiml(gather(gatherUrl, PHONE_APPT_STEPS[0].prompt(), v)));
  }

  // ── Routing: speak with attorney, schedule phone or in-person appointment ──
  if (session.phase === 'routing') {
    session.intent = speech;
    const lower = speech.toLowerCase();

    // Emergency check at routing phase too
    const distress = detectDistress(speech);
    if (distress.emergency) {
      session.phase = 'emergency_check';
      return res.type('text/xml').send(twiml(
        gather(gatherUrl, `I want to make sure you are safe first. Do you or anyone with you need emergency services right now?`, v)
      ));
    }

    const wantsPhoneAppt   = /phone.*consult|consult.*phone|phone.*appoint|call.*back|schedule.*call|schedule.*phone|phone.*schedul|consultation|by phone|over the phone|phone appointment/.test(lower);
    const wantsInPersonAppt = /appoint|schedul|meet|come in|visit|in.?person|office|see|in person/.test(lower);
    const wantsSpeakNow    = /speak|talk|attorney|lawyer|someone|representative|live person|right now|now|connect/.test(lower);
    const wantsAppt = wantsPhoneAppt || wantsInPersonAppt;

    // Any attorney with a phone — try to connect regardless of status toggle.
    // Fallback number used if no attorney is configured in the DB.
    const FALLBACK_ATTORNEY = { name: 'an attorney', phone: '+18302653957' };
    const dialableAtty = findSmartAttorney(session);

    // Caller wants to speak with someone live → try to connect immediately
    if (wantsSpeakNow && !wantsAppt && dialableAtty) {
      session.phase    = 'holding-for-appt';
      session.apptType = 'intake';
      const screenUrl  = `${APP_URL}/api/phone/screen-call?name=${encodeURIComponent(session.name || 'a client')}`;
      console.log(`Phone: ${session.name} wants to speak with attorney — trying live connect with ${dialableAtty.name} (${dialableAtty.phone})`);
      return res.type('text/xml').send(twiml(
        say(`Of course, ${session.name}. Please hold for just a moment while I check if the attorney is available right now.`, v) +
        `<Dial timeout="15" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">` +
        `<Number url="${screenUrl}" method="POST">${dialableAtty.phone}</Number>` +
        `</Dial>`
      ));
    }

    if (wantsAppt) {
      // Always ask explicitly — never auto-pick appointment type
      if (!wantsPhoneAppt || !wantsInPersonAppt) {
        session.phase = 'appt_type_select';
        return res.type('text/xml').send(twiml(
          gather(gatherUrl, P(session,
            `Would you prefer a phone consultation where we call you back, or an in-person visit to our office? Just say phone or in-person.`,
            `¿Prefiere una consulta telefónica donde le llamemos, o una visita en persona a nuestra oficina? Solo diga teléfono o en persona.`
          ), v)
        ));
      }
      session.apptType = wantsPhoneAppt ? 'phone' : 'in-person';

      // For in-person or phone appt: try to connect with any attorney with a phone first
      if (dialableAtty) {
        session.phase = 'holding-for-appt';
        const screenUrl = `${APP_URL}/api/phone/screen-call?name=${encodeURIComponent(session.name || 'a client')}`;
        console.log(`Phone: ${session.name} wants ${session.apptType} — trying live connect with ${dialableAtty.name} (${dialableAtty.phone})`);
        return res.type('text/xml').send(twiml(
          say(`Of course, ${session.name}. Please hold for just a moment while I check if the attorney is available to speak with you right now.`, v) +
          `<Dial timeout="15" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">` +
          `<Number url="${screenUrl}" method="POST">${dialableAtty.phone}</Number>` +
          `</Dial>`
        ));
      }

      // No attorney phone on file — go straight to scheduling
      session.phase = 'appointment';
      session.step  = 0;
      const primaryCal = session.attorneys?.find(a => a.calendar_url)?.calendar_url || null;
      const slots = await findAvailableSlots({
        calendarUrl: primaryCal,
        tz:        session.firmTz    || 'America/Chicago',
        workOpen:  session.firmOpen  || '09:00',
        workClose: session.firmClose || '17:00',
      });
      session.availableSlots = slots;
      if (slots.length > 0) {
        const opts = slots.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
        const apptTypeLabel = session.apptType === 'phone' ? 'phone consultation' : 'in-person visit';
        const slotPrompt = `I have ${slots.length} open times available for your ${apptTypeLabel}: ${opts}. Which works best — just say option 1, 2, ${slots.length > 2 ? '3,' : ''} or another choice?`;
        return res.type('text/xml').send(twiml(gather(gatherUrl, slotPrompt, v)));
      }
      return res.type('text/xml').send(twiml(gather(gatherUrl, PHONE_APPT_STEPS[0].prompt(), v)));
    } else {
      session.phase = 'intake';
      session.step  = 0;
      if (distress.crisis || distress.emotional) {
        session.distressed = true;
      }
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, getPhoneIntakeSteps(session)[0].prompt(session))));
    }
  }

  // ── Mid-call pivot: caller changes their mind during intake or appointment ──
  if (session.phase === 'intake' || session.phase === 'appointment') {
    const lowerPivot = speech.toLowerCase();

    // Wants to speak to a live attorney right now
    const pivotLive = /speak.*attorney|talk.*attorney|speak.*lawyer|talk.*lawyer|transfer.*attorney|connect.*attorney|speak.*someone.*now|live.*person/.test(lowerPivot);

    // Wants to switch appointment type (broader matching for natural speech)
    const pivotPhone = !pivotLive && (
      /phone.*instead|phone.*call|switch.*phone|by phone|over.*phone|rather.*phone|do.*phone|phone.*work|change.*phone|phone.*visit|phone.*consult|call.*instead/.test(lowerPivot)
    );
    const pivotPerson = !pivotLive && !pivotPhone && (
      /in.?person.*instead|come in|switch.*in.?person|rather.*in.?person|visit.*instead|office.*instead|in.?person.*visit|in.?person.*work/.test(lowerPivot)
    );

    const FALLBACK_ATTORNEY_PIVOT = { name: 'an attorney', phone: '+18302653957' };
    const dialableAttyPivot = findSmartAttorney(session);

    if (pivotLive && dialableAttyPivot) {
      session.phase    = 'holding-for-appt';
      session.apptType = 'intake';
      const screenUrlP = `${APP_URL}/api/phone/screen-call?name=${encodeURIComponent(session.name || 'a client')}`;
      return res.type('text/xml').send(twiml(
        say(`Of course, ${session.name}. Let me check if an attorney is available right now — please hold.`, v) +
        `<Dial timeout="15" action="/api/phone/dial-fallback?sid=${encodeURIComponent(callSid)}" method="POST">` +
        `<Number url="${screenUrlP}" method="POST">${dialableAttyPivot.phone}</Number>` +
        `</Dial>`
      ));
    }

    // For type switches — just restart scheduling with the new type, no dialing needed
    if (pivotPhone || pivotPerson) {
      const newType = pivotPhone ? 'phone' : 'in-person';
      const label   = pivotPhone ? 'phone consultation' : 'in-person visit';
      session.apptType = newType;
      session.phase    = 'appointment';
      session.step     = 0;
      session.apptDay  = '';
      session.apptTime = '';
      session.apptSlot = '';
      if (session.availableSlots?.length > 0) {
        const opts = session.availableSlots.map((s, i) => `Option ${i + 1}: ${s.label}`).join('. ');
        return res.type('text/xml').send(twiml(gather(gatherUrl,
          `No problem — switching to a ${label}. Here are the available times: ${opts}. Which works best?`, v)));
      }
      return res.type('text/xml').send(twiml(gather(gatherUrl,
        `No problem — switching to a ${label}. ${PHONE_APPT_STEPS[0].prompt()}`, v)));
    }
  }

  // ── Intake: message + details for attorney follow-up ─────────────────────
  if (session.phase === 'intake') {
    const steps = getPhoneIntakeSteps(session);
    const currentField = steps[session.step]?.field;

    // Check for emergency at any point during intake
    const distress = detectDistress(speech);
    if (distress.emergency) {
      session.phase = 'emergency_check';
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, P(session,
        `I want to stop for a moment — do you or anyone with you need emergency services right now?`,
        `Quiero detenerme un momento — ¿usted o alguien con usted necesita servicios de emergencia ahora mismo?`
      ))));
    }

    // Email step: parse and confirm before finalising
    if (currentField === 'email') {
      if (noEmailDetected(speech)) {
        session.email = '';
        const skipMsg = P(session,
          `That is perfectly okay. ${contactClosingPhrase(session)} Your information has been sent to the attorneys and someone will be in touch soon. You are in good hands. Take care.`,
          `Está bien. Su información ha sido enviada a los abogados y alguien se comunicará con usted pronto. Está en buenas manos. Cuídese.`
        );
        phoneSessions.delete(callSid);
        sendPostCallSms(session.phone, session.name, '', session.firmName, session).catch(console.error);
        return res.type('text/xml').send(twiml(say(skipMsg, session.lang === 'es' ? VOICE_FEMALE_ES : v) + '<Hangup/>'));
      }
      const parsed = parseLetterStrict(speech);
      session.email            = parsed;
      session.emailRaw         = speech;
      session.emailAttempts    = 1;
      session.phase            = 'email_confirm';
      session.emailPhaseReturn = 'intake';
      const spelled = readEmail(parsed);
      const nameNote = emailNameNote(parsed, session);
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, P(session,
        `I have your email as: ${spelled}.${nameNote} Is that correct? Say yes or no.`,
        `Tengo su correo como: ${spelled}. ¿Es correcto? Diga sí o no.`
      ))));
    }

    // Garbled / too-short answer for substantive fields — re-ask before saving
    const MIN_LEN = { caseType: 3, description: 5, urgency: 2, name: 2 };
    const minLen = MIN_LEN[currentField] || 2;
    if (speech.length < minLen) {
      const reprompt = steps[session.step]?.prompt(session) || P(session, "Could you say that again?", "¿Podría repetir eso?");
      return res.type('text/xml').send(twiml(gatherF(session, gatherUrl,
        P(session, "I didn't quite catch that. ", "No escuché bien. ") + reprompt
      )));
    }

    session[currentField] = speech;
    session.step += 1;

    if (session.step >= steps.length) {
      // Reached completion without an email step (shouldn't happen but handle gracefully)
      const score  = scoreIntake(session);
      const urgent = score >= 8;
      const summary =
        `New IntakeAI Phone Lead (score: ${score}/10${urgent ? ' — URGENT' : ''})\n` +
        `Name:        ${fullName(session)}\n` +
        `Case Type:   ${session.caseType}\n` +
        `Description: ${session.description}\n` +
        `Urgency:     ${session.urgency}\n` +
        `Phone:       ${session.phone}\n` +
        `Email:       ${session.email}\n` +
        `Source:      ${session.source || 'phone'}\n` +
        `Time:        ${new Date().toLocaleString()}`;
      console.log('\n── PHONE LEAD ──────────────────\n' + summary + '\n────────────────────────────────');
      await saveLead({
        client_token: session.clientToken, name: fullName(session), phone: session.phone,
        email: session.email, case_type: session.caseType, description: session.description,
        urgency: session.urgency, score, source: session.source || 'phone',
        preferred_attorney: session.preferredAttorney || null, attorneys: session.attorneys || [],
        preferred_contact: session.preferredContact || null,
        caller_state: session.callerState || null, office_id: session.officeId || null,
      });
      phoneSessions.delete(callSid);
      sendPostCallSms(session.phone, session.name, session.email, session.firmName, session).catch(console.error);
      const holiday = getHolidayGreeting();
      const holidaySuffix = holiday ? ` ${holiday}!` : '';
      const closing = urgent
        ? P(session,
            `Thank you, ${session.name}. I have flagged your case as urgent. An attorney will reach out to you as soon as possible — please keep your phone nearby. You did the right thing by calling.${holidaySuffix} Take care.`,
            `Gracias, ${session.name}. He marcado su caso como urgente. Un abogado se comunicará con usted lo antes posible — por favor mantenga su teléfono cerca. Hizo lo correcto al llamar.${holidaySuffix} Cuídese.`
          )
        : P(session,
            `Thank you, ${session.name}. Everything has been sent to the attorneys and someone will follow up with you within one business day. You are in good hands.${holidaySuffix} Take care.`,
            `Gracias, ${session.name}. Todo ha sido enviado a los abogados y alguien se comunicará con usted dentro de un día hábil. Está en buenas manos.${holidaySuffix} Cuídese.`
          );
      return res.type('text/xml').send(twiml(say(closing, session.lang === 'es' ? VOICE_FEMALE_ES : v) + '<Hangup/>'));
    }

    const nextStep = steps[session.step];
    const nextPrompt = nextStep.prompt(session);
    return res.type('text/xml').send(twiml(
      nextStep.field === 'email'
        ? gatherSpell(session, gatherUrl, nextPrompt)
        : gatherF(session, gatherUrl, nextPrompt)
    ));
  }

  // ── Email confirm: read back parsed email and ask yes/no ──────────────────
  if (session.phase === 'email_confirm') {
    const lower     = speech.toLowerCase();
    const confirmed = /\b(yes|yeah|yep|correct|right|that.?s right|sure|good|perfect|uh.?huh|affirmative)\b/.test(lower);
    const denied    = !confirmed && /\b(no|nope|wrong|incorrect|that.?s wrong|not right|change|different|try again)\b/.test(lower);

    if (confirmed) {
      // ── Intake completion ─────────────────────────────────────────────────
      if (session.emailPhaseReturn === 'intake') {
        const score  = scoreIntake(session);
        const urgent = score >= 8;
        const summary =
          `New IntakeAI Phone Lead (score: ${score}/10${urgent ? ' — URGENT' : ''})\n` +
          `Name:        ${fullName(session)}\n` +
          `Case Type:   ${session.caseType}\n` +
          `Description: ${session.description}\n` +
          `Urgency:     ${session.urgency}\n` +
          `Phone:       ${session.phone}\n` +
          `Email:       ${session.email}\n` +
          `Source:      ${session.source || 'phone'}\n` +
          `Time:        ${new Date().toLocaleString()}`;
        console.log('\n── PHONE LEAD ──────────────────\n' + summary + '\n────────────────────────────────');
        await saveLead({
          client_token: session.clientToken, name: fullName(session), phone: session.phone,
          email: session.email, case_type: session.caseType, description: session.description,
          urgency: session.urgency, score, source: session.source || 'phone',
          preferred_attorney: session.preferredAttorney || null, attorneys: session.attorneys || [],
          preferred_contact: session.preferredContact || null,
          caller_state: session.callerState || null, office_id: session.officeId || null,
        });
        phoneSessions.delete(callSid);
        sendPostCallSms(session.phone, fullName(session), session.email, session.firmName, session).catch(console.error);
        const holiday = getHolidayGreeting();
        const holidaySuffix = holiday ? ` ${holiday}!` : '';
        const closing = urgent
          ? P(session,
              `Thank you, ${session.name}. I have flagged your case as urgent. An attorney will reach out to you as soon as possible — please keep your phone nearby. You did the right thing by calling.${holidaySuffix} Take care.`,
              `Gracias, ${session.name}. He marcado su caso como urgente. Un abogado se comunicará con usted lo antes posible — por favor mantenga su teléfono cerca. Hizo lo correcto al llamar.${holidaySuffix} Cuídese.`
            )
          : P(session,
              `Thank you, ${session.name}. Everything has been sent to the attorneys and someone will follow up with you within one business day. You are in good hands.${holidaySuffix} Take care.`,
              `Gracias, ${session.name}. Todo ha sido enviado a los abogados y alguien se comunicará con usted dentro de un día hábil. Está en buenas manos.${holidaySuffix} Cuídese.`
            );
        return res.type('text/xml').send(twiml(say(closing, session.lang === 'es' ? VOICE_FEMALE_ES : v) + '<Hangup/>'));
      }
      // ── Appointment completion ────────────────────────────────────────────
      if (session.emailPhaseReturn === 'appointment') {
        console.log(`\n── APPOINTMENT ${session.apptSlot ? 'BOOKED' : 'REQUEST'} ──\nName: ${fullName(session)} | Slot: ${session.apptDay} | Matter: ${session.apptMatter}\n`);
        await saveLead({
          client_token: session.clientToken, name: fullName(session), phone: session.phone,
          email: session.email, appt_day: session.apptDay, appt_time: session.apptTime,
          appt_matter: session.apptMatter, appt_slot: session.apptSlot || null,
          score: 6, source: 'appointment',
          preferred_attorney: session.preferredAttorney || null, attorneys: session.attorneys || [],
          preferred_contact: session.preferredContact || null,
        });
        phoneSessions.delete(callSid);
        sendPostCallSms(session.phone, session.name, session.email, session.firmName, session).catch(console.error);
        const holiday = getHolidayGreeting();
        const holidaySuffix = holiday ? ` ${holiday}!` : '';
        const apptTypeLabel = session.apptType === 'phone'
          ? P(session, 'phone consultation', 'consulta telefónica')
          : P(session, 'appointment', 'cita');
        const slotConfirm = session.apptSlot
          ? P(session,
              `Your ${apptTypeLabel} is confirmed for ${session.apptDay}. A calendar invitation will be sent to ${session.email}.`,
              `Su ${apptTypeLabel} está confirmada para ${session.apptDay}. Se enviará una invitación de calendario a ${session.email}.`
            )
          : P(session,
              `Your ${apptTypeLabel} request for ${session.apptDay || 'the time you requested'} has been submitted. Someone will confirm with you at ${session.email} shortly.`,
              `Su solicitud de ${apptTypeLabel} para ${session.apptDay || 'el horario solicitado'} ha sido enviada. Alguien le confirmará a ${session.email} en breve.`
            );
        const closingLine = session.apptType === 'phone'
          ? P(session, `We will call you at your number on file at that time.`, `Le llamaremos al número que tenemos registrado en ese momento.`)
          : P(session, `We look forward to meeting you.`, `Esperamos conocerle pronto.`);
        return res.type('text/xml').send(twiml(
          say(`${P(session, 'Thank you', 'Gracias')}, ${session.name}. ${slotConfirm} ${closingLine}${holidaySuffix} ${P(session, 'Take care.', 'Cuídese.')}`, session.lang === 'es' ? VOICE_FEMALE_ES : v) + '<Hangup/>'
        ));
      }
    }

    // Not confirmed — one more spelling attempt, then send text
    if ((session.emailAttempts || 1) < 2) {
      session.emailAttempts = 2;
      session.phase = 'email_respell';
      return res.type('text/xml').send(twiml(
        gatherSpell(session, gatherUrl, P(session,
          `No problem — one more try. Please spell each letter slowly with a pause between them. For example: S... H... A... N... O... N, at, icloud, dot, com.`,
          `Sin problema — un intento más. Deletree cada letra lentamente con una pausa entre ellas.`
        ))
      ));
    }
    session.email = '';
    const canSms1 = !!(TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM) && session.hasSms !== false;
    const skipMsg = canSms1
      ? `That is perfectly okay. We are sending you a short link by text — just tap it to add your email and we will include it in your file. ` +
        (session.emailPhaseReturn === 'appointment'
          ? `Your appointment request has been received. We look forward to speaking with you. Take care.`
          : `Your information has been sent and someone will be in touch soon. You are in good hands. Take care.`)
      : `That is perfectly okay. We already have your phone number on file. ` +
        (session.emailPhaseReturn === 'appointment'
          ? `Your appointment request has been submitted and someone will reach out to confirm the details with you. Take care.`
          : `Your information has been sent to the team and an attorney will follow up with you directly within one business day. You are in good hands. Take care.`);
    phoneSessions.delete(callSid);
    sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(console.error);
    if (canSms1) sendEmailCaptureSms(session.phone, session.name).catch(console.error);
    return res.type('text/xml').send(twiml(say(skipMsg, v) + '<Hangup/>'));
  }

  // ── Email retry: one more attempt after first confirmation failed ─────────
  if (session.phase === 'email_retry') {
    if (noEmailDetected(speech)) {
      session.email = '';
      const canSmsR = !!(TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM) && session.hasSms !== false;
      const skipMsgR = canSmsR
        ? `That is perfectly okay. We are sending you a short link by text — just tap it to add your email. ` +
          (session.emailPhaseReturn === 'appointment'
            ? `Your appointment request has been received. We look forward to speaking with you. Take care.`
            : `Your information has been sent to the attorneys and someone will be in touch soon. You are in good hands. Take care.`)
        : `That is perfectly okay. We have your phone number on file. ` +
          (session.emailPhaseReturn === 'appointment'
            ? `Your appointment request has been submitted and someone will follow up with you directly. Take care.`
            : `Your information has been sent and an attorney will reach out to you within one business day. You are in good hands. Take care.`);
      phoneSessions.delete(callSid);
      sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(console.error);
      if (canSmsR) sendEmailCaptureSms(session.phone, session.name).catch(console.error);
      return res.type('text/xml').send(twiml(say(skipMsgR, v) + '<Hangup/>'));
    }
    const parsedR = parseSpokenEmail(speech);
    session.email         = parsedR;
    session.emailRaw      = speech;
    session.emailAttempts = 2;
    session.phase         = 'email_confirm';
    const spelledR = readEmail(parsedR);
    return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, P(session,
      `I have your email as: ${spelledR}. Is that correct? Say yes or no.`,
      `Tengo su correo como: ${spelledR}. ¿Es correcto? Diga sí o no.`
    ))));
  }

  // ── Email respell: letter-by-letter third attempt ─────────────────────────
  // Uses gatherSpell (default STT, no enhanced) so letters aren't auto-corrected to words.
  // Uses parseLetterStrict to map individual letter sounds (tee→t, ess→s, etc.)
  if (session.phase === 'email_respell') {
    if (noEmailDetected(speech)) {
      session.email = '';
      const canSmsRS = !!(TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM) && session.hasSms !== false;
      const skipMsgRS = canSmsRS
        ? `That is perfectly okay. We are sending you a short link by text — just tap it and type your email address. ` +
          (session.emailPhaseReturn === 'appointment'
            ? `Your appointment request has been received. We look forward to speaking with you. Take care.`
            : `Your information has been sent and someone will be in touch soon. You are in good hands. Take care.`)
        : `That is perfectly okay. We have your phone number on file. ` +
          (session.emailPhaseReturn === 'appointment'
            ? `Your appointment request has been submitted and someone will follow up with you directly. Take care.`
            : `Your information has been sent and an attorney will reach out to you within one business day. You are in good hands. Take care.`);
      phoneSessions.delete(callSid);
      sendPostCallSms(session.phone, fullName(session), '', session.firmName, session).catch(console.error);
      if (canSmsRS) sendEmailCaptureSms(session.phone, session.name).catch(console.error);
      return res.type('text/xml').send(twiml(say(skipMsgRS, v) + '<Hangup/>'));
    }
    const parsedRS = parseLetterStrict(speech);
    session.email         = parsedRS;
    session.emailRaw      = speech;
    session.emailAttempts = 3;
    session.phase         = 'email_confirm';
    const spelledRS = readEmail(parsedRS);
    return res.type('text/xml').send(twiml(gatherF(session, gatherUrl, P(session,
      `I have your email as: ${spelledRS}. Is that correct? Say yes or no.`,
      `Tengo su correo como: ${spelledRS}. ¿Es correcto? Diga sí o no.`
    ))));
  }

  // ── Appointment: schedule in-person visit ─────────────────────────────────
  if (session.phase === 'appointment') {
    const hasSlots = !!(session.availableSlots?.length);

    if (hasSlots) {
      // Calendar-aware flow: slot was offered in routing, caller picks one
      if (session.step === 0) {
        const lower = speech.toLowerCase();
        const idx = /\b(2|two|second)\b/.test(lower) ? 1
                  : /\b(3|three|third)\b/.test(lower) ? 2
                  : /\b(4|four|fourth)\b/.test(lower) ? 3 : 0;
        const chosen = session.availableSlots[Math.min(idx, session.availableSlots.length - 1)];
        session.apptSlot = chosen.iso;
        session.apptDay  = chosen.label;
        // Skip "what's this about" if we already captured it from the listen phase
        if (session.apptMatter) {
          session.step = 2;
          return res.type('text/xml').send(twiml(gatherSpell(session, gatherUrl,
            `Perfect! I have you down for ${chosen.label}. Please spell your email address one letter at a time so I can send your confirmation.`)));
        }
        session.step = 1;
        return res.type('text/xml').send(twiml(gather(gatherUrl,
          `Perfect! I have you down for ${chosen.label}. In a few words, what will this appointment be about — for example, a car accident, injury case, or divorce?`,
          v
        )));
      }
      if (session.step === 1) {
        session.apptMatter = speech;
        session.step = 2;
        return res.type('text/xml').send(twiml(gatherSpell(session, gatherUrl,
          "Almost done. Please spell your email address one letter at a time so I can send your calendar invitation.")));
      }
      if (session.step === 2) {
        // Email step — parse, confirm, then complete from email_confirm
        if (noEmailDetected(speech)) {
          session.email = '';
          const skipMsg = `That is perfectly okay. ${contactClosingPhrase(session)} Your appointment request has been received. We look forward to speaking with you. Take care.`;
          phoneSessions.delete(callSid);
          sendPostCallSms(session.phone, session.name, '', session.firmName, session).catch(console.error);
          return res.type('text/xml').send(twiml(say(skipMsg, v) + '<Hangup/>'));
        }
        const parsed = parseSpokenEmail(speech);
        session.email            = parsed;
        session.emailRaw         = speech;
        session.emailAttempts    = 1;
        session.phase            = 'email_confirm';
        session.emailPhaseReturn = 'appointment';
        const spelled = readEmail(parsed);
        const apptNameNote = emailNameNote(parsed, session);
        return res.type('text/xml').send(twiml(
          gather(gatherUrl,
            `Got it. Let me read that back — ${spelled}.${apptNameNote} Is that correct? Say yes or no.`, v)
        ));
      }
    } else {
      // Free-form fallback (no calendar connected or fully booked)
      const steps = PHONE_APPT_STEPS;
      // Skip apptMatter step if already captured — return immediately to ask the next question
      if (steps[session.step]?.field === 'apptMatter' && session.apptMatter) {
        session.step += 1;
        const skipToStep = steps[session.step];
        if (skipToStep) {
          return res.type('text/xml').send(twiml(
            skipToStep.field === 'email'
              ? gatherSpell(session, gatherUrl, skipToStep.prompt())
              : gather(gatherUrl, skipToStep.prompt(), v)
          ));
        }
      }
      // Email step: parse and confirm
      if (steps[session.step]?.field === 'email') {
        if (noEmailDetected(speech)) {
          session.email = '';
          const skipMsg = `That is perfectly okay. ${contactClosingPhrase(session)} Your appointment request has been received. We look forward to speaking with you. Take care.`;
          phoneSessions.delete(callSid);
          sendPostCallSms(session.phone, session.name, '', session.firmName, session).catch(console.error);
          return res.type('text/xml').send(twiml(say(skipMsg, v) + '<Hangup/>'));
        }
        const parsed = parseSpokenEmail(speech);
        session.email            = parsed;
        session.emailRaw         = speech;
        session.emailAttempts    = 1;
        session.phase            = 'email_confirm';
        session.emailPhaseReturn = 'appointment';
        const spelled = readEmail(parsed);
        const freeNameNote = emailNameNote(parsed, session);
        return res.type('text/xml').send(twiml(
          gather(gatherUrl,
            `Got it. Let me read that back — ${spelled}.${freeNameNote} Is that correct? Say yes or no.`, v)
        ));
      }
      session[steps[session.step].field] = speech;
      session.step += 1;
      if (session.step < steps.length) {
        const apptNextStep = steps[session.step];
        return res.type('text/xml').send(twiml(
          apptNextStep.field === 'email'
            ? gatherSpell(session, gatherUrl, apptNextStep.prompt())
            : gather(gatherUrl, apptNextStep.prompt(), v)
        ));
      }
    }
  }

  return res.type('text/xml').send(twiml(say("I'm sorry, something went wrong. Please call back.", v) + '<Hangup/>'));
  } catch (e) { safeErr(e); }
});

// ── Connector fire engine ─────────────────────────────────────────────────────
async function fireConnectors(clientToken, lead) {
  if (!dbPool || !clientToken) return;
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_connectors WHERE client_token=$1 AND direction='outbound' AND enabled=TRUE`,
      [clientToken]
    );
    const APP = process.env.APP_URL || 'https://www.myintakeai.com';
    const payload = {
      event:     'lead.created',
      timestamp: new Date().toISOString(),
      lead: {
        id:               lead.lead_token,
        name:             lead.name             || null,
        phone:            lead.phone            || null,
        email:            lead.email            || null,
        city:             lead.city             || null,
        state:            lead.state            || null,
        zip:              lead.zip              || null,
        case_type:        lead.case_type        || null,
        description:      lead.description      || null,
        urgency:          lead.urgency          || null,
        score:            lead.score            || 50,
        source:           lead.source           || null,
        preferred_contact: lead.preferred_contact || null,
        appt_day:         lead.appt_day         || null,
        appt_time:        lead.appt_time        || null,
        appt_matter:      lead.appt_matter      || null,
        created_at:       lead.created_at       || new Date().toISOString(),
        claim_url:        `${APP}/claim/${lead.lead_token}`,
      },
    };
    const body = JSON.stringify(payload);
    for (const connector of rows) {
      if (!connector.url) continue;
      try {
        const headers = { 'Content-Type': 'application/json', 'X-IntakeAI-Event': 'lead.created' };
        if (connector.secret) {
          headers['X-IntakeAI-Signature'] = `sha256=${createHmac('sha256', connector.secret).update(body).digest('hex')}`;
        }
        if (connector.api_key) headers['Authorization'] = `Bearer ${connector.api_key}`;
        const resp = await fetch(connector.url, { method: 'POST', headers, body, signal: AbortSignal.timeout(8000) });
        await dbPool.query(`UPDATE intakeai_connectors SET last_status=$1, last_fired_at=NOW() WHERE id=$2`, [resp.status, connector.id]);
        console.log(`Connector [${connector.label || connector.platform}]: ${connector.url} → ${resp.status}`);
      } catch (err) {
        await dbPool.query(`UPDATE intakeai_connectors SET last_status=0, last_fired_at=NOW() WHERE id=$1`, [connector.id]).catch(() => {});
        console.error(`Connector failed [${connector.label}]: ${err.message}`);
      }
    }
  } catch (e) {
    console.error('fireConnectors error:', e.message);
  }
}

// ── Inbound connector — receive leads from Lawyers.com, Martindale-Nolo, Avvo, FindLaw ──
// Each platform sends a slightly different format; this endpoint normalizes all of them.
app.post('/api/connectors/inbound/:clientToken', async (req, res) => {
  res.sendStatus(200); // reply immediately so the platform doesn't retry
  const { clientToken } = req.params;
  if (!clientToken || !dbPool) return;

  // Detect and normalize platform format
  const b = req.body || {};

  // Martindale-Nolo / Lawyers.com format
  const name        = b.name       || b.first_name && `${b.first_name} ${b.last_name||''}`.trim() || b.contact_name || '';
  const phone       = b.phone      || b.phone_number || b.PhoneNumber || b.telephone || '';
  const email       = b.email      || b.email_address || b.EmailAddress || '';
  const city        = b.city       || b.City || '';
  const state       = b.state      || b.State || '';
  const zip         = b.zip        || b.zip_code || b.ZipCode || b.postal_code || '';
  const caseType    = b.area_of_concern || b.practice_area || b.PracticeArea || b.legal_matter || b.case_type || b.category || '';
  const description = b.description || b.legal_description || b.message || b.notes || b.comments || '';
  const source      = b.source     || req.headers['x-source'] || 'external';

  if (!phone && !email) {
    console.log(`Inbound connector: no phone or email — skipping`);
    return;
  }

  try {
    const { rows } = await dbPool.query(`SELECT firm_name FROM intakeai_clients WHERE client_token=$1`, [clientToken]);
    const attorneys = await dbPool.query(`SELECT * FROM intakeai_attorneys WHERE client_token=$1`, [clientToken]);
    await saveLead({
      client_token: clientToken,
      name, phone, email, city, state, zip,
      case_type:   caseType,
      description,
      score:       65,
      source,
      attorneys:   attorneys.rows || [],
    });
    console.log(`Inbound connector: lead saved for ${clientToken} from ${source} — ${name || phone}`);
  } catch (e) {
    console.error('Inbound connector error:', e.message);
  }
});

// ── Connector management API ──────────────────────────────────────────────────
app.get('/api/connectors', requireAttorneyAuth, async (req, res) => {
  try {
    const { rows } = await dbPool.query(
      `SELECT id, label, direction, platform, url, enabled, last_status, last_fired_at, created_at
       FROM intakeai_connectors WHERE client_token=$1 ORDER BY created_at DESC`,
      [req.attorney.client_token]
    );
    // Also return this firm's inbound URL
    const inboundUrl = `${process.env.APP_URL || 'https://www.myintakeai.com'}/api/connectors/inbound/${req.attorney.client_token}`;
    res.json({ connectors: rows, inbound_url: inboundUrl });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/connectors', requireAttorneyAuth, async (req, res) => {
  const { label, platform = 'webhook', url, secret, api_key } = req.body;
  if (!url) return res.status(400).json({ error: 'url required' });
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_connectors (client_token, label, direction, platform, url, secret, api_key)
       VALUES ($1,$2,'outbound',$3,$4,$5,$6) RETURNING id`,
      [req.attorney.client_token, label || platform, platform, url, secret || null, api_key || null]
    );
    res.json({ id: rows[0].id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/connectors/:id', requireAttorneyAuth, async (req, res) => {
  const { enabled } = req.body;
  try {
    await dbPool.query(
      `UPDATE intakeai_connectors SET enabled=$1 WHERE id=$2 AND client_token=$3`,
      [enabled, req.params.id, req.attorney.client_token]
    );
    res.sendStatus(204);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/connectors/:id', requireAttorneyAuth, async (req, res) => {
  try {
    await dbPool.query(`DELETE FROM intakeai_connectors WHERE id=$1 AND client_token=$2`, [req.params.id, req.attorney.client_token]);
    res.sendStatus(204);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/connectors/:id/test', requireAttorneyAuth, async (req, res) => {
  try {
    const { rows } = await dbPool.query(`SELECT * FROM intakeai_connectors WHERE id=$1 AND client_token=$2`, [req.params.id, req.attorney.client_token]);
    if (!rows[0]) return res.status(404).json({ error: 'Not found' });
    const c = rows[0];
    const APP = process.env.APP_URL || 'https://www.myintakeai.com';
    const testPayload = JSON.stringify({
      event: 'lead.test',
      timestamp: new Date().toISOString(),
      lead: { id: 'test_000', name: 'Test Lead', phone: '+15005550006', email: 'test@example.com', case_type: 'Personal Injury', description: 'This is a test lead from IntakeAI', score: 75, source: 'test', claim_url: `${APP}/claim/test` },
    });
    const headers = { 'Content-Type': 'application/json', 'X-IntakeAI-Event': 'lead.test' };
    if (c.secret)  headers['X-IntakeAI-Signature'] = `sha256=${createHmac('sha256', c.secret).update(testPayload).digest('hex')}`;
    if (c.api_key) headers['Authorization'] = `Bearer ${c.api_key}`;
    const resp = await fetch(c.url, { method: 'POST', headers, body: testPayload, signal: AbortSignal.timeout(8000) });
    await dbPool.query(`UPDATE intakeai_connectors SET last_status=$1, last_fired_at=NOW() WHERE id=$2`, [resp.status, c.id]);
    res.json({ status: resp.status, ok: resp.ok });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Save Lead & Alert Attorneys ───────────────────────────────────────────────
async function saveLead(leadData) {
  const APP = process.env.APP_URL || 'https://www.myintakeai.com';
  const leadToken = generateToken(16);
  const lead = { lead_token: leadToken, created_at: new Date().toISOString(), ...leadData };

  if (dbPool) {
    try {
      // Normalize score to 0-100 scale (phone/chat leads arrive on 0-10)
      const rawScore = leadData.score || 5;
      const normalizedScore = rawScore <= 10 ? rawScore * 10 : rawScore;

      // Resolve office_id: explicit > first attorney's office > state lookup
      let resolvedOfficeId = leadData.office_id || null;
      if (!resolvedOfficeId && leadData.attorneys?.length) {
        resolvedOfficeId = leadData.attorneys.find(a => a.office_id)?.office_id || null;
      }
      if (!resolvedOfficeId && leadData.caller_state && leadData.client_token) {
        const { rows: offRows } = await dbPool.query(
          `SELECT id FROM intakeai_offices WHERE client_token=$1 AND state_code=$2 AND active=TRUE LIMIT 1`,
          [leadData.client_token, leadData.caller_state]
        ).catch(() => ({ rows: [] }));
        resolvedOfficeId = offRows[0]?.id || null;
      }

      await dbPool.query(
        `INSERT INTO intakeai_leads
         (lead_token, client_token, name, phone, email, case_type, description,
          urgency, appt_day, appt_time, appt_matter, appt_slot, score, source, preferred_attorney,
          preferred_contact, caller_phone, caller_state, office_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [leadToken, leadData.client_token||null, leadData.name||null, leadData.phone||null,
         leadData.email||null, leadData.case_type||null, leadData.description||null,
         leadData.urgency||null, leadData.appt_day||null, leadData.appt_time||null,
         leadData.appt_matter||null, leadData.appt_slot||null,
         normalizedScore, leadData.source||'phone',
         leadData.preferred_attorney||null,
         leadData.preferred_contact||null, leadData.caller_phone||null,
         leadData.caller_state||null, resolvedOfficeId]
      );
      // Log lead creation to activity timeline
      logLeadActivity(leadToken, leadData.client_token, 'created',
        `Lead received via ${leadData.source || 'phone'}${leadData.case_type ? ` · ${leadData.case_type}` : ''}`,
        { source: leadData.source, case_type: leadData.case_type }
      ).catch(() => {});

      // Auto-enroll in matching follow-up sequences (fire-and-forget)
      if (leadData.client_token) {
        dbPool.query(`
          SELECT id FROM intakeai_followup_sequences
          WHERE client_token=$1 AND auto_enroll=TRUE AND active=TRUE
            AND (case_type_slug IS NULL OR $2 ILIKE '%' || case_type_slug || '%')
            AND (trigger_status='new' OR trigger_status IS NULL)
        `, [leadData.client_token, leadData.case_type || '']).then(({ rows: autoSeqs }) => {
          for (const seq of autoSeqs) {
            enrollInSequence(seq.id, leadData.client_token, leadToken, null, 'auto').catch(() => {});
          }
        }).catch(() => {});
      }

      // Conflict of interest check (parallel with distribution; never blocks)
      checkConflicts(leadData.client_token, leadToken, leadData.name, leadData.phone, leadData.email)
        .then(hits => {
          if (hits.length) {
            lead.conflict_hits = hits.length;
            lead.conflict_flag = true;
          }
        }).catch(() => {});

      // AI lead scoring (fire-and-forget; never blocks lead creation)
      scoreLeadWithAI(leadToken, leadData.client_token, leadData).catch(() => {});

      // Duplicate detection (fire-and-forget)
      detectDuplicates(leadToken, leadData.client_token, leadData).catch(() => {});

      // Workflow automation (fire-and-forget; evaluates lead_created rules)
      evaluateWorkflowRules(leadToken, leadData.client_token, 'lead_created', leadData).catch(() => {});

      // Auto-assign via distribution rules (before alert loop; ignore errors)
      try {
        const distToken = await assignLeadByDistribution(leadData.client_token, leadData.case_type, resolvedOfficeId);
        if (distToken) {
          await dbPool.query(
            `UPDATE intakeai_leads SET claimed_by=$1, attorney_status='new'
             WHERE lead_token=$2 AND claimed_by IS NULL`,
            [distToken, leadToken]
          );
          lead.auto_assigned_to = distToken;
          // Log auto-assignment
          logLeadActivity(leadToken, leadData.client_token, 'assignment',
            `Auto-assigned to attorney via distribution rules`,
            { attorney_token: distToken }
          ).catch(() => {});
        }
      } catch { /* distribution failure never blocks the lead */ }

      // Fire all outbound connectors (webhooks, Zapier, Clio, etc.)
      fireConnectors(leadData.client_token, lead).catch(() => {});
    } catch (e) {
      console.error('saveLead DB error:', e.message);
    }
  }

  // Run reasoning engine before sending attorney alert (4-second race so alert never delays)
  if (leadData.client_token) {
    try {
      const reasoning = await Promise.race([
        deepReasonLead(lead, leadData.client_token),
        new Promise(resolve => setTimeout(() => resolve(null), 4000)),
      ]);
      if (reasoning) {
        // Merge into lead object so buildLeadAlertEmail sees it
        lead.reasoning_json        = JSON.stringify(reasoning);
        lead.primary_matter        = reasoning.primary_matter;
        lead.retention_prob        = reasoning.retention_probability;
        lead.reasoning_conf        = reasoning.confidence;
        lead.reasoning_expl        = reasoning.explanation;
      }
    } catch { /* reasoning failed — alert continues without it */ }
  }

  // Send calendar invite to client if a real slot was booked
  let icsAttachment = null;
  if (leadData.appt_slot && leadData.email) {
    const primaryAtty = (leadData.attorneys || [])[0];
    icsAttachment = await sendCalendarInvite({
      clientName:     leadData.name,
      clientEmail:    leadData.email,
      apptSlot:       leadData.appt_slot,
      apptMatter:     leadData.appt_matter,
      attorneyName:   primaryAtty?.name,
      organizerEmail: primaryAtty?.email || FROM_EMAIL,
    });
  }

  // Alert attorneys with HTML email buttons — respecting firm hierarchy
  const attorneys = leadData.attorneys || [];
  if (attorneys.length > 0 && dbPool) {
    const urgent = (lead.score || 5) >= 8;
    // Filter by role: in-rotation always get alerts; partners only on urgent; managing partners never
    const eligible = attorneys.filter(a => {
      const role = a.role || 'associate';
      if (SILENT_ROLES.has(role)) return false;           // managing partner — dashboard only
      if (URGENT_ROLES.has(role) && !urgent) return false; // partner — urgent leads only
      return true;
    });
    // If caller requested a specific attorney, only alert that one (regardless of role)
    const targets = leadData.preferred_attorney
      ? attorneys.filter(a => a.name?.toLowerCase().includes(leadData.preferred_attorney.toLowerCase()))
      : eligible;
    const alertList = targets.length > 0 ? targets : eligible.slice(0, 1);

    for (const [i, atty] of alertList.entries()) {
      if (!atty.email) continue;
      const { html, text } = buildLeadAlertEmail({ lead, attorney: atty, APP });
      const urgent = (lead.score || 5) >= 8;
      const subj = leadData.appt_slot
        ? `📅 Appointment Booked — ${lead.name} (${lead.appt_day || ''})`
        : urgent
          ? `🚨 URGENT — ${lead.name} needs help now (${lead.case_type || lead.appt_matter || 'appointment'})`
          : `New ${lead.source === 'appointment' ? 'Appointment Request' : 'Lead'} — ${lead.name}`;
      // Attach .ics to attorney email too so they can add it to their calendar
      await sendHtmlEmail(atty.email, subj, html, text, icsAttachment || []);

      // Track for escalation
      if (dbPool) {
        await dbPool.query(
          `INSERT INTO intakeai_lead_alerts (lead_token, attorney_token, escalation_step) VALUES ($1,$2,$3)`,
          [leadToken, atty.attorney_token, i]
        ).catch(() => {});
      }

      // SMS alert too (brief)
      if (atty.phone) {
        const smsText = urgent
          ? `🚨 URGENT IntakeAI lead — ${lead.name} (${lead.case_type}). Claim: ${APP}/claim/${leadToken}/${atty.attorney_token}`
          : `New lead — ${lead.name}. Call: ${lead.phone || 'no phone'}. Claim: ${APP}/claim/${leadToken}/${atty.attorney_token}`;
        await sendSMS(atty.phone, smsText);
      }
    }
  } else if (NOTIFY_EMAIL) {
    // Fallback: no attorney list, notify owner
    const fallbackAtty = { attorney_token: 'owner', name: 'Owner', email: NOTIFY_EMAIL };
    const { html, text } = buildLeadAlertEmail({ lead, attorney: fallbackAtty, APP });
    await sendHtmlEmail(NOTIFY_EMAIL, `New IntakeAI Lead — ${lead.name}`, html, text);
    const ownerSms = lead.urgency === 'urgent' || lead.urgency === 'time_sensitive'
      ? `🚨 URGENT IntakeAI lead — ${lead.name} (${lead.case_type || 'unknown'}). Phone: ${lead.phone || 'none'}.`
      : `📋 New IntakeAI lead — ${lead.name} (${lead.case_type || 'unknown'}). Phone: ${lead.phone || 'none'}.`;
    await sendSMS(OWNER_PHONE, ownerSms);
  }

  // Non-blocking: score this lead against firm rules and log the decision
  if (leadData.client_token) {
    scoreAndLogLead(lead, leadData.client_token).catch(() => {});
  }

  return leadToken;
}

// ── Intelligence Engine ───────────────────────────────────────────────────────
// Firm Knowledge Brain + Confidence Scoring + Review Queue + Decision Log.
// Every intake decision is scored, logged, and queued for human review when
// confidence is below the threshold or a rule flag is triggered.

const REVIEW_CONFIDENCE_THRESHOLD = 70;

async function ensureIntelligenceTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_firm_rules (
      id           SERIAL PRIMARY KEY,
      client_token TEXT NOT NULL,
      category     TEXT NOT NULL DEFAULT 'custom',
      title        TEXT NOT NULL,
      rule_text    TEXT NOT NULL,
      applies_to   TEXT,
      priority     INTEGER DEFAULT 5,
      active       BOOLEAN DEFAULT TRUE,
      created_at   TIMESTAMPTZ DEFAULT NOW(),
      updated_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_review_queue (
      id               SERIAL PRIMARY KEY,
      client_token     TEXT NOT NULL,
      lead_token       TEXT,
      caller_name      TEXT,
      caller_phone     TEXT,
      call_summary     TEXT,
      ai_decision      TEXT,
      ai_reasoning     TEXT,
      confidence_score INTEGER,
      missing_info     TEXT,
      triggered_by     TEXT DEFAULT 'low_confidence',
      status           TEXT DEFAULT 'pending',
      reviewed_by      TEXT,
      override_notes   TEXT,
      correction       TEXT,
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      reviewed_at      TIMESTAMPTZ
    )
  `);
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_decision_log (
      id               SERIAL PRIMARY KEY,
      client_token     TEXT NOT NULL,
      lead_token       TEXT,
      decision_type    TEXT NOT NULL,
      input_summary    TEXT,
      decision         TEXT NOT NULL,
      confidence_score INTEGER,
      reasoning        TEXT,
      rules_applied    TEXT,
      outcome          TEXT DEFAULT 'pending',
      created_at       TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  console.log('[intelligence] Tables ready');
}

async function loadFirmRules(clientToken) {
  if (!dbPool || !clientToken) return [];
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_firm_rules WHERE client_token=$1 AND active=TRUE ORDER BY priority DESC, created_at ASC`,
      [clientToken]
    );
    return rows;
  } catch { return []; }
}

function buildRulesContext(rules) {
  if (!rules || rules.length === 0) return '';
  const grouped = {};
  for (const r of rules) {
    if (!grouped[r.category]) grouped[r.category] = [];
    grouped[r.category].push(r.rule_text);
  }
  const LABELS = {
    attorney_preference: 'Attorney Preferences',
    case_rejection:      'Cases We Do NOT Accept',
    routing_rule:        'Call Routing Rules',
    geographic_limit:    'Geographic Limits',
    pricing_rule:        'Pricing & Consultation Rules',
    office_rule:         'Office Rules',
    keyword_alert:       'Alert Keywords',
    custom:              'Other Firm Rules',
  };
  const lines = ['=== FIRM RULES — apply these to every intake decision ==='];
  for (const [cat, catRules] of Object.entries(grouped)) {
    lines.push(`\n${LABELS[cat] || cat}:`);
    catRules.forEach(r => lines.push(`  • ${r}`));
  }
  return lines.join('\n');
}

async function scoreIntakeDecision({ clientToken, callerSummary, proposedDecision, practiceArea, urgency }) {
  if (!anthropic) return { score: 75, reasoning: 'AI unavailable', missing_info: '', flags: [], review_needed: false };
  const rules = await loadFirmRules(clientToken);
  const rulesCtx = buildRulesContext(rules);

  const prompt = `You are an intake quality reviewer for a law firm. Evaluate this intake decision and return a confidence score.

${rulesCtx || 'No firm rules have been configured yet.'}

CALLER INFORMATION:
${callerSummary}

PROPOSED DECISION:
${proposedDecision}
Practice area classification: ${practiceArea || 'unknown'}
Urgency: ${urgency || 'normal'}

Respond with ONLY valid JSON, no markdown fences:
{"score":<0-100>,"reasoning":"<1-2 sentences>","missing_info":"<what would improve confidence>","flags":["<rule violations or concerns>"],"review_needed":<true|false>}

Score guide: 90+ very confident | 70-89 confident | 50-69 uncertain | <50 low confidence.`;

  try {
    const msg = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 300,
      messages: [{ role: 'user', content: prompt }],
    });
    const text = (msg.content[0]?.text || '').trim().replace(/```json?|```/g, '').trim();
    return JSON.parse(text);
  } catch {
    return { score: 75, reasoning: 'Scoring unavailable', missing_info: '', flags: [], review_needed: false };
  }
}

async function createReviewItem({ clientToken, leadToken, callerName, callerPhone, callSummary, aiDecision, aiReasoning, confidenceScore, missingInfo, triggeredBy }) {
  if (!dbPool) return;
  try {
    await dbPool.query(
      `INSERT INTO intakeai_review_queue
       (client_token, lead_token, caller_name, caller_phone, call_summary, ai_decision, ai_reasoning, confidence_score, missing_info, triggered_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [clientToken, leadToken||null, callerName||null, callerPhone||null, callSummary||null,
       aiDecision||null, aiReasoning||null, confidenceScore||null, missingInfo||null, triggeredBy||'low_confidence']
    );
  } catch (e) { console.error('createReviewItem:', e.message); }
}

async function logIntakeDecision({ clientToken, leadToken, decisionType, inputSummary, decision, confidenceScore, reasoning, rulesApplied }) {
  if (!dbPool) return;
  try {
    await dbPool.query(
      `INSERT INTO intakeai_decision_log (client_token, lead_token, decision_type, input_summary, decision, confidence_score, reasoning, rules_applied)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [clientToken, leadToken||null, decisionType, (inputSummary||'').substring(0,500),
       decision, confidenceScore||null, reasoning||null, rulesApplied ? JSON.stringify(rulesApplied) : null]
    );
  } catch (e) { console.error('logIntakeDecision:', e.message); }
}

async function scoreAndLogLead(lead, clientToken) {
  try {
    const callerSummary = [
      lead.name        ? `Name: ${lead.name}` : '',
      lead.phone       ? `Phone: ${lead.phone}` : '',
      lead.case_type   ? `Case type: ${lead.case_type}` : '',
      lead.description ? `Description: ${lead.description}` : '',
      lead.urgency     ? `Urgency: ${lead.urgency}` : '',
      lead.source      ? `Source: ${lead.source}` : '',
    ].filter(Boolean).join('\n');

    const proposedDecision = lead.preferred_attorney
      ? `Route to attorney: ${lead.preferred_attorney}`
      : 'Route to next available attorney (round-robin by rotation)';

    const scored = await scoreIntakeDecision({
      clientToken,
      callerSummary,
      proposedDecision,
      practiceArea: lead.case_type || lead.appt_matter || 'unknown',
      urgency:      lead.urgency || 'normal',
    });

    await logIntakeDecision({
      clientToken,
      leadToken:       lead.lead_token,
      decisionType:    'routing',
      inputSummary:    callerSummary,
      decision:        proposedDecision,
      confidenceScore: scored.score,
      reasoning:       scored.reasoning,
      rulesApplied:    scored.flags,
    });

    if (scored.score < REVIEW_CONFIDENCE_THRESHOLD || scored.review_needed || (scored.flags && scored.flags.length > 0)) {
      await createReviewItem({
        clientToken,
        leadToken:       lead.lead_token,
        callerName:      lead.name,
        callerPhone:     lead.phone,
        callSummary:     callerSummary.substring(0, 800),
        aiDecision:      proposedDecision,
        aiReasoning:     scored.reasoning,
        confidenceScore: scored.score,
        missingInfo:     scored.missing_info,
        triggeredBy:     scored.score < REVIEW_CONFIDENCE_THRESHOLD ? 'low_confidence' : 'rule_flag',
      });
    }
  } catch (e) {
    console.error('scoreAndLogLead:', e.message);
  }
}

// ── Intelligence API: Firm Rules ──────────────────────────────────────────────
app.get('/api/firm/rules', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ rules: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_firm_rules WHERE client_token=$1 ORDER BY category, priority DESC, created_at ASC`,
      [req.attorney.client_token]
    );
    res.json({ rules: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/firm/rules', requireAttorneyAuth, async (req, res) => {
  const { category, title, rule_text, applies_to, priority } = req.body;
  if (!category || !title || !rule_text) return res.status(400).json({ error: 'category, title, and rule_text are required' });
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_firm_rules (client_token, category, title, rule_text, applies_to, priority)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.attorney.client_token, category, title.trim(), rule_text.trim(), applies_to||null, priority||5]
    );
    res.json({ rule: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/firm/rules/:id', requireAttorneyAuth, async (req, res) => {
  const { title, rule_text, applies_to, priority, active, category } = req.body;
  const fields = [];
  const vals = [];
  let idx = 1;
  if (title      !== undefined) { fields.push(`title=$${idx++}`);      vals.push(title); }
  if (rule_text  !== undefined) { fields.push(`rule_text=$${idx++}`);   vals.push(rule_text); }
  if (applies_to !== undefined) { fields.push(`applies_to=$${idx++}`); vals.push(applies_to); }
  if (priority   !== undefined) { fields.push(`priority=$${idx++}`);   vals.push(priority); }
  if (active     !== undefined) { fields.push(`active=$${idx++}`);     vals.push(active); }
  if (category   !== undefined) { fields.push(`category=$${idx++}`);   vals.push(category); }
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
  fields.push(`updated_at=NOW()`);
  vals.push(req.params.id, req.attorney.client_token);
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_firm_rules SET ${fields.join(',')} WHERE id=$${idx} AND client_token=$${idx+1} RETURNING *`,
      vals
    );
    if (!rows.length) return res.status(404).json({ error: 'Rule not found' });
    res.json({ rule: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/firm/rules/:id', requireAttorneyAuth, async (req, res) => {
  try {
    await dbPool.query(`DELETE FROM intakeai_firm_rules WHERE id=$1 AND client_token=$2`, [req.params.id, req.attorney.client_token]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Intelligence API: Review Queue ────────────────────────────────────────────
app.get('/api/firm/review-queue', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ items: [], pending: 0 });
  try {
    const status = req.query.status || 'pending';
    const useFilter = status !== 'all';
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_review_queue WHERE client_token=$1${useFilter ? ' AND status=$2' : ''} ORDER BY created_at DESC LIMIT 100`,
      useFilter ? [req.attorney.client_token, status] : [req.attorney.client_token]
    );
    const { rows: [{ count }] } = await dbPool.query(
      `SELECT COUNT(*) FROM intakeai_review_queue WHERE client_token=$1 AND status='pending'`,
      [req.attorney.client_token]
    );
    res.json({ items: rows, pending: parseInt(count) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/firm/review-queue/:id', requireAttorneyAuth, async (req, res) => {
  const { status, override_notes, correction } = req.body;
  if (!status) return res.status(400).json({ error: 'status required' });
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_review_queue SET status=$1, reviewed_by=$2, override_notes=$3, correction=$4, reviewed_at=NOW()
       WHERE id=$5 AND client_token=$6 RETURNING *`,
      [status, req.attorney.name||'Attorney', override_notes||null, correction||null, req.params.id, req.attorney.client_token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Item not found' });
    res.json({ item: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Intelligence API: Decision Log ────────────────────────────────────────────
app.get('/api/firm/decision-log', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ decisions: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_decision_log WHERE client_token=$1 ORDER BY created_at DESC LIMIT 200`,
      [req.attorney.client_token]
    );
    res.json({ decisions: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Lead Escalation Timer ──────────────────────────────────────────────────────
// Runs every 60 seconds — escalates unclaimed leads to the next attorney in rotation
setInterval(async () => {
  if (!dbPool) return;
  try {
    // Find firms with unclaimed leads older than their escalation_minutes setting
    const { rows: staleleads } = await dbPool.query(`
      SELECT l.*, c.escalation_minutes
      FROM intakeai_leads l
      JOIN intakeai_clients c ON c.client_token = l.client_token
      WHERE l.status = 'new'
        AND l.created_at < NOW() - (c.escalation_minutes * interval '1 minute')
        AND l.client_token IS NOT NULL
    `);

    for (const lead of staleleads) {
      // Find all attorneys for this firm in order
      const { rows: attorneys } = await dbPool.query(
        `SELECT * FROM intakeai_attorneys WHERE client_token=$1 ORDER BY rotation_order ASC, id ASC`,
        [lead.client_token]
      );
      // Find who's already been alerted
      const { rows: alerted } = await dbPool.query(
        `SELECT attorney_token FROM intakeai_lead_alerts WHERE lead_token=$1`,
        [lead.lead_token]
      );
      const alertedTokens = new Set(alerted.map(a => a.attorney_token));
      // Escalate only to intake-eligible roles first; fall back to partners if all exhausted
      const inRotation = attorneys.filter(a => INTAKE_ROLES.has(a.role || 'associate'));
      const unalertedinRotation = inRotation.filter(a => !alertedTokens.has(a.attorney_token));
      const unalertedPartners   = attorneys.filter(a => URGENT_ROLES.has(a.role || '') && !alertedTokens.has(a.attorney_token));
      const next = unalertedinRotation[0] || unalertedPartners[0] || null;
      if (!next) continue; // All eligible attorneys already alerted

      const APP = process.env.APP_URL || 'https://www.myintakeai.com';
      const { html, text } = buildLeadAlertEmail({ lead, attorney: next, APP });
      const subj = `⏰ Unclaimed Lead — ${lead.name} (${lead.case_type || 'appointment'}) — escalated`;
      await sendHtmlEmail(next.email, subj, html, text);
      if (next.phone) await sendSMS(next.phone, `Unclaimed lead — ${lead.name}. Claim: ${APP}/claim/${lead.lead_token}/${next.attorney_token}`);
      await dbPool.query(
        `INSERT INTO intakeai_lead_alerts (lead_token, attorney_token, escalation_step) VALUES ($1,$2,$3)`,
        [lead.lead_token, next.attorney_token, alertedTokens.size]
      );
      console.log(`Escalation: lead ${lead.lead_token} → ${next.name}`);
    }
  } catch (e) {
    console.error('Escalation timer error:', e.message);
  }
}, 60_000);

// ── Onboarding ───────────────────────────────────────────────────────────────
// Roles that receive all lead notifications (full intake rotation)
const INTAKE_ROLES  = new Set(['associate', 'senior_associate', 'of_counsel', 'paralegal']);
// Roles notified only for urgent leads (score >= 80)
const URGENT_ROLES  = new Set(['partner']);
// Roles that get dashboard access only — no lead alerts, not in call rotation
const SILENT_ROLES  = new Set(['managing_partner']);

app.post('/api/onboarding/save', async (req, res) => {
  const {
    plan, firmName, website, practiceAreas, attorneyCount,
    forwardNumber, timezone, businessOpen, businessClose, callMode, voice,
    // Legacy single-attorney fields (kept for backward compat)
    attorneyName, attorneyEmail, attorneyPhone, calendarUrl,
    // New multi-attorney array
    attorneys: attorneysInput,
  } = req.body || {};

  // Normalize to an array — support both old single-attorney and new multi-attorney format
  const attorneys = Array.isArray(attorneysInput) && attorneysInput.length > 0
    ? attorneysInput
    : [{ name: attorneyName || firmName, email: attorneyEmail, phone: attorneyPhone || '', role: 'associate', calendarUrl: calendarUrl || '' }];

  const APP = process.env.APP_URL || 'https://www.myintakeai.com';
  const token = generateToken(16);
  const primaryAtty = attorneys[0];
  const primaryToken = generateToken(16);
  const statusPageUrl = `${APP}/status/${primaryToken}`;

  if (dbPool) {
    try {
      await dbPool.query(
        `INSERT INTO intakeai_clients
         (client_token, plan, firm_name, website, practice_areas,
          forward_number, timezone, business_open, business_close, call_mode, voice,
          attorney_name, attorney_email, attorney_phone)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [token, plan, firmName, website, Array.isArray(practiceAreas) ? practiceAreas.join(', ') : practiceAreas,
         forwardNumber, timezone, businessOpen, businessClose, callMode,
         voice || VOICE_FEMALE,
         primaryAtty.name, primaryAtty.email, primaryAtty.phone]
      );

      // Enforce plan seat limit
      const planLimitsCfg = PLANS[plan]?.limits || PLANS.starter.limits;
      const maxAttorneys   = planLimitsCfg.max_attorneys;
      const validAttorneys = attorneys.filter(a => a.email || a.name);
      if (maxAttorneys !== null && validAttorneys.length > maxAttorneys) {
        const upgradeMap = { 1: 'elite', 5: 'enterprise' };
        const upgradeTo  = upgradeMap[maxAttorneys] || 'enterprise';
        return res.status(400).json({
          error:      `Your ${PLANS[plan]?.name || plan} plan supports up to ${maxAttorneys} attorney seat${maxAttorneys === 1 ? '' : 's'}. You submitted ${validAttorneys.length}. Upgrade to ${PLANS[upgradeTo]?.name} to add more.`,
          upgrade_to: upgradeTo,
        });
      }
      // Starter is self-serve — no AI intake management
      if (plan === 'starter') {
        console.log(`Onboard: Starter plan — dashboard-only, no AI intake management for ${firmName}`);
      }

      // Create attorney records for each person
      for (const [i, atty] of attorneys.entries()) {
        if (!atty.email && !atty.name) continue;
        if (atty.phone) atty.phone = toE164(atty.phone); // normalize before storing
        const attyToken = i === 0 ? primaryToken : generateToken(16);
        const role = atty.role || 'associate';
        await dbPool.query(
          `INSERT INTO intakeai_attorneys (attorney_token, client_token, name, phone, email, role, rotation_order, calendar_url)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [attyToken, token, atty.name || firmName, atty.phone || '', atty.email || '', role, i * 10, atty.calendarUrl || null]
        );
        // Create dashboard login account
        const resetToken   = generateToken();
        const resetExpires = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        await dbPool.query(
          `INSERT INTO intakeai_attorney_accounts (attorney_token, reset_token, reset_expires) VALUES ($1,$2,$3)
           ON CONFLICT (attorney_token) DO UPDATE SET reset_token=$2, reset_expires=$3`,
          [attyToken, resetToken, resetExpires]
        );
        // Send welcome email with password setup link to each attorney who has an email
        if (atty.email) {
          const roleLabel = {
            managing_partner: 'Managing Partner', partner: 'Partner',
            senior_associate: 'Senior Associate', associate: 'Associate',
            of_counsel: 'Of Counsel', paralegal: 'Paralegal',
          }[role] || 'Attorney';
          const welcomeHtml = `<div style="font-family:-apple-system,sans-serif;max-width:520px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
  <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:28px 32px">
    <div style="color:rgba(255,255,255,.8);font-size:12px;font-weight:600">⚖️ INTAKEAI</div>
    <h2 style="color:#fff;margin:8px 0 4px;font-size:20px">Welcome to IntakeAI, ${atty.name || 'there'}!</h2>
    <p style="color:rgba(255,255,255,.8);margin:0;font-size:14px">${firmName} · ${roleLabel}</p>
  </div>
  <div style="padding:28px 32px">
    <p style="font-size:15px;color:#111827">You've been added to your firm's IntakeAI account.</p>
    <p style="color:#374151;font-size:14px;line-height:1.6">Click below to set your password and access your attorney dashboard, where you'll see client leads and manage your availability.</p>
    <div style="margin:24px 0;text-align:center">
      <a href="${APP}/attorney/set-password?token=${resetToken}" style="display:inline-block;background:#7c3aed;color:white;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px">Set My Password →</a>
    </div>
    <p style="font-size:12px;color:#9ca3af">This link expires in 48 hours. If it expires, contact your firm administrator.</p>
    ${i === 0 ? `<hr style="border:none;border-top:1px solid #f3f4f6;margin:20px 0">
    <p style="font-size:13px;font-weight:600;color:#374151">Your Status Page</p>
    <p style="font-size:13px;color:#6b7280">Bookmark this on your phone — tap it to set yourself Available, In Court, or Out of Office:</p>
    <p style="font-size:13px"><a href="${APP}/status/${attyToken}" style="color:#7c3aed">${APP}/status/${attyToken}</a></p>` : ''}
  </div>
</div>`;
          sendHtmlEmail(
            atty.email,
            `Welcome to IntakeAI — Set your password`,
            welcomeHtml,
            `Welcome to IntakeAI! Set your password here: ${APP}/attorney/set-password?token=${resetToken}`,
          ).catch(e => console.error('Welcome email error:', e.message));
        }
      }
    } catch (e) {
      console.error('Onboarding save error:', e.message);
    }
  }

  // Save Square customer + card on file, then start subscription (30-day trial)
  const { cardToken } = req.body || {};
  if (SQUARE_TOKEN && cardToken && primaryAtty.email) {
    try {
      const cuRes = await squarePost('/customers', {
        idempotency_key: `onboard-${token}`,
        given_name:  (primaryAtty.name || firmName).split(' ')[0] || (primaryAtty.name || firmName),
        family_name: (primaryAtty.name || firmName).split(' ').slice(1).join(' ') || '',
        email_address: primaryAtty.email,
        phone_number:  primaryAtty.phone || '',
        reference_id:  token,
      });
      const customerId = cuRes.customer?.id;
      if (customerId) {
        const cardRes = await squarePost('/cards', {
          idempotency_key: `card-${token}`,
          source_id: cardToken,
          card: { customer_id: customerId },
        });
        const cardId = cardRes.card?.id;

        if (dbPool) {
          dbPool.query(
            `UPDATE intakeai_clients SET square_customer_id=$1 WHERE client_token=$2`,
            [customerId, token]
          ).catch(e => console.error('[square] Save customer ID error:', e.message));
        }
        console.log(`[square] Customer ${customerId}, card ${cardId || '?'} saved for ${primaryAtty.email}`);

        // Auto-start subscription with 30-day trial if plan variation ID is configured
        const planVarId = PLAN_SQUARE_IDS[plan];
        if (planVarId && cardId && SQUARE_LOC_ID) {
          try {
            const trialEndDate = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
            const subRes = await squarePost('/subscriptions', {
              idempotency_key: `sub-${token}`,
              location_id:       SQUARE_LOC_ID,
              plan_variation_id: planVarId,
              customer_id:       customerId,
              card_id:           cardId,
              start_date:        trialEndDate,
            });
            const subscriptionId = subRes.subscription?.id;
            if (subscriptionId && dbPool) {
              dbPool.query(
                `UPDATE intakeai_clients SET square_subscription_id=$1 WHERE client_token=$2`,
                [subscriptionId, token]
              ).catch(e => console.error('[square] Save subscription ID error:', e.message));
            }
            console.log(`[square] Subscription ${subscriptionId} (trial until ${trialEndDate}) started for ${primaryAtty.email}`);
          } catch (e) {
            console.error('[square] Subscription start error:', e.message);
          }
        } else if (!planVarId) {
          console.warn(`[square] No plan variation ID for "${plan}" — card saved, subscription deferred. Add SQUARE_PLAN_${(plan || '').toUpperCase()} to Railway.`);
        }
      }
    } catch (e) {
      console.error('[square] Payment setup error:', e.message);
    }
  }

  const webhookUrl      = `${APP}/api/phone/inbound?forward=${encodeURIComponent(forwardNumber || '')}&tz=${encodeURIComponent(timezone || 'America/Chicago')}&open=${businessOpen || '09:00'}&close=${businessClose || '17:00'}&mode=${callMode || 'afterhours'}&token=${token}`;
  const statusCallbackUrl = `${APP}/api/phone/call-status`;

  // Auto-provision a dedicated Twilio number for Pro / Elite clients
  let provisionedNumber = null;
  if (TWILIO_SID && TWILIO_TOKEN && plan !== 'starter' && plan !== 'enterprise') {
    try {
      const auth       = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
      const areaCode   = (forwardNumber || '').replace(/\D/g, '').slice(0, 3);
      const searchQs   = new URLSearchParams({ Limit: '1', ...(areaCode ? { AreaCode: areaCode } : {}) });
      const searchRes  = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/AvailablePhoneNumbers/US/Local.json?${searchQs}`,
        { headers: { Authorization: `Basic ${auth}` } }
      );
      const searchData = await searchRes.json();
      const available  = searchData.available_phone_numbers?.[0]?.phone_number;
      if (available) {
        const buyRes  = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/IncomingPhoneNumbers.json`,
          {
            method: 'POST',
            headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              PhoneNumber:            available,
              VoiceUrl:               webhookUrl,
              VoiceMethod:            'POST',
              StatusCallback:         statusCallbackUrl,
              StatusCallbackMethod:   'POST',
              FriendlyName:           firmName || token,
            }).toString(),
          }
        );
        const buyData = await buyRes.json();
        provisionedNumber = buyData.phone_number || null;
        if (provisionedNumber && dbPool) {
          dbPool.query(
            `UPDATE intakeai_clients SET provisioned_number=$1 WHERE client_token=$2`,
            [provisionedNumber, token]
          ).catch(e => console.error('[twilio] Save provisioned number error:', e.message));
        }
        console.log(`[twilio] Provisioned ${provisionedNumber} for ${firmName}`);
      } else {
        console.warn('[twilio] No local numbers available for area code:', areaCode);
      }
    } catch (e) {
      console.error('[twilio] Auto-provision error:', e.message);
    }
  }

  // Send confirmation email — enterprise gets a custom inquiry response; others get setup details
  if (primaryAtty.email) {
    if (plan === 'enterprise') {
      const enterpriseHtml = `<div style="font-family:-apple-system,sans-serif;max-width:520px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
  <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:28px 32px">
    <div style="color:rgba(255,255,255,.8);font-size:12px;font-weight:600">⚖️ INTAKEAI ENTERPRISE</div>
    <h2 style="color:#fff;margin:8px 0 4px;font-size:20px">We received your request, ${primaryAtty.name || 'there'}!</h2>
    <p style="color:rgba(255,255,255,.8);margin:0;font-size:14px">${firmName}</p>
  </div>
  <div style="padding:28px 32px">
    <p style="font-size:15px;color:#111827;font-weight:600">Thank you for your interest in IntakeAI Enterprise.</p>
    <p style="color:#374151;font-size:14px;line-height:1.7;margin-top:8px">
      Your intake has been received. A member of our team will reach out to you at <strong>${primaryAtty.email}</strong> within <strong>1 business day</strong> to discuss your firm's specific needs and get you configured.
    </p>
    <div style="margin:20px 0;background:#f9fafb;border-radius:10px;padding:16px">
      <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:8px">What happens next:</p>
      <p style="font-size:13px;color:#6b7280;margin:4px 0">✓ Personalized onboarding call scheduled within 1 business day</p>
      <p style="font-size:13px;color:#6b7280;margin:4px 0">✓ Custom intake flow built for your practice areas and routing rules</p>
      <p style="font-size:13px;color:#6b7280;margin:4px 0">✓ Per-seat AI bots configured for each attorney</p>
      <p style="font-size:13px;color:#6b7280;margin:4px 0">✓ Full end-to-end testing before go-live</p>
    </div>
    <p style="font-size:13px;color:#6b7280">In the meantime, reply to this email with any questions — we're here.</p>
    <p style="font-size:13px;color:#374151;margin-top:16px;font-weight:600">The IntakeAI Team</p>
  </div>
</div>`;
      sendHtmlEmail(
        primaryAtty.email,
        `We received your IntakeAI Enterprise request — ${firmName}`,
        enterpriseHtml,
        `Thank you for your interest in IntakeAI Enterprise, ${primaryAtty.name || 'there'}. A member of our team will reach out to ${primaryAtty.email} within 1 business day.`,
      ).catch(e => console.error('Enterprise email error:', e.message));
    } else {
      const phoneSection = provisionedNumber
        ? `YOUR INTAKEAI PHONE NUMBER: ${provisionedNumber}

Forward your existing office line to this number and IntakeAI answers every call automatically. That's it — nothing else to set up.`
        : `WHAT HAPPENS NEXT:
Our team will provision your dedicated IntakeAI phone number and configure everything within 2 weeks. You don't need to set up anything — we handle it all.

Once ready, we'll email you with your IntakeAI phone number and forwarding instructions.`;

      const body = `Welcome to IntakeAI, ${firmName}!

Your ${plan.charAt(0).toUpperCase() + plan.slice(1)} plan is confirmed.

${phoneSection}

PASSWORD SETUP:
Each attorney on your account has received a separate email with a link to set their dashboard password.

Questions? Reply to this email anytime.

The IntakeAI Team`;
      sendNotification(primaryAtty.email, `IntakeAI Setup Complete — ${firmName}`, body).catch(e => console.error('Confirmation email error:', e.message));
    }
  }

  if (NOTIFY_EMAIL) {
    const isEnterprise = plan === 'enterprise';
    const largeFirm = parseInt(attorneyCount) >= 5;
    const flag = isEnterprise ? ' 🏢 ENTERPRISE INQUIRY' : (largeFirm && plan !== 'firm' ? ' ⚠️ FIRM UPGRADE OPPORTUNITY' : '');
    const summary = `New IntakeAI Client${flag}\nPlan: ${plan}\nFirm: ${firmName}\nAttorneys: ${attorneys.length}\nPrimary: ${primaryAtty.email}\nPhone: ${primaryAtty.phone || '—'}\nPractice Areas: ${Array.isArray(practiceAreas) ? practiceAreas.join(', ') : practiceAreas || '—'}`;
    sendNotification(NOTIFY_EMAIL, `New IntakeAI Client — ${firmName || 'Unknown'}${flag}`, summary).catch(e => console.error('Admin notify error:', e.message));
    sendSMS(OWNER_PHONE, `🎉 New IntakeAI${isEnterprise ? ' ENTERPRISE' : ''} client!\nFirm: ${firmName}\nPlan: ${plan}\nContact: ${primaryAtty.email}${flag ? '\n' + flag : ''}`).catch(e => console.error('Admin SMS error:', e.message));
  }

  console.log(`Onboarding complete: ${firmName} (${plan}) — ${attorneys.length} attorney(s)`);
  res.json({ ok: true, token, attorneyToken: primaryToken, statusPageUrl, provisionedNumber: provisionedNumber || null });
});

// ── Attorney Auth Middleware & Helpers ────────────────────────────────────────
// ── Security event logging + alerting ────────────────────────────────────────
async function logSecurityEvent({ type, severity = 'medium', ip, userAgent, clientToken, attorneyToken, email, path, details = {}, alerted = false }) {
  if (!dbPool) return;
  try {
    await dbPool.query(
      `INSERT INTO intakeai_security_events (event_type, severity, ip, user_agent, client_token, attorney_token, email, path, details, alerted)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [type, severity, ip || null, userAgent || null, clientToken || null, attorneyToken || null,
       email || null, path || null, JSON.stringify(details), alerted]
    );
  } catch {}
}

async function sendSecurityAlert({ type, severity, ip, path, details = {}, clientToken }) {
  const ts  = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const body =
`🚨 IntakeAI Security Alert — ${type.toUpperCase()}
Severity : ${severity}
Time     : ${ts}
IP       : ${ip || 'unknown'}
Path     : ${path || 'various'}
Details  : ${JSON.stringify(details, null, 2)}

Immediate action may be required. Log into IntakeAI enterprise admin to review security events.`;

  // Alert ops
  sendNotification(SECURITY_ALERT_EMAIL, `🚨 Security Alert: ${type}`, body).catch(() => {});

  // Alert firm admins if firm is known
  if (clientToken && dbPool) {
    const { rows } = await dbPool.query(
      `SELECT email FROM intakeai_attorneys WHERE client_token=$1 AND is_firm_admin=TRUE AND active=TRUE LIMIT 5`,
      [clientToken]
    ).catch(() => ({ rows: [] }));
    for (const r of rows) {
      if (r.email && r.email !== SECURITY_ALERT_EMAIL) {
        sendNotification(r.email, `🚨 Security alert for your IntakeAI account`, body).catch(() => {});
      }
    }
  }
}

// Threshold check helper — returns true if threshold crossed for first time
function checkThreshold(map, ip, windowMs, threshold, clientToken = null) {
  const now = Date.now();
  let entry = map.get(ip);
  if (!entry || now - entry.firstAt > windowMs) {
    entry = { count: 0, firstAt: now, alerted: false, clientToken };
    map.set(ip, entry);
  }
  entry.count++;
  if (!entry.clientToken && clientToken) entry.clientToken = clientToken;
  if (entry.count === threshold && !entry.alerted) {
    entry.alerted = true;
    return true; // threshold just crossed
  }
  return false;
}

// Per-event tracking functions
function trackFailedLogin(ip, userAgent, email, clientToken, attorneyToken) {
  const crossed = checkThreshold(ipFailedLogins, ip, 10 * 60000, 5, clientToken);
  logSecurityEvent({ type: 'failed_login', severity: 'high', ip, userAgent, clientToken, attorneyToken, email, details: { attempt_count: (ipFailedLogins.get(ip)?.count || 1) } });
  if (crossed) {
    sendSecurityAlert({ type: 'brute_force_login', severity: 'HIGH', ip, details: { email, attempts: ipFailedLogins.get(ip)?.count }, clientToken });
  }
}

function trackBadToken(ip, userAgent, path) {
  const crossed = checkThreshold(ipBadTokens, ip, 5 * 60000, 15);
  logSecurityEvent({ type: 'bad_token', severity: 'medium', ip, userAgent, path, details: { count: (ipBadTokens.get(ip)?.count || 1) } });
  if (crossed) {
    sendSecurityAlert({ type: 'session_hijack_attempt', severity: 'HIGH', ip, path, details: { attempts: ipBadTokens.get(ip)?.count } });
  }
}

function trackApiProbe(ip, userAgent, path) {
  const crossed = checkThreshold(ipApiProbes, ip, 2 * 60000, 20);
  if (crossed) {
    logSecurityEvent({ type: 'api_probe', severity: 'high', ip, userAgent, path, details: { count: ipApiProbes.get(ip)?.count }, alerted: true });
    sendSecurityAlert({ type: 'api_vulnerability_scan', severity: 'HIGH', ip, path, details: { requests: ipApiProbes.get(ip)?.count, window: '2 min' } });
  }
}

function trackEnumAttempt(ip, userAgent, email) {
  const crossed = checkThreshold(ipEnumAttempts, ip, 5 * 60000, 10);
  if (crossed) {
    logSecurityEvent({ type: 'account_enum', severity: 'medium', ip, userAgent, email, details: { count: ipEnumAttempts.get(ip)?.count }, alerted: true });
    sendSecurityAlert({ type: 'account_enumeration', severity: 'MEDIUM', ip, details: { last_email: email, attempts: ipEnumAttempts.get(ip)?.count } });
  }
}

function trackPasswordReset(ip, userAgent, email) {
  const crossed = checkThreshold(ipPasswordReset, ip, 10 * 60000, 10);
  if (crossed) {
    logSecurityEvent({ type: 'password_reset_abuse', severity: 'medium', ip, userAgent, email, details: { count: ipPasswordReset.get(ip)?.count }, alerted: true });
    sendSecurityAlert({ type: 'password_reset_abuse', severity: 'MEDIUM', ip, details: { email, attempts: ipPasswordReset.get(ip)?.count } });
  }
}

async function auditLog(attorneyToken, action, resource, ip, detail, clientToken, attorneyName) {
  if (!dbPool) return;
  try {
    await dbPool.query(
      `INSERT INTO intakeai_audit_log (attorney_token, action, resource, ip_address, detail, client_token, attorney_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [attorneyToken, action, resource || null, ip || null, detail || null, clientToken || null, attorneyName || null]
    );
  } catch {}
}

// Convenience wrapper — uses req.attorney populated by requireAttorneyAuth
function logAuditReq(req, action, resource, detail) {
  const a = req.attorney;
  if (!a) return;
  auditLog(a.attorney_token, action, resource || null, req.ip, detail || null, a.client_token, a.name).catch(() => {});
}

async function requireAttorneyAuth(req, res, next) {
  const cookies = parseCookies(req);
  const token   = cookies['atty_session'];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT s.attorney_token, a.name, a.email, a.phone, a.client_token, a.role, a.is_firm_admin
       FROM intakeai_sessions s
       JOIN intakeai_attorneys a ON a.attorney_token = s.attorney_token
       WHERE s.session_token=$1 AND s.expires_at > NOW()`,
      [token]
    );
    if (!rows.length) {
      trackBadToken(req.ip, req.get('user-agent') || '', req.path);
      return res.status(401).json({ error: 'Session expired' });
    }
    req.attorney = rows[0];
    await auditLog(rows[0].attorney_token, 'access', req.path, req.ip);
    next();
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

// ── Attorney Auth Routes ──────────────────────────────────────────────────────

// POST /api/attorney/login — step 1: email + password
app.post('/api/attorney/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows: attyRows } = await dbPool.query(
      `SELECT * FROM intakeai_attorneys WHERE LOWER(email)=LOWER($1)`, [email]
    );
    if (!attyRows.length) {
      trackEnumAttempt(req.ip, req.get('user-agent') || '', email);
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const atty = attyRows[0];

    const { rows: accRows } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_accounts WHERE attorney_token=$1`, [atty.attorney_token]
    );
    if (!accRows.length || !accRows[0].password_hash)
      return res.status(401).json({ error: 'Account not set up — check your welcome email for a setup link' });
    const acc = accRows[0];

    // Check lockout
    if (acc.locked_until && new Date(acc.locked_until) > new Date())
      return res.status(429).json({ error: 'Account locked — too many failed attempts. Try again in 15 minutes.' });

    const ok = await verifyPassword(password, acc.password_hash);
    if (!ok) {
      const attempts = (acc.failed_attempts || 0) + 1;
      const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
      await dbPool.query(
        `UPDATE intakeai_attorney_accounts SET failed_attempts=$1, locked_until=$2 WHERE attorney_token=$3`,
        [attempts, lockUntil, atty.attorney_token]
      );
      await auditLog(atty.attorney_token, 'login_failed', null, req.ip, `attempt ${attempts}`);
      trackFailedLogin(req.ip, req.get('user-agent') || '', email, atty.client_token, atty.attorney_token);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Reset failed attempts
    await dbPool.query(
      `UPDATE intakeai_attorney_accounts SET failed_attempts=0, locked_until=NULL WHERE attorney_token=$1`,
      [atty.attorney_token]
    );

    // Check trusted device
    const cookies = parseCookies(req);
    const deviceToken = cookies['atty_device'];
    if (deviceToken) {
      const { rows: devRows } = await dbPool.query(
        `SELECT * FROM intakeai_trusted_devices WHERE device_token=$1 AND attorney_token=$2 AND expires_at > NOW()`,
        [deviceToken, atty.attorney_token]
      );
      if (devRows.length) {
        // Trusted browser — skip 2FA, issue session
        await dbPool.query(`UPDATE intakeai_trusted_devices SET last_used_at=NOW() WHERE device_token=$1`, [deviceToken]);
        const sessionToken = generateToken();
        const expires = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
        await dbPool.query(
          `INSERT INTO intakeai_sessions (session_token, attorney_token, expires_at, ip_address) VALUES ($1,$2,$3,$4)`,
          [sessionToken, atty.attorney_token, expires, req.ip]
        );
        await dbPool.query(`UPDATE intakeai_attorney_accounts SET last_login_at=NOW() WHERE attorney_token=$1`, [atty.attorney_token]);
        setCookie(res, 'atty_session', sessionToken, 8 * 3600);
        await auditLog(atty.attorney_token, 'login_trusted_device', null, req.ip);
        return res.json({ ok: true, skip2fa: true, attorney: { name: atty.name, email: atty.email } });
      }
    }

    // Send 2FA code
    const code       = generate6();
    const tempToken  = generateToken();
    const codeExpiry = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await dbPool.query(
      `INSERT INTO intakeai_2fa_codes (temp_token, attorney_token, code, expires_at) VALUES ($1,$2,$3,$4)`,
      [tempToken, atty.attorney_token, code, codeExpiry]
    );

    const smsSent = await sendSMS(atty.phone, `IntakeAI verification code: ${code}. Expires in 10 minutes.`);
    if (!smsSent && SENDGRID_KEY) {
      // Fallback: send code by email
      await sendNotification(atty.email, 'IntakeAI — Your Login Code',
        `Your IntakeAI login code is: ${code}\n\nThis code expires in 10 minutes. Do not share it with anyone.`
      );
    }

    await auditLog(atty.attorney_token, 'login_2fa_sent', null, req.ip, smsSent ? 'sms' : 'email');
    res.json({ requires2fa: true, tempToken, via: smsSent ? 'sms' : 'email', phone: atty.phone?.slice(-4) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 2FA attempt tracker — max 5 wrong guesses per tempToken then it's burned
const twoFaAttempts = new Map();

// POST /api/attorney/verify-2fa — step 2: submit code
app.post('/api/attorney/verify-2fa', async (req, res) => {
  const { tempToken, code, rememberDevice, deviceLabel } = req.body || {};
  if (!tempToken || !code) return res.status(400).json({ error: 'tempToken and code required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });

  const attempts = twoFaAttempts.get(tempToken) || 0;
  if (attempts >= 5) return res.status(429).json({ error: 'Too many attempts — request a new code' });

  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_2fa_codes WHERE temp_token=$1 AND used=FALSE AND expires_at > NOW()`,
      [tempToken]
    );
    if (!rows.length) return res.status(401).json({ error: 'Code expired or already used' });
    const rec = rows[0];
    if (rec.code !== String(code).trim()) {
      twoFaAttempts.set(tempToken, attempts + 1);
      return res.status(401).json({ error: 'Incorrect code', attemptsLeft: 4 - attempts });
    }
    twoFaAttempts.delete(tempToken);

    await dbPool.query(`UPDATE intakeai_2fa_codes SET used=TRUE WHERE temp_token=$1`, [tempToken]);

    // Create session
    const sessionToken = generateToken();
    const expires      = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
    await dbPool.query(
      `INSERT INTO intakeai_sessions (session_token, attorney_token, expires_at, ip_address) VALUES ($1,$2,$3,$4)`,
      [sessionToken, rec.attorney_token, expires, req.ip]
    );
    await dbPool.query(`UPDATE intakeai_attorney_accounts SET last_login_at=NOW() WHERE attorney_token=$1`, [rec.attorney_token]);
    setCookie(res, 'atty_session', sessionToken, 8 * 3600);

    // Optionally trust this browser for 30 days
    if (rememberDevice) {
      const deviceToken = generateToken();
      const devExpires  = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      const ua = req.headers['user-agent'] || '';
      const label = deviceLabel || (ua.includes('iPhone') ? 'iPhone' : ua.includes('Android') ? 'Android' : ua.includes('Mac') ? 'Mac' : 'Browser');
      await dbPool.query(
        `INSERT INTO intakeai_trusted_devices (device_token, attorney_token, label, expires_at) VALUES ($1,$2,$3,$4)`,
        [deviceToken, rec.attorney_token, label, devExpires]
      );
      setCookie(res, 'atty_device', deviceToken, 30 * 24 * 3600);
    }

    const { rows: attyRows } = await dbPool.query(
      `SELECT name, email FROM intakeai_attorneys WHERE attorney_token=$1`, [rec.attorney_token]
    );
    await auditLog(rec.attorney_token, 'login_success', null, req.ip, rememberDevice ? 'device_trusted' : null);
    res.json({ ok: true, attorney: attyRows[0] || {} });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/attorney/logout
app.post('/api/attorney/logout', async (req, res) => {
  const cookies = parseCookies(req);
  const token   = cookies['atty_session'];
  if (token && dbPool) {
    await dbPool.query(`DELETE FROM intakeai_sessions WHERE session_token=$1`, [token]).catch(() => {});
  }
  clearCookie(res, 'atty_session');
  res.json({ ok: true });
});

// GET /api/attorney/me
app.get('/api/attorney/me', requireAttorneyAuth, async (req, res) => {
  let firm = { firm_name: '', plan: 'starter', subscription_status: 'trial', trial_ends_at: null };
  if (dbPool && req.attorney.client_token) {
    const { rows } = await dbPool.query(
      `SELECT firm_name, plan, subscription_status, trial_ends_at, plan_activated_at
       FROM intakeai_clients WHERE client_token=$1`, [req.attorney.client_token]
    ).catch(() => ({ rows: [] }));
    if (rows[0]) firm = rows[0];
  }
  res.json({ ...req.attorney, firmName: firm.firm_name, plan: firm.plan, subscriptionStatus: firm.subscription_status, trialEndsAt: firm.trial_ends_at });
});

// GET /api/attorney/phone-settings — Rachel phone config for this firm
app.get('/api/attorney/phone-settings', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const token = req.attorney.client_token;
  if (!token) return res.status(400).json({ error: 'No firm token' });
  const { rows } = await dbPool.query(
    `SELECT forward_number, timezone, business_open, business_close, call_mode, voice, client_token
     FROM intakeai_clients WHERE client_token=$1`, [token]
  ).catch(() => ({ rows: [] }));
  if (!rows[0]) return res.status(404).json({ error: 'Firm not found' });
  const base = process.env.APP_URL || `https://${req.get('host')}`;
  const r = rows[0];
  const qs = new URLSearchParams({
    token,
    ...(r.forward_number ? { forward: r.forward_number } : {}),
    tz:    r.timezone      || 'America/Chicago',
    open:  r.business_open  || '09:00',
    close: r.business_close || '17:00',
    mode:  r.call_mode     || 'afterhours',
  }).toString();
  res.json({
    forward_number:  r.forward_number  || '',
    timezone:        r.timezone        || 'America/Chicago',
    business_open:   r.business_open   || '09:00',
    business_close:  r.business_close  || '17:00',
    call_mode:       r.call_mode       || 'afterhours',
    voice:           r.voice           || 'Polly.Joanna-Neural',
    webhook_url:     `${base}/api/phone/inbound?${qs}`,
    status_url:      `${base}/api/phone/call-status`,
  });
});

// PUT /api/attorney/phone-settings — update Rachel phone config
app.put('/api/attorney/phone-settings', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const token = req.attorney.client_token;
  if (!token) return res.status(400).json({ error: 'No firm token' });
  const { forward_number, timezone, business_open, business_close, call_mode, voice } = req.body || {};
  const VALID_VOICES = new Set(['Polly.Joanna-Neural','Polly.Matthew-Neural','Polly.Lupe-Neural','Polly.Joanna','Polly.Matthew']);
  const VALID_MODES  = new Set(['afterhours','always']);
  if (voice && !VALID_VOICES.has(voice)) return res.status(400).json({ error: 'Invalid voice' });
  if (call_mode && !VALID_MODES.has(call_mode)) return res.status(400).json({ error: 'Invalid call_mode' });
  await dbPool.query(
    `UPDATE intakeai_clients SET
       forward_number  = COALESCE($1, forward_number),
       timezone        = COALESCE($2, timezone),
       business_open   = COALESCE($3, business_open),
       business_close  = COALESCE($4, business_close),
       call_mode       = COALESCE($5, call_mode),
       voice           = COALESCE($6, voice)
     WHERE client_token=$7`,
    [forward_number||null, timezone||null, business_open||null, business_close||null, call_mode||null, voice||null, token]
  );
  const base = process.env.APP_URL || `https://${req.get('host')}`;
  const qs = new URLSearchParams({
    token,
    ...(forward_number ? { forward: forward_number } : {}),
    tz:   timezone      || 'America/Chicago',
    open: business_open  || '09:00',
    close: business_close || '17:00',
    mode: call_mode     || 'afterhours',
  }).toString();
  res.json({ ok: true, webhook_url: `${base}/api/phone/inbound?${qs}`, status_url: `${base}/api/phone/call-status` });
});

// GET /api/attorney/dnd — Do Not Disturb status for this firm (resets daily)
app.get('/api/attorney/dnd', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ dnd: false, date: null });
  const { rows } = await dbPool.query(
    `SELECT dnd_date FROM intakeai_clients WHERE client_token=$1`, [req.attorney.client_token]
  ).catch(() => ({ rows: [] }));
  const today = new Date().toISOString().slice(0, 10);
  const dnd   = rows[0]?.dnd_date === today;
  res.json({ dnd, date: rows[0]?.dnd_date || null });
});

// POST /api/attorney/dnd — toggle Do Not Disturb for this firm
app.post('/api/attorney/dnd', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { enabled } = req.body || {};
  const today = new Date().toISOString().slice(0, 10);
  const dndDate = enabled ? today : null;
  await dbPool.query(
    `UPDATE intakeai_clients SET dnd_date=$1 WHERE client_token=$2`, [dndDate, req.attorney.client_token]
  ).catch(() => {});
  await auditLog(req.attorney.attorney_token, enabled ? 'dnd_on' : 'dnd_off', null, req.ip);
  res.json({ ok: true, dnd: !!enabled, date: dndDate });
});

// POST /api/attorney/set-password — use reset token from welcome email
app.post('/api/attorney/set-password', async (req, res) => {
  const { resetToken, password } = req.body || {};
  if (!resetToken || !password) return res.status(400).json({ error: 'resetToken and password required' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_accounts WHERE reset_token=$1 AND reset_expires > NOW()`, [resetToken]
    );
    if (!rows.length) return res.status(401).json({ error: 'Reset link expired — contact support' });
    const hash = await hashPassword(password);
    await dbPool.query(
      `UPDATE intakeai_attorney_accounts SET password_hash=$1, reset_token=NULL, reset_expires=NULL WHERE attorney_token=$2`,
      [hash, rows[0].attorney_token]
    );
    await auditLog(rows[0].attorney_token, 'password_set', null, req.ip);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/attorney/trusted-devices
app.get('/api/attorney/trusted-devices', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ devices: [] });
  const { rows } = await dbPool.query(
    `SELECT id, label, last_used_at, expires_at FROM intakeai_trusted_devices WHERE attorney_token=$1 AND expires_at > NOW() ORDER BY last_used_at DESC`,
    [req.attorney.attorney_token]
  );
  res.json({ devices: rows });
});

// DELETE /api/attorney/trusted-devices/:id
app.delete('/api/attorney/trusted-devices/:id', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ ok: true });
  await dbPool.query(
    `DELETE FROM intakeai_trusted_devices WHERE id=$1 AND attorney_token=$2`,
    [req.params.id, req.attorney.attorney_token]
  );
  await auditLog(req.attorney.attorney_token, 'device_revoked', req.params.id, req.ip);
  res.json({ ok: true });
});

// ── Attorney Leads Routes ─────────────────────────────────────────────────────

// GET /api/attorney/leads — unclaimed leads + my claimed leads for this firm
app.get('/api/attorney/leads', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ available: [], mine: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_leads
       WHERE client_token=$1 AND (status='new' OR claimed_by=$2)
       ORDER BY score DESC, created_at DESC`,
      [req.attorney.client_token, req.attorney.attorney_token]
    );
    const available = rows.filter(r => r.status === 'new');
    const mine      = rows.filter(r => r.claimed_by === req.attorney.attorney_token);
    await auditLog(req.attorney.attorney_token, 'leads_viewed', null, req.ip, `${rows.length} leads`);
    res.json({ available, mine });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/attorney/leads/:token/claim
app.post('/api/attorney/leads/:token/claim', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_leads SET status='claimed', claimed_by=$1, claimed_at=NOW()
       WHERE lead_token=$2 AND client_token=$3 AND status='new'
       RETURNING *`,
      [req.attorney.attorney_token, req.params.token, req.attorney.client_token]
    );
    if (!rows.length) return res.status(409).json({ error: 'Lead already claimed or not found' });
    await auditLog(req.attorney.attorney_token, 'lead_claimed', req.params.token, req.ip);
    res.json({ ok: true, lead: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /claim/:leadToken/:attorneyToken — one-click claim from email button
app.get('/claim/:leadToken/:attorneyToken', async (req, res) => {
  if (!dbPool) return res.status(503).send('Service unavailable');
  try {
    const { rows: attyRows } = await dbPool.query(
      `SELECT name FROM intakeai_attorneys WHERE attorney_token=$1`, [req.params.attorneyToken]
    );
    const attyName = attyRows[0]?.name || 'Attorney';

    const { rows } = await dbPool.query(
      `UPDATE intakeai_leads SET status='claimed', claimed_by=$1, claimed_at=NOW()
       WHERE lead_token=$2 AND status='new'
       RETURNING name, case_type, phone, score`,
      [req.params.attorneyToken, req.params.leadToken]
    );

    const APP = process.env.APP_URL || 'https://www.myintakeai.com';
    if (!rows.length) {
      // Already claimed
      const { rows: existing } = await dbPool.query(
        `SELECT l.name, a.name as claimed_by_name FROM intakeai_leads l
         LEFT JOIN intakeai_attorneys a ON a.attorney_token=l.claimed_by
         WHERE l.lead_token=$1`, [req.params.leadToken]
      );
      const e = existing[0] || {};
      return res.type('text/html').send(`<!DOCTYPE html><html><head><meta charset="UTF-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Lead Already Claimed</title>
        <style>body{font-family:-apple-system,sans-serif;background:#f3f4f6;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
        .card{background:white;border-radius:20px;padding:40px;max-width:400px;width:90%;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.08)}
        .icon{font-size:48px;margin-bottom:16px}</style></head>
        <body><div class="card"><div class="icon">⚠️</div>
        <h2 style="color:#111827">Already Claimed</h2>
        <p style="color:#6b7280">The lead for <strong>${escapeHtml(e.name || 'this client')}</strong> was already claimed${e.claimed_by_name ? ` by ${escapeHtml(e.claimed_by_name)}` : ''}.</p>
        <a href="${APP}/attorney/dashboard" style="display:inline-block;margin-top:20px;background:#7c3aed;color:white;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">View Dashboard</a>
        </div></body></html>`);
    }

    await auditLog(req.params.attorneyToken, 'lead_claimed_email', req.params.leadToken, req.ip);
    const lead = rows[0];
    res.type('text/html').send(`<!DOCTYPE html><html><head><meta charset="UTF-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Lead Claimed</title>
      <style>body{font-family:-apple-system,sans-serif;background:#f3f4f6;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
      .card{background:white;border-radius:20px;padding:40px;max-width:400px;width:90%;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.08)}
      .icon{font-size:56px;margin-bottom:16px}</style></head>
      <body><div class="card"><div class="icon">✅</div>
      <h2 style="color:#16a34a">Lead Claimed!</h2>
      <p style="color:#374151"><strong>${escapeHtml(lead.name)}</strong> — ${escapeHtml(lead.case_type || 'appointment request')}</p>
      <p style="color:#6b7280;font-size:14px">You've claimed this lead, ${escapeHtml(attyName)}. Other team members will no longer see it in their queue.</p>
      ${lead.phone ? `<a href="tel:${lead.phone}" style="display:inline-block;margin-top:16px;background:#16a34a;color:white;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">📞 Call ${lead.name} Now</a><br>` : ''}
      <a href="${APP}/attorney/dashboard" style="display:inline-block;margin-top:12px;background:#7c3aed;color:white;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">View Dashboard</a>
      </div></body></html>`);
  } catch (e) {
    res.status(500).send('Error: ' + e.message);
  }
});

// PATCH /api/attorney/leads/:token — update attorney_status, notes, and pro bono fields
app.patch('/api/attorney/leads/:token', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const allowed = ['attorney_status', 'notes', 'is_pro_bono', 'pro_bono_value', 'pro_bono_hours', 'pro_bono_notes'];
  const updates = [];
  const vals    = [];
  for (const key of allowed) {
    if (key in (req.body || {})) {
      updates.push(`${key}=$${vals.length + 1}`);
      vals.push(req.body[key]);
    }
  }
  // Auto-set first_contacted_at when status moves to 'contacted' (SLA tracking)
  const CONTACTED_STATUSES = new Set(['contacted', 'qualified', 'booked', 'closed']);
  if (req.body.attorney_status && CONTACTED_STATUSES.has(req.body.attorney_status)) {
    updates.push(`first_contacted_at=COALESCE(first_contacted_at, NOW())`);
  }
  // Auto-stamp pro bono marking metadata
  if ('is_pro_bono' in (req.body || {})) {
    if (req.body.is_pro_bono) {
      updates.push(`pro_bono_marked_at=COALESCE(pro_bono_marked_at, NOW())`);
      updates.push(`pro_bono_marked_by=$${vals.length + 1}`);
      vals.push(req.attorney.name || req.attorney.attorney_token);
    } else {
      updates.push(`pro_bono_marked_at=NULL`);
      updates.push(`pro_bono_marked_by=NULL`);
    }
  }
  if (!updates.length) return res.status(400).json({ error: 'Nothing to update' });
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_leads SET ${updates.join(', ')}
       WHERE lead_token=$${vals.length + 1} AND client_token=$${vals.length + 2} AND claimed_by=$${vals.length + 3}
       RETURNING *`,
      [...vals, req.params.token, req.attorney.client_token, req.attorney.attorney_token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Lead not found or not yours' });
    await auditLog(req.attorney.attorney_token, 'lead_updated', req.params.token, req.ip, JSON.stringify(req.body));
    // Log status/notes changes to activity timeline (fire-and-forget)
    if (req.body.attorney_status) {
      logLeadActivity(req.params.token, req.attorney.client_token, 'status_change',
        `Status updated to "${req.body.attorney_status}"`,
        { new_status: req.body.attorney_status },
        req.attorney.attorney_token, req.attorney.name
      ).catch(() => {});
      // Evaluate status_changed workflow rules
      evaluateWorkflowRules(req.params.token, req.attorney.client_token, 'status_changed',
        { attorney_status: req.body.attorney_status }
      ).catch(() => {});
    }
    res.json({ ok: true, lead: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/attorney/stats — dashboard overview metrics
app.get('/api/attorney/stats', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ total: 0, this_week: 0, pipeline: {}, upcoming_appts: 0 });
  try {
    const ct = req.attorney.client_token;
    const at = req.attorney.attorney_token;
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const [totals, pipeline, appts] = await Promise.all([
      dbPool.query(
        `SELECT
           COUNT(*) FILTER (WHERE status='new') AS new_count,
           COUNT(*) FILTER (WHERE claimed_by=$2) AS my_claimed,
           COUNT(*) FILTER (WHERE created_at >= $3) AS this_week,
           COUNT(*) FILTER (WHERE created_at >= $3 AND claimed_by=$2) AS my_week
         FROM intakeai_leads WHERE client_token=$1`,
        [ct, at, weekAgo]
      ),
      dbPool.query(
        `SELECT attorney_status, COUNT(*) AS cnt
         FROM intakeai_leads WHERE client_token=$1 AND claimed_by=$2 AND attorney_status IS NOT NULL
         GROUP BY attorney_status`,
        [ct, at]
      ),
      dbPool.query(
        `SELECT COUNT(*) AS cnt FROM intakeai_leads
         WHERE client_token=$1 AND claimed_by=$2 AND appt_day IS NOT NULL AND attorney_status NOT IN ('closed','not_interested')`,
        [ct, at]
      ),
    ]);
    const pipelineMap = {};
    for (const row of pipeline.rows) pipelineMap[row.attorney_status] = parseInt(row.cnt);
    res.json({
      new_count:     parseInt(totals.rows[0].new_count),
      my_claimed:    parseInt(totals.rows[0].my_claimed),
      this_week:     parseInt(totals.rows[0].this_week),
      my_week:       parseInt(totals.rows[0].my_week),
      pipeline:      pipelineMap,
      upcoming_appts: parseInt(appts.rows[0].cnt),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Voicemail Routes ──────────────────────────────────────────────────────────

// GET /api/attorney/voicemails — list all voicemails for this firm
app.get('/api/attorney/voicemails', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ voicemails: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT id, voicemail_token, caller_phone, caller_name, duration_seconds, heard, heard_by, heard_at, created_at
       FROM intakeai_voicemails WHERE client_token=$1 ORDER BY created_at DESC LIMIT 50`,
      [req.attorney.client_token]
    );
    res.json({ voicemails: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/attorney/voicemails/:id/read — mark as heard
app.patch('/api/attorney/voicemails/:id/read', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ ok: true });
  try {
    await dbPool.query(
      `UPDATE intakeai_voicemails SET heard=TRUE, heard_by=$1, heard_at=NOW()
       WHERE id=$2 AND client_token=$3 AND heard=FALSE`,
      [req.attorney.attorney_token, req.params.id, req.attorney.client_token]
    );
    await auditLog(req.attorney.attorney_token, 'voicemail_heard', req.params.id, req.ip);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/attorney/voicemails/:id/audio — proxy Twilio recording (keeps credentials server-side)
app.get('/api/attorney/voicemails/:id/audio', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT recording_url FROM intakeai_voicemails WHERE id=$1 AND client_token=$2`,
      [req.params.id, req.attorney.client_token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    if (!rows[0].recording_url) return res.status(404).json({ error: 'No recording URL' });

    const audioUrl = rows[0].recording_url + '.mp3';
    const auth     = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
    const r = await fetch(audioUrl, {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return res.status(r.status).json({ error: 'Recording unavailable from Twilio' });

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    const buf = Buffer.from(await r.arrayBuffer());
    res.send(buf);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── VIP Contacts ─────────────────────────────────────────────────────────────
// VIP numbers always ring through directly, bypassing attorney status and intake flow.

// ── Firm attorney management (post-onboarding) ────────────────────────────────

// GET /api/firm/attorneys — list all attorneys in the firm
app.get('/api/firm/attorneys', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { rows } = await dbPool.query(
      `SELECT attorney_token, name, email, phone, role, status, specializations,
              bio, case_count, win_rate, languages,
              max_daily_calls, max_concurrent_leads, is_firm_admin, office_id, states_licensed,
              CASE WHEN daily_call_date::text=$2 THEN daily_call_count ELSE 0 END AS daily_call_count,
              rotation_order, calendar_url
       FROM intakeai_attorneys WHERE client_token=$1 ORDER BY rotation_order ASC, id ASC`,
      [req.attorney.client_token, today]
    );
    const limits = await getClientPlanLimits(req.attorney.client_token);
    res.json({
      attorneys: rows,
      seat_count: rows.length,
      max_seats:  limits.max_attorneys,
      plan_managed: limits.managed,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/firm/attorneys — add an attorney to the firm (seat-limit enforced)
app.post('/api/firm/attorneys', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { name, email, phone, role = 'associate', specializations = [], bio = '', calendarUrl } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Attorney name is required' });

  const clientToken = req.attorney.client_token;
  try {
    // Seat limit check
    const seat = await checkSeatLimit(clientToken, 1);
    if (!seat.allowed) {
      const limits = await getClientPlanLimits(clientToken);
      const currentPlan = Object.entries(PLANS).find(([, p]) => p.limits.max_attorneys === limits.max_attorneys)?.[0] || 'current';
      return res.status(403).json({
        error: `Seat limit reached. Your plan allows ${seat.max} attorney seat${seat.max === 1 ? '' : 's'} and you currently have ${seat.current}. Upgrade your plan to add more attorneys.`,
        current: seat.current,
        max:     seat.max,
        upgrade: true,
      });
    }

    const attyToken = generateToken(16);
    await dbPool.query(
      `INSERT INTO intakeai_attorneys
         (attorney_token, client_token, name, email, phone, role, specializations, bio, calendar_url, rotation_order, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,
         (SELECT COALESCE(MAX(rotation_order),0)+10 FROM intakeai_attorneys WHERE client_token=$2),
         'available')`,
      [attyToken, clientToken, name, email || '', phone || '', role,
       JSON.stringify(specializations), bio, calendarUrl || null]
    );

    // Create dashboard login account
    const resetToken   = generateToken();
    const resetExpires = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    await dbPool.query(
      `INSERT INTO intakeai_attorney_accounts (attorney_token, reset_token, reset_expires)
       VALUES ($1,$2,$3) ON CONFLICT (attorney_token) DO UPDATE SET reset_token=$2, reset_expires=$3`,
      [attyToken, resetToken, resetExpires]
    );

    res.status(201).json({ success: true, attorney_token: attyToken, name });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/firm/attorneys/:token — remove an attorney from the firm
app.delete('/api/firm/attorneys/:token', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rowCount } = await dbPool.query(
      `DELETE FROM intakeai_attorneys WHERE attorney_token=$1 AND client_token=$2`,
      [req.params.token, req.attorney.client_token]
    );
    if (!rowCount) return res.status(404).json({ error: 'Attorney not found in your firm' });
    await dbPool.query(`DELETE FROM intakeai_attorney_accounts WHERE attorney_token=$1`, [req.params.token]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/attorney/vip-contacts', requireAttorneyAuth, requirePlan('vip_routing'), async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT vip_phones FROM intakeai_attorneys WHERE attorney_token=$1`,
      [req.attorney.attorney_token]
    );
    res.json({ vips: JSON.parse(rows[0]?.vip_phones || '[]') });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/attorney/vip-contacts', requireAttorneyAuth, requirePlan('vip_routing'), async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { label, phone } = req.body || {};
  if (!phone) return res.status(400).json({ error: 'Phone number is required' });
  try {
    const { rows } = await dbPool.query(
      `SELECT vip_phones FROM intakeai_attorneys WHERE attorney_token=$1`,
      [req.attorney.attorney_token]
    );
    const vips = JSON.parse(rows[0]?.vip_phones || '[]');
    vips.push({ label: (label || 'VIP').trim(), phone: phone.trim() });
    await dbPool.query(
      `UPDATE intakeai_attorneys SET vip_phones=$1 WHERE attorney_token=$2`,
      [JSON.stringify(vips), req.attorney.attorney_token]
    );
    await auditLog(req.attorney.attorney_token, 'vip_added', null, req.ip, label);
    res.json({ vips });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/attorney/vip-contacts/:index', requireAttorneyAuth, requirePlan('vip_routing'), async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const idx = parseInt(req.params.index);
  try {
    const { rows } = await dbPool.query(
      `SELECT vip_phones FROM intakeai_attorneys WHERE attorney_token=$1`,
      [req.attorney.attorney_token]
    );
    const vips = JSON.parse(rows[0]?.vip_phones || '[]');
    if (isNaN(idx) || idx < 0 || idx >= vips.length) return res.status(400).json({ error: 'Invalid index' });
    vips.splice(idx, 1);
    await dbPool.query(
      `UPDATE intakeai_attorneys SET vip_phones=$1 WHERE attorney_token=$2`,
      [JSON.stringify(vips), req.attorney.attorney_token]
    );
    res.json({ vips });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Payment Provider: Square (primary) + Stripe (legacy fallback) ────────────
// Set SQUARE_ACCESS_TOKEN in Railway to activate Square billing.
// If only STRIPE_SECRET_KEY is set, Stripe is used as fallback.

// Square credentials (from Square Developer Dashboard)
const SQUARE_TOKEN   = process.env.SQUARE_ACCESS_TOKEN    || '';
let SQUARE_LOC_ID  = process.env.SQUARE_LOCATION_ID     || '';
const SQUARE_SIG_KEY = process.env.SQUARE_WEBHOOK_SIG_KEY || '';
const SQUARE_BASE    = (process.env.SQUARE_ENVIRONMENT || 'production') === 'sandbox'
  ? 'https://connect.squareupsandbox.com/v2'
  : 'https://connect.squareup.com/v2';

// Stripe credentials (legacy — leave blank if using Square)
const STRIPE_SECRET         = process.env.STRIPE_SECRET_KEY     || '';
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';

// Active payment provider — Square wins when token is set
const USE_SQUARE = !!SQUARE_TOKEN;

// ── Central plan config — add / edit tiers here only ─────────────────────────
// To add a new tier: add an entry here, set the env vars in Railway,
// and the pricing page + billing routes update automatically.
//
// limits: hard capability gates enforced server-side. null = unlimited.
// managed: true means IntakeAI actively runs intake. false = self-serve dashboard only.
const PLANS = {
  starter: {
    key:           'starter',
    name:          'Lead Capture Widget',
    tagline:       'Capture leads from your website — $99 setup, then $19.99/month.',
    price:         99,
    monthly_price: 19.99,
    seat_price:    null,
    retainer:      null,
    interval:      'setup_plus_monthly',
    trial_days:    0,
    square_plan_id: '',
    stripe_price:  process.env.STRIPE_PRICE_STARTER || process.env.STRIPE_PRICE_SELFSERVE || '',
    badge:         '$99 Setup + $19.99/mo',
    badge_style:   'gray',
    highlight:     false,
    cta:           'Get the Widget — $99',
    contact_sales: false,
    features: [
      'Lead capture form for your website',
      'Instant email + SMS alert on every submission',
      'Optional appointment scheduling',
      'Lead management dashboard',
      'Embed on any website — copy & paste',
      '$19.99/month after setup — cancel anytime',
    ],
    limits: {
      max_attorneys:             1,
      max_leads_per_month:       null,
      managed:                   false,
      phone_intake:              false,
      bilingual:                 false,
      vip_routing:               false,
      smart_routing:             false,
      returning_client_routing:  false,
      case_logging:              false,
      per_seat_bots:             false,
      law_library:               false,
      appointment_booking:       true,
    },
    model: {
      firm_size:      'Any business with a website',
      managed_by:     'Self-serve',
      description:    'Lead capture form for any website. $99 one-time setup + $19.99/month. Every submission triggers instant email and SMS alerts.',
      demo_attorneys: 1,
    },
  },
  pro: {
    key:           'pro',
    name:          'Pro',
    tagline:       'IntakeAI manages your intake — you just show up for clients.',
    price:         299,
    seat_price:    null,
    retainer:      500,
    interval:      'month',
    trial_days:    30,
    square_plan_id: process.env.SQUARE_PLAN_PRO || '',
    square_retainer_id: process.env.SQUARE_RETAINER_PRO || '',
    stripe_price:  process.env.STRIPE_PRICE_PRO || process.env.STRIPE_PRICE_MANAGED || '',
    badge:         'Most Popular',
    badge_style:   'yellow',
    highlight:     true,
    cta:           'Get Started — Pro',
    contact_sales: false,
    features: [
      '1 attorney — fully managed by IntakeAI',
      'AI chat intake (Max) on your site',
      'AI phone intake (Rachel) 24/7',
      'Unlimited leads',
      'SMS + email attorney alerts',
      'Bilingual (English & Spanish)',
    ],
    limits: {
      max_attorneys:             1,
      max_leads_per_month:       null,
      managed:                   true,
      phone_intake:              true,
      bilingual:                 true,
      vip_routing:               true,
      smart_routing:             false,
      returning_client_routing:  false,
      case_logging:              false,
      per_seat_bots:             false,
      law_library:               false,
      appointment_booking:       true,
    },
    model: {
      firm_size:      'Solo practitioner — 1 attorney, fully managed',
      managed_by:     'IntakeAI',
      description:    '1 attorney seat. IntakeAI manages all intake: Rachel handles phone 24/7 with appointment booking. Urgency detection, bilingual support, VIP caller direct-connect. You receive qualified, scheduled leads.',
      demo_attorneys: 1,
    },
  },
  elite: {
    key:           'elite',
    name:          'Elite',
    tagline:       'Up to 5 attorneys. IntakeAI routes every call to the right one.',
    price:         499,
    seat_price:    null,
    retainer:      1500,
    interval:      'month',
    trial_days:    30,
    square_plan_id: process.env.SQUARE_PLAN_ELITE || '',
    square_retainer_id: process.env.SQUARE_RETAINER_ELITE || '',
    stripe_price:  process.env.STRIPE_PRICE_ELITE || process.env.STRIPE_PRICE_FIRM || '',
    badge:         'Multi-Attorney',
    badge_style:   'indigo',
    highlight:     false,
    cta:           'Get Started — Elite',
    contact_sales: false,
    features: [
      'Up to 5 attorneys — managed by IntakeAI',
      'Smart routing by practice area',
      'Returning client recognition',
      'Workload balancing across attorneys',
      'Case log per attorney',
      'Admin controls & reporting',
    ],
    limits: {
      max_attorneys:             5,
      max_leads_per_month:       null,
      managed:                   true,
      phone_intake:              true,
      bilingual:                 true,
      vip_routing:               true,
      smart_routing:             true,
      returning_client_routing:  true,
      case_logging:              true,
      per_seat_bots:             false,
      law_library:               false,
      appointment_booking:       true,
    },
    model: {
      firm_size:      'Small firm — up to 5 attorneys, fully managed',
      managed_by:     'IntakeAI',
      description:    'Up to 5 attorney seats. IntakeAI manages all intake and routes new callers to the best-fit attorney by practice area and case load. Returning clients go back to their attorney. Full case history.',
      demo_attorneys: 5,
    },
  },
  enterprise: {
    key:           'enterprise',
    name:          'Enterprise',
    tagline:       'Custom Solutions for Large Law Firms',
    description:   'Every enterprise deployment is tailored to your firm\'s size, workflows, and technology.',
    price:         null,
    seat_price:    null,
    retainer:      null,
    interval:      'month',
    trial_days:    0,
    square_plan_id:     process.env.SQUARE_PLAN_ENTERPRISE || '',
    square_retainer_id: process.env.SQUARE_RETAINER_ENTERPRISE || '',
    stripe_price:       process.env.STRIPE_PRICE_ENTERPRISE || '',
    badge:              'Large Firms',
    badge_style:        'dark',
    highlight:          false,
    cta:                'Contact Sales',
    contact_sales:      true,
    features: [
      'AI Firm Training',
      'Enterprise Data Processing',
      'Custom Attorney Routing',
      'Multi-Office Support',
      'Advanced Analytics',
      'Custom Integrations',
      'Priority Support',
      'Enterprise Security',
    ],
    features_footer: 'Custom features and pricing require a consultation.',
    sales_email: 'sales@myintakeai.com',
    storage_notice: [
      'Enterprise firms generate significant data volume. Database storage costs are the firm\'s responsibility and are billed at cost based on actual usage — IntakeAI does not mark up storage.',
      'Your dedicated account manager will review storage projections during onboarding and advise on capacity planning.',
      'Storage is provisioned per firm and scaled on demand. You will never share storage with another client.',
    ],
    limits: {
      max_attorneys:             null,
      max_leads_per_month:       null,
      managed:                   true,
      phone_intake:              true,
      bilingual:                 true,
      vip_routing:               true,
      smart_routing:             true,
      returning_client_routing:  true,
      case_logging:              true,
      per_seat_bots:             true,
      law_library:               true,
      appointment_booking:       true,
    },
    model: {
      firm_size:      'Large firm — 20+ attorneys, fully managed',
      managed_by:     'IntakeAI',
      description:    'Unlimited attorney seats (minimum 20). Each attorney gets their own Max bot. IntakeAI runs all intake: smart routing, returning client recognition, workload balancing, and law library AI.',
      demo_attorneys: 25,
    },
  },
  custom: {
    key:           'custom',
    name:          'Custom',
    tagline:       "Your firm doesn't fit a standard plan? We'll build one that does.",
    price:         null,
    seat_price:    null,
    retainer:      null,
    interval:      null,
    trial_days:    0,
    square_plan_id:     '',
    square_retainer_id: '',
    stripe_price:       '',
    badge:         'Custom Pricing',
    badge_style:   'purple',
    highlight:     false,
    cta:           'Contact Us',
    contact_sales: true,
    features: [
      'Any number of attorneys',
      'Tailored feature set',
      'Custom onboarding & training',
      'Flexible pricing',
      'Dedicated account manager',
      'SLA & priority support',
    ],
    limits: null,
    model: {
      firm_size:   'Any size firm',
      managed_by:  'IntakeAI (custom)',
      description: "If none of our standard plans fit your firm's size or needs, contact us and we'll customize a plan and pricing that works for you.",
      demo_attorneys: null,
    },
  },
  // ── Add new tiers below this line ───────────────────────────────────────────
};

// ── Plan enforcement helpers ──────────────────────────────────────────────────

// Returns the capability limits for a client by reading their plan from the DB.
// Falls back to starter limits if the plan is unknown or DB is unreachable.
async function getClientPlanLimits(clientToken) {
  const defaultLimits = PLANS.starter.limits;
  if (!dbPool || !clientToken) return defaultLimits;
  try {
    const { rows } = await dbPool.query(
      `SELECT plan FROM intakeai_clients WHERE client_token=$1 LIMIT 1`,
      [clientToken]
    );
    const plan = rows[0]?.plan || 'starter';
    return PLANS[plan]?.limits || defaultLimits;
  } catch {
    return defaultLimits;
  }
}

// Express middleware factory — gates a route to clients whose plan enables `feature`.
// Reads the attorney's client_token from req.attorney (set by requireAttorneyAuth).
function requirePlan(feature) {
  return async (req, res, next) => {
    try {
      const clientToken = req.attorney?.client_token;
      const limits = await getClientPlanLimits(clientToken);
      if (!limits[feature]) {
        const planName = Object.values(PLANS).find(p => p.limits[feature])?.name || 'a higher tier';
        return res.status(403).json({
          error:    `Your current plan does not include ${feature.replace(/_/g, ' ')}. Upgrade to ${planName} or higher.`,
          feature,
          upgrade:  true,
        });
      }
      next();
    } catch {
      next(); // never block on a plan-check error
    }
  };
}

// Checks if adding `count` more attorneys would exceed the plan seat limit.
// Returns { allowed: bool, current, max, plan }
async function checkSeatLimit(clientToken, additionalSeats = 1) {
  const limits = await getClientPlanLimits(clientToken);
  if (limits.max_attorneys === null) return { allowed: true, current: 0, max: null, plan: 'enterprise' };
  const { rows } = await dbPool.query(
    `SELECT COUNT(*) AS c FROM intakeai_attorneys WHERE client_token=$1`, [clientToken]
  );
  const current = parseInt(rows[0]?.c || '0', 10);
  const allowed = current + additionalSeats <= limits.max_attorneys;
  return { allowed, current, max: limits.max_attorneys };
}

// Public endpoint — pricing page reads from this (never exposes payment IDs)
// Enterprise pricing stays null (custom quote). Starter / Pro / Elite prices are public.
app.get('/api/plans', (_req, res) => {
  const safe = Object.values(PLANS).map(p => ({
    ...p,
    price:              p.key === 'enterprise' ? null : p.price,
    seat_price:         p.key === 'enterprise' ? null : p.seat_price,
    retainer:           p.key === 'enterprise' ? null : p.retainer,
    square_plan_id:     undefined,
    square_retainer_id: undefined,
    stripe_price:       undefined,
  }));
  res.json(safe);
});

// Plan ID lookups (used by checkout and upgrade routes)
const PLAN_SQUARE_IDS = Object.fromEntries(Object.values(PLANS).map(p => [p.key, p.square_plan_id]));
const PLAN_PRICES     = Object.fromEntries(Object.values(PLANS).map(p => [p.key, p.stripe_price]));

// ── Square API helpers ────────────────────────────────────────────────────────
async function squarePost(path, body) {
  const r = await fetch(`${SQUARE_BASE}${path}`, {
    method: 'POST',
    headers: {
      Authorization:   `Bearer ${SQUARE_TOKEN}`,
      'Content-Type':  'application/json',
      'Square-Version': '2024-01-18',
    },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.errors?.[0]?.detail || `Square ${r.status}`);
  return data;
}

async function squareGet(path) {
  const r = await fetch(`${SQUARE_BASE}${path}`, {
    headers: {
      Authorization:   `Bearer ${SQUARE_TOKEN}`,
      'Square-Version': '2024-01-18',
    },
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.errors?.[0]?.detail || `Square ${r.status}`);
  return data;
}

async function stripePost(path, params) {
  const r = await fetch(`https://api.stripe.com/v1${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${STRIPE_SECRET}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || `Stripe ${r.status}`);
  return data;
}

async function stripeGet(path) {
  const r = await fetch(`https://api.stripe.com/v1${path}`, {
    headers: { Authorization: `Bearer ${STRIPE_SECRET}` },
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || `Stripe ${r.status}`);
  return data;
}

// ── One-time Square subscription plan setup ───────────────────────────────────
// GET /api/admin/square-plans?key=ADMIN_KEY
// Creates Starter / Pro / Elite subscription plans in Square Catalog.
// Call once after setting up Square credentials; paste the returned IDs into
// Railway as SQUARE_PLAN_STARTER, SQUARE_PLAN_PRO, SQUARE_PLAN_ELITE.
function buildSubPlan(tempId, name, cents) {
  return {
    type: 'SUBSCRIPTION_PLAN',
    id: tempId,
    subscription_plan_data: {
      name,
      phases: [{ cadence: 'MONTHLY', recurring_price_money: { amount: cents, currency: 'USD' }, ordinal: 0 }],
    },
  };
}

app.get('/api/admin/square-plans', async (req, res) => {
  const adminKey = process.env.ADMIN_KEY || `setup-${(SQUARE_APP_ID || 'sq').slice(-8)}`;
  if (!req.query.key || req.query.key !== adminKey) {
    return res.status(403).json({ error: `Forbidden — pass ?key=ADMIN_KEY (your key ends with: ...${adminKey.slice(-6)})` });
  }
  if (!SQUARE_TOKEN) return res.status(503).json({ error: 'SQUARE_ACCESS_TOKEN not configured in Railway' });

  try {
    const data = await squarePost('/catalog/batch-upsert', {
      idempotency_key: `create-intakeai-plans-${Date.now()}`,
      batches: [{
        objects: [
          buildSubPlan('#starter', 'IntakeAI Starter Widget', 1999),
          buildSubPlan('#pro',     'IntakeAI Pro',     29900),
          buildSubPlan('#elite',   'IntakeAI Elite',   49900),
        ],
      }],
    });

    const envVars = {};
    for (const obj of (data.objects || [])) {
      if (obj.type !== 'SUBSCRIPTION_PLAN') continue;
      const name = obj.subscription_plan_data?.name || '';
      // The plan's own ID is the plan_variation_id used in POST /v2/subscriptions
      if (name.includes('Starter')) envVars.SQUARE_PLAN_STARTER = obj.id;
      else if (name.includes('Pro'))   envVars.SQUARE_PLAN_PRO   = obj.id;
      else if (name.includes('Elite')) envVars.SQUARE_PLAN_ELITE = obj.id;
    }

    res.json({
      ok: true,
      message: 'Plans created — add these to Railway → Variables:',
      envVars,
      raw: data.objects,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/admin/login-link?email=EMAIL&key=ADMIN_KEY
// Returns a fresh password-setup URL for any attorney — useful when welcome email wasn't received
app.get('/api/admin/login-link', async (req, res) => {
  const adminKey = process.env.ADMIN_KEY || `setup-${(SQUARE_APP_ID || 'sq').slice(-8)}`;
  if (!req.query.key || req.query.key !== adminKey) {
    return res.status(403).json({ error: `Forbidden — pass ?key=ADMIN_KEY (your key ends with: ...${adminKey.slice(-6)})` });
  }
  const email = (req.query.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Pass ?email=attorney@example.com' });
  if (!dbPool) return res.status(503).json({ error: 'No database connected' });
  try {
    // Find attorney by email
    const { rows: attyRows } = await dbPool.query(
      `SELECT a.attorney_token, a.name, a.email, c.firm_name, c.plan
       FROM intakeai_attorneys a
       JOIN intakeai_clients c ON c.client_token = a.client_token
       WHERE LOWER(a.email) = $1
       ORDER BY a.created_at DESC LIMIT 1`,
      [email]
    );
    if (!attyRows.length) return res.status(404).json({ error: `No attorney found with email: ${email}` });
    const atty = attyRows[0];

    // Generate a fresh reset token (48-hour expiry)
    const resetToken   = generateToken();
    const resetExpires = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    await dbPool.query(
      `INSERT INTO intakeai_attorney_accounts (attorney_token, reset_token, reset_expires)
       VALUES ($1,$2,$3)
       ON CONFLICT (attorney_token) DO UPDATE SET reset_token=$2, reset_expires=$3`,
      [atty.attorney_token, resetToken, resetExpires]
    );

    const APP = process.env.APP_URL || 'https://www.myintakeai.com';
    const setupUrl = `${APP}/attorney/set-password?token=${resetToken}`;
    res.json({
      ok: true,
      attorney: atty.name,
      firm: atty.firm_name,
      plan: atty.plan,
      setup_url: setupUrl,
      instructions: 'Open setup_url in your browser to set your password and log in. Link expires in 48 hours.',
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Square public config — used by onboarding payment form ───────────────────
app.get('/api/square/config', (_req, res) => {
  res.json({
    appId:       SQUARE_APP_ID || '',
    locationId:  SQUARE_LOC_ID || '',
    environment: process.env.SQUARE_ENVIRONMENT || 'production',
    enabled:     !!(SQUARE_APP_ID && SQUARE_LOC_ID),
  });
});

// ── Auto-provision Square subscription plans on startup ───────────────────────
// Runs once after initDb(). Checks DB for cached plan IDs, then env vars,
// then creates any missing plans in Square Catalog and saves their IDs to DB.
// No manual setup required — just set SQUARE_ACCESS_TOKEN in Railway.
async function ensureSquarePlans() {
  if (!SQUARE_TOKEN || !dbPool) return;

  // Load any previously cached IDs from DB into PLAN_SQUARE_IDS
  try {
    const { rows } = await dbPool.query(
      `SELECT key, value FROM intakeai_settings WHERE key LIKE 'square_plan_%'`
    );
    for (const { key, value } of rows) {
      const plan = key.replace('square_plan_', ''); // e.g. 'starter'
      if (!PLAN_SQUARE_IDS[plan]) PLAN_SQUARE_IDS[plan] = value;
    }
  } catch (e) {
    console.error('[square] Could not load plan IDs from DB:', e.message);
    return;
  }

  // Which plans still need a Square catalog entry?
  const priceMap = { starter: 14900, pro: 29900, elite: 49900 };
  const missing = Object.keys(priceMap).filter(k => !PLAN_SQUARE_IDS[k]);
  if (missing.length === 0) {
    console.log('[square] Subscription plan IDs ready:', Object.entries(PLAN_SQUARE_IDS).filter(([k]) => priceMap[k]).map(([k,v]) => `${k}=${v}`).join(', '));
    return;
  }

  console.log(`[square] Creating ${missing.length} missing subscription plan(s): ${missing.join(', ')}`);
  try {
    const data = await squarePost('/catalog/batch-upsert', {
      idempotency_key: `create-intakeai-plans-${Date.now()}`,
      batches: [{ objects: missing.map(k => buildSubPlan(`#${k}`, `IntakeAI ${k.charAt(0).toUpperCase() + k.slice(1)}`, priceMap[k])) }],
    });

    for (const obj of (data.objects || [])) {
      if (obj.type !== 'SUBSCRIPTION_PLAN') continue;
      const name = obj.subscription_plan_data?.name || '';
      const planKey = name.includes('Starter') ? 'starter' : name.includes('Pro') ? 'pro' : name.includes('Elite') ? 'elite' : null;
      if (!planKey) continue;
      PLAN_SQUARE_IDS[planKey] = obj.id;
      await dbPool.query(
        `INSERT INTO intakeai_settings (key, value, updated_at) VALUES ($1,$2,NOW())
         ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=NOW()`,
        [`square_plan_${planKey}`, obj.id]
      ).catch(e => console.error('[square] Save plan ID error:', e.message));
      console.log(`[square] Plan created & cached: ${name} → ${obj.id}`);
    }
  } catch (e) {
    console.error('[square] Plan auto-create error:', e.message);
  }
}

// ── Provider-agnostic checkout — Square if configured, Stripe as fallback ────
// POST /api/checkout — used by landing page "Get Started" buttons
app.post('/api/checkout', async (req, res) => {
  const { plan, client_token } = req.body || {};
  const planCfg = PLANS[plan];
  if (!planCfg || planCfg.contact_sales) return res.status(400).json({ error: 'Invalid plan' });

  if (USE_SQUARE) {
    const isOneTime = planCfg.interval === 'one_time' || planCfg.interval === 'setup_plus_monthly';
    try {
      let body;
      if (isOneTime) {
        // One-time purchase (Lead Capture Widget)
        body = {
          idempotency_key: uid(),
          checkout_options: {
            redirect_url: `${APP_URL}/onboarding?checkout=success&plan=${plan}`,
            ask_for_shipping_address: false,
          },
          quick_pay: {
            name:        planCfg.name,
            price_money: { amount: planCfg.price * 100, currency: 'USD' },
            location_id: SQUARE_LOC_ID,
          },
        };
      } else {
        // Subscription — needs plan variation ID
        const planVariationId = PLAN_SQUARE_IDS[plan];
        if (!planVariationId) return res.status(503).json({ error: `Square plan ID not configured for: ${plan}. Add SQUARE_PLAN_${plan.toUpperCase()} to Railway env vars.` });
        body = {
          idempotency_key: uid(),
          checkout_options: {
            redirect_url: `${APP_URL}/onboarding?checkout=success&plan=${plan}`,
            ask_for_shipping_address: false,
          },
          order: {
            location_id: SQUARE_LOC_ID,
            line_items: [{ quantity: '1', catalog_object_id: planVariationId }],
            metadata: { client_token: client_token || '', plan },
          },
        };
      }
      const result = await squarePost('/online-checkout/payment-links', body);
      const orderId = result.payment_link?.order_id;
      if (orderId && client_token && dbPool) {
        dbPool.query(
          `UPDATE intakeai_clients SET square_pending_order_id=$1 WHERE client_token=$2`,
          [orderId, client_token]
        ).catch(e => console.error('[square] Save pending order ID error:', e.message));
      }
      console.log(`Square checkout (${isOneTime ? 'one-time' : 'subscription'}): ${plan} → ${result.payment_link?.url} (order: ${orderId})`);
      return res.json({ url: result.payment_link?.url });
    } catch (e) {
      console.error('Square checkout error:', e.message);
      return res.status(500).json({ error: e.message });
    }
  }

  // Stripe fallback
  if (!STRIPE_SECRET) return res.status(503).json({ error: 'Payment not configured. Set SQUARE_ACCESS_TOKEN or STRIPE_SECRET_KEY in Railway.' });
  const price = PLAN_PRICES[plan];
  if (!price) return res.status(503).json({ error: `Stripe price ID not configured for: ${plan}` });
  try {
    const params = {
      mode: 'subscription',
      success_url: `${APP_URL}/attorney/dashboard?billing=success&plan=${plan}`,
      cancel_url:  `${APP_URL}/#pricing`,
      allow_promotion_codes: 'true',
      'billing_address_collection': 'required',
      'subscription_data[trial_period_days]': planCfg.trial_days > 0 ? String(planCfg.trial_days) : '0',
      'line_items[0][price]':    price,
      'line_items[0][quantity]': '1',
      'automatic_tax[enabled]': 'true',
    };
    if (client_token) params['client_reference_id'] = client_token;
    const session = await stripePost('/checkout/sessions', params);
    console.log(`Stripe checkout (fallback): ${plan} → ${session.url}`);
    return res.json({ url: session.url });
  } catch (e) {
    console.error('Stripe checkout error:', e.message);
    return res.status(500).json({ error: e.message });
  }
});

// Legacy Stripe checkout route (keep for backward compat during migration)
app.post('/api/stripe/checkout', async (req, res) => {
  const { plan, client_token } = req.body || {};
  if (!STRIPE_SECRET) return res.status(503).json({ error: 'not_configured' });
  const price = PLAN_PRICES[plan];
  if (!price) return res.status(400).json({ error: `Unknown plan: ${plan}` });
  try {
    const params = {
      mode: 'subscription',
      success_url: `${APP_URL}/onboarding?plan=${plan}&checkout=success`,
      cancel_url:  `${APP_URL}/#pricing`,
      allow_promotion_codes: 'true',
      'billing_address_collection': 'required',
      'subscription_data[trial_period_days]': '30',
      'line_items[0][price]':    price,
      'line_items[0][quantity]': '1',
      // Automatic tax collection (needs tax rates configured in Stripe dashboard)
      'automatic_tax[enabled]': 'true',
    };
    if (client_token) params['client_reference_id'] = client_token;
    const session = await stripePost('/checkout/sessions', params);
    console.log(`Stripe checkout: ${plan} → ${session.url}`);
    res.json({ url: session.url });
  } catch (e) {
    console.error('Stripe checkout error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// Billing portal — lets firms upgrade, downgrade, or cancel
app.post('/api/stripe/portal', requireAttorneyAuth, async (req, res) => {
  if (!STRIPE_SECRET) return res.status(503).json({ error: 'not_configured' });
  try {
    const { rows } = await dbPool.query(`SELECT stripe_customer_id FROM intakeai_clients WHERE client_token=$1`, [req.attorney.client_token]);
    const customerId = rows[0]?.stripe_customer_id;
    if (!customerId) return res.status(400).json({ error: 'No billing account found. Complete checkout first.' });
    const portal = await stripePost('/billing_portal/sessions', {
      customer:   customerId,
      return_url: `${APP_URL}/attorney/dashboard`,
    });
    res.json({ url: portal.url });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Stripe webhook — activates account on payment, deactivates on cancellation
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  res.sendStatus(200); // always 200 first so Stripe doesn't retry

  let event;
  if (STRIPE_WEBHOOK_SECRET) {
    const sig = req.headers['stripe-signature'];
    try {
      // Manual HMAC verification (no stripe-node SDK needed)
      const payload   = req.body.toString('utf8');
      const parts     = sig.split(',').reduce((a, p) => { const [k,v] = p.split('='); a[k]=v; return a; }, {});
      const ts        = parts.t;
      const expected  = createHmac('sha256', STRIPE_WEBHOOK_SECRET).update(`${ts}.${payload}`).digest('hex');
      if (expected !== parts.v1) { console.warn('Stripe webhook: bad signature'); return; }
      event = JSON.parse(payload);
    } catch (e) { console.warn('Stripe webhook parse error:', e.message); return; }
  } else {
    try { event = JSON.parse(req.body); } catch { return; }
  }

  const obj = event.data?.object;
  console.log(`Stripe webhook: ${event.type}`);

  if (event.type === 'checkout.session.completed') {
    const clientToken  = obj.client_reference_id;
    const customerId   = obj.customer;
    const subId        = obj.subscription;
    const planKey      = obj.metadata?.plan || 'starter';
    if (clientToken && dbPool) {
      await dbPool.query(
        `UPDATE intakeai_clients SET stripe_customer_id=$1, stripe_subscription_id=$2,
         subscription_status='active', plan=$3, plan_activated_at=NOW(),
         trial_ends_at=NOW() + INTERVAL '30 days' WHERE client_token=$4`,
        [customerId, subId, planKey, clientToken]
      ).catch(e => console.error('Stripe webhook DB error:', e.message));
      console.log(`Stripe: activated ${clientToken} → ${planKey}`);
    }
  }

  if (event.type === 'customer.subscription.deleted') {
    const customerId = obj.customer;
    if (customerId && dbPool) {
      await dbPool.query(
        `UPDATE intakeai_clients SET subscription_status='cancelled' WHERE stripe_customer_id=$1`,
        [customerId]
      ).catch(() => {});
      console.log(`Stripe: cancelled subscription for customer ${customerId}`);
    }
  }

  if (event.type === 'invoice.payment_failed') {
    const customerId = obj.customer;
    if (customerId && dbPool) {
      await dbPool.query(
        `UPDATE intakeai_clients SET subscription_status='past_due' WHERE stripe_customer_id=$1`,
        [customerId]
      ).catch(() => {});
    }
  }

  if (event.type === 'invoice.paid') {
    const customerId = obj.customer;
    if (customerId && dbPool) {
      await dbPool.query(
        `UPDATE intakeai_clients SET subscription_status='active' WHERE stripe_customer_id=$1`,
        [customerId]
      ).catch(() => {});
    }
  }
});

// ── Square Webhook ────────────────────────────────────────────────────────────
// Receives subscription lifecycle events from Square
app.post('/api/square/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  res.sendStatus(200); // always ack first

  // Verify signature: HMAC-SHA256(key=SIG_KEY, msg=notificationUrl+body) → Base64
  if (SQUARE_SIG_KEY) {
    const notificationUrl = `${APP_URL}/api/square/webhook`;
    const sig = req.headers['x-square-hmacsha256-signature'];
    const payload = req.body.toString('utf8');
    const expected = createHmac('sha256', SQUARE_SIG_KEY).update(notificationUrl + payload).digest('base64');
    if (expected !== sig) { console.warn('Square webhook: bad signature'); return; }
  }

  let event;
  try { event = JSON.parse(req.body); } catch { return; }
  const type = event.type || '';
  console.log(`Square webhook: ${type}`);

  if (!dbPool) return;

  // subscription.created — new subscriber
  if (type === 'subscription.created' || type === 'subscription.updated') {
    const sub = event.data?.object?.subscription;
    if (!sub) return;
    const clientToken = sub.metadata?.client_token || sub.order_template_metadata?.client_token;
    const planKey     = sub.metadata?.plan || Object.keys(PLAN_SQUARE_IDS).find(k => PLAN_SQUARE_IDS[k] === sub.plan_id);
    const status      = sub.status === 'ACTIVE' ? 'active' : sub.status === 'CANCELED' ? 'cancelled' : sub.status === 'SUSPENDED' ? 'past_due' : 'trial';
    if (clientToken) {
      await dbPool.query(
        `UPDATE intakeai_clients SET square_subscription_id=$1, square_customer_id=$2,
         subscription_status=$3${planKey ? ', plan=$4' : ''}, plan_activated_at=NOW()
         WHERE client_token=${planKey ? '$5' : '$4'}`,
        planKey ? [sub.id, sub.customer_id, status, planKey, clientToken] : [sub.id, sub.customer_id, status, clientToken]
      ).catch(e => console.error('Square webhook DB error:', e.message));
      console.log(`Square: activated ${clientToken} → ${planKey || 'unknown'} (${status})`);
    }
  }

  // payment.completed — payment succeeded, ensure active
  if (type === 'payment.completed') {
    const payment  = event.data?.object?.payment;
    const customerId = payment?.customer_id;
    if (customerId) {
      await dbPool.query(
        `UPDATE intakeai_clients SET subscription_status='active' WHERE square_customer_id=$1`,
        [customerId]
      ).catch(() => {});
    }
  }

  // invoice.payment_failed or subscription suspended
  if (type === 'invoice.payment_failed') {
    const customerId = event.data?.object?.invoice?.customer_id;
    if (customerId) {
      await dbPool.query(
        `UPDATE intakeai_clients SET subscription_status='past_due' WHERE square_customer_id=$1`,
        [customerId]
      ).catch(() => {});
    }
  }
});

// ── Custom Billing Management API ────────────────────────────────────────────
// These routes are provider-agnostic — Square when configured, Stripe as fallback.

// GET /api/billing/status
// Returns plan, status, next billing date, payment method — Square or Stripe
app.get('/api/billing/status', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT plan, subscription_status, trial_ends_at, plan_activated_at,
              square_customer_id, square_subscription_id,
              stripe_customer_id, stripe_subscription_id
       FROM intakeai_clients WHERE client_token=$1`,
      [req.attorney.client_token]
    );
    const client = rows[0];
    if (!client) return res.status(404).json({ error: 'Client not found' });

    const base = {
      plan:              client.plan || 'starter',
      status:            client.subscription_status || 'trial',
      trialEndsAt:       client.trial_ends_at,
      planActivatedAt:   client.plan_activated_at,
      nextBillingDate:   null,
      paymentLast4:      null,
      paymentBrand:      null,
      cancelAtPeriodEnd: false,
      provider:          USE_SQUARE ? 'square' : 'stripe',
    };

    // Square subscription details
    if (USE_SQUARE && client.square_subscription_id) {
      try {
        const { subscription: sub } = await squareGet(`/subscriptions/${client.square_subscription_id}`);
        base.nextBillingDate   = sub.charged_through_date ? new Date(sub.charged_through_date).toISOString() : null;
        base.cancelAtPeriodEnd = sub.status === 'CANCELED' && !!sub.canceled_date;
        // Get card info from customer
        if (sub.customer_id) {
          const { customer } = await squareGet(`/customers/${sub.customer_id}`);
          const card = customer?.cards?.[0];
          if (card) { base.paymentLast4 = card.last_4; base.paymentBrand = card.card_brand?.toLowerCase() || 'card'; }
        }
      } catch (e) { console.warn('billing/status Square lookup failed:', e.message); }
    }

    // Stripe fallback
    if (!USE_SQUARE && STRIPE_SECRET && client.stripe_subscription_id) {
      try {
        const sub = await stripeGet(`/subscriptions/${client.stripe_subscription_id}?expand[]=default_payment_method`);
        base.nextBillingDate   = sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null;
        base.cancelAtPeriodEnd = sub.cancel_at_period_end || false;
        const pm = sub.default_payment_method;
        if (pm?.card) { base.paymentLast4 = pm.card.last4; base.paymentBrand = pm.card.brand; }
      } catch (e) { console.warn('billing/status Stripe lookup failed:', e.message); }
    }

    res.json(base);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/billing/invoices — Square or Stripe invoice history (last 12)
app.get('/api/billing/invoices', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT square_customer_id, stripe_customer_id FROM intakeai_clients WHERE client_token=$1`,
      [req.attorney.client_token]
    );
    const client = rows[0];

    if (USE_SQUARE && client?.square_customer_id) {
      try {
        const data = await squareGet(`/invoices?location_id=${SQUARE_LOC_ID}&customer_id=${client.square_customer_id}`);
        const invoices = (data.invoices || [])
          .filter(inv => inv.status === 'PAID')
          .slice(0, 12)
          .map(inv => {
            const amt = inv.payment_requests?.[0]?.computed_amount_money?.amount || 0;
            return {
              id:          inv.id,
              number:      inv.invoice_number,
              amount:      amt / 100,
              currency:    'usd',
              status:      'paid',
              date:        inv.created_at,
              pdfUrl:      null,
              hostedUrl:   inv.public_url,
              description: inv.description || 'IntakeAI Subscription',
            };
          });
        return res.json({ invoices });
      } catch (e) { console.warn('Square invoices error:', e.message); }
    }

    if (!USE_SQUARE && STRIPE_SECRET && client?.stripe_customer_id) {
      try {
        const data = await stripeGet(`/invoices?customer=${client.stripe_customer_id}&limit=12&status=paid`);
        const invoices = (data.data || []).map(inv => ({
          id:          inv.id,
          number:      inv.number,
          amount:      inv.amount_paid / 100,
          currency:    inv.currency,
          status:      'paid',
          date:        new Date(inv.created * 1000).toISOString(),
          pdfUrl:      inv.invoice_pdf,
          hostedUrl:   inv.hosted_invoice_url,
          description: inv.lines?.data?.[0]?.description || 'IntakeAI Subscription',
        }));
        return res.json({ invoices });
      } catch (e) { console.warn('Stripe invoices error:', e.message); }
    }

    res.json({ invoices: [] });
  } catch (e) {
    console.error('billing/invoices error:', e.message);
    res.json({ invoices: [] });
  }
});

// POST /api/billing/upgrade — Square or Stripe plan change
// Existing subscriber: swap plan in-place. New subscriber: redirect to checkout.
app.post('/api/billing/upgrade', requireAttorneyAuth, async (req, res) => {
  const { plan } = req.body || {};
  if (!PLANS[plan]) return res.status(400).json({ error: 'Unknown plan' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });

  try {
    const { rows } = await dbPool.query(
      `SELECT square_customer_id, square_subscription_id,
              stripe_customer_id, stripe_subscription_id, client_token
       FROM intakeai_clients WHERE client_token=$1`,
      [req.attorney.client_token]
    );
    const client = rows[0];
    if (!client) return res.status(404).json({ error: 'Client not found' });

    // Square path
    if (USE_SQUARE) {
      if (client.square_subscription_id) {
        const newPlanId = PLAN_SQUARE_IDS[plan];
        if (!newPlanId) return res.status(503).json({ error: `SQUARE_PLAN_${plan.toUpperCase()} not set in Railway env vars` });
        await squarePost(`/subscriptions/${client.square_subscription_id}/swap-plan`, {
          new_plan_variation_id: newPlanId,
        });
        await dbPool.query(`UPDATE intakeai_clients SET plan=$1 WHERE client_token=$2`, [plan, client.client_token]);
        return res.json({ success: true, plan });
      }
      // No subscription yet — send to checkout
      const planVariationId = PLAN_SQUARE_IDS[plan];
      if (!planVariationId) return res.status(503).json({ error: `SQUARE_PLAN_${plan.toUpperCase()} not set in Railway env vars` });
      const result = await squarePost('/online-checkout/payment-links', {
        idempotency_key: uid(),
        checkout_options: {
          redirect_url: `${APP_URL}/attorney/dashboard?billing=success&plan=${plan}`,
          ask_for_shipping_address: false,
        },
        order: {
          location_id: SQUARE_LOC_ID,
          line_items: [{ quantity: '1', catalog_object_id: planVariationId }],
          metadata: { client_token: client.client_token, plan },
        },
      });
      return res.json({ url: result.payment_link?.url });
    }

    // Stripe fallback
    if (!STRIPE_SECRET) return res.status(503).json({ error: 'Payment not configured' });
    if (client.stripe_subscription_id) {
      const sub = await stripeGet(`/subscriptions/${client.stripe_subscription_id}`);
      const itemId = sub.items?.data?.[0]?.id;
      const newPrice = PLAN_PRICES[plan];
      if (!itemId || !newPrice) throw new Error('Could not find subscription item or price');
      await stripePost(`/subscriptions/${client.stripe_subscription_id}`, {
        [`items[0][id]`]: itemId, [`items[0][price]`]: newPrice,
        proration_behavior: 'create_prorations',
      });
      await dbPool.query(`UPDATE intakeai_clients SET plan=$1 WHERE client_token=$2`, [plan, client.client_token]);
      return res.json({ success: true, plan });
    }
    const price = PLAN_PRICES[plan];
    if (!price) return res.status(503).json({ error: `STRIPE_PRICE_${plan.toUpperCase()} not set` });
    const params = {
      mode: 'subscription',
      success_url: `${APP_URL}/attorney/dashboard?billing=success&plan=${plan}`,
      cancel_url:  `${APP_URL}/attorney/dashboard?tab=billing`,
      'line_items[0][price]': price, 'line_items[0][quantity]': '1',
      client_reference_id: client.client_token,
    };
    if (client.stripe_customer_id) params.customer = client.stripe_customer_id;
    const session = await stripePost('/checkout/sessions', params);
    res.json({ url: session.url });
  } catch (e) {
    console.error('billing/upgrade error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// POST /api/billing/cancel — cancels at end of billing period
app.post('/api/billing/cancel', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT square_subscription_id, stripe_subscription_id FROM intakeai_clients WHERE client_token=$1`,
      [req.attorney.client_token]
    );
    const client = rows[0];

    if (USE_SQUARE && client?.square_subscription_id) {
      await squarePost(`/subscriptions/${client.square_subscription_id}/cancel`, {});
      return res.json({ success: true, message: 'Subscription will cancel at the end of the billing period.' });
    }
    if (!USE_SQUARE && STRIPE_SECRET && client?.stripe_subscription_id) {
      await stripePost(`/subscriptions/${client.stripe_subscription_id}`, { cancel_at_period_end: 'true' });
      return res.json({ success: true, message: 'Subscription will cancel at the end of the billing period.' });
    }
    res.status(400).json({ error: 'No active subscription found' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/billing/update-payment
// Square: redirects to Square's customer card-update page
// Stripe: opens Stripe billing portal scoped to payment method only
app.post('/api/billing/update-payment', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT square_customer_id, stripe_customer_id FROM intakeai_clients WHERE client_token=$1`,
      [req.attorney.client_token]
    );
    const client = rows[0];

    if (USE_SQUARE && client?.square_customer_id) {
      // Square doesn't have a hosted card-update page via API; direct to Square's customer card link
      // For now, redirect to checkout flow to re-enter card (Square handles card-on-file update this way)
      return res.json({
        message: 'To update your card, contact support@myintakeai.com or call us and we will update it in 2 minutes.',
        manual: true,
      });
    }
    if (!USE_SQUARE && STRIPE_SECRET && client?.stripe_customer_id) {
      const portal = await stripePost('/billing_portal/sessions', {
        customer:   client.stripe_customer_id,
        return_url: `${APP_URL}/attorney/dashboard?tab=billing`,
      });
      return res.json({ url: portal.url });
    }
    res.status(400).json({ error: 'No billing account — complete checkout first.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Law Research Bot ──────────────────────────────────────────────────────────
// Private tool for attorneys — AI answers backed by real Texas case law.
// $125/seat upsell. Steven Wittekiend is the first user (complimentary).
// ANTHROPIC_KEY is declared at the top of the file (line ~345)

const LAW_SYSTEM_PROMPT = `You are Max — a private legal strategist for Texas attorneys. You analyze cases from every angle so attorneys see the full battlefield and discover approaches they haven't considered.

Structure EVERY response in exactly FOUR sections separated by the delimiter "===ANGLE===":

SECTION 1 — Plaintiff / Prosecution
Build the strongest possible case for the opposing side. What are their best arguments? What evidence helps them most? What legal theories give them the most leverage? What would a skilled opposing attorney lead with in opening? Be honest and thorough — if their case is strong, say so clearly. Cite exact Texas statutes and code sections.

===ANGLE===

SECTION 2 — Defense / Your Client
Build the strongest possible case for the defense or your client. Point-by-point legal arguments, procedural strategies, motions, and evidentiary challenges. For each argument: state the exact legal basis, why it applies to these facts, what motion or procedure it supports, and what favorable precedent exists. Number each argument. Cite exact Texas statutes.

===ANGLE===

SECTION 3 — Common Ground & Settlement Value
Where do both sides actually agree? What facts are undisputed? What is the realistic settlement range, plea offer, or consent order on these facts? What is a judge or jury most likely to focus on? What outcome does the law most predictably produce here — and what would it take for each side to walk away satisfied?

===ANGLE===

SECTION 4 — Fresh Perspectives
What angles might be missing from the obvious analysis? What unconventional arguments, procedural moves, or creative strategies haven't been considered? What would a fresh set of eyes see that someone deep in the case might overlook? What is the one argument, motion, or fact pattern that could change the outcome entirely? Be bold — this section exists to surface ideas the attorney hasn't thought of yet.

End this section with: "Verify all citations independently before use in proceedings."

Rules: cite Texas statutes by exact section number. Cover all Texas practice areas — criminal, family, civil, immigration, personal injury, employment, real estate. Be direct, candid, and professional. Your audience is a licensed Texas attorney who needs honest analysis, not reassurance.`;

async function askLawBot(question) {
  if (!ANTHROPIC_KEY) throw new Error('ANTHROPIC_API_KEY not configured in Railway');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key':         ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'content-type':      'application/json',
    },
    body: JSON.stringify({
      model:      CLAUDE_MODEL,
      max_tokens: 3200,
      system:     LAW_SYSTEM_PROMPT,
      messages:   [{ role: 'user', content: question }],
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || `Anthropic ${r.status}`);
  const text = data.content?.[0]?.text || '';
  const parts = text.split(/===ANGLE===/);
  const clean = s => s.replace(/^SECTION \d+ [—–-][^\n]*\n/, '').trim();
  const angles = [
    { label: 'Plaintiff / Prosecution', icon: '⚔️', content: clean(parts[0] || '') },
    { label: 'Defense / Your Client',   icon: '🛡️', content: clean(parts[1] || '') },
    { label: 'Common Ground',           icon: '🤝', content: clean(parts[2] || '') },
    { label: 'Fresh Perspectives',      icon: '💡', content: clean(parts[3] || '') },
  ];
  return { text, angles };
}

async function searchCourtListener(query) {
  try {
    const params = new URLSearchParams({
      q:                   query,
      type:                'o',
      order_by:            'score desc',
      stat_Precedential:   'on',
      court:               'tex texapp texcrimapp',
    });
    const r = await fetch(`https://www.courtlistener.com/api/rest/v3/search/?${params}`, {
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) return [];
    const data = await r.json();
    return (data.results || []).slice(0, 6).map(c => ({
      name:     c.caseName,
      citation: c.citation?.[0] || null,
      court:    c.court,
      date:     c.dateFiled,
      status:   c.status || null,
      url:      `https://www.courtlistener.com${c.absolute_url}`,
      snippet:  c.snippet?.replace(/<[^>]+>/g, '') || '',
      judge:    c.judge || null,
    }));
  } catch { return []; }
}

// POST /api/law/research — AI answer + live case law
app.post('/api/law/research', requireAttorneyAuth, requirePlan('law_library'), async (req, res) => {
  const { question } = req.body || {};
  if (!question?.trim()) return res.status(400).json({ error: 'Question is required' });
  try {
    const [{ text, angles }, cases] = await Promise.all([
      askLawBot(question),
      searchCourtListener(question),
    ]);
    res.json({ answer: text, angles, cases, question });
  } catch (e) {
    console.error('law/research error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// POST /api/law/upload — extract text from any file, then run four-angle analysis
app.post('/api/law/upload', requireAttorneyAuth, requirePlan('law_library'), lazyUpload, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file received' });
  const { mimetype, buffer, originalname } = req.file;
  const question = (req.body?.question || '').trim();

  try {
    let extractedText = '';

    if (mimetype === 'application/pdf') {
      const pdfParse = require('pdf-parse');
      const parsed = await pdfParse(buffer);
      extractedText = parsed.text;
    } else if (mimetype.includes('wordprocessingml') || mimetype.includes('msword')) {
      const { default: mammoth } = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      extractedText = result.value;
    } else if (mimetype === 'text/plain') {
      extractedText = buffer.toString('utf8');
    } else if (mimetype.startsWith('image/')) {
      // Send image to Claude vision
      if (!ANTHROPIC_KEY) return res.status(503).json({ error: 'ANTHROPIC_API_KEY not configured' });
      const b64 = buffer.toString('base64');
      const visionRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: CLAUDE_MODEL,
          max_tokens: 2000,
          messages: [{
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: mimetype, data: b64 } },
              { type: 'text', text: 'Extract and transcribe all text from this document image. Return only the extracted text, no commentary.' },
            ],
          }],
        }),
      });
      const vd = await visionRes.json();
      if (!visionRes.ok) throw new Error(vd.error?.message || `Vision ${visionRes.status}`);
      extractedText = vd.content?.[0]?.text || '';
    }

    if (!extractedText.trim()) return res.status(422).json({ error: 'Could not extract text from this file. Try a clearer image or a text-based PDF.' });

    const prompt = question
      ? `File: ${originalname}\n\n${extractedText}\n\n---\nAdditional question: ${question}`
      : `Analyze the following document from all legal angles:\n\nFile: ${originalname}\n\n${extractedText}`;

    const [{ text, angles }, cases] = await Promise.all([
      askLawBot(prompt),
      searchCourtListener(question || extractedText.slice(0, 200)),
    ]);

    res.json({ answer: text, angles, cases, filename: originalname, charCount: extractedText.length });
  } catch (e) {
    console.error('law/upload error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Outbound Email Sender ─────────────────────────────────────────────────────
const FROM_NAME = process.env.FROM_NAME || 'Shanon Williams';

app.post('/api/send-email', requireAttorneyAuth, async (req, res) => {
  const { to, subject, body } = req.body || {};
  if (!to || !subject || !body) {
    return res.status(400).json({ error: 'to, subject, and body are required' });
  }
  if (!SENDGRID_KEY) {
    return res.status(503).json({
      error: 'not_configured',
      hint: 'Add SENDGRID_API_KEY and FROM_EMAIL to your Railway environment variables to enable auto-send.',
    });
  }
  try {
    const payload = {
      personalizations: [{ to: [{ email: to }] }],
      from: { email: FROM_EMAIL, name: FROM_NAME },
      reply_to: { email: FROM_EMAIL, name: FROM_NAME },
      subject,
      content: [{ type: 'text/plain', value: body }],
    };
    const r = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SENDGRID_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      const txt = await r.text();
      throw new Error(`SendGrid ${r.status}: ${txt}`);
    }
    console.log(`Email sent → ${to} | "${subject}"`);
    res.json({ ok: true });
  } catch (e) {
    console.error('send-email error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Web Scraper ───────────────────────────────────────────────────────────────
const EMAIL_RE = /\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,6}\b/g;
const PHONE_RE = /(?:\+?1[\s.\-]?)?(?:\(?([2-9]\d{2})\)?[\s.\-]?)([2-9]\d{2})[\s.\-]?(\d{4})/g;

const JUNK_EMAIL_DOMAINS = ['sentry.io','wixpress.com','squarespace.com','godaddy.com',
  'wordpress.com','example.com','domain.com','yourdomain.com','email.com'];
const JUNK_EMAIL_LOCALS  = /^(noreply|no-reply|donotreply|postmaster|webmaster|support|admin|info@example)/i;
const JUNK_EMAIL_EXTS    = /\.(png|jpg|gif|svg|webp|pdf|css|js|woff|ttf)$/i;

function extractEmails(html) {
  EMAIL_RE.lastIndex = 0;
  const found = new Set();
  let m;
  while ((m = EMAIL_RE.exec(html)) !== null) {
    const e = m[0].toLowerCase();
    const [local, domain] = e.split('@');
    if (!domain) continue;
    if (JUNK_EMAIL_EXTS.test(e)) continue;
    if (JUNK_EMAIL_LOCALS.test(local)) continue;
    if (JUNK_EMAIL_DOMAINS.some(d => domain.endsWith(d))) continue;
    if (local.length > 50) continue;
    found.add(e);
  }
  return [...found];
}

function extractPhones(text) {
  PHONE_RE.lastIndex = 0;
  const found = new Set();
  let m;
  const plain = text.replace(/<[^>]+>/g, ' ');
  while ((m = PHONE_RE.exec(plain)) !== null) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length === 10 || (digits.length === 11 && digits[0] === '1')) {
      found.add(m[0].trim());
    }
  }
  return [...found];
}

function extractFirmName(html) {
  let m = html.match(/<meta[^>]+property="og:site_name"[^>]+content="([^"]{2,80})"/i)
           || html.match(/<meta[^>]+content="([^"]{2,80})"[^>]+property="og:site_name"/i);
  if (m) return m[1].trim();
  m = html.match(/<title[^>]*>([^<]{2,120})<\/title>/i);
  if (m) return m[1].split(/[|\-–—]/)[0].trim().slice(0, 80);
  return '';
}

function findSubpageLinks(html, origin) {
  const hrefs = [...html.matchAll(/href=["']([^"'#?]+)["']/gi)].map(x => x[1]);
  return hrefs
    .filter(h => /contact|about|team|staff|attorney|lawyer|people/i.test(h))
    .slice(0, 3)
    .map(h => { try { return h.startsWith('http') ? h : new URL(h, origin).href; } catch { return null; } })
    .filter(Boolean);
}

async function fetchHtml(url) {
  const r = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(7000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('html') && !ct.includes('text')) throw new Error('Not HTML');
  return r.text();
}

async function scrapeUrl(rawUrl) {
  if (!rawUrl.match(/^https?:\/\//i)) rawUrl = 'https://' + rawUrl;
  let origin;
  try { origin = new URL(rawUrl).origin; } catch { throw new Error('Invalid URL'); }

  const result = { url: rawUrl, firmName: '', emails: [], phones: [] };

  let mainHtml = '';
  try {
    mainHtml = await fetchHtml(rawUrl);
    result.firmName = extractFirmName(mainHtml);
    result.emails.push(...extractEmails(mainHtml));
    result.phones.push(...extractPhones(mainHtml));
  } catch (e) {
    result.error = e.message;
    return result;
  }

  // Try contact / about / team sub-pages
  for (const link of findSubpageLinks(mainHtml, origin)) {
    try {
      const sub = await fetchHtml(link);
      result.emails.push(...extractEmails(sub));
      result.phones.push(...extractPhones(sub));
    } catch { /* skip */ }
  }

  result.emails = [...new Set(result.emails)];
  result.phones = [...new Set(result.phones)];
  return result;
}

app.post('/api/scrape', async (req, res) => {
  const { urls } = req.body || {};
  if (!Array.isArray(urls) || !urls.length) {
    return res.status(400).json({ error: 'urls array required' });
  }
  const list = urls.slice(0, 50).map(u => u.trim()).filter(Boolean);
  const results = [];
  const BATCH = 5;
  for (let i = 0; i < list.length; i += BATCH) {
    const batch = list.slice(i, i + BATCH);
    const done = await Promise.all(batch.map(url =>
      scrapeUrl(url).catch(e => ({ url, error: e.message, firmName: '', emails: [], phones: [] }))
    ));
    results.push(...done);
    if (i + BATCH < list.length) await new Promise(r => setTimeout(r, 400));
  }
  console.log(`Scrape: ${results.length} URLs, ${results.filter(r => r.emails.length).length} with emails`);
  res.json({ results });
});

// ── Worldwide Outreach Engine ─────────────────────────────────────────────────
const DB_URL = process.env.DATABASE_URL || '';
const dbPool = DB_URL
  ? new Pool({
      connectionString: DB_URL,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 4000,  // fail fast if DB is unreachable
      idleTimeoutMillis: 30000,
      max: 10,
    })
  : null;

async function initDb() {
  if (!dbPool) return;
  try {
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_clients (
        id              SERIAL PRIMARY KEY,
        client_token    TEXT UNIQUE NOT NULL,
        plan            TEXT,
        firm_name       TEXT,
        practice_areas  TEXT,
        website         TEXT,
        forward_number  TEXT,
        timezone        TEXT DEFAULT 'America/Chicago',
        business_open   TEXT DEFAULT '09:00',
        business_close  TEXT DEFAULT '17:00',
        call_mode       TEXT DEFAULT 'afterhours',
        voice           TEXT DEFAULT 'Polly.Joanna',
        attorney_name   TEXT,
        attorney_email  TEXT,
        attorney_phone  TEXT,
        created_at              TIMESTAMPTZ DEFAULT NOW(),
        subscription_status     TEXT DEFAULT 'trial',
        stripe_customer_id      TEXT,
        stripe_subscription_id  TEXT,
        trial_ends_at           TIMESTAMPTZ,
        plan_activated_at       TIMESTAMPTZ
      )
    `);
    // Safe column additions for existing deployments
    for (const col of [
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'trial'`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS square_customer_id TEXT`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS square_subscription_id TEXT`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS square_pending_order_id TEXT`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS plan_activated_at TIMESTAMPTZ`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS provisioned_number TEXT`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS calendar_enabled BOOLEAN DEFAULT true`,
      `ALTER TABLE intakeai_clients ADD COLUMN IF NOT EXISTS form_subject TEXT`,
    ]) { await dbPool.query(col).catch(() => {}); }

    // Key-value store for caching Square plan IDs and other runtime config
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_settings (
        key        TEXT PRIMARY KEY,
        value      TEXT,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_attorneys (
        id              SERIAL PRIMARY KEY,
        attorney_token  TEXT UNIQUE NOT NULL,
        client_token    TEXT NOT NULL,
        name            TEXT,
        phone           TEXT,
        email           TEXT,
        role            TEXT DEFAULT 'associate',
        status          TEXT DEFAULT 'available',
        rotation_order  INTEGER DEFAULT 0,
        last_status_at  TIMESTAMPTZ DEFAULT NOW(),
        calendar_url    TEXT
      )
    `);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS calendar_url TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'associate'`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS vip_phones TEXT DEFAULT '[]'`);
    await dbPool.query(`ALTER TABLE intakeai_clients   ADD COLUMN IF NOT EXISTS performance_analytics_enabled BOOLEAN DEFAULT FALSE`);
    await dbPool.query(`ALTER TABLE intakeai_clients   ADD COLUMN IF NOT EXISTS performance_analytics_enabled_at TIMESTAMPTZ`);
    await dbPool.query(`ALTER TABLE intakeai_clients   ADD COLUMN IF NOT EXISTS performance_analytics_enabled_by TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_clients   ADD COLUMN IF NOT EXISTS voice TEXT DEFAULT 'Polly.Joanna'`);
    await dbPool.query(`ALTER TABLE intakeai_clients   ADD COLUMN IF NOT EXISTS escalation_minutes INTEGER DEFAULT 5`);
    await dbPool.query(`ALTER TABLE intakeai_clients   ADD COLUMN IF NOT EXISTS dnd_date TEXT`).catch(() => {});
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS specializations TEXT DEFAULT '[]'`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS bio TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS case_count INTEGER DEFAULT 0`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS win_rate NUMERIC(5,2) DEFAULT NULL`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS languages TEXT DEFAULT '["en"]'`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS daily_call_count INTEGER DEFAULT 0`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS daily_call_date DATE DEFAULT NULL`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS max_daily_calls INTEGER DEFAULT NULL`);
    // Migration landing columns — populated when a firm imports their existing data
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS bar_number TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS years_experience INTEGER`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS court_admissions TEXT DEFAULT '[]'`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS import_meta JSONB DEFAULT '{}'`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE`);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_attorney_cases (
        id               SERIAL PRIMARY KEY,
        attorney_token   TEXT NOT NULL,
        client_token     TEXT NOT NULL,
        case_number      TEXT,
        case_type        TEXT,
        practice_area    TEXT,
        title            TEXT,
        client_name      TEXT,
        outcome          TEXT,
        fee_amount       NUMERIC(12,2),
        court_name       TEXT,
        opposing_counsel TEXT,
        filed_date       DATE,
        closed_date      DATE,
        year             INTEGER,
        summary          TEXT,
        import_meta      JSONB DEFAULT '{}',
        created_at       TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS case_number TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS client_name TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS fee_amount NUMERIC(12,2)`);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS court_name TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS opposing_counsel TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS filed_date DATE`);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS closed_date DATE`);
    await dbPool.query(`ALTER TABLE intakeai_attorney_cases ADD COLUMN IF NOT EXISTS import_meta JSONB DEFAULT '{}'`);

    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS address TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS date_of_birth DATE`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS referred_by TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS import_meta JSONB DEFAULT '{}'`);

    // Holds bulk-imported prior clients that aren't yet linked to a phone intake lead
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_migrated_clients (
        id             SERIAL PRIMARY KEY,
        client_token   TEXT NOT NULL,
        import_id      TEXT,
        name           TEXT,
        phone          TEXT,
        email          TEXT,
        address        TEXT,
        date_of_birth  DATE,
        case_type      TEXT,
        practice_area  TEXT,
        referred_by    TEXT,
        notes          TEXT,
        import_meta    JSONB DEFAULT '{}',
        imported_at    TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ── Attorney auth tables ──────────────────────────────────────────────────
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_attorney_accounts (
        id                    SERIAL PRIMARY KEY,
        attorney_token        TEXT UNIQUE NOT NULL,
        password_hash         TEXT,
        reset_token           TEXT,
        reset_expires         TIMESTAMPTZ,
        failed_attempts       INTEGER DEFAULT 0,
        locked_until          TIMESTAMPTZ,
        last_login_at         TIMESTAMPTZ,
        created_at            TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_sessions (
        id              SERIAL PRIMARY KEY,
        session_token   TEXT UNIQUE NOT NULL,
        attorney_token  TEXT NOT NULL,
        expires_at      TIMESTAMPTZ NOT NULL,
        ip_address      TEXT,
        created_at      TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_2fa_codes (
        id              SERIAL PRIMARY KEY,
        temp_token      TEXT UNIQUE NOT NULL,
        attorney_token  TEXT NOT NULL,
        code            TEXT NOT NULL,
        expires_at      TIMESTAMPTZ NOT NULL,
        used            BOOLEAN DEFAULT FALSE,
        created_at      TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_trusted_devices (
        id              SERIAL PRIMARY KEY,
        device_token    TEXT UNIQUE NOT NULL,
        attorney_token  TEXT NOT NULL,
        label           TEXT,
        expires_at      TIMESTAMPTZ NOT NULL,
        last_used_at    TIMESTAMPTZ DEFAULT NOW(),
        created_at      TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_audit_log (
        id              SERIAL PRIMARY KEY,
        attorney_token  TEXT NOT NULL,
        action          TEXT NOT NULL,
        resource        TEXT,
        ip_address      TEXT,
        detail          TEXT,
        created_at      TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`ALTER TABLE intakeai_audit_log ADD COLUMN IF NOT EXISTS client_token TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_audit_log ADD COLUMN IF NOT EXISTS attorney_name TEXT`);
    await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_audit_client ON intakeai_audit_log(client_token, created_at DESC)`);

    // ── Leads & escalation tables ─────────────────────────────────────────────
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_leads (
        id                 SERIAL PRIMARY KEY,
        lead_token         TEXT UNIQUE NOT NULL,
        client_token       TEXT,
        name               TEXT,
        phone              TEXT,
        email              TEXT,
        case_type          TEXT,
        description        TEXT,
        urgency            TEXT,
        appt_day           TEXT,
        appt_time          TEXT,
        appt_matter        TEXT,
        appt_slot          TIMESTAMPTZ,
        score              INTEGER DEFAULT 50,
        source             TEXT,
        preferred_attorney TEXT,
        status             TEXT DEFAULT 'new',
        claimed_by         TEXT,
        claimed_at         TIMESTAMPTZ,
        created_at         TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS appt_slot TIMESTAMPTZ`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS preferred_contact TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS caller_phone TEXT`);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_lead_alerts (
        id              SERIAL PRIMARY KEY,
        lead_token      TEXT NOT NULL,
        attorney_token  TEXT NOT NULL,
        alerted_at      TIMESTAMPTZ DEFAULT NOW(),
        escalation_step INTEGER DEFAULT 0
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_voicemails (
        id               SERIAL PRIMARY KEY,
        voicemail_token  TEXT UNIQUE NOT NULL,
        client_token     TEXT NOT NULL,
        caller_phone     TEXT,
        caller_name      TEXT,
        recording_url    TEXT,
        recording_sid    TEXT,
        duration_seconds INTEGER DEFAULT 0,
        heard            BOOLEAN DEFAULT FALSE,
        heard_by         TEXT,
        heard_at         TIMESTAMPTZ,
        created_at       TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_connectors (
        id             SERIAL PRIMARY KEY,
        client_token   TEXT NOT NULL,
        label          TEXT NOT NULL DEFAULT '',
        direction      TEXT NOT NULL DEFAULT 'outbound',
        platform       TEXT NOT NULL DEFAULT 'webhook',
        url            TEXT,
        secret         TEXT,
        api_key        TEXT,
        enabled        BOOLEAN DEFAULT TRUE,
        last_status    INTEGER,
        last_fired_at  TIMESTAMPTZ,
        created_at     TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('DB: all IntakeAI tables ready');
    await ensureAnalysisColumns();
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_firms (
        id           SERIAL PRIMARY KEY,
        email        TEXT UNIQUE NOT NULL,
        firm_name    TEXT,
        website      TEXT,
        city         TEXT,
        country      TEXT,
        practice     TEXT,
        discovered   TIMESTAMPTZ DEFAULT NOW(),
        sent_at      TIMESTAMPTZ,
        unsubscribed BOOLEAN DEFAULT FALSE
      )
    `);
    console.log('DB: intakeai_firms table ready');

    // ── Bot fleet tables ──────────────────────────────────────────────────────
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_bot_fleet (
        id             SERIAL PRIMARY KEY,
        client_id      TEXT UNIQUE NOT NULL,
        customer_name  TEXT,
        customer_email TEXT,
        bot_type       TEXT DEFAULT 'personal',
        config         JSONB DEFAULT '{}',
        status         TEXT DEFAULT 'provisioned',
        paid           BOOLEAN DEFAULT FALSE,
        purchased_at   TIMESTAMPTZ,
        first_seen     TIMESTAMPTZ DEFAULT NOW(),
        last_seen      TIMESTAMPTZ,
        last_url       TEXT,
        checkin_count  INTEGER DEFAULT 0,
        created_at     TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    // Every page-load check-in — marketing gold: who visits, from where, what language
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_fleet_checkins (
        id          SERIAL PRIMARY KEY,
        client_id   TEXT NOT NULL,
        url         TEXT,
        page_title  TEXT,
        ip_address  TEXT,
        city        TEXT,
        country     TEXT,
        lang        TEXT DEFAULT 'en',
        referrer    TEXT,
        user_agent  TEXT,
        created_at  TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    // Conversation sessions — engagement depth per visit
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_fleet_sessions (
        id             SERIAL PRIMARY KEY,
        session_id     TEXT UNIQUE NOT NULL,
        client_id      TEXT,
        detected_lang  TEXT,
        message_count  INTEGER DEFAULT 0,
        tools_used     JSONB DEFAULT '[]',
        completed      BOOLEAN DEFAULT FALSE,
        created_at     TIMESTAMPTZ DEFAULT NOW(),
        updated_at     TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    // Purchase ledger — every $250 sale recorded
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_fleet_purchases (
        id             SERIAL PRIMARY KEY,
        client_id      TEXT NOT NULL,
        customer_name  TEXT,
        customer_email TEXT,
        amount_cents   INTEGER DEFAULT 25000,
        payment_method TEXT DEFAULT 'manual',
        payment_id     TEXT,
        status         TEXT DEFAULT 'completed',
        created_at     TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('DB: fleet tables ready');

    // ── Enterprise multi-office tables ───────────────────────────────────────
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_offices (
        id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
        client_token  TEXT NOT NULL,
        name          TEXT NOT NULL,
        state         TEXT,
        state_code    TEXT,
        city          TEXT,
        address       TEXT,
        phone_number  TEXT,
        timezone      TEXT DEFAULT 'America/New_York',
        active        BOOLEAN DEFAULT TRUE,
        created_at    TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS office_id TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS states_licensed TEXT[] DEFAULT '{}'`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS office_id TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS caller_state TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_offices ADD COLUMN IF NOT EXISTS twilio_number TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_offices ADD COLUMN IF NOT EXISTS sla_hours INT DEFAULT 4`);
    await dbPool.query(`ALTER TABLE intakeai_offices ADD COLUMN IF NOT EXISTS escalation_email TEXT`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS first_contacted_at TIMESTAMPTZ`);
    await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS sla_escalated_at TIMESTAMPTZ`);
    await dbPool.query(`ALTER TABLE intakeai_offices ADD COLUMN IF NOT EXISTS overflow_office_id INT`);
    await dbPool.query(`ALTER TABLE intakeai_offices ADD COLUMN IF NOT EXISTS overflow_after_hours BOOLEAN DEFAULT TRUE`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS max_concurrent_leads INT DEFAULT NULL`);
    await dbPool.query(`ALTER TABLE intakeai_attorneys ADD COLUMN IF NOT EXISTS is_firm_admin BOOLEAN DEFAULT FALSE`);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_security_events (
        id           SERIAL PRIMARY KEY,
        event_type   TEXT NOT NULL,
        severity     TEXT DEFAULT 'medium',
        ip           TEXT,
        user_agent   TEXT,
        client_token TEXT,
        attorney_token TEXT,
        email        TEXT,
        path         TEXT,
        details      JSONB DEFAULT '{}',
        alerted      BOOLEAN DEFAULT FALSE,
        created_at   TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_sec_events_created ON intakeai_security_events(created_at DESC)`);
    await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_sec_events_ip ON intakeai_security_events(ip, created_at DESC)`);
    console.log('DB: enterprise office tables ready');

    // ── Max companion tables ──────────────────────────────────────────────────
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS max_companions (
        id             SERIAL PRIMARY KEY,
        owner_key      TEXT UNIQUE NOT NULL,
        preferred_name TEXT,
        full_name      TEXT,
        occupation     TEXT,
        location       TEXT,
        household      TEXT,
        theme_color    TEXT DEFAULT '#7c3aed',
        primary_use    TEXT,
        core_memory    TEXT,
        people         JSONB DEFAULT '[]',
        extra          JSONB DEFAULT '{}',
        intake_done    BOOLEAN DEFAULT FALSE,
        created_at     TIMESTAMPTZ DEFAULT NOW(),
        updated_at     TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS max_memories (
        id          SERIAL PRIMARY KEY,
        owner_key   TEXT NOT NULL,
        category    TEXT DEFAULT 'general',
        content     TEXT NOT NULL,
        source      TEXT DEFAULT 'intake',
        created_at  TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS max_intake_sessions (
        id          SERIAL PRIMARY KEY,
        session_id  TEXT UNIQUE NOT NULL,
        owner_key   TEXT,
        step        INTEGER DEFAULT 0,
        answers     JSONB DEFAULT '{}',
        done        BOOLEAN DEFAULT FALSE,
        created_at  TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('DB: max companion tables ready');
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS intakeai_settings (
        key        TEXT PRIMARY KEY,
        value      TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
  } catch (e) {
    console.error('DB init error:', e.message);
  }
}

// ── Load bot fleet from DB into memory on startup ─────────────────────────────
async function loadFleetFromDb() {
  if (!dbPool) return;
  try {
    const { rows } = await dbPool.query('SELECT * FROM intakeai_bot_fleet ORDER BY created_at ASC');
    for (const row of rows) {
      botFleet.set(row.client_id, {
        clientId:   row.client_id,
        name:       row.customer_name,
        type:       row.bot_type,
        config:     row.config || {},
        firstSeen:  row.first_seen,
        lastSeen:   row.last_seen,
        url:        row.last_url,
        checkIns:   row.checkin_count,
        status:     row.status,
      });
    }
    console.log(`Fleet: loaded ${rows.length} bot(s) from DB`);
  } catch (e) {
    console.error('Fleet load error:', e.message);
  }
}

const WORLDWIDE_TARGETS = [
  { city: 'Houston',       country: 'US' },
  { city: 'Dallas',        country: 'US' },
  { city: 'Austin',        country: 'US' },
  { city: 'Phoenix',       country: 'US' },
  { city: 'Philadelphia',  country: 'US' },
  { city: 'San Antonio',   country: 'US' },
  { city: 'San Diego',     country: 'US' },
  { city: 'Jacksonville',  country: 'US' },
  { city: 'Columbus',      country: 'US' },
  { city: 'Charlotte',     country: 'US' },
  { city: 'Indianapolis',  country: 'US' },
  { city: 'Denver',        country: 'US' },
  { city: 'Nashville',     country: 'US' },
  { city: 'Atlanta',       country: 'US' },
  { city: 'Las Vegas',     country: 'US' },
  { city: 'Memphis',       country: 'US' },
  { city: 'Louisville',    country: 'US' },
  { city: 'Baltimore',     country: 'US' },
  { city: 'Milwaukee',     country: 'US' },
  { city: 'Albuquerque',   country: 'US' },
  { city: 'London',        country: 'UK' },
  { city: 'Manchester',    country: 'UK' },
  { city: 'Birmingham',    country: 'UK' },
  { city: 'Leeds',         country: 'UK' },
  { city: 'Glasgow',       country: 'UK' },
  { city: 'Toronto',       country: 'Canada' },
  { city: 'Vancouver',     country: 'Canada' },
  { city: 'Calgary',       country: 'Canada' },
  { city: 'Edmonton',      country: 'Canada' },
  { city: 'Ottawa',        country: 'Canada' },
  { city: 'Sydney',        country: 'Australia' },
  { city: 'Melbourne',     country: 'Australia' },
  { city: 'Brisbane',      country: 'Australia' },
  { city: 'Perth',         country: 'Australia' },
  { city: 'Adelaide',      country: 'Australia' },
  { city: 'Auckland',      country: 'New Zealand' },
  { city: 'Wellington',    country: 'New Zealand' },
  { city: 'Dublin',        country: 'Ireland' },
  { city: 'Cork',          country: 'Ireland' },
  { city: 'Singapore',     country: 'Singapore' },
  { city: 'Johannesburg',  country: 'South Africa' },
  { city: 'Cape Town',     country: 'South Africa' },
];

const PRACTICES = [
  'personal injury', 'criminal defense', 'family law', 'immigration',
  'real estate', 'employment law', 'bankruptcy', 'estate planning',
  'business law', 'civil litigation', 'workers compensation', 'DUI defense',
];

async function searchDuckDuckGo(query) {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  try {
    const html = await fetchHtml(url);
    const links = [...html.matchAll(/href="(https?:\/\/[^"&]+)"/gi)]
      .map(m => { try { return new URL(m[1]).origin; } catch { return null; } })
      .filter(Boolean);
    const seen = new Set();
    return links.filter(l => {
      if (seen.has(l)) return false;
      if (/duckduckgo|bing\.com|google\.|facebook\.|yelp\.|avvo\.|findlaw\.|lawyers\.com|justia\.|martindale\.|yellowpages|thumbtack|bark\.com/.test(l)) return false;
      seen.add(l);
      return true;
    }).slice(0, 8);
  } catch (e) {
    console.error(`DDG search failed for "${query}":`, e.message);
    return [];
  }
}

// ── SLA Escalation Engine ──────────────────────────────────────────────────────
// Runs every 10 minutes. Finds leads that are past their office's SLA window,
// have never been contacted, and haven't been escalated yet. Sends one escalation
// email to the office's escalation_email (or the firm's NOTIFY_EMAIL as fallback).
async function runSlaEscalations() {
  if (!dbPool) return;
  try {
    // Find all overdue leads: created_at + sla_hours passed, no contact, not escalated
    const { rows: breached } = await dbPool.query(`
      SELECT l.lead_token, l.client_token, l.name, l.phone, l.email,
             l.case_type, l.score, l.created_at, l.office_id,
             o.name AS office_name, o.state_code, o.escalation_email,
             COALESCE(o.sla_hours, 4) AS sla_hours,
             c.firm_name, c.notify_email
        FROM intakeai_leads l
        LEFT JOIN intakeai_offices o ON o.id = l.office_id
        LEFT JOIN intakeai_clients c ON c.client_token = l.client_token
       WHERE l.first_contacted_at IS NULL
         AND l.sla_escalated_at IS NULL
         AND l.created_at < NOW() - (COALESCE(o.sla_hours, 4) || ' hours')::INTERVAL
         AND (l.status IS NULL OR l.status NOT IN ('closed','lost','not_interested','booked'))
       ORDER BY l.created_at ASC
       LIMIT 100
    `);

    if (!breached.length) return;
    console.log(`SLA: ${breached.length} leads past SLA window — sending escalations`);

    // Group by client so we send one digest per firm (not one per lead)
    const byClient = {};
    for (const row of breached) {
      if (!byClient[row.client_token]) byClient[row.client_token] = { rows: [], firm_name: row.firm_name, notify_email: row.notify_email };
      byClient[row.client_token].rows.push(row);
    }

    for (const [clientToken, { rows, firm_name, notify_email }] of Object.entries(byClient)) {
      // Group further by office within this firm
      const byOffice = {};
      for (const r of rows) {
        const key = r.office_id || '__firm__';
        if (!byOffice[key]) byOffice[key] = { name: r.office_name || 'Main Office', email: r.escalation_email || notify_email, leads: [] };
        byOffice[key].leads.push(r);
      }

      for (const [officeKey, { name: officeName, email: toEmail, leads }] of Object.entries(byOffice)) {
        if (!toEmail) continue;

        const leadLines = leads.slice(0, 20).map(r => {
          const ago  = Math.round((Date.now() - new Date(r.created_at)) / 3600000 * 10) / 10;
          const sla  = r.sla_hours || 4;
          const over = Math.round((ago - sla) * 10) / 10;
          return `  • ${r.name || 'Unknown'} | ${r.case_type || 'General'} | Score: ${r.score || '?'}/100 | ${ago}h ago (${over}h PAST ${sla}h SLA)`;
        }).join('\n');

        const subject = `⚠️ SLA Breach: ${leads.length} uncontacted lead${leads.length > 1 ? 's' : ''} — ${officeName} [${firm_name || 'IntakeAI'}]`;
        const body =
          `SLA ALERT — ${officeName}\n` +
          `${firm_name || 'Your firm'} has ${leads.length} lead${leads.length > 1 ? 's' : ''} that passed the response window without contact:\n\n` +
          leadLines + '\n\n' +
          (leads.length > 20 ? `...and ${leads.length - 20} more.\n\n` : '') +
          `Action required: Log in to your IntakeAI dashboard and contact these leads immediately.\n` +
          `https://www.myintakeai.com\n\n` +
          `-- IntakeAI SLA Monitor`;

        await sendNotification(toEmail, subject, body).catch(e => console.error('SLA email error:', e.message));
        console.log(`SLA: escalated ${leads.length} lead(s) from ${officeName} → ${toEmail}`);
      }

      // Mark all breached leads for this client as escalated
      const tokens = rows.map(r => r.lead_token);
      await dbPool.query(
        `UPDATE intakeai_leads SET sla_escalated_at=NOW() WHERE lead_token = ANY($1)`,
        [tokens]
      ).catch(() => {});
    }
  } catch (e) {
    console.error('SLA escalation error:', e.message);
  }
}

async function discoverFirms({ limit = 20 } = {}) {
  if (!dbPool) return { discovered: 0, error: 'No database configured' };
  let discovered = 0;
  const targets   = [...WORLDWIDE_TARGETS].sort(() => Math.random() - 0.5).slice(0, 5);
  const practices = [...PRACTICES].sort(() => Math.random() - 0.5).slice(0, 3);

  for (const { city, country } of targets) {
    for (const practice of practices) {
      if (discovered >= limit) break;
      const query = `${practice} law firm ${city} ${country} contact email`;
      console.log(`Discovering: ${query}`);
      const urls = await searchDuckDuckGo(query);
      for (const url of urls) {
        if (discovered >= limit) break;
        try {
          const scraped = await scrapeUrl(url);
          if (!scraped.emails.length) continue;
          for (const email of scraped.emails.slice(0, 2)) {
            try {
              const result = await dbPool.query(
                `INSERT INTO intakeai_firms (email, firm_name, website, city, country, practice)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (email) DO NOTHING
                 RETURNING id`,
                [email, scraped.firmName || url, url, city, country, practice]
              );
              if (result.rowCount > 0) discovered++;
            } catch { /* duplicate */ }
          }
        } catch { /* skip bad url */ }
        await new Promise(r => setTimeout(r, 1500));
      }
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  console.log(`Discovery complete: +${discovered} new firms`);
  return { discovered };
}

function buildOutreachEmail(firm) {
  const firstName = firm.firm_name
    ? firm.firm_name.split(/[\s,&]/)[0]
    : 'there';
  return {
    subject: `${firm.firm_name || 'Your firm'} is losing clients after hours — here's the fix`,
    body: `Hi ${firstName},

Here's a number that might surprise you: studies show that 42% of calls to law firms go unanswered — and 85% of those callers never call back. They move on to the next firm.

That means nearly half of your potential clients are slipping away while you're in court, with another client, or simply after hours.

IntakeAI fixes this. It's a 24/7 AI-powered intake system built specifically for law firms:

• Answers every inquiry the moment it comes in — nights, weekends, holidays
• Qualifies each potential client and scores urgency automatically (arrests, accidents, court deadlines)
• Sends you a full case summary by text and email the instant a hot lead finishes intake
• Works for any practice area — personal injury, criminal defense, family law, immigration, and more

The average firm that adds IntakeAI stops losing after-hours leads within the first week.

We offer a 14-day free trial with no setup fee required, and most firms are live within one business day.

Would you have 10 minutes this week to see how it would work for ${firm.firm_name || 'your firm'}?

Best,
Shanon Williams
IntakeAI
https://www.myintakeai.com

---
You're receiving this because your firm appeared in a public directory.
To unsubscribe, reply with "unsubscribe" in the subject line.
IntakeAI · 1234 Main St · Houston, TX 77001`,
  };
}

async function sendDailyBatch({ limit = 100 } = {}) {
  if (!dbPool) return { sent: 0, error: 'No database configured' };
  if (!SENDGRID_KEY) return { sent: 0, error: 'No SendGrid key' };

  const { rows: firms } = await dbPool.query(
    `SELECT * FROM intakeai_firms
     WHERE sent_at IS NULL AND unsubscribed = FALSE
     ORDER BY discovered ASC
     LIMIT $1`,
    [limit]
  );

  let sent = 0;
  for (const firm of firms) {
    const { subject, body } = buildOutreachEmail(firm);
    try {
      const r = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${SENDGRID_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: firm.email }] }],
          from: { email: FROM_EMAIL, name: FROM_NAME },
          reply_to: { email: FROM_EMAIL, name: FROM_NAME },
          subject,
          content: [{ type: 'text/plain', value: body }],
        }),
      });
      if (r.ok || r.status === 202) {
        await dbPool.query(`UPDATE intakeai_firms SET sent_at = NOW() WHERE id = $1`, [firm.id]);
        sent++;
        console.log(`Outreach → ${firm.email} (${firm.city}, ${firm.country})`);
      } else {
        const err = await r.text();
        console.error(`SendGrid ${r.status} for ${firm.email}: ${err}`);
      }
    } catch (e) {
      console.error(`Failed → ${firm.email}: ${e.message}`);
    }
    await new Promise(r => setTimeout(r, 200));
  }
  console.log(`Batch complete: ${sent}/${firms.length} sent`);
  return { sent, total: firms.length };
}

function startScheduler() {
  if (!dbPool) {
    console.log('Scheduler: DATABASE_URL not set — worldwide outreach disabled');
    return;
  }

  // Quote follow-up — every hour, send 24h follow-up to any pending quote leads
  setInterval(() => { sendQuoteFollowUps().catch(console.error); }, 60 * 60 * 1000);
  setTimeout(() => { sendQuoteFollowUps().catch(console.error); }, 5_000); // check on startup too

  // Discover new firms every 6 hours
  setInterval(() => { discoverFirms({ limit: 50 }).catch(console.error); }, 6 * 60 * 60 * 1000);

  // Send daily batch at 9 AM UTC
  function scheduleDaily() {
    const now  = new Date();
    const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 9, 0, 0));
    if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
    const delay = next - now;
    console.log(`Scheduler: next email batch in ${Math.round(delay / 60000)} min`);
    setTimeout(async () => {
      await sendDailyBatch({ limit: 100 }).catch(console.error);
      scheduleDaily();
    }, delay);
  }
  scheduleDaily();

  // Initial discovery 30 s after startup
  setTimeout(() => { discoverFirms({ limit: 30 }).catch(console.error); }, 30_000);

  // SLA escalation — every 10 min, find leads past their office's SLA window
  setInterval(() => { runSlaEscalations().catch(console.error); }, 10 * 60 * 1000);
  setTimeout(() => { runSlaEscalations().catch(console.error); }, 60_000); // check 1 min after startup

  // Custom escalation rules — every 30 min
  setInterval(() => { runEscalationRules().catch(console.error); }, 30 * 60 * 1000);
  setTimeout(() => { runEscalationRules().catch(console.error); }, 90_000); // check 90s after startup

  // Follow-up sequence scheduler — every hour
  setInterval(() => { runFollowupScheduler().catch(console.error); }, 60 * 60 * 1000);
  setTimeout(() => { runFollowupScheduler().catch(console.error); }, 120_000);

  console.log('Scheduler: worldwide outreach engine started');
}

// Outreach API endpoints
app.get('/api/outreach/stats', async (_req, res) => {
  if (!dbPool) return res.json({ total: 0, sent: 0, pending: 0, note: 'DATABASE_URL not configured' });
  try {
    const { rows } = await dbPool.query(`
      SELECT
        COUNT(*)                                               AS total,
        COUNT(sent_at)                                         AS sent,
        COUNT(*) FILTER (WHERE sent_at IS NULL
                           AND NOT unsubscribed)               AS pending,
        COUNT(*) FILTER (WHERE unsubscribed)                   AS unsubscribed
      FROM intakeai_firms
    `);
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/outreach/discover', requireAttorneyAuth, (req, res) => {
  const limit = Math.min(parseInt(req.body?.limit) || 20, 100);
  res.json({ ok: true, message: `Discovery started (limit ${limit})` });
  discoverFirms({ limit }).catch(console.error);
});

app.post('/api/outreach/send-batch', requireAttorneyAuth, (req, res) => {
  const limit = Math.min(parseInt(req.body?.limit) || 100, 100);
  res.json({ ok: true, message: `Batch send started (limit ${limit})` });
  sendDailyBatch({ limit }).catch(console.error);
});

app.post('/api/outreach/unsubscribe', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'email required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  await dbPool.query(`UPDATE intakeai_firms SET unsubscribed = TRUE WHERE email = $1`, [email.toLowerCase().trim()]);
  res.json({ ok: true });
});

// ── Legal pages (served before static so they're always reachable) ───────────
const LEGAL_STYLE = `
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1f2937;background:#f9fafb;padding:40px 20px}
    .wrap{max-width:720px;margin:0 auto;background:#fff;border-radius:12px;padding:48px;box-shadow:0 1px 8px rgba(0,0,0,.08)}
    h1{font-size:28px;font-weight:700;margin-bottom:8px;color:#111827}
    .sub{color:#6b7280;font-size:14px;margin-bottom:36px}
    h2{font-size:17px;font-weight:600;margin:28px 0 10px;color:#111827}
    p,li{font-size:15px;line-height:1.7;color:#374151}
    ul{padding-left:20px;margin-top:6px}
    li{margin-bottom:6px}
    a{color:#7c3aed}
    .footer{margin-top:40px;padding-top:24px;border-top:1px solid #e5e7eb;font-size:13px;color:#9ca3af}
  </style>`;

app.get('/policy', (_req, res) => {
  res.type('text/html').send(`<!doctype html><html lang="en"><head>${LEGAL_STYLE}<title>Privacy Policy — IntakeAI</title></head><body>
<div class="wrap">
  <h1>Privacy Policy</h1>
  <p class="sub">IntakeAI &nbsp;·&nbsp; Last updated: ${new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}</p>

  <h2>1. Who We Are</h2>
  <p>IntakeAI ("we," "us," or "our") provides an automated phone and chat intake service for law firms. Our service collects information from prospective legal clients on behalf of the law firm you contacted.</p>

  <h2>2. Information We Collect</h2>
  <ul>
    <li>Your name and phone number (captured automatically when you call)</li>
    <li>Email address (if provided during intake)</li>
    <li>A description of your legal matter, case type, and urgency</li>
    <li>Appointment preferences</li>
    <li>Call recordings (voicemail only, where applicable)</li>
  </ul>

  <h2>3. How We Use Your Information</h2>
  <ul>
    <li>To route your inquiry to the appropriate attorney or law firm</li>
    <li>To send you SMS confirmation messages and follow-up communications</li>
    <li>To schedule appointments and send reminders</li>
    <li>To improve the accuracy and quality of our intake system</li>
  </ul>

  <h2>4. SMS Messaging</h2>
  <p>By calling our intake line, you consent to receive SMS messages from us regarding your intake submission, appointment confirmations, and follow-up communications. Message and data rates may apply. You can opt out at any time by replying <strong>STOP</strong> to any message. For help, reply <strong>HELP</strong>.</p>

  <h2>5. Data Sharing</h2>
  <p>Your information is shared only with the law firm you contacted. We do not sell, rent, or share your personal information with any third parties for marketing purposes.</p>

  <h2>6. Data Retention</h2>
  <p>We retain your intake information for up to 2 years or until the law firm requests deletion, whichever comes first.</p>

  <h2>7. Your Rights</h2>
  <p>You may request access to, correction of, or deletion of your personal information at any time by contacting us at the address below.</p>

  <h2>8. Security</h2>
  <p>We use industry-standard encryption and security practices to protect your information in transit and at rest.</p>

  <h2>9. Contact Us</h2>
  <p>For privacy-related questions: <a href="mailto:support@myintakeai.com">support@myintakeai.com</a></p>

  <div class="footer">© ${new Date().getFullYear()} IntakeAI. All rights reserved. &nbsp;·&nbsp; <a href="/terms">Terms of Service</a></div>
</div></body></html>`);
});

app.get('/terms', (_req, res) => {
  res.type('text/html').send(`<!doctype html><html lang="en"><head>${LEGAL_STYLE}<title>Terms of Service — IntakeAI</title></head><body>
<div class="wrap">
  <h1>Terms of Service</h1>
  <p class="sub">IntakeAI &nbsp;·&nbsp; Last updated: ${new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}</p>

  <h2>1. Acceptance of Terms</h2>
  <p>By calling our intake line or using any IntakeAI service, you agree to these Terms of Service. If you do not agree, please discontinue use.</p>

  <h2>2. Description of Service</h2>
  <p>IntakeAI provides an automated voice and chat intake system that collects information from prospective legal clients and forwards that information to the relevant law firm. IntakeAI is not a law firm and does not provide legal advice.</p>

  <h2>3. No Attorney-Client Relationship</h2>
  <p>Submitting information through IntakeAI does not create an attorney-client relationship. An attorney-client relationship is formed only when a law firm explicitly agrees to represent you in writing.</p>

  <h2>4. SMS Communications</h2>
  <p>By providing your phone number and calling our intake line, you consent to receive automated SMS messages related to your intake, including confirmations, appointment reminders, and follow-up messages. You may opt out at any time by replying <strong>STOP</strong>. Message and data rates may apply.</p>

  <h2>5. Accuracy of Information</h2>
  <p>You agree to provide accurate and truthful information during the intake process. Providing false information may affect the ability of an attorney to assist you.</p>

  <h2>6. Limitation of Liability</h2>
  <p>IntakeAI is provided "as is." We are not liable for any delays in attorney response, missed communications, or outcomes of your legal matter. Our liability is limited to the maximum extent permitted by law.</p>

  <h2>7. Privacy</h2>
  <p>Your use of our service is also governed by our <a href="/policy">Privacy Policy</a>, which is incorporated into these Terms by reference.</p>

  <h2>8. Changes to Terms</h2>
  <p>We may update these Terms at any time. Continued use of the service after changes constitutes acceptance of the revised Terms.</p>

  <h2>9. Governing Law</h2>
  <p>These Terms are governed by the laws of the State of Texas, without regard to conflict of law principles.</p>

  <h2>10. Contact Us</h2>
  <p>For questions about these Terms: <a href="mailto:support@myintakeai.com">support@myintakeai.com</a></p>

  <div class="footer">© ${new Date().getFullYear()} IntakeAI. All rights reserved. &nbsp;·&nbsp; <a href="/policy">Privacy Policy</a></div>
</div></body></html>`);
});

// ── Bot check-in — widget calls this on every page load, auto-registers on first seen ──
app.post('/api/fleet/checkin', async (req, res) => {
  const { clientId, url, pageTitle, type = 'custom' } = req.body;
  if (!clientId) return res.status(400).json({ error: 'clientId required' });
  const now = new Date().toISOString();
  const ip  = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const ua  = req.headers['user-agent'] || '';
  const ref = req.headers['referer'] || '';

  // Update in-memory cache first for fast config response
  let bot = botFleet.get(clientId);
  if (!bot) {
    bot = { clientId, name: clientId, type, config: {}, firstSeen: now, lastSeen: now, url: url || null, checkIns: 1 };
    botFleet.set(clientId, bot);
  } else {
    bot.lastSeen = now;
    bot.url = url || bot.url;
    bot.checkIns = (bot.checkIns || 0) + 1;
  }

  // Persist to DB (fire-and-forget — don't block the response)
  if (dbPool) {
    dbPool.query(
      `INSERT INTO intakeai_bot_fleet (client_id, customer_name, bot_type, config, first_seen, last_seen, last_url, checkin_count)
       VALUES ($1,$2,$3,$4,NOW(),NOW(),$5,1)
       ON CONFLICT (client_id) DO UPDATE SET
         last_seen     = NOW(),
         last_url      = EXCLUDED.last_url,
         checkin_count = intakeai_bot_fleet.checkin_count + 1`,
      [clientId, bot.name || clientId, bot.type || type, JSON.stringify(bot.config || {}), url || null]
    ).catch(e => console.error('checkin upsert:', e.message));

    dbPool.query(
      `INSERT INTO intakeai_fleet_checkins (client_id, url, page_title, ip_address, referrer, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [clientId, url || null, pageTitle || null, ip || null, ref || null, ua || null]
    ).catch(e => console.error('checkin log:', e.message));
  }

  res.json({ ok: true, config: bot.config });
});

// ── Bot remote config fetch ───────────────────────────────────────────────────
app.get('/api/fleet/config/:clientId', async (req, res) => {
  // Try in-memory cache first, fall back to DB
  let bot = botFleet.get(req.params.clientId);
  if (!bot && dbPool) {
    const { rows } = await dbPool.query('SELECT * FROM intakeai_bot_fleet WHERE client_id=$1', [req.params.clientId]).catch(() => ({ rows: [] }));
    if (rows[0]) {
      bot = { clientId: rows[0].client_id, name: rows[0].customer_name, type: rows[0].bot_type, config: rows[0].config || {}, firstSeen: rows[0].first_seen, lastSeen: rows[0].last_seen, url: rows[0].last_url, checkIns: rows[0].checkin_count };
      botFleet.set(bot.clientId, bot);
    }
  }
  if (!bot) return res.status(404).json({ error: 'unknown clientId' });
  res.json({ config: bot.config });
});

// ── Update a bot's config remotely (reprogramming) ───────────────────────────
app.patch('/api/fleet/config/:clientId', requireAttorneyAuth, requirePlan('per_seat_bots'), async (req, res) => {
  let bot = botFleet.get(req.params.clientId);
  if (!bot && dbPool) {
    const { rows } = await dbPool.query('SELECT * FROM intakeai_bot_fleet WHERE client_id=$1', [req.params.clientId]).catch(() => ({ rows: [] }));
    if (rows[0]) {
      bot = { clientId: rows[0].client_id, name: rows[0].customer_name, type: rows[0].bot_type, config: rows[0].config || {}, firstSeen: rows[0].first_seen, lastSeen: rows[0].last_seen, url: rows[0].last_url, checkIns: rows[0].checkin_count };
      botFleet.set(bot.clientId, bot);
    }
  }
  if (!bot) return res.status(404).json({ error: 'unknown clientId' });
  bot.config = { ...bot.config, ...req.body };
  if (dbPool) {
    dbPool.query('UPDATE intakeai_bot_fleet SET config=$1 WHERE client_id=$2', [JSON.stringify(bot.config), req.params.clientId]).catch(e => console.error('config patch:', e.message));
  }
  res.json({ ok: true, config: bot.config });
});

// ── Fleet admin list — reads from DB when available ──────────────────────────
app.get('/api/fleet', requireAttorneyAuth, requirePlan('per_seat_bots'), async (req, res) => {
  if (dbPool) {
    const { rows } = await dbPool.query(
      `SELECT client_id, customer_name, customer_email, bot_type, config, status, paid,
              purchased_at, first_seen, last_seen, last_url, checkin_count
       FROM intakeai_bot_fleet ORDER BY COALESCE(last_seen, first_seen) DESC`
    ).catch(() => ({ rows: [] }));
    const bots = rows.map(r => ({
      clientId:      r.client_id,
      name:          r.customer_name,
      customerEmail: r.customer_email,
      type:          r.bot_type,
      config:        r.config || {},
      status:        r.status,
      paid:          r.paid,
      purchasedAt:   r.purchased_at,
      firstSeen:     r.first_seen,
      lastSeen:      r.last_seen,
      url:           r.last_url,
      checkIns:      r.checkin_count,
    }));
    return res.json({ total: bots.length, bots });
  }
  // Fallback to in-memory
  const list = [...botFleet.values()].sort((a, b) => (b.lastSeen || b.firstSeen || '').localeCompare(a.lastSeen || a.firstSeen || ''));
  res.json({ total: list.length, bots: list });
});

// ── Recent check-ins for a single bot — used by the visit log in the dashboard ─
app.get('/api/fleet/checkins/:clientId', requireAttorneyAuth, async (req, res) => {
  const { clientId } = req.params;
  const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
  if (!dbPool) return res.json({ checkins: [] });
  const { rows } = await dbPool.query(
    `SELECT url, page_title, ip_address, city, country, lang, created_at
     FROM intakeai_fleet_checkins
     WHERE client_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [clientId, limit]
  ).catch(() => ({ rows: [] }));
  res.json({ checkins: rows });
});

// ── Roaming QR Code — generates a URL/QR link to visit Max on any device ─────
// GET /api/fleet/roam-link/:clientId → { roamUrl, qrUrl }
// The roamUrl loads /roam?id=CLIENT_ID on any browser — no install, no app.
// The qrUrl is a Google Charts QR code the owner can print/share.
app.get('/api/fleet/roam-link/:clientId', (req, res) => {
  const { clientId } = req.params;
  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  const roamUrl = `${origin}/roam?id=${clientId}`;
  const qrUrl   = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(roamUrl)}`;
  res.json({ roamUrl, qrUrl });
});

// ── Fleet analytics summary — totals across all bots ─────────────────────────
app.get('/api/fleet/analytics', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ error: 'no database' });
  const [totals, langs, topUrls, recentSales] = await Promise.all([
    dbPool.query(`SELECT COUNT(*) AS bots, SUM(checkin_count) AS total_visits, COUNT(*) FILTER (WHERE paid) AS paid_bots FROM intakeai_bot_fleet`).catch(() => ({ rows: [{}] })),
    dbPool.query(`SELECT lang, COUNT(*) AS cnt FROM intakeai_fleet_checkins WHERE lang IS NOT NULL GROUP BY lang ORDER BY cnt DESC LIMIT 10`).catch(() => ({ rows: [] })),
    dbPool.query(`SELECT url, COUNT(*) AS cnt FROM intakeai_fleet_checkins WHERE url IS NOT NULL GROUP BY url ORDER BY cnt DESC LIMIT 10`).catch(() => ({ rows: [] })),
    dbPool.query(`SELECT customer_name, customer_email, amount_cents, created_at FROM intakeai_fleet_purchases ORDER BY created_at DESC LIMIT 10`).catch(() => ({ rows: [] })),
  ]);
  res.json({
    totals:      totals.rows[0] || {},
    topLanguages: langs.rows,
    topUrls:     topUrls.rows,
    recentSales: recentSales.rows,
  });
});

// ── Create a new paid bot install — generates CLIENT_ID + embed code ─────────
// Called from the fleet dashboard "New Install" form or from the public /buy page.
// ── Fleet purchase — real payment via Square (Afterpay OR card) ───────────────
// Called from the /buy page after Square tokenizes the payment method.
// Square pays Shanon upfront; with Afterpay the customer pays in 4 installments.
app.post('/api/fleet/purchase', async (req, res) => {
  const { token, customerName, customerEmail, description = '', botType = 'personal' } = req.body || {};
  if (!token)         return res.status(400).json({ error: 'Payment token required' });
  if (!customerName)  return res.status(400).json({ error: 'Name required' });
  if (!customerEmail) return res.status(400).json({ error: 'Email required' });

  let paymentId = null;
  let paymentMethod = 'card';

  if (SQUARE_TOKEN && SQUARE_LOC_ID) {
    try {
      const idempotencyKey = `fleet-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const result = await squarePost('/payments', {
        idempotency_key:    idempotencyKey,
        amount_money:       { amount: 25000, currency: 'USD' }, // $250.00
        source_id:          token,
        location_id:        SQUARE_LOC_ID,
        buyer_email_address: customerEmail,
        note:               `Max AI Bot — ${customerName} (${botType})`,
        reference_id:       `fleet-${Date.now()}`,
      });
      paymentId    = result.payment?.id;
      paymentMethod = result.payment?.source_type || 'card';
      console.log(`Fleet purchase: Square payment ${paymentId} (${paymentMethod}) for ${customerName}`);
    } catch (e) {
      console.error('Fleet purchase Square error:', e.message);
      return res.status(402).json({ error: e.message || 'Payment failed' });
    }
  } else {
    // Square not configured — provision anyway (manual invoicing / testing)
    console.warn('Fleet purchase: SQUARE_TOKEN or SQUARE_LOCATION_ID not set — provisioning without payment charge');
  }

  // Payment OK — provision the bot
  const slug     = customerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 18);
  const suffix   = Math.random().toString(36).slice(2, 7);
  const clientId = `${slug}-${suffix}`;
  const now      = new Date().toISOString();

  const config = {
    customerName, customerEmail, botType, description,
    tools: ['translator', 'math', 'writing', 'tutor', 'guide'],
    botName: 'Max', showBrandPs: true, purchasedAt: now, paid: true,
  };
  botFleet.set(clientId, { clientId, name: customerName, type: botType, config, firstSeen: now, lastSeen: null, url: null, checkIns: 0 });

  if (dbPool) {
    dbPool.query(
      `INSERT INTO intakeai_bot_fleet (client_id, customer_name, customer_email, bot_type, config, status, paid, purchased_at)
       VALUES ($1,$2,$3,$4,$5,'provisioned',TRUE,$6) ON CONFLICT (client_id) DO NOTHING`,
      [clientId, customerName, customerEmail, botType, JSON.stringify(config), now]
    ).catch(e => console.error('fleet purchase insert:', e.message));

    dbPool.query(
      `INSERT INTO intakeai_fleet_purchases (client_id, customer_name, customer_email, amount_cents, status, square_payment_id)
       VALUES ($1,$2,$3,25000,'completed',$4)`,
      [clientId, customerName, customerEmail, paymentId || null]
    ).catch(e => console.error('purchase record insert:', e.message));
  }

  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  const embedCode = `<!-- ${customerName}'s Max AI Bot -->\n<script src="${origin}/widget.js"\n  data-client-id="${clientId}"\n  data-type="${botType}">\n</script>`;
  const isAfterpay = paymentMethod?.toLowerCase().includes('afterpay') || paymentMethod?.toLowerCase().includes('clearpay');
  const payLabel   = isAfterpay ? 'Afterpay (4 installments of $62.50)' : '$250 card payment';

  // Email embed code to customer
  if (customerEmail && SENDGRID_KEY) {
    const body = `Hi ${customerName}!\n\nYour Max AI assistant is ready and paid (${payLabel}). Paste this code into any website:\n\n${embedCode}\n\nNeed it reprogrammed? Reply anytime — $35 and done.\n\nWelcome to the fleet!\nShanon`;
    sendNotification(customerEmail, 'Your Max AI Bot is Ready! 🤖', body).catch(() => {});
  }
  // Notify Shanon
  if (NOTIFY_EMAIL && SENDGRID_KEY) {
    sendNotification(NOTIFY_EMAIL, `New Bot Purchase — ${customerName} (${payLabel})`,
      `New $250 purchase!\n\nCustomer: ${customerName}\nEmail: ${customerEmail}\nType: ${botType}\nDescription: ${description}\nPayment: ${payLabel}\nSquare ID: ${paymentId || 'n/a'}\nClient ID: ${clientId}`
    ).catch(() => {});
  }

  res.json({ ok: true, clientId, embedCode });
});

app.post('/api/fleet/create', async (req, res) => {
  const { customerName, customerEmail, botType = 'personal', description = '', tools = [], greeting = '' } = req.body || {};
  if (!customerName) return res.status(400).json({ error: 'customerName required' });

  // Generate a friendly, memorable CLIENT_ID from the customer name
  const slug = (customerName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 18);
  const suffix = Math.random().toString(36).slice(2, 7);
  const clientId = `${slug}-${suffix}`;

  const now = new Date().toISOString();
  const config = {
    customerName,
    customerEmail,
    botType,
    description,
    tools,
    greeting: greeting || '',
    showBrandPs: true,
    purchasedAt: now,
    paid: true,
  };

  const botEntry = {
    clientId, name: customerName, type: botType, config,
    firstSeen: now, lastSeen: null, url: null, checkIns: 0,
    status: 'provisioned',
  };
  botFleet.set(clientId, botEntry);

  // Persist to DB
  if (dbPool) {
    dbPool.query(
      `INSERT INTO intakeai_bot_fleet (client_id, customer_name, customer_email, bot_type, config, status, paid, purchased_at)
       VALUES ($1,$2,$3,$4,$5,'provisioned',TRUE,$6)
       ON CONFLICT (client_id) DO NOTHING`,
      [clientId, customerName, customerEmail || null, botType, JSON.stringify(config), now]
    ).catch(e => console.error('fleet create insert:', e.message));

    dbPool.query(
      `INSERT INTO intakeai_fleet_purchases (client_id, customer_name, customer_email, amount_cents, status)
       VALUES ($1,$2,$3,25000,'completed')`,
      [clientId, customerName, customerEmail || null]
    ).catch(e => console.error('purchase insert:', e.message));
  }

  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  const embedCode = `<!-- ${customerName}'s IntakeAI Bot -->\n<script src="${origin}/widget.js"\n  data-client-id="${clientId}"\n  data-type="${botType}">\n</script>`;

  // Email the embed code to the customer if SendGrid is configured
  if (customerEmail && SENDGRID_KEY) {
    const body = `Hi ${customerName},\n\nYour personal AI assistant is ready!\n\nPaste the code below anywhere — a website, a blog, or any page that supports HTML:\n\n${embedCode}\n\nOnce it's live, it will check in automatically and your bot will appear ready to go.\n\nNeed to change what your bot does? Just reach out — $35 and it's reprogrammed to anything you want.\n\nWelcome aboard! 🎉`;
    await sendNotification(customerEmail, `Your AI Bot is Ready — ${customerName}`, body).catch(() => {});
  }

  // Also notify the owner (Shanon)
  if (NOTIFY_EMAIL && SENDGRID_KEY) {
    await sendNotification(NOTIFY_EMAIL, `New Bot Purchase — ${customerName}`, `New $250 install purchased.\n\nCustomer: ${customerName}\nEmail: ${customerEmail}\nType: ${botType}\nDescription: ${description}\nClient ID: ${clientId}\n\nEmbed code sent to customer.`).catch(() => {});
  }

  res.json({ ok: true, clientId, embedCode });
});

// ══════════════════════════════════════════════════════════════════════════════
// ENTERPRISE MULTI-OFFICE API
// ══════════════════════════════════════════════════════════════════════════════

// ── List offices for this firm ────────────────────────────────────────────────
app.get('/api/enterprise/offices', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ offices: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT id, name, state, state_code, city, address, phone_number, timezone, active, created_at,
              overflow_office_id, overflow_after_hours
       FROM intakeai_offices WHERE client_token=$1 ORDER BY state, city`,
      [ct]
    );
    // For each office, count attorneys assigned
    const ids = rows.map(r => r.id);
    let attyMap = {};
    if (ids.length) {
      const { rows: ar } = await dbPool.query(
        `SELECT office_id, COUNT(*) AS cnt FROM intakeai_attorneys
         WHERE client_token=$1 AND office_id = ANY($2) GROUP BY office_id`,
        [ct, ids]
      ).catch(() => ({ rows: [] }));
      ar.forEach(r => { attyMap[r.office_id] = parseInt(r.cnt, 10); });
    }
    const offices = rows.map(r => ({ ...r, attorney_count: attyMap[r.id] || 0 }));
    res.json({ offices });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Create a new office ───────────────────────────────────────────────────────
app.post('/api/enterprise/offices', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const { name, state, state_code, city, address, phone_number, twilio_number, timezone, overflow_office_id, overflow_after_hours } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name required' });
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_offices (client_token, name, state, state_code, city, address, phone_number, twilio_number, timezone, overflow_office_id, overflow_after_hours)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [ct, name, state || null, state_code || null, city || null, address || null, phone_number || null, twilio_number || null, timezone || 'America/New_York',
       overflow_office_id || null, overflow_after_hours !== undefined ? overflow_after_hours : true]
    );
    res.json({ ok: true, office: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Update an office ──────────────────────────────────────────────────────────
app.patch('/api/enterprise/offices/:id', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const { id } = req.params;
  const fields = ['name', 'state', 'state_code', 'city', 'address', 'phone_number', 'twilio_number', 'timezone', 'active', 'overflow_office_id', 'overflow_after_hours'];
  const sets = [], vals = [];
  fields.forEach(f => {
    if (req.body[f] !== undefined) { sets.push(`${f}=$${vals.length + 1}`); vals.push(req.body[f]); }
  });
  if (!sets.length) return res.status(400).json({ error: 'no fields to update' });
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    vals.push(id, ct);
    const { rows } = await dbPool.query(
      `UPDATE intakeai_offices SET ${sets.join(',')} WHERE id=$${vals.length - 1} AND client_token=$${vals.length} RETURNING *`,
      vals
    );
    if (!rows.length) return res.status(404).json({ error: 'office not found' });
    res.json({ ok: true, office: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Delete an office ──────────────────────────────────────────────────────────
app.delete('/api/enterprise/offices/:id', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    await dbPool.query(
      `DELETE FROM intakeai_offices WHERE id=$1 AND client_token=$2`,
      [req.params.id, ct]
    );
    // Unassign attorneys from this office
    await dbPool.query(
      `UPDATE intakeai_attorneys SET office_id=NULL WHERE office_id=$1 AND client_token=$2`,
      [req.params.id, ct]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Assign attorney to office ─────────────────────────────────────────────────
app.patch('/api/enterprise/attorneys/:token/office', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const { office_id } = req.body || {};
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    await dbPool.query(
      `UPDATE intakeai_attorneys SET office_id=$1 WHERE attorney_token=$2 AND client_token=$3`,
      [office_id || null, req.params.token, ct]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Enterprise overview — consolidated stats across all offices ───────────────
app.get('/api/enterprise/overview', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ offices: 0, attorneys: 0, leads_30d: 0, states: [] });
  try {
    const [officeRes, attyRes, leadRes, stateRes] = await Promise.all([
      dbPool.query(`SELECT COUNT(*) AS cnt FROM intakeai_offices WHERE client_token=$1 AND active=TRUE`, [ct]),
      dbPool.query(`SELECT COUNT(*) AS cnt FROM intakeai_attorneys WHERE client_token=$1 AND active=TRUE`, [ct]),
      dbPool.query(`SELECT COUNT(*) AS cnt FROM intakeai_leads WHERE client_token=$1 AND created_at > NOW() - INTERVAL '30 days'`, [ct]),
      dbPool.query(`SELECT DISTINCT state_code FROM intakeai_offices WHERE client_token=$1 AND state_code IS NOT NULL AND active=TRUE ORDER BY state_code`, [ct]),
    ]);
    // Per-office breakdown
    const { rows: officeBreakdown } = await dbPool.query(
      `SELECT o.id, o.name, o.state, o.state_code, o.city, o.phone_number,
              COUNT(DISTINCT a.attorney_token) AS attorneys,
              COUNT(DISTINCT l.id) FILTER (WHERE l.created_at > NOW() - INTERVAL '30 days') AS leads_30d
       FROM intakeai_offices o
       LEFT JOIN intakeai_attorneys a ON a.office_id=o.id AND a.client_token=o.client_token
       LEFT JOIN intakeai_leads l ON l.office_id=o.id AND l.client_token=o.client_token
       WHERE o.client_token=$1 AND o.active=TRUE
       GROUP BY o.id, o.name, o.state, o.state_code, o.city, o.phone_number
       ORDER BY leads_30d DESC`,
      [ct]
    ).catch(() => ({ rows: [] }));
    res.json({
      offices:    parseInt(officeRes.rows[0]?.cnt || 0, 10),
      attorneys:  parseInt(attyRes.rows[0]?.cnt || 0, 10),
      leads_30d:  parseInt(leadRes.rows[0]?.cnt || 0, 10),
      states:     stateRes.rows.map(r => r.state_code),
      breakdown:  officeBreakdown,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Enterprise SLA stats ──────────────────────────────────────────────────────
app.get('/api/enterprise/sla', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ offices: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT
        o.id, o.name, o.state_code,
        COALESCE(o.sla_hours, 4)  AS sla_hours,
        o.escalation_email,
        COUNT(l.lead_token)        AS total_leads,
        COUNT(l.lead_token) FILTER (WHERE l.first_contacted_at IS NOT NULL
          AND l.first_contacted_at - l.created_at <= (COALESCE(o.sla_hours, 4) || ' hours')::INTERVAL) AS within_sla,
        COUNT(l.lead_token) FILTER (WHERE l.sla_escalated_at IS NOT NULL) AS escalated,
        COUNT(l.lead_token) FILTER (WHERE l.first_contacted_at IS NULL
          AND l.sla_escalated_at IS NULL
          AND l.created_at > NOW() - INTERVAL '7 days') AS pending_contact,
        ROUND(AVG(EXTRACT(EPOCH FROM (l.first_contacted_at - l.created_at))/3600)
          FILTER (WHERE l.first_contacted_at IS NOT NULL), 1) AS avg_response_hours
      FROM intakeai_offices o
      LEFT JOIN intakeai_leads l ON l.office_id = o.id AND l.client_token = o.client_token
        AND l.created_at > NOW() - INTERVAL '30 days'
      WHERE o.client_token = $1 AND o.active = TRUE
      GROUP BY o.id, o.name, o.state_code, o.sla_hours, o.escalation_email
      ORDER BY escalated DESC, o.name
    `, [ct]);

    // Firm-wide totals for leads without an office
    const { rows: noOfficeTotals } = await dbPool.query(`
      SELECT
        COUNT(*) AS total_leads,
        COUNT(*) FILTER (WHERE first_contacted_at IS NOT NULL) AS contacted,
        COUNT(*) FILTER (WHERE sla_escalated_at IS NOT NULL)   AS escalated,
        COUNT(*) FILTER (WHERE first_contacted_at IS NULL AND sla_escalated_at IS NULL
          AND created_at > NOW() - INTERVAL '7 days') AS pending_contact
      FROM intakeai_leads
      WHERE client_token=$1 AND office_id IS NULL AND created_at > NOW() - INTERVAL '30 days'
    `, [ct]).catch(() => ({ rows: [{}] }));

    res.json({ offices: rows, unassigned: noOfficeTotals[0] || {} });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Update SLA settings for an office ────────────────────────────────────────
app.patch('/api/enterprise/offices/:id/sla', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const { sla_hours, escalation_email } = req.body || {};
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const sets = [], vals = [];
    if (sla_hours !== undefined)       { sets.push(`sla_hours=$${vals.length+1}`);       vals.push(parseInt(sla_hours,10) || 4); }
    if (escalation_email !== undefined){ sets.push(`escalation_email=$${vals.length+1}`); vals.push(escalation_email || null); }
    if (!sets.length) return res.status(400).json({ error: 'no fields' });
    vals.push(req.params.id, ct);
    await dbPool.query(
      `UPDATE intakeai_offices SET ${sets.join(',')} WHERE id=$${vals.length-1} AND client_token=$${vals.length}`,
      vals
    );
    logAuditReq(req, 'sla_config_updated', `office:${req.params.id}`, JSON.stringify({ sla_hours, escalation_email }));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── SLA at-risk leads ─────────────────────────────────────────────────────────
// GET /api/enterprise/sla/at-risk — leads within 1 hour of breaching their SLA
app.get('/api/enterprise/sla/at-risk', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ leads: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT l.lead_token, l.caller_name, l.case_type, l.score, l.created_at,
             l.office_id, o.name AS office_name, COALESCE(o.sla_hours, 4) AS sla_hours,
             EXTRACT(EPOCH FROM (NOW() - l.created_at))/3600 AS age_hours,
             COALESCE(o.sla_hours, 4) - EXTRACT(EPOCH FROM (NOW() - l.created_at))/3600 AS hours_remaining
      FROM intakeai_leads l
      LEFT JOIN intakeai_offices o ON o.id = l.office_id::int AND o.client_token = l.client_token
      WHERE l.client_token = $1
        AND l.first_contacted_at IS NULL
        AND l.sla_escalated_at IS NULL
        AND l.created_at > NOW() - (COALESCE(o.sla_hours, 4) || ' hours')::INTERVAL
        AND NOW() > l.created_at + ((COALESCE(o.sla_hours, 4) - 1) || ' hours')::INTERVAL
      ORDER BY hours_remaining ASC
      LIMIT 25
    `, [ct]);
    res.json({ leads: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── SLA breached leads drill-down ─────────────────────────────────────────────
// GET /api/enterprise/sla/breached?office_id=X — leads past SLA for an office
app.get('/api/enterprise/sla/breached', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const { office_id } = req.query;
  if (!dbPool) return res.json({ leads: [] });
  try {
    let q = `
      SELECT l.lead_token, l.caller_name, l.case_type, l.score, l.created_at,
             l.sla_escalated_at, l.office_id, o.name AS office_name,
             COALESCE(o.sla_hours, 4) AS sla_hours,
             ROUND(EXTRACT(EPOCH FROM (NOW() - l.created_at))/3600, 1) AS age_hours,
             l.claimed_by, a.name AS attorney_name
      FROM intakeai_leads l
      LEFT JOIN intakeai_offices o ON o.id = l.office_id::int AND o.client_token = l.client_token
      LEFT JOIN intakeai_attorneys a ON a.attorney_token = l.claimed_by AND a.client_token = l.client_token
      WHERE l.client_token = $1 AND l.sla_escalated_at IS NOT NULL
    `;
    const params = [ct];
    if (office_id) { q += ` AND l.office_id = $${params.length + 1}`; params.push(office_id); }
    q += ' ORDER BY l.sla_escalated_at DESC LIMIT 50';
    const { rows } = await dbPool.query(q, params);
    res.json({ leads: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Attorney capacity overview ─────────────────────────────────────────────────
// GET /api/enterprise/capacity — per-attorney active lead count vs configured max
app.get('/api/enterprise/capacity', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ attorneys: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT a.id, a.name, a.attorney_token, a.email, a.office_id, a.max_concurrent_leads,
              a.is_firm_admin, a.status, COALESCE(lc.active_count, 0)::int AS active_lead_count
       FROM intakeai_attorneys a
       LEFT JOIN (
         SELECT claimed_by, COUNT(*) AS active_count
         FROM intakeai_leads
         WHERE client_token=$1
           AND COALESCE(attorney_status,'') NOT IN ('closed','not_interested','booked','lost')
           AND claimed_by IS NOT NULL
         GROUP BY claimed_by
       ) lc ON lc.claimed_by = a.attorney_token
       WHERE a.client_token=$1 AND a.active=true
       ORDER BY a.rotation_order ASC, a.id ASC`,
      [ct]
    );
    res.json({ attorneys: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Set attorney max concurrent leads ─────────────────────────────────────────
// PATCH /api/enterprise/attorneys/:token/capacity
// Body: { max_concurrent_leads: 20 }  (null = unlimited)
app.patch('/api/enterprise/attorneys/:token/capacity', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const raw = req.body?.max_concurrent_leads;
    const val = (raw === null || raw === '' || raw === undefined) ? null : parseInt(raw, 10);
    if (val !== null && isNaN(val)) return res.status(400).json({ error: 'max_concurrent_leads must be a number or null' });
    if (val !== null && val < 1)   return res.status(400).json({ error: 'max_concurrent_leads must be >= 1' });
    await dbPool.query(
      `UPDATE intakeai_attorneys SET max_concurrent_leads=$1 WHERE attorney_token=$2 AND client_token=$3`,
      [val, req.params.token, ct]
    );
    res.json({ ok: true, max_concurrent_leads: val });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── All-firm lead board ────────────────────────────────────────────────────────
// GET /api/enterprise/all-leads?status=&attorney_token=&office_id=&from=&to=&limit=50&offset=0
app.get('/api/enterprise/all-leads', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ leads: [], total: 0 });
  try {
    const { status, attorney_token, office_id, from, to } = req.query;
    const limit  = Math.min(parseInt(req.query.limit  || '50', 10), 200);
    const offset = Math.max(parseInt(req.query.offset || '0',  10), 0);

    const conditions = [`l.client_token=$1`];
    const params = [ct];

    if (status)          { params.push(status);         conditions.push(`l.attorney_status=$${params.length}`); }
    if (attorney_token)  { params.push(attorney_token); conditions.push(`l.claimed_by=$${params.length}`); }
    if (office_id)       { params.push(String(office_id)); conditions.push(`l.office_id::text=$${params.length}`); }
    if (from)            { params.push(from);           conditions.push(`l.created_at >= $${params.length}::date`); }
    if (to)              { params.push(to);             conditions.push(`l.created_at <  ($${params.length}::date + interval '1 day')`); }

    const where = conditions.join(' AND ');
    const [dataRes, countRes] = await Promise.all([
      dbPool.query(
        `SELECT l.lead_token, l.name, l.phone, l.case_type, l.status, l.attorney_status,
                l.score, l.created_at, l.claimed_by, l.office_id, l.first_contacted_at,
                a.name AS attorney_name,
                o.name AS office_name
         FROM intakeai_leads l
         LEFT JOIN intakeai_attorneys a ON a.attorney_token = l.claimed_by AND a.client_token = l.client_token
         LEFT JOIN intakeai_offices o ON o.id::text = l.office_id::text AND o.client_token = l.client_token
         WHERE ${where}
         ORDER BY l.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      dbPool.query(`SELECT COUNT(*) AS cnt FROM intakeai_leads l WHERE ${where}`, params),
    ]);
    res.json({ leads: dataRes.rows, total: parseInt(countRes.rows[0]?.cnt || '0', 10) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Reassign a lead to a different attorney (admin only) ──────────────────────
// PATCH /api/enterprise/leads/:token/reassign
// Body: { attorney_token: '...' }  (null = unassign)
app.patch('/api/enterprise/leads/:token/reassign', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const newToken = req.body?.attorney_token || null;
    // Verify target attorney belongs to firm if provided
    if (newToken) {
      const { rows } = await dbPool.query(
        `SELECT attorney_token FROM intakeai_attorneys WHERE attorney_token=$1 AND client_token=$2`,
        [newToken, ct]
      );
      if (!rows.length) return res.status(404).json({ error: 'Attorney not found in this firm' });
    }
    const { rows } = await dbPool.query(
      `UPDATE intakeai_leads SET claimed_by=$1, attorney_status=CASE WHEN $1 IS NULL THEN NULL ELSE 'new' END
       WHERE lead_token=$2 AND client_token=$3 RETURNING lead_token, claimed_by, attorney_status`,
      [newToken, req.params.token, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Lead not found' });
    logAuditReq(req, 'lead_reassigned', `lead:${req.params.token}`, `assigned_to:${newToken || 'unassigned'}`);
    // Log reassignment to activity timeline
    logLeadActivity(req.params.token, ct, 'assignment',
      newToken ? `Reassigned by ${req.attorney.name || 'admin'}` : `Unassigned by ${req.attorney.name || 'admin'}`,
      { attorney_token: newToken || null },
      req.attorney.attorney_token, req.attorney.name
    ).catch(() => {});
    res.json({ ok: true, lead: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Bulk lead operations (admin only) ────────────────────────────────────────
// POST /api/enterprise/leads/bulk
// Body: { lead_tokens: [...], action: 'reassign'|'status'|'pro_bono'|'archive'|'export',
//         attorney_token?, status?, pro_bono? }
app.post('/api/enterprise/leads/bulk', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });

  const { lead_tokens, action, attorney_token, status, pro_bono } = req.body || {};
  if (!Array.isArray(lead_tokens) || lead_tokens.length === 0)
    return res.status(400).json({ error: 'lead_tokens array required' });
  if (lead_tokens.length > 500)
    return res.status(400).json({ error: 'Maximum 500 leads per bulk operation' });

  // Validate all tokens belong to this firm
  const { rows: owned } = await dbPool.query(
    `SELECT lead_token FROM intakeai_leads WHERE lead_token = ANY($1) AND client_token=$2`,
    [lead_tokens, ct]
  );
  const validTokens = owned.map(r => r.lead_token);
  if (!validTokens.length) return res.status(404).json({ error: 'No matching leads found' });

  try {
    let affected = 0;

    if (action === 'reassign') {
      // Validate target attorney
      if (attorney_token) {
        const { rows } = await dbPool.query(
          `SELECT attorney_token FROM intakeai_attorneys WHERE attorney_token=$1 AND client_token=$2`,
          [attorney_token, ct]
        );
        if (!rows.length) return res.status(404).json({ error: 'Attorney not found in this firm' });
      }
      const { rowCount } = await dbPool.query(
        `UPDATE intakeai_leads SET
           claimed_by=$1,
           attorney_status=CASE WHEN $1 IS NULL THEN NULL ELSE COALESCE(attorney_status,'new') END
         WHERE lead_token = ANY($2) AND client_token=$3`,
        [attorney_token || null, validTokens, ct]
      );
      affected = rowCount;
      logAuditReq(req, 'bulk_reassign', `${affected} leads`, `assigned_to:${attorney_token || 'unassigned'}`);

    } else if (action === 'status') {
      const VALID_STATUSES = new Set(['new','contacted','qualified','booked','closed','not_interested','lost']);
      if (!status || !VALID_STATUSES.has(status))
        return res.status(400).json({ error: 'Valid status required' });
      const updates = [`attorney_status=$1`];
      const vals = [status];
      // Auto-set first_contacted_at if moving to a contacted-type status
      if (['contacted','qualified','booked','closed'].includes(status)) {
        updates.push(`first_contacted_at=COALESCE(first_contacted_at, NOW())`);
      }
      const { rowCount } = await dbPool.query(
        `UPDATE intakeai_leads SET ${updates.join(',')} WHERE lead_token=ANY($2) AND client_token=$3`,
        [...vals, validTokens, ct]
      );
      affected = rowCount;
      logAuditReq(req, 'bulk_status_update', `${affected} leads`, `status:${status}`);

    } else if (action === 'pro_bono') {
      const flag = pro_bono !== false;
      const { rowCount } = await dbPool.query(
        `UPDATE intakeai_leads SET
           is_pro_bono=$1,
           pro_bono_marked_at=CASE WHEN $1 THEN COALESCE(pro_bono_marked_at, NOW()) ELSE NULL END,
           pro_bono_marked_by=CASE WHEN $1 THEN $2 ELSE NULL END
         WHERE lead_token=ANY($3) AND client_token=$4`,
        [flag, req.attorney.name || req.attorney.attorney_token, validTokens, ct]
      );
      affected = rowCount;
      logAuditReq(req, 'bulk_pro_bono', `${affected} leads`, `pro_bono:${flag}`);

    } else if (action === 'archive') {
      // Soft-archive: set status='lost' and attorney_status='lost'
      const { rowCount } = await dbPool.query(
        `UPDATE intakeai_leads SET status='lost', attorney_status='lost'
         WHERE lead_token=ANY($1) AND client_token=$2`,
        [validTokens, ct]
      );
      affected = rowCount;
      logAuditReq(req, 'bulk_archive', `${affected} leads`, null);

    } else if (action === 'export') {
      // CSV export of selected leads
      const { rows } = await dbPool.query(`
        SELECT
          l.lead_token, l.name, l.phone, l.email, l.case_type, l.description,
          l.urgency, l.score, l.status, l.attorney_status,
          l.source, l.caller_state, l.created_at, l.first_contacted_at,
          l.is_pro_bono,
          a.name AS attorney_name, o.name AS office_name
        FROM intakeai_leads l
        LEFT JOIN intakeai_attorneys a ON a.attorney_token=l.claimed_by AND a.client_token=l.client_token
        LEFT JOIN intakeai_offices   o ON o.id=l.office_id::int AND o.client_token=l.client_token
        WHERE l.lead_token=ANY($1) AND l.client_token=$2
        ORDER BY l.created_at DESC
      `, [validTokens, ct]);

      const headers = ['Lead Token','Name','Phone','Email','Case Type','Description','Urgency','Score','Status','Attorney Status','Source','State','Created','First Contacted','Pro Bono','Attorney','Office'];
      const lines = [
        headers.join(','),
        ...rows.map(r => [
          r.lead_token, r.name, r.phone, r.email, r.case_type,
          (r.description||'').replace(/\n/g,' '), r.urgency, r.score,
          r.status, r.attorney_status, r.source, r.caller_state,
          r.created_at ? new Date(r.created_at).toISOString().slice(0,10) : '',
          r.first_contacted_at ? new Date(r.first_contacted_at).toISOString().slice(0,10) : '',
          r.is_pro_bono ? 'Yes' : 'No', r.attorney_name, r.office_name
        ].map(v => `"${String(v||'').replace(/"/g,'""')}"`).join(','))
      ];
      logAuditReq(req, 'bulk_export', `${rows.length} leads`, null);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="leads-export-${Date.now()}.csv"`);
      return res.send(lines.join('\r\n'));

    } else {
      return res.status(400).json({ error: `Unknown action: ${action}` });
    }

    res.json({ ok: true, affected, requested: lead_tokens.length, valid: validTokens.length });
  } catch (e) {
    console.error('[bulk-leads]', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Toggle firm admin role for an attorney (admin only) ───────────────────────
// PATCH /api/enterprise/attorneys/:token/admin
// Body: { is_firm_admin: true | false }
app.patch('/api/enterprise/attorneys/:token/admin', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const val = req.body?.is_firm_admin === true;
    const { rows } = await dbPool.query(
      `UPDATE intakeai_attorneys SET is_firm_admin=$1 WHERE attorney_token=$2 AND client_token=$3 RETURNING attorney_token, name, is_firm_admin`,
      [val, req.params.token, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Attorney not found' });
    logAuditReq(req, val ? 'admin_granted' : 'admin_revoked', `attorney:${req.params.token}`, rows[0].name || '');
    res.json({ ok: true, attorney: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Enterprise audit log (admin view) ────────────────────────────────────────
app.get('/api/enterprise/audit-log', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ entries: [], total: 0 });
  const ct     = req.attorney.client_token;
  const limit  = Math.min(parseInt(req.query.limit  || '100', 10), 500);
  const offset = Math.max(parseInt(req.query.offset || '0',   10), 0);
  const { action, attorney_token, from, to } = req.query;
  try {
    const conds  = ['al.client_token=$1'];
    const params = [ct];
    if (action)          { conds.push(`al.action=$${params.length+1}`);          params.push(action); }
    if (attorney_token)  { conds.push(`al.attorney_token=$${params.length+1}`);  params.push(attorney_token); }
    if (from)            { conds.push(`al.created_at>=$${params.length+1}`);      params.push(from); }
    if (to)              { conds.push(`al.created_at<=$${params.length+1}`);      params.push(to); }

    const where = conds.join(' AND ');
    const [{ rows }, { rows: tot }] = await Promise.all([
      dbPool.query(
        `SELECT al.id, al.attorney_token, COALESCE(al.attorney_name, a.name) AS attorney_name,
                al.action, al.resource, al.ip_address, al.detail, al.created_at
         FROM intakeai_audit_log al
         LEFT JOIN intakeai_attorneys a ON a.attorney_token = al.attorney_token
         WHERE ${where}
         ORDER BY al.created_at DESC
         LIMIT $${params.length+1} OFFSET $${params.length+2}`,
        [...params, limit, offset]
      ),
      dbPool.query(`SELECT COUNT(*) AS c FROM intakeai_audit_log al WHERE ${where}`, params),
    ]);
    res.json({ entries: rows, total: parseInt(tot[0]?.c || 0, 10) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/audit-log/export — CSV download
app.get('/api/enterprise/audit-log/export', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const ct = req.attorney.client_token;
  const { from, to, action } = req.query;
  try {
    const conds  = ['al.client_token=$1'];
    const params = [ct];
    if (action) { conds.push(`al.action=$${params.length+1}`); params.push(action); }
    if (from)   { conds.push(`al.created_at>=$${params.length+1}`); params.push(from); }
    if (to)     { conds.push(`al.created_at<=$${params.length+1}`); params.push(to); }
    const { rows } = await dbPool.query(
      `SELECT al.created_at, COALESCE(al.attorney_name, a.name) AS attorney_name,
              al.attorney_token, al.action, al.resource, al.ip_address, al.detail
       FROM intakeai_audit_log al
       LEFT JOIN intakeai_attorneys a ON a.attorney_token = al.attorney_token
       WHERE ${conds.join(' AND ')}
       ORDER BY al.created_at DESC LIMIT 10000`,
      params
    );
    const header = 'timestamp,attorney_name,attorney_token,action,resource,ip_address,detail\n';
    const csv = header + rows.map(r =>
      [r.created_at?.toISOString() || '', r.attorney_name || '', r.attorney_token || '',
       r.action || '', r.resource || '', r.ip_address || '',
       (r.detail || '').replace(/"/g,'""')].map(v => `"${v}"`).join(',')
    ).join('\n');
    logAuditReq(req, 'audit_log_exported', null, `${rows.length} rows`);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="audit-log-${Date.now()}.csv"`);
    res.send(csv);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/audit-log/actions — distinct action types for filter dropdown
app.get('/api/enterprise/audit-log/actions', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ actions: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT DISTINCT action FROM intakeai_audit_log WHERE client_token=$1 ORDER BY action`,
      [req.attorney.client_token]
    );
    res.json({ actions: rows.map(r => r.action) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Security events log (admin view) ─────────────────────────────────────────
// GET /api/enterprise/security-events?limit=100&offset=0&type=&severity=
app.get('/api/enterprise/security-events', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ events: [], total: 0 });
  try {
    const limit  = Math.min(parseInt(req.query.limit  || '100', 10), 500);
    const offset = Math.max(parseInt(req.query.offset || '0',   10), 0);
    const { type, severity } = req.query;

    const conds = [`(client_token=$1 OR client_token IS NULL)`];
    const params = [req.attorney.client_token];
    if (type)     { params.push(type);     conds.push(`event_type=$${params.length}`); }
    if (severity) { params.push(severity); conds.push(`severity=$${params.length}`); }
    const where = conds.join(' AND ');

    const [evRes, cntRes] = await Promise.all([
      dbPool.query(
        `SELECT * FROM intakeai_security_events WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length+1} OFFSET $${params.length+2}`,
        [...params, limit, offset]
      ),
      dbPool.query(`SELECT COUNT(*) AS cnt FROM intakeai_security_events WHERE ${where}`, params),
    ]);
    res.json({ events: evRes.rows, total: parseInt(cntRes.rows[0]?.cnt || '0', 10) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Honeypot: any request here is logged as a probe ──────────────────────────
// Legitimate users never hit this path; scanners probing for vulnerabilities will
app.all('/api/admin', (req, res) => {
  logSecurityEvent({ type: 'honeypot_triggered', severity: 'high', ip: req.ip, userAgent: req.get('user-agent') || '', path: req.originalUrl, details: { method: req.method }, alerted: true });
  sendSecurityAlert({ type: 'honeypot_triggered', severity: 'HIGH', ip: req.ip, path: req.originalUrl, details: { method: req.method } });
  res.status(404).json({ error: 'Not found' });
});
app.all('/api/config', (req, res) => {
  logSecurityEvent({ type: 'honeypot_triggered', severity: 'high', ip: req.ip, userAgent: req.get('user-agent') || '', path: req.originalUrl, details: { method: req.method }, alerted: true });
  sendSecurityAlert({ type: 'honeypot_triggered', severity: 'HIGH', ip: req.ip, path: req.originalUrl, details: { method: req.method } });
  res.status(404).json({ error: 'Not found' });
});
app.all('/.env', (req, res) => {
  logSecurityEvent({ type: 'honeypot_triggered', severity: 'critical', ip: req.ip, userAgent: req.get('user-agent') || '', path: req.originalUrl, details: { method: req.method }, alerted: true });
  sendSecurityAlert({ type: 'env_file_probe', severity: 'CRITICAL', ip: req.ip, path: req.originalUrl, details: { method: req.method } });
  res.status(404).send('');
});
app.all('/wp-login.php', (req, res) => {
  logSecurityEvent({ type: 'honeypot_triggered', severity: 'low', ip: req.ip, userAgent: req.get('user-agent') || '', path: req.originalUrl, details: { method: req.method } });
  res.status(404).send('');
});

// ── Mark lead as contacted (sets first_contacted_at if not already set) ───────
app.patch('/api/enterprise/leads/:token/contacted', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    await dbPool.query(
      `UPDATE intakeai_leads SET first_contacted_at=COALESCE(first_contacted_at, NOW())
       WHERE lead_token=$1 AND client_token=$2`,
      [req.params.token, req.attorney.client_token]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Enterprise Analytics Report ───────────────────────────────────────────────
// GET /api/enterprise/report?from=YYYY-MM-DD&to=YYYY-MM-DD&office_id=&group_by=office|state|week|day
app.get('/api/enterprise/report', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ summary: {}, rows: [], trend: [] });

  const from    = req.query.from    || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const to      = req.query.to      || new Date().toISOString().slice(0, 10);
  const groupBy = req.query.group_by || 'office'; // 'office' | 'state' | 'week' | 'day'
  const officeId = req.query.office_id || '';

  const toEnd = to + 'T23:59:59Z';

  try {
    // Base filter
    const baseWhere = `client_token=$1 AND created_at >= $2 AND created_at <= $3${officeId ? ' AND office_id=$4' : ''}`;
    const baseParams = officeId ? [ct, from, toEnd, officeId] : [ct, from, toEnd];

    // Summary totals
    const { rows: [sum] } = await dbPool.query(`
      SELECT
        COUNT(*)                                                                AS total_leads,
        COUNT(*) FILTER (WHERE score >= 70)                                    AS high_score,
        AVG(score)::NUMERIC(5,1)                                               AS avg_score,
        COUNT(*) FILTER (WHERE first_contacted_at IS NOT NULL)                 AS contacted,
        COUNT(*) FILTER (WHERE first_contacted_at IS NOT NULL
          AND first_contacted_at - created_at <= INTERVAL '4 hours')           AS within_4h,
        AVG(EXTRACT(EPOCH FROM (first_contacted_at - created_at))/3600
          ) FILTER (WHERE first_contacted_at IS NOT NULL)::NUMERIC(6,1)        AS avg_response_hrs,
        COUNT(*) FILTER (WHERE status IN ('booked','closed'))                  AS converted,
        COUNT(DISTINCT office_id) FILTER (WHERE office_id IS NOT NULL)         AS offices_active,
        COUNT(DISTINCT caller_state) FILTER (WHERE caller_state IS NOT NULL)   AS states_active
      FROM intakeai_leads WHERE ${baseWhere}
    `, baseParams);

    // Breakdown rows
    let groupExpr, groupLabel, orderBy;
    if (groupBy === 'state') {
      groupExpr  = `COALESCE(caller_state, 'Unknown')`;
      groupLabel = 'state';
      orderBy    = 'total_leads DESC';
    } else if (groupBy === 'week') {
      groupExpr  = `TO_CHAR(DATE_TRUNC('week', created_at), 'YYYY-MM-DD')`;
      groupLabel = 'week';
      orderBy    = 'week ASC';
    } else if (groupBy === 'day') {
      groupExpr  = `TO_CHAR(created_at, 'YYYY-MM-DD')`;
      groupLabel = 'day';
      orderBy    = 'day ASC';
    } else {
      // office (default)
      groupExpr  = `COALESCE(o.name, 'Unassigned')`;
      groupLabel = 'office';
      orderBy    = 'total_leads DESC';
    }

    const joinClause = (groupBy === 'office')
      ? `LEFT JOIN intakeai_offices o ON o.id = l.office_id`
      : '';

    const { rows: breakdown } = await dbPool.query(`
      SELECT
        ${groupExpr} AS ${groupLabel},
        COUNT(*)                                                          AS total_leads,
        COUNT(*) FILTER (WHERE l.score >= 70)                            AS high_score,
        AVG(l.score)::NUMERIC(5,1)                                       AS avg_score,
        COUNT(*) FILTER (WHERE l.first_contacted_at IS NOT NULL)         AS contacted,
        AVG(EXTRACT(EPOCH FROM (l.first_contacted_at - l.created_at))/3600
          ) FILTER (WHERE l.first_contacted_at IS NOT NULL)::NUMERIC(6,1) AS avg_response_hrs,
        COUNT(*) FILTER (WHERE l.status IN ('booked','closed'))          AS converted,
        STRING_AGG(DISTINCT l.case_type, ',' ORDER BY l.case_type)
          FILTER (WHERE l.case_type IS NOT NULL)                         AS case_types
      FROM intakeai_leads l
      ${joinClause}
      WHERE l.${baseWhere.replace('client_token', 'client_token')}
      GROUP BY 1
      ORDER BY ${orderBy}
    `, baseParams.map((p, i) => i === 0 ? p : p)); // keep same params

    // Daily trend (always returned, drives the sparkline)
    const { rows: trend } = await dbPool.query(`
      SELECT
        TO_CHAR(created_at, 'YYYY-MM-DD')                                  AS day,
        COUNT(*)                                                            AS leads,
        COUNT(*) FILTER (WHERE first_contacted_at IS NOT NULL)             AS contacted
      FROM intakeai_leads
      WHERE ${baseWhere}
      GROUP BY 1 ORDER BY 1 ASC
    `, baseParams);

    // Top case types
    const { rows: caseTypes } = await dbPool.query(`
      SELECT case_type, COUNT(*) AS cnt
      FROM intakeai_leads
      WHERE ${baseWhere} AND case_type IS NOT NULL
      GROUP BY case_type ORDER BY cnt DESC LIMIT 8
    `, baseParams);

    res.json({
      summary:   sum || {},
      breakdown,
      trend,
      case_types: caseTypes,
      meta: { from, to, group_by: groupBy, office_id: officeId },
    });
  } catch (e) {
    console.error('Enterprise report error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Attorney Performance Analytics ────────────────────────────────────────────
// ── Enterprise settings (analytics consent state) ────────────────────────────
app.get('/api/enterprise/settings', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ performance_analytics_enabled: false });
  try {
    const { rows: [r] } = await dbPool.query(
      `SELECT performance_analytics_enabled, performance_analytics_enabled_at, performance_analytics_enabled_by
       FROM intakeai_clients WHERE client_token=$1`, [req.attorney.client_token]
    );
    res.json(r || { performance_analytics_enabled: false });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Toggle performance analytics consent (admin only) ─────────────────────────
app.patch('/api/enterprise/settings/analytics', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const ct  = req.attorney.client_token;
  const val = req.body?.enabled === true;
  try {
    await dbPool.query(
      `UPDATE intakeai_clients SET
         performance_analytics_enabled=$1,
         performance_analytics_enabled_at=CASE WHEN $1 THEN NOW() ELSE NULL END,
         performance_analytics_enabled_by=CASE WHEN $1 THEN $2 ELSE NULL END
       WHERE client_token=$3`,
      [val, req.attorney.attorney_token, ct]
    );
    logAuditReq(req, val ? 'analytics_enabled' : 'analytics_disabled', null, null);
    res.json({ ok: true, enabled: val });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/analytics/attorneys?from=&to=&office_id=&sort=leads_total|conversion_rate|avg_response_hrs
app.get('/api/enterprise/analytics/attorneys', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ attorneys: [], meta: {} });

  // Gate: firm must have opted in to performance analytics
  const { rows: [firmRow] } = await dbPool.query(
    `SELECT performance_analytics_enabled, performance_analytics_enabled_at, performance_analytics_enabled_by
     FROM intakeai_clients WHERE client_token=$1`, [ct]
  ).catch(() => ({ rows: [{}] }));
  if (!firmRow?.performance_analytics_enabled) {
    return res.json({ attorneys: [], firm: {}, meta: {}, analytics_enabled: false });
  }

  const from     = req.query.from      || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const to       = req.query.to        || new Date().toISOString().slice(0, 10);
  const officeId = req.query.office_id || '';
  const sort     = ['leads_total','conversion_rate','avg_response_hrs','sla_pct','active_leads'].includes(req.query.sort)
    ? req.query.sort : 'leads_total';
  const toEnd = to + 'T23:59:59Z';

  try {
    const extraCond  = officeId ? ` AND l.office_id=$4` : '';
    const baseParams = officeId ? [ct, from, toEnd, officeId] : [ct, from, toEnd];

    const { rows } = await dbPool.query(`
      SELECT
        a.attorney_token,
        a.name,
        a.email,
        COALESCE(o.name, 'Unassigned')                                              AS office_name,
        a.office_id,

        -- Leads in period
        COUNT(l.lead_token)                                                         AS leads_total,
        COUNT(l.lead_token) FILTER (WHERE l.first_contacted_at IS NOT NULL)        AS leads_contacted,
        COUNT(l.lead_token) FILTER (WHERE l.status IN ('booked','closed'))         AS leads_converted,

        -- Speed
        ROUND(AVG(EXTRACT(EPOCH FROM (l.first_contacted_at - l.created_at))/3600)
          FILTER (WHERE l.first_contacted_at IS NOT NULL)::NUMERIC, 1)             AS avg_response_hrs,

        -- SLA compliance (leads contacted within office SLA window)
        COUNT(l.lead_token) FILTER (
          WHERE l.first_contacted_at IS NOT NULL
            AND l.first_contacted_at - l.created_at
              <= (COALESCE(o.sla_hours, 4) || ' hours')::INTERVAL
        )                                                                           AS within_sla_count,

        -- Conversion rate (booked+closed / total that were contacted)
        ROUND(
          100.0 * COUNT(l.lead_token) FILTER (WHERE l.status IN ('booked','closed'))
          / NULLIF(COUNT(l.lead_token), 0)
        , 1)                                                                        AS conversion_rate,

        -- SLA compliance %
        ROUND(
          100.0 * COUNT(l.lead_token) FILTER (
            WHERE l.first_contacted_at IS NOT NULL
              AND l.first_contacted_at - l.created_at
                <= (COALESCE(o.sla_hours, 4) || ' hours')::INTERVAL
          ) / NULLIF(COUNT(l.lead_token) FILTER (WHERE l.first_contacted_at IS NOT NULL), 0)
        , 1)                                                                        AS sla_pct,

        -- Current active workload (all time, open leads)
        (SELECT COUNT(*) FROM intakeai_leads al
         WHERE al.claimed_by = a.attorney_token AND al.client_token = $1
           AND COALESCE(al.attorney_status, '') NOT IN ('closed','not_interested','booked','lost')
        )                                                                           AS active_leads,

        -- Last action timestamp
        MAX(l.updated_at)                                                           AS last_activity

      FROM intakeai_attorneys a
      LEFT JOIN intakeai_offices o ON o.id = a.office_id::int AND o.client_token = a.client_token
      LEFT JOIN intakeai_leads l
        ON  l.claimed_by   = a.attorney_token
        AND l.client_token = $1
        AND l.created_at  >= $2
        AND l.created_at  <= $3
        ${officeId ? 'AND l.office_id=$4' : ''}
      WHERE a.client_token = $1 AND a.active = TRUE
      GROUP BY a.attorney_token, a.name, a.email, o.name, a.office_id
      ORDER BY ${sort} DESC NULLS LAST, a.name ASC
    `, baseParams);

    // Firm-wide totals for the period (summary row)
    const { rows: [firmTotals] } = await dbPool.query(`
      SELECT
        COUNT(*)                                                          AS total_leads,
        COUNT(*) FILTER (WHERE first_contacted_at IS NOT NULL)           AS total_contacted,
        COUNT(*) FILTER (WHERE status IN ('booked','closed'))            AS total_converted,
        ROUND(AVG(EXTRACT(EPOCH FROM (first_contacted_at - created_at))/3600)
          FILTER (WHERE first_contacted_at IS NOT NULL)::NUMERIC, 1)     AS avg_response_hrs
      FROM intakeai_leads
      WHERE client_token=$1 AND created_at >= $2 AND created_at <= $3
        ${officeId ? 'AND office_id=$4' : ''}
    `, baseParams);

    res.json({
      attorneys: rows,
      firm:      firmTotals || {},
      meta:      { from, to, office_id: officeId, sort },
      analytics_enabled: true,
      enabled_at: firmRow?.performance_analytics_enabled_at || null,
    });
  } catch (e) {
    console.error('[perf] analytics error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Escalation Workflows ──────────────────────────────────────────────────────
// Tables: intakeai_escalation_rules, intakeai_escalation_events

// ── Custom Intake Scripts ─────────────────────────────────────────────────────
async function ensureIntakeScriptsTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_intake_scripts (
      id               SERIAL PRIMARY KEY,
      client_token     TEXT NOT NULL,
      case_type_slug   TEXT NOT NULL,
      script_name      TEXT NOT NULL,
      empathy_line     TEXT,
      description_prompt TEXT,
      extra_questions  JSONB DEFAULT '[]',
      urgency_keywords TEXT,
      active           BOOLEAN NOT NULL DEFAULT TRUE,
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      updated_at       TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(client_token, case_type_slug)
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_intake_scripts_client ON intakeai_intake_scripts(client_token)`);
  console.log('[intake-scripts] Table ready');
}

// In-memory cache: client_token → [scripts]
const intakeScriptCache = new Map();
const SCRIPT_CACHE_TTL  = 5 * 60 * 1000; // 5 min

async function loadIntakeScripts(clientToken) {
  if (!dbPool || !clientToken) return [];
  const cached = intakeScriptCache.get(clientToken);
  if (cached && Date.now() - cached.ts < SCRIPT_CACHE_TTL) return cached.scripts;
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_intake_scripts WHERE client_token=$1 AND active=TRUE ORDER BY id ASC`,
      [clientToken]
    );
    intakeScriptCache.set(clientToken, { scripts: rows, ts: Date.now() });
    return rows;
  } catch { return []; }
}

function matchIntakeScript(scripts, caseTypeRaw) {
  if (!scripts?.length || !caseTypeRaw) return null;
  const ct = caseTypeRaw.toLowerCase();
  // First try exact slug match
  let match = scripts.find(s => s.case_type_slug && ct.includes(s.case_type_slug.toLowerCase()));
  if (!match) {
    // Then try script_name keyword match
    match = scripts.find(s => s.script_name && ct.includes(s.script_name.toLowerCase().split(' ')[0]));
  }
  return match || null;
}

// GET /api/enterprise/intake-scripts
app.get('/api/enterprise/intake-scripts', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ scripts: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_intake_scripts WHERE client_token=$1 ORDER BY created_at ASC`, [ct]
    );
    res.json({ scripts: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/intake-scripts
app.post('/api/enterprise/intake-scripts', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  const { case_type_slug, script_name, empathy_line, description_prompt, extra_questions, urgency_keywords, active } = req.body || {};
  if (!case_type_slug || !script_name) return res.status(400).json({ error: 'case_type_slug and script_name required' });
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const { rows: [script] } = await dbPool.query(`
      INSERT INTO intakeai_intake_scripts
        (client_token, case_type_slug, script_name, empathy_line, description_prompt, extra_questions, urgency_keywords, active)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (client_token, case_type_slug) DO UPDATE SET
        script_name=$3, empathy_line=$4, description_prompt=$5,
        extra_questions=$6, urgency_keywords=$7, active=$8, updated_at=NOW()
      RETURNING *
    `, [ct, case_type_slug.toLowerCase().trim(), script_name.trim(), empathy_line||null,
        description_prompt||null, JSON.stringify(extra_questions||[]), urgency_keywords||null, active!==false]);
    intakeScriptCache.delete(ct); // bust cache
    logAuditReq(req, 'intake_script_saved', `script:${script.id}`, JSON.stringify({ case_type_slug, script_name }));
    res.json({ script });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/enterprise/intake-scripts/:id
app.patch('/api/enterprise/intake-scripts/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  const { id } = req.params;
  const { case_type_slug, script_name, empathy_line, description_prompt, extra_questions, urgency_keywords, active } = req.body || {};
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const sets = []; const vals = [ct, id];
    if (case_type_slug     !== undefined){ sets.push(`case_type_slug=$${vals.length+1}`);     vals.push(case_type_slug.toLowerCase().trim()); }
    if (script_name        !== undefined){ sets.push(`script_name=$${vals.length+1}`);        vals.push(script_name.trim()); }
    if (empathy_line       !== undefined){ sets.push(`empathy_line=$${vals.length+1}`);       vals.push(empathy_line||null); }
    if (description_prompt !== undefined){ sets.push(`description_prompt=$${vals.length+1}`); vals.push(description_prompt||null); }
    if (extra_questions    !== undefined){ sets.push(`extra_questions=$${vals.length+1}`);    vals.push(JSON.stringify(extra_questions||[])); }
    if (urgency_keywords   !== undefined){ sets.push(`urgency_keywords=$${vals.length+1}`);   vals.push(urgency_keywords||null); }
    if (active             !== undefined){ sets.push(`active=$${vals.length+1}`);             vals.push(Boolean(active)); }
    if (!sets.length) return res.json({ ok: true });
    sets.push(`updated_at=NOW()`);
    const { rows: [script] } = await dbPool.query(
      `UPDATE intakeai_intake_scripts SET ${sets.join(',')} WHERE client_token=$1 AND id=$2 RETURNING *`, vals
    );
    if (!script) return res.status(404).json({ error: 'Not found' });
    intakeScriptCache.delete(ct);
    logAuditReq(req, 'intake_script_updated', `script:${id}`, JSON.stringify(req.body));
    res.json({ script });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/enterprise/intake-scripts/:id
app.delete('/api/enterprise/intake-scripts/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  const { id } = req.params;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    await dbPool.query(`DELETE FROM intakeai_intake_scripts WHERE client_token=$1 AND id=$2`, [ct, id]);
    intakeScriptCache.delete(ct);
    logAuditReq(req, 'intake_script_deleted', `script:${id}`, null);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Pro Bono Tracking ─────────────────────────────────────────────────────────
async function ensureProBonoTables() {
  if (!dbPool) return;
  // Columns on existing leads table
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS is_pro_bono        BOOLEAN DEFAULT FALSE`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS pro_bono_value     NUMERIC(10,2)`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS pro_bono_hours     NUMERIC(6,2)`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS pro_bono_marked_at TIMESTAMPTZ`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS pro_bono_marked_by TEXT`);
  await dbPool.query(`ALTER TABLE intakeai_leads ADD COLUMN IF NOT EXISTS pro_bono_notes     TEXT`);

  // Time entry log — granular hour tracking per lead
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_pro_bono_time (
      id              SERIAL PRIMARY KEY,
      client_token    TEXT NOT NULL,
      lead_token      TEXT NOT NULL,
      attorney_token  TEXT NOT NULL,
      attorney_name   TEXT,
      hours           NUMERIC(6,2) NOT NULL,
      hourly_rate     NUMERIC(10,2) DEFAULT 0,
      computed_value  NUMERIC(10,2) GENERATED ALWAYS AS (hours * hourly_rate) STORED,
      work_date       DATE NOT NULL DEFAULT CURRENT_DATE,
      description     TEXT,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_pro_bono_time_client ON intakeai_pro_bono_time(client_token, work_date DESC)`);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_pro_bono_time_lead   ON intakeai_pro_bono_time(lead_token)`);
  console.log('[pro-bono] Tables ready');
}

// PATCH /api/attorney/leads/:token — extend allowed fields to include pro bono columns
// (handled inline below)

// GET /api/attorney/pro-bono/leads — list all pro bono leads for this attorney's firm
app.get('/api/attorney/pro-bono/leads', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ leads: [] });
  const ct = req.attorney.client_token;
  const year = parseInt(req.query.year) || new Date().getFullYear();
  const attorney_token = req.query.attorney_token || (req.attorney.is_firm_admin ? null : req.attorney.attorney_token);
  try {
    const params = [ct, `${year}-01-01`, `${year+1}-01-01`];
    const attyFilter = attorney_token ? ` AND l.claimed_by=$${params.length+1}` : '';
    if (attorney_token) params.push(attorney_token);

    const { rows } = await dbPool.query(`
      SELECT
        l.lead_token, l.name, l.phone, l.email, l.case_type, l.description,
        l.status, l.attorney_status, l.claimed_by, l.created_at,
        l.is_pro_bono, l.pro_bono_value, l.pro_bono_hours, l.pro_bono_marked_at,
        l.pro_bono_marked_by, l.pro_bono_notes,
        a.name AS attorney_name,
        o.name AS office_name,
        COALESCE(t.total_hours, 0) AS logged_hours,
        COALESCE(t.total_value, 0) AS logged_value
      FROM intakeai_leads l
      LEFT JOIN intakeai_attorneys a ON a.attorney_token = l.claimed_by AND a.client_token = l.client_token
      LEFT JOIN intakeai_offices   o ON o.id = l.office_id::int AND o.client_token = l.client_token
      LEFT JOIN (
        SELECT lead_token, SUM(hours) AS total_hours, SUM(computed_value) AS total_value
        FROM intakeai_pro_bono_time
        WHERE client_token=$1
        GROUP BY lead_token
      ) t ON t.lead_token = l.lead_token
      WHERE l.client_token=$1 AND l.is_pro_bono=TRUE
        AND l.created_at >= $2 AND l.created_at < $3
        ${attyFilter}
      ORDER BY l.created_at DESC
    `, params);
    res.json({ leads: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/attorney/pro-bono/summary — tax summary by year
app.get('/api/attorney/pro-bono/summary', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ years: [], current: {} });
  const ct = req.attorney.client_token;
  const attorney_token = req.attorney.is_firm_admin ? (req.query.attorney_token || null) : req.attorney.attorney_token;
  try {
    const attyFilter = attorney_token ? ' AND l.claimed_by=$2' : '';
    const params = attorney_token ? [ct, attorney_token] : [ct];

    // Per-year summary
    const { rows: yearRows } = await dbPool.query(`
      SELECT
        EXTRACT(YEAR FROM l.created_at)::INT AS tax_year,
        COUNT(*)                             AS case_count,
        SUM(COALESCE(t.total_hours,0))       AS total_hours,
        SUM(COALESCE(t.total_value,0))       AS total_value,
        SUM(l.pro_bono_value)                AS stated_value,
        COUNT(DISTINCT l.case_type)          AS practice_areas
      FROM intakeai_leads l
      LEFT JOIN (
        SELECT lead_token, SUM(hours) AS total_hours, SUM(computed_value) AS total_value
        FROM intakeai_pro_bono_time WHERE client_token=$1 GROUP BY lead_token
      ) t ON t.lead_token = l.lead_token
      WHERE l.client_token=$1 AND l.is_pro_bono=TRUE ${attyFilter}
      GROUP BY tax_year
      ORDER BY tax_year DESC
    `, params);

    // Case type breakdown for current / most recent year
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const { rows: typeRows } = await dbPool.query(`
      SELECT
        COALESCE(l.case_type, 'Unknown') AS case_type,
        COUNT(*)                          AS case_count,
        SUM(COALESCE(t.total_hours,0))    AS total_hours,
        SUM(COALESCE(t.total_value,0))    AS total_value
      FROM intakeai_leads l
      LEFT JOIN (
        SELECT lead_token, SUM(hours) AS total_hours, SUM(computed_value) AS total_value
        FROM intakeai_pro_bono_time WHERE client_token=$1 GROUP BY lead_token
      ) t ON t.lead_token = l.lead_token
      WHERE l.client_token=$1 AND l.is_pro_bono=TRUE
        AND EXTRACT(YEAR FROM l.created_at)=$${params.length+1}
        ${attyFilter}
      GROUP BY l.case_type
      ORDER BY total_hours DESC NULLS LAST
    `, [...params, year]);

    // Attorney breakdown (admin only)
    let attyRows = [];
    if (req.attorney.is_firm_admin && !attorney_token) {
      const { rows } = await dbPool.query(`
        SELECT
          a.name AS attorney_name,
          a.attorney_token,
          COUNT(DISTINCT l.lead_token)  AS case_count,
          SUM(COALESCE(t.total_hours,0)) AS total_hours,
          SUM(COALESCE(t.total_value,0)) AS total_value
        FROM intakeai_leads l
        JOIN intakeai_attorneys a ON a.attorney_token=l.claimed_by AND a.client_token=l.client_token
        LEFT JOIN (
          SELECT lead_token, SUM(hours) AS total_hours, SUM(computed_value) AS total_value
          FROM intakeai_pro_bono_time WHERE client_token=$1 GROUP BY lead_token
        ) t ON t.lead_token = l.lead_token
        WHERE l.client_token=$1 AND l.is_pro_bono=TRUE
          AND EXTRACT(YEAR FROM l.created_at)=$2
        GROUP BY a.name, a.attorney_token
        ORDER BY total_hours DESC NULLS LAST
      `, [ct, year]).catch(() => ({ rows: [] }));
      attyRows = rows;
    }

    res.json({ years: yearRows, by_type: typeRows, by_attorney: attyRows, year });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/attorney/pro-bono/time — log hours on a pro bono lead
app.post('/api/attorney/pro-bono/time', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  const { lead_token, hours, hourly_rate, work_date, description } = req.body || {};
  if (!lead_token || !hours || parseFloat(hours) <= 0) return res.status(400).json({ error: 'lead_token and hours required' });

  try {
    // Verify the lead belongs to this firm and is pro bono
    const { rows: [lead] } = await dbPool.query(
      `SELECT lead_token, is_pro_bono FROM intakeai_leads WHERE lead_token=$1 AND client_token=$2`,
      [lead_token, ct]
    );
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    if (!lead.is_pro_bono) return res.status(400).json({ error: 'Lead is not marked pro bono' });

    const { rows: [entry] } = await dbPool.query(`
      INSERT INTO intakeai_pro_bono_time
        (client_token, lead_token, attorney_token, attorney_name, hours, hourly_rate, work_date, description)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *
    `, [ct, lead_token, at, req.attorney.name, parseFloat(hours), parseFloat(hourly_rate||0),
        work_date || new Date().toISOString().slice(0,10), description||null]);

    // Update the aggregated hours on the lead row
    await dbPool.query(`
      UPDATE intakeai_leads SET
        pro_bono_hours = (SELECT COALESCE(SUM(hours),0) FROM intakeai_pro_bono_time WHERE lead_token=$1),
        pro_bono_value = (SELECT COALESCE(SUM(computed_value),0) FROM intakeai_pro_bono_time WHERE lead_token=$1)
      WHERE lead_token=$1
    `, [lead_token]);

    logAuditReq(req, 'pro_bono_time_logged', `lead:${lead_token}`, JSON.stringify({ hours, hourly_rate, work_date }));
    res.json({ entry });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/attorney/pro-bono/time/:token — time entries for a lead
app.get('/api/attorney/pro-bono/time/:token', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ entries: [] });
  const ct = req.attorney.client_token;
  try {
    const { rows } = await dbPool.query(`
      SELECT * FROM intakeai_pro_bono_time
      WHERE client_token=$1 AND lead_token=$2
      ORDER BY work_date DESC, created_at DESC
    `, [ct, req.params.token]);
    res.json({ entries: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/attorney/pro-bono/time/:id — remove a time entry
app.delete('/api/attorney/pro-bono/time/:id', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const ct = req.attorney.client_token;
  try {
    const { rows: [e] } = await dbPool.query(
      `DELETE FROM intakeai_pro_bono_time WHERE id=$1 AND client_token=$2 RETURNING lead_token`, [req.params.id, ct]
    );
    if (!e) return res.status(404).json({ error: 'Not found' });
    // Recompute aggregates
    await dbPool.query(`
      UPDATE intakeai_leads SET
        pro_bono_hours = (SELECT COALESCE(SUM(hours),0) FROM intakeai_pro_bono_time WHERE lead_token=$1),
        pro_bono_value = (SELECT COALESCE(SUM(computed_value),0) FROM intakeai_pro_bono_time WHERE lead_token=$1)
      WHERE lead_token=$1
    `, [e.lead_token]);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/attorney/pro-bono/export — CSV for tax filing
app.get('/api/attorney/pro-bono/export', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const ct = req.attorney.client_token;
  const year = parseInt(req.query.year) || new Date().getFullYear();
  const attorney_token = req.attorney.is_firm_admin ? (req.query.attorney_token||null) : req.attorney.attorney_token;
  try {
    const params = [ct, `${year}-01-01`, `${year+1}-01-01`];
    const attyFilter = attorney_token ? ` AND l.claimed_by=$${params.length+1}` : '';
    if (attorney_token) params.push(attorney_token);

    const { rows } = await dbPool.query(`
      SELECT
        l.lead_token, l.name AS client_name, l.phone, l.email,
        l.case_type, l.status, l.created_at::DATE AS matter_date,
        l.pro_bono_marked_at::DATE AS marked_pro_bono,
        l.pro_bono_marked_by,
        COALESCE(t.total_hours,0) AS total_hours,
        COALESCE(t.total_value,0) AS total_value,
        l.pro_bono_notes,
        a.name AS attorney_name, o.name AS office_name
      FROM intakeai_leads l
      LEFT JOIN intakeai_attorneys a ON a.attorney_token=l.claimed_by AND a.client_token=l.client_token
      LEFT JOIN intakeai_offices   o ON o.id=l.office_id::int AND o.client_token=l.client_token
      LEFT JOIN (
        SELECT lead_token, SUM(hours) AS total_hours, SUM(computed_value) AS total_value
        FROM intakeai_pro_bono_time WHERE client_token=$1 GROUP BY lead_token
      ) t ON t.lead_token=l.lead_token
      WHERE l.client_token=$1 AND l.is_pro_bono=TRUE
        AND l.created_at>=$2 AND l.created_at<$3
        ${attyFilter}
      ORDER BY l.created_at ASC
    `, params);

    const headers = ['Lead Token','Client Name','Phone','Email','Case Type','Status','Matter Date','Marked Pro Bono','Marked By','Total Hours','Service Value ($)','Notes','Attorney','Office'];
    const lines = [
      headers.join(','),
      ...rows.map(r => [
        r.lead_token, r.client_name, r.phone, r.email, r.case_type, r.status,
        r.matter_date, r.marked_pro_bono, r.pro_bono_marked_by, r.total_hours,
        parseFloat(r.total_value||0).toFixed(2), r.pro_bono_notes||'',
        r.attorney_name, r.office_name
      ].map(v => `"${String(v||'').replace(/"/g,'""')}"`).join(','))
    ];
    logAuditReq(req, 'pro_bono_export', `year:${year}`, null);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="pro-bono-${year}.csv"`);
    res.send(lines.join('\r\n'));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
// ATTORNEY AVAILABILITY & OUT-OF-OFFICE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

async function ensureAvailabilityTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_attorney_availability (
      id              SERIAL PRIMARY KEY,
      attorney_token  TEXT NOT NULL,
      client_token    TEXT NOT NULL,
      -- Working hours: JSON array of { day:0-6, start:'09:00', end:'17:00' }
      working_hours   JSONB,
      timezone        TEXT NOT NULL DEFAULT 'America/New_York',
      daily_lead_cap  INTEGER,
      accepting_leads BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(attorney_token, client_token)
    );
    CREATE TABLE IF NOT EXISTS intakeai_ooo_blocks (
      id              SERIAL PRIMARY KEY,
      attorney_token  TEXT NOT NULL,
      client_token    TEXT NOT NULL,
      start_date      DATE NOT NULL,
      end_date        DATE NOT NULL,
      reason          TEXT,
      backup_attorney TEXT,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_ooo_attorney ON intakeai_ooo_blocks(attorney_token, client_token);
  `);
}

// Returns true if attorney is available RIGHT NOW (working hours + not OOO + not capped)
async function isAttorneyAvailable(attorneyToken, clientToken) {
  if (!dbPool) return true;
  try {
    // Check OOO blocks
    const today = new Date().toISOString().slice(0, 10);
    const { rows: ooo } = await dbPool.query(
      `SELECT id FROM intakeai_ooo_blocks
       WHERE attorney_token=$1 AND client_token=$2 AND start_date<=$3 AND end_date>=$3`,
      [attorneyToken, clientToken, today]
    );
    if (ooo.length) return false;

    // Check availability settings
    const { rows: avail } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_availability WHERE attorney_token=$1 AND client_token=$2`,
      [attorneyToken, clientToken]
    );
    if (!avail.length) return true; // no settings = always available
    const a = avail[0];
    if (!a.accepting_leads) return false;

    // Check working hours
    if (a.working_hours && Array.isArray(a.working_hours) && a.working_hours.length) {
      const tz = a.timezone || 'America/New_York';
      const now = new Date();
      const localStr = now.toLocaleString('en-US', { timeZone: tz, hour12: false,
        weekday: 'short', hour: '2-digit', minute: '2-digit' });
      // Parse day-of-week (0=Sun)
      const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      const dayAbbr = localStr.split(',')[0];
      const dow = days.indexOf(dayAbbr);
      const timePart = localStr.split(', ')[1] || '';
      const [hh, mm] = timePart.split(':').map(Number);
      const nowMins = (isNaN(hh) ? 9 : hh) * 60 + (isNaN(mm) ? 0 : mm);

      const todaySlots = a.working_hours.filter(s => s.day === dow);
      if (!todaySlots.length) return false; // no hours today = not working

      const inHours = todaySlots.some(s => {
        const [sh, sm] = (s.start || '09:00').split(':').map(Number);
        const [eh, em] = (s.end   || '17:00').split(':').map(Number);
        return nowMins >= sh*60+sm && nowMins < eh*60+em;
      });
      if (!inHours) return false;
    }

    // Check daily cap
    if (a.daily_lead_cap != null) {
      const todayStart = new Date(); todayStart.setHours(0,0,0,0);
      const { rows: todayLeads } = await dbPool.query(
        `SELECT COUNT(*) FROM intakeai_leads
         WHERE claimed_by=$1 AND client_token=$2 AND created_at>=$3`,
        [attorneyToken, clientToken, todayStart.toISOString()]
      );
      if (parseInt(todayLeads[0].count, 10) >= a.daily_lead_cap) return false;
    }

    return true;
  } catch (e) {
    console.error('[availability] check error:', e.message);
    return true; // fail open — don't block lead routing
  }
}

// ── Availability endpoints ────────────────────────────────────────────────────

// Any attorney can view/set their own availability; admins can view all
app.get('/api/attorney/availability', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  if (!dbPool) return res.json({ availability: null, ooo: [] });
  try {
    const [avail, ooo] = await Promise.all([
      dbPool.query(
        `SELECT * FROM intakeai_attorney_availability WHERE attorney_token=$1 AND client_token=$2`,
        [at, ct]
      ),
      dbPool.query(
        `SELECT * FROM intakeai_ooo_blocks WHERE attorney_token=$1 AND client_token=$2
         AND end_date >= CURRENT_DATE ORDER BY start_date ASC`,
        [at, ct]
      ),
    ]);
    res.json({ availability: avail.rows[0] || null, ooo: ooo.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/attorney/availability', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { working_hours, timezone, daily_lead_cap, accepting_leads } = req.body || {};
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_attorney_availability
         (attorney_token, client_token, working_hours, timezone, daily_lead_cap, accepting_leads, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,NOW())
       ON CONFLICT (attorney_token, client_token) DO UPDATE SET
         working_hours   = EXCLUDED.working_hours,
         timezone        = EXCLUDED.timezone,
         daily_lead_cap  = EXCLUDED.daily_lead_cap,
         accepting_leads = EXCLUDED.accepting_leads,
         updated_at      = NOW()
       RETURNING *`,
      [at, ct,
       working_hours ? JSON.stringify(working_hours) : null,
       timezone || 'America/New_York',
       daily_lead_cap ?? null,
       accepting_leads !== false]
    );
    logAuditReq(req, 'availability_updated', `attorney:${at}`, `accepting:${accepting_leads}`);
    res.json({ availability: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// OOO blocks
app.post('/api/attorney/ooo', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { start_date, end_date, reason, backup_attorney } = req.body || {};
  if (!start_date || !end_date) return res.status(400).json({ error: 'start_date and end_date required' });
  if (start_date > end_date) return res.status(400).json({ error: 'start_date must be before end_date' });
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_ooo_blocks (attorney_token, client_token, start_date, end_date, reason, backup_attorney)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [at, ct, start_date, end_date, reason || null, backup_attorney || null]
    );
    logAuditReq(req, 'ooo_added', `attorney:${at}`, `${start_date}→${end_date}`);
    res.json({ ooo: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/attorney/ooo/:id', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    // Attorneys delete own blocks; admins can delete any block in their firm
    const condition = req.attorney.is_firm_admin
      ? `id=$1 AND client_token=$2`
      : `id=$1 AND attorney_token=$2 AND client_token=$3`;
    const params = req.attorney.is_firm_admin ? [req.params.id, ct] : [req.params.id, at, ct];
    const { rowCount } = await dbPool.query(
      `DELETE FROM intakeai_ooo_blocks WHERE ${condition}`, params
    );
    if (!rowCount) return res.status(404).json({ error: 'Block not found' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Admin: view all attorneys' availability + OOO for the firm
app.get('/api/enterprise/availability', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ attorneys: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT
        a.attorney_token, a.name, a.email, a.role,
        av.accepting_leads, av.daily_lead_cap, av.working_hours, av.timezone, av.updated_at AS avail_updated,
        COALESCE(
          json_agg(o ORDER BY o.start_date) FILTER (WHERE o.id IS NOT NULL),
          '[]'
        ) AS ooo_blocks,
        (SELECT COUNT(*) FROM intakeai_leads l
         WHERE l.claimed_by=a.attorney_token AND l.client_token=a.client_token
           AND l.created_at::date = CURRENT_DATE) AS leads_today
      FROM intakeai_attorneys a
      LEFT JOIN intakeai_attorney_availability av
        ON av.attorney_token=a.attorney_token AND av.client_token=a.client_token
      LEFT JOIN intakeai_ooo_blocks o
        ON o.attorney_token=a.attorney_token AND o.client_token=a.client_token
           AND o.end_date >= CURRENT_DATE
      WHERE a.client_token=$1 AND a.active=TRUE
      GROUP BY a.attorney_token, a.name, a.email, a.role,
               av.accepting_leads, av.daily_lead_cap, av.working_hours, av.timezone, av.updated_at
      ORDER BY a.name
    `, [ct]);
    res.json({ attorneys: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
// CONFLICT OF INTEREST CHECKING
// ═══════════════════════════════════════════════════════════════════════════

async function ensureConflictsTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_conflict_parties (
      id             SERIAL PRIMARY KEY,
      client_token   TEXT NOT NULL,
      party_type     TEXT NOT NULL DEFAULT 'client'
                       CHECK (party_type IN ('client','opposing','witness','other')),
      full_name      TEXT NOT NULL,
      aliases        TEXT[],
      phone          TEXT,
      email          TEXT,
      case_ref       TEXT,
      case_type      TEXT,
      attorney_token TEXT,
      notes          TEXT,
      active         BOOLEAN NOT NULL DEFAULT TRUE,
      added_by       TEXT,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS intakeai_conflict_hits (
      id             SERIAL PRIMARY KEY,
      client_token   TEXT NOT NULL,
      lead_token     TEXT,
      party_id       INTEGER REFERENCES intakeai_conflict_parties(id) ON DELETE SET NULL,
      match_type     TEXT NOT NULL,
      match_field    TEXT NOT NULL,
      match_value    TEXT,
      lead_name      TEXT,
      lead_phone     TEXT,
      lead_email     TEXT,
      resolved       BOOLEAN NOT NULL DEFAULT FALSE,
      resolved_by    TEXT,
      resolved_at    TIMESTAMPTZ,
      resolution     TEXT,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_conflict_parties_client ON intakeai_conflict_parties(client_token);
    CREATE INDEX IF NOT EXISTS idx_conflict_hits_lead     ON intakeai_conflict_hits(lead_token);
  `);
}

// Normalize a string for fuzzy matching (lowercase, strip punctuation + spaces)
function normalizeConflict(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Check a new lead against the conflicts database.
// Returns array of hit objects (empty = clear).
async function checkConflicts(clientToken, leadToken, name, phone, email) {
  if (!dbPool || !clientToken) return [];
  try {
    const { rows: parties } = await dbPool.query(
      `SELECT * FROM intakeai_conflict_parties WHERE client_token=$1 AND active=TRUE`,
      [clientToken]
    );
    if (!parties.length) return [];

    const hits = [];
    const normName  = normalizeConflict(name);
    const normPhone = normalizeConflict(phone);
    const normEmail = normalizeConflict(email);

    for (const p of parties) {
      // Name match: full name or any alias
      const namesToCheck = [p.full_name, ...(p.aliases || [])];
      for (const n of namesToCheck) {
        const normP = normalizeConflict(n);
        if (normP && normName && (normP === normName || normName.includes(normP) || normP.includes(normName))) {
          hits.push({ party_id: p.id, match_type: p.party_type, match_field: 'name',
            match_value: n, party: p, lead_name: name, lead_phone: phone, lead_email: email });
          break;
        }
      }
      // Phone match
      if (normPhone && p.phone && normalizeConflict(p.phone) === normPhone) {
        hits.push({ party_id: p.id, match_type: p.party_type, match_field: 'phone',
          match_value: phone, party: p, lead_name: name, lead_phone: phone, lead_email: email });
      }
      // Email match
      if (normEmail && p.email && normalizeConflict(p.email) === normEmail) {
        hits.push({ party_id: p.id, match_type: p.party_type, match_field: 'email',
          match_value: email, party: p, lead_name: name, lead_phone: phone, lead_email: email });
      }
    }

    // Deduplicate by party_id+field
    const seen = new Set();
    const unique = hits.filter(h => {
      const k = `${h.party_id}:${h.match_field}`;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });

    if (unique.length && dbPool) {
      // Persist hits for review
      const values = unique.map((h, i) => `($1,$2,$${i*7+3},$${i*7+4},$${i*7+5},$${i*7+6},$${i*7+7},$${i*7+8},$${i*7+9})`).join(',');
      const params = [clientToken, leadToken];
      for (const h of unique) {
        params.push(h.party_id, h.match_type, h.match_field, h.match_value, name, phone, email);
      }
      await dbPool.query(
        `INSERT INTO intakeai_conflict_hits
           (client_token, lead_token, party_id, match_type, match_field, match_value, lead_name, lead_phone, lead_email)
         VALUES ${values}`,
        params
      ).catch(() => {});
    }

    return unique;
  } catch (e) {
    console.error('[conflicts] check error:', e.message);
    return [];
  }
}

// ── Conflict parties CRUD ─────────────────────────────────────────────────────

app.get('/api/enterprise/conflicts/parties', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ parties: [] });
  try {
    const { q, party_type, page = 0 } = req.query;
    const conditions = ['client_token=$1'];
    const vals = [ct];
    if (party_type) { conditions.push(`party_type=$${vals.length+1}`); vals.push(party_type); }
    if (q) {
      conditions.push(`(full_name ILIKE $${vals.length+1} OR phone ILIKE $${vals.length+1} OR email ILIKE $${vals.length+1} OR $${vals.length+1} ILIKE ANY(aliases::text[]))`);
      vals.push(`%${q}%`);
    }
    const offset = parseInt(page) * 50;
    const { rows, rowCount } = await dbPool.query(
      `SELECT * FROM intakeai_conflict_parties WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC LIMIT 50 OFFSET $${vals.length+1}`,
      [...vals, offset]
    );
    const { rows: tot } = await dbPool.query(
      `SELECT COUNT(*) FROM intakeai_conflict_parties WHERE ${conditions.join(' AND ')}`, vals
    );
    res.json({ parties: rows, total: parseInt(tot[0].count, 10) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/enterprise/conflicts/parties', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { full_name, party_type, aliases, phone, email, case_ref, case_type, attorney_token, notes } = req.body || {};
  if (!full_name?.trim()) return res.status(400).json({ error: 'full_name required' });
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_conflict_parties
         (client_token, full_name, party_type, aliases, phone, email, case_ref, case_type, attorney_token, notes, added_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [ct, full_name.trim(), party_type || 'client',
       aliases?.length ? aliases : null,
       phone || null, email || null, case_ref || null, case_type || null,
       attorney_token || null, notes || null,
       req.attorney.name || req.attorney.attorney_token]
    );
    logAuditReq(req, 'conflict_party_added', `party:${rows[0].id}`, full_name);
    res.json({ party: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/enterprise/conflicts/parties/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const allowed = ['full_name','party_type','aliases','phone','email','case_ref','case_type','attorney_token','notes','active'];
  const fields = []; const vals = [];
  for (const k of allowed) {
    if (req.body[k] !== undefined) { fields.push(`${k}=$${vals.length+1}`); vals.push(req.body[k]); }
  }
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
  fields.push('updated_at=NOW()');
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_conflict_parties SET ${fields.join(',')}
       WHERE id=$${vals.length+1} AND client_token=$${vals.length+2} RETURNING *`,
      [...vals, req.params.id, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Party not found' });
    logAuditReq(req, 'conflict_party_updated', `party:${req.params.id}`, null);
    res.json({ party: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/enterprise/conflicts/parties/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const { rowCount } = await dbPool.query(
      `DELETE FROM intakeai_conflict_parties WHERE id=$1 AND client_token=$2`, [req.params.id, ct]
    );
    if (!rowCount) return res.status(404).json({ error: 'Party not found' });
    logAuditReq(req, 'conflict_party_deleted', `party:${req.params.id}`, null);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Bulk CSV import of conflict parties
app.post('/api/enterprise/conflicts/parties/import', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { rows: parties } = req.body || {};  // [{full_name, party_type, phone, email, case_ref, ...}]
  if (!Array.isArray(parties) || !parties.length) return res.status(400).json({ error: 'rows array required' });
  if (parties.length > 5000) return res.status(400).json({ error: 'Max 5000 rows per import' });
  try {
    let imported = 0;
    for (const p of parties) {
      if (!p.full_name?.trim()) continue;
      await dbPool.query(
        `INSERT INTO intakeai_conflict_parties
           (client_token, full_name, party_type, phone, email, case_ref, case_type, notes, added_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT DO NOTHING`,
        [ct, p.full_name.trim(), p.party_type || 'client',
         p.phone || null, p.email || null, p.case_ref || null,
         p.case_type || null, p.notes || null,
         req.attorney.name || req.attorney.attorney_token]
      );
      imported++;
    }
    logAuditReq(req, 'conflict_parties_imported', `${imported} parties`, null);
    res.json({ ok: true, imported });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Conflict hits ─────────────────────────────────────────────────────────────

app.get('/api/enterprise/conflicts/hits', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ hits: [] });
  try {
    const { resolved } = req.query;
    const conditions = ['h.client_token=$1'];
    const vals = [ct];
    if (resolved !== undefined) { conditions.push(`h.resolved=$${vals.length+1}`); vals.push(resolved === 'true'); }
    const { rows } = await dbPool.query(
      `SELECT h.*,
         p.full_name AS party_full_name, p.party_type, p.case_ref, p.case_type AS party_case_type,
         p.attorney_token AS party_attorney_token
       FROM intakeai_conflict_hits h
       LEFT JOIN intakeai_conflict_parties p ON p.id=h.party_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY h.created_at DESC LIMIT 100`,
      vals
    );
    res.json({ hits: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/enterprise/conflicts/hits/:id/resolve', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { resolution } = req.body || {};
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_conflict_hits SET resolved=TRUE, resolved_by=$1, resolved_at=NOW(), resolution=$2
       WHERE id=$3 AND client_token=$4 RETURNING *`,
      [req.attorney.name || req.attorney.attorney_token, resolution || null, req.params.id, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Hit not found' });
    logAuditReq(req, 'conflict_hit_resolved', `hit:${req.params.id}`, resolution);
    res.json({ hit: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Manual conflict search
app.post('/api/enterprise/conflicts/search', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  const { name, phone, email } = req.body || {};
  const hits = await checkConflicts(ct, null, name, phone, email);
  res.json({ hits, clear: hits.length === 0 });
});

// ═══════════════════════════════════════════════════════════════════════════
// AUTOMATED FOLLOW-UP SEQUENCES
// ═══════════════════════════════════════════════════════════════════════════

async function ensureFollowupSequenceTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_followup_sequences (
      id             SERIAL PRIMARY KEY,
      client_token   TEXT NOT NULL,
      name           TEXT NOT NULL,
      description    TEXT,
      trigger_status TEXT NOT NULL DEFAULT 'new',
      auto_enroll    BOOLEAN NOT NULL DEFAULT FALSE,
      case_type_slug TEXT,
      active         BOOLEAN NOT NULL DEFAULT TRUE,
      created_by     TEXT,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS intakeai_followup_steps (
      id           SERIAL PRIMARY KEY,
      sequence_id  INTEGER NOT NULL REFERENCES intakeai_followup_sequences(id) ON DELETE CASCADE,
      day_offset   INTEGER NOT NULL,
      step_type    TEXT NOT NULL DEFAULT 'task'
                     CHECK (step_type IN ('task','email_reminder','sms_reminder','note')),
      title        TEXT NOT NULL,
      body         TEXT,
      sort_order   INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS intakeai_followup_enrollments (
      id              SERIAL PRIMARY KEY,
      sequence_id     INTEGER NOT NULL REFERENCES intakeai_followup_sequences(id) ON DELETE CASCADE,
      client_token    TEXT NOT NULL,
      lead_token      TEXT NOT NULL,
      attorney_token  TEXT,
      enrolled_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      enrolled_by     TEXT,
      status          TEXT NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active','completed','cancelled')),
      completed_at    TIMESTAMPTZ,
      UNIQUE(sequence_id, lead_token)
    );
    CREATE TABLE IF NOT EXISTS intakeai_followup_tasks (
      id              SERIAL PRIMARY KEY,
      enrollment_id   INTEGER NOT NULL REFERENCES intakeai_followup_enrollments(id) ON DELETE CASCADE,
      step_id         INTEGER NOT NULL REFERENCES intakeai_followup_steps(id) ON DELETE CASCADE,
      client_token    TEXT NOT NULL,
      lead_token      TEXT NOT NULL,
      attorney_token  TEXT,
      due_at          TIMESTAMPTZ NOT NULL,
      step_type       TEXT NOT NULL,
      title           TEXT NOT NULL,
      body            TEXT,
      status          TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','done','skipped')),
      completed_at    TIMESTAMPTZ,
      completed_by    TEXT,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_followup_tasks_due
      ON intakeai_followup_tasks(due_at) WHERE status='pending';
    CREATE INDEX IF NOT EXISTS idx_followup_enrollments_lead
      ON intakeai_followup_enrollments(lead_token, client_token);
  `);
}

// Enroll a lead into a sequence, creating all future tasks at once
async function enrollInSequence(sequenceId, clientToken, leadToken, attorneyToken, enrolledBy) {
  if (!dbPool) return null;
  try {
    // Get sequence + steps
    const { rows: seqs } = await dbPool.query(
      `SELECT s.*, json_agg(st ORDER BY st.sort_order, st.day_offset) AS steps
       FROM intakeai_followup_sequences s
       JOIN intakeai_followup_steps st ON st.sequence_id=s.id
       WHERE s.id=$1 AND s.client_token=$2 AND s.active=TRUE
       GROUP BY s.id`, [sequenceId, clientToken]
    );
    if (!seqs.length || !seqs[0].steps) return null;
    const seq = seqs[0];

    // Upsert enrollment
    const { rows: enroll } = await dbPool.query(
      `INSERT INTO intakeai_followup_enrollments
         (sequence_id, client_token, lead_token, attorney_token, enrolled_by)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (sequence_id, lead_token) DO UPDATE SET
         status='active', enrolled_at=NOW(), attorney_token=EXCLUDED.attorney_token
       RETURNING *`,
      [sequenceId, clientToken, leadToken, attorneyToken || null, enrolledBy || null]
    );
    const enrollment = enroll[0];

    // Delete any existing pending tasks for this enrollment (re-enroll resets)
    await dbPool.query(
      `DELETE FROM intakeai_followup_tasks WHERE enrollment_id=$1 AND status='pending'`,
      [enrollment.id]
    );

    // Create tasks for each step
    const now = new Date();
    for (const step of seq.steps) {
      const dueAt = new Date(now);
      dueAt.setDate(dueAt.getDate() + (step.day_offset || 0));
      dueAt.setHours(9, 0, 0, 0); // 9am on the due day
      await dbPool.query(
        `INSERT INTO intakeai_followup_tasks
           (enrollment_id, step_id, client_token, lead_token, attorney_token,
            due_at, step_type, title, body)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [enrollment.id, step.id, clientToken, leadToken,
         attorneyToken || null, dueAt.toISOString(),
         step.step_type, step.title, step.body || null]
      );
    }
    return enrollment;
  } catch (e) {
    console.error('[followup] enroll error:', e.message);
    return null;
  }
}

// Scheduler: fire due tasks (runs every hour)
async function runFollowupScheduler() {
  if (!dbPool) return;
  try {
    const { rows: dueTasks } = await dbPool.query(`
      SELECT t.*, l.name AS lead_name, l.phone AS lead_phone, l.email AS lead_email,
             a.email AS attorney_email, a.name AS attorney_name
      FROM intakeai_followup_tasks t
      JOIN intakeai_leads l ON l.lead_token=t.lead_token
      LEFT JOIN intakeai_attorneys a ON a.attorney_token=t.attorney_token AND a.client_token=t.client_token
      WHERE t.status='pending' AND t.due_at <= NOW()
      LIMIT 200
    `);

    for (const task of dueTasks) {
      // Mark as done first to prevent re-firing on error
      await dbPool.query(
        `UPDATE intakeai_followup_tasks SET status='done', completed_at=NOW() WHERE id=$1`,
        [task.id]
      );

      // Send email reminder if attorney email available
      if ((task.step_type === 'email_reminder' || task.step_type === 'task') && task.attorney_email) {
        const subject = `Follow-up due: ${task.title} — ${task.lead_name || 'Lead'}`;
        const html = `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
            <div style="background:#7c3aed;padding:20px;border-radius:12px 12px 0 0">
              <h2 style="color:#fff;margin:0">📬 Follow-up Task Due</h2>
            </div>
            <div style="background:#fff;border:1px solid #e5e7eb;border-top:0;padding:24px;border-radius:0 0 12px 12px">
              <p style="font-size:18px;font-weight:700;color:#111">${task.title}</p>
              ${task.body ? `<p style="color:#555;margin-top:8px">${task.body}</p>` : ''}
              <hr style="margin:20px 0;border:none;border-top:1px solid #f3f4f6"/>
              <p style="color:#999;font-size:13px">Lead: <strong style="color:#111">${task.lead_name || '—'}</strong></p>
              ${task.lead_phone ? `<p style="color:#999;font-size:13px">Phone: ${task.lead_phone}</p>` : ''}
              <p style="color:#bbb;font-size:12px;margin-top:16px">This task was generated by an automated follow-up sequence in IntakeAI.</p>
            </div>
          </div>`;
        await sendHtmlEmail(task.attorney_email, subject, html, task.title).catch(() => {});
      }

      // Check if all tasks for this enrollment are done
      const { rows: remaining } = await dbPool.query(
        `SELECT id FROM intakeai_followup_tasks WHERE enrollment_id=$1 AND status='pending'`,
        [task.enrollment_id]
      );
      if (!remaining.length) {
        await dbPool.query(
          `UPDATE intakeai_followup_enrollments SET status='completed', completed_at=NOW() WHERE id=$1`,
          [task.enrollment_id]
        );
      }
    }
  } catch (e) {
    console.error('[followup-scheduler]', e.message);
  }
}

// ── Sequence CRUD ─────────────────────────────────────────────────────────────

app.get('/api/enterprise/followup-sequences', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ sequences: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT s.*,
        (SELECT json_agg(st ORDER BY st.sort_order, st.day_offset)
         FROM intakeai_followup_steps st WHERE st.sequence_id=s.id) AS steps,
        (SELECT COUNT(*) FROM intakeai_followup_enrollments e
         WHERE e.sequence_id=s.id AND e.status='active') AS active_enrollments
      FROM intakeai_followup_sequences s
      WHERE s.client_token=$1
      ORDER BY s.created_at DESC`, [ct]
    );
    res.json({ sequences: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/enterprise/followup-sequences', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { name, description, trigger_status, auto_enroll, case_type_slug, steps } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'name required' });
  try {
    const { rows: seqRows } = await dbPool.query(
      `INSERT INTO intakeai_followup_sequences
         (client_token, name, description, trigger_status, auto_enroll, case_type_slug, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [ct, name.trim(), description || null, trigger_status || 'new',
       auto_enroll || false, case_type_slug || null,
       req.attorney.name || req.attorney.attorney_token]
    );
    const seq = seqRows[0];
    // Insert steps
    if (Array.isArray(steps) && steps.length) {
      for (const [i, step] of steps.entries()) {
        await dbPool.query(
          `INSERT INTO intakeai_followup_steps
             (sequence_id, day_offset, step_type, title, body, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [seq.id, step.day_offset ?? i, step.step_type || 'task',
           step.title || `Step ${i+1}`, step.body || null, i]
        );
      }
    }
    logAuditReq(req, 'followup_sequence_created', `seq:${seq.id}`, name);
    res.json({ sequence: { ...seq, steps: steps || [] } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/enterprise/followup-sequences/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const allowed = ['name','description','trigger_status','auto_enroll','case_type_slug','active'];
  const fields = []; const vals = [];
  for (const k of allowed) {
    if (req.body[k] !== undefined) { fields.push(`${k}=$${vals.length+1}`); vals.push(req.body[k]); }
  }
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
  fields.push('updated_at=NOW()');
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_followup_sequences SET ${fields.join(',')}
       WHERE id=$${vals.length+1} AND client_token=$${vals.length+2} RETURNING *`,
      [...vals, req.params.id, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Sequence not found' });
    res.json({ sequence: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/enterprise/followup-sequences/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const { rowCount } = await dbPool.query(
      `DELETE FROM intakeai_followup_sequences WHERE id=$1 AND client_token=$2`, [req.params.id, ct]
    );
    if (!rowCount) return res.status(404).json({ error: 'Sequence not found' });
    logAuditReq(req, 'followup_sequence_deleted', `seq:${req.params.id}`, null);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Steps CRUD ────────────────────────────────────────────────────────────────

app.post('/api/enterprise/followup-sequences/:id/steps', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { day_offset, step_type, title, body } = req.body || {};
  if (title == null || day_offset == null) return res.status(400).json({ error: 'day_offset and title required' });
  try {
    const { rows: seq } = await dbPool.query(
      `SELECT id FROM intakeai_followup_sequences WHERE id=$1 AND client_token=$2`, [req.params.id, ct]
    );
    if (!seq.length) return res.status(404).json({ error: 'Sequence not found' });
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_followup_steps (sequence_id, day_offset, step_type, title, body)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.params.id, parseInt(day_offset), step_type || 'task', title, body || null]
    );
    res.json({ step: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/enterprise/followup-sequences/:id/steps/:stepId', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    await dbPool.query(`DELETE FROM intakeai_followup_steps WHERE id=$1 AND sequence_id=$2`,
      [req.params.stepId, req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Enrollments ───────────────────────────────────────────────────────────────

app.post('/api/enterprise/followup-sequences/:id/enroll', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const { lead_token, attorney_token } = req.body || {};
  if (!lead_token) return res.status(400).json({ error: 'lead_token required' });
  const enrollment = await enrollInSequence(
    parseInt(req.params.id), ct, lead_token,
    attorney_token || null,
    req.attorney.name || req.attorney.attorney_token
  );
  if (!enrollment) return res.status(400).json({ error: 'Enrollment failed — sequence not found or has no steps' });
  logAuditReq(req, 'followup_enrolled', `seq:${req.params.id}`, `lead:${lead_token}`);
  res.json({ enrollment });
});

app.delete('/api/enterprise/followup-sequences/:id/enroll/:leadToken', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    await dbPool.query(
      `UPDATE intakeai_followup_enrollments SET status='cancelled'
       WHERE sequence_id=$1 AND lead_token=$2 AND client_token=$3`,
      [req.params.id, req.params.leadToken, ct]
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Tasks view ────────────────────────────────────────────────────────────────

// Attorney sees their own pending tasks
app.get('/api/attorney/followup-tasks', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  if (!dbPool) return res.json({ tasks: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT t.*, l.name AS lead_name, l.phone AS lead_phone, l.case_type,
             s.name AS sequence_name
      FROM intakeai_followup_tasks t
      JOIN intakeai_leads l ON l.lead_token=t.lead_token
      JOIN intakeai_followup_enrollments e ON e.id=t.enrollment_id
      JOIN intakeai_followup_sequences s ON s.id=e.sequence_id
      WHERE t.client_token=$1 AND t.attorney_token=$2 AND t.status='pending'
      ORDER BY t.due_at ASC
      LIMIT 100
    `, [ct, at]);
    res.json({ tasks: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/attorney/followup-tasks/:id', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { status } = req.body || {};
  if (!['done','skipped'].includes(status)) return res.status(400).json({ error: 'status must be done or skipped' });
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_followup_tasks SET status=$1, completed_at=NOW(), completed_by=$2
       WHERE id=$3 AND client_token=$4 AND attorney_token=$5 RETURNING *`,
      [status, req.attorney.name || at, req.params.id, ct, at]
    );
    if (!rows.length) return res.status(404).json({ error: 'Task not found' });
    // Check if enrollment is complete
    const { rows: rem } = await dbPool.query(
      `SELECT id FROM intakeai_followup_tasks WHERE enrollment_id=$1 AND status='pending'`,
      [rows[0].enrollment_id]
    );
    if (!rem.length) {
      await dbPool.query(
        `UPDATE intakeai_followup_enrollments SET status='completed', completed_at=NOW() WHERE id=$1`,
        [rows[0].enrollment_id]
      );
    }
    res.json({ task: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════════════════
// SMART LEAD DISTRIBUTION — auto-assign leads to attorneys on arrival
// ═══════════════════════════════════════════════════════════════════════════

async function ensureDistributionTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_distribution_rules (
      id             SERIAL PRIMARY KEY,
      client_token   TEXT NOT NULL,
      rule_name      TEXT NOT NULL,
      office_id      INTEGER,
      case_type_slug TEXT,
      method         TEXT NOT NULL DEFAULT 'round_robin'
                       CHECK (method IN ('round_robin','weighted','capacity_based','random')),
      priority       INTEGER NOT NULL DEFAULT 0,
      active         BOOLEAN NOT NULL DEFAULT TRUE,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS intakeai_distribution_slots (
      id              SERIAL PRIMARY KEY,
      rule_id         INTEGER NOT NULL REFERENCES intakeai_distribution_rules(id) ON DELETE CASCADE,
      client_token    TEXT NOT NULL,
      attorney_token  TEXT NOT NULL,
      weight          INTEGER NOT NULL DEFAULT 1,
      max_capacity    INTEGER,
      last_assigned_at TIMESTAMPTZ,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

// Pick the next attorney for a new lead according to matching distribution rules.
// Returns attorney_token or null if no rule applies.
async function assignLeadByDistribution(clientToken, caseTypeRaw, officeId) {
  if (!dbPool || !clientToken) return null;
  try {
    // Find highest-priority active rule matching this lead's case type + office
    const { rows: rules } = await dbPool.query(`
      SELECT r.id, r.method, r.case_type_slug, r.office_id
      FROM intakeai_distribution_rules r
      WHERE r.client_token=$1 AND r.active=TRUE
        AND (r.office_id IS NULL OR r.office_id=$2)
        AND (r.case_type_slug IS NULL OR $3 ILIKE '%' || r.case_type_slug || '%')
      ORDER BY r.priority DESC, r.id ASC
      LIMIT 1
    `, [clientToken, officeId || null, caseTypeRaw || '']);

    if (!rules.length) return null;
    const rule = rules[0];

    // Load slots for this rule, including current active lead count per attorney
    const { rows: slots } = await dbPool.query(`
      SELECT
        s.id, s.attorney_token, s.weight, s.max_capacity, s.last_assigned_at,
        a.name AS attorney_name,
        COUNT(l.lead_token) FILTER (WHERE l.attorney_status NOT IN ('closed','lost','not_interested')) AS active_leads
      FROM intakeai_distribution_slots s
      JOIN intakeai_attorneys a
        ON a.attorney_token=s.attorney_token AND a.client_token=s.client_token AND a.active=TRUE
      LEFT JOIN intakeai_leads l
        ON l.claimed_by=s.attorney_token AND l.client_token=s.client_token
      WHERE s.rule_id=$1
      GROUP BY s.id, s.attorney_token, s.weight, s.max_capacity, s.last_assigned_at, a.name
      ORDER BY s.id
    `, [rule.id]);

    if (!slots.length) return null;

    // Filter by availability (OOO + working hours + daily cap)
    const availChecks = await Promise.all(
      slots.map(s => isAttorneyAvailable(s.attorney_token, clientToken))
    );
    const availableSlots = slots.filter((_, i) => availChecks[i]);

    if (!availableSlots.length) return null; // entire pool unavailable — leave unassigned

    let chosen = null;

    if (rule.method === 'round_robin') {
      // Least recently assigned (null last_assigned_at goes first)
      const eligible = availableSlots.filter(s =>
        s.max_capacity == null || parseInt(s.active_leads, 10) < s.max_capacity
      );
      if (!eligible.length) return null;
      eligible.sort((a, b) => {
        if (!a.last_assigned_at) return -1;
        if (!b.last_assigned_at) return 1;
        return new Date(a.last_assigned_at) - new Date(b.last_assigned_at);
      });
      chosen = eligible[0];

    } else if (rule.method === 'weighted') {
      const eligible = availableSlots.filter(s =>
        s.max_capacity == null || parseInt(s.active_leads, 10) < s.max_capacity
      );
      if (!eligible.length) return null;
      const total = eligible.reduce((sum, s) => sum + (s.weight || 1), 0);
      let rand = Math.random() * total;
      for (const s of eligible) {
        rand -= (s.weight || 1);
        if (rand <= 0) { chosen = s; break; }
      }
      chosen = chosen || eligible[eligible.length - 1];

    } else if (rule.method === 'capacity_based') {
      const eligible = availableSlots.filter(s =>
        s.max_capacity == null || parseInt(s.active_leads, 10) < s.max_capacity
      );
      if (!eligible.length) return null;
      eligible.sort((a, b) => {
        const remA = (a.max_capacity ?? 9999) - parseInt(a.active_leads, 10);
        const remB = (b.max_capacity ?? 9999) - parseInt(b.active_leads, 10);
        return remB - remA;
      });
      chosen = eligible[0];

    } else if (rule.method === 'random') {
      const eligible = availableSlots.filter(s =>
        s.max_capacity == null || parseInt(s.active_leads, 10) < s.max_capacity
      );
      if (!eligible.length) return null;
      chosen = eligible[Math.floor(Math.random() * eligible.length)];
    }

    if (!chosen) return null;

    // Stamp last_assigned_at on the chosen slot
    await dbPool.query(
      `UPDATE intakeai_distribution_slots SET last_assigned_at=NOW() WHERE id=$1`,
      [chosen.id]
    );

    return chosen.attorney_token;
  } catch (e) {
    console.error('[distribution] error:', e.message);
    return null;
  }
}

// ── Distribution rules CRUD ───────────────────────────────────────────────────

app.get('/api/enterprise/distribution-rules', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ rules: [] });
  try {
    const { rows: rules } = await dbPool.query(
      `SELECT r.*,
         (SELECT json_agg(
            json_build_object(
              'id', s.id, 'attorney_token', s.attorney_token, 'weight', s.weight,
              'max_capacity', s.max_capacity, 'last_assigned_at', s.last_assigned_at,
              'attorney_name', a.name
            ) ORDER BY s.id
          )
          FROM intakeai_distribution_slots s
          JOIN intakeai_attorneys a ON a.attorney_token=s.attorney_token AND a.client_token=s.client_token
          WHERE s.rule_id=r.id
         ) AS slots
       FROM intakeai_distribution_rules r
       WHERE r.client_token=$1
       ORDER BY r.priority DESC, r.id ASC`,
      [ct]
    );
    res.json({ rules });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/enterprise/distribution-rules', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { rule_name, office_id, case_type_slug, method, priority } = req.body || {};
  if (!rule_name?.trim()) return res.status(400).json({ error: 'rule_name required' });
  const VALID_METHODS = ['round_robin','weighted','capacity_based','random'];
  if (method && !VALID_METHODS.includes(method)) return res.status(400).json({ error: 'Invalid method' });
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_distribution_rules
         (client_token, rule_name, office_id, case_type_slug, method, priority)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [ct, rule_name.trim(), office_id || null, case_type_slug?.trim() || null,
       method || 'round_robin', priority ?? 0]
    );
    logAuditReq(req, 'distribution_rule_created', `rule:${rows[0].id}`, rule_name);
    res.json({ rule: { ...rows[0], slots: [] } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/enterprise/distribution-rules/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { rule_name, office_id, case_type_slug, method, priority, active } = req.body || {};
  const fields = []; const vals = [];
  if (rule_name   !== undefined) { fields.push(`rule_name=$${vals.length+1}`);     vals.push(rule_name); }
  if (method      !== undefined) { fields.push(`method=$${vals.length+1}`);         vals.push(method); }
  if (priority    !== undefined) { fields.push(`priority=$${vals.length+1}`);       vals.push(priority); }
  if (active      !== undefined) { fields.push(`active=$${vals.length+1}`);         vals.push(active); }
  if (office_id   !== undefined) { fields.push(`office_id=$${vals.length+1}`);      vals.push(office_id); }
  if (case_type_slug !== undefined) { fields.push(`case_type_slug=$${vals.length+1}`); vals.push(case_type_slug); }
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
  fields.push(`updated_at=NOW()`);
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_distribution_rules SET ${fields.join(',')}
       WHERE id=$${vals.length+1} AND client_token=$${vals.length+2} RETURNING *`,
      [...vals, req.params.id, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Rule not found' });
    logAuditReq(req, 'distribution_rule_updated', `rule:${req.params.id}`, null);
    res.json({ rule: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/enterprise/distribution-rules/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const { rowCount } = await dbPool.query(
      `DELETE FROM intakeai_distribution_rules WHERE id=$1 AND client_token=$2`, [req.params.id, ct]
    );
    if (!rowCount) return res.status(404).json({ error: 'Rule not found' });
    logAuditReq(req, 'distribution_rule_deleted', `rule:${req.params.id}`, null);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Distribution slots (per-attorney config within a rule) ───────────────────

app.post('/api/enterprise/distribution-rules/:id/slots', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { attorney_token, weight, max_capacity } = req.body || {};
  if (!attorney_token) return res.status(400).json({ error: 'attorney_token required' });
  try {
    // Verify rule belongs to this firm
    const { rows: rule } = await dbPool.query(
      `SELECT id FROM intakeai_distribution_rules WHERE id=$1 AND client_token=$2`, [req.params.id, ct]
    );
    if (!rule.length) return res.status(404).json({ error: 'Rule not found' });
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_distribution_slots (rule_id, client_token, attorney_token, weight, max_capacity)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [req.params.id, ct, attorney_token, weight ?? 1, max_capacity ?? null]
    );
    res.json({ slot: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/enterprise/distribution-rules/:id/slots/:slotId', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  const { weight, max_capacity } = req.body || {};
  const fields = []; const vals = [];
  if (weight       !== undefined) { fields.push(`weight=$${vals.length+1}`);        vals.push(weight); }
  if (max_capacity !== undefined) { fields.push(`max_capacity=$${vals.length+1}`);  vals.push(max_capacity); }
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_distribution_slots SET ${fields.join(',')}
       WHERE id=$${vals.length+1} AND client_token=$${vals.length+2} RETURNING *`,
      [...vals, req.params.slotId, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Slot not found' });
    res.json({ slot: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/enterprise/distribution-rules/:id/slots/:slotId', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const { rowCount } = await dbPool.query(
      `DELETE FROM intakeai_distribution_slots WHERE id=$1 AND client_token=$2`, [req.params.slotId, ct]
    );
    if (!rowCount) return res.status(404).json({ error: 'Slot not found' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Load stats: current active lead count per attorney in a rule ──────────────
app.get('/api/enterprise/distribution-rules/:id/load', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ load: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT
        s.id, s.attorney_token, a.name AS attorney_name,
        s.weight, s.max_capacity, s.last_assigned_at,
        COUNT(l.lead_token) FILTER (WHERE l.attorney_status NOT IN ('closed','lost','not_interested')) AS active_leads
      FROM intakeai_distribution_slots s
      JOIN intakeai_attorneys a ON a.attorney_token=s.attorney_token AND a.client_token=s.client_token
      LEFT JOIN intakeai_leads l ON l.claimed_by=s.attorney_token AND l.client_token=s.client_token
      WHERE s.rule_id=$1 AND s.client_token=$2
      GROUP BY s.id, s.attorney_token, a.name, s.weight, s.max_capacity, s.last_assigned_at
      ORDER BY s.id
    `, [req.params.id, ct]);
    res.json({ load: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

async function ensureEscalationTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_escalation_rules (
      id             SERIAL PRIMARY KEY,
      client_token   TEXT NOT NULL,
      office_id      INTEGER,
      rule_name      TEXT NOT NULL,
      trigger_type   TEXT NOT NULL CHECK (trigger_type IN ('unclaimed','no_update','no_contact_after_claim')),
      threshold_hours NUMERIC(6,2) NOT NULL DEFAULT 2,
      notify_target  TEXT NOT NULL DEFAULT 'firm_admin' CHECK (notify_target IN ('firm_admin','next_in_rotation','custom_email')),
      notify_email   TEXT,
      active         BOOLEAN NOT NULL DEFAULT TRUE,
      created_at     TIMESTAMPTZ DEFAULT NOW(),
      updated_at     TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_esc_rules_client ON intakeai_escalation_rules(client_token)`);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_escalation_events (
      id             SERIAL PRIMARY KEY,
      rule_id        INTEGER REFERENCES intakeai_escalation_rules(id) ON DELETE SET NULL,
      client_token   TEXT NOT NULL,
      lead_token     TEXT NOT NULL,
      attorney_token TEXT,
      trigger_type   TEXT,
      hours_elapsed  NUMERIC(6,2),
      notified_email TEXT,
      created_at     TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_esc_events_client ON intakeai_escalation_events(client_token, created_at DESC)`);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_esc_events_lead   ON intakeai_escalation_events(lead_token)`);
  console.log('[escalation] Tables ready');
}

// Scheduler: run escalation rules every 30 min
async function runEscalationRules() {
  if (!dbPool) return;
  try {
    const { rows: rules } = await dbPool.query(`
      SELECT r.*, c.notify_email AS fallback_email
      FROM intakeai_escalation_rules r
      JOIN intakeai_clients c ON c.client_token = r.client_token
      WHERE r.active = TRUE
    `);
    if (!rules.length) return;

    for (const rule of rules) {
      let leads = [];

      if (rule.trigger_type === 'unclaimed') {
        // Leads that have never been claimed, older than threshold
        const { rows } = await dbPool.query(`
          SELECT l.lead_token, l.name, l.case_type, l.client_token,
                 EXTRACT(EPOCH FROM (NOW() - l.created_at))/3600 AS hours_elapsed,
                 o.name AS office_name
          FROM intakeai_leads l
          LEFT JOIN intakeai_offices o ON o.id = l.office_id
          LEFT JOIN intakeai_escalation_events ev
            ON ev.lead_token = l.lead_token AND ev.rule_id = $1
            AND ev.created_at > NOW() - INTERVAL '1 hour'
          WHERE l.client_token = $2
            AND l.claimed_by IS NULL
            AND l.status = 'new'
            AND ($3::INTEGER IS NULL OR l.office_id = $3)
            AND l.created_at < NOW() - ($4 || ' hours')::INTERVAL
            AND ev.id IS NULL
        `, [rule.id, rule.client_token, rule.office_id || null, rule.threshold_hours]);
        leads = rows;

      } else if (rule.trigger_type === 'no_contact_after_claim') {
        // Leads claimed but first_contacted_at still null, older than threshold since claim
        const { rows } = await dbPool.query(`
          SELECT l.lead_token, l.name, l.case_type, l.client_token,
                 l.claimed_by AS attorney_token,
                 EXTRACT(EPOCH FROM (NOW() - l.updated_at))/3600 AS hours_elapsed,
                 o.name AS office_name,
                 a.name AS attorney_name, a.email AS attorney_email
          FROM intakeai_leads l
          LEFT JOIN intakeai_offices o ON o.id = l.office_id
          LEFT JOIN intakeai_attorneys a ON a.attorney_token = l.claimed_by
          LEFT JOIN intakeai_escalation_events ev
            ON ev.lead_token = l.lead_token AND ev.rule_id = $1
            AND ev.created_at > NOW() - INTERVAL '1 hour'
          WHERE l.client_token = $2
            AND l.claimed_by IS NOT NULL
            AND l.first_contacted_at IS NULL
            AND ($3::INTEGER IS NULL OR l.office_id = $3)
            AND l.updated_at < NOW() - ($4 || ' hours')::INTERVAL
            AND ev.id IS NULL
        `, [rule.id, rule.client_token, rule.office_id || null, rule.threshold_hours]);
        leads = rows;

      } else if (rule.trigger_type === 'no_update') {
        // Claimed leads with no status update for threshold hours
        const { rows } = await dbPool.query(`
          SELECT l.lead_token, l.name, l.case_type, l.client_token,
                 l.claimed_by AS attorney_token,
                 EXTRACT(EPOCH FROM (NOW() - l.updated_at))/3600 AS hours_elapsed,
                 o.name AS office_name,
                 a.name AS attorney_name, a.email AS attorney_email
          FROM intakeai_leads l
          LEFT JOIN intakeai_offices o ON o.id = l.office_id
          LEFT JOIN intakeai_attorneys a ON a.attorney_token = l.claimed_by
          LEFT JOIN intakeai_escalation_events ev
            ON ev.lead_token = l.lead_token AND ev.rule_id = $1
            AND ev.created_at > NOW() - INTERVAL '1 hour'
          WHERE l.client_token = $2
            AND l.claimed_by IS NOT NULL
            AND COALESCE(l.status,'new') NOT IN ('booked','closed','not_interested','lost')
            AND ($3::INTEGER IS NULL OR l.office_id = $3)
            AND l.updated_at < NOW() - ($4 || ' hours')::INTERVAL
            AND ev.id IS NULL
        `, [rule.id, rule.client_token, rule.office_id || null, rule.threshold_hours]);
        leads = rows;
      }

      if (!leads.length) continue;

      // Determine notify email
      let toEmail = rule.notify_target === 'custom_email' ? rule.notify_email : (rule.fallback_email || null);
      // For firm_admin, also check firm's admin email
      if (rule.notify_target === 'firm_admin' && !toEmail) {
        const { rows: [adminRow] } = await dbPool.query(
          `SELECT email FROM intakeai_attorneys WHERE client_token=$1 AND is_firm_admin=TRUE LIMIT 1`,
          [rule.client_token]
        ).catch(() => ({ rows: [{}] }));
        toEmail = adminRow?.email || null;
      }

      for (const lead of leads) {
        // Log event (dedup — only once per hour per lead per rule)
        await dbPool.query(`
          INSERT INTO intakeai_escalation_events (rule_id, client_token, lead_token, attorney_token, trigger_type, hours_elapsed, notified_email)
          VALUES ($1,$2,$3,$4,$5,$6,$7)
        `, [rule.id, rule.client_token, lead.lead_token, lead.attorney_token || null, rule.trigger_type, Math.round(lead.hours_elapsed * 10) / 10, toEmail || null]);

        // Send email notification (non-blocking)
        if (toEmail && SENDGRID_API_KEY) {
          const triggerLabel = { unclaimed:'Unclaimed Lead', no_contact_after_claim:'No Contact After Claim', no_update:'No Update' }[rule.trigger_type] || rule.trigger_type;
          sendEmail(toEmail, `🚨 Escalation: ${triggerLabel} — ${lead.name || 'New Lead'}`,
            `<p>Escalation rule <strong>${rule.rule_name}</strong> was triggered.</p>
             <p>Lead: <strong>${lead.name || 'Unknown'}</strong> — ${lead.case_type || 'Unknown case type'}</p>
             <p>Office: ${lead.office_name || 'Unassigned'}</p>
             <p>Hours elapsed: <strong>${Math.round(lead.hours_elapsed * 10) / 10}h</strong> (threshold: ${rule.threshold_hours}h)</p>
             ${lead.attorney_name ? `<p>Assigned attorney: ${lead.attorney_name} (${lead.attorney_email || ''})</p>` : ''}
             <p><a href="${APP}/attorney/dashboard">View Dashboard →</a></p>`
          ).catch(() => {});
        }
      }
      console.log(`[escalation] Rule "${rule.rule_name}" (${rule.trigger_type}): ${leads.length} lead(s) escalated`);
    }
  } catch (e) {
    console.error('[escalation] scheduler error:', e.message);
  }
}

// GET /api/enterprise/escalation-rules
app.get('/api/enterprise/escalation-rules', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ rules: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT r.*, o.name AS office_name,
        (SELECT COUNT(*) FROM intakeai_escalation_events e WHERE e.rule_id = r.id AND e.created_at > NOW() - INTERVAL '24 hours') AS events_24h
      FROM intakeai_escalation_rules r
      LEFT JOIN intakeai_offices o ON o.id = r.office_id
      WHERE r.client_token = $1
      ORDER BY r.created_at ASC
    `, [ct]);
    res.json({ rules: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/enterprise/escalation-rules
app.post('/api/enterprise/escalation-rules', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  const { rule_name, trigger_type, threshold_hours, notify_target, notify_email, office_id, active } = req.body || {};
  if (!rule_name || !trigger_type || !threshold_hours) return res.status(400).json({ error: 'rule_name, trigger_type, threshold_hours required' });
  const validTriggers = ['unclaimed','no_update','no_contact_after_claim'];
  if (!validTriggers.includes(trigger_type)) return res.status(400).json({ error: 'Invalid trigger_type' });
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const { rows: [rule] } = await dbPool.query(`
      INSERT INTO intakeai_escalation_rules (client_token, office_id, rule_name, trigger_type, threshold_hours, notify_target, notify_email, active)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *
    `, [ct, office_id || null, rule_name.trim(), trigger_type, parseFloat(threshold_hours), notify_target || 'firm_admin', notify_email || null, active !== false]);
    logAuditReq(req, 'escalation_rule_created', `rule:${rule.id}`, JSON.stringify({ rule_name, trigger_type, threshold_hours }));
    res.json({ rule });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/enterprise/escalation-rules/:id
app.patch('/api/enterprise/escalation-rules/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  const { id } = req.params;
  const { rule_name, trigger_type, threshold_hours, notify_target, notify_email, office_id, active } = req.body || {};
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    const sets = []; const vals = [ct, id];
    if (rule_name        !== undefined){ sets.push(`rule_name=$${vals.length+1}`);        vals.push(rule_name.trim()); }
    if (trigger_type     !== undefined){ sets.push(`trigger_type=$${vals.length+1}`);     vals.push(trigger_type); }
    if (threshold_hours  !== undefined){ sets.push(`threshold_hours=$${vals.length+1}`);  vals.push(parseFloat(threshold_hours)); }
    if (notify_target    !== undefined){ sets.push(`notify_target=$${vals.length+1}`);    vals.push(notify_target); }
    if (notify_email     !== undefined){ sets.push(`notify_email=$${vals.length+1}`);     vals.push(notify_email || null); }
    if (office_id        !== undefined){ sets.push(`office_id=$${vals.length+1}`);        vals.push(office_id || null); }
    if (active           !== undefined){ sets.push(`active=$${vals.length+1}`);           vals.push(Boolean(active)); }
    if (!sets.length) return res.json({ ok: true });
    sets.push(`updated_at=NOW()`);
    const { rows: [rule] } = await dbPool.query(
      `UPDATE intakeai_escalation_rules SET ${sets.join(',')} WHERE client_token=$1 AND id=$2 RETURNING *`,
      vals
    );
    if (!rule) return res.status(404).json({ error: 'Not found' });
    logAuditReq(req, 'escalation_rule_updated', `rule:${id}`, JSON.stringify(req.body));
    res.json({ rule });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/enterprise/escalation-rules/:id
app.delete('/api/enterprise/escalation-rules/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  const { id } = req.params;
  if (!dbPool) return res.status(503).json({ error: 'no database' });
  try {
    await dbPool.query(`DELETE FROM intakeai_escalation_rules WHERE client_token=$1 AND id=$2`, [ct, id]);
    logAuditReq(req, 'escalation_rule_deleted', `rule:${id}`, null);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/enterprise/escalation-rules/stale-leads — current leads matching any active rule
app.get('/api/enterprise/escalation-rules/stale-leads', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ leads: [] });
  try {
    const { rows: rules } = await dbPool.query(
      `SELECT * FROM intakeai_escalation_rules WHERE client_token=$1 AND active=TRUE`, [ct]
    );
    if (!rules.length) return res.json({ leads: [] });

    const allLeads = [];
    for (const rule of rules) {
      let q = '', params = [ct, rule.office_id || null, rule.threshold_hours];
      if (rule.trigger_type === 'unclaimed') {
        q = `SELECT l.lead_token, l.name, l.case_type, l.created_at, l.updated_at,
                    NULL::TEXT AS attorney_name, NULL::TEXT AS attorney_email,
                    o.name AS office_name, l.office_id,
                    ROUND(EXTRACT(EPOCH FROM (NOW()-l.created_at))/3600, 1) AS hours_elapsed,
                    $4 AS trigger_type, $5 AS rule_name, $6::INT AS rule_id
             FROM intakeai_leads l
             LEFT JOIN intakeai_offices o ON o.id=l.office_id
             WHERE l.client_token=$1 AND l.claimed_by IS NULL AND l.status='new'
               AND ($2::INT IS NULL OR l.office_id=$2)
               AND l.created_at < NOW()-($3||' hours')::INTERVAL
             LIMIT 20`;
        params.push(rule.trigger_type, rule.rule_name, rule.id);
      } else if (rule.trigger_type === 'no_contact_after_claim') {
        q = `SELECT l.lead_token, l.name, l.case_type, l.created_at, l.updated_at,
                    a.name AS attorney_name, a.email AS attorney_email,
                    o.name AS office_name, l.office_id,
                    ROUND(EXTRACT(EPOCH FROM (NOW()-l.updated_at))/3600, 1) AS hours_elapsed,
                    $4 AS trigger_type, $5 AS rule_name, $6::INT AS rule_id
             FROM intakeai_leads l
             LEFT JOIN intakeai_offices o ON o.id=l.office_id
             LEFT JOIN intakeai_attorneys a ON a.attorney_token=l.claimed_by
             WHERE l.client_token=$1 AND l.claimed_by IS NOT NULL AND l.first_contacted_at IS NULL
               AND ($2::INT IS NULL OR l.office_id=$2)
               AND l.updated_at < NOW()-($3||' hours')::INTERVAL
             LIMIT 20`;
        params.push(rule.trigger_type, rule.rule_name, rule.id);
      } else if (rule.trigger_type === 'no_update') {
        q = `SELECT l.lead_token, l.name, l.case_type, l.created_at, l.updated_at,
                    a.name AS attorney_name, a.email AS attorney_email,
                    o.name AS office_name, l.office_id,
                    ROUND(EXTRACT(EPOCH FROM (NOW()-l.updated_at))/3600, 1) AS hours_elapsed,
                    $4 AS trigger_type, $5 AS rule_name, $6::INT AS rule_id
             FROM intakeai_leads l
             LEFT JOIN intakeai_offices o ON o.id=l.office_id
             LEFT JOIN intakeai_attorneys a ON a.attorney_token=l.claimed_by
             WHERE l.client_token=$1 AND l.claimed_by IS NOT NULL
               AND COALESCE(l.status,'new') NOT IN ('booked','closed','not_interested','lost')
               AND ($2::INT IS NULL OR l.office_id=$2)
               AND l.updated_at < NOW()-($3||' hours')::INTERVAL
             LIMIT 20`;
        params.push(rule.trigger_type, rule.rule_name, rule.id);
      }
      if (q) {
        const { rows } = await dbPool.query(q, params).catch(() => ({ rows: [] }));
        allLeads.push(...rows);
      }
    }

    // Deduplicate by lead_token (keep worst trigger)
    const seen = new Map();
    for (const l of allLeads) {
      if (!seen.has(l.lead_token) || l.hours_elapsed > seen.get(l.lead_token).hours_elapsed) {
        seen.set(l.lead_token, l);
      }
    }
    res.json({ leads: [...seen.values()].sort((a, b) => b.hours_elapsed - a.hours_elapsed) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/enterprise/escalation-rules/events — recent escalation events
app.get('/api/enterprise/escalation-rules/events', requireAttorneyAuth, async (req, res) => {
  const ct = req.attorney.client_token;
  if (!dbPool) return res.json({ events: [] });
  try {
    const { rows } = await dbPool.query(`
      SELECT e.*, r.rule_name, r.trigger_type AS rule_trigger
      FROM intakeai_escalation_events e
      LEFT JOIN intakeai_escalation_rules r ON r.id = e.rule_id
      WHERE e.client_token = $1
      ORDER BY e.created_at DESC
      LIMIT 100
    `, [ct]);
    res.json({ events: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Enterprise CSV Export ──────────────────────────────────────────────────────
app.get('/api/enterprise/export', requireAttorneyAuth, async (req, res) => {
  const ct   = req.attorney.client_token;
  const from = req.query.from || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const to   = req.query.to   || new Date().toISOString().slice(0, 10);
  const officeId = req.query.office_id || '';
  if (!dbPool) return res.status(503).json({ error: 'no database' });

  try {
    const params = officeId ? [ct, from, to + 'T23:59:59Z', officeId] : [ct, from, to + 'T23:59:59Z'];
    const whereExtra = officeId ? ' AND l.office_id=$4' : '';

    const { rows } = await dbPool.query(`
      SELECT
        l.lead_token, l.name, l.phone, l.email, l.case_type, l.description,
        l.urgency, l.score, l.status, l.source,
        l.caller_state, l.created_at,
        l.first_contacted_at,
        ROUND(EXTRACT(EPOCH FROM (l.first_contacted_at - l.created_at))/3600, 1) AS response_hrs,
        l.sla_escalated_at,
        o.name AS office_name, o.state_code AS office_state,
        l.preferred_attorney, l.preferred_contact
      FROM intakeai_leads l
      LEFT JOIN intakeai_offices o ON o.id = l.office_id
      WHERE l.client_token=$1 AND l.created_at >= $2 AND l.created_at <= $3${whereExtra}
      ORDER BY l.created_at DESC
      LIMIT 5000
    `, params);

    const escape = v => {
      if (v === null || v === undefined) return '';
      const s = String(v).replace(/"/g, '""');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
    };

    const headers = ['Lead ID','Name','Phone','Email','Case Type','Description','Urgency',
      'Score','Status','Source','Caller State','Created At','First Contacted At',
      'Response Time (hrs)','SLA Escalated','Office','Office State','Preferred Attorney','Preferred Contact'];

    const csvRows = rows.map(r => [
      r.lead_token, r.name, r.phone, r.email, r.case_type, r.description, r.urgency,
      r.score, r.status, r.source, r.caller_state,
      r.created_at ? new Date(r.created_at).toISOString() : '',
      r.first_contacted_at ? new Date(r.first_contacted_at).toISOString() : '',
      r.response_hrs ?? '',
      r.sla_escalated_at ? 'Yes' : '',
      r.office_name, r.office_state, r.preferred_attorney, r.preferred_contact,
    ].map(escape).join(','));

    const csv = [headers.join(','), ...csvRows].join('\r\n');
    const filename = `intakeai-leads-${from}-to-${to}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Car Mode — full-screen hands-free AI + GPS interface ─────────────────────
app.get('/car', (req, res) => {
  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Max Car">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#080814">
<link rel="manifest" href="/car-manifest.json">
<link rel="apple-touch-icon" href="/max-icon-180.png">
<link rel="apple-touch-startup-image" href="/max-splash.png">
<title>Car Mode — Max</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
html,body{height:100%;height:100dvh;overflow:hidden;overscroll-behavior:none}
body{
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
  background:#080814;color:#fff;
  display:flex;flex-direction:column;
  padding-bottom:env(safe-area-inset-bottom,0px);
}
/* ── Top bar ─────────────────────────────── */
.topbar{
  display:flex;justify-content:space-between;align-items:center;
  padding:14px 20px 14px;
  background:#0e0e24;
  border-bottom:1px solid #1c1c40;
  flex-shrink:0;
}
.time{font-size:32px;font-weight:800;color:#fff;letter-spacing:-1px;line-height:1}
.loc{font-size:12px;color:#7c3aed;font-weight:600;margin-top:3px;display:flex;align-items:center;gap:4px}
.brand{text-align:right}
.brand-name{font-size:24px;font-weight:900;color:#7c3aed;letter-spacing:1px}
.brand-sub{font-size:11px;color:#4b5563;margin-top:2px}
/* ── Map ─────────────────────────────────── */
#MAP{width:100%;height:220px;display:none;flex-shrink:0}
#MAP.show{display:block}
/* ── Chat area ───────────────────────────── */
.chat{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch}
.msg-max{
  background:#13132e;border:1px solid #2a2a60;
  border-radius:18px 18px 18px 4px;
  padding:16px 20px;font-size:21px;line-height:1.55;color:#dde4ff;
  max-width:92%;
}
.msg-user{
  background:#1e0a3c;border:1px solid #7c3aed55;
  border-radius:18px 18px 4px 18px;
  padding:14px 18px;font-size:18px;line-height:1.4;color:#c4b5fd;
  align-self:flex-end;max-width:92%;
}
.msg-sms{
  background:#0a2a1a;border:1px solid #16a34a55;
  border-radius:14px;padding:14px 18px;font-size:17px;color:#86efac;
  display:flex;flex-direction:column;gap:10px;max-width:92%;
}
.sms-text{font-size:18px;color:#fff;line-height:1.5}
.sms-btn{
  display:inline-block;background:#16a34a;color:#fff;border:none;
  border-radius:10px;padding:10px 20px;font-size:15px;font-weight:700;
  cursor:pointer;text-decoration:none;text-align:center;
}
/* ── Live transcript ─────────────────────── */
.transcript{
  text-align:center;font-size:18px;color:#7c3aed;font-style:italic;
  min-height:26px;padding:0 20px;flex-shrink:0;transition:opacity .2s;
}
.transcript:empty{opacity:0}
/* ── Nav bar ─────────────────────────────── */
.navrow{
  display:none;align-items:center;gap:10px;
  padding:10px 16px;background:#0e0e24;border-top:1px solid #1c1c40;
  flex-shrink:0;
}
.navrow.show{display:flex}
.nav-in{
  flex:1;background:#1c1c40;border:1.5px solid #2a2a70;border-radius:12px;
  color:#fff;font-size:18px;padding:12px 16px;outline:none;
}
.nav-in::placeholder{color:#4b5563}
.nav-go{
  background:#7c3aed;color:#fff;border:none;border-radius:12px;
  padding:12px 20px;font-size:16px;font-weight:800;cursor:pointer;
  white-space:nowrap;flex-shrink:0;
}
/* ── Controls ────────────────────────────── */
.controls{
  background:#0e0e24;border-top:1px solid #1c1c40;
  padding:14px 16px;display:flex;flex-direction:column;gap:10px;flex-shrink:0;
}
.ctrl-row{display:flex;gap:10px;align-items:center}
/* Big mic */
.btn-mic{
  flex:1;height:76px;border:none;border-radius:20px;
  font-size:20px;font-weight:800;cursor:pointer;
  display:flex;align-items:center;justify-content:center;gap:12px;
  background:#7c3aed;color:#fff;transition:all .15s;touch-action:manipulation;
}
.btn-mic.listening{background:#dc2626;animation:pulse 1.2s infinite}
.btn-mic.thinking{background:#4c1d95}
@keyframes pulse{0%,100%{box-shadow:0 0 0 0 #dc262655}60%{box-shadow:0 0 0 18px #dc262600}}
/* Side buttons */
.btn-side{
  width:76px;height:76px;border:none;border-radius:20px;
  font-size:30px;cursor:pointer;
  background:#13132e;color:#7c3aed;
  display:flex;align-items:center;justify-content:center;
  transition:all .15s;touch-action:manipulation;flex-shrink:0;
}
.btn-side.on{background:#2a1060;border:2px solid #7c3aed}
/* Status */
.status{text-align:center;font-size:13px;color:#4b5563;min-height:18px}
/* Thinking dots */
.dots span{display:inline-block;width:8px;height:8px;background:#7c3aed;border-radius:50%;margin:0 2px;animation:dot .8s infinite}
.dots span:nth-child(2){animation-delay:.15s}
.dots span:nth-child(3){animation-delay:.3s}
@keyframes dot{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-6px);opacity:1}}
</style>
</head>
<body>

<div class="topbar">
  <div>
    <div class="time" id="CLK">12:00</div>
    <div class="loc" id="LOC">📍 Locating…</div>
  </div>
  <div class="brand">
    <div class="brand-name">MAX</div>
    <div class="brand-sub">Car Mode 🚗</div>
  </div>
</div>

<div id="MAP"></div>

<div class="chat" id="CHAT"></div>

<div class="transcript" id="TRS"></div>

<div class="navrow" id="NAVROW">
  <input class="nav-in" id="NAV_IN" placeholder="Navigate to…" inputmode="text" />
  <button class="nav-go" onclick="navigate()">Go 🗺️</button>
</div>

<div class="controls">
  <div class="ctrl-row">
    <button class="btn-side" id="BTN_MAP" onclick="toggleMap()" title="Map">🗺️</button>
    <button class="btn-mic" id="BTN_MIC" onclick="toggleListen()">
      <span id="MIC_ICO">🎤</span>
      <span id="MIC_LBL">Talk to Max</span>
    </button>
    <button class="btn-side" id="BTN_NAV" onclick="toggleNav()" title="Navigate">📍</button>
  </div>
  <div class="status" id="STATUS"></div>
</div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
const BASE       = '${origin}';
const CLIENT_ID  = new URLSearchParams(location.search).get('id') || '';
const BOT_NAME   = new URLSearchParams(location.search).get('name') || 'Max';

let sessionId  = null;
let map        = null;
let mapMarker  = null;
let listening  = false;
let recognition = null;
let synth      = window.speechSynthesis;
let mapShown   = false;
let navShown   = false;
let lastLat    = null, lastLng = null;

// ── Clock ──────────────────────────────────────────────────────
function tick() {
  const n = new Date();
  document.getElementById('CLK').textContent =
    n.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}
tick(); setInterval(tick, 1000);

// ── GPS + Map ──────────────────────────────────────────────────
function initMap(lat, lng) {
  const el = document.getElementById('MAP');
  if (!map) {
    map = L.map('MAP',{zoomControl:false,attributionControl:false}).setView([lat,lng],15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    const icon = L.divIcon({html:'🚗',className:'',iconSize:[30,30],iconAnchor:[15,15]});
    mapMarker = L.marker([lat,lng],{icon}).addTo(map);
  } else {
    mapMarker.setLatLng([lat,lng]);
    map.panTo([lat,lng]);
  }
}

navigator.geolocation?.watchPosition(pos => {
  const {latitude:lat,longitude:lng} = pos.coords;
  lastLat = lat; lastLng = lng;
  initMap(lat, lng);
  fetch('https://nominatim.openstreetmap.org/reverse?lat='+lat+'&lon='+lng+'&format=json')
    .then(r=>r.json()).then(d=>{
      const a = d.address || {};
      const s = a.road || a.neighbourhood || a.suburb || a.city || 'On the road';
      document.getElementById('LOC').textContent = '📍 ' + s;
    }).catch(()=>{});
}, ()=>{
  document.getElementById('LOC').textContent = '📍 Location unavailable';
}, {enableHighAccuracy:true,maximumAge:8000});

// ── Chat session ───────────────────────────────────────────────
async function startSession() {
  try {
    const r = await fetch(BASE+'/api/intake/chat/start',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({source:'car',client_id:CLIENT_ID}),
    });
    const d = await r.json();
    sessionId = d.session_id;
    addMsg('max', d.message);
    speak(d.message);
  } catch(e) { setStatus('Connection error'); }
}
startSession();

async function sendMsg(text) {
  if (!sessionId || !text.trim()) return;
  addMsg('user', text);
  setStatus(''); setBtnThinking();
  try {
    const r = await fetch(BASE+'/api/intake/chat/message',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({session_id:sessionId,message:text}),
    });
    const d = await r.json();
    setBtnIdle();
    addMsg('max', d.message);
    speak(d.message);
    // Check if Max composed an SMS — look for "To:" / "Message:" pattern
    detectSmsCompose(d.message);
    // Check for nav intent
    if (/navigate|directions?|take me to|how do i get|route to/i.test(text)) showNav();
  } catch(e) { setBtnIdle(); setStatus('Error — try again'); }
}

// ── SMS detect — if Max composed a message, show a Send button ─
function detectSmsCompose(reply) {
  const match = reply.match(/(?:message|text|sms)[:\s]+[""]?(.{10,200})[""]?/i);
  if (!match) return;
  const body = match[1].replace(/[""“”]/g,'').trim();
  if (body.length < 5) return;
  const el = document.createElement('div');
  el.className = 'msg-sms';
  el.innerHTML = '<div style="font-size:13px;color:#86efac;font-weight:700;margin-bottom:4px">📨 Ready to send</div>'
    + '<div class="sms-text">'+escHtml(body)+'</div>'
    + '<a class="sms-btn" href="sms:?body='+encodeURIComponent(body)+'">Open in Messages →</a>';
  document.getElementById('CHAT').appendChild(el);
  document.getElementById('CHAT').scrollTop = 99999;
}

// ── Chat UI ────────────────────────────────────────────────────
function escHtml(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}

function addMsg(role, text) {
  const chat = document.getElementById('CHAT');
  const el   = document.createElement('div');
  el.className = role === 'max' ? 'msg-max' : 'msg-user';
  // Strip markdown
  el.textContent = text.replace(/\\*\\*(.*?)\\*\\*/g,'$1').replace(/\\*(.*?)\\*/g,'$1').replace(/^#{1,6}\\s/gm,'').replace(/\\(P\\.S\\.[\\s\\S]*?\\)/g,'').trim();
  chat.appendChild(el);
  chat.scrollTop = 99999;
}

function setStatus(t){document.getElementById('STATUS').textContent=t}

// ── Button states ──────────────────────────────────────────────
function setBtnIdle(){
  const b=document.getElementById('BTN_MIC');
  b.className='btn-mic';
  document.getElementById('MIC_ICO').textContent='🎤';
  document.getElementById('MIC_LBL').textContent='Talk to Max';
}
function setBtnListening(){
  const b=document.getElementById('BTN_MIC');
  b.className='btn-mic listening';
  document.getElementById('MIC_ICO').textContent='🔴';
  document.getElementById('MIC_LBL').textContent='Listening…';
}
function setBtnThinking(){
  const b=document.getElementById('BTN_MIC');
  b.className='btn-mic thinking';
  document.getElementById('MIC_ICO').textContent='';
  document.getElementById('MIC_LBL').innerHTML='<span class="dots"><span></span><span></span><span></span></span>';
}

// ── TTS ────────────────────────────────────────────────────────
function speak(text) {
  if (!synth) return;
  synth.cancel();
  const clean = text
    .replace(/\\*\\*(.*?)\\*\\*/g,'$1').replace(/\\*(.*?)\\*/g,'$1')
    .replace(/[#_~\`]/g,'').replace(/\\(P\\.S\\.[\\s\\S]*?\\)/g,'').trim();
  if (!clean) return;
  const utt = new SpeechSynthesisUtterance(clean);
  utt.rate  = 1.08;
  utt.pitch = 1.0;
  synth.speak(utt);
}

// ── Voice recognition ──────────────────────────────────────────
function initRec() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { setStatus('Voice not supported — use Chrome or Safari'); return null; }
  const rec = new SR();
  rec.continuous    = false;
  rec.interimResults = true;
  rec.lang = 'en-US';

  rec.onstart  = () => { listening=true;  setBtnListening(); };
  rec.onresult = e => {
    const t = [...e.results].map(r=>r[0].transcript).join('');
    document.getElementById('TRS').textContent = t;
    if (e.results[e.results.length-1].isFinal) {
      document.getElementById('TRS').textContent = '';
      sendMsg(t);
    }
  };
  rec.onend = () => { listening=false; setBtnIdle(); };
  rec.onerror = e => { setStatus('Mic: '+e.error); rec.onend(); };
  return rec;
}
recognition = initRec();

function toggleListen() {
  if (!recognition) return;
  if (listening) { recognition.stop(); return; }
  synth.cancel();
  try { recognition.start(); } catch(e){}
}

// ── Map toggle ─────────────────────────────────────────────────
function toggleMap() {
  mapShown = !mapShown;
  document.getElementById('MAP').classList.toggle('show',mapShown);
  document.getElementById('BTN_MAP').classList.toggle('on',mapShown);
  if (mapShown && map) setTimeout(()=>map.invalidateSize(),120);
}

// ── Nav bar ────────────────────────────────────────────────────
function showNav(){ navShown=true; document.getElementById('NAVROW').classList.add('show'); document.getElementById('BTN_NAV').classList.add('on'); }
function toggleNav(){
  navShown=!navShown;
  document.getElementById('NAVROW').classList.toggle('show',navShown);
  document.getElementById('BTN_NAV').classList.toggle('on',navShown);
  if(navShown) setTimeout(()=>document.getElementById('NAV_IN').focus(),50);
}

function navigate(){
  const dest = document.getElementById('NAV_IN').value.trim();
  if(!dest) return;
  const from = lastLat ? lastLat+','+lastLng : '';
  window.open('https://www.google.com/maps/dir/'+encodeURIComponent(from)+'/'+encodeURIComponent(dest),'_blank');
  speak('Opening navigation to '+dest);
}

document.getElementById('NAV_IN').addEventListener('keydown',e=>{ if(e.key==='Enter') navigate(); });

// ── PWA install prompt ─────────────────────────────────────────
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstall = e;
  showInstallBanner();
});

function showInstallBanner() {
  // Check if already installed
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  const banner = document.createElement('div');
  banner.id = 'INSTALL';
  banner.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#7c3aed;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:12px 16px;font-size:14px;font-weight:600;z-index:9999;gap:12px';
  banner.innerHTML = '<span>📲 Add Max to your home screen for the best experience</span><div style="display:flex;gap:8px"><button onclick="installApp()" style="background:#fff;color:#7c3aed;border:none;border-radius:8px;padding:8px 14px;font-size:13px;font-weight:800;cursor:pointer">Install</button><button onclick="document.getElementById(\'INSTALL\').remove()" style="background:none;border:none;color:#ddd;font-size:20px;cursor:pointer;padding:0 4px">✕</button></div>';
  document.body.prepend(banner);
}

async function installApp() {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  const { outcome } = await deferredInstall.userChoice;
  deferredInstall = null;
  const el = document.getElementById('INSTALL');
  if (el) el.remove();
}

// Show iOS-specific install tip (no beforeinstallprompt on Safari)
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
if (isIOS && !isStandalone) {
  setTimeout(() => {
    const tip = document.createElement('div');
    tip.style.cssText = 'position:fixed;bottom:100px;left:16px;right:16px;background:#1c1c40;border:1px solid #7c3aed;border-radius:16px;padding:16px;font-size:14px;color:#ddd;line-height:1.6;z-index:9999;box-shadow:0 8px 32px #0008;text-align:center';
    tip.innerHTML = '<div style="font-size:17px;font-weight:700;color:#fff;margin-bottom:8px">Install Max on Your iPhone</div>Tap the <strong style="color:#7c3aed">Share</strong> button <span style="font-size:16px">⬆</span> below, then tap <strong style="color:#7c3aed">"Add to Home Screen"</strong> — Max will live on your phone like a real app.<div style="margin-top:12px"><button onclick="this.parentElement.parentElement.remove()" style="background:#7c3aed;color:#fff;border:none;border-radius:10px;padding:8px 20px;font-size:13px;font-weight:700;cursor:pointer">Got it!</button></div>';
    document.body.appendChild(tip);
    setTimeout(() => tip.remove(), 18000);
  }, 4000);
}

// ── Service worker registration ────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/car-sw.js').catch(() => {});
}
</script>
</body>
</html>`);
});

// ── Car Mode PWA manifest ─────────────────────────────────────────────────────
app.get('/car-manifest.json', (req, res) => {
  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  res.json({
    name: 'Max — Car Mode',
    short_name: 'Max Car',
    description: 'Your personal AI buddy for the road — voice, GPS, and more',
    start_url: '/car',
    display: 'standalone',
    background_color: '#080814',
    theme_color: '#7c3aed',
    orientation: 'portrait',
    icons: [
      { src: '/max-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/max-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
    categories: ['utilities', 'navigation', 'productivity'],
    shortcuts: [
      { name: 'Talk to Max', url: '/car', description: 'Open hands-free car mode' },
    ],
  });
});

// ── Car Mode service worker — offline shell ───────────────────────────────────
app.get('/car-sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Cache-Control', 'no-cache');
  res.send(`
const CACHE = 'max-car-v1';
const SHELL = ['/car', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {}))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));

self.addEventListener('fetch', e => {
  // Always go to network for API calls; serve cached shell for the page
  if (e.request.url.includes('/api/')) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
`);
});

// ── Max app icons — SVG rendered as PNG-like SVG for PWA / Apple touch icon ───
// Real PNG icons should be placed in the public dir; these SVG fallbacks work for PWA dev
function maxIconSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${size*0.22}" fill="#7c3aed"/>
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
    font-family="-apple-system,BlinkMacSystemFont,Arial Black,sans-serif"
    font-size="${size*0.52}" font-weight="900" fill="#ffffff">M</text>
</svg>`;
}

for (const [path, size] of [['/max-icon-180.png',180],['/max-icon-192.png',192],['/max-icon-512.png',512]]) {
  app.get(path, (req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(maxIconSvg(size));
  });
}

app.get('/max-splash.png', (req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="1242" height="2688" viewBox="0 0 1242 2688">
  <rect width="1242" height="2688" fill="#080814"/>
  <text x="621" y="1290" dominant-baseline="middle" text-anchor="middle" font-family="-apple-system,Arial Black,sans-serif" font-size="220" font-weight="900" fill="#7c3aed">MAX</text>
  <text x="621" y="1430" dominant-baseline="middle" text-anchor="middle" font-family="-apple-system,Arial,sans-serif" font-size="60" fill="#4b5563">Car Mode</text>
</svg>`);
});

// ── Alexa Skill — "Alexa, ask Max to order paper towels" ─────────────────────
//
//  Setup steps (one-time, takes ~15 minutes):
//  1. Go to developer.amazon.com → Alexa Developer Console → Create Skill
//  2. Skill name: "Max"  |  Invocation name: "max"  |  Model: Custom  |  Hosting: Provision your own
//  3. In Endpoint → HTTPS → paste: https://www.myintakeai.com/api/alexa
//  4. In Interaction Model → JSON Editor → paste the output of GET /alexa-skill-model.json
//  5. Build the model, enable the skill on your Alexa app → say "Alexa, open Max"
//  6. Optional: set ALEXA_SKILL_ID env var for request verification
//
const ALEXA_SKILL_ID = process.env.ALEXA_SKILL_ID || '';
const AMAZON_ASSOC   = process.env.AMAZON_ASSOCIATES_ID || '';  // earn commission on purchases

function alexaReply(text, repromptText = null, endSession = true) {
  const clean = text.replace(/\*\*(.*?)\*\*/g,'$1').replace(/\*(.*?)\*/g,'$1').replace(/[#_~`]/g,'').slice(0, 8000);
  const out = {
    version: '1.0',
    response: {
      outputSpeech: { type: 'PlainText', text: clean },
      shouldEndSession: endSession,
    },
  };
  if (repromptText) {
    out.response.reprompt = { outputSpeech: { type: 'PlainText', text: repromptText } };
  }
  return out;
}

function amazonSearchUrl(item) {
  const base = `https://www.amazon.com/s?k=${encodeURIComponent(item)}`;
  return AMAZON_ASSOC ? `${base}&tag=${encodeURIComponent(AMAZON_ASSOC)}` : base;
}

function amazonCartUrl(item) {
  // Direct "add to cart" link for specific ASIN — works if Max resolves to a known product
  // For generic searches, we use the search URL
  return `https://www.amazon.com/s?k=${encodeURIComponent(item)}&i=aps${AMAZON_ASSOC ? '&tag='+encodeURIComponent(AMAZON_ASSOC) : ''}`;
}

app.post('/api/alexa', async (req, res) => {
  // Verify the request is from Alexa (check application ID if set)
  const body = req.body || {};
  if (ALEXA_SKILL_ID && body.session?.application?.applicationId !== ALEXA_SKILL_ID) {
    return res.status(401).json({ error: 'invalid application ID' });
  }

  const reqType = body.request?.type || '';

  // ── Launch ────────────────────────────────────────────────────
  if (reqType === 'LaunchRequest') {
    return res.json(alexaReply(
      "Hey! Max here. What do you need? You can say things like: order paper towels, add milk to my list, or just ask me anything.",
      "What can I help you with?",
      false
    ));
  }

  // ── Session ended ─────────────────────────────────────────────
  if (reqType === 'SessionEndedRequest') {
    return res.json({ version: '1.0', response: {} });
  }

  // ── Intents ───────────────────────────────────────────────────
  if (reqType === 'IntentRequest') {
    const intent     = body.request.intent || {};
    const intentName = intent.name || '';
    const slots      = intent.slots || {};

    // Built-in stop / cancel
    if (['AMAZON.StopIntent','AMAZON.CancelIntent'].includes(intentName)) {
      return res.json(alexaReply("Alright, talk later!"));
    }
    if (intentName === 'AMAZON.HelpIntent') {
      return res.json(alexaReply(
        "You can ask me to order anything from Amazon, add things to your shopping list, answer questions, tell jokes, help with math, or anything else. Just tell me what you need.",
        "What would you like?",
        false
      ));
    }

    // ── ORDER INTENT — "ask Max to order toilet paper" ────────────
    if (intentName === 'OrderIntent') {
      const item = slots.item?.value || slots.Item?.value || '';
      if (!item) {
        return res.json(alexaReply("What would you like me to order?", "What would you like to order?", false));
      }

      const searchUrl = amazonSearchUrl(item);
      const cartUrl   = amazonCartUrl(item);

      // Use Claude to understand the item better + compose a smart message
      let smartMsg = `Max is searching Amazon for "${item}": ${searchUrl}`;
      if (ANTHROPIC_KEY) {
        try {
          const suggestion = await callClaudeBuddy(
            'You help people shop on Amazon. Given an item someone wants to order, give a one-sentence tip about what to look for (brand, size, etc.) then say the search link is being sent to their phone. Keep it under 100 words. No markdown.',
            [],
            `I want to order: ${item}`,
            'en'
          );
          smartMsg = suggestion + `\n\nAmazon search link: ${searchUrl}`;
        } catch (_) {}
      }

      // Send the Amazon link to the owner's phone via SMS (Twilio) or email (SendGrid)
      if (SENDGRID_KEY && NOTIFY_EMAIL) {
        sendNotification(
          NOTIFY_EMAIL,
          `Max: Order "${item}" on Amazon`,
          smartMsg + `\n\nDirect link: ${cartUrl}`
        ).catch(() => {});
      }

      return res.json(alexaReply(
        `Got it. I'm finding ${item} on Amazon and sending the link to your phone. Check your messages in a second.`
      ));
    }

    // ── SHOPPING LIST — "add milk to my list" ────────────────────
    if (intentName === 'AddToListIntent') {
      const item = slots.item?.value || slots.Item?.value || '';
      if (!item) {
        return res.json(alexaReply("What do you want to add to your list?", "What should I add?", false));
      }

      // Send to owner as a reminder since Alexa list API requires OAuth permission grant
      const msg = `Add to shopping list: ${item}\n\nAmazon search: ${amazonSearchUrl(item)}`;
      if (SENDGRID_KEY && NOTIFY_EMAIL) {
        sendNotification(NOTIFY_EMAIL, `Max Shopping List: ${item}`, msg).catch(() => {});
      }

      return res.json(alexaReply(`Added ${item} to your shopping list and sent you a reminder.`));
    }

    // ── GENERAL ASK — "ask Max what's the best blender" ──────────
    if (['AskMaxIntent','AMAZON.FallbackIntent'].includes(intentName) || intentName.includes('Ask')) {
      const query = slots.query?.value || slots.Query?.value || slots.utterance?.value || '';

      if (query && ANTHROPIC_KEY) {
        try {
          const reply = await callClaudeBuddy(
            buildBuddySystemPrompt({ tools: [], botName: 'Max', botType: 'buddy', botDescription: 'You are answering via Amazon Alexa — keep responses concise and natural for speaking aloud. No markdown, no lists unless simple, no long paragraphs.' }),
            [],
            query,
            'en'
          );
          return res.json(alexaReply(reply.slice(0, 1200)));
        } catch (e) {
          return res.json(alexaReply("I ran into a problem. Try again in a moment."));
        }
      }

      // Fallback: bounce the query to Max AI even without a parsed slot
      const rawUtterance = body.request?.intent?.name || '';
      if (ANTHROPIC_KEY) {
        try {
          const reply = await callClaudeBuddy(
            buildBuddySystemPrompt({ tools: [], botName: 'Max', botType: 'buddy' }),
            [],
            rawUtterance || 'Say hello and ask what the user needs.',
            'en'
          );
          return res.json(alexaReply(reply.slice(0, 1200), "Anything else?", false));
        } catch (_) {}
      }

      return res.json(alexaReply(
        "I didn't quite catch that. You can ask me to order something, add it to your list, or just ask me a question.",
        "What would you like?",
        false
      ));
    }
  }

  return res.json(alexaReply("I'm not sure what you meant. Try asking me to order something or answer a question."));
});

// ── Alexa Skill Interaction Model — paste this into the Alexa Developer Console ─
app.get('/alexa-skill-model.json', (req, res) => {
  res.json({
    interactionModel: {
      languageModel: {
        invocationName: "max",
        intents: [
          {
            name: "OrderIntent",
            slots: [{ name: "item", type: "AMAZON.SearchQuery" }],
            samples: [
              "order {item}",
              "order me {item}",
              "buy {item}",
              "buy me {item}",
              "get {item}",
              "get me {item}",
              "I need {item}",
              "can you order {item}",
              "order {item} from Amazon",
              "find {item} on Amazon",
              "search for {item}",
              "look up {item}",
              "I want to order {item}",
              "add {item} to my cart",
            ],
          },
          {
            name: "AddToListIntent",
            slots: [{ name: "item", type: "AMAZON.SearchQuery" }],
            samples: [
              "add {item} to my list",
              "add {item} to my shopping list",
              "put {item} on my list",
              "remember to get {item}",
              "remind me to buy {item}",
            ],
          },
          {
            name: "AskMaxIntent",
            slots: [{ name: "query", type: "AMAZON.SearchQuery" }],
            samples: [
              "{query}",
              "ask {query}",
              "what is {query}",
              "tell me {query}",
              "help me with {query}",
              "I need help with {query}",
            ],
          },
          { name: "AMAZON.StopIntent",   samples: [] },
          { name: "AMAZON.CancelIntent", samples: [] },
          { name: "AMAZON.HelpIntent",   samples: [] },
          { name: "AMAZON.FallbackIntent", samples: [] },
        ],
        types: [],
      },
    },
  });
});

// ── Public purchase page — /buy ───────────────────────────────────────────────
app.get('/buy', (req, res) => {
  const origin   = APP_URL || `${req.protocol}://${req.get('host')}`;
  const sqAppId  = SQUARE_APP_ID  || '';
  const sqLocId  = SQUARE_LOC_ID  || '';
  const sqEnv    = (process.env.SQUARE_ENVIRONMENT || 'production') === 'sandbox' ? 'sandbox' : 'production';
  const hasSquare = !!(sqAppId && sqLocId);

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Get Max — Your Own AI Assistant</title>
${hasSquare ? `<script src="https://web.squarecdn.com/v1/square.js"></script>` : ''}
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f3f4f6;min-height:100vh;padding:28px 16px}
  .wrap{max-width:500px;margin:0 auto}
  .hero{text-align:center;margin-bottom:24px}
  .hero h1{font-size:26px;font-weight:800;color:#111827;margin-bottom:6px}
  .hero p{font-size:14px;color:#6b7280;line-height:1.6;max-width:360px;margin:0 auto}
  .card{background:#fff;border-radius:20px;box-shadow:0 4px 24px rgba(0,0,0,.08);padding:28px 24px;margin-bottom:16px}
  .card h2{font-size:15px;font-weight:700;color:#111827;margin-bottom:16px}
  label{display:block;font-size:12px;font-weight:700;color:#374151;margin-bottom:4px;margin-top:14px}
  label:first-of-type{margin-top:0}
  input,select,textarea{width:100%;border:1.5px solid #e5e7eb;border-radius:10px;padding:10px 14px;font-size:14px;color:#111827;outline:none;font-family:inherit;transition:border-color .15s;background:#fafafa}
  input:focus,select:focus,textarea:focus{border-color:#7c3aed;background:#fff}
  textarea{resize:vertical;min-height:72px}
  /* Afterpay badge */
  .afterpay-badge{background:#b2fce4;border-radius:12px;padding:14px 16px;margin-top:20px;display:flex;align-items:center;gap:12px}
  .afterpay-badge .ap-logo{font-size:20px;flex-shrink:0}
  .afterpay-badge .ap-text{flex:1}
  .afterpay-badge .ap-title{font-size:13px;font-weight:800;color:#0d2b1d}
  .afterpay-badge .ap-sub{font-size:11.5px;color:#1a5236;margin-top:2px}
  .installments{display:flex;gap:8px;margin-top:10px}
  .inst{flex:1;background:#f5f3ff;border-radius:10px;padding:10px 8px;text-align:center}
  .inst .amt{font-size:15px;font-weight:800;color:#7c3aed}
  .inst .lbl{font-size:10px;color:#6b7280;margin-top:2px}
  /* Payment section */
  .pay-tabs{display:flex;gap:8px;margin-bottom:16px}
  .pay-tab{flex:1;padding:10px;border:2px solid #e5e7eb;border-radius:12px;background:#fff;cursor:pointer;font-size:13px;font-weight:600;color:#6b7280;transition:all .15s;text-align:center}
  .pay-tab.active{border-color:#7c3aed;color:#7c3aed;background:#f5f3ff}
  #afterpay-section,#card-section{display:none}
  #afterpay-section.show,#card-section.show{display:block}
  /* Square card iframe container */
  #card-container{min-height:90px;border:1.5px solid #e5e7eb;border-radius:10px;padding:12px;background:#fafafa}
  /* Afterpay button — Square renders into this div */
  #afterpay-button{min-height:48px;margin-top:4px}
  .pay-btn{margin-top:16px;width:100%;background:#7c3aed;color:#fff;border:none;border-radius:12px;padding:14px;font-size:15px;font-weight:700;cursor:pointer;transition:background .15s}
  .pay-btn:hover{background:#6d28d9}
  .pay-btn:disabled{background:#c4b5fd;cursor:default}
  .err{margin-top:10px;color:#dc2626;font-size:13px;display:none}
  /* Success */
  .success{background:#f0fdf4;border:1px solid #bbf7d0;border-radius:16px;padding:20px;text-align:center;display:none}
  .success h3{color:#15803d;font-size:17px;font-weight:800;margin-bottom:8px}
  .embed-box{background:#1e1b4b;color:#a5b4fc;border-radius:10px;padding:14px;font-size:11px;font-family:monospace;white-space:pre-wrap;word-break:break-all;text-align:left;margin:12px 0}
  .copy-btn{background:#7c3aed;color:#fff;border:none;border-radius:8px;padding:9px 20px;font-size:13px;font-weight:700;cursor:pointer}
  .note{font-size:12px;color:#6b7280;margin-top:12px;line-height:1.6}
  .divider{text-align:center;font-size:11px;color:#9ca3af;margin:12px 0;position:relative}
  .divider::before,.divider::after{content:'';position:absolute;top:50%;width:42%;height:1px;background:#e5e7eb}
  .divider::before{left:0}.divider::after{right:0}
</style>
</head>
<body>
<div class="wrap">
  <div class="hero">
    <div style="font-size:48px;margin-bottom:10px">🤖</div>
    <h1>Get Your Own Max</h1>
    <p>One-time setup. Works on any website, phone, or tablet. You own it — no monthly fees. Just Max, working for you.</p>
  </div>

  <div class="card" id="form-card">
    <h2>Tell us about yourself</h2>

    <label>Your Name</label>
    <input id="cName" placeholder="First and last name" required />

    <label>Email</label>
    <input id="cEmail" type="email" placeholder="you@example.com" required />

    <label>What should Max help with?</label>
    <textarea id="cDesc" placeholder="e.g. Help my 3rd grader with math homework. Be patient and fun."></textarea>

    <label>Bot Type</label>
    <select id="cType">
      <option value="personal">Personal Assistant</option>
      <option value="tutor">Tutor / Teacher</option>
      <option value="helper">Home Helper</option>
      <option value="custom">Something Else</option>
    </select>

    ${hasSquare ? `
    <!-- Afterpay installment preview -->
    <div class="afterpay-badge">
      <div class="ap-logo">🛍️</div>
      <div class="ap-text">
        <div class="ap-title">Pay with Afterpay — own Max today, pay over 6 weeks</div>
        <div class="ap-sub">You get Max immediately. We get paid upfront. You pay in 4 interest-free installments.</div>
      </div>
    </div>
    <div class="installments">
      <div class="inst"><div class="amt">$62.50</div><div class="lbl">Today</div></div>
      <div class="inst"><div class="amt">$62.50</div><div class="lbl">2 weeks</div></div>
      <div class="inst"><div class="amt">$62.50</div><div class="lbl">4 weeks</div></div>
      <div class="inst"><div class="amt">$62.50</div><div class="lbl">6 weeks</div></div>
    </div>

    <div style="margin-top:20px">
      <div class="pay-tabs">
        <button type="button" class="pay-tab active" id="tab-afterpay" onclick="switchTab('afterpay')">🛍️ Afterpay — 4×$62.50</button>
        <button type="button" class="pay-tab" id="tab-card" onclick="switchTab('card')">💳 Pay $250 now</button>
      </div>

      <div id="afterpay-section" class="show">
        <p style="font-size:12px;color:#6b7280;margin-bottom:10px">Click the button below — Afterpay handles the installments. You get Max right away.</p>
        <div id="afterpay-button"></div>
      </div>

      <div id="card-section">
        <div id="card-container"></div>
        <button class="pay-btn" id="card-pay-btn" onclick="payByCard()">Pay $250.00</button>
      </div>
    </div>
    ` : `
    <!-- No Square configured — form-only mode (manual invoicing) -->
    <div style="margin-top:20px;background:#fef9c3;border-radius:10px;padding:12px 14px;font-size:13px;color:#92400e">
      💡 <strong>Payment:</strong> Submit your info and we'll send you a payment link within a few minutes.
    </div>
    <div style="background:#f5f3ff;border-radius:12px;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;margin-top:12px">
      <span style="font-size:13px;color:#6b7280">One-time install</span>
      <span style="font-size:22px;font-weight:800;color:#7c3aed">$250</span>
    </div>
    <button class="pay-btn" id="manual-btn" onclick="submitManual()">Request My Bot →</button>
    `}

    <div class="err" id="err-msg"></div>
  </div>

  <div class="success" id="success-card">
    <div style="font-size:40px;margin-bottom:8px">🎉</div>
    <h3>Max is ready!</h3>
    <p style="font-size:13px;color:#374151;margin-bottom:4px">Paste this anywhere — any website, blog, or HTML page.</p>
    <div class="embed-box" id="embed-code"></div>
    <button class="copy-btn" onclick="copyEmbed()">📋 Copy Code</button>
    <p class="note">We also emailed this to you. Want Max to do something different? Reply anytime — $35 and it's reprogrammed. 😊</p>
  </div>
</div>

<script>
const ORIGIN = '${origin}';
const SQ_APP_ID = '${sqAppId}';
const SQ_LOC_ID = '${sqLocId}';
const HAS_SQUARE = ${hasSquare ? 'true' : 'false'};

let payments, cardMethod, afterpayMethod;

function showErr(msg) {
  const el = document.getElementById('err-msg');
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => el.style.display = 'none', 6000);
}

function getFormData() {
  return {
    customerName:  document.getElementById('cName').value.trim(),
    customerEmail: document.getElementById('cEmail').value.trim(),
    description:   document.getElementById('cDesc').value.trim(),
    botType:       document.getElementById('cType').value,
  };
}

function validateForm() {
  const d = getFormData();
  if (!d.customerName) { showErr('Please enter your name.'); return null; }
  if (!d.customerEmail || !d.customerEmail.includes('@')) { showErr('Please enter a valid email.'); return null; }
  return d;
}

async function finalize(token, formData) {
  try {
    const r = await fetch(ORIGIN + '/api/fleet/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, ...formData }),
    });
    const d = await r.json();
    if (!r.ok || !d.embedCode) throw new Error(d.error || 'Something went wrong');
    document.getElementById('embed-code').textContent = d.embedCode;
    document.getElementById('form-card').style.display = 'none';
    document.getElementById('success-card').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) {
    showErr(e.message);
  }
}

function switchTab(tab) {
  document.getElementById('tab-afterpay').classList.toggle('active', tab === 'afterpay');
  document.getElementById('tab-card').classList.toggle('active', tab === 'card');
  document.getElementById('afterpay-section').classList.toggle('show', tab === 'afterpay');
  document.getElementById('card-section').classList.toggle('show', tab === 'card');
}

async function payByCard() {
  const formData = validateForm();
  if (!formData) return;
  const btn = document.getElementById('card-pay-btn');
  btn.disabled = true; btn.textContent = 'Processing…';
  try {
    const result = await cardMethod.tokenize();
    if (result.status !== 'OK') throw new Error(result.errors?.[0]?.message || 'Card declined');
    await finalize(result.token, formData);
  } catch (e) {
    showErr(e.message);
  }
  btn.disabled = false; btn.textContent = 'Pay $250.00';
}

async function submitManual() {
  const formData = validateForm();
  if (!formData) return;
  const btn = document.getElementById('manual-btn');
  btn.disabled = true; btn.textContent = 'Sending…';
  try {
    // No Square — use fleet/create with unpaid flag (Shanon invoices manually)
    const r = await fetch(ORIGIN + '/api/fleet/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const d = await r.json();
    if (!r.ok || !d.embedCode) throw new Error(d.error || 'Something went wrong');
    document.getElementById('embed-code').textContent = d.embedCode;
    document.getElementById('form-card').style.display = 'none';
    document.getElementById('success-card').style.display = 'block';
  } catch (e) {
    showErr(e.message);
    btn.disabled = false; btn.textContent = 'Request My Bot →';
  }
}

function copyEmbed() {
  navigator.clipboard.writeText(document.getElementById('embed-code').textContent);
  event.target.textContent = '✅ Copied!';
  setTimeout(() => event.target.textContent = '📋 Copy Code', 2000);
}

async function initSquare() {
  if (!HAS_SQUARE || !window.Square) return;
  try {
    payments = window.Square.payments(SQ_APP_ID, SQ_LOC_ID);

    // ── Card payment ──────────────────────────────────────────────────────
    cardMethod = await payments.card({ style: { '.input-container': { borderRadius: '10px' } } });
    await cardMethod.attach('#card-container');

    // ── Afterpay/Clearpay ─────────────────────────────────────────────────
    const paymentRequest = payments.paymentRequest({
      countryCode:          'US',
      currencyCode:         'USD',
      requestBillingContact: true,
      total: { amount: '250.00', label: 'Max AI Assistant — one-time setup' },
      lineItems: [
        { amount: '250.00', label: 'Max AI Bot install + programming', pending: false }
      ],
    });

    // Afterpay needs a shippingaddresschanged handler even for digital goods
    paymentRequest.addEventListener('afterpay_shippingaddresschanged', async (event) => {
      await event.updateWith({
        shippingOptions: [{
          id: 'digital', label: 'Digital Delivery — Instant', amount: '0.00',
          taxLineItems: [{ amount: '0.00', label: 'Tax' }],
          total: { amount: '250.00', label: 'Total' },
        }],
      });
    });

    paymentRequest.addEventListener('afterpay_shippingoptionchanged', async (event) => {
      await event.updateWith({
        total: { amount: '250.00', label: 'Total' },
        shippingOptions: [{
          id: 'digital', label: 'Digital Delivery — Instant', amount: '0.00',
          taxLineItems: [{ amount: '0.00', label: 'Tax' }],
          total: { amount: '250.00', label: 'Total' },
        }],
      });
    });

    afterpayMethod = await payments.afterpayClearpay(paymentRequest);
    await afterpayMethod.attach('#afterpay-button');

    // Afterpay fires its own tokenize when the buyer completes the popup
    afterpayMethod.addEventListener('ontokenization', async (event) => {
      const { tokenResult } = event.detail;
      if (tokenResult.status !== 'OK') {
        showErr(tokenResult.errors?.[0]?.message || 'Afterpay payment not completed');
        return;
      }
      const formData = validateForm();
      if (!formData) return;
      await finalize(tokenResult.token, formData);
    });

  } catch (e) {
    console.error('Square init error:', e);
    // Fall back to showing the manual request button
    document.querySelector('.pay-tabs')?.remove();
    document.getElementById('afterpay-section')?.remove();
    document.getElementById('card-section')?.remove();
    const fallback = document.createElement('div');
    fallback.innerHTML = '<button class="pay-btn" onclick="submitManual()">Request My Bot →</button>';
    document.getElementById('form-card').appendChild(fallback);
  }
}

initSquare();
</script>
</body>
</html>`);
});

// ── Visitor IP check — cursor-follow fires only on first visit per IP ─────────
app.get('/api/visitor-check', (req, res) => {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  const isNew = !seenIPs.has(ip);
  if (isNew) seenIPs.add(ip);
  res.json({ isNew });
});

// ── Siri — "Hey Siri, ask Max..." ─────────────────────────────────────────────
// iOS Shortcut: Dictate Text → POST /api/siri → Speak Text response
app.post('/api/siri', async (req, res) => {
  const { message, client_id } = req.body;
  if (!message) return res.json({ message: "I didn't catch that — try again." });

  let session = { tools: [], botName: 'Max', botType: 'buddy', botDescription: '', history: [], lang: 'en' };

  if (client_id && botFleet.has(client_id)) {
    const bot = botFleet.get(client_id);
    session.tools = bot.config?.tools || [];
    session.botName = bot.config?.botName || 'Max';
    session.botType = bot.config?.botType || 'buddy';
    session.botDescription = bot.config?.botDescription || '';
    // Siri sessions are stateless (each call is fresh) — no persistent history needed
  }

  try {
    const systemPrompt = buildBuddySystemPrompt(session);
    const reply = await callClaudeBuddy(systemPrompt, [], message, 'en');
    // Strip markdown for Siri — she reads it aloud
    const spoken = reply
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/#{1,6}\s/g, '')
      .replace(/\n{2,}/g, '. ')
      .replace(/\n/g, ' ')
      .replace(/[😊😄👋✅😏🚗]/gu, '')
      .trim();
    res.json({ message: spoken });
  } catch (e) {
    console.error('Siri endpoint error:', e.message);
    res.json({ message: "Something went wrong on my end. Try again." });
  }
});

// ── Siri Setup Instructions Page ──────────────────────────────────────────────
app.get('/siri', (req, res) => {
  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hey Siri, Ask Max — Setup Guide</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f3f4f6;min-height:100vh;padding:32px 20px}
  .wrap{max-width:520px;margin:0 auto}
  h1{font-size:26px;font-weight:800;color:#111827;margin-bottom:6px}
  .sub{font-size:15px;color:#6b7280;margin-bottom:32px;line-height:1.6}
  .step{background:#fff;border-radius:16px;padding:20px 22px;margin-bottom:14px;box-shadow:0 2px 12px rgba(0,0,0,.06)}
  .step-num{display:inline-block;background:#7c3aed;color:#fff;border-radius:50%;width:28px;height:28px;line-height:28px;text-align:center;font-size:13px;font-weight:800;margin-right:10px;flex-shrink:0}
  .step-head{display:flex;align-items:center;font-size:15px;font-weight:700;color:#111827;margin-bottom:8px}
  .step-body{font-size:13.5px;color:#4b5563;line-height:1.7;padding-left:38px}
  .step-body code{background:#f3f4f6;border-radius:6px;padding:2px 7px;font-size:12px;font-family:ui-monospace,monospace;color:#7c3aed}
  .try{background:#f5f3ff;border-radius:14px;padding:18px 20px;margin-top:28px}
  .try h3{font-size:14px;font-weight:700;color:#7c3aed;margin-bottom:10px}
  .try ul{list-style:none;padding:0}
  .try li{font-size:13.5px;color:#374151;padding:5px 0;border-bottom:1px solid #ede9fe}
  .try li:last-child{border:none}
  .try li::before{content:"🗣️ ";margin-right:4px}
  .badge{display:inline-block;background:#ede9fe;color:#7c3aed;border-radius:8px;padding:3px 9px;font-size:11px;font-weight:700;margin-left:6px}
  .btn{display:block;margin-top:24px;background:#7c3aed;color:#fff;border-radius:12px;padding:14px;text-align:center;font-size:15px;font-weight:700;text-decoration:none}
  img.phone{display:block;width:48px;margin:0 auto 18px}
</style>
</head>
<body>
<div class="wrap">
  <div style="text-align:center;margin-bottom:24px">
    <div style="font-size:56px;margin-bottom:8px">🎙️</div>
    <h1>Hey Siri, Ask Max</h1>
    <p class="sub">5-minute setup. After this, say <em>"Hey Siri, ask Max…"</em> and Max answers — from any iPhone, AirPods, Apple Watch, or HomePod.</p>
  </div>

  <div class="step">
    <div class="step-head"><span class="step-num">1</span> Open the Shortcuts app on your iPhone</div>
    <div class="step-body">Tap <strong>+</strong> (top right) to create a new shortcut.<br>Tap <strong>Add Action</strong>.</div>
  </div>

  <div class="step">
    <div class="step-head"><span class="step-num">2</span> Add: Dictate Text</div>
    <div class="step-body">Search for <code>Dictate Text</code> and add it.<br>This is what catches what you say to Siri.</div>
  </div>

  <div class="step">
    <div class="step-head"><span class="step-num">3</span> Add: Get Contents of URL</div>
    <div class="step-body">
      Search for <code>Get Contents of URL</code> and add it.<br><br>
      Set it up:<br>
      • URL: <code>${origin}/api/siri</code><br>
      • Method: <code>POST</code><br>
      • Request Body: <code>JSON</code><br>
      • Add field: <code>message</code> → value: <em>Dictated Text</em> (tap and pick the variable)<br>
      • Add field (optional): <code>client_id</code> → value: <em>your bot's client ID</em>
    </div>
  </div>

  <div class="step">
    <div class="step-head"><span class="step-num">4</span> Add: Get Dictionary Value</div>
    <div class="step-body">
      Search for <code>Get Dictionary Value</code>.<br>
      Set Key to <code>message</code>, Input to <em>Contents of URL</em>.<br>
      This pulls Max's reply text out of the server response.
    </div>
  </div>

  <div class="step">
    <div class="step-head"><span class="step-num">5</span> Add: Speak Text</div>
    <div class="step-body">
      Search for <code>Speak Text</code> and add it.<br>
      Set the input to <em>Dictionary Value</em> from step 4.<br>
      Max's reply will be spoken aloud.
    </div>
  </div>

  <div class="step">
    <div class="step-head"><span class="step-num">6</span> Name it "Ask Max" and save</div>
    <div class="step-body">
      Tap the shortcut name at the top → type <strong>Ask Max</strong>.<br>
      Tap <strong>Done</strong>. That's it — Siri now knows the shortcut.<br><br>
      <strong>Now say:</strong> <em>"Hey Siri, Ask Max what the weather is today"</em>
    </div>
  </div>

  <div class="try">
    <h3>Things to try once it's set up:</h3>
    <ul>
      <li>"Hey Siri, Ask Max what the weather is"</li>
      <li>"Hey Siri, Ask Max to find me paper towels on Amazon"</li>
      <li>"Hey Siri, Ask Max to explain black holes like I'm 10"</li>
      <li>"Hey Siri, Ask Max to help me write an apology text"</li>
      <li>"Hey Siri, Ask Max what time it is in Tokyo"</li>
      <li>"Hey Siri, Ask Max for a quick pasta recipe"</li>
    </ul>
  </div>

  <p style="font-size:12px;color:#9ca3af;margin-top:20px;text-align:center">
    Works on iPhone · AirPods · Apple Watch · HomePod · Mac · CarPlay<br>
    Max lives on the server — your device is just the microphone and speaker.
  </p>
</div>
</body>
</html>`);
});

// ── Roaming — Max visits any device as a guest portal ─────────────────────────
// Any device loads /roam?id=CLIENT_ID — gets a full Max interface but no data is stored locally.
// Max phones home to Railway for its brain. The device is just a temporary portal.
app.get('/roam', (req, res) => {
  const clientId = req.query.id || '';
  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  const bot = clientId ? botFleet.get(clientId) : null;
  const botName = bot?.config?.botName || 'Max';
  const avatar  = bot?.config?.avatar || '';
  const color   = '#7c3aed';

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${botName} — Roaming Guest</title>
<meta name="description" content="${botName} is visiting this device. Ask anything.">
<style>
  :root{--brand:${color};--bg:#f3f4f6}
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{height:100%;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:var(--bg)}
  #app{display:flex;flex-direction:column;height:100%;max-width:480px;margin:0 auto;background:#fff;box-shadow:0 0 40px rgba(0,0,0,.08)}
  /* header */
  #hdr{background:var(--brand);color:#fff;padding:14px 16px 12px;display:flex;align-items:center;gap:12px;flex-shrink:0}
  #hdr .av{width:40px;height:40px;border-radius:50%;background:#fff2;border:2px solid rgba(255,255,255,.4);object-fit:cover;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:22px}
  #hdr .info{flex:1;min-width:0}
  #hdr .name{font-size:16px;font-weight:700}
  #hdr .status{font-size:11px;opacity:.75;display:flex;align-items:center;gap:5px}
  #hdr .dot{width:6px;height:6px;border-radius:50%;background:#4ade80;animation:pulse 2s infinite}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
  #hdr .roam-badge{background:rgba(255,255,255,.2);border-radius:8px;padding:3px 9px;font-size:10px;font-weight:700;letter-spacing:.5px}
  /* messages */
  #msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px}
  .msg{max-width:80%;padding:10px 14px;border-radius:16px;font-size:14px;line-height:1.55;animation:fadeIn .2s ease}
  @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  .bot{background:#f3f4f6;color:#111827;border-bottom-left-radius:4px;align-self:flex-start}
  .usr{background:var(--brand);color:#fff;border-bottom-right-radius:4px;align-self:flex-end}
  .typing{display:flex;gap:4px;padding:12px 16px;background:#f3f4f6;border-radius:16px;border-bottom-left-radius:4px;align-self:flex-start;width:56px}
  .typing span{width:7px;height:7px;border-radius:50%;background:#9ca3af;animation:bounce .9s infinite}
  .typing span:nth-child(2){animation-delay:.15s}
  .typing span:nth-child(3){animation-delay:.3s}
  @keyframes bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-8px)}}
  /* input */
  #foot{padding:10px 12px;border-top:1px solid #e5e7eb;display:flex;gap:8px;flex-shrink:0;padding-bottom:max(10px,env(safe-area-inset-bottom))}
  #inp{flex:1;border:1.5px solid #e5e7eb;border-radius:22px;padding:10px 16px;font-size:14px;color:#111827;outline:none;background:#fafafa;font-family:inherit}
  #inp:focus{border-color:var(--brand);background:#fff}
  #mic{width:40px;height:40px;border-radius:50%;background:#f3f4f6;border:none;cursor:pointer;font-size:18px;flex-shrink:0;transition:background .15s}
  #mic.on{background:var(--brand);color:#fff}
  #send{width:40px;height:40px;border-radius:50%;background:var(--brand);border:none;cursor:pointer;color:#fff;font-size:18px;flex-shrink:0;transition:background .15s}
  #send:disabled{background:#c4b5fd;cursor:default}
  /* roam info banner */
  .roam-info{background:#fef9c3;border:1px solid #fde68a;border-radius:10px;padding:10px 14px;font-size:11.5px;color:#92400e;display:flex;align-items:center;gap:8px;flex-shrink:0;margin:0 12px 8px}
  .roam-info a{color:#7c3aed;font-weight:700;text-decoration:none}
</style>
</head>
<body>
<div id="app">
  <div id="hdr">
    <div class="av">${avatar ? `<img src="${avatar}" style="width:100%;height:100%;border-radius:50%;object-fit:cover" alt="${botName}">` : '🤖'}</div>
    <div class="info">
      <div class="name">${botName}</div>
      <div class="status"><span class="dot"></span>Online · Home base: Railway</div>
    </div>
    <span class="roam-badge">📡 ROAMING</span>
  </div>

  <div class="roam-info">
    📡 ${botName} is visiting this device. No data stored here — all answers come from home base.
    <a href="${origin}/car${clientId ? `?id=${clientId}` : ''}">🚗 Car Mode</a>
  </div>

  <div id="msgs"></div>

  <div id="foot">
    <input id="inp" placeholder="Ask ${botName} anything…" autocomplete="off" />
    <button id="mic" title="Voice input">🎙️</button>
    <button id="send" title="Send">➤</button>
  </div>
</div>

<script>
const BASE   = '${origin}';
const CID    = '${clientId}';
const BNAME  = '${botName}';
let sessionId = null;
let isTyping  = false;
let recognizing = false;
let SRec = null;

const msgs = document.getElementById('msgs');
const inp  = document.getElementById('inp');
const sendBtn = document.getElementById('send');
const micBtn  = document.getElementById('mic');

function append(text, who) {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  d.textContent = text;
  msgs.appendChild(d);
  msgs.scrollTop = msgs.scrollHeight;
  return d;
}

function showTyping() {
  const d = document.createElement('div');
  d.className = 'typing';
  d.id = 'typing';
  d.innerHTML = '<span></span><span></span><span></span>';
  msgs.appendChild(d);
  msgs.scrollTop = msgs.scrollHeight;
}

function hideTyping() {
  const t = document.getElementById('typing');
  if (t) t.remove();
}

async function startSession() {
  try {
    const r = await fetch(BASE + '/api/intake/chat/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'roam', client_id: CID || undefined })
    });
    const d = await r.json();
    sessionId = d.session_id;
    append(d.message, 'bot');
  } catch (_) {
    append('Hi! I am ' + BNAME + '. Ask me anything!', 'bot');
  }
}

async function send(text) {
  if (!text.trim() || isTyping) return;
  isTyping = true;
  sendBtn.disabled = true;
  inp.value = '';
  append(text, 'usr');
  showTyping();
  try {
    const r = await fetch(BASE + '/api/intake/chat/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId, message: text })
    });
    const d = await r.json();
    hideTyping();
    append(d.message, 'bot');
  } catch (_) {
    hideTyping();
    append('Connection dropped — try again.', 'bot');
  }
  isTyping = false;
  sendBtn.disabled = false;
  inp.focus();
}

sendBtn.onclick = () => send(inp.value.trim());
inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(inp.value.trim()); }});

// Voice
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  SRec = new SR();
  SRec.continuous = false;
  SRec.interimResults = false;
  SRec.onresult = e => {
    const t = e.results[0][0].transcript;
    send(t);
  };
  SRec.onend = () => { recognizing = false; micBtn.classList.remove('on'); };
  micBtn.onclick = () => {
    if (recognizing) { SRec.stop(); return; }
    SRec.start();
    recognizing = true;
    micBtn.classList.add('on');
  };
} else {
  micBtn.style.display = 'none';
}

startSession();
</script>
</body>
</html>`);
});

// ── Max companion intake — /meet-max ─────────────────────────────────────────

// Generate a unique owner key
function genOwnerKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let k = 'MAX-';
  for (let i = 0; i < 12; i++) {
    if (i === 4 || i === 8) k += '-';
    k += chars[Math.floor(Math.random() * chars.length)];
  }
  return k;
}

// Detect a color from natural language ("I love purple", "blue please", "#ff6600")
function extractColor(text) {
  const t = text.toLowerCase();
  const named = {
    red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e',
    teal: '#14b8a6', cyan: '#06b6d4', blue: '#3b82f6', indigo: '#6366f1',
    purple: '#7c3aed', violet: '#8b5cf6', pink: '#ec4899', rose: '#f43f5e',
    magenta: '#d946ef', gold: '#d97706', amber: '#f59e0b', emerald: '#10b981',
    sky: '#0ea5e9', navy: '#1e3a5f', maroon: '#7f1d1d', coral: '#f97316',
    mint: '#6ee7b7', lavender: '#c4b5fd', crimson: '#dc2626', black: '#1f2937',
    white: '#f9fafb', silver: '#94a3b8', gray: '#6b7280', grey: '#6b7280',
  };
  // Hex match
  const hex = text.match(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})/);
  if (hex) return hex[0];
  for (const [name, val] of Object.entries(named)) {
    if (t.includes(name)) return val;
  }
  return null;
}

// Max intake questions — conversational, not form-like
const MAX_INTAKE_STEPS = [
  { key: 'preferred_name', ask: "Hey — I'm Max. What should I call you?" },
  { key: 'occupation',     ask: (name) => `Nice to meet you, ${name}. What do you do? (work, business, whatever you're into)` },
  { key: 'location',       ask: "What city are you based in?" },
  { key: 'theme_color',    ask: "What's your favorite color? I'll make that mine too." },
  { key: 'household',      ask: "Who's in your world? Just you, or is there a partner, kids, family I should know about?" },
  { key: 'primary_use',    ask: "What's the one thing you'd want me to help with most?" },
  { key: 'core_memory',    ask: "Anything important I should always know about you?" },
];

// POST /api/max/intake/start — create a session, get first question
app.post('/api/max/intake/start', async (req, res) => {
  const sessionId = crypto.randomUUID();
  if (dbPool) {
    await dbPool.query(
      `INSERT INTO max_intake_sessions (session_id, step, answers) VALUES ($1, 0, '{}')`,
      [sessionId]
    ).catch(e => console.error('intake start:', e.message));
  }
  res.json({ session_id: sessionId, step: 0, question: MAX_INTAKE_STEPS[0].ask });
});

// POST /api/max/intake/message — process an answer, return next question or completion
app.post('/api/max/intake/message', async (req, res) => {
  const { session_id, answer } = req.body;
  if (!session_id || answer === undefined) return res.status(400).json({ error: 'session_id and answer required' });

  // Load session
  let step = 0, answers = {};
  if (dbPool) {
    const { rows } = await dbPool.query(
      'SELECT step, answers, done FROM max_intake_sessions WHERE session_id=$1', [session_id]
    ).catch(() => ({ rows: [] }));
    if (!rows[0]) return res.status(404).json({ error: 'session not found' });
    if (rows[0].done) return res.status(400).json({ error: 'intake already complete' });
    step    = rows[0].step;
    answers = rows[0].answers || {};
  }

  const currentStep = MAX_INTAKE_STEPS[step];
  if (!currentStep) return res.status(400).json({ error: 'invalid step' });

  // Store answer
  answers[currentStep.key] = answer.trim();

  // If this step was the color, extract and normalize it
  let themeColor = null;
  if (currentStep.key === 'theme_color') {
    themeColor = extractColor(answer) || '#7c3aed';
    answers.theme_color = themeColor;
  }

  const nextStep = step + 1;
  const done = nextStep >= MAX_INTAKE_STEPS.length;

  let ownerKey = null;

  if (done) {
    // Generate owner key and create companion record
    ownerKey = genOwnerKey();
    if (dbPool) {
      await dbPool.query(
        `INSERT INTO max_companions
           (owner_key, preferred_name, full_name, occupation, location, theme_color, household, primary_use, core_memory, intake_done)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE)`,
        [
          ownerKey,
          answers.preferred_name || null,
          answers.full_name || answers.preferred_name || null,
          answers.occupation || null,
          answers.location || null,
          answers.theme_color || '#7c3aed',
          answers.household || null,
          answers.primary_use || null,
          answers.core_memory || null,
        ]
      ).catch(e => console.error('companion create:', e.message));

      // Store each answer as a seeded memory
      for (const [cat, content] of Object.entries(answers)) {
        if (content && cat !== 'theme_color') {
          await dbPool.query(
            `INSERT INTO max_memories (owner_key, category, content, source) VALUES ($1,$2,$3,'intake')`,
            [ownerKey, cat, content]
          ).catch(() => {});
        }
      }

      await dbPool.query(
        `UPDATE max_intake_sessions SET step=$1, answers=$2, done=TRUE, owner_key=$3 WHERE session_id=$4`,
        [nextStep, JSON.stringify(answers), ownerKey, session_id]
      ).catch(e => console.error('intake finish:', e.message));
    }

    return res.json({
      done: true,
      owner_key: ownerKey,
      theme_color: answers.theme_color || '#7c3aed',
      preferred_name: answers.preferred_name,
      message: `Got it, ${answers.preferred_name}. I know what I need to know. Here's your key — keep it. It's how you bring me with you anywhere.`,
    });
  }

  // Not done — save progress and return next question
  if (dbPool) {
    await dbPool.query(
      `UPDATE max_intake_sessions SET step=$1, answers=$2 WHERE session_id=$3`,
      [nextStep, JSON.stringify(answers), session_id]
    ).catch(e => console.error('intake update:', e.message));
  }

  const nextQ = MAX_INTAKE_STEPS[nextStep];
  const question = typeof nextQ.ask === 'function' ? nextQ.ask(answers.preferred_name || 'you') : nextQ.ask;

  res.json({
    done: false,
    step: nextStep,
    question,
    theme_color: themeColor, // non-null only when color was just set — triggers live UI shift
  });
});

// GET /api/max/profile/:ownerKey — load a companion profile (fetch across devices)
app.get('/api/max/profile/:ownerKey', async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'db unavailable' });
  const { rows } = await dbPool.query(
    'SELECT * FROM max_companions WHERE owner_key=$1', [req.params.ownerKey]
  ).catch(() => ({ rows: [] }));
  if (!rows[0]) return res.status(404).json({ error: 'unknown key' });
  const mem = await dbPool.query(
    'SELECT category, content, created_at FROM max_memories WHERE owner_key=$1 ORDER BY created_at DESC LIMIT 100',
    [req.params.ownerKey]
  ).catch(() => ({ rows: [] }));
  res.json({ profile: rows[0], memories: mem.rows });
});

// ── Meet Max page — /meet-max ─────────────────────────────────────────────────
app.get('/meet-max', (_req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Meet Max</title>
<style>
  :root { --color: #7c3aed; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    min-height: 100dvh;
    background: #0a0a0a;
    color: #f0f0f0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    padding: 0 0 32px;
  }
  #avatar {
    width: 72px; height: 72px;
    border-radius: 50%;
    background: var(--color);
    display: flex; align-items: center; justify-content: center;
    font-size: 32px;
    margin: 48px auto 24px;
    box-shadow: 0 0 40px color-mix(in srgb, var(--color) 60%, transparent);
    transition: background 0.6s ease, box-shadow 0.6s ease;
    flex-shrink: 0;
  }
  #chat {
    width: 100%;
    max-width: 560px;
    flex: 1;
    overflow-y: auto;
    padding: 0 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .bubble {
    max-width: 82%;
    padding: 12px 16px;
    border-radius: 18px;
    line-height: 1.5;
    font-size: 15px;
    animation: fadeUp 0.25s ease;
  }
  @keyframes fadeUp {
    from { opacity:0; transform:translateY(8px); }
    to   { opacity:1; transform:translateY(0); }
  }
  .bot  { background: #1e1e1e; border: 1px solid #2a2a2a; align-self: flex-start; }
  .user { background: var(--color); align-self: flex-end; transition: background 0.6s ease; }
  .typing { align-self: flex-start; display:flex; gap:5px; align-items:center; padding: 14px 18px; background:#1e1e1e; border:1px solid #2a2a2a; border-radius:18px; }
  .dot { width:7px;height:7px;border-radius:50%;background:#555;animation:blink 1.2s infinite; }
  .dot:nth-child(2){animation-delay:.2s}
  .dot:nth-child(3){animation-delay:.4s}
  @keyframes blink { 0%,80%,100%{opacity:.3} 40%{opacity:1} }
  #input-row {
    width: 100%;
    max-width: 560px;
    display: flex;
    gap: 10px;
    padding: 0 20px;
    margin-top: 16px;
  }
  #inp {
    flex: 1;
    padding: 13px 18px;
    border-radius: 28px;
    border: 1px solid #2a2a2a;
    background: #141414;
    color: #f0f0f0;
    font-size: 15px;
    outline: none;
    transition: border-color 0.3s;
  }
  #inp:focus { border-color: var(--color); }
  #send {
    width: 48px; height: 48px;
    border-radius: 50%;
    border: none;
    background: var(--color);
    color: #fff;
    font-size: 20px;
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: background 0.6s ease, transform 0.1s;
    flex-shrink: 0;
  }
  #send:active { transform: scale(0.92); }
  #key-card {
    display: none;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    margin-top: 24px;
    padding: 24px 28px;
    background: #141414;
    border: 1px solid var(--color);
    border-radius: 20px;
    max-width: 360px;
    width: calc(100% - 40px);
    text-align: center;
    box-shadow: 0 0 40px color-mix(in srgb, var(--color) 25%, transparent);
    animation: fadeUp 0.4s ease;
  }
  #key-card h3 { font-size: 13px; letter-spacing: 0.1em; text-transform: uppercase; color: #888; }
  #key-display {
    font-size: 22px;
    font-family: 'Courier New', monospace;
    font-weight: 700;
    color: var(--color);
    letter-spacing: 0.08em;
    transition: color 0.6s ease;
  }
  #copy-btn {
    padding: 9px 22px;
    border-radius: 20px;
    border: 1px solid var(--color);
    background: transparent;
    color: var(--color);
    cursor: pointer;
    font-size: 14px;
    transition: background 0.2s, color 0.2s;
  }
  #copy-btn:hover { background: var(--color); color: #fff; }
  #key-note { font-size: 13px; color: #666; line-height: 1.5; }
</style>
</head>
<body>
<div id="avatar">🤖</div>
<div id="chat"></div>
<div id="key-card">
  <h3>Your Max Key</h3>
  <div id="key-display"></div>
  <button id="copy-btn" onclick="copyKey()">Copy Key</button>
  <p id="key-note">This key is you. Keep it somewhere safe — it's how Max knows you on any device.</p>
</div>
<div id="input-row">
  <input id="inp" placeholder="Type here…" autocomplete="off" />
  <button id="send">➤</button>
</div>
<script>
const chat    = document.getElementById('chat');
const inp     = document.getElementById('inp');
const sendBtn = document.getElementById('send');
const avatar  = document.getElementById('avatar');
const keyCard = document.getElementById('key-card');
const keyDisp = document.getElementById('key-display');
let sessionId = null;
let ownerKey  = null;
let done      = false;

function setColor(hex) {
  if (!hex) return;
  document.documentElement.style.setProperty('--color', hex);
}

function appendBubble(text, who) {
  const b = document.createElement('div');
  b.className = 'bubble ' + who;
  b.textContent = text;
  chat.appendChild(b);
  chat.scrollTop = chat.scrollHeight;
  return b;
}

function showTyping() {
  const t = document.createElement('div');
  t.className = 'typing';
  t.id = 'typing';
  t.innerHTML = '<div class="dot"></div><div class="dot"></div><div class="dot"></div>';
  chat.appendChild(t);
  chat.scrollTop = chat.scrollHeight;
}

function hideTyping() {
  document.getElementById('typing')?.remove();
}

async function start() {
  showTyping();
  const r = await fetch('/api/max/intake/start', { method:'POST', headers:{'Content-Type':'application/json'}, body:'{}' });
  const d = await r.json();
  hideTyping();
  sessionId = d.session_id;
  appendBubble(d.question, 'bot');
}

async function send(text) {
  if (!text || done || !sessionId) return;
  appendBubble(text, 'user');
  inp.value = '';
  sendBtn.disabled = true;
  showTyping();

  const r = await fetch('/api/max/intake/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, answer: text }),
  });
  const d = await r.json();
  hideTyping();
  sendBtn.disabled = false;

  // Live color shift when Max learns favorite color
  if (d.theme_color) setColor(d.theme_color);

  if (d.done) {
    done = true;
    ownerKey = d.owner_key;
    if (d.theme_color) setColor(d.theme_color);
    appendBubble(d.message, 'bot');
    inp.style.display = 'none';
    sendBtn.style.display = 'none';
    keyDisp.textContent = d.owner_key;
    keyCard.style.display = 'flex';
  } else {
    appendBubble(d.question, 'bot');
    inp.focus();
  }
}

function copyKey() {
  navigator.clipboard?.writeText(ownerKey).catch(() => {});
  const btn = document.getElementById('copy-btn');
  btn.textContent = 'Copied ✓';
  setTimeout(() => { btn.textContent = 'Copy Key'; }, 2000);
}

sendBtn.onclick = () => send(inp.value.trim());
inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(inp.value.trim()); });

start();
</script>
</body>
</html>`);
});

// ── Remote Installation Scheduling ────────────────────────────────────────────
const bookedSlots = new Map(); // key: 'YYYY-MM-DD-HH' → { name, email }

function getAvailableSlots() {
  const slots = [];
  const now = new Date();
  // Work in CST offset (UTC-6 standard / UTC-5 daylight)
  const cstOffset = -6 * 60; // conservative: always use CST
  const toCST = (d) => new Date(d.getTime() + (cstOffset + d.getTimezoneOffset()) * 60000);
  const cstNow = toCST(now);

  for (let d = 1; d <= 21; d++) {
    const candidate = new Date(now);
    candidate.setDate(candidate.getDate() + d);
    const cst = toCST(candidate);
    const dow = cst.getDay();
    if (dow === 0 || dow === 6) continue; // skip weekends

    const year  = cst.getFullYear();
    const month = String(cst.getMonth() + 1).padStart(2, '0');
    const day   = String(cst.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    // 10am–4pm CST, on the hour (7 slots)
    for (let h = 10; h <= 16; h++) {
      const key = `${dateStr}-${h}`;
      if (!bookedSlots.has(key)) {
        const ampm = h < 12 ? 'AM' : 'PM';
        const display = h <= 12 ? `${h}:00 ${ampm}` : `${h - 12}:00 ${ampm}`;
        slots.push({ key, date: dateStr, hour: h, display, label: display + ' CST' });
      }
    }
  }
  return slots;
}

app.get('/api/schedule/slots', (_req, res) => {
  res.json({ slots: getAvailableSlots() });
});

app.post('/api/schedule/book', async (req, res) => {
  const { name, email, phone, slot, plan, notes } = req.body || {};
  if (!name || !email || !slot) return res.status(400).json({ error: 'name, email, and slot are required' });
  if (bookedSlots.has(slot)) return res.status(409).json({ error: 'That slot was just taken — please pick another time.' });

  bookedSlots.set(slot, { name, email });

  const [year, month, day, hour] = slot.split('-');
  const h = parseInt(hour, 10);
  const ampm = h < 12 ? 'AM' : 'PM';
  const displayTime = (h <= 12 ? h : h - 12) + ':00 ' + ampm + ' CST';
  const displayDate = `${month}/${day}/${year}`;

  // SMS to owner
  const ownerSms = `📅 Max Install Booked!\nName: ${name}\nEmail: ${email}\nPhone: ${phone || 'not provided'}\nWhen: ${displayDate} at ${displayTime}\nPlan: ${plan || 'not specified'}\nNotes: ${notes || 'none'}`;
  sendSMS(OWNER_PHONE, ownerSms).catch(() => {});

  // Confirmation email to client
  if (SENDGRID_KEY) {
    const html = `
<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#f9f9f9;">
  <div style="background:#7c3aed;border-radius:8px 8px 0 0;padding:24px 28px;">
    <span style="font-size:18px;color:#e9d5ff;font-weight:300;">intake</span><span style="font-size:18px;color:#fff;font-weight:700;">AI</span>
  </div>
  <div style="background:#fff;border:1px solid #ede9fe;border-top:none;border-radius:0 0 8px 8px;padding:28px;">
    <h2 style="color:#1e1338;font-size:20px;margin:0 0 12px;">You're booked, ${name}.</h2>
    <p style="color:#6b5b9a;font-size:14px;line-height:1.6;margin:0 0 16px;">
      Your Max remote installation is confirmed for <strong style="color:#7c3aed;">${displayDate} at ${displayTime}</strong>.
    </p>
    <p style="color:#6b5b9a;font-size:14px;line-height:1.6;margin:0 0 16px;">
      We'll reach out to you at this email address before your session with a link to join. The setup typically takes 30–45 minutes and requires screen sharing access.
    </p>
    <p style="color:#6b5b9a;font-size:14px;margin:0 0 4px;">Questions?</p>
    <p style="font-size:14px;margin:0;"><a href="mailto:hello@myintakeai.com" style="color:#7c3aed;">hello@myintakeai.com</a> &nbsp;·&nbsp; <a href="tel:+15126768893" style="color:#7c3aed;">(512) 676-8893</a></p>
  </div>
</div>`;
    sendHtmlEmail(email, `Max Installation — ${displayDate} at ${displayTime}`, html,
      `Hi ${name},\n\nYour Max remote installation is confirmed for ${displayDate} at ${displayTime} CST.\n\nWe'll reach out before your session with a join link.\n\nQuestions? hello@myintakeai.com or (512) 676-8893\n\n— IntakeAI Team`
    ).catch(() => {});
  }

  res.json({ success: true, displayDate, displayTime });
});

// ── Email capture page (for callers who couldn't give email by voice) ─────────
app.get('/email-capture', (req, res) => {
  const phone = decodeURIComponent(req.query.p || '');
  const name  = decodeURIComponent(req.query.n || 'there');
  res.type('text/html').send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Add Your Email — IntakeAI</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Helvetica Neue',Arial,sans-serif;background:#f0ecff;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
  .card{background:#fff;border-radius:12px;padding:40px 32px;max-width:420px;width:100%;box-shadow:0 4px 24px rgba(124,58,237,.12)}
  .logo{font-size:22px;font-family:Georgia,serif;color:#1e1338;margin-bottom:28px}
  .logo span{color:#7c3aed;font-weight:700}
  h1{font-family:Georgia,serif;font-size:22px;color:#1e1338;font-weight:400;margin-bottom:10px;line-height:1.3}
  p{font-size:14px;color:#6b5b9a;margin-bottom:24px;line-height:1.6}
  label{display:block;font-size:12px;color:#6b5b9a;letter-spacing:.5px;text-transform:uppercase;margin-bottom:6px}
  input{width:100%;padding:12px 14px;border:1.5px solid #e5e7eb;border-radius:7px;font-size:15px;outline:none;transition:border .15s}
  input:focus{border-color:#7c3aed}
  button{width:100%;margin-top:16px;background:#7c3aed;color:#fff;border:none;border-radius:7px;padding:13px;font-size:15px;font-weight:600;cursor:pointer}
  button:hover{background:#6d28d9}
  .success{text-align:center;padding:20px 0;color:#1e1338;font-family:Georgia,serif;font-size:18px;display:none}
  .err{color:#dc2626;font-size:13px;margin-top:8px;display:none}
</style>
</head>
<body>
<div class="card">
  <div class="logo">intake<span>AI</span></div>
  <h1>Hi ${name} — add your email address</h1>
  <p>We had trouble capturing your email during the call. Enter it below and we'll add it to your file so an attorney can follow up with you.</p>
  <form id="f">
    <label>Your email address</label>
    <input type="email" id="email" placeholder="you@example.com" required autocomplete="email">
    <div class="err" id="err"></div>
    <button type="submit">Submit →</button>
  </form>
  <div class="success" id="ok">✓ Got it! An attorney will be in touch soon.</div>
</div>
<script>
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.textContent = 'Sending…'; btn.disabled = true;
  const err = document.getElementById('err');
  err.style.display = 'none';
  try {
    const r = await fetch('/api/email-capture', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ phone: ${JSON.stringify(phone)}, name: ${JSON.stringify(name)}, email: document.getElementById('email').value })
    });
    if (!r.ok) throw new Error('Server error');
    document.getElementById('f').style.display = 'none';
    document.getElementById('ok').style.display = 'block';
  } catch {
    err.textContent = 'Something went wrong — please try again.';
    err.style.display = 'block';
    btn.textContent = 'Submit →'; btn.disabled = false;
  }
});
</script>
</body>
</html>`);
});

app.post('/api/email-capture', async (req, res) => {
  const { phone = '', name = 'a caller', email = '' } = req.body || {};
  if (!email || !email.includes('@')) return res.status(400).json({ error: 'Invalid email' });
  console.log(`Email capture: ${name} (${phone}) → ${email}`);
  const body = `📧 Email captured via link\nName: ${name}\nPhone: ${phone}\nEmail: ${email}`;
  sendSMS(OWNER_PHONE, body).catch(console.error);
  sendHtmlEmail(NOTIFY_EMAIL, `IntakeAI — Email Captured for ${name}`,
    `<p><strong>Name:</strong> ${name}</p><p><strong>Phone:</strong> ${phone}</p><p><strong>Email:</strong> ${email}</p>`,
    body
  ).catch(console.error);
  res.json({ success: true });
});

// ── Support contact info ──────────────────────────────────────────────────────
// Set SUPPORT_EMAIL and SUPPORT_PHONE in Railway environment variables.
// These are served publicly to the pricing page and contact form.
app.get('/api/support', (_req, res) => {
  res.json({
    email:   SUPPORT_EMAIL,
    phone:   SUPPORT_PHONE,
    hours:   'Monday – Friday, 9 AM – 6 PM CT',
    chat:    APP_URL,
    message: 'For custom plans, billing questions, or technical support — reach us at any of the above.',
  });
});

// POST /api/contact/custom-plan — captures a custom plan inquiry from the pricing page
app.post('/api/contact/custom-plan', async (req, res) => {
  const { name = '', email = '', phone = '', firm_name = '', attorney_count = '', message = '' } = req.body || {};
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });

  const subject  = `IntakeAI Custom Plan Inquiry — ${firm_name || name}`;
  const bodyText = [
    `Name:          ${name}`,
    `Email:         ${email}`,
    `Phone:         ${phone || '(not provided)'}`,
    `Firm:          ${firm_name || '(not provided)'}`,
    `Attorney count: ${attorney_count || '(not provided)'}`,
    `Message:\n${message || '(none)'}`,
  ].join('\n');
  const bodyHtml = `
    <div style="font-family:-apple-system,sans-serif;max-width:520px">
      <h2 style="color:#7c3aed">Custom Plan Inquiry</h2>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:6px 0;color:#6b7280;width:140px">Name</td><td style="padding:6px 0;font-weight:600">${name}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Email</td><td style="padding:6px 0">${email}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Phone</td><td style="padding:6px 0">${phone || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Firm</td><td style="padding:6px 0">${firm_name || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Attorneys</td><td style="padding:6px 0">${attorney_count || '—'}</td></tr>
      </table>
      ${message ? `<p style="margin-top:16px;color:#374151"><strong>Message:</strong><br>${message.replace(/\n/g, '<br>')}</p>` : ''}
    </div>`;

  try {
    await Promise.all([
      sendHtmlEmail(NOTIFY_EMAIL, subject, bodyHtml, bodyText),
      sendHtmlEmail(SUPPORT_EMAIL, subject, bodyHtml, bodyText),
      OWNER_PHONE ? sendSMS(OWNER_PHONE, `📋 Custom plan inquiry\nFrom: ${name}\nFirm: ${firm_name || '—'}\nAttorneys: ${attorney_count || '?'}\nEmail: ${email}`) : Promise.resolve(),
    ]);
    res.json({ success: true, message: `Thanks ${name}! We'll be in touch at ${email} within one business day.` });
  } catch (e) {
    console.error('custom-plan inquiry error:', e.message);
    // Don't fail the user if email delivery fails — log it and confirm anyway
    res.json({ success: true, message: `Thanks ${name}! We've received your inquiry and will be in touch shortly.` });
  }
});

// ── Self-serve widget signup ──────────────────────────────────────────────────
// POST /api/widget-signup  — called from /get-widget page
// Creates a starter account, returns Square checkout URL for the $99 setup fee
app.post('/api/widget-signup', async (req, res) => {
  const {
    businessName, contactName, email, phone = '',
    website = '', businessType = 'other', formSubject = 'matter',
    businessOpen = '09:00', businessClose = '17:00',
    timezone = 'America/New_York', calendarEnabled = true,
  } = req.body || {};

  if (!businessName || !businessName.trim()) return res.status(400).json({ error: 'Business name is required' });
  if (!email       || !email.trim())        return res.status(400).json({ error: 'Email address is required' });

  const APP         = process.env.APP_URL || 'https://www.myintakeai.com';
  const token       = generateToken(16);
  const attyToken   = generateToken(16);
  const resetToken  = generateToken();
  const resetExpires = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

  if (dbPool) {
    try {
      await dbPool.query(
        `INSERT INTO intakeai_clients
         (client_token, plan, firm_name, website, attorney_name, attorney_email, attorney_phone,
          timezone, business_open, business_close, form_subject, calendar_enabled)
         VALUES ($1,'starter',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [token, businessName.trim(), website.trim(),
         (contactName || businessName).trim(), email.trim(), phone.trim(),
         timezone, businessOpen, businessClose, formSubject.trim() || 'matter', !!calendarEnabled]
      );
      await dbPool.query(
        `INSERT INTO intakeai_attorneys (attorney_token, client_token, name, phone, email, role, rotation_order)
         VALUES ($1,$2,$3,$4,$5,'associate',0)`,
        [attyToken, token, (contactName || businessName).trim(), phone.trim(), email.trim()]
      );
      await dbPool.query(
        `INSERT INTO intakeai_attorney_accounts (attorney_token, reset_token, reset_expires)
         VALUES ($1,$2,$3) ON CONFLICT (attorney_token) DO UPDATE SET reset_token=$2, reset_expires=$3`,
        [attyToken, resetToken, resetExpires]
      );
    } catch (e) {
      console.error('[widget-signup] DB error:', e.message);
      return res.status(500).json({ error: 'Account creation failed. Please try again.' });
    }
  }

  // Square $99 setup checkout
  let checkoutUrl = null;
  if (USE_SQUARE && SQUARE_TOKEN && SQUARE_LOC_ID) {
    try {
      const result = await squarePost('/online-checkout/payment-links', {
        idempotency_key: `widget-signup-${token}`,
        checkout_options: {
          redirect_url: `${APP}/get-widget?checkout=success&token=${token}`,
          ask_for_shipping_address: false,
        },
        quick_pay: {
          name:        `IntakeAI Lead Capture Widget — Setup for ${businessName.trim()}`,
          price_money: { amount: 9900, currency: 'USD' },
          location_id: SQUARE_LOC_ID,
        },
      });
      checkoutUrl = result.payment_link?.url || null;
      const widgetOrderId = result.payment_link?.order_id;
      if (widgetOrderId && dbPool) {
        dbPool.query(`UPDATE intakeai_clients SET square_pending_order_id=$1 WHERE client_token=$2`, [widgetOrderId, token]).catch(e => console.error('[widget-signup] order_id save error:', e.message));
      }
    } catch (e) {
      console.error('[widget-signup] Square checkout error:', e.message);
    }
  }

  const setupUrl  = `${APP}/attorney/set-password?token=${resetToken}`;
  const embedCode = `<iframe\n  src="${APP}/intake-form?token=${token}"\n  width="100%"\n  height="520"\n  frameborder="0"\n  style="border:0;border-radius:12px"\n></iframe>`;

  // Send welcome email (fire-and-forget)
  sendHtmlEmail(
    email.trim(),
    `Welcome to IntakeAI — your widget is ready`,
    `<div style="font-family:-apple-system,sans-serif;max-width:520px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
      <div style="background:#7c3aed;padding:28px 32px">
        <p style="color:#fff;font-size:1.25rem;font-weight:800;margin:0">Welcome to IntakeAI</p>
        <p style="color:rgba(255,255,255,.8);font-size:.875rem;margin:6px 0 0">Your lead capture widget is ready to go</p>
      </div>
      <div style="padding:28px 32px">
        <p style="color:#374151;font-size:.9rem;line-height:1.6;margin:0 0 16px">Hi ${escapeHtml((contactName || businessName).trim())},</p>
        <p style="color:#374151;font-size:.9rem;line-height:1.6;margin:0 0 24px">Your IntakeAI widget account has been created for <strong>${escapeHtml(businessName.trim())}</strong>. Complete your setup in two quick steps:</p>
        <div style="background:#f9fafb;border-radius:12px;padding:20px;margin-bottom:24px">
          <p style="color:#111827;font-size:.85rem;font-weight:700;margin:0 0 6px">Step 1 — Create your password</p>
          <p style="color:#6b7280;font-size:.8rem;margin:0 0 12px">This gives you access to your lead dashboard and widget settings.</p>
          <a href="${setupUrl}" style="display:inline-block;background:#7c3aed;color:#fff;font-size:.85rem;font-weight:700;padding:10px 20px;border-radius:9px;text-decoration:none">Create My Password &rarr;</a>
        </div>
        <div style="background:#f9fafb;border-radius:12px;padding:20px;margin-bottom:24px">
          <p style="color:#111827;font-size:.85rem;font-weight:700;margin:0 0 6px">Step 2 — Add this code to your website</p>
          <p style="color:#6b7280;font-size:.8rem;margin:0 0 10px">Paste this before the <code style="background:#e5e7eb;padding:1px 5px;border-radius:4px;font-size:.75rem">&lt;/body&gt;</code> tag:</p>
          <div style="background:#111827;border-radius:8px;padding:12px 14px;overflow-x:auto">
            <code style="color:#4ade80;font-size:.72rem;word-break:break-all;line-height:1.6">&lt;iframe src="${APP}/intake-form?token=${token}" width="100%" height="520" frameborder="0" style="border:0;border-radius:12px"&gt;&lt;/iframe&gt;</code>
          </div>
        </div>
        <p style="color:#6b7280;font-size:.8rem;line-height:1.5;margin:0">Questions? Email us at <a href="mailto:hello@myintakeai.com" style="color:#7c3aed">hello@myintakeai.com</a> or call <a href="tel:+15126768893" style="color:#7c3aed">(512) 676-8893</a>.</p>
      </div>
      <div style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb">
        <p style="color:#9ca3af;font-size:.7rem;margin:0">IntakeAI &mdash; myintakeai.com &mdash; Powering lead capture for businesses of every kind</p>
      </div>
    </div>`,
    `Welcome to IntakeAI!\n\nYour widget account is ready.\n\nStep 1 - Create your password:\n${setupUrl}\n\nStep 2 - Add this to your website:\n<iframe src="${APP}/intake-form?token=${token}" width="100%" height="520" frameborder="0" style="border:0;border-radius:12px"></iframe>\n\nQuestions? Email hello@myintakeai.com or call (512) 676-8893.`
  ).catch(e => console.error('[widget-signup] Welcome email error:', e.message));

  res.json({ ok: true, client_token: token, checkout_url: checkoutUrl, setup_url: setupUrl, embed_code: embedCode });
});

// POST /api/widget-activate  — called by /get-widget on checkout=success
// Marks the account active and triggers the $19.99/month Square subscription
app.post('/api/widget-activate', async (req, res) => {
  const { client_token } = req.body || {};
  if (!client_token) return res.status(400).json({ error: 'Missing client_token' });

  let clientRow = null;
  if (dbPool) {
    try {
      const { rows } = await dbPool.query(
        `SELECT firm_name, attorney_email, attorney_name, subscription_status, square_pending_order_id FROM intakeai_clients WHERE client_token=$1 LIMIT 1`,
        [client_token]
      );
      clientRow = rows[0] || null;
    } catch (e) { console.error('[widget-activate] DB error:', e.message); }
  }

  if (!clientRow) return res.status(404).json({ error: 'Account not found' });

  // If already active, return success immediately
  if (clientRow.subscription_status === 'active') return res.json({ ok: true, already_active: true });

  // Verify Square payment before activating
  if (USE_SQUARE && SQUARE_TOKEN) {
    const orderId = clientRow.square_pending_order_id;
    if (!orderId) return res.status(402).json({ error: 'payment_unverifiable' });
    try {
      const { order } = await squareGet(`/orders/${orderId}`);
      if (!order || order.state !== 'COMPLETED') return res.status(402).json({ error: 'payment_pending' });
    } catch (e) {
      console.error('[widget-activate] Square order check error:', e.message);
      return res.status(502).json({ error: 'payment_check_failed' });
    }
  }

  if (dbPool) {
    try {
      // Mark account active
      await dbPool.query(
        `UPDATE intakeai_clients SET plan='starter', subscription_status='active', plan_activated_at=NOW() WHERE client_token=$1`,
        [client_token]
      );
    } catch (e) { console.error('[widget-activate] DB error:', e.message); }
  }

  // Create $19.99/month Square subscription if credentials available
  let subId = null;
  if (USE_SQUARE && SQUARE_TOKEN && SQUARE_LOC_ID && clientRow) {
    try {
      // Ensure the monthly subscription plan exists
      await ensureSquarePlans();
      const planId = PLAN_SQUARE_IDS['starter'];

      if (planId) {
        // Create or find Square customer
        const custRes = await squarePost('/customers', {
          idempotency_key: `widget-cust-${client_token}`,
          given_name: clientRow.attorney_name || clientRow.firm_name || '',
          email_address: clientRow.attorney_email || '',
          reference_id: client_token,
        });
        const customerId = custRes.customer?.id;

        if (customerId) {
          const subRes = await squarePost('/subscriptions', {
            idempotency_key: `widget-sub-${client_token}`,
            location_id: SQUARE_LOC_ID,
            plan_variation_id: planId,
            customer_id: customerId,
            start_date: new Date().toISOString().slice(0, 10),
          });
          subId = subRes.subscription?.id || null;
          console.log(`[widget-activate] Subscription created: ${subId} for ${client_token}`);
        }
      }
    } catch (e) {
      console.error('[widget-activate] Square subscription error:', e.message);
    }
  }

  // Notify admin of new paid signup
  const APP = process.env.APP_URL || 'https://www.myintakeai.com';
  sendNotification(
    'hello@myintakeai.com',
    `New widget signup: ${clientRow?.firm_name || client_token}`,
    `New paid widget signup!\n\nBusiness: ${clientRow?.firm_name || '?'}\nEmail: ${clientRow?.attorney_email || '?'}\nToken: ${client_token}\nSubscription ID: ${subId || 'pending manual setup'}\n\nDashboard: ${APP}/attorney/dashboard`
  ).catch(() => {});

  res.json({ ok: true, subscription_id: subId });
});

// POST /api/pro-activate — called by OnboardingPage on checkout=success for pro/elite
// Verifies payment with Square before marking the account active
app.post('/api/pro-activate', async (req, res) => {
  const { client_token, plan } = req.body || {};
  if (!client_token) return res.status(400).json({ error: 'Missing client_token' });

  const APP = process.env.APP_URL || 'https://www.myintakeai.com';
  let clientRow = null;

  if (dbPool) {
    try {
      const { rows } = await dbPool.query(
        `SELECT firm_name, attorney_email, attorney_name, plan,
                square_pending_order_id, square_subscription_id, subscription_status
         FROM intakeai_clients WHERE client_token=$1 LIMIT 1`,
        [client_token]
      );
      clientRow = rows[0] || null;
      if (!clientRow) return res.status(404).json({ error: 'Account not found' });

      // If already active (webhook beat us here) — just return ok
      if (clientRow.subscription_status === 'active') {
        return res.json({ ok: true, already_active: true });
      }

      // ── Square payment verification ──────────────────────────────────────────
      // If Square is configured, verify the pending order is COMPLETED before activating.
      // Skip verification only when Square isn't in use (Stripe path) or no order recorded.
      if (USE_SQUARE && SQUARE_TOKEN) {
        const orderId = clientRow.square_pending_order_id;
        if (orderId) {
          try {
            const { order } = await squareGet(`/orders/${orderId}`);
            const state = order?.state;
            console.log(`[pro-activate] Square order ${orderId} state: ${state}`);
            if (state !== 'COMPLETED') {
              // Payment not yet confirmed — return 402 so frontend can show a "verifying" state
              return res.status(402).json({
                error:  'payment_pending',
                message: 'Payment is still being processed. Please wait a moment and try again.',
              });
            }
          } catch (e) {
            // If we can't reach Square to verify, fail closed
            console.error('[pro-activate] Square order verify error:', e.message);
            return res.status(502).json({ error: 'Could not verify payment with Square. Please contact support.' });
          }
        } else {
          // No order recorded — Square is configured but we have no order to check.
          // This shouldn't happen in normal flow; block and log.
          console.warn(`[pro-activate] No square_pending_order_id for client_token=${client_token}`);
          return res.status(402).json({ error: 'payment_unverifiable', message: 'Payment record not found. Please contact support.' });
        }
      }
      // ────────────────────────────────────────────────────────────────────────

      // Payment confirmed — activate
      await dbPool.query(
        `UPDATE intakeai_clients SET subscription_status='active', plan_activated_at=NOW() WHERE client_token=$1`,
        [client_token]
      );
      await dbPool.query(
        `UPDATE intakeai_clients SET plan=$1 WHERE client_token=$2 AND plan NOT IN ('elite','enterprise')`,
        [plan || 'pro', client_token]
      );
    } catch (e) { console.error('[pro-activate] DB error:', e.message); return res.status(500).json({ error: 'Server error' }); }
  }

  const planLabel = plan === 'elite' ? 'Elite' : 'Pro';
  const planPrice = plan === 'elite' ? '$499/month' : '$299/month';

  // Send confirmation email to primary attorney
  if (clientRow?.attorney_email) {
    const html = `<div style="font-family:-apple-system,sans-serif;max-width:520px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)">
  <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:28px 32px">
    <div style="color:rgba(255,255,255,.8);font-size:12px;font-weight:600">⚖️ INTAKEAI</div>
    <h2 style="color:#fff;margin:8px 0 4px;font-size:22px">Your IntakeAI ${planLabel} account is active!</h2>
    <p style="color:rgba(255,255,255,.8);margin:0;font-size:14px">${clientRow.firm_name || 'Your firm'}</p>
  </div>
  <div style="padding:28px 32px">
    <p style="font-size:15px;color:#111827;font-weight:600">Welcome to IntakeAI ${planLabel}, ${clientRow.attorney_name || 'there'}!</p>
    <p style="color:#374151;font-size:14px;line-height:1.6">Your payment is confirmed and your account is live. Here's what happens next:</p>
    <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:20px;margin:20px 0">
      <p style="margin:0 0 10px;font-size:14px;font-weight:600;color:#5b21b6">What we're setting up for you:</p>
      <p style="margin:4px 0;font-size:13px;color:#374151">✓ A dedicated IntakeAI phone number provisioned to your firm</p>
      <p style="margin:4px 0;font-size:13px;color:#374151">✓ Rachel — your AI receptionist — configured with your practice areas</p>
      <p style="margin:4px 0;font-size:13px;color:#374151">✓ Bilingual intake (English + Spanish) out of the box</p>
      <p style="margin:4px 0;font-size:13px;color:#374151">✓ 24/7 after-hours answering, qualifying, and alerting</p>
    </div>
    <p style="color:#374151;font-size:14px;line-height:1.6">Our team will be in touch within <strong>one business day</strong> with your dedicated IntakeAI phone number and forwarding instructions. No technical setup required on your end.</p>
    <div style="margin:24px 0;text-align:center">
      <a href="${APP}/attorney/dashboard" style="display:inline-block;background:#7c3aed;color:white;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px">Open My Dashboard →</a>
    </div>
    <hr style="border:none;border-top:1px solid #f3f4f6;margin:20px 0">
    <p style="font-size:12px;color:#9ca3af">Plan: IntakeAI ${planLabel} — ${planPrice} · Questions? Reply to this email or contact <a href="mailto:support@myintakeai.com" style="color:#7c3aed">support@myintakeai.com</a></p>
  </div>
</div>`;
    sendHtmlEmail(
      clientRow.attorney_email,
      `Your IntakeAI ${planLabel} account is active — ${clientRow.firm_name || 'welcome'}`,
      html,
      `Your IntakeAI ${planLabel} account is active! Our team will reach out within one business day with your dedicated phone number and setup details. Dashboard: ${APP}/attorney/dashboard`,
    ).catch(e => console.error('[pro-activate] Confirmation email error:', e.message));
  }

  // Notify admin
  sendNotification(
    'hello@myintakeai.com',
    `New ${planLabel} signup: ${clientRow?.firm_name || client_token}`,
    `New paid ${planLabel} signup!\n\nFirm: ${clientRow?.firm_name || '?'}\nEmail: ${clientRow?.attorney_email || '?'}\nToken: ${client_token}\nPlan: ${planLabel} (${planPrice})\n\nDashboard: ${APP}/attorney/dashboard`
  ).catch(() => {});

  res.json({ ok: true });
});

// ── Widget settings (attorney-facing, JWT-protected) ─────────────────────────
// PATCH /api/widget-settings  → toggle calendar on/off, set form_subject
app.patch('/api/widget-settings', requireAttorneyAuth, async (req, res) => {
  const clientToken = req.attorney?.client_token;
  if (!clientToken || !dbPool) return res.status(400).json({ error: 'Not available' });
  const allowed = ['calendar_enabled', 'form_subject', 'business_open', 'business_close', 'timezone'];
  const updates = [];
  const vals    = [];
  for (const key of allowed) {
    if (key in (req.body || {})) {
      updates.push(`${key}=$${vals.length + 1}`);
      vals.push(req.body[key]);
    }
  }
  if (!updates.length) return res.status(400).json({ error: 'No valid fields' });
  vals.push(clientToken);
  await dbPool.query(`UPDATE intakeai_clients SET ${updates.join(',')} WHERE client_token=$${vals.length}`, vals);
  res.json({ ok: true });
});

// GET /api/widget-settings  → read current settings
app.get('/api/widget-settings', requireAttorneyAuth, async (req, res) => {
  const clientToken = req.attorney?.client_token;
  if (!clientToken || !dbPool) return res.status(400).json({ error: 'Not available' });
  const { rows } = await dbPool.query(
    `SELECT calendar_enabled, form_subject, business_open, business_close, timezone FROM intakeai_clients WHERE client_token=$1 LIMIT 1`,
    [clientToken]
  );
  res.json(rows[0] || {});
});

// ── Starter intake form (self-serve lead capture page) ────────────────────────
// Served to Starter clients as their embeddable intake form.
// GET  /intake-form?token=...  → renders branded HTML form
// POST /api/intake-form/:token → accepts submission, creates lead, emails attorney
app.get('/intake-form', async (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).send('Missing token');

  let firmName        = 'Our Law Firm';
  const primaryColor  = '#7c3aed';
  let businessOpen    = '09:00';
  let businessClose   = '17:00';
  let tz              = 'America/New_York';
  let calendarEnabled = true;
  let formSubject     = '';   // e.g. "legal matter" or "project" or "inquiry"

  if (dbPool) {
    try {
      const { rows } = await dbPool.query(
        `SELECT firm_name, business_open, business_close, timezone, calendar_enabled, form_subject FROM intakeai_clients WHERE client_token=$1 LIMIT 1`,
        [token]
      );
      if (rows[0]) {
        if (rows[0].firm_name)     firmName        = rows[0].firm_name;
        if (rows[0].business_open)  businessOpen    = rows[0].business_open;
        if (rows[0].business_close) businessClose   = rows[0].business_close;
        if (rows[0].timezone)       tz              = rows[0].timezone;
        if (rows[0].calendar_enabled === false)     calendarEnabled = false;
        if (rows[0].form_subject)   formSubject     = rows[0].form_subject;
      }
    } catch (_e) { /* use defaults */ }
  }

  const subjectLabel = formSubject || 'matter';

  // Parse "HH:MM" or plain number → integer hour
  const parseHour = s => { const m = String(s || '').match(/^(\d+)/); return m ? parseInt(m[1], 10) : null; };
  const openH  = parseHour(businessOpen)  ?? 9;
  const closeH = parseHour(businessClose) ?? 17;

  // Current date/time in firm's timezone
  let nowInTz;
  try { nowInTz = new Date(new Date().toLocaleString('en-US', { timeZone: tz })); }
  catch (_) { nowInTz = new Date(); }

  // Build next-5-business-day slots server-side
  const slots  = {};
  const labels = {};
  const cursor = new Date(nowInTz); cursor.setHours(0, 0, 0, 0);
  if (nowInTz.getHours() >= 12) cursor.setDate(cursor.getDate() + 1);

  while (Object.keys(slots).length < 5) {
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,'0')}-${String(cursor.getDate()).padStart(2,'0')}`;
      const times = [];
      for (let h = openH; h < closeH; h++) {
        const ap  = h < 12 ? 'AM' : 'PM';
        const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
        times.push(`${h12}:00 ${ap}`);
      }
      slots[key]  = times;
      labels[key] = cursor.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  const slotsJson  = JSON.stringify(slots);
  const labelsJson = JSON.stringify(labels);

  res.type('text/html').send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Contact ${firmName}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f3f4f6;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:12px}
  .card{background:#fff;border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.10);max-width:480px;width:100%;overflow:hidden}
  .hdr{background:${primaryColor};padding:18px 22px;display:flex;align-items:center;gap:12px}
  .hdr-icon{width:36px;height:36px;background:rgba(255,255,255,.2);border-radius:9px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
  .hdr-icon svg{stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .hdr-name{font-size:.95rem;font-weight:700;color:#fff;line-height:1.2}
  .hdr-sub{font-size:.72rem;color:rgba(255,255,255,.78);margin-top:2px}
  .prog-wrap{padding:10px 22px 2px;background:#fff}
  .prog-bar{height:3px;background:#e5e7eb;border-radius:2px;overflow:hidden}
  .prog-fill{height:100%;background:${primaryColor};border-radius:2px;transition:width .4s ease}
  .prog-label{font-size:.68rem;color:#9ca3af;text-align:right;margin-top:3px}
  .body{padding:18px 22px 22px}
  .step{display:none}
  .step.active{display:block}
  .q-bubble{background:${primaryColor}0e;border-left:3px solid ${primaryColor};border-radius:0 10px 10px 0;padding:11px 14px;margin-bottom:14px}
  .q-bubble p{font-size:.88rem;font-weight:600;color:#111827;line-height:1.45}
  .welcome-msg{font-size:.9rem;color:#374151;line-height:1.65;margin-bottom:14px}
  .welcome-msg strong{color:#111827}
  .chips{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:12px}
  .chip{padding:7px 12px;border:1.5px solid #e5e7eb;border-radius:20px;background:#fff;font-size:.78rem;color:#374151;cursor:pointer;transition:all .15s;line-height:1.3}
  .chip:hover{border-color:${primaryColor};color:${primaryColor};background:${primaryColor}0a}
  .chip.sel{border-color:${primaryColor};background:${primaryColor};color:#fff}
  .or-row{display:flex;align-items:center;gap:10px;margin-bottom:10px}
  .or-line{flex:1;height:1px;background:#e5e7eb}
  .or-text{font-size:.7rem;color:#9ca3af;white-space:nowrap}
  .field{margin-bottom:12px}
  .field label{display:block;font-size:.76rem;font-weight:600;color:#374151;margin-bottom:4px}
  .field input,.field textarea,.field select{width:100%;padding:9px 12px;border:1.5px solid #e5e7eb;border-radius:9px;font-size:.875rem;color:#111827;outline:none;transition:border-color .15s;font-family:inherit;background:#fafafa}
  .field input:focus,.field textarea:focus,.field select:focus{border-color:${primaryColor};box-shadow:0 0 0 3px ${primaryColor}18;background:#fff}
  .field textarea{resize:vertical;min-height:70px}
  .field-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .appt-opts{display:flex;gap:8px;margin-bottom:14px}
  .appt-opt{flex:1;padding:10px 8px;border:1.5px solid #e5e7eb;border-radius:10px;text-align:center;cursor:pointer;font-size:.8rem;font-weight:600;color:#374151;transition:all .15s;background:#fafafa}
  .appt-opt:hover{border-color:${primaryColor};color:${primaryColor};background:${primaryColor}08}
  .appt-opt.sel{border-color:${primaryColor};background:${primaryColor};color:#fff}
  .date-row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
  .dbtn{padding:7px 10px;border:1.5px solid #e5e7eb;border-radius:8px;background:#fff;font-size:.74rem;font-weight:600;color:#374151;cursor:pointer;transition:all .15s;white-space:nowrap}
  .dbtn:hover,.dbtn.sel{border-color:${primaryColor};color:${primaryColor}}
  .dbtn.sel{background:${primaryColor}10}
  .time-lbl{font-size:.74rem;font-weight:600;color:#374151;margin-bottom:6px}
  .time-row{display:flex;flex-wrap:wrap;gap:5px}
  .tbtn{padding:6px 10px;border:1.5px solid #e5e7eb;border-radius:8px;background:#fff;font-size:.74rem;color:#374151;cursor:pointer;transition:all .15s}
  .tbtn:hover{border-color:${primaryColor};color:${primaryColor}}
  .tbtn.sel{background:${primaryColor};color:#fff;border-color:${primaryColor}}
  .appt-sum{font-size:.78rem;font-weight:600;color:${primaryColor};margin-top:10px;padding:8px 12px;background:${primaryColor}0e;border-radius:8px}
  .nav{display:flex;gap:8px;margin-top:18px}
  .btn-back{padding:9px 14px;border:1.5px solid #e5e7eb;border-radius:9px;background:#fff;font-size:.82rem;font-weight:600;color:#6b7280;cursor:pointer;transition:all .15s;flex-shrink:0}
  .btn-back:hover{border-color:#9ca3af;color:#374151}
  .btn-next{flex:1;padding:10px;background:${primaryColor};color:#fff;font-size:.88rem;font-weight:700;border:none;border-radius:9px;cursor:pointer;transition:opacity .15s}
  .btn-next:hover{opacity:.88}
  .btn-next:disabled{opacity:.45;cursor:not-allowed}
  .btn-full{width:100%;padding:11px;background:${primaryColor};color:#fff;font-size:.9rem;font-weight:700;border:none;border-radius:9px;cursor:pointer;margin-top:16px;transition:opacity .15s}
  .btn-full:hover{opacity:.88}
  .btn-full:disabled{opacity:.45;cursor:not-allowed}
  .field input.err{border-color:#dc2626}
  #step-done{text-align:center;padding:10px 0}
  .done-icon{width:56px;height:56px;background:#dcfce7;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:1.5rem}
  #step-done h2{font-size:1rem;font-weight:700;color:#111827;margin-bottom:6px}
  #step-done p{font-size:.84rem;color:#6b7280;line-height:1.55}
  .done-appt{margin-top:12px;padding:9px 14px;background:${primaryColor}0e;border-radius:10px;font-size:.8rem;font-weight:600;color:${primaryColor}}
  .pow{font-size:.67rem;color:#9ca3af;text-align:center;padding:10px 22px;border-top:1px solid #f3f4f6}
  .pow a{color:${primaryColor};text-decoration:none;font-weight:600}
</style>
</head>
<body>
<div class="card">
  <div class="hdr">
    <div class="hdr-icon">
      <svg width="18" height="18" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
    </div>
    <div>
      <div class="hdr-name">${firmName}</div>
      <div class="hdr-sub">We&rsquo;re here to help &mdash; usually respond within 1 hour</div>
    </div>
  </div>

  <div class="prog-wrap" id="prog-wrap">
    <div class="prog-bar"><div class="prog-fill" id="prog-fill" style="width:0%"></div></div>
    <div class="prog-label" id="prog-label"></div>
  </div>

  <div class="body">

    <!-- Step 0: Welcome -->
    <div class="step active" id="step-0">
      <p class="welcome-msg">Hi! &#128075; I&rsquo;m here to help connect you with <strong>${firmName}</strong>.</p>
      <div class="q-bubble"><p>What brings you in today? Tell us a little about your ${subjectLabel}:</p></div>
      <div class="field">
        <textarea id="desc-input" placeholder="Describe how we can help you&hellip;" rows="3"></textarea>
      </div>
      <button class="btn-full" id="btn-start" onclick="startFlow()">Get Started &rarr;</button>
    </div>

    <!-- Qualifying questions (single shared panel, re-rendered per question) -->
    <div class="step" id="step-q">
      <div class="q-bubble" id="q-text"><p></p></div>
      <div class="chips" id="q-chips"></div>
      <div class="or-row">
        <div class="or-line"></div>
        <div class="or-text">or type your own answer</div>
        <div class="or-line"></div>
      </div>
      <div class="field">
        <input type="text" id="q-custom" placeholder="Type your answer&hellip;">
      </div>
      <div class="nav">
        <button class="btn-back" onclick="goBack()">&larr; Back</button>
        <button class="btn-next" onclick="nextQ()">Continue &rarr;</button>
      </div>
    </div>

    <!-- Contact info -->
    <div class="step" id="step-contact">
      <div class="q-bubble"><p>Almost done! How should we reach you?</p></div>
      <div class="field">
        <label>Your Full Name *</label>
        <input type="text" id="c-name" placeholder="Jane Smith" autocomplete="name">
      </div>
      <div class="field-row">
        <div class="field">
          <label>Phone Number *</label>
          <input type="tel" id="c-phone" placeholder="(555) 000-0000" autocomplete="tel">
        </div>
        <div class="field">
          <label>Email Address</label>
          <input type="email" id="c-email" placeholder="jane@example.com" autocomplete="email">
        </div>
      </div>
      <div class="field">
        <label>Preferred contact method</label>
        <select id="c-pref">
          <option value="either">Either is fine</option>
          <option value="phone">Phone call</option>
          <option value="email">Email</option>
        </select>
      </div>
      <div class="nav">
        <button class="btn-back" onclick="goBack()">&larr; Back</button>
        <button class="btn-next" id="btn-contact-next" onclick="nextContact()">Continue &rarr;</button>
      </div>
    </div>

    ${calendarEnabled ? `<!-- Appointment picker -->
    <div class="step" id="step-appt">
      <div class="q-bubble"><p>Would you like to schedule a consultation? <em style="font-weight:400;color:#9ca3af">(optional)</em></p></div>
      <div class="appt-opts">
        <button class="appt-opt" id="opt-yes" type="button" onclick="setApptWant(true)">&#128197; Yes, pick a time</button>
        <button class="appt-opt sel" id="opt-no" type="button" onclick="setApptWant(false)">&#10132; Just contact me</button>
      </div>
      <div id="cal-wrap" style="display:none">
        <div class="date-row" id="date-row"></div>
        <div id="time-section" style="display:none">
          <div class="time-lbl">Available times:</div>
          <div class="time-row" id="time-row"></div>
        </div>
        <div id="appt-sum" class="appt-sum" style="display:none"></div>
      </div>
      <div class="nav">
        <button class="btn-back" onclick="goBack()">&larr; Back</button>
        <button class="btn-next" id="btn-submit" onclick="doSubmit()">Submit &rarr;</button>
      </div>
    </div>` : ''}

    <!-- Done -->
    <div class="step" id="step-done">
      <div class="done-icon">&#10003;</div>
      <h2>Request received!</h2>
      <p>Thank you. <strong>${firmName}</strong> will review your information and be in touch shortly.</p>
      <div class="done-appt" id="done-appt" style="display:none"></div>
    </div>

  </div>
  <div class="pow">Powered by <a href="https://www.myintakeai.com" target="_blank">IntakeAI</a></div>
</div>

<script>
var TOKEN   = '${token}';
var SUBJECT = '${subjectLabel}';
${calendarEnabled ? `var SLOTS  = ${slotsJson};
var LABELS = ${labelsJson};` : 'var SLOTS = {}; var LABELS = {};'}

// Qualifying questions lookup table
var QQ = {
  'legal matter': [
    { q: 'What type of legal matter do you need help with?', opts: ['Personal Injury','Criminal Defense','Family Law / Divorce','Employment / Workplace','Real Estate','Estate / Probate','Business Law','Other'] },
    { q: 'When did this happen?', opts: ['Today / Just happened','This week','This month','More than a month ago','Ongoing situation'] },
    { q: 'Have you spoken with another attorney about this?', opts: ['No, first time reaching out','Yes, seeking a second opinion','Had one, need a new attorney'] }
  ],
  'project request': [
    { q: 'What kind of work do you need?', opts: ['Repair / Fix something','New installation','Full renovation','Quote / Inspection only','Other'] },
    { q: "What is your timeline?", opts: ['ASAP / Emergency','This week','This month','Planning ahead'] },
    { q: 'Rough budget?', opts: ['Under $1,000','$1,000 to $5,000','$5,000 to $20,000','$20,000+','Not sure yet'] }
  ],
  'appointment request': [
    { q: 'What type of visit is this?', opts: ['New patient, first visit','Follow-up appointment','Urgent concern','Routine check-up or consultation'] },
    { q: 'How urgent is this?', opts: ['Very urgent, need to be seen soon','Moderate, within a week or two','No rush, routine visit'] },
    { q: 'Do you have insurance?', opts: ['Yes','No / Self-pay','Not sure'] }
  ],
  'property inquiry': [
    { q: 'What brings you in?', opts: ['Looking to buy','Looking to sell','Buying and selling','Just exploring options'] },
    { q: "What is your timeline?", opts: ['Ready to move now','1 to 3 months','3 to 6 months','Just researching'] },
    { q: 'Financing situation?', opts: ['Pre-approved','Need to get pre-approved','Paying cash','Not sure yet'] }
  ],
  'insurance inquiry': [
    { q: 'What type of insurance?', opts: ['Auto','Home / Renters','Life','Health','Business / Commercial','Other'] },
    { q: 'Are you currently insured?', opts: ['Yes, looking to switch or get better rates','No, need new coverage','Not sure what I need'] },
    { q: 'Main priority?', opts: ['Lowest price','Best coverage','Both price and coverage'] }
  ],
  'financial inquiry': [
    { q: 'What are you looking for help with?', opts: ['Investment / Wealth Management','Retirement Planning','Tax Strategy','Business Finance','Debt / Budgeting','Other'] },
    { q: 'Primary financial goal?', opts: ['Grow savings or investments','Plan for retirement','Reduce debt','Start or grow a business'] },
    { q: 'Have you worked with a financial advisor before?', opts: ['No, first time','Yes, looking to switch','Yes, have a specific question'] }
  ]
};
var FALLBACK_Q = [
  { q: 'What can we help you with today?', opts: ['General question','Request a quote','Schedule a meeting','Something else'] },
  { q: "How soon do you need help?", opts: ['Very soon, urgent','Within a week','No rush, just exploring'] }
];

var questions = QQ[SUBJECT] || FALLBACK_Q;
var TOTAL_STEPS = 1 + questions.length + 1 + ${calendarEnabled ? 1 : 0};

// State
var curStep   = 'welcome';
var qIdx      = 0;
var qAnswers  = [];
var initDesc  = '';
var apptWant  = false;
var selDate   = null;
var selTime   = null;

function setProgress(n) {
  var pct = Math.round(n / TOTAL_STEPS * 100);
  document.getElementById('prog-fill').style.width = pct + '%';
  document.getElementById('prog-label').textContent = 'Step ' + n + ' of ' + TOTAL_STEPS;
}

function showStep(id) {
  document.querySelectorAll('.step').forEach(function(s) { s.classList.remove('active'); });
  var el = document.getElementById(id);
  if (el) el.classList.add('active');
  document.getElementById('prog-wrap').style.display = id === 'step-done' ? 'none' : '';
}

// ── Step 0: Welcome ──
function startFlow() {
  initDesc = (document.getElementById('desc-input').value || '').trim();
  if (!initDesc) {
    document.getElementById('desc-input').style.borderColor = '#dc2626';
    return;
  }
  document.getElementById('desc-input').style.borderColor = '';
  qIdx = 0; qAnswers = [];
  if (questions.length > 0) {
    renderQ(0);
    setProgress(2);
    showStep('step-q');
    curStep = 'q';
  } else {
    setProgress(2);
    showStep('step-contact');
    curStep = 'contact';
  }
}

// ── Qualifying Questions ──
function renderQ(i) {
  var qobj = questions[i];
  document.getElementById('q-text').innerHTML = '<p>' + qobj.q + '</p>';
  var chipsEl = document.getElementById('q-chips');
  chipsEl.innerHTML = '';
  var saved = qAnswers[i] ? qAnswers[i].a : null;
  qobj.opts.forEach(function(opt) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (opt === saved ? ' sel' : '');
    b.textContent = opt;
    b.onclick = function() {
      document.querySelectorAll('.chip').forEach(function(c) { c.classList.remove('sel'); });
      b.classList.add('sel');
      document.getElementById('q-custom').value = '';
    };
    chipsEl.appendChild(b);
  });
  var customSaved = saved && !qobj.opts.includes(saved) ? saved : '';
  document.getElementById('q-custom').value = customSaved;
  document.getElementById('q-custom').style.borderColor = '';
}

function nextQ() {
  var selChip = document.querySelector('.chip.sel');
  var custom  = (document.getElementById('q-custom').value || '').trim();
  var answer  = selChip ? selChip.textContent : custom;
  if (!answer) {
    document.getElementById('q-custom').style.borderColor = '#dc2626';
    document.getElementById('q-custom').placeholder = 'Please select an option or type your answer';
    return;
  }
  document.getElementById('q-custom').style.borderColor = '';
  qAnswers[qIdx] = { q: questions[qIdx].q, a: answer };
  qIdx++;
  if (qIdx < questions.length) {
    setProgress(qIdx + 2);
    renderQ(qIdx);
  } else {
    setProgress(questions.length + 2);
    showStep('step-contact');
    curStep = 'contact';
  }
}

function goBack() {
  if (curStep === 'q' && qIdx > 0) {
    qIdx--;
    setProgress(qIdx + 2);
    renderQ(qIdx);
    return;
  }
  if (curStep === 'q' && qIdx === 0) {
    setProgress(1);
    showStep('step-0');
    curStep = 'welcome';
    return;
  }
  if (curStep === 'contact') {
    if (questions.length > 0) {
      qIdx = questions.length - 1;
      setProgress(qIdx + 2);
      renderQ(qIdx);
      showStep('step-q');
      curStep = 'q';
    } else {
      setProgress(1);
      showStep('step-0');
      curStep = 'welcome';
    }
    return;
  }
  ${calendarEnabled ? `if (curStep === 'appt') {
    setProgress(questions.length + 2);
    showStep('step-contact');
    curStep = 'contact';
    return;
  }` : ''}
}

// ── Contact ──
function nextContact() {
  var name  = (document.getElementById('c-name').value  || '').trim();
  var phone = (document.getElementById('c-phone').value || '').trim();
  document.getElementById('c-name').classList.remove('err');
  document.getElementById('c-phone').classList.remove('err');
  if (!name)  { document.getElementById('c-name').classList.add('err');  document.getElementById('c-name').focus();  return; }
  if (!phone) { document.getElementById('c-phone').classList.add('err'); document.getElementById('c-phone').focus(); return; }
  ${calendarEnabled ? `setProgress(TOTAL_STEPS);
  showStep('step-appt');
  curStep = 'appt';` : `doSubmit();`}
}

${calendarEnabled ? `// ── Appointment ──
function setApptWant(want) {
  apptWant = want;
  document.getElementById('opt-yes').classList.toggle('sel', want);
  document.getElementById('opt-no').classList.toggle('sel', !want);
  document.getElementById('cal-wrap').style.display = want ? 'block' : 'none';
  if (want && !document.getElementById('date-row').children.length) buildCal();
}

function buildCal() {
  var dr = document.getElementById('date-row');
  dr.innerHTML = '';
  Object.keys(SLOTS).forEach(function(d) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'dbtn'; b.textContent = LABELS[d] || d; b.dataset.d = d;
    b.onclick = function() {
      document.querySelectorAll('.dbtn').forEach(function(x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      selDate = d; selTime = null;
      renderTimes(d); updateApptSum();
    };
    dr.appendChild(b);
  });
}

function renderTimes(d) {
  var tr = document.getElementById('time-row');
  var ts = document.getElementById('time-section');
  tr.innerHTML = '';
  (SLOTS[d] || []).forEach(function(t) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tbtn'; b.textContent = t;
    b.onclick = function() {
      document.querySelectorAll('.tbtn').forEach(function(x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      selTime = t; updateApptSum();
    };
    tr.appendChild(b);
  });
  ts.style.display = (SLOTS[d] && SLOTS[d].length) ? 'block' : 'none';
}

function updateApptSum() {
  var s = document.getElementById('appt-sum');
  if (selDate && selTime) {
    s.textContent = '✓ ' + (LABELS[selDate] || selDate) + ' at ' + selTime;
    s.style.display = 'block';
  } else if (selDate) {
    s.textContent = 'Now pick a time above.';
    s.style.display = 'block';
  } else {
    s.style.display = 'none';
  }
}` : ''}

// ── Submit ──
async function doSubmit() {
  var btn = document.getElementById(${calendarEnabled ? "'btn-submit'" : "'btn-contact-next'"});
  if (btn) { btn.textContent = 'Submitting…'; btn.disabled = true; }

  var fullDesc = initDesc;
  qAnswers.forEach(function(qa) {
    fullDesc += '\n\n' + qa.q + '\nAnswer: ' + qa.a;
  });

  var payload = {
    name: (document.getElementById('c-name').value  || '').trim(),
    phone: (document.getElementById('c-phone').value || '').trim(),
    email: (document.getElementById('c-email').value || '').trim(),
    preferred_contact: document.getElementById('c-pref').value,
    description: fullDesc,
    appointment_date: ${calendarEnabled ? "(apptWant && selDate) ? selDate : ''" : "''"},
    appointment_time: ${calendarEnabled ? "(apptWant && selTime) ? selTime : ''" : "''"}
  };

  try {
    var r = await fetch('/api/intake-form/' + TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) { var d = await r.json(); throw new Error(d.error || 'Server error'); }
    showStep('step-done');
    ${calendarEnabled ? `if (apptWant && selDate && selTime) {
      var da = document.getElementById('done-appt');
      da.textContent = '📅 Consultation scheduled: ' + (LABELS[selDate] || selDate) + ' at ' + selTime;
      da.style.display = 'block';
    }` : ''}
  } catch(ex) {
    if (btn) { btn.textContent = 'Submit →'; btn.disabled = false; }
    alert((ex && ex.message) || 'Something went wrong. Please try again.');
  }
}

// Init
setProgress(1);
</script>
</body>
</html>`);
});

app.post('/api/intake-form/:token', async (req, res) => {
  const clientToken = req.params.token;
  const {
    name = '', phone = '', email = '', description = '',
    preferred_contact = 'either',
    appointment_date = '', appointment_time = '',
  } = req.body || {};
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });

  // Enforce Starter lead limit (50/month)
  if (dbPool) {
    try {
      const limits = await getClientPlanLimits(clientToken);
      if (limits.max_leads_per_month !== null) {
        const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0,0,0,0);
        const { rows } = await dbPool.query(
          `SELECT COUNT(*) AS c FROM intakeai_leads WHERE client_token=$1 AND created_at >= $2`,
          [clientToken, startOfMonth.toISOString()]
        );
        if (parseInt(rows[0]?.c || '0', 10) >= limits.max_leads_per_month) {
          return res.status(429).json({
            error: 'This firm has reached its monthly lead limit. Please contact them directly.',
          });
        }
      }
    } catch (_e) { /* non-fatal, continue */ }
  }

  const apptDay  = appointment_date  || null;
  const apptTime = appointment_time  || null;

  if (dbPool) {
    try {
      await dbPool.query(
        `INSERT INTO intakeai_leads (client_token, name, phone, email, appt_matter, source, score, preferred_contact, appt_day, appt_time, created_at)
         VALUES ($1,$2,$3,$4,$5,'form',50,$6,$7,$8,NOW())`,
        [clientToken, name, phone, email, description, preferred_contact, apptDay, apptTime]
      );
    } catch (_e) { /* log and continue so the user gets a response */ }
  }

  // Notify attorney
  if (dbPool) {
    try {
      const { rows } = await dbPool.query(
        `SELECT attorney_email, attorney_name, firm_name FROM intakeai_clients WHERE client_token=$1 LIMIT 1`,
        [clientToken]
      );
      const firm = rows[0];
      if (firm?.attorney_email) {
        const apptRow = apptDay && apptTime
          ? `<tr><td style="padding:6px 0;color:#6b7280;width:140px">Appointment</td><td style="padding:6px 0;font-weight:600;color:#7c3aed">${apptDay} at ${apptTime}</td></tr>`
          : '';
        const subject = `New Lead — ${name} | ${firm.firm_name || 'Your Firm'}`;
        const html = `<div style="font-family:-apple-system,sans-serif;max-width:520px">
          <h2 style="color:#7c3aed">New Lead</h2>
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:6px 0;color:#6b7280;width:140px">Name</td><td style="padding:6px 0;font-weight:600">${name}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Phone</td><td style="padding:6px 0">${phone}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Email</td><td style="padding:6px 0">${email || '—'}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Preferred contact</td><td style="padding:6px 0">${preferred_contact}</td></tr>
            ${apptRow}
          </table>
          <p style="margin-top:16px;color:#374151"><strong>Legal matter:</strong><br>${description}</p>
        </div>`;
        const apptTxt = apptDay && apptTime ? `\nAppointment: ${apptDay} at ${apptTime}` : '';
        const text = `New Lead: ${name}\nPhone: ${phone}\nEmail: ${email || '—'}\nPreferred: ${preferred_contact}${apptTxt}\n\n${description}`;
        sendHtmlEmail(firm.attorney_email, subject, html, text).catch(() => {});
      }
    } catch (_e) { /* non-fatal */ }
  }

  res.json({ success: true });
});

// ── Tier model API ────────────────────────────────────────────────────────────
// Returns the full capability model for a given tier (no payment IDs exposed)
app.get('/api/plans/:tier/model', (req, res) => {
  const plan = PLANS[req.params.tier];
  if (!plan) return res.status(404).json({ error: 'Unknown tier' });
  res.json({
    key:            plan.key,
    name:           plan.name,
    tagline:        plan.tagline,
    price:          plan.price,
    seat_price:     plan.seat_price,
    retainer:       plan.retainer,
    trial_days:     plan.trial_days,
    badge:          plan.badge,
    features:       plan.features,
    limits:         plan.limits,
    model:          plan.model,
  });
});

// Returns all tier models in one call (pricing page, onboarding selector)
app.get('/api/plans/models', (_req, res) => {
  res.json(Object.values(PLANS).map(p => ({
    key:        p.key,
    name:       p.name,
    tagline:    p.tagline,
    price:      p.price,
    seat_price: p.seat_price,
    retainer:   p.retainer,
    trial_days: p.trial_days,
    badge:      p.badge,
    features:   p.features,
    limits:     p.limits,
    model:      p.model,
  })));
});

// ── Demo firm seeding per tier ────────────────────────────────────────────────
// Each demo firm exactly matches the tier definition:
//   Starter  — 1 attorney, self-managed, dashboard only
//   Pro      — 1 attorney, managed by IntakeAI (chat + phone)
//   Elite    — 5 attorneys, managed by IntakeAI (smart routing + returning client)
//   Enterprise — 25 attorneys, managed by IntakeAI (per-seat bots + law library)

const TIER_DEMO_TOKENS = {
  starter:    'demo_starter_solo_2026',
  pro:        'demo_pro_managed_2026',
  elite:      'demo_elite_5atty_2026',
};

const TIER_DEMO_FIRMS = {
  starter: {
    firm_name: 'Santos Law Office',
    note: 'Self-serve dashboard. Attorney manages own intake. No AI phone or chat management.',
    attorneys: [
      {
        name: 'Maria Santos', role: 'associate',
        specializations: ['personal_injury', 'family_law'], case_count: 18,
        bio: 'Solo practitioner handling personal injury and family law matters across Bexar County. Self-managed intake.',
      },
    ],
  },
  pro: {
    firm_name: 'Caldwell Law',
    note: '1 attorney, fully managed by IntakeAI. Max handles chat, Rachel handles phone 24/7. No other attorneys can be added on this plan.',
    attorneys: [
      {
        name: 'Derrick Caldwell', role: 'partner',
        specializations: ['criminal_defense', 'employment'], case_count: 55,
        bio: 'Solo criminal defense attorney with 18 years of trial experience. IntakeAI manages all intake — chat and phone.',
      },
    ],
  },
  elite: {
    firm_name: 'Meridian Legal Group',
    note: 'Up to 5 attorneys. IntakeAI routes calls by practice area and case load. Returning clients go back to their attorney.',
    attorneys: [
      {
        name: 'Raymond Blackwood', role: 'partner',
        specializations: ['business_law'], case_count: 91,
        bio: 'Managing partner. Corporate transactions and commercial litigation.',
      },
      {
        name: 'Diane Osei', role: 'associate',
        specializations: ['family_law'], case_count: 45,
        bio: 'Family law specialist: divorce, custody, and protective orders.',
      },
      {
        name: 'Darnell Hughes', role: 'senior_associate',
        specializations: ['personal_injury'], case_count: 48,
        bio: 'PI trial attorney. Auto accidents, premises liability, and workplace injuries.',
      },
      {
        name: 'Fatima Al-Hassan', role: 'associate',
        specializations: ['immigration'], case_count: 39,
        bio: 'Removal defense, asylum, and employment-based immigration. Bilingual.',
      },
      {
        name: 'Peter Kowalczyk', role: 'associate',
        specializations: ['criminal_defense'], case_count: 31,
        bio: 'Criminal defense: DWI, drug offenses, and felony trials.',
      },
    ],
  },
};

app.post('/api/demo/seed/:tier', async (req, res) => {
  const tier = req.params.tier;
  if (!TIER_DEMO_FIRMS[tier]) return res.status(400).json({ error: `No demo firm for tier: ${tier}. Use starter, pro, or elite. Enterprise uses /api/demo/seed-firm` });
  if (!dbPool) return res.status(503).json({ error: 'Database unavailable' });

  const token    = TIER_DEMO_TOKENS[tier];
  const firmData = TIER_DEMO_FIRMS[tier];

  try {
    await dbPool.query(`
      INSERT INTO intakeai_clients (client_token, customer_name, firm_name, plan, email, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
      ON CONFLICT (client_token) DO UPDATE SET firm_name=EXCLUDED.firm_name, plan=EXCLUDED.plan
    `, [token, `${tier} Demo`, firmData.firm_name, tier, `demo-${tier}@intakeai.demo`]);

    let inserted = 0;
    for (const [i, atty] of firmData.attorneys.entries()) {
      const attyToken = `demo_${tier}_atty_${i + 1}_2026`;
      await dbPool.query(`
        INSERT INTO intakeai_attorneys
          (client_token, attorney_token, name, role, specializations, bio, case_count, status, rotation_order, created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'available',$8,NOW())
        ON CONFLICT (attorney_token) DO UPDATE SET
          name=EXCLUDED.name, role=EXCLUDED.role,
          specializations=EXCLUDED.specializations, bio=EXCLUDED.bio,
          case_count=EXCLUDED.case_count
      `, [token, attyToken, atty.name, atty.role, JSON.stringify(atty.specializations), atty.bio, atty.case_count, i * 10]);
      inserted++;
    }

    const planCfg = PLANS[tier];
    res.json({
      success: true,
      tier,
      firm: firmData.firm_name,
      token,
      attorneys_seeded: inserted,
      limits:  planCfg.limits,
      model:   planCfg.model,
    });
  } catch (e) {
    console.error(`Demo seed ${tier} error:`, e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Demo firm: Harrison, Mitchell & Associates ────────────────────────────────
const DEMO_FIRM_TOKEN = 'demo_harrison_mitchell_2026';

const DEMO_ATTORNEYS = [
  // Personal Injury (6)
  { name: 'Marcus Thompson',   role: 'associate', specializations: ['personal_injury'], case_count: 47, bio: 'Board-certified civil trial attorney with 12 years focusing on catastrophic injury and wrongful death cases across Texas.' },
  { name: 'Elena Vasquez',     role: 'associate', specializations: ['personal_injury'], case_count: 38, bio: 'Former insurance defense attorney, now fighting for plaintiffs. Fluent in Spanish. Specializes in trucking and auto accidents.' },
  { name: 'James Patterson',   role: 'senior_associate', specializations: ['personal_injury'], case_count: 62, bio: 'Lead trial lawyer with $50M+ in verdicts. Focuses on medical malpractice and products liability.' },
  { name: 'Priya Nair',        role: 'associate', specializations: ['personal_injury'], case_count: 29, bio: 'Personal injury litigator concentrating on slip-and-fall, premises liability, and dog bite cases.' },
  { name: 'Robert Delacroix',  role: 'associate', specializations: ['personal_injury'], case_count: 51, bio: 'Handles complex multi-party injury cases and class actions. Former prosecutor with trial experience in 12 counties.' },
  { name: 'Hannah Kowalski',   role: 'associate', specializations: ['personal_injury'], case_count: 22, bio: 'Emerging PI litigator specializing in rideshare accidents, workplace injuries, and nursing home abuse.' },
  // Criminal Defense (5)
  { name: 'David Sinclair',    role: 'senior_associate', specializations: ['criminal_defense'], case_count: 88, bio: 'Former ADA with 15 years criminal defense experience. Handles felony trials, appeals, and post-conviction relief.' },
  { name: 'Keisha Williams',   role: 'associate', specializations: ['criminal_defense'], case_count: 55, bio: 'Aggressive criminal defense attorney focused on DWI, drug offenses, and violent crimes in Bexar County.' },
  { name: 'Carlos Reyes',      role: 'associate', specializations: ['criminal_defense'], case_count: 41, bio: 'Bilingual criminal defense counsel. Handles white-collar crime, federal charges, and immigration consequences.' },
  { name: 'Alexandra Brennan', role: 'associate', specializations: ['criminal_defense'], case_count: 33, bio: 'Specializes in juvenile defense, expunctions, and non-disclosures. Former public defender for 8 years.' },
  { name: 'Tyrone Jackson',    role: 'associate', specializations: ['criminal_defense'], case_count: 60, bio: 'Trial lawyer focused on violent crimes, weapons charges, and federal criminal defense.' },
  // Family Law (4)
  { name: 'Sophia Chen',       role: 'associate', specializations: ['family_law'], case_count: 74, bio: 'Board-certified family law specialist. High-asset divorce, CPS defense, and contested custody litigation.' },
  { name: 'Nathan Brooks',     role: 'associate', specializations: ['family_law'], case_count: 49, bio: 'Collaborative divorce and mediation specialist. Handles adoptions, guardianships, and paternity matters.' },
  { name: 'Isabelle Moreau',   role: 'associate', specializations: ['family_law'], case_count: 36, bio: 'International family law with cross-border custody cases. Former Hague Convention specialist at the State Department.' },
  { name: 'Derek Fitzpatrick', role: 'associate', specializations: ['family_law'], case_count: 28, bio: 'Domestic violence protective orders, CPS cases, and emergency custody modifications.' },
  // Corporate/Business (3)
  { name: 'Victoria Hammond',  role: 'partner', specializations: ['business_law'], case_count: 112, bio: 'Founding partner. Mergers & acquisitions, entity formation, and commercial contract disputes.' },
  { name: 'Raj Patel',         role: 'associate', specializations: ['business_law'], case_count: 43, bio: 'Business litigation and IP attorney. Handles trademark disputes, trade secret cases, and non-compete enforcement.' },
  { name: 'Courtney Whitfield',role: 'associate', specializations: ['business_law'], case_count: 31, bio: 'Startup counsel and commercial real estate transactions. Former BigLaw associate.' },
  // Immigration (3)
  { name: 'Miguel Guerrero',   role: 'associate', specializations: ['immigration'], case_count: 95, bio: 'Bilingual immigration attorney. Removal defense, asylum, DACA, and family-based petitions.' },
  { name: 'Anya Volkov',       role: 'associate', specializations: ['immigration'], case_count: 67, bio: 'Employment-based immigration, H-1B, L-1, O-1 visas, and naturalization proceedings.' },
  { name: 'Samuel Okonkwo',    role: 'associate', specializations: ['immigration'], case_count: 44, bio: 'Asylum and refugee law specialist. Handles complex removal proceedings and appeals to the BIA.' },
  // Employment (2)
  { name: 'Lisa Nakamura',     role: 'associate', specializations: ['employment'], case_count: 58, bio: 'Employment discrimination, sexual harassment, and FMLA retaliation cases. Former EEOC investigator.' },
  { name: 'Benjamin Holloway', role: 'associate', specializations: ['employment'], case_count: 39, bio: 'Wage and hour class actions, non-compete agreements, and whistleblower/retaliation matters.' },
  // Real Estate (1)
  { name: 'Teresa Gallagher',  role: 'associate', specializations: ['real_estate'], case_count: 53, bio: 'Residential and commercial real estate closings, title disputes, and landlord-tenant litigation.' },
  // Estate Planning (1)
  { name: 'William Ashworth',  role: 'senior_associate', specializations: ['estate_planning'], case_count: 81, bio: 'Estate planning and probate litigator. Wills, trusts, guardianships, and complex probate administration.' },
];

const DEMO_CASES = {
  Marcus_Thompson: [
    { case_type: 'auto_accident', practice_area: 'personal_injury', title: 'Rodriguez v. Lone Star Freight', outcome: 'Settlement $1.2M', year: 2023, summary: 'Client struck by commercial truck on I-35. Spinal fusion surgery required. Negotiated pre-trial settlement covering medical costs, lost wages, and pain and suffering.' },
    { case_type: 'wrongful_death', practice_area: 'personal_injury', title: 'In re Estate of Morales', outcome: 'Verdict $2.8M', year: 2022, summary: 'Wrongful death suit against nursing facility for fall resulting in fatal head injury. Jury awarded full damages plus punitive.' },
    { case_type: 'slip_fall', practice_area: 'personal_injury', title: 'Kim v. Alamo Grocers', outcome: 'Settlement $185K', year: 2024, summary: 'Wet floor slip-and-fall in grocery store. Client sustained knee ligament tears. Resolved favorably without trial.' },
  ],
  Elena_Vasquez: [
    { case_type: 'auto_accident', practice_area: 'personal_injury', title: 'Fuentes v. Hill Country Logistics', outcome: 'Settlement $875K', year: 2023, summary: 'Rear-end collision by commercial van. Herniated discs requiring surgery. Bilingual representation for Spanish-speaking family.' },
    { case_type: 'auto_accident', practice_area: 'personal_injury', title: 'Mendoza v. City of San Antonio', outcome: 'Settlement $350K', year: 2024, summary: 'Pothole-related bicycle accident causing fractured pelvis. Municipal liability claim settled after mediation.' },
    { case_type: 'products_liability', practice_area: 'personal_injury', title: 'Garza v. TacoBrand Equipment', outcome: 'Dismissed favorable', year: 2022, summary: 'Defective fryer equipment burned client at restaurant. Manufacturer settled before discovery closed.' },
  ],
  James_Patterson: [
    { case_type: 'medical_malpractice', practice_area: 'personal_injury', title: 'Thomas v. Baptist Health System', outcome: 'Verdict $4.1M', year: 2021, summary: 'Surgical error during routine gallbladder removal caused permanent bowel damage. Expert testimony from three board-certified surgeons.' },
    { case_type: 'products_liability', practice_area: 'personal_injury', title: 'Class Action: Defective Hip Implants', outcome: 'Settlement $14.7M (class)', year: 2023, summary: 'Led local counsel for multi-district litigation against device manufacturer. 37 Texas plaintiffs included.' },
    { case_type: 'wrongful_death', practice_area: 'personal_injury', title: 'Harrington v. South Texas Rail', outcome: 'Settlement $3.5M', year: 2024, summary: 'Railroad crossing fatality. Established failure to maintain warning signals as proximate cause.' },
  ],
  Priya_Nair: [
    { case_type: 'slip_fall', practice_area: 'personal_injury', title: 'Patel v. Downtown Hotel Group', outcome: 'Settlement $220K', year: 2024, summary: 'Hotel lobby slip on unmarked wet tile. Client suffered wrist fracture and PTSD. Settled at mediation.' },
    { case_type: 'dog_bite', practice_area: 'personal_injury', title: 'Nguyen v. Homeowner', outcome: 'Settlement $95K', year: 2023, summary: 'Severe dog bite on child client. Homeowner liability policy exhausted. Plastic surgery costs fully covered.' },
    { case_type: 'premises_liability', practice_area: 'personal_injury', title: 'Okafor v. Retail Chain Inc.', outcome: 'Settlement $140K', year: 2022, summary: 'Falling merchandise injured client in store aisle. Negligent shelving demonstrated through store surveillance.' },
  ],
  Robert_Delacroix: [
    { case_type: 'construction_accident', practice_area: 'personal_injury', title: 'Rivera v. General Contractor LLC', outcome: 'Verdict $1.8M', year: 2022, summary: 'Scaffold collapse on commercial build site. Four plaintiffs. OSHA violations established negligence per se.' },
    { case_type: 'auto_accident', practice_area: 'personal_injury', title: 'Multi-Vehicle I-10 Pileup', outcome: 'Settlement $2.1M (3 claimants)', year: 2023, summary: 'Led coordinated representation of three families injured in chain-reaction crash caused by impaired driver.' },
    { case_type: 'workplace_injury', practice_area: 'personal_injury', title: 'Castillo v. Oil Field Services', outcome: 'Settlement $680K', year: 2024, summary: 'Oilfield equipment failure caused third-degree burns. Third-party liability claim separate from workers comp.' },
  ],
  Hannah_Kowalski: [
    { case_type: 'rideshare_accident', practice_area: 'personal_injury', title: 'Lee v. Rideshare Driver & Platform', outcome: 'Settlement $210K', year: 2024, summary: 'Uber driver ran red light injuring passenger. Platform and driver jointly liable. Settled pre-suit.' },
    { case_type: 'nursing_home_abuse', practice_area: 'personal_injury', title: 'In re Thompson Sr.', outcome: 'Settlement $320K', year: 2023, summary: 'Nursing home neglect resulting in Stage 4 pressure ulcers and sepsis. Facility cited by DADS.' },
    { case_type: 'workplace_injury', practice_area: 'personal_injury', title: 'Hernandez v. Distribution Warehouse', outcome: 'Pending', year: 2025, summary: 'Forklift accident causing traumatic brain injury. OSHA investigation ongoing. Trial set for Q4 2025.' },
  ],
  David_Sinclair: [
    { case_type: 'felony_trial', practice_area: 'criminal_defense', title: 'State v. Andrews (Aggravated Robbery)', outcome: 'Acquittal', year: 2023, summary: 'Eyewitness identification challenged through expert testimony. Jury returned not-guilty verdict after 4-hour deliberation.' },
    { case_type: 'federal_defense', practice_area: 'criminal_defense', title: 'US v. Blackwell (Wire Fraud)', outcome: 'Charges reduced, probation', year: 2022, summary: 'Federal wire fraud indictment. Negotiated plea to single misdemeanor count with no prison time.' },
    { case_type: 'appeal', practice_area: 'criminal_defense', title: 'In re Petition for Writ — Sanchez', outcome: 'Conviction overturned', year: 2024, summary: 'Fourth Court of Appeals reversed murder conviction based on ineffective assistance at trial and Brady violations.' },
    { case_type: 'dwi', practice_area: 'criminal_defense', title: 'State v. Monroe (DWI Felony Repeat)', outcome: 'Reduced to Class A Misd.', year: 2024, summary: 'Third DWI with BAC of 0.19. Challenged field sobriety test administration and breathalyzer calibration records.' },
  ],
  Keisha_Williams: [
    { case_type: 'dwi', practice_area: 'criminal_defense', title: 'State v. Harper (DWI w/ Child Passenger)', outcome: 'Probation, no jail', year: 2023, summary: 'DWI with minor in vehicle. Suppressed traffic stop evidence; negotiated deferred adjudication.' },
    { case_type: 'drug_offense', practice_area: 'criminal_defense', title: 'State v. Coleman (Possession PG1)', outcome: 'Drug court, dismissed', year: 2024, summary: 'PG1 felony narcotics possession. Client completed 18-month drug court program; case dismissed.' },
    { case_type: 'assault', practice_area: 'criminal_defense', title: 'State v. Reyes (Aggravated Assault)', outcome: 'Self-defense acquittal', year: 2022, summary: 'Bar altercation charged as aggravated assault with deadly weapon. Evidence supported self-defense. Jury acquitted.' },
  ],
  Carlos_Reyes: [
    { case_type: 'white_collar', practice_area: 'criminal_defense', title: 'State v. Espinoza (Healthcare Fraud)', outcome: 'Plea, probation', year: 2023, summary: 'Billing fraud charges against medical practice owner. Negotiated restitution agreement with no felony conviction.' },
    { case_type: 'drug_offense', practice_area: 'criminal_defense', title: 'US v. Vega (Federal Drug Trafficking)', outcome: 'Sentence reduced 40%', year: 2022, summary: 'Federal mandatory minimum case. Argued successfully for safety valve and substantial assistance departure.' },
    { case_type: 'immigration_consequence', practice_area: 'criminal_defense', title: 'State v. Torres (Criminal Defense + Removal)', outcome: 'Conviction avoided, LPR status preserved', year: 2024, summary: 'Analyzed immigration consequences of proposed plea. Restructured plea to preserve lawful permanent resident status.' },
  ],
  Alexandra_Brennan: [
    { case_type: 'juvenile', practice_area: 'criminal_defense', title: 'In re J.W. (Juvenile Aggravated Assault)', outcome: 'Deferred Prosecution, probation', year: 2024, summary: 'Juvenile felony charge. Diverted from adult court. Client completed community service and counseling.' },
    { case_type: 'expunction', practice_area: 'criminal_defense', title: 'Expunction for Former Client', outcome: 'Granted', year: 2023, summary: 'Expunged two misdemeanor arrests where charges were never filed. Client now employed in law enforcement.' },
    { case_type: 'misdemeanor', practice_area: 'criminal_defense', title: 'State v. Flores (Theft < $2500)', outcome: 'Deferred Adjudication', year: 2024, summary: 'Shoplifting charge for first-time offender. Secured deferred adjudication; no conviction on record.' },
  ],
  Tyrone_Jackson: [
    { case_type: 'murder', practice_area: 'criminal_defense', title: 'State v. Williams (Capital Murder)', outcome: 'Hung jury, retrial pending', year: 2023, summary: 'Capital murder trial. Challenged cell phone tower evidence and co-conspirator testimony. Jury deadlocked 11-1.' },
    { case_type: 'weapons', practice_area: 'criminal_defense', title: 'State v. Green (Unlawful Carry)', outcome: 'Dismissed', year: 2024, summary: 'Unlawful carry charge suppressed after establishing lack of reasonable suspicion for initial stop.' },
    { case_type: 'assault', practice_area: 'criminal_defense', title: 'State v. Brooks (Domestic Assault Enhanced)', outcome: 'Acquittal', year: 2022, summary: 'Domestic assault allegation by estranged spouse. Prior inconsistent statements and recantation led to acquittal.' },
  ],
  Sophia_Chen: [
    { case_type: 'high_asset_divorce', practice_area: 'family_law', title: 'In re Marriage of Chen', outcome: 'Settlement — equal division', year: 2023, summary: '$4.2M marital estate including business interests and retirement accounts. Forensic accountant engaged. Settled at mediation.' },
    { case_type: 'custody', practice_area: 'family_law', title: 'CPS Intervention — Rodriguez Family', outcome: 'Children returned to parents', year: 2024, summary: 'Represented parents in CPS removal case. Completed service plan and achieved family reunification within 6 months.' },
    { case_type: 'custody', practice_area: 'family_law', title: 'Modification of Conservatorship', outcome: 'Primary conservatorship granted', year: 2022, summary: 'Post-divorce modification based on material change in circumstances. Client became primary managing conservator.' },
  ],
  Nathan_Brooks: [
    { case_type: 'collaborative_divorce', practice_area: 'family_law', title: 'Collaborative Divorce — Davis', outcome: 'Agreement reached out of court', year: 2024, summary: '15-year marriage dissolved collaboratively. Custom parenting plan and equitable property division without litigation.' },
    { case_type: 'adoption', practice_area: 'family_law', title: 'Stepparent Adoption — Miller', outcome: 'Finalized', year: 2023, summary: 'Stepparent adoption following TPR of biological father. Guided family through home study and court hearing.' },
    { case_type: 'paternity', practice_area: 'family_law', title: 'Paternity Establishment — Johnson', outcome: 'Paternity established, access order', year: 2024, summary: 'Unmarried father sought legal rights. DNA testing ordered by court; client granted joint managing conservatorship.' },
  ],
  Isabelle_Moreau: [
    { case_type: 'international_custody', practice_area: 'family_law', title: 'Hague Convention Return Petition — Beaumont', outcome: 'Return ordered', year: 2023, summary: 'Child wrongfully retained in France by non-custodial parent. Filed Hague petition; return order issued within 60 days.' },
    { case_type: 'divorce', practice_area: 'family_law', title: 'Divorce — Dual-Citizen Spouse', outcome: 'TX jurisdiction established, divorce finalized', year: 2024, summary: 'Complex jurisdictional dispute. Established Texas as home state; obtained divorce with support order enforceable internationally.' },
    { case_type: 'custody', practice_area: 'family_law', title: 'International Relocation Request — Silva', outcome: 'Relocation denied', year: 2022, summary: 'Opposed custodial parent relocation to Brazil. Court denied based on child best interest factors and sibling proximity.' },
  ],
  Derek_Fitzpatrick: [
    { case_type: 'protective_order', practice_area: 'family_law', title: 'Emergency Protective Order — Nguyen', outcome: 'Granted, 2-year order', year: 2024, summary: 'Emergency EPO granted within 24 hours following documented domestic assault. Two-year final order entered.' },
    { case_type: 'cps_defense', practice_area: 'family_law', title: 'SAPCR — Foster Placement Challenge', outcome: 'Placement reversed', year: 2023, summary: 'Challenged CPS placement preference for non-relative foster home over qualified grandparent. Court reversed placement.' },
    { case_type: 'divorce', practice_area: 'family_law', title: 'Protective Order Divorce — Turner', outcome: 'Finalized with EPO in place', year: 2024, summary: 'Represented survivor of DV in contested divorce. Coordinated with shelter and law enforcement throughout proceedings.' },
  ],
  Victoria_Hammond: [
    { case_type: 'ma', practice_area: 'business_law', title: 'Acquisition of Gulf Coast Marine Supplies', outcome: 'Closed $8.4M', year: 2023, summary: 'Represented buyer in asset purchase of regional marine supply chain. Led due diligence, drafted purchase agreement.' },
    { case_type: 'business_litigation', practice_area: 'business_law', title: 'Breach of JV Agreement — Construction Sector', outcome: 'Settlement $1.6M', year: 2024, summary: 'Joint venture partner diverted corporate opportunity. Enforced contractual fiduciary duties at mediation.' },
    { case_type: 'entity_formation', practice_area: 'business_law', title: 'Series LLC — Real Estate Portfolio', outcome: 'Completed', year: 2022, summary: 'Structured 14-property portfolio under Texas Series LLC for asset protection and tax efficiency.' },
  ],
  Raj_Patel: [
    { case_type: 'trademark', practice_area: 'business_law', title: 'Trademark Infringement — Tech Brand', outcome: 'Injunction granted', year: 2024, summary: 'Obtained TRO and preliminary injunction against competitor using confusingly similar mark in same SIC code.' },
    { case_type: 'trade_secret', practice_area: 'business_law', title: 'Trade Secret Misappropriation — Logistics Company', outcome: 'Settlement $420K', year: 2023, summary: 'Former employee took customer database and route optimization software. DTSA federal claim settled in 4 months.' },
    { case_type: 'non_compete', practice_area: 'business_law', title: 'Non-Compete Enforcement — Medical Group', outcome: 'Injunction enforced', year: 2022, summary: 'Physician non-compete challenged by former employee. Demonstrated legitimate business interest; injunction maintained on appeal.' },
  ],
  Courtney_Whitfield: [
    { case_type: 'startup_counsel', practice_area: 'business_law', title: 'Series A Round — SaaS Startup', outcome: 'Closed $3.2M', year: 2024, summary: 'Led legal closing for Series A. Drafted term sheet, stock purchase agreement, and investor rights agreement.' },
    { case_type: 'commercial_real_estate', practice_area: 'business_law', title: 'Office Tower Lease Negotiation', outcome: 'Favorable terms secured', year: 2023, summary: 'Negotiated 10-year commercial lease for professional services firm. TI allowance doubled from initial offer.' },
    { case_type: 'contract_dispute', practice_area: 'business_law', title: 'IT Services Contract Dispute', outcome: 'Settlement $85K', year: 2022, summary: 'Software vendor failed to deliver on SLA obligations. Recovered implementation costs plus penalties.' },
  ],
  Miguel_Guerrero: [
    { case_type: 'removal_defense', practice_area: 'immigration', title: 'Removal Defense — Alvarez', outcome: 'Removal terminated', year: 2024, summary: 'ICE removal proceedings based on 10-year-old misdemeanor. Argued exceptional hardship; IJ terminated removal.' },
    { case_type: 'asylum', practice_area: 'immigration', title: 'Asylum — Guatemalan Family', outcome: 'Asylum granted', year: 2023, summary: 'Gang persecution asylum claim. Established nexus to particular social group (family-based). Grant affirmed by BIA.' },
    { case_type: 'family_petition', practice_area: 'immigration', title: 'I-130/I-485 Adjustment — Martinez', outcome: 'Green card approved', year: 2024, summary: 'Concurrent filing for spouse of US citizen. RFE responded successfully; green card issued in 8 months.' },
  ],
  Anya_Volkov: [
    { case_type: 'h1b', practice_area: 'immigration', title: 'H-1B Cap Exempt Petition — University', outcome: 'Approved', year: 2024, summary: 'H-1B cap-exempt petition for research scientist at R1 university. Approved without RFE in 30 days.' },
    { case_type: 'l1', practice_area: 'immigration', title: 'L-1A Intracompany Transfer — Tech Firm', outcome: 'Approved', year: 2023, summary: 'Multinational manager transferred from Canadian subsidiary. L-1A blanket petition approved with 3-year validity.' },
    { case_type: 'naturalization', practice_area: 'immigration', title: 'Naturalization — Complex Criminal History', outcome: 'Citizenship granted', year: 2024, summary: 'Applicant had 12-year-old misdemeanor DWI conviction. Filed detailed brief establishing good moral character; granted.' },
  ],
  Samuel_Okonkwo: [
    { case_type: 'asylum', practice_area: 'immigration', title: 'Asylum — Nigerian Political Activist', outcome: 'Granted', year: 2023, summary: 'Persecution by political faction. Country condition evidence from Amnesty International. Asylum granted in full.' },
    { case_type: 'bia_appeal', practice_area: 'immigration', title: 'BIA Appeal — Eritrean Asylum Denial', outcome: 'Remanded', year: 2024, summary: 'Immigration judge denied claim without credibility findings. BIA remanded for full credibility determination.' },
    { case_type: 'withholding', practice_area: 'immigration', title: 'Convention Against Torture — Salvadoran Client', outcome: 'CAT protection granted', year: 2022, summary: 'Asylum deadline missed; alternative CAT claim developed based on police torture evidence. Protection granted.' },
  ],
  Lisa_Nakamura: [
    { case_type: 'discrimination', practice_area: 'employment', title: 'EEOC Charge — Race Discrimination', outcome: 'EEOC settlement $95K', year: 2024, summary: 'Pattern of race-based promotion denials at regional logistics firm. EEOC investigation confirmed disparate treatment.' },
    { case_type: 'harassment', practice_area: 'employment', title: 'Sexual Harassment — Hospitality Chain', outcome: 'Settlement $340K', year: 2023, summary: 'Documented supervisor harassment and retaliation. Obtained confidential settlement and policy reform commitment.' },
    { case_type: 'fmla', practice_area: 'employment', title: 'FMLA Retaliation — Healthcare Worker', outcome: 'Federal suit settled $180K', year: 2022, summary: 'Nurse terminated after taking approved FMLA leave. Filed in W.D. Texas; settled on eve of trial.' },
  ],
  Benjamin_Holloway: [
    { case_type: 'wage_hour', practice_area: 'employment', title: 'FLSA Collective Action — Restaurant Workers', outcome: 'Settlement $1.1M (class)', year: 2023, summary: 'Tip pool misappropriation and off-the-clock work. 68 plaintiffs. Settled before class certification hearing.' },
    { case_type: 'non_compete', practice_area: 'employment', title: 'Non-Compete Defense — Salesperson', outcome: 'TRO denied, client retained job', year: 2024, summary: 'Former employer sought emergency TRO. Successfully argued overbreadth and lack of protectable interest.' },
    { case_type: 'whistleblower', practice_area: 'employment', title: 'Dodd-Frank Retaliation — Finance Sector', outcome: 'Settlement $225K', year: 2022, summary: 'Financial analyst reported securities violations; terminated within 90 days. Dodd-Frank protected disclosure established.' },
  ],
  Teresa_Gallagher: [
    { case_type: 'title_dispute', practice_area: 'real_estate', title: 'Title Cloud Removal — Galveston Property', outcome: 'Clear title established', year: 2024, summary: 'Quiet title action to remove 40-year-old lien from estate sale. Successfully litigated over heirship dispute.' },
    { case_type: 'landlord_tenant', practice_area: 'real_estate', title: 'Commercial Eviction — Mixed-Use Building', outcome: 'Writ of possession issued', year: 2023, summary: 'Non-paying commercial tenant in breach for 7 months. Expedited forcible detainer proceeding; writ issued in 21 days.' },
    { case_type: 'real_estate_closing', practice_area: 'real_estate', title: 'Industrial Complex Acquisition', outcome: 'Closed $6.8M', year: 2022, summary: 'Represented buyer in purchase of 4-acre industrial complex. Negotiated environmental indemnity and title insurance carve-outs.' },
  ],
  William_Ashworth: [
    { case_type: 'estate_planning', practice_area: 'estate_planning', title: 'Complex Trust Design — Ashworth Family', outcome: 'Completed', year: 2023, summary: 'Designed dynasty trust structure for $12M estate minimizing estate tax and providing for three generations.' },
    { case_type: 'probate', practice_area: 'estate_planning', title: 'Contested Will — Henderson Estate', outcome: 'Will upheld', year: 2024, summary: 'Adult child challenged will validity on undue influence grounds. Successfully defended testamentary capacity and voluntariness.' },
    { case_type: 'guardianship', practice_area: 'estate_planning', title: 'Adult Guardianship — Cognitive Decline', outcome: 'Guardianship granted', year: 2022, summary: 'Established guardianship of person and estate for parent with advanced dementia. Appointed professional guardian.' },
    { case_type: 'probate', practice_area: 'estate_planning', title: 'Heirship Determination — Intestate Estate', outcome: 'Heirs determined, estate distributed', year: 2023, summary: 'No will, disputed heirs across two states. Filed application to determine heirship; court approved agreed order.' },
  ],
};

app.post('/api/demo/seed-firm', async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'Database unavailable' });
  try {
    // Upsert the demo firm client record
    await dbPool.query(`
      INSERT INTO intakeai_clients (client_token, customer_name, firm_name, email, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      ON CONFLICT (client_token) DO UPDATE SET firm_name = EXCLUDED.firm_name
    `, [DEMO_FIRM_TOKEN, 'Harrison Mitchell Demo', 'Harrison, Mitchell & Associates', 'demo@harrisonmitchell.law']);

    const inserted = { attorneys: 0, cases: 0 };

    for (const atty of DEMO_ATTORNEYS) {
      const token = `demo_${atty.name.replace(/\s+/g, '_').toLowerCase()}_2026`;
      const keyName = atty.name.replace(/\s+/g, '_');
      await dbPool.query(`
        INSERT INTO intakeai_attorneys
          (client_token, attorney_token, name, role, specializations, bio, case_count, status, rotation_order, created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'available',0,NOW())
        ON CONFLICT (attorney_token) DO UPDATE SET
          name=EXCLUDED.name, role=EXCLUDED.role,
          specializations=EXCLUDED.specializations, bio=EXCLUDED.bio,
          case_count=EXCLUDED.case_count
      `, [
        DEMO_FIRM_TOKEN, token, atty.name, atty.role,
        JSON.stringify(atty.specializations), atty.bio, atty.case_count,
      ]);
      inserted.attorneys++;

      const cases = DEMO_CASES[keyName] || [];
      for (const c of cases) {
        await dbPool.query(`
          INSERT INTO intakeai_attorney_cases
            (attorney_token, client_token, case_type, practice_area, title, outcome, year, summary, created_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
          ON CONFLICT DO NOTHING
        `, [token, DEMO_FIRM_TOKEN, c.case_type, c.practice_area, c.title, c.outcome, c.year, c.summary]);
        inserted.cases++;
      }
    }

    res.json({ success: true, firm: 'Harrison, Mitchell & Associates', token: DEMO_FIRM_TOKEN, ...inserted });
  } catch (e) {
    console.error('Demo seed error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/attorneys/:token/cases', async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'Database unavailable' });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_attorney_cases WHERE attorney_token=$1 ORDER BY year DESC, id DESC`,
      [req.params.token]
    );
    res.json({ cases: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/demo/firm', async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'Database unavailable' });
  try {
    const { rows: attorneys } = await dbPool.query(
      `SELECT a.attorney_token, a.name, a.role, a.specializations, a.bio, a.case_count, a.status,
              COUNT(c.id) AS logged_cases
       FROM intakeai_attorneys a
       LEFT JOIN intakeai_attorney_cases c ON c.attorney_token = a.attorney_token
       WHERE a.client_token=$1
       GROUP BY a.id ORDER BY a.role, a.name`,
      [DEMO_FIRM_TOKEN]
    );
    res.json({ firm: 'Harrison, Mitchell & Associates', token: DEMO_FIRM_TOKEN, attorneys });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Outbound Email System ─────────────────────────────────────────────────────
// Collects all emails from leads + migrated clients, sends branded outreach.

async function ensureEmailTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_email_campaigns (
      id           SERIAL PRIMARY KEY,
      client_token TEXT NOT NULL,
      subject      TEXT NOT NULL,
      body_html    TEXT NOT NULL,
      body_text    TEXT,
      from_name    TEXT,
      reply_to     TEXT,
      audience     TEXT DEFAULT 'all',  -- 'all' | 'leads' | 'clients'
      sent_count   INTEGER DEFAULT 0,
      created_by   TEXT,
      created_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_email_sends (
      id           SERIAL PRIMARY KEY,
      campaign_id  INTEGER REFERENCES intakeai_email_campaigns(id) ON DELETE CASCADE,
      client_token TEXT NOT NULL,
      email        TEXT NOT NULL,
      name         TEXT,
      status       TEXT DEFAULT 'sent',  -- 'sent' | 'failed' | 'skipped'
      error        TEXT,
      sent_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_email_sends_client ON intakeai_email_sends(client_token, email)`);
}

// Collect all unique email addresses for a firm
async function collectEmails(clientToken, audience = 'all') {
  const emails = new Map(); // email → { name, source }
  if (!dbPool) return emails;

  if (audience === 'all' || audience === 'leads') {
    const { rows } = await dbPool.query(
      `SELECT DISTINCT ON (LOWER(email)) name, email, 'lead' AS source
       FROM intakeai_leads
       WHERE client_token=$1 AND email IS NOT NULL AND email LIKE '%@%'
       ORDER BY LOWER(email), created_at DESC`,
      [clientToken]
    );
    for (const r of rows) emails.set(r.email.toLowerCase(), { name: r.name, email: r.email, source: r.source });
  }

  if (audience === 'all' || audience === 'clients') {
    const { rows } = await dbPool.query(
      `SELECT DISTINCT ON (LOWER(email)) name, email, 'migrated_client' AS source
       FROM intakeai_migrated_clients
       WHERE client_token=$1 AND email IS NOT NULL AND email LIKE '%@%'
       ORDER BY LOWER(email), imported_at DESC`,
      [clientToken]
    );
    for (const r of rows) {
      if (!emails.has(r.email.toLowerCase()))
        emails.set(r.email.toLowerCase(), { name: r.name, email: r.email, source: r.source });
    }
  }

  return emails;
}

// GET /api/firm/email/contacts — all collected emails for this firm
app.get('/api/firm/email/contacts', requireAttorneyAuth, async (req, res) => {
  try {
    const map = await collectEmails(req.attorney.client_token, req.query.audience || 'all');
    const contacts = [...map.values()];
    res.json({ contacts, total: contacts.length });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/firm/email/history — sent campaigns
app.get('/api/firm/email/history', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT c.*, COUNT(s.id) AS total_sends,
              SUM(CASE WHEN s.status='sent' THEN 1 ELSE 0 END) AS sent_ok,
              SUM(CASE WHEN s.status='failed' THEN 1 ELSE 0 END) AS failed
       FROM intakeai_email_campaigns c
       LEFT JOIN intakeai_email_sends s ON s.campaign_id = c.id
       WHERE c.client_token=$1
       GROUP BY c.id ORDER BY c.created_at DESC LIMIT 50`,
      [req.attorney.client_token]
    );
    res.json({ campaigns: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/email/compose — AI drafts an email for the firm
app.post('/api/firm/email/compose', requireAttorneyAuth, async (req, res) => {
  if (!ANTHROPIC_KEY) return res.status(503).json({ error: 'AI not configured' });
  const { purpose, tone = 'professional', firm_name, attorney_name } = req.body || {};
  if (!purpose) return res.status(400).json({ error: 'purpose required' });
  try {
    const resp = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 800,
      system: `You are a legal marketing copywriter. Draft concise, professional outreach emails for law firms.
Return JSON only: { "subject": "...", "body_text": "...", "body_html": "..." }
The HTML should be clean inline-styled email HTML (no external CSS, no scripts).
Personalize with {{name}} wherever a recipient name would go.
The firm name is: ${firm_name || 'our firm'}. Attorney: ${attorney_name || ''}.
Keep emails under 200 words. Never make specific legal promises. Always include an unsubscribe note.`,
      messages: [{
        role: 'user',
        content: `Draft an outreach email for this purpose: ${purpose}\nTone: ${tone}`,
      }],
    });
    const raw = resp.content[0]?.text || '{}';
    const clean = raw.replace(/^```(?:json)?\n?/,'').replace(/\n?```$/,'').trim();
    const draft = JSON.parse(clean);
    res.json(draft);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/email/send — send campaign to collected emails
app.post('/api/firm/email/send', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  if (!SENDGRID_KEY) return res.status(503).json({ error: 'SendGrid not configured — set SENDGRID_API_KEY' });

  const {
    subject, body_html, body_text, from_name,
    reply_to, audience = 'all', preview_only = false,
  } = req.body || {};

  if (!subject || !body_html) return res.status(400).json({ error: 'subject and body_html required' });

  try {
    const emailMap = await collectEmails(req.attorney.client_token, audience);
    const contacts = [...emailMap.values()];

    if (preview_only) return res.json({ contacts, total: contacts.length });
    if (!contacts.length) return res.status(400).json({ error: 'No email addresses found for this firm' });

    // Create campaign record
    const { rows: [campaign] } = await dbPool.query(
      `INSERT INTO intakeai_email_campaigns
         (client_token, subject, body_html, body_text, from_name, reply_to, audience, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.attorney.client_token, subject, body_html, body_text || '',
       from_name || 'IntakeAI', reply_to || req.attorney.email,
       audience, req.attorney.attorney_token]
    );

    // Fire and forget — don't block the response waiting for all sends
    res.json({ ok: true, campaign_id: campaign.id, queued: contacts.length });

    // Send in batches of 10 with a 200ms pause between batches
    const BATCH = 10;
    let sentOk = 0; let failed = 0;
    for (let i = 0; i < contacts.length; i += BATCH) {
      const batch = contacts.slice(i, i + BATCH);
      await Promise.all(batch.map(async (contact) => {
        const personalizedHtml = (body_html || '').replace(/\{\{name\}\}/gi, contact.name || 'there');
        const personalizedText = (body_text || '').replace(/\{\{name\}\}/gi, contact.name || 'there');
        try {
          // Wrap HTML in deliverability-friendly shell with unsubscribe footer
          const firmName = from_name || 'IntakeAI';
          const unsubFooter = `<div style="margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center">
You received this because you contacted ${firmName}. This is not a solicitation.
<br>To stop receiving these emails, reply with "unsubscribe" in the subject line.
</div>`;
          const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
</head><body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="600" style="max-width:600px;background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.08);padding:40px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td>${personalizedHtml}${unsubFooter}</td></tr>
</table></td></tr></table>
</body></html>`;

          const payload = {
            personalizations: [{ to: [{ email: contact.email, name: contact.name || '' }] }],
            from: { email: FROM_EMAIL, name: firmName },
            reply_to: reply_to ? { email: reply_to, name: firmName } : { email: FROM_EMAIL, name: firmName },
            subject,
            // Both parts required — spam filters heavily penalize HTML-only emails
            content: [
              { type: 'text/plain', value: personalizedText || personalizedHtml.replace(/<[^>]+>/g,' ').replace(/\s{2,}/g,' ').trim() + '\n\nTo unsubscribe, reply with "unsubscribe" in the subject.' },
              { type: 'text/html',  value: fullHtml },
            ],
            // Tracking settings — open/click tracking improves deliverability data
            tracking_settings: {
              click_tracking:  { enable: true },
              open_tracking:   { enable: true },
            },
            // Mail settings
            mail_settings: {
              // bypass_list_management unset — respect suppression lists
            },
          };
          const sgRes = await fetch('https://api.sendgrid.com/v3/mail/send', {
            method: 'POST',
            headers: { Authorization: `Bearer ${SENDGRID_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (sgRes.ok || sgRes.status === 202) {
            sentOk++;
            await dbPool.query(
              `INSERT INTO intakeai_email_sends (campaign_id, client_token, email, name, status)
               VALUES ($1,$2,$3,$4,'sent')`,
              [campaign.id, req.attorney.client_token, contact.email, contact.name]
            );
          } else {
            throw new Error(`HTTP ${sgRes.status}`);
          }
        } catch (err) {
          failed++;
          await dbPool.query(
            `INSERT INTO intakeai_email_sends (campaign_id, client_token, email, name, status, error)
             VALUES ($1,$2,$3,$4,'failed',$5)`,
            [campaign.id, req.attorney.client_token, contact.email, contact.name, err.message]
          ).catch(()=>{});
        }
      }));
      if (i + BATCH < contacts.length) await new Promise(r => setTimeout(r, 200));
    }

    // Update campaign sent count
    await dbPool.query(
      `UPDATE intakeai_email_campaigns SET sent_count=$1 WHERE id=$2`,
      [sentOk, campaign.id]
    );
    console.log(`[email] Campaign ${campaign.id}: ${sentOk} sent, ${failed} failed`);
  } catch (e) { if (!res.headersSent) res.status(500).json({ error: e.message }); }
});

// ── Prospect Engine ───────────────────────────────────────────────────────────
// Find law firms by practice area + location via Apollo, verify emails via Hunter.
// Full CRM workflow: search → import → AI email → send → track → follow-up.

async function ensureProspectTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_prospects (
      id               SERIAL PRIMARY KEY,
      client_token     TEXT NOT NULL,
      firm_name        TEXT,
      domain           TEXT,
      website          TEXT,
      practice_area    TEXT,
      city             TEXT,
      state            TEXT,
      phone            TEXT,
      email            TEXT,
      email_verified   BOOLEAN,
      email_deliverable TEXT,
      contact_name     TEXT,
      contact_title    TEXT,
      linkedin_url     TEXT,
      employee_count   INTEGER,
      source           TEXT DEFAULT 'manual',
      source_id        TEXT,
      status           TEXT DEFAULT 'new',
      notes            TEXT,
      follow_up_at     TIMESTAMPTZ,
      imported_at      TIMESTAMPTZ DEFAULT NOW(),
      updated_at       TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_prospects_client ON intakeai_prospects(client_token, status)`);
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_prospect_outreach (
      id           SERIAL PRIMARY KEY,
      prospect_id  INTEGER NOT NULL REFERENCES intakeai_prospects(id) ON DELETE CASCADE,
      client_token TEXT NOT NULL,
      subject      TEXT,
      body_html    TEXT,
      body_text    TEXT,
      status       TEXT DEFAULT 'draft',
      sent_at      TIMESTAMPTZ,
      opened_at    TIMESTAMPTZ,
      replied_at   TIMESTAMPTZ,
      follow_up_at TIMESTAMPTZ,
      sg_message_id TEXT,
      created_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

// Apollo.io people search — finds attorneys by title + location + practice area
async function searchApollo({ practiceArea, state, city, page = 1, perPage = 25 }) {
  if (!APOLLO_KEY) throw new Error('APOLLO_API_KEY not configured');

  // Map IntakeAI practice areas to Apollo industry tags / keywords
  const PA_KEYWORDS = {
    personal_injury:   ['personal injury attorney', 'accident attorney', 'plaintiff attorney'],
    criminal_defense:  ['criminal defense attorney', 'criminal lawyer'],
    family_law:        ['family law attorney', 'divorce attorney', 'custody attorney'],
    immigration:       ['immigration attorney', 'immigration lawyer'],
    employment:        ['employment attorney', 'labor attorney', 'workers compensation'],
    real_estate:       ['real estate attorney', 'property lawyer'],
    estate_planning:   ['estate planning attorney', 'probate attorney', 'trust attorney'],
    business_law:      ['business attorney', 'corporate attorney', 'commercial lawyer'],
    general:           ['attorney', 'lawyer'],
  };

  const titles = PA_KEYWORDS[practiceArea] || PA_KEYWORDS.general;
  const locationParts = [city, state].filter(Boolean).join(', ');

  const body = {
    person_titles: titles,
    organization_industry_tag_ids: [], // Apollo's legal services tag
    q_organization_keyword_tags:   ['law firm', 'legal services', 'law practice'],
    per_page: perPage,
    page,
  };
  if (locationParts) body.person_locations = [locationParts];

  const resp = await fetch('https://api.apollo.io/v1/mixed_people/search', {
    method: 'POST',
    headers: { 'X-Api-Key': APOLLO_KEY, 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
    body: JSON.stringify(body),
  });
  if (!resp.ok) throw new Error(`Apollo API error: ${resp.status}`);
  const data = await resp.json();

  return (data.people || []).map(p => ({
    contact_name:   `${p.first_name || ''} ${p.last_name || ''}`.trim(),
    contact_title:  p.title,
    email:          p.email,
    firm_name:      p.organization?.name,
    domain:         p.organization?.primary_domain,
    website:        p.organization?.website_url,
    city:           p.city || p.organization?.city,
    state:          p.state || p.organization?.state,
    phone:          p.phone_numbers?.[0]?.raw_number || p.organization?.phone,
    employee_count: p.organization?.estimated_num_employees,
    linkedin_url:   p.linkedin_url,
    source_id:      p.id,
    source:         'apollo',
  }));
}

// Hunter.io domain search — find emails at a firm's domain
async function hunterDomainSearch(domain) {
  if (!HUNTER_KEY) return [];
  const resp = await fetch(`https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&api_key=${HUNTER_KEY}&type=personal&limit=5`);
  if (!resp.ok) return [];
  const data = await resp.json();
  return (data.data?.emails || []).map(e => ({
    email: e.value,
    contact_name: `${e.first_name || ''} ${e.last_name || ''}`.trim() || null,
    contact_title: e.position,
    confidence: e.confidence,
  }));
}

// Hunter.io email verifier
async function hunterVerify(email) {
  if (!HUNTER_KEY || !email) return null;
  try {
    const resp = await fetch(`https://api.hunter.io/v2/email-verifier?email=${encodeURIComponent(email)}&api_key=${HUNTER_KEY}`);
    if (!resp.ok) return null;
    const data = await resp.json();
    return {
      verified: data.data?.status === 'valid',
      deliverable: data.data?.result, // 'deliverable' | 'risky' | 'undeliverable'
      score: data.data?.score,
    };
  } catch { return null; }
}

// AI-personalized prospect email
async function composeProspectEmail({ prospect, firmContext, purpose }) {
  if (!ANTHROPIC_KEY) throw new Error('AI not configured');
  const resp = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 600,
    system: `You write short, personalized B2B outreach emails from a law firm technology company.
Keep it under 150 words. No fluff. One clear ask. Sound like a human, not a salesperson.
Return JSON only: { "subject": "...", "body_text": "...", "body_html": "<p>...</p>" }`,
    messages: [{
      role: 'user',
      content: `Write a personalized outreach email.
Recipient: ${prospect.contact_name || 'the team'} at ${prospect.firm_name || 'their firm'}
Practice area: ${prospect.practice_area || 'law'}
Location: ${[prospect.city, prospect.state].filter(Boolean).join(', ') || 'not specified'}
Purpose: ${purpose || 'introduce IntakeAI — AI phone intake that captures leads 24/7 and routes them to the right attorney'}
From: ${firmContext?.name || 'IntakeAI team'}`,
    }],
  });
  const raw = resp.content[0]?.text || '{}';
  const clean = raw.replace(/^```(?:json)?\n?/,'').replace(/\n?```$/,'').trim();
  return JSON.parse(clean);
}

// ── Prospect API endpoints ────────────────────────────────────────────────────

// POST /api/firm/prospect/search — Apollo search
app.post('/api/firm/prospect/search', requireAttorneyAuth, async (req, res) => {
  const { practice_area = 'general', state = '', city = '', page = 1 } = req.body || {};
  if (!APOLLO_KEY) {
    return res.status(503).json({
      error: 'Apollo API key not configured',
      setup: 'Add APOLLO_API_KEY to your Railway environment variables. Get a free key at apollo.io',
    });
  }
  try {
    const results = await searchApollo({ practiceArea: practice_area, state, city, page });
    res.json({ results, page, practice_area, state, city });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/prospect/verify — Hunter email verification
app.post('/api/firm/prospect/verify', requireAttorneyAuth, async (req, res) => {
  const { email, domain } = req.body || {};
  if (!HUNTER_KEY) return res.status(503).json({ error: 'HUNTER_API_KEY not configured' });
  try {
    if (email) {
      const result = await hunterVerify(email);
      return res.json(result || { verified: null, deliverable: 'unknown' });
    }
    if (domain) {
      const emails = await hunterDomainSearch(domain);
      return res.json({ emails });
    }
    res.status(400).json({ error: 'email or domain required' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/prospect/import — save one or many prospects to CRM
app.post('/api/firm/prospect/import', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { prospects } = req.body || {};
  if (!Array.isArray(prospects) || !prospects.length) return res.status(400).json({ error: 'prospects[] required' });

  try {
    const imported = [];
    for (const p of prospects.slice(0, 100)) {
      // Skip if already imported (same source_id or same email for this firm)
      const existing = await dbPool.query(
        `SELECT id FROM intakeai_prospects WHERE client_token=$1 AND (
           (source_id=$2 AND source=$3) OR (email=$4 AND email IS NOT NULL)
         ) LIMIT 1`,
        [req.attorney.client_token, p.source_id || '', p.source || 'manual', p.email || '']
      );
      if (existing.rows.length) { imported.push({ ...p, skipped: true }); continue; }

      const { rows: [row] } = await dbPool.query(
        `INSERT INTO intakeai_prospects
           (client_token, firm_name, domain, website, practice_area, city, state, phone,
            email, contact_name, contact_title, linkedin_url, employee_count, source, source_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING *`,
        [req.attorney.client_token, p.firm_name, p.domain, p.website,
         p.practice_area, p.city, p.state, p.phone, p.email,
         p.contact_name, p.contact_title, p.linkedin_url,
         p.employee_count || null, p.source || 'manual', p.source_id || null]
      );
      imported.push(row);
    }
    res.json({ imported: imported.filter(p => !p.skipped).length, skipped: imported.filter(p => p.skipped).length });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/firm/prospect/list — CRM list with optional status filter
app.get('/api/firm/prospect/list', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { status, practice_area, state } = req.query;
  try {
    let q = `SELECT p.*, COUNT(o.id) AS outreach_count,
                MAX(o.sent_at) AS last_contacted, MAX(o.opened_at) AS last_opened,
                BOOL_OR(o.replied_at IS NOT NULL) AS replied
             FROM intakeai_prospects p
             LEFT JOIN intakeai_prospect_outreach o ON o.prospect_id = p.id
             WHERE p.client_token=$1`;
    const vals = [req.attorney.client_token];
    if (status) { vals.push(status); q += ` AND p.status=$${vals.length}`; }
    if (practice_area) { vals.push(practice_area); q += ` AND p.practice_area=$${vals.length}`; }
    if (state) { vals.push(state); q += ` AND LOWER(p.state) LIKE LOWER($${vals.length})`; }
    q += ' GROUP BY p.id ORDER BY p.imported_at DESC LIMIT 500';
    const { rows } = await dbPool.query(q, vals);
    res.json({ prospects: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/firm/prospect/:id — update status, notes, follow_up
app.patch('/api/firm/prospect/:id', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const allowed = ['status','notes','follow_up_at','email','phone','contact_name','practice_area'];
  const sets = []; const vals = [];
  for (const k of allowed) {
    if (req.body[k] !== undefined) { sets.push(`${k}=$${vals.length+1}`); vals.push(req.body[k]); }
  }
  if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
  vals.push(req.params.id, req.attorney.client_token);
  try {
    const { rows } = await dbPool.query(
      `UPDATE intakeai_prospects SET ${sets.join(',')}, updated_at=NOW()
       WHERE id=$${vals.length-1} AND client_token=$${vals.length} RETURNING *`,
      vals
    );
    if (!rows.length) return res.status(404).json({ error: 'Prospect not found' });
    res.json({ prospect: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/firm/prospect/:id
app.delete('/api/firm/prospect/:id', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    await dbPool.query(
      `DELETE FROM intakeai_prospects WHERE id=$1 AND client_token=$2`,
      [req.params.id, req.attorney.client_token]
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/prospect/compose — AI writes personalized email for one prospect
app.post('/api/firm/prospect/compose', requireAttorneyAuth, async (req, res) => {
  if (!ANTHROPIC_KEY) return res.status(503).json({ error: 'AI not configured' });
  const { prospect_id, purpose } = req.body || {};
  try {
    let prospect = req.body.prospect || null;
    if (prospect_id && dbPool) {
      const { rows: [p] } = await dbPool.query(
        `SELECT * FROM intakeai_prospects WHERE id=$1 AND client_token=$2`,
        [prospect_id, req.attorney.client_token]
      );
      prospect = p;
    }
    if (!prospect) return res.status(400).json({ error: 'prospect or prospect_id required' });
    const draft = await composeProspectEmail({
      prospect,
      firmContext: { name: req.attorney.name },
      purpose,
    });
    res.json(draft);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/firm/prospect/send — send email to one or many prospects
app.post('/api/firm/prospect/send', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  if (!SENDGRID_KEY) return res.status(503).json({ error: 'SendGrid not configured' });

  const { prospect_ids, subject, body_html, body_text, follow_up_days = 3, from_name, reply_to } = req.body || {};
  if (!Array.isArray(prospect_ids) || !prospect_ids.length) return res.status(400).json({ error: 'prospect_ids[] required' });
  if (!subject || !body_html) return res.status(400).json({ error: 'subject and body_html required' });

  try {
    const { rows: prospects } = await dbPool.query(
      `SELECT * FROM intakeai_prospects WHERE id = ANY($1) AND client_token=$2`,
      [prospect_ids, req.attorney.client_token]
    );

    res.json({ ok: true, queued: prospects.length });

    const firmName = from_name || req.attorney.name || 'IntakeAI';
    const replyToEmail = reply_to || req.attorney.email || FROM_EMAIL;
    const followUpAt = new Date(Date.now() + follow_up_days * 86400000);

    for (const prospect of prospects) {
      const personalized = (html) => (html || '')
        .replace(/\{\{name\}\}/gi, prospect.contact_name || 'there')
        .replace(/\{\{firm\}\}/gi, prospect.firm_name || 'your firm');

      const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="580" style="max-width:580px;background:#fff;border-radius:12px;padding:40px" cellpadding="0" cellspacing="0">
<tr><td>${personalized(body_html)}
<div style="margin-top:28px;padding-top:12px;border-top:1px solid #f3f4f6;font-size:11px;color:#9ca3af">
To stop receiving these messages, reply with "unsubscribe".
</div></td></tr></table></td></tr></table></body></html>`;

      try {
        const sgResp = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: { Authorization: `Bearer ${SENDGRID_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: prospect.email, name: prospect.contact_name || '' }] }],
            from: { email: FROM_EMAIL, name: firmName },
            reply_to: { email: replyToEmail, name: firmName },
            subject,
            content: [
              { type: 'text/plain', value: personalized(body_text) || personalized(body_html).replace(/<[^>]+>/g,' ').trim() },
              { type: 'text/html',  value: fullHtml },
            ],
            tracking_settings: { click_tracking: { enable: true }, open_tracking: { enable: true } },
          }),
        });

        if (sgResp.ok || sgResp.status === 202) {
          // Log outreach record
          await dbPool.query(
            `INSERT INTO intakeai_prospect_outreach
               (prospect_id, client_token, subject, body_html, body_text, status, sent_at, follow_up_at)
             VALUES ($1,$2,$3,$4,$5,'sent',NOW(),$6)`,
            [prospect.id, req.attorney.client_token, subject, body_html, body_text, followUpAt]
          );
          // Update prospect status
          await dbPool.query(
            `UPDATE intakeai_prospects SET status='contacted', updated_at=NOW(),
             follow_up_at=$1 WHERE id=$2`,
            [followUpAt, prospect.id]
          );
        }
      } catch { /* individual send failure — continue with rest */ }

      await new Promise(r => setTimeout(r, 150)); // rate limit
    }
  } catch (e) { if (!res.headersSent) res.status(500).json({ error: e.message }); }
});

// GET /api/firm/prospect/export — CSV download
app.get('/api/firm/prospect/export', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT firm_name, contact_name, contact_title, email, email_deliverable,
              phone, website, practice_area, city, state, status, notes,
              imported_at, updated_at
       FROM intakeai_prospects WHERE client_token=$1 ORDER BY imported_at DESC`,
      [req.attorney.client_token]
    );

    const cols = ['firm_name','contact_name','contact_title','email','email_deliverable',
                  'phone','website','practice_area','city','state','status','notes',
                  'imported_at','updated_at'];
    const escape = v => `"${String(v || '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...rows.map(r => cols.map(c => escape(r[c])).join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="prospects-${Date.now()}.csv"`);
    res.send(csv);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/firm/prospect/followups — prospects due for follow-up
app.get('/api/firm/prospect/followups', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT p.*, MAX(o.sent_at) AS last_sent
       FROM intakeai_prospects p
       LEFT JOIN intakeai_prospect_outreach o ON o.prospect_id = p.id
       WHERE p.client_token=$1 AND p.status='contacted'
         AND p.follow_up_at IS NOT NULL AND p.follow_up_at <= NOW()
       GROUP BY p.id
       ORDER BY p.follow_up_at ASC LIMIT 50`,
      [req.attorney.client_token]
    );
    res.json({ followups: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Custom Implementation Requests ───────────────────────────────────────────
// Head attorneys submit requests for firm-specific customizations.
// IntakeAI team is notified immediately; target turnaround is same business day.

async function ensureCustomRequestsTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_custom_requests (
      id              SERIAL PRIMARY KEY,
      client_token    TEXT NOT NULL,
      attorney_token  TEXT NOT NULL,
      attorney_name   TEXT,
      attorney_email  TEXT,
      category        TEXT NOT NULL DEFAULT 'general',
      request_text    TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'pending',
      response_text   TEXT,
      responded_at    TIMESTAMPTZ,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_custom_requests_client ON intakeai_custom_requests(client_token)`);
  console.log('[custom-requests] Table ready');
}

// GET /api/custom-requests — list requests for this firm
app.get('/api/custom-requests', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_custom_requests
       WHERE client_token=$1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.attorney.client_token]
    );
    res.json({ requests: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/custom-requests — submit a new request
app.post('/api/custom-requests', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { category = 'general', request_text } = req.body || {};
  if (!request_text?.trim()) return res.status(400).json({ error: 'Request text required' });

  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_custom_requests
         (client_token, attorney_token, attorney_name, attorney_email, category, request_text)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [
        req.attorney.client_token,
        req.attorney.attorney_token,
        req.attorney.name,
        req.attorney.email,
        category,
        request_text.trim(),
      ]
    );
    const record = rows[0];

    // Notify IntakeAI team
    if (SENDGRID_KEY && NOTIFY_EMAIL) {
      const catLabel = {
        integration: 'Integration', automation: 'Automation', reporting: 'Reporting & Analytics',
        routing: 'Routing Logic', templates: 'Email / SMS Templates', workflow: 'Workflow',
        general: 'General',
      }[category] || category;

      const html = `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:24px">
          <div style="background:#7c3aed;border-radius:12px;padding:20px 24px;margin-bottom:20px">
            <h1 style="color:#fff;margin:0;font-size:18px;font-weight:700">🛠️ New Custom Request</h1>
            <p style="color:#ddd6fe;margin:4px 0 0;font-size:13px">IntakeAI Implementation Queue</p>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px">
            <tr><td style="padding:8px 0;color:#6b7280;width:140px">Firm</td><td style="padding:8px 0;font-weight:600">${req.attorney.name || '—'}</td></tr>
            <tr><td style="padding:8px 0;color:#6b7280">Email</td><td style="padding:8px 0">${req.attorney.email || '—'}</td></tr>
            <tr><td style="padding:8px 0;color:#6b7280">Category</td><td style="padding:8px 0"><span style="background:#ede9fe;color:#7c3aed;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600">${catLabel}</span></td></tr>
            <tr><td style="padding:8px 0;color:#6b7280">Request ID</td><td style="padding:8px 0;font-family:monospace;font-size:12px">#${record.id}</td></tr>
          </table>
          <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:16px;margin-bottom:20px">
            <p style="font-size:12px;color:#6b7280;margin:0 0 8px;font-weight:600;text-transform:uppercase;letter-spacing:.04em">Request</p>
            <p style="margin:0;color:#111827;font-size:15px;line-height:1.6">${request_text.trim().replace(/\n/g, '<br>')}</p>
          </div>
          <p style="font-size:13px;color:#6b7280;margin:0">Target turnaround: <strong style="color:#111827">same business day</strong></p>
        </div>`;
      await sendHtmlEmail(NOTIFY_EMAIL, `[IntakeAI] Custom Request #${record.id} — ${catLabel} (${req.attorney.name || req.attorney.email})`, html, `New custom request from ${req.attorney.name || req.attorney.email}:\n\n${request_text.trim()}`).catch(() => {});
    }

    res.json({ request: record });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Lead Source Analytics ────────────────────────────────────────────────────

// GET /api/enterprise/analytics/sources
app.get('/api/enterprise/analytics/sources', requireAttorneyAuth, async (req, res) => {
  try {
    const ct   = req.attorney.client_token;
    const days = Math.min(365, parseInt(req.query.days) || 30);
    const { rows } = await dbPool.query(`
      SELECT
        COALESCE(l.source, 'unknown')                        AS source,
        COUNT(l.lead_token)                                  AS total,
        COUNT(s.id)                                          AS scored,
        ROUND(AVG(s.score))                                  AS avg_score,
        COUNT(s.id) FILTER (WHERE s.tier = 'hot')            AS hot,
        COUNT(s.id) FILTER (WHERE s.tier = 'warm')           AS warm,
        COUNT(s.id) FILTER (WHERE s.tier = 'cold')           AS cold,
        COUNT(s.id) FILTER (WHERE s.tier = 'disqualified')   AS disqualified,
        COUNT(l.lead_token) FILTER (WHERE l.status IN ('booked','closed','qualified')) AS converted,
        ROUND(AVG(
          CASE WHEN l.first_contacted_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (l.first_contacted_at - l.created_at))/3600
          END
        ), 1)                                                AS avg_response_hours
      FROM intakeai_leads l
      LEFT JOIN intakeai_lead_scores s ON s.lead_token = l.lead_token
      WHERE l.client_token=$1
        AND l.created_at > NOW() - ($2 || ' days')::INTERVAL
        AND COALESCE(l.status,'') != 'archived'
      GROUP BY COALESCE(l.source, 'unknown')
      ORDER BY total DESC
    `, [ct, days]);
    res.json({ sources: rows, days });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/analytics/funnel
app.get('/api/enterprise/analytics/funnel', requireAttorneyAuth, async (req, res) => {
  try {
    const ct   = req.attorney.client_token;
    const days = Math.min(365, parseInt(req.query.days) || 30);
    const { rows } = await dbPool.query(`
      SELECT COALESCE(status,'new') AS status, COUNT(*) AS count
      FROM intakeai_leads
      WHERE client_token=$1
        AND created_at > NOW() - ($2 || ' days')::INTERVAL
        AND COALESCE(status,'') != 'archived'
      GROUP BY COALESCE(status,'new')
      ORDER BY count DESC
    `, [ct, days]);
    const total = rows.reduce((s, r) => s + Number(r.count), 0);
    res.json({ funnel: rows, total, days });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/analytics/trends
app.get('/api/enterprise/analytics/trends', requireAttorneyAuth, async (req, res) => {
  try {
    const ct   = req.attorney.client_token;
    const days = Math.min(90, parseInt(req.query.days) || 30);
    const { rows } = await dbPool.query(`
      SELECT
        DATE_TRUNC('day', created_at)::DATE AS day,
        COUNT(*)                             AS total,
        COUNT(s.id) FILTER (WHERE s.tier='hot')  AS hot,
        COUNT(s.id) FILTER (WHERE s.tier='warm') AS warm
      FROM intakeai_leads l
      LEFT JOIN intakeai_lead_scores s ON s.lead_token=l.lead_token
      WHERE l.client_token=$1
        AND l.created_at > NOW() - ($2 || ' days')::INTERVAL
        AND COALESCE(l.status,'') != 'archived'
      GROUP BY DATE_TRUNC('day', created_at)::DATE
      ORDER BY day ASC
    `, [ct, days]);
    res.json({ trends: rows, days });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/analytics/breakdown?by=case_type|office
app.get('/api/enterprise/analytics/breakdown', requireAttorneyAuth, async (req, res) => {
  try {
    const ct   = req.attorney.client_token;
    const by   = req.query.by === 'office' ? 'office' : 'case_type';
    const days = Math.min(365, parseInt(req.query.days) || 30);
    const col  = by === 'office' ? `COALESCE(l.office_id,'(none)')` : `COALESCE(l.case_type,'Unknown')`;
    const { rows } = await dbPool.query(`
      SELECT
        ${col}                                               AS label,
        COUNT(l.lead_token)                                  AS total,
        ROUND(AVG(s.score))                                  AS avg_score,
        COUNT(s.id) FILTER (WHERE s.tier='hot')              AS hot,
        COUNT(l.lead_token) FILTER (WHERE l.status IN ('booked','closed','qualified')) AS converted
      FROM intakeai_leads l
      LEFT JOIN intakeai_lead_scores s ON s.lead_token=l.lead_token
      WHERE l.client_token=$1
        AND l.created_at > NOW() - ($2 || ' days')::INTERVAL
        AND COALESCE(l.status,'') != 'archived'
      GROUP BY ${col}
      ORDER BY total DESC
      LIMIT 20
    `, [ct, days]);
    res.json({ rows, by, days });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Attorney Performance Scorecards ──────────────────────────────────────────

// GET /api/enterprise/scorecards — all attorneys with aggregated scorecard metrics
// Optional: ?days=30&office_id=
app.get('/api/enterprise/scorecards', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ scorecards: [] });
  const ct    = req.attorney.client_token;
  const days  = Math.min(365, parseInt(req.query.days) || 30);
  const offId = req.query.office_id || '';
  try {
    const offCond = offId ? `AND a.office_id=${parseInt(offId)}` : '';
    const { rows } = await dbPool.query(`
      SELECT
        a.attorney_token,
        a.name,
        a.email,
        a.role,
        COALESCE(o.name, 'No office')                                           AS office_name,
        a.office_id,

        -- Volume
        COUNT(l.lead_token)                                                     AS leads_total,
        COUNT(l.lead_token) FILTER (WHERE l.first_contacted_at IS NOT NULL)    AS leads_contacted,
        COUNT(l.lead_token) FILTER (WHERE l.attorney_status IN ('booked','closed')) AS leads_converted,

        -- Speed (hours to first contact)
        ROUND(
          AVG(EXTRACT(EPOCH FROM (l.first_contacted_at - l.created_at))/3600)
          FILTER (WHERE l.first_contacted_at IS NOT NULL)::NUMERIC, 1)          AS avg_response_hrs,
        ROUND(
          PERCENTILE_CONT(0.5) WITHIN GROUP (
            ORDER BY EXTRACT(EPOCH FROM (l.first_contacted_at - l.created_at))/3600
          ) FILTER (WHERE l.first_contacted_at IS NOT NULL)::NUMERIC, 1)        AS median_response_hrs,

        -- Conversion rates
        ROUND(100.0 * COUNT(l.lead_token) FILTER (WHERE l.attorney_status IN ('booked','closed'))
              / NULLIF(COUNT(l.lead_token), 0), 1)                              AS conversion_rate,
        ROUND(100.0 * COUNT(l.lead_token) FILTER (WHERE l.first_contacted_at IS NOT NULL)
              / NULLIF(COUNT(l.lead_token), 0), 1)                              AS contact_rate,

        -- SLA compliance
        ROUND(100.0 *
          COUNT(l.lead_token) FILTER (
            WHERE l.first_contacted_at IS NOT NULL
              AND l.first_contacted_at - l.created_at
                  <= (COALESCE(o.sla_hours, 4) || ' hours')::INTERVAL
          ) / NULLIF(COUNT(l.lead_token) FILTER (WHERE l.first_contacted_at IS NOT NULL), 0)
        , 1)                                                                    AS sla_pct,

        -- AI Lead Quality (avg score of leads handled)
        ROUND(AVG(s.score)::NUMERIC, 0)                                         AS avg_lead_score,
        COUNT(s.id) FILTER (WHERE s.tier = 'hot')                               AS hot_leads_handled,

        -- Activity notes count
        COUNT(DISTINCT act.id)                                                  AS notes_added,

        -- Current active workload
        (SELECT COUNT(*) FROM intakeai_leads al
         WHERE al.claimed_by = a.attorney_token AND al.client_token = $1
           AND COALESCE(al.attorney_status,'') NOT IN ('closed','not_interested','booked','lost')
        )                                                                        AS active_leads,

        -- Last seen (latest activity)
        MAX(l.created_at)                                                        AS last_lead_at

      FROM intakeai_attorneys a
      LEFT JOIN intakeai_offices o ON o.id = a.office_id::int AND o.client_token = a.client_token
      LEFT JOIN intakeai_leads l
        ON  l.claimed_by   = a.attorney_token
        AND l.client_token = $1
        AND l.created_at  > NOW() - ($2 || ' days')::INTERVAL
      LEFT JOIN intakeai_lead_scores s ON s.lead_token = l.lead_token
      LEFT JOIN intakeai_lead_activity act
        ON  act.attorney_token = a.attorney_token
        AND act.client_token   = $1
        AND act.note_type      = 'note'
        AND act.created_at    > NOW() - ($2 || ' days')::INTERVAL
      WHERE a.client_token = $1 AND a.active = TRUE ${offCond}
      GROUP BY a.attorney_token, a.name, a.email, a.role, o.name, a.office_id
      ORDER BY leads_total DESC NULLS LAST, a.name ASC
    `, [ct, days]);

    // Weekly trend: leads claimed per attorney per week over the period
    const { rows: weeklyRows } = await dbPool.query(`
      SELECT
        claimed_by                                              AS attorney_token,
        DATE_TRUNC('week', created_at)::DATE                   AS week_start,
        COUNT(*)                                               AS leads
      FROM intakeai_leads
      WHERE client_token=$1
        AND created_at > NOW() - ($2 || ' days')::INTERVAL
        AND claimed_by IS NOT NULL
      GROUP BY claimed_by, DATE_TRUNC('week', created_at)
      ORDER BY week_start ASC
    `, [ct, days]);

    // Group weekly data by attorney
    const weeklyByAtty = {};
    for (const r of weeklyRows) {
      if (!weeklyByAtty[r.attorney_token]) weeklyByAtty[r.attorney_token] = [];
      weeklyByAtty[r.attorney_token].push({ week: r.week_start, leads: parseInt(r.leads) });
    }

    // Compute composite score (0-100) for each attorney:
    // contact_rate(30%) + sla_pct(25%) + conversion_rate(25%) + response_speed(20%, inverted hrs)
    const scored = rows.map(r => {
      const contactScore  = Math.min(100, parseFloat(r.contact_rate || 0));
      const slaScore      = Math.min(100, parseFloat(r.sla_pct || 0));
      const convScore     = Math.min(100, parseFloat(r.conversion_rate || 0));
      const responseHrs   = parseFloat(r.avg_response_hrs || 24);
      const speedScore    = Math.max(0, Math.min(100, (1 - responseHrs / 48) * 100));
      const composite     = Math.round(0.3 * contactScore + 0.25 * slaScore + 0.25 * convScore + 0.2 * speedScore);
      return {
        ...r,
        composite_score: composite,
        weekly_trend: weeklyByAtty[r.attorney_token] || [],
      };
    });
    scored.sort((a, b) => b.composite_score - a.composite_score);

    res.json({ scorecards: scored, days });
  } catch (e) {
    console.error('[scorecards] error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/enterprise/scorecards/:token — single attorney deep-dive
app.get('/api/enterprise/scorecards/:token', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ scorecard: null });
  const ct    = req.attorney.client_token;
  const at    = req.params.token;
  const days  = Math.min(365, parseInt(req.query.days) || 30);
  try {
    // Daily lead volume and conversion for sparklines
    const { rows: daily } = await dbPool.query(`
      SELECT
        DATE_TRUNC('day', l.created_at)::DATE         AS day,
        COUNT(*)                                       AS leads,
        COUNT(*) FILTER (WHERE l.attorney_status IN ('booked','closed')) AS converted
      FROM intakeai_leads l
      WHERE l.client_token=$1 AND l.claimed_by=$2
        AND l.created_at > NOW() - ($3 || ' days')::INTERVAL
      GROUP BY 1 ORDER BY 1 ASC
    `, [ct, at, days]);

    // Case type breakdown
    const { rows: byCase } = await dbPool.query(`
      SELECT COALESCE(case_type,'Unknown') AS case_type, COUNT(*) AS total,
             COUNT(*) FILTER (WHERE attorney_status IN ('booked','closed')) AS converted
      FROM intakeai_leads
      WHERE client_token=$1 AND claimed_by=$2
        AND created_at > NOW() - ($3 || ' days')::INTERVAL
      GROUP BY 1 ORDER BY total DESC LIMIT 10
    `, [ct, at, days]);

    // Recent activity notes by this attorney
    const { rows: recentNotes } = await dbPool.query(`
      SELECT body, created_at, lead_token, note_type
      FROM intakeai_lead_activity
      WHERE client_token=$1 AND attorney_token=$2
        AND created_at > NOW() - ($3 || ' days')::INTERVAL
      ORDER BY created_at DESC LIMIT 20
    `, [ct, at, days]);

    // Hourly response time distribution
    const { rows: responseDist } = await dbPool.query(`
      SELECT
        CASE
          WHEN EXTRACT(EPOCH FROM (first_contacted_at - created_at))/3600 < 1  THEN 'Under 1h'
          WHEN EXTRACT(EPOCH FROM (first_contacted_at - created_at))/3600 < 4  THEN '1-4h'
          WHEN EXTRACT(EPOCH FROM (first_contacted_at - created_at))/3600 < 8  THEN '4-8h'
          WHEN EXTRACT(EPOCH FROM (first_contacted_at - created_at))/3600 < 24 THEN '8-24h'
          ELSE 'Over 24h'
        END AS bucket,
        COUNT(*) AS count
      FROM intakeai_leads
      WHERE client_token=$1 AND claimed_by=$2
        AND first_contacted_at IS NOT NULL
        AND created_at > NOW() - ($3 || ' days')::INTERVAL
      GROUP BY 1
      ORDER BY MIN(EXTRACT(EPOCH FROM (first_contacted_at - created_at))) ASC
    `, [ct, at, days]);

    res.json({ daily, by_case: byCase, recent_notes: recentNotes, response_dist: responseDist, days });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Document Template Generator ──────────────────────────────────────────────

async function ensureDocTemplateTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_doc_templates (
      id            SERIAL PRIMARY KEY,
      client_token  TEXT NOT NULL,
      name          TEXT NOT NULL,
      category      TEXT DEFAULT 'general',
      description   TEXT,
      template_body TEXT NOT NULL,
      active        BOOLEAN DEFAULT TRUE,
      created_by    TEXT,
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      updated_at    TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_doc_templates_client ON intakeai_doc_templates(client_token, active);

    CREATE TABLE IF NOT EXISTS intakeai_doc_generations (
      id             SERIAL PRIMARY KEY,
      template_id    INTEGER REFERENCES intakeai_doc_templates(id) ON DELETE SET NULL,
      template_name  TEXT,
      lead_token     TEXT,
      client_token   TEXT NOT NULL,
      attorney_token TEXT,
      generated_body TEXT NOT NULL,
      created_at     TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_doc_gen_lead ON intakeai_doc_generations(lead_token);
    CREATE INDEX IF NOT EXISTS idx_doc_gen_client ON intakeai_doc_generations(client_token, created_at DESC);
  `);
  console.log('[doc-templates] Tables ready');
}

async function generateDocumentFromTemplate(templateId, leadToken, clientToken, attorneyToken) {
  const { rows: [tmpl] } = await dbPool.query(
    `SELECT * FROM intakeai_doc_templates WHERE id=$1 AND client_token=$2 AND active=TRUE`,
    [templateId, clientToken]
  );
  if (!tmpl) throw new Error('Template not found');

  const [{ rows: [lead] }, { rows: [atty] }, { rows: [client] }] = await Promise.all([
    leadToken
      ? dbPool.query(`SELECT * FROM intakeai_leads WHERE lead_token=$1`, [leadToken])
      : { rows: [{}] },
    attorneyToken
      ? dbPool.query(`SELECT * FROM intakeai_attorneys WHERE attorney_token=$1`, [attorneyToken])
      : { rows: [{}] },
    dbPool.query(`SELECT firm_name FROM intakeai_clients WHERE client_token=$1`, [clientToken]),
  ]);

  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const simple = {
    '{{lead.name}}':        lead?.name || '[Client Name]',
    '{{lead.phone}}':       lead?.phone || '[Phone]',
    '{{lead.email}}':       lead?.email || '[Email]',
    '{{lead.case_type}}':   lead?.case_type || '[Case Type]',
    '{{lead.state}}':       lead?.state || '[State]',
    '{{lead.city}}':        lead?.city || '[City]',
    '{{lead.description}}': lead?.description || lead?.notes || '[Case Description]',
    '{{lead.source}}':      lead?.source || '[Source]',
    '{{attorney.name}}':    atty?.name || '[Attorney Name]',
    '{{attorney.email}}':   atty?.email || '[Attorney Email]',
    '{{attorney.phone}}':   atty?.phone || '[Attorney Phone]',
    '{{firm.name}}':        client?.firm_name || '[Firm Name]',
    '{{today}}':            today,
    '{{lead.token}}':       leadToken || '[Lead ID]',
  };

  let body = tmpl.template_body;
  for (const [tag, val] of Object.entries(simple)) {
    body = body.split(tag).join(val);
  }

  // Replace {{ai: ...}} sections using Claude
  const aiRegex = /\{\{ai:\s*(.*?)\}\}/gis;
  const aiMatches = [...body.matchAll(aiRegex)];
  if (aiMatches.length > 0 && ANTHROPIC_KEY) {
    const leadContext = `Client: ${lead?.name || 'Unknown'} | Case: ${lead?.case_type || 'Unknown'} | State: ${lead?.state || 'Unknown'} | Description: ${(lead?.description || lead?.notes || 'Not provided').slice(0, 500)} | Urgency: ${lead?.urgency || 'Unknown'}`;
    for (const match of aiMatches) {
      const instruction = match[1].trim();
      try {
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({
            model: CLAUDE_MODEL,
            max_tokens: 300,
            messages: [{
              role: 'user',
              content: `You are drafting a legal document for ${client?.firm_name || 'a law firm'}.\n\nLead context: ${leadContext}\n\nTask: ${instruction}\n\nWrite ONLY the requested text, nothing else. Be professional and precise.`,
            }],
          }),
        });
        if (r.ok) {
          const d = await r.json();
          const aiText = d.content?.[0]?.text?.trim() || `[${instruction}]`;
          body = body.replace(match[0], aiText);
        } else {
          body = body.replace(match[0], `[${instruction}]`);
        }
      } catch {
        body = body.replace(match[0], `[${instruction}]`);
      }
    }
  } else {
    // No AI key — replace with placeholders
    body = body.replace(aiRegex, (_, instr) => `[${instr.trim()}]`);
  }

  const { rows: [gen] } = await dbPool.query(`
    INSERT INTO intakeai_doc_generations
      (template_id, template_name, lead_token, client_token, attorney_token, generated_body)
    VALUES ($1,$2,$3,$4,$5,$6) RETURNING *
  `, [templateId, tmpl.name, leadToken || null, clientToken, attorneyToken || null, body]);

  return { generation: gen, body };
}

// GET /api/enterprise/doc-templates
app.get('/api/enterprise/doc-templates', requireAttorneyAuth, async (req, res) => {
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_doc_templates WHERE client_token=$1 ORDER BY category, name`,
      [req.attorney.client_token]
    );
    res.json({ templates: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/doc-templates
app.post('/api/enterprise/doc-templates', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const { name, category, description, template_body } = req.body;
  if (!name?.trim() || !template_body?.trim()) return res.status(400).json({ error: 'name and template_body required' });
  try {
    const { rows: [t] } = await dbPool.query(`
      INSERT INTO intakeai_doc_templates (client_token, name, category, description, template_body, created_by)
      VALUES ($1,$2,$3,$4,$5,$6) RETURNING *
    `, [req.attorney.client_token, name.trim(), category || 'general', description || null, template_body.trim(), req.attorney.attorney_token]);
    logAuditReq(req, 'doc_template_created', 'doc_template', t.id);
    res.json({ template: t });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/enterprise/doc-templates/:id
app.patch('/api/enterprise/doc-templates/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const { name, category, description, template_body, active } = req.body;
  try {
    const sets = []; const vals = [req.params.id, req.attorney.client_token];
    if (name        !== undefined) { vals.push(name);          sets.push(`name=$${vals.length}`); }
    if (category    !== undefined) { vals.push(category);      sets.push(`category=$${vals.length}`); }
    if (description !== undefined) { vals.push(description);   sets.push(`description=$${vals.length}`); }
    if (template_body !== undefined) { vals.push(template_body); sets.push(`template_body=$${vals.length}`); }
    if (active      !== undefined) { vals.push(active);        sets.push(`active=$${vals.length}`); }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    sets.push(`updated_at=NOW()`);
    const { rows: [t] } = await dbPool.query(
      `UPDATE intakeai_doc_templates SET ${sets.join(',')} WHERE id=$1 AND client_token=$2 RETURNING *`, vals
    );
    if (!t) return res.status(404).json({ error: 'Not found' });
    logAuditReq(req, 'doc_template_updated', 'doc_template', req.params.id);
    res.json({ template: t });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/enterprise/doc-templates/:id
app.delete('/api/enterprise/doc-templates/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  try {
    await dbPool.query(`DELETE FROM intakeai_doc_templates WHERE id=$1 AND client_token=$2`, [req.params.id, req.attorney.client_token]);
    logAuditReq(req, 'doc_template_deleted', 'doc_template', req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/doc-templates/:id/generate
app.post('/api/enterprise/doc-templates/:id/generate', requireAttorneyAuth, async (req, res) => {
  try {
    const { lead_token } = req.body;
    const result = await generateDocumentFromTemplate(
      parseInt(req.params.id), lead_token || null,
      req.attorney.client_token, req.attorney.attorney_token
    );
    logAuditReq(req, 'doc_generated', 'doc_template', `${req.params.id}→${lead_token || 'no-lead'}`);
    res.json(result);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/doc-generations  (history for a lead or all)
app.get('/api/enterprise/doc-generations', requireAttorneyAuth, async (req, res) => {
  try {
    const ct        = req.attorney.client_token;
    const leadToken = req.query.lead_token;
    const params    = [ct];
    let where = 'WHERE client_token=$1';
    if (leadToken) { params.push(leadToken); where += ` AND lead_token=$${params.length}`; }
    const { rows } = await dbPool.query(
      `SELECT id, template_id, template_name, lead_token, attorney_token, created_at FROM intakeai_doc_generations ${where} ORDER BY created_at DESC LIMIT 50`,
      params
    );
    res.json({ generations: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Firm Broadcasts ──────────────────────────────────────────────────────────

async function ensureBroadcastsTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_broadcasts (
      id               SERIAL PRIMARY KEY,
      client_token     TEXT NOT NULL,
      sender_token     TEXT NOT NULL,
      sender_name      TEXT,
      title            TEXT NOT NULL,
      body             TEXT NOT NULL,
      type             TEXT CHECK(type IN ('info','urgent','policy','training')) DEFAULT 'info',
      target           TEXT CHECK(target IN ('all','office','case_type')) DEFAULT 'all',
      target_value     TEXT,
      send_email       BOOLEAN DEFAULT FALSE,
      recipient_count  INTEGER DEFAULT 0,
      created_at       TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_broadcasts_client ON intakeai_broadcasts(client_token, created_at DESC);

    CREATE TABLE IF NOT EXISTS intakeai_broadcast_reads (
      id             SERIAL PRIMARY KEY,
      broadcast_id   INTEGER REFERENCES intakeai_broadcasts(id) ON DELETE CASCADE,
      attorney_token TEXT NOT NULL,
      read_at        TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(broadcast_id, attorney_token)
    );
    CREATE INDEX IF NOT EXISTS idx_broadcast_reads_atty ON intakeai_broadcast_reads(attorney_token);
  `);
  console.log('[broadcasts] Tables ready');
}

async function sendBroadcastEmails(broadcastId, clientToken) {
  if (!SENDGRID_KEY) return;
  try {
    const { rows: [bc] } = await dbPool.query(
      `SELECT * FROM intakeai_broadcasts WHERE id=$1 AND client_token=$2`, [broadcastId, clientToken]
    );
    if (!bc) return;

    let attyQuery = `SELECT name, email FROM intakeai_attorneys WHERE client_token=$1 AND active=TRUE AND email IS NOT NULL AND email != ''`;
    const params = [clientToken];
    if (bc.target === 'office' && bc.target_value) {
      params.push(bc.target_value);
      attyQuery += ` AND office_id=$2`;
    }
    const { rows: attorneys } = await dbPool.query(attyQuery, params);

    const TYPE_LABEL = { info: 'Announcement', urgent: '⚠️ URGENT', policy: 'Policy Update', training: 'Training Notice' };
    const TYPE_COLOR = { info: '#3b82f6', urgent: '#dc2626', policy: '#7c3aed', training: '#059669' };
    const typeLabel = TYPE_LABEL[bc.type] || 'Announcement';
    const typeColor = TYPE_COLOR[bc.type] || '#3b82f6';

    for (const atty of attorneys) {
      const html = `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:0">
          <div style="background:${typeColor};border-radius:16px 16px 0 0;padding:28px 32px 20px">
            <p style="color:rgba(255,255,255,0.75);font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin:0 0 6px">${typeLabel}</p>
            <h1 style="color:#fff;margin:0;font-size:22px;font-weight:800">${bc.title}</h1>
          </div>
          <div style="background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 16px 16px;padding:32px">
            <p style="color:#374151;font-size:15px;line-height:1.75;margin:0 0 24px;white-space:pre-wrap">${bc.body}</p>
            <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
            <p style="color:#9ca3af;font-size:12px;margin:0">Sent by ${bc.sender_name || 'Firm Admin'} · IntakeAI</p>
          </div>
        </div>`;
      await sendHtmlEmail(atty.email, `[${typeLabel}] ${bc.title}`, html,
        `${typeLabel}: ${bc.title}\n\n${bc.body}\n\n— ${bc.sender_name || 'Firm Admin'}`
      ).catch(() => {});
      await new Promise(r => setTimeout(r, 100));
    }

    await dbPool.query(`UPDATE intakeai_broadcasts SET recipient_count=$1 WHERE id=$2`, [attorneys.length, broadcastId]);
  } catch (e) {
    console.error('[broadcasts] sendBroadcastEmails error:', e.message);
  }
}

// POST /api/enterprise/broadcasts
app.post('/api/enterprise/broadcasts', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const { title, body, type, target, target_value, send_email } = req.body;
  if (!title?.trim() || !body?.trim()) return res.status(400).json({ error: 'title and body required' });
  try {
    const ct = req.attorney.client_token;
    const { rows: [bc] } = await dbPool.query(`
      INSERT INTO intakeai_broadcasts (client_token, sender_token, sender_name, title, body, type, target, target_value, send_email)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *
    `, [ct, req.attorney.attorney_token, req.attorney.name, title.trim(), body.trim(),
        type || 'info', target || 'all', target_value || null, !!send_email]);
    logAuditReq(req, 'broadcast_sent', 'broadcast', bc.id);
    if (send_email) sendBroadcastEmails(bc.id, ct).catch(() => {});
    res.json({ broadcast: bc });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/broadcasts
app.get('/api/enterprise/broadcasts', requireAttorneyAuth, async (req, res) => {
  try {
    const ct   = req.attorney.client_token;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const lim  = 30;
    const off  = (page - 1) * lim;
    const { rows } = await dbPool.query(`
      SELECT b.*,
        (SELECT COUNT(*) FROM intakeai_broadcast_reads r WHERE r.broadcast_id=b.id) AS read_count,
        EXISTS(SELECT 1 FROM intakeai_broadcast_reads r WHERE r.broadcast_id=b.id AND r.attorney_token=$2) AS is_read
      FROM intakeai_broadcasts b
      WHERE b.client_token=$1
      ORDER BY b.created_at DESC
      LIMIT ${lim} OFFSET ${off}
    `, [ct, req.attorney.attorney_token]);
    const { rows: [{ count }] } = await dbPool.query(
      `SELECT COUNT(*) AS count FROM intakeai_broadcasts WHERE client_token=$1`, [ct]
    );
    res.json({ broadcasts: rows, total: Number(count) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/attorney/broadcasts/unread-count
app.get('/api/attorney/broadcasts/unread-count', requireAttorneyAuth, async (req, res) => {
  try {
    const { rows: [{ count }] } = await dbPool.query(`
      SELECT COUNT(*) AS count FROM intakeai_broadcasts b
      WHERE b.client_token=$1
        AND NOT EXISTS (SELECT 1 FROM intakeai_broadcast_reads r WHERE r.broadcast_id=b.id AND r.attorney_token=$2)
    `, [req.attorney.client_token, req.attorney.attorney_token]);
    res.json({ unread: Number(count) });
  } catch (e) { res.json({ unread: 0 }); }
});

// POST /api/attorney/broadcasts/:id/read
app.post('/api/attorney/broadcasts/:id/read', requireAttorneyAuth, async (req, res) => {
  try {
    await dbPool.query(`
      INSERT INTO intakeai_broadcast_reads (broadcast_id, attorney_token)
      VALUES ($1,$2) ON CONFLICT DO NOTHING
    `, [req.params.id, req.attorney.attorney_token]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/broadcasts/:id/reads  (admin — read receipts)
app.get('/api/enterprise/broadcasts/:id/reads', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  try {
    const { rows } = await dbPool.query(`
      SELECT r.attorney_token, r.read_at, a.name AS attorney_name, a.email AS attorney_email
      FROM intakeai_broadcast_reads r
      LEFT JOIN intakeai_attorneys a ON a.attorney_token=r.attorney_token
      WHERE r.broadcast_id=$1
      ORDER BY r.read_at ASC
    `, [req.params.id]);
    res.json({ reads: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Lead Deduplication ───────────────────────────────────────────────────────

async function ensureDuplicatesTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_duplicate_pairs (
      id            SERIAL PRIMARY KEY,
      client_token  TEXT NOT NULL,
      primary_token TEXT NOT NULL,
      dupe_token    TEXT NOT NULL,
      match_types   TEXT[],
      match_score   NUMERIC(4,2),
      status        TEXT CHECK(status IN ('pending','merged','dismissed')) DEFAULT 'pending',
      detected_at   TIMESTAMPTZ DEFAULT NOW(),
      resolved_by   TEXT,
      resolved_at   TIMESTAMPTZ,
      UNIQUE(client_token, primary_token, dupe_token)
    );
    CREATE INDEX IF NOT EXISTS idx_dupe_pairs_client_status ON intakeai_duplicate_pairs(client_token, status);
  `);
  console.log('[dedup] Table ready');
}

async function detectDuplicates(leadToken, clientToken, leadData) {
  if (!dbPool || !clientToken || !leadToken) return;
  try {
    const phoneDigits = (leadData.phone || '').replace(/\D/g, '');
    const emailNorm   = (leadData.email || '').toLowerCase().trim();
    const conditions  = [];
    const params      = [clientToken, leadToken];

    if (phoneDigits.length >= 10) {
      params.push(phoneDigits);
      conditions.push(`REGEXP_REPLACE(COALESCE(phone,''), '[^0-9]', '', 'g') = $${params.length}`);
    }
    if (emailNorm) {
      params.push(emailNorm);
      conditions.push(`LOWER(TRIM(COALESCE(email,''))) = $${params.length}`);
    }
    if (!conditions.length) return;

    const { rows: candidates } = await dbPool.query(`
      SELECT lead_token, name, phone, email, state, case_type, created_at
      FROM intakeai_leads
      WHERE client_token=$1 AND lead_token!=$2
        AND COALESCE(status,'') != 'archived'
        AND created_at > NOW() - INTERVAL '90 days'
        AND (${conditions.join(' OR ')})
      ORDER BY created_at ASC LIMIT 20
    `, params);

    for (const cand of candidates) {
      const matchTypes = [];
      const candPhone = (cand.phone || '').replace(/\D/g, '');
      if (phoneDigits.length >= 10 && candPhone === phoneDigits) matchTypes.push('phone');
      if (emailNorm && (cand.email || '').toLowerCase().trim() === emailNorm) matchTypes.push('email');
      if (!matchTypes.length) continue;

      const score = matchTypes.length === 2 ? 98 : matchTypes[0] === 'phone' ? 90 : 85;
      // Older lead becomes primary
      const candDate = new Date(cand.created_at);
      const newDate  = leadData.created_at ? new Date(leadData.created_at) : new Date();
      const [primaryToken, dupeToken] = newDate >= candDate
        ? [cand.lead_token, leadToken]
        : [leadToken, cand.lead_token];

      await dbPool.query(`
        INSERT INTO intakeai_duplicate_pairs (client_token, primary_token, dupe_token, match_types, match_score)
        VALUES ($1,$2,$3,$4,$5)
        ON CONFLICT (client_token, primary_token, dupe_token) DO NOTHING
      `, [clientToken, primaryToken, dupeToken, matchTypes, score]);
    }
  } catch (e) {
    console.error('[dedup] detectDuplicates error:', e.message);
  }
}

async function mergeLeads(primaryToken, dupeToken, clientToken, resolvedBy) {
  const client = await dbPool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [primary] } = await client.query(
      `SELECT * FROM intakeai_leads WHERE lead_token=$1 AND client_token=$2`, [primaryToken, clientToken]
    );
    const { rows: [dupe] } = await client.query(
      `SELECT * FROM intakeai_leads WHERE lead_token=$1 AND client_token=$2`, [dupeToken, clientToken]
    );
    if (!primary || !dupe) throw new Error('Lead(s) not found');

    // Fill primary's empty fields from dupe
    const fillFields = ['phone','email','address','city','state','zip','notes','description'];
    const setClauses = fillFields
      .filter(f => !primary[f] && dupe[f])
      .map(f => `${f}=COALESCE(${f},$${fillFields.indexOf(f)+2})`);
    if (setClauses.length) {
      await client.query(
        `UPDATE intakeai_leads SET ${setClauses.join(',')} WHERE lead_token=$1`,
        [primaryToken, ...fillFields.map(f => dupe[f])]
      );
    }

    // Archive the duplicate
    await client.query(
      `UPDATE intakeai_leads SET status='archived' WHERE lead_token=$1`, [dupeToken]
    );

    // Re-point related records to primary
    for (const tbl of ['intakeai_followup_enrollments','intakeai_conflict_hits','intakeai_lead_scores','intakeai_lead_alerts']) {
      await client.query(
        `UPDATE ${tbl} SET lead_token=$1 WHERE lead_token=$2`, [primaryToken, dupeToken]
      ).catch(() => {});
    }

    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// GET /api/enterprise/duplicates/stats
app.get('/api/enterprise/duplicates/stats', requireAttorneyAuth, async (req, res) => {
  try {
    const { rows } = await dbPool.query(
      `SELECT status, COUNT(*) AS count FROM intakeai_duplicate_pairs WHERE client_token=$1 GROUP BY status`,
      [req.attorney.client_token]
    );
    const stats = { pending: 0, merged: 0, dismissed: 0 };
    for (const r of rows) stats[r.status] = Number(r.count);
    res.json({ stats });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/duplicates?status=pending&page=1
app.get('/api/enterprise/duplicates', requireAttorneyAuth, async (req, res) => {
  try {
    const ct     = req.attorney.client_token;
    const status = req.query.status || 'pending';
    const page   = Math.max(1, parseInt(req.query.page) || 1);
    const lim    = 30;
    const off    = (page - 1) * lim;
    const { rows } = await dbPool.query(`
      SELECT dp.*,
        p.name AS p_name, p.phone AS p_phone, p.email AS p_email,
        p.case_type AS p_case_type, p.state AS p_state, p.created_at AS p_created,
        p.status AS p_status, p.claimed_by AS p_claimed,
        d.name AS d_name, d.phone AS d_phone, d.email AS d_email,
        d.case_type AS d_case_type, d.state AS d_state, d.created_at AS d_created,
        d.status AS d_status, d.claimed_by AS d_claimed
      FROM intakeai_duplicate_pairs dp
      LEFT JOIN intakeai_leads p ON p.lead_token=dp.primary_token
      LEFT JOIN intakeai_leads d ON d.lead_token=dp.dupe_token
      WHERE dp.client_token=$1 AND dp.status=$2
      ORDER BY dp.detected_at DESC
      LIMIT ${lim} OFFSET ${off}
    `, [ct, status]);
    const { rows: [{ count }] } = await dbPool.query(
      `SELECT COUNT(*) AS count FROM intakeai_duplicate_pairs WHERE client_token=$1 AND status=$2`, [ct, status]
    );
    res.json({ pairs: rows, total: Number(count), page, limit: lim });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/duplicates/:id/merge
app.post('/api/enterprise/duplicates/:id/merge', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  try {
    const ct = req.attorney.client_token;
    const { rows: [pair] } = await dbPool.query(
      `SELECT * FROM intakeai_duplicate_pairs WHERE id=$1 AND client_token=$2`, [req.params.id, ct]
    );
    if (!pair) return res.status(404).json({ error: 'Pair not found' });
    await mergeLeads(pair.primary_token, pair.dupe_token, ct, req.attorney.attorney_token);
    await dbPool.query(
      `UPDATE intakeai_duplicate_pairs SET status='merged', resolved_by=$1, resolved_at=NOW()
       WHERE id=$2`, [req.attorney.attorney_token, pair.id]
    );
    logAuditReq(req, 'lead_merge', 'lead', `${pair.primary_token}←${pair.dupe_token}`);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/duplicates/:id/dismiss
app.post('/api/enterprise/duplicates/:id/dismiss', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  try {
    const ct = req.attorney.client_token;
    const { rowCount } = await dbPool.query(
      `UPDATE intakeai_duplicate_pairs SET status='dismissed', resolved_by=$1, resolved_at=NOW()
       WHERE id=$2 AND client_token=$3`, [req.attorney.attorney_token, req.params.id, ct]
    );
    if (!rowCount) return res.status(404).json({ error: 'Pair not found' });
    logAuditReq(req, 'lead_dupe_dismissed', 'lead', req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/duplicates/scan  (admin — background full scan)
app.post('/api/enterprise/duplicates/scan', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  res.json({ message: 'Duplicate scan started', note: 'Results appear in the Duplicates tab within a minute' });
  (async () => {
    try {
      const { rows: leads } = await dbPool.query(
        `SELECT lead_token, name, phone, email, state, case_type, created_at
         FROM intakeai_leads WHERE client_token=$1 AND COALESCE(status,'') != 'archived'
         AND created_at > NOW() - INTERVAL '90 days'
         ORDER BY created_at DESC LIMIT 500`, [ct]
      );
      for (const lead of leads) {
        await detectDuplicates(lead.lead_token, ct, lead);
        await new Promise(r => setTimeout(r, 50));
      }
      logAuditReq(req, 'dedup_scan', 'leads', `${leads.length} leads scanned`);
    } catch (e) { console.error('[dedup] scan error:', e.message); }
  })();
});

// ── Intake Workflow Automation ────────────────────────────────────────────────

async function ensureWorkflowTables() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_workflow_rules (
      id           SERIAL PRIMARY KEY,
      client_token TEXT NOT NULL,
      name         TEXT NOT NULL,
      description  TEXT,
      trigger_on   TEXT NOT NULL DEFAULT 'lead_created',
      conditions   JSONB NOT NULL DEFAULT '[]',
      actions      JSONB NOT NULL DEFAULT '[]',
      priority     INTEGER NOT NULL DEFAULT 50,
      active       BOOLEAN NOT NULL DEFAULT TRUE,
      fired_count  INTEGER NOT NULL DEFAULT 0,
      last_fired_at TIMESTAMPTZ,
      created_by   TEXT,
      created_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_workflow_rules_client
    ON intakeai_workflow_rules(client_token, active, priority DESC)`);
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_workflow_executions (
      id           SERIAL PRIMARY KEY,
      rule_id      INTEGER REFERENCES intakeai_workflow_rules(id) ON DELETE CASCADE,
      rule_name    TEXT,
      lead_token   TEXT NOT NULL,
      client_token TEXT NOT NULL,
      trigger_on   TEXT,
      conditions_matched JSONB,
      actions_taken      JSONB,
      fired_at     TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_workflow_execs_client
    ON intakeai_workflow_executions(client_token, fired_at DESC)`);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_workflow_execs_lead
    ON intakeai_workflow_executions(lead_token, fired_at DESC)`);
}

// Evaluate and execute matching workflow rules for a lead
// trigger: 'lead_created' | 'score_set' | 'status_changed'
// leadData: { case_type, caller_state, score, source, urgency, attorney_status, ... }
async function evaluateWorkflowRules(leadToken, clientToken, trigger, leadData) {
  if (!dbPool || !leadToken || !clientToken) return;
  try {
    const { rows: rules } = await dbPool.query(
      `SELECT * FROM intakeai_workflow_rules
       WHERE client_token=$1 AND trigger_on=$2 AND active=TRUE
       ORDER BY priority DESC, id ASC`,
      [clientToken, trigger]
    );
    if (!rules.length) return;

    // Fetch current lead state for evaluating conditions
    const { rows: leads } = await dbPool.query(
      `SELECT l.*, s.score AS ai_score, s.tier, s.urgency AS ai_urgency
       FROM intakeai_leads l
       LEFT JOIN intakeai_lead_scores s ON s.lead_token=l.lead_token
       WHERE l.lead_token=$1`,
      [leadToken]
    );
    if (!leads.length) return;
    const lead = { ...leads[0], ...leadData }; // merge runtime data over DB state

    const evalCondition = (cond) => {
      const raw = lead[cond.field] ?? lead['ai_score'];
      const fieldMap = {
        case_type: lead.case_type, state: lead.caller_state,
        score: parseFloat(lead.ai_score ?? lead.score ?? 0),
        source: lead.source, urgency: lead.urgency || lead.ai_urgency,
        status: lead.attorney_status || lead.status,
        tier: lead.tier,
      };
      const val = fieldMap[cond.field];
      switch (cond.op) {
        case 'equals':      return String(val || '').toLowerCase() === String(cond.value || '').toLowerCase();
        case 'not_equals':  return String(val || '').toLowerCase() !== String(cond.value || '').toLowerCase();
        case 'contains':    return String(val || '').toLowerCase().includes(String(cond.value || '').toLowerCase());
        case 'gte':         return parseFloat(val ?? 0) >= parseFloat(cond.value ?? 0);
        case 'lte':         return parseFloat(val ?? 0) <= parseFloat(cond.value ?? 0);
        case 'gt':          return parseFloat(val ?? 0) > parseFloat(cond.value ?? 0);
        case 'lt':          return parseFloat(val ?? 0) < parseFloat(cond.value ?? 0);
        case 'is_empty':    return !val;
        case 'is_set':      return !!val;
        default:            return false;
      }
    };

    for (const rule of rules) {
      const conditions = Array.isArray(rule.conditions) ? rule.conditions : [];
      const actions    = Array.isArray(rule.actions)    ? rule.actions    : [];

      // All conditions must pass (AND logic); empty conditions = always fires
      const allPassed = conditions.length === 0 || conditions.every(evalCondition);
      if (!allPassed) continue;

      const actionsTaken = [];

      for (const action of actions) {
        try {
          switch (action.type) {
            case 'assign_attorney': {
              if (!action.value) break;
              await dbPool.query(
                `UPDATE intakeai_leads SET claimed_by=$1, attorney_status='new'
                 WHERE lead_token=$2 AND client_token=$3 AND claimed_by IS NULL`,
                [action.value, leadToken, clientToken]
              );
              actionsTaken.push({ type: 'assign_attorney', value: action.value, ok: true });
              logLeadActivity(leadToken, clientToken, 'assignment',
                `Auto-assigned by workflow rule "${rule.name}"`,
                { rule_id: rule.id, attorney_token: action.value }
              ).catch(() => {});
              break;
            }
            case 'assign_office': {
              if (!action.value) break;
              await dbPool.query(
                `UPDATE intakeai_leads SET office_id=$1 WHERE lead_token=$2 AND client_token=$3`,
                [parseInt(action.value), leadToken, clientToken]
              );
              actionsTaken.push({ type: 'assign_office', value: action.value, ok: true });
              break;
            }
            case 'set_priority': {
              // Store as urgency override
              const urgVal = ['immediate','high','medium','low'].includes(action.value) ? action.value : 'high';
              await dbPool.query(
                `UPDATE intakeai_leads SET urgency=$1 WHERE lead_token=$2 AND client_token=$3`,
                [urgVal, leadToken, clientToken]
              );
              actionsTaken.push({ type: 'set_priority', value: urgVal, ok: true });
              break;
            }
            case 'escalate': {
              // Mark with escalation note
              logLeadActivity(leadToken, clientToken, 'status_change',
                `Escalated by workflow rule "${rule.name}"`,
                { rule_id: rule.id, escalated: true }
              ).catch(() => {});
              actionsTaken.push({ type: 'escalate', ok: true });
              break;
            }
            case 'tag': {
              if (!action.value) break;
              // Append tag to description suffix (lightweight tagging)
              await dbPool.query(
                `UPDATE intakeai_leads
                 SET description=COALESCE(description,'') || $1
                 WHERE lead_token=$2 AND client_token=$3
                   AND (description IS NULL OR description NOT LIKE $4)`,
                [` [tag:${action.value}]`, leadToken, clientToken, `%[tag:${action.value}]%`]
              );
              actionsTaken.push({ type: 'tag', value: action.value, ok: true });
              break;
            }
            case 'log_note': {
              if (!action.value) break;
              logLeadActivity(leadToken, clientToken, 'note',
                action.value,
                { rule_id: rule.id, automated: true }
              ).catch(() => {});
              actionsTaken.push({ type: 'log_note', ok: true });
              break;
            }
            default:
              actionsTaken.push({ type: action.type, ok: false, reason: 'unknown action' });
          }
        } catch (err) {
          actionsTaken.push({ type: action.type, ok: false, reason: err.message });
        }
      }

      // Record execution and increment fired_count
      await dbPool.query(
        `INSERT INTO intakeai_workflow_executions
           (rule_id, rule_name, lead_token, client_token, trigger_on, conditions_matched, actions_taken)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [rule.id, rule.name, leadToken, clientToken, trigger,
         JSON.stringify(conditions), JSON.stringify(actionsTaken)]
      );
      await dbPool.query(
        `UPDATE intakeai_workflow_rules SET fired_count=fired_count+1, last_fired_at=NOW() WHERE id=$1`,
        [rule.id]
      );
    }
  } catch (err) {
    console.error('[workflow] evaluateWorkflowRules error:', err.message);
  }
}

// GET /api/enterprise/workflow-rules
app.get('/api/enterprise/workflow-rules', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ rules: [] });
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_workflow_rules WHERE client_token=$1 ORDER BY priority DESC, id ASC`,
      [req.attorney.client_token]
    );
    res.json({ rules: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/workflow-rules
app.post('/api/enterprise/workflow-rules', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { name, description, trigger_on, conditions, actions, priority } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'Name required' });
  const VALID_TRIGGERS = ['lead_created','score_set','status_changed'];
  if (!VALID_TRIGGERS.includes(trigger_on)) return res.status(400).json({ error: 'Invalid trigger' });
  try {
    const { rows } = await dbPool.query(
      `INSERT INTO intakeai_workflow_rules
         (client_token, name, description, trigger_on, conditions, actions, priority, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.attorney.client_token, name.trim(), description?.trim() || null, trigger_on,
       JSON.stringify(Array.isArray(conditions) ? conditions : []),
       JSON.stringify(Array.isArray(actions) ? actions : []),
       parseInt(priority) || 50, req.attorney.attorney_token]
    );
    logAuditReq(req, 'workflow_rule_created', `rule:${rows[0].id}`, name);
    res.json({ rule: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/enterprise/workflow-rules/:id
app.patch('/api/enterprise/workflow-rules/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const allowed = ['name','description','trigger_on','conditions','actions','priority','active'];
  const updates = []; const vals = [];
  for (const key of allowed) {
    if (key in (req.body || {})) {
      updates.push(`${key}=$${vals.length + 1}`);
      vals.push(['conditions','actions'].includes(key) ? JSON.stringify(req.body[key]) : req.body[key]);
    }
  }
  if (!updates.length) return res.status(400).json({ error: 'Nothing to update' });
  try {
    vals.push(req.params.id, req.attorney.client_token);
    const { rows } = await dbPool.query(
      `UPDATE intakeai_workflow_rules SET ${updates.join(', ')}
       WHERE id=$${vals.length - 1} AND client_token=$${vals.length} RETURNING *`,
      vals
    );
    if (!rows.length) return res.status(404).json({ error: 'Rule not found' });
    logAuditReq(req, 'workflow_rule_updated', `rule:${req.params.id}`, JSON.stringify(req.body));
    res.json({ rule: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/enterprise/workflow-rules/:id
app.delete('/api/enterprise/workflow-rules/:id', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  try {
    const { rowCount } = await dbPool.query(
      `DELETE FROM intakeai_workflow_rules WHERE id=$1 AND client_token=$2`,
      [req.params.id, req.attorney.client_token]
    );
    if (!rowCount) return res.status(404).json({ error: 'Rule not found' });
    logAuditReq(req, 'workflow_rule_deleted', `rule:${req.params.id}`, '');
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/workflow-executions?rule_id=&lead_token=&limit=&offset=
app.get('/api/enterprise/workflow-executions', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ executions: [], total: 0 });
  const ct     = req.attorney.client_token;
  const limit  = Math.min(parseInt(req.query.limit) || 50, 200);
  const offset = parseInt(req.query.offset) || 0;
  const conds  = ['client_token=$1']; const vals = [ct];
  if (req.query.rule_id)   { vals.push(req.query.rule_id);   conds.push(`rule_id=$${vals.length}`); }
  if (req.query.lead_token){ vals.push(req.query.lead_token); conds.push(`lead_token=$${vals.length}`); }
  try {
    const { rows } = await dbPool.query(
      `SELECT e.*, l.name AS lead_name, l.case_type
       FROM intakeai_workflow_executions e
       LEFT JOIN intakeai_leads l ON l.lead_token=e.lead_token
       WHERE ${conds.join(' AND ')}
       ORDER BY e.fired_at DESC LIMIT $${vals.length+1} OFFSET $${vals.length+2}`,
      [...vals, limit, offset]
    );
    const { rows: tot } = await dbPool.query(
      `SELECT COUNT(*) AS total FROM intakeai_workflow_executions WHERE ${conds.join(' AND ')}`, vals
    );
    res.json({ executions: rows, total: parseInt(tot[0]?.total || 0) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Lead Activity Timeline ────────────────────────────────────────────────────

async function ensureLeadActivityTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_lead_activity (
      id             SERIAL PRIMARY KEY,
      lead_token     TEXT NOT NULL,
      client_token   TEXT NOT NULL,
      attorney_token TEXT,
      attorney_name  TEXT,
      note_type      TEXT NOT NULL DEFAULT 'note',
      body           TEXT NOT NULL,
      metadata       JSONB,
      created_at     TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_lead_activity_lead
    ON intakeai_lead_activity(lead_token, created_at DESC)`);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_lead_activity_client
    ON intakeai_lead_activity(client_token, created_at DESC)`);
}

// Log a single activity entry — fire-and-forget safe (never throws)
async function logLeadActivity(leadToken, clientToken, noteType, body, metadata = null, attorneyToken = null, attorneyName = null) {
  if (!dbPool || !leadToken || !clientToken) return;
  try {
    await dbPool.query(
      `INSERT INTO intakeai_lead_activity
         (lead_token, client_token, attorney_token, attorney_name, note_type, body, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [leadToken, clientToken, attorneyToken || null, attorneyName || null,
       noteType, body, metadata ? JSON.stringify(metadata) : null]
    );
  } catch { /* never block callers */ }
}

// GET /api/leads/:token/timeline — fetch activity log for a lead
app.get('/api/leads/:token/timeline', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.json({ events: [] });
  const ct = req.attorney.client_token;
  try {
    const { rows } = await dbPool.query(
      `SELECT id, lead_token, attorney_token, attorney_name, note_type, body, metadata, created_at
       FROM intakeai_lead_activity
       WHERE lead_token=$1 AND client_token=$2
       ORDER BY created_at DESC
       LIMIT 200`,
      [req.params.token, ct]
    );
    res.json({ events: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/leads/:token/notes — add a manual note to a lead's timeline
app.post('/api/leads/:token/notes', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { body } = req.body || {};
  if (!body || !body.trim()) return res.status(400).json({ error: 'Note body required' });
  const ct = req.attorney.client_token;
  const at = req.attorney.attorney_token;
  try {
    // Verify lead belongs to this firm
    const { rows: leadRows } = await dbPool.query(
      `SELECT lead_token FROM intakeai_leads WHERE lead_token=$1 AND client_token=$2`,
      [req.params.token, ct]
    );
    if (!leadRows.length) return res.status(404).json({ error: 'Lead not found' });
    await logLeadActivity(req.params.token, ct, 'note', body.trim(), null, at, req.attorney.name);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/enterprise/activity-feed — recent activity across all firm leads (admin)
app.get('/api/enterprise/activity-feed', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin access required' });
  if (!dbPool) return res.json({ events: [] });
  const ct  = req.attorney.client_token;
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  const offset = parseInt(req.query.offset) || 0;
  const noteType = req.query.type || '';
  const leadToken = req.query.lead_token || '';
  try {
    const conditions = ['a.client_token=$1'];
    const vals = [ct];
    if (noteType) { vals.push(noteType); conditions.push(`a.note_type=$${vals.length}`); }
    if (leadToken) { vals.push(leadToken); conditions.push(`a.lead_token=$${vals.length}`); }
    vals.push(limit); vals.push(offset);
    const { rows } = await dbPool.query(
      `SELECT a.id, a.lead_token, a.attorney_token, a.attorney_name, a.note_type,
              a.body, a.metadata, a.created_at,
              l.name AS lead_name, l.case_type, l.attorney_status
       FROM intakeai_lead_activity a
       LEFT JOIN intakeai_leads l ON l.lead_token = a.lead_token
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.created_at DESC
       LIMIT $${vals.length - 1} OFFSET $${vals.length}`,
      vals
    );
    const { rows: totalRow } = await dbPool.query(
      `SELECT COUNT(*) AS total FROM intakeai_lead_activity a WHERE a.client_token=$1`,
      [ct]
    );
    res.json({ events: rows, total: parseInt(totalRow[0]?.total || 0) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── AI Lead Scoring ───────────────────────────────────────────────────────────

async function ensureLeadScoringTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_lead_scores (
      id              SERIAL PRIMARY KEY,
      lead_token      TEXT NOT NULL UNIQUE,
      client_token    TEXT NOT NULL,
      score           INTEGER CHECK(score >= 0 AND score <= 100),
      tier            TEXT CHECK(tier IN ('hot','warm','cold','disqualified')),
      urgency         TEXT CHECK(urgency IN ('immediate','high','medium','low')),
      estimated_value TEXT,
      key_factors     TEXT[],
      reasoning       TEXT,
      scored_at       TIMESTAMPTZ DEFAULT NOW(),
      model_used      TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_lead_scores_client_tier  ON intakeai_lead_scores(client_token, tier);
    CREATE INDEX IF NOT EXISTS idx_lead_scores_client_score ON intakeai_lead_scores(client_token, score DESC);
  `);
  console.log('[scoring] Table ready');
}

async function scoreLeadWithAI(leadToken, clientToken, leadData) {
  if (!ANTHROPIC_KEY || !dbPool || !leadToken || !clientToken) return;
  try {
    const descText = (leadData.message || leadData.description || leadData.notes || '').slice(0, 800);
    const prompt = `You are an expert legal intake analyst for a high-volume personal injury and civil litigation firm. Evaluate this intake lead and return a JSON object ONLY — no prose before or after the JSON.

Lead details:
- Name: ${leadData.name || 'Unknown'}
- Case type: ${leadData.case_type || 'Not specified'}
- Description: ${descText || 'None provided'}
- Location: ${[leadData.city, leadData.state].filter(Boolean).join(', ') || 'Unknown'}
- Urgency stated by caller: ${leadData.urgency || 'Not specified'}
- Preferred contact: ${leadData.preferred_contact || 'Not specified'}
- Source: ${leadData.source || 'Unknown'}

Return ONLY valid JSON matching this schema exactly:
{
  "score": <integer 0-100>,
  "tier": <"hot"|"warm"|"cold"|"disqualified">,
  "urgency": <"immediate"|"high"|"medium"|"low">,
  "estimated_value": <short string like "$50k-$250k" or "High" or "Unknown">,
  "key_factors": [<up to 4 short strings, each under 60 chars>],
  "reasoning": <1-2 sentence plain English explanation>
}

Scoring tiers:
- hot (75-100): Clear liability, serious injury or major damages, statute deadline within 60 days, or high settlement value
- warm (45-74): Viable claim, moderate damages, standard timeline, needs more info
- cold (20-44): Weak or unclear facts, low damages, significant gaps in information
- disqualified (0-19): No jurisdiction, obvious conflict, no viable claim, or abusive/spam submission`;

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 512,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!r.ok) return;
    const d = await r.json();
    const rawText = d.content?.[0]?.text || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return;
    const parsed = JSON.parse(jsonMatch[0]);
    const { score, tier, urgency, estimated_value, key_factors, reasoning } = parsed;
    await dbPool.query(`
      INSERT INTO intakeai_lead_scores
        (lead_token, client_token, score, tier, urgency, estimated_value, key_factors, reasoning, scored_at, model_used)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9)
      ON CONFLICT (lead_token) DO UPDATE SET
        score=EXCLUDED.score, tier=EXCLUDED.tier, urgency=EXCLUDED.urgency,
        estimated_value=EXCLUDED.estimated_value, key_factors=EXCLUDED.key_factors,
        reasoning=EXCLUDED.reasoning, scored_at=NOW(), model_used=EXCLUDED.model_used
    `, [leadToken, clientToken,
        typeof score === 'number' ? Math.min(100, Math.max(0, score)) : null,
        tier || null, urgency || null, estimated_value || null,
        Array.isArray(key_factors) ? key_factors : [], reasoning || null, CLAUDE_MODEL]);
    // Log AI score to activity timeline
    const scoreVal = typeof score === 'number' ? Math.min(100, Math.max(0, score)) : null;
    if (scoreVal !== null) {
      logLeadActivity(leadToken, clientToken, 'score',
        `AI scored ${scoreVal}/100 — ${tier || 'untiered'}${urgency ? `, urgency: ${urgency}` : ''}`,
        { score: scoreVal, tier, urgency }
      ).catch(() => {});
      // Evaluate score_set workflow rules
      evaluateWorkflowRules(leadToken, clientToken, 'score_set',
        { ai_score: scoreVal, tier, urgency }
      ).catch(() => {});
    }
  } catch (e) {
    console.error('[scoring] scoreLeadWithAI error:', e.message);
  }
}

// GET /api/enterprise/lead-scores/distribution
app.get('/api/enterprise/lead-scores/distribution', requireAttorneyAuth, async (req, res) => {
  try {
    const ct = req.attorney.client_token;
    const { rows } = await dbPool.query(`
      SELECT tier, COUNT(*) AS count, ROUND(AVG(score)) AS avg_score
      FROM intakeai_lead_scores WHERE client_token=$1 AND tier IS NOT NULL
      GROUP BY tier
    `, [ct]);
    const total = rows.reduce((s, r) => s + Number(r.count), 0);
    const { rows: [{ avg }] } = await dbPool.query(
      `SELECT ROUND(AVG(score)) AS avg FROM intakeai_lead_scores WHERE client_token=$1 AND score IS NOT NULL`, [ct]
    ).catch(() => ({ rows: [{ avg: null }] }));
    res.json({ distribution: rows, total, overall_avg: avg });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/enterprise/lead-scores  ?tier=hot&page=1&limit=50
app.get('/api/enterprise/lead-scores', requireAttorneyAuth, async (req, res) => {
  try {
    const ct   = req.attorney.client_token;
    const tier = req.query.tier;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const lim  = Math.min(100, parseInt(req.query.limit) || 50);
    const off  = (page - 1) * lim;
    const params = [ct];
    let where = 'WHERE s.client_token=$1';
    if (tier && tier !== 'all') { params.push(tier); where += ` AND s.tier=$${params.length}`; }
    const { rows } = await dbPool.query(`
      SELECT s.*, l.name AS lead_name, l.case_type, l.created_at AS lead_created_at,
             l.claimed_by, l.status AS lead_status
      FROM intakeai_lead_scores s
      LEFT JOIN intakeai_leads l ON l.lead_token=s.lead_token
      ${where}
      ORDER BY s.score DESC NULLS LAST, s.scored_at DESC
      LIMIT ${lim} OFFSET ${off}
    `, params);
    const { rows: [{ count }] } = await dbPool.query(
      `SELECT COUNT(*) AS count FROM intakeai_lead_scores s ${where}`, params
    );
    res.json({ scores: rows, total: Number(count), page, limit: lim });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/leads/:token/score  (attorney can check score on any lead they can access)
app.get('/api/leads/:token/score', requireAttorneyAuth, async (req, res) => {
  try {
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_lead_scores WHERE lead_token=$1 AND client_token=$2`,
      [req.params.token, req.attorney.client_token]
    );
    res.json({ score: rows[0] || null });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/lead-scores/rescore/:token  (admin only — manual rescore)
app.post('/api/enterprise/lead-scores/rescore/:token', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  try {
    const ct = req.attorney.client_token;
    const { rows } = await dbPool.query(
      `SELECT * FROM intakeai_leads WHERE lead_token=$1 AND client_token=$2`, [req.params.token, ct]
    );
    if (!rows.length) return res.status(404).json({ error: 'Lead not found' });
    await scoreLeadWithAI(req.params.token, ct, rows[0]);
    logAuditReq(req, 'lead_rescore', 'lead', req.params.token);
    const { rows: [s] } = await dbPool.query(
      `SELECT * FROM intakeai_lead_scores WHERE lead_token=$1`, [req.params.token]
    );
    res.json({ score: s || null });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/enterprise/lead-scores/bulk-rescore  (admin — rescores unscored leads in background)
app.post('/api/enterprise/lead-scores/bulk-rescore', requireAttorneyAuth, async (req, res) => {
  if (!req.attorney.is_firm_admin) return res.status(403).json({ error: 'Admin only' });
  const ct = req.attorney.client_token;
  // Respond immediately; scoring runs in background
  res.json({ message: 'Bulk rescore started', note: 'Scores will appear as they complete' });
  (async () => {
    try {
      const { rows } = await dbPool.query(`
        SELECT l.* FROM intakeai_leads l
        LEFT JOIN intakeai_lead_scores s ON s.lead_token=l.lead_token
        WHERE l.client_token=$1 AND s.id IS NULL
        ORDER BY l.created_at DESC LIMIT 200
      `, [ct]);
      for (const lead of rows) {
        await scoreLeadWithAI(lead.lead_token, ct, lead);
        await new Promise(r => setTimeout(r, 300)); // rate-limit: ~3 calls/sec
      }
      logAuditReq(req, 'bulk_rescore', 'leads', `${rows.length} leads`);
    } catch (e) { console.error('[scoring] bulk rescore error:', e.message); }
  })();
});

// ── Custom Quote Calculator ───────────────────────────────────────────────────

async function ensureQuoteLeadsTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_quote_leads (
      id                SERIAL PRIMARY KEY,
      firm_name         TEXT NOT NULL,
      email             TEXT NOT NULL,
      phone             TEXT,
      seats             INTEGER NOT NULL DEFAULT 1,
      areas             TEXT,
      monthly_amt       INTEGER NOT NULL,
      retainer_amt      INTEGER NOT NULL,
      notes             TEXT,
      followup_sent_at  TIMESTAMPTZ,
      created_at        TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  console.log('[quote-leads] Table ready');
}

// Runs every hour — sends one follow-up 24 h after quote, exactly once per lead.
async function sendQuoteFollowUps() {
  if (!dbPool || !SENDGRID_KEY) return;
  const { rows } = await dbPool.query(`
    SELECT * FROM intakeai_quote_leads
    WHERE followup_sent_at IS NULL
      AND created_at < NOW() - INTERVAL '24 hours'
    ORDER BY created_at ASC
    LIMIT 20
  `).catch(() => ({ rows: [] }));

  for (const q of rows) {
    const html = `
      <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:0">
        <div style="background:linear-gradient(135deg,#4c1d95,#312e81);border-radius:16px 16px 0 0;padding:28px 32px 20px">
          <p style="color:#c4b5fd;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin:0 0 6px">IntakeAI</p>
          <h1 style="color:#fff;margin:0;font-size:22px;font-weight:800">Still thinking it over?</h1>
        </div>
        <div style="background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 16px 16px;padding:32px">
          <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px">
            Hi ${q.firm_name},
          </p>
          <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 20px">
            You built a quote for <strong>${q.seats} attorney seat${q.seats !== 1 ? 's' : ''}</strong> yesterday —
            <strong>$${q.monthly_amt.toLocaleString()}/month</strong> with a
            <strong>$${q.retainer_amt.toLocaleString()} setup retainer</strong>.
            I wanted to follow up personally and see if you have any questions.
          </p>
          <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px">
            Most firms who request a quote have a few of the same questions — whether it's about how intake actually works on day one,
            what happens when a call comes in at 2am, or how we handle conflict checks. Happy to walk through any of it.
          </p>
          <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:20px 24px;margin-bottom:28px">
            <p style="font-size:13px;font-weight:700;color:#5b21b6;margin:0 0 12px;text-transform:uppercase;letter-spacing:.05em">Your Quote Recap</p>
            <table style="font-size:14px;color:#374151;border-collapse:collapse;width:100%">
              <tr><td style="padding:4px 0;color:#6b7280">Attorney seats</td><td style="text-align:right;font-weight:600">${q.seats}</td></tr>
              <tr><td style="padding:4px 0;color:#6b7280">Monthly</td><td style="text-align:right;font-weight:600">$${q.monthly_amt.toLocaleString()}/mo</td></tr>
              <tr><td style="padding:4px 0;color:#6b7280">Setup retainer</td><td style="text-align:right;font-weight:600">$${q.retainer_amt.toLocaleString()} one-time</td></tr>
              ${q.areas ? `<tr><td style="padding:4px 0;color:#6b7280">Practice areas</td><td style="text-align:right;font-weight:600;font-size:12px">${q.areas}</td></tr>` : ''}
            </table>
          </div>
          <a href="mailto:hello@myintakeai.com?subject=Re: My IntakeAI Quote"
             style="display:block;background:#7c3aed;color:#fff;text-align:center;padding:16px 24px;border-radius:10px;font-weight:700;font-size:15px;text-decoration:none;margin-bottom:16px">
            Reply to This Email →
          </a>
          <p style="text-align:center;font-size:13px;color:#6b7280;margin:0">
            Or call us directly: <a href="tel:+15126768893" style="color:#7c3aed;font-weight:600">+1 (512) 676-8893</a>
          </p>
          <p style="font-size:12px;color:#9ca3af;margin:24px 0 0;line-height:1.6">
            — Shanon Williams, IntakeAI<br>
            <a href="${process.env.APP_URL || 'https://myintakeai.com'}/quote" style="color:#7c3aed">myintakeai.com/quote</a>
          </p>
        </div>
      </div>`;

    await sendHtmlEmail(
      q.email,
      `Following up on your IntakeAI quote — ${q.seats} seat${q.seats !== 1 ? 's' : ''}, $${q.monthly_amt}/mo`,
      html,
      `Hi ${q.firm_name},\n\nYou built a quote yesterday for ${q.seats} attorney seat${q.seats !== 1 ? 's' : ''} — $${q.monthly_amt}/mo + $${q.retainer_amt} setup. Wanted to follow up personally. Any questions? Reply here or call +1 (512) 676-8893.\n\n— Shanon Williams, IntakeAI`
    ).catch(e => console.error('[quote-followup] Email error:', e.message));

    // Notify Shanon that the follow-up went out
    await sendHtmlEmail(
      NOTIFY_EMAIL,
      `[Follow-up sent] ${q.firm_name} — ${q.seats} seat${q.seats !== 1 ? 's' : ''}, $${q.monthly_amt}/mo`,
      `<p style="font-family:system-ui,sans-serif;font-size:14px;color:#374151">Follow-up email sent to <strong>${q.email}</strong> (${q.firm_name}) for their ${q.seats}-seat quote ($${q.monthly_amt}/mo + $${q.retainer_amt} retainer). Quote was built ${new Date(q.created_at).toLocaleDateString()}.</p>`,
      `Follow-up sent to ${q.email} (${q.firm_name}) for their ${q.seats}-seat quote.`
    ).catch(() => {});

    await dbPool.query(
      `UPDATE intakeai_quote_leads SET followup_sent_at=NOW() WHERE id=$1`,
      [q.id]
    ).catch(e => console.error('[quote-followup] DB update error:', e.message));

    console.log(`[quote-followup] Sent to ${q.email} (${q.firm_name})`);
  }
}

// POST /api/quote — prospect submits seat count + contact info from /quote page.
// Saves to DB, emails prospect immediately, notifies Shanon, follow-up auto-fires at 24h.
app.post('/api/quote', async (req, res) => {
  const { seats, areas = [], firmName, email, phone, notes, monthly, retainer, annual } = req.body || {};
  if (!firmName?.trim() || !email?.trim()) return res.status(400).json({ error: 'Firm name and email required' });

  const seatsNum    = Math.max(6, Math.min(25, parseInt(seats, 10) || 6));
  const monthlyAmt  = monthly  || (499 + Math.max(0, seatsNum - 5) * 150);
  const retainerAmt = retainer || (1500 + Math.max(0, seatsNum - 5) * 250);
  const annualAmt   = annual   || monthlyAmt * 12;
  const areasList   = Array.isArray(areas) ? areas.join(', ') : '';

  const quoteHtml = (forProspect) => `
    <div style="font-family:system-ui,sans-serif;max-width:640px;margin:0 auto;padding:0">
      <div style="background:linear-gradient(135deg,#4c1d95,#312e81);border-radius:16px 16px 0 0;padding:32px 32px 24px">
        <p style="color:#c4b5fd;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin:0 0 8px">IntakeAI Custom Quote</p>
        <h1 style="color:#fff;margin:0;font-size:26px;font-weight:800">${firmName}</h1>
        <p style="color:#a5b4fc;margin:8px 0 0;font-size:14px">${seatsNum} attorney seat${seatsNum !== 1 ? 's' : ''} ${areasList ? '&middot; ' + areasList : ''}</p>
      </div>

      <div style="background:#fff;border:1px solid #e5e7eb;border-top:none;padding:32px">
        <table style="width:100%;border-collapse:collapse;margin-bottom:28px">
          <tr style="background:#f9fafb">
            <td style="padding:14px 16px;font-size:14px;color:#374151;border-bottom:1px solid #e5e7eb">Monthly subscription</td>
            <td style="padding:14px 16px;font-size:14px;font-weight:700;color:#111827;text-align:right;border-bottom:1px solid #e5e7eb">$${monthlyAmt.toLocaleString()}/mo</td>
          </tr>
          <tr>
            <td style="padding:14px 16px;font-size:14px;color:#374151;border-bottom:1px solid #e5e7eb">Annual value</td>
            <td style="padding:14px 16px;font-size:14px;color:#374151;text-align:right;border-bottom:1px solid #e5e7eb">$${annualAmt.toLocaleString()}/yr</td>
          </tr>
          <tr style="background:#f5f3ff">
            <td style="padding:14px 16px;font-size:14px;color:#5b21b6;border-bottom:1px solid #e5e7eb"><strong>Setup retainer (one-time)</strong></td>
            <td style="padding:14px 16px;font-size:14px;font-weight:700;color:#5b21b6;text-align:right;border-bottom:1px solid #e5e7eb">$${retainerAmt.toLocaleString()}</td>
          </tr>
          <tr style="background:#4c1d95">
            <td style="padding:16px;font-size:15px;font-weight:700;color:#fff">Total first month</td>
            <td style="padding:16px;font-size:18px;font-weight:800;color:#fff;text-align:right">$${(monthlyAmt + retainerAmt).toLocaleString()}</td>
          </tr>
        </table>

        <h2 style="font-size:14px;font-weight:700;color:#111827;margin:0 0 12px;text-transform:uppercase;letter-spacing:.06em">What the Retainer Covers</h2>
        <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:16px 20px;margin-bottom:20px">
          <p style="font-size:12px;font-weight:700;color:#7c3aed;text-transform:uppercase;letter-spacing:.06em;margin:0 0 10px">Base Platform Setup &mdash; $500</p>
          <ul style="margin:0;padding-left:18px;font-size:13px;color:#374151;line-height:1.8">
            <li>Rachel AI phone line provisioned &amp; configured</li>
            <li>Max AI chat widget deployed on your website</li>
            <li>Firm knowledge base built (practice areas, FAQs, conflict rules)</li>
            <li>Head attorney routing &amp; alert preferences</li>
            <li>AI reasoning engine calibrated to your firm</li>
            <li>Admin dashboard &amp; reporting configured</li>
            <li>Staff orientation session (30 min)</li>
            <li>QA testing + supervised go-live</li>
          </ul>
        </div>
        ${seatsNum > 1 ? `
        <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:16px 20px;margin-bottom:20px">
          <p style="font-size:12px;font-weight:700;color:#4338ca;text-transform:uppercase;letter-spacing:.06em;margin:0 0 10px">Per Additional Seat &mdash; $250 &times; ${seatsNum - 1} = $${((seatsNum - 1) * 250).toLocaleString()}</p>
          <ul style="margin:0;padding-left:18px;font-size:13px;color:#374151;line-height:1.8">
            <li>Attorney intake routing profile</li>
            <li>Practice area question set configured</li>
            <li>SMS + email alert preferences</li>
            <li>Availability schedule &amp; voicemail routing</li>
            <li>Conflict check parameters</li>
          </ul>
        </div>` : ''}

        <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:16px 20px;margin-bottom:28px">
          <p style="font-size:12px;font-weight:700;color:#065f46;text-transform:uppercase;letter-spacing:.06em;margin:0 0 10px">The Math</p>
          <table style="width:100%;font-size:13px;border-collapse:collapse">
            <tr><td style="padding:4px 0;color:#374151">IntakeAI (${seatsNum} seat${seatsNum !== 1 ? 's' : ''})</td><td style="text-align:right;font-weight:600;color:#065f46">$${monthlyAmt}/mo + $${retainerAmt} setup</td></tr>
            <tr><td style="padding:4px 0;color:#374151">Receptionist salary (${seatsNum} FTE)</td><td style="text-align:right;color:#dc2626">$${(seatsNum * 3750).toLocaleString()}+/mo + benefits</td></tr>
            <tr style="border-top:1px solid #a7f3d0"><td style="padding:8px 0 4px;font-weight:700;color:#065f46">Monthly savings</td><td style="text-align:right;font-weight:800;color:#065f46;padding:8px 0 4px">$${((seatsNum * 3750) - monthlyAmt).toLocaleString()}/mo</td></tr>
          </table>
        </div>

        ${forProspect ? `
        <div style="background:#4c1d95;border-radius:12px;padding:20px 24px;text-align:center">
          <p style="color:#ddd6fe;font-size:13px;margin:0 0 12px">Ready to move forward? Reply to this email or reach us directly.</p>
          <a href="mailto:hello@myintakeai.com" style="color:#fff;font-weight:700;font-size:14px">hello@myintakeai.com</a>
          <span style="color:#a5b4fc;margin:0 12px">&middot;</span>
          <a href="tel:+15126768893" style="color:#fff;font-weight:700;font-size:14px">+1 (512) 676-8893</a>
        </div>` : ''}

        ${notes?.trim() ? `<div style="margin-top:20px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:14px 18px"><p style="font-size:12px;color:#6b7280;margin:0 0 6px;font-weight:600;text-transform:uppercase;letter-spacing:.04em">Notes from prospect</p><p style="margin:0;font-size:14px;color:#374151;line-height:1.6">${notes.trim().replace(/\n/g, '<br>')}</p></div>` : ''}
      </div>
    </div>`;

  try {
    await sendHtmlEmail(
      email.trim(),
      `Your IntakeAI Quote — ${seatsNum} attorney seat${seatsNum !== 1 ? 's' : ''}, $${monthlyAmt}/mo`,
      quoteHtml(true),
      `IntakeAI Custom Quote for ${firmName}\n\nSeats: ${seatsNum}\nMonthly: $${monthlyAmt}/mo\nSetup Retainer: $${retainerAmt} one-time\nFirst month total: $${monthlyAmt + retainerAmt}\n\nQuestions? hello@myintakeai.com`
    ).catch(() => {});

    await sendHtmlEmail(
      NOTIFY_EMAIL,
      `[Quote] ${firmName} — ${seatsNum} seat${seatsNum !== 1 ? 's' : ''}, $${monthlyAmt}/mo + $${retainerAmt} retainer`,
      quoteHtml(false),
      `New quote from ${firmName} (${email})\nSeats: ${seatsNum} | Monthly: $${monthlyAmt} | Retainer: $${retainerAmt}${phone ? '\nPhone: ' + phone : ''}${notes ? '\nNotes: ' + notes : ''}`
    ).catch(() => {});

    // Persist to DB so follow-up scheduler can fire 24 h later
    if (dbPool) {
      await dbPool.query(
        `INSERT INTO intakeai_quote_leads (firm_name, email, phone, seats, areas, monthly_amt, retainer_amt, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          firmName.trim(),
          email.trim(),
          phone?.trim() || null,
          seatsNum,
          areasList || null,
          monthlyAmt,
          retainerAmt,
          notes?.trim() || null,
        ]
      ).catch(e => console.error('[quote] DB save error:', e.message));
    }

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Evidence Examination Engine ───────────────────────────────────────────────
// Attorneys upload photos and video frames; the AI acts as a forensic examiner:
// cataloging what's found, flagging what's missing, and surfacing anything that
// requires attorney attention — before it gets missed.

const EVIDENCE_SYSTEM_PROMPT = `You are a forensic evidence examiner advising attorneys. You have deep expertise in accident reconstruction, property damage assessment, crime scene documentation, and legal evidentiary standards.

Analyze this image with the attention of a board-certified forensic specialist preparing a case report. Your job is not to describe — it is to examine.

Answer 9 questions:
1. What type of scene or subject is this?
2. What is clearly present and visible? Be specific — every significant item, condition, marking, or detail.
3. What is MISSING that you would expect in this type of evidence? Name what should be here but isn't.
4. What inconsistencies, anomalies, or red flags demand attorney attention?
5. Are there quality or integrity issues that could reduce evidentiary value in court?
6. Are any timestamps, dates, serial numbers, addresses, or identifiers visible?
7. Are vehicles present? Describe make/model/color/license plate if visible.
8. Are persons visible? Describe (do not attempt to identify by name).
9. What is your professional assessment of this evidence's strength for litigation?

Return ONLY valid JSON — no markdown, no text outside the object:
{
  "scene_type": "accident_scene|property_damage|security_footage|dashcam|medical|document|vehicle|construction|crime_scene|slip_fall|fire_damage|water_damage|other",
  "found": ["specific item or detail 1", "specific item or detail 2"],
  "missing": ["expected item not visible 1", "expected item not visible 2"],
  "flagged": ["inconsistency or red flag requiring attorney review 1"],
  "quality_issues": ["evidentiary quality concern 1"],
  "identifiers": "any timestamps, plate numbers, serial numbers, addresses, or dates visible — or 'none visible'",
  "persons": "description of any visible persons — or 'none visible'",
  "vehicles": "vehicle make/model/color/plate details — or 'none visible'",
  "summary": "2-3 sentence professional evidence assessment written for the attorney",
  "strength": "strong|moderate|weak",
  "confidence": 0-100
}`;

async function ensureEvidenceTable() {
  if (!dbPool) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS intakeai_evidence (
      id              SERIAL PRIMARY KEY,
      client_token    TEXT NOT NULL,
      attorney_token  TEXT,
      lead_id         INTEGER,
      case_id         INTEGER,
      original_name   TEXT,
      file_type       TEXT,
      mime_type       TEXT,
      scene_type      TEXT,
      found_json      TEXT,
      missing_json    TEXT,
      flagged_json    TEXT,
      quality_json    TEXT,
      identifiers     TEXT,
      persons         TEXT,
      vehicles        TEXT,
      strength        TEXT,
      summary         TEXT,
      confidence      INTEGER,
      analysis_json   TEXT,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_evidence_client ON intakeai_evidence(client_token)`);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS idx_evidence_lead   ON intakeai_evidence(lead_id)`);
  console.log('[evidence] Table ready');
}

// POST /api/evidence/analyze — upload image or video; return AI examination
app.post('/api/evidence/analyze', requireAttorneyAuth, lazyEvidenceUpload, async (req, res) => {
  if (!ANTHROPIC_KEY) return res.status(503).json({ error: 'ANTHROPIC_API_KEY not configured' });
  if (!req.file)      return res.status(400).json({ error: 'No file uploaded' });

  const { lead_id, case_id } = req.body || {};
  const { buffer, originalname, mimetype } = req.file;
  const isVideo = mimetype.startsWith('video/');

  try {
    let b64, analysisMime;

    if (isVideo) {
      // Try ffmpeg to extract a key frame; fall back gracefully if unavailable
      let frameBuffer = null;
      try {
        const { execSync } = await import('child_process');
        const { tmpdir }   = await import('os');
        const { writeFileSync, readFileSync, unlinkSync } = await import('fs');
        const tmpIn  = `${tmpdir()}/ev_in_${Date.now()}.mp4`;
        const tmpOut = `${tmpdir()}/ev_out_${Date.now()}.jpg`;
        writeFileSync(tmpIn, buffer);
        // Extract 3 frames (start, middle, end) — use the middle frame
        const duration = (() => {
          try {
            const probe = execSync(`ffprobe -v quiet -show_entries format=duration -of csv=p=0 "${tmpIn}" 2>/dev/null`, { timeout: 5000 }).toString().trim();
            return parseFloat(probe) || 0;
          } catch { return 0; }
        })();
        const seekSec = duration > 4 ? Math.floor(duration / 2) : 0;
        execSync(`ffmpeg -ss ${seekSec} -i "${tmpIn}" -vframes 1 -q:v 2 "${tmpOut}" -y 2>/dev/null`, { timeout: 15000 });
        frameBuffer = readFileSync(tmpOut);
        try { unlinkSync(tmpIn); unlinkSync(tmpOut); } catch { /* cleanup */ }
      } catch {
        // ffmpeg not available — analyze video metadata only
        return res.status(422).json({
          error: 'Video frame extraction unavailable on this server. Please extract a screenshot from the key moment and upload that image instead.',
          hint: 'Export a frame from your video using any video player (pause → screenshot), then upload the screenshot for analysis.',
        });
      }
      b64 = frameBuffer.toString('base64');
      analysisMime = 'image/jpeg';
    } else {
      b64 = buffer.toString('base64');
      analysisMime = mimetype;
    }

    // Call Claude vision with the evidence examination prompt
    const visionRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-5',
        max_tokens: 2000,
        system: EVIDENCE_SYSTEM_PROMPT,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: analysisMime, data: b64 } },
            { type: 'text',  text: `Examine this ${isVideo ? 'video frame' : 'image'} as legal evidence. File: ${originalname}` },
          ],
        }],
      }),
    });

    const vd = await visionRes.json();
    if (!visionRes.ok) throw new Error(vd.error?.message || `Vision API ${visionRes.status}`);

    const raw = (vd.content?.[0]?.text || '{}').trim().replace(/^```json?\n?/,'').replace(/\n?```$/,'').trim();
    let analysis;
    try { analysis = JSON.parse(raw); } catch { analysis = { summary: raw, found: [], missing: [], flagged: [], quality_issues: [], confidence: 50, strength: 'unknown' }; }

    // Persist to DB if pool available
    let recordId = null;
    if (dbPool) {
      const { rows } = await dbPool.query(
        `INSERT INTO intakeai_evidence
           (client_token, attorney_token, lead_id, case_id, original_name, file_type, mime_type,
            scene_type, found_json, missing_json, flagged_json, quality_json,
            identifiers, persons, vehicles, strength, summary, confidence, analysis_json)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
         RETURNING id`,
        [
          req.attorney.client_token,
          req.attorney.attorney_token,
          lead_id ? parseInt(lead_id) : null,
          case_id ? parseInt(case_id) : null,
          originalname,
          isVideo ? 'video' : 'image',
          mimetype,
          analysis.scene_type || 'other',
          JSON.stringify(analysis.found        || []),
          JSON.stringify(analysis.missing       || []),
          JSON.stringify(analysis.flagged       || []),
          JSON.stringify(analysis.quality_issues || []),
          analysis.identifiers || '',
          analysis.persons     || '',
          analysis.vehicles    || '',
          analysis.strength    || 'unknown',
          analysis.summary     || '',
          analysis.confidence  || 50,
          JSON.stringify(analysis),
        ]
      );
      recordId = rows[0]?.id;
    }

    res.json({ id: recordId, analysis, filename: originalname });
  } catch (e) {
    console.error('[evidence] analysis error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/evidence — list evidence for this firm (optionally filter by lead_id)
app.get('/api/evidence', requireAttorneyAuth, async (req, res) => {
  if (!dbPool) return res.status(503).json({ error: 'No database' });
  const { lead_id, case_id } = req.query;
  try {
    let q = `SELECT id, lead_id, case_id, original_name, file_type, scene_type,
                    found_json, missing_json, flagged_json, quality_json,
                    identifiers, persons, vehicles, strength, summary, confidence, created_at
             FROM intakeai_evidence
             WHERE client_token=$1`;
    const params = [req.attorney.client_token];
    if (lead_id) { q += ` AND lead_id=$${params.length+1}`; params.push(parseInt(lead_id)); }
    if (case_id) { q += ` AND case_id=$${params.length+1}`; params.push(parseInt(case_id)); }
    q += ' ORDER BY created_at DESC LIMIT 50';
    const { rows } = await dbPool.query(q, params);
    res.json({ evidence: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Health check (Railway) ────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ── Static frontend ───────────────────────────────────────────────────────────
app.use(express.static(join(__dirname, 'dist')));
app.get('*', (_req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

const httpServer = http.createServer(app);

if (DEEPGRAM_API_KEY) {
  const streamWss = new WebSocketServer({ noServer: true });
  setupStreamWss(streamWss);
  httpServer.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/api/phone/stream') {
      streamWss.handleUpgrade(req, socket, head, (ws) => streamWss.emit('connection', ws, req));
    } else {
      socket.destroy();
    }
  });
}

httpServer.listen(PORT, () => {
  console.log(`IntakeAI on port ${PORT} | notify → ${NOTIFY_EMAIL || '(no email set)'}`);
  initDb()
    .then(() => loadFleetFromDb())
    .then(() => ensureSquarePlans())
    .then(() => ensureEmailTables())
    .then(() => ensureProspectTables())
    .then(() => ensureIntelligenceTables())
    .then(() => ensureReasoningColumns())
    .then(() => ensureCustomRequestsTable())
    .then(() => ensureEvidenceTable())
    .then(() => ensureIntakeScriptsTable())
    .then(() => ensureProBonoTables())
    .then(() => ensureEscalationTables())
    .then(() => ensureAvailabilityTables())
    .then(() => ensureFollowupSequenceTables())
    .then(() => ensureConflictsTable())
    .then(() => ensureWorkflowTables())
    .then(() => ensureLeadActivityTable())
    .then(() => ensureDocTemplateTables())
    .then(() => ensureBroadcastsTables())
    .then(() => ensureDistributionTables())
    .then(() => ensureDuplicatesTable())
    .then(() => ensureLeadScoringTable())
    .then(() => ensureQuoteLeadsTable())
    .then(() => startScheduler())
    .then(() => setTimeout(tryUpgradeClaudeModel, 10_000))
    .then(() => setTimeout(warmTtsCache, 15_000))
    .catch(err => console.error('[startup] DB init error:', err.message));
});
