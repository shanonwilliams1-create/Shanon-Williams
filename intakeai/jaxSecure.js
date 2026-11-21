// HIPAA-ready handling for Brantvale Jax data:
//   1. Encryption: every participant data value Jax stores (answers, sensor and
//      wearable readings, trips, recordings, app names) is encrypted with
//      AES-256-GCM before it reaches the database. Key: JAX_DATA_KEY (32 bytes,
//      base64). Without the key the database holds only scrambled bytes.
//   2. Access control: outside systems read data only through the export route,
//      with a key listed in JAX_APPROVED_SYSTEMS. Only systems marked
//      health:true may read health data.
//   3. Audit log: every read or write of health data is recorded in
//      jax_audit_log: who (system or device), what (kind, records), when.

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'crypto';
import { createReadStream, createWriteStream } from 'fs';
import { open as fsOpen, stat } from 'fs/promises';

const VERSION = 1;
let cachedKey = null;

function key() {
  if (cachedKey) return cachedKey;
  const raw = process.env.JAX_DATA_KEY || '';
  const k = Buffer.from(raw, 'base64');
  if (k.length !== 32) throw new Error('JAX_DATA_KEY must be 32 bytes, base64-encoded');
  cachedKey = k;
  return k;
}
export const encryptionReady = () => {
  try { key(); return true; } catch { return false; }
};

// value (any JSON) -> Buffer [version 1 byte][iv 12][tag 16][ciphertext]
export function seal(value) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(Buffer.from(JSON.stringify(value ?? null))), c.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, c.getAuthTag(), body]);
}
export function open(buf) {
  if (buf == null) return null;
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  if (b[0] !== VERSION) throw new Error('Unknown encryption version');
  const d = createDecipheriv('aes-256-gcm', key(), b.subarray(1, 13));
  d.setAuthTag(b.subarray(13, 29));
  return JSON.parse(Buffer.concat([d.update(b.subarray(29)), d.final()]).toString());
}
// Raw bytes (recordings, photos) in and out, same format.
export function sealBytes(bytes) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(bytes), c.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, c.getAuthTag(), body]);
}
export function openBytes(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  const d = createDecipheriv('aes-256-gcm', key(), b.subarray(1, 13));
  d.setAuthTag(b.subarray(13, 29));
  return Buffer.concat([d.update(b.subarray(29)), d.final()]);
}

// ── Streaming encryption for LARGE files stored on a disk Volume ──────────────
// Big files (long videos) are too large to hold in memory or in a Postgres
// field, so they stream to the Volume. On-disk format differs from sealBytes
// (the GCM tag can't be known until the end of a stream):
//   [VERSION 1][iv 12][ciphertext ...][tag 16]   <- tag at the END
// Encrypt a readable stream straight to a file. Resolves { bytes } (plaintext
// length). Rejects (and the caller deletes the partial file) on error/too big.
export function sealToFile(readable, filePath, maxBytes = 0) {
  return new Promise((resolve, reject) => {
    let settled = false, n = 0;
    const done = (err, val) => { if (settled) return; settled = true; err ? reject(err) : resolve(val); };
    const iv = randomBytes(12);
    let c;
    try { c = createCipheriv('aes-256-gcm', key(), iv); } catch (e) { return done(e); }
    const out = createWriteStream(filePath);
    out.on('error', done);
    c.on('error', done);
    readable.on('error', done);
    // header: version + iv, before any ciphertext
    out.write(Buffer.concat([Buffer.from([VERSION]), iv]));
    readable.on('data', chunk => {
      n += chunk.length;
      if (maxBytes && n > maxBytes) { readable.destroy(); c.destroy(); out.destroy(); done(new Error('too_big')); }
    });
    readable.pipe(c);
    c.pipe(out, { end: false });
    c.on('end', () => { out.end(c.getAuthTag(), () => done(null, { bytes: n })); });
  });
}

// Decrypt a Volume file; returns a Readable stream of the plaintext.
export async function openFile(filePath) {
  const size = (await stat(filePath)).size;
  if (size < 1 + 12 + 16) throw new Error('file too small to be valid');
  const fh = await fsOpen(filePath, 'r');
  let iv, tag;
  try {
    const head = Buffer.alloc(13);
    await fh.read(head, 0, 13, 0);
    if (head[0] !== VERSION) throw new Error('unknown encryption version');
    iv = Buffer.from(head.subarray(1, 13));
    tag = Buffer.alloc(16);
    await fh.read(tag, 0, 16, size - 16);
  } finally {
    await fh.close();
  }
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return createReadStream(filePath, { start: 13, end: size - 16 - 1 }).pipe(d);
}

// Which kinds of data count as health data.
const HEALTH_SAMPLE_KINDS = new Set(['wearable_heart_rate', 'wearable_sleep', 'wearable_steps']);
export const isHealthSample = kind => HEALTH_SAMPLE_KINDS.has(kind);
export const isHealthMedia = kind => kind === 'sleep_sounds';
export const isHealthTopic = topic => topic === 'health';

export async function ensureAuditTable(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jax_audit_log (
      id          BIGSERIAL PRIMARY KEY,
      at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      actor       TEXT NOT NULL,
      action      TEXT NOT NULL,
      data_kind   TEXT NOT NULL,
      device_id   TEXT,
      records     INTEGER NOT NULL DEFAULT 1,
      detail      TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_jax_audit_at ON jax_audit_log(at);
  `).catch(e => console.error('[jax] audit table setup failed:', e.message));
}

// actor: 'device:BV-…', 'system:<name>', 'filter', 'group-matcher'
export async function audit(pool, { actor, action, dataKind, deviceId = null, records = 1, detail = null }) {
  await pool.query(
    `INSERT INTO jax_audit_log (actor, action, data_kind, device_id, records, detail) VALUES ($1,$2,$3,$4,$5,$6)`,
    [actor, action, dataKind, deviceId, records, detail ? String(detail).slice(0, 500) : null]
  );
}

// Approved outside systems: JAX_APPROVED_SYSTEMS = {"name": {"keySha256": "<hex>", "health": true}, ...}
// Keys are stored only as SHA-256 hashes.
export function approvedSystem(name, presentedKey) {
  let systems = {};
  try { systems = JSON.parse(process.env.JAX_APPROVED_SYSTEMS || '{}'); } catch { return null; }
  const s = systems[name];
  if (!s?.keySha256 || !presentedKey) return null;
  const want = Buffer.from(s.keySha256, 'hex');
  const got = createHash('sha256').update(presentedKey).digest();
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { name, health: !!s.health };
}
