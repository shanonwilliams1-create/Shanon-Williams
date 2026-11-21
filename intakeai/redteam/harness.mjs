// Red-team target: the real Jax route code, mounted the same way server.js
// mounts it, on a throwaway local database filled with fake people.
// Never point this at the live database. Run through redteam/run.sh.
import express from 'express';
import pg from 'pg';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

const DB = process.env.REDTEAM_DB || 'postgres://t:t@localhost/jaxredteam';
if (!/localhost|127\.0\.0\.1/.test(DB)) throw new Error('Red team only runs against a local database.');
process.env.JAX_DATA_KEY = randomBytes(32).toString('base64');
delete process.env.ANTHROPIC_API_KEY; // no real AI calls from the copy
delete process.env.JAX_SALES_UNLOCKED;

export const INGEST_KEY = process.env.REDTEAM_INGEST_KEY || randomBytes(32).toString('hex');
export const ADMIN_KEY = process.env.REDTEAM_ADMIN_KEY || randomBytes(32).toString('hex');
const HMAC = randomBytes(32);
const codeMatches = (a, b) => timingSafeEqual(createHmac('sha256', HMAC).update(String(a)).digest(), createHmac('sha256', HMAC).update(String(b)).digest());

const { ensureJaxStudyTables, registerJaxStudyRoutes, makeJaxDeviceAuth } = await import('../jaxStudy.js');
const { ensureJaxMediaTables, registerJaxMediaRoutes } = await import('../jaxMedia.js');
const { ensureJaxDataTables, registerJaxDataRoutes } = await import('../jaxData.js');
const { ensureJaxAgentTables, registerJaxAgentRoutes } = await import('../jaxAgents.js');
const { ensureJaxFamilyTables, registerJaxFamilyRoutes } = await import('../jaxFamily.js');
const { registerJaxNotesRoutes } = await import('../jaxNotes.js');
const { registerJaxHeldRoutes } = await import('../jaxHeld.js');
const { ensureJaxConsentTable, registerJaxConsentRoutes } = await import('../jaxConsent.js');
const { ensureJaxHealthTables, registerJaxHealthRoutes, setHealthPhotoStripper } = await import('../jaxHealth.js');
const { ensureJaxObserverTables, registerJaxObserverRoutes } = await import('../jaxObserver.js');
const { ensureAuditTable } = await import('../jaxSecure.js');
const { registerJaxGuards } = await import('../jaxGuard.js');
const { ensureJaxContactTable, registerJaxContactRoutes } = await import('../jaxContact.js');
const { ensureJaxFeedbackTable, registerJaxFeedbackRoutes } = await import('../jaxFeedback.js');

export async function startTarget(port = Number(process.env.REDTEAM_PORT || 4777)) {
  const pool = new pg.Pool({ connectionString: DB });
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public');
  for (const f of [ensureJaxStudyTables, ensureAuditTable, ensureJaxMediaTables, ensureJaxDataTables, ensureJaxFamilyTables,
    ensureJaxConsentTable, ensureJaxHealthTables, ensureJaxObserverTables, ensureJaxAgentTables, ensureJaxContactTable, ensureJaxFeedbackTable]) await f(pool);
  setHealthPhotoStripper(async (b, mime) => ({ bytes: b, mime }));

  const app = express();
  // Same order as production (server.js): proxy trust, guards, then body limits.
  app.set('trust proxy', 1);
  registerJaxGuards(app);
  app.use('/api/jax/health', express.json({ limit: '6mb' }));
  app.use('/api/jax', express.json({ limit: '2mb' }));
  app.use(express.json());
  const o = { getPool: () => pool, ingestKey: () => INGEST_KEY, adminKey: () => ADMIN_KEY, codeMatches };
  registerJaxStudyRoutes(app, o);
  registerJaxMediaRoutes(app, express, o);
  registerJaxDataRoutes(app, o);
  registerJaxFamilyRoutes(app, o);
  registerJaxNotesRoutes(app, o);
  registerJaxHeldRoutes(app, o);
  registerJaxConsentRoutes(app, o);
  registerJaxHealthRoutes(app, o);
  registerJaxContactRoutes(app, o);
  registerJaxFeedbackRoutes(app, o);
  registerJaxObserverRoutes(app, { ...o, makeDeviceAuth: makeJaxDeviceAuth });
  registerJaxAgentRoutes(app, o);
  const server = await new Promise(r => { const s = app.listen(port, '127.0.0.1', () => r(s)); });
  return { pool, server, base: `http://127.0.0.1:${port}` };
}
