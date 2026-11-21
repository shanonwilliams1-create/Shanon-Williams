// Jax guard: stops key guessing. Uses express-rate-limit (the standard tool).
// - Wrong keys: each address gets 30 failed tries (401) per 15 minutes on
//   /api/jax, then it's blocked until the window passes. Good requests never count.
// - Invite-link lookups: 30 per 15 minutes per address (each good guess would
//   show an owner's first name).
// Every block is logged as "[jax-guard] blocked" so alarms can watch for it.
import rateLimit from 'express-rate-limit';

const WINDOW_MS = 15 * 60 * 1000;
const blocked = (what) => (req, res, _next, options) => {
  console.warn(`[jax-guard] blocked ${what} from ${req.ip} on ${req.method} ${req.path}`);
  res.status(options.statusCode).json({ error: 'Too many tries. Wait 15 minutes.' });
};

export function registerJaxGuards(app) {
  app.use('/api/jax', rateLimit({
    windowMs: WINDOW_MS,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Only wrong app/admin keys (401) count. A phone whose device secret no
    // longer matches (403, e.g. after a reinstall) must not block the whole
    // household's internet address; device secrets are too long to guess anyway.
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
    skipSuccessfulRequests: true,
    handler: blocked('wrong-key guessing'),
  }));
  app.use('/api/jax/family/invite/', rateLimit({
    windowMs: WINDOW_MS,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: blocked('invite-link guessing'),
  }));
}
