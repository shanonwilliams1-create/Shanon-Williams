import express           from 'express';
import cors              from 'cors';
import { createHmac }   from 'crypto';
import pg                from 'pg';
import path              from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app  = express();
const PORT = process.env.PORT || 4000;

const DATABASE_URL     = process.env.DATABASE_URL     || '';
const WEBHOOK_SECRET   = process.env.ANALYTICS_WEBHOOK_SECRET || '';
const INTAKEAI_API_URL = process.env.INTAKEAI_API_URL || 'https://intakeai-production.up.railway.app';

// ── Database ──────────────────────────────────────────────────────────────────
let db = null;
if (DATABASE_URL) {
  db = new pg.Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
  db.on('error', (e) => console.error('DB pool error:', e.message));
}

async function query(sql, params = []) {
  if (!db) throw new Error('No database configured');
  const { rows } = await db.query(sql, params);
  return rows;
}

async function initDb() {
  if (!db) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS analytics_leads (
      id               SERIAL PRIMARY KEY,
      client_token     TEXT NOT NULL,
      lead_id          TEXT,
      source           TEXT,
      case_type        TEXT,
      score            INTEGER,
      city             TEXT,
      state            TEXT,
      zip              TEXT,
      phone            TEXT,
      email            TEXT,
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      consultation_booked  BOOLEAN DEFAULT FALSE,
      client_retained      BOOLEAN DEFAULT FALSE,
      case_value           NUMERIC,
      consultation_date    TIMESTAMPTZ,
      retained_date        TIMESTAMPTZ
    )
  `);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_al_client ON analytics_leads(client_token)`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_al_created ON analytics_leads(created_at)`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS analytics_ad_spend (
      id           SERIAL PRIMARY KEY,
      client_token TEXT NOT NULL,
      channel      TEXT NOT NULL,
      amount       NUMERIC NOT NULL,
      notes        TEXT,
      period_start DATE NOT NULL,
      period_end   DATE NOT NULL,
      created_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await db.query(`ALTER TABLE analytics_ad_spend ADD COLUMN IF NOT EXISTS notes TEXT`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS analytics_subscriptions (
      client_token       TEXT PRIMARY KEY,
      activated_at       TIMESTAMPTZ DEFAULT NOW(),
      commitment_ends_at TIMESTAMPTZ,
      webhook_secret     TEXT,
      active             BOOLEAN DEFAULT TRUE
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS analytics_goals (
      id              SERIAL PRIMARY KEY,
      client_token    TEXT NOT NULL,
      metric          TEXT NOT NULL,
      target          NUMERIC NOT NULL,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  console.log('Analytics DB ready');
}

// ── Auth middleware ────────────────────────────────────────────────────────────
async function requireAuth(req, res, next) {
  const token = req.headers['x-client-token'] || req.query.token;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  if (!db) {
    req.clientToken = token;
    return next();
  }
  const rows = await db.query(
    `SELECT client_token FROM analytics_subscriptions WHERE client_token=$1 AND active=TRUE`,
    [token]
  ).then(r => r.rows).catch(() => []);
  if (!rows.length) return res.status(403).json({ error: 'Subscription not found' });
  req.clientToken = token;
  next();
}

// ── Middleware ─────────────────────────────────────────────────────────────────
app.use(cors());

// Raw body for webhook HMAC
app.use('/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());

// ── Webhook — receives leads from Brantvale connector ─────────────────────────
app.post('/webhook/lead', async (req, res) => {
  res.sendStatus(200);

  const body   = req.body;
  const sig    = req.headers['x-intakeai-signature'] || '';
  const raw    = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  const parsed = Buffer.isBuffer(body) ? JSON.parse(body.toString()) : body;

  // Verify HMAC if secret configured
  if (WEBHOOK_SECRET) {
    const expected = `sha256=${createHmac('sha256', WEBHOOK_SECRET).update(raw).digest('hex')}`;
    if (sig !== expected) { console.warn('Webhook: bad signature'); return; }
  }

  const { lead, event } = parsed;
  if (event !== 'lead.created' || !lead) return;

  // Look up subscription by client_token (passed in lead payload)
  const clientToken = lead.client_token || parsed.client_token;
  if (!clientToken || !db) return;

  try {
    await db.query(
      `INSERT INTO analytics_leads
         (client_token, lead_id, source, case_type, score, city, state, zip, phone, email, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT DO NOTHING`,
      [
        clientToken,
        lead.id || null,
        lead.source || 'unknown',
        lead.case_type || null,
        lead.score || null,
        lead.city || null,
        lead.state || null,
        lead.zip || null,
        lead.phone || null,
        lead.email || null,
        lead.created_at || new Date().toISOString(),
      ]
    );
    console.log(`Analytics: stored lead for ${clientToken} source=${lead.source}`);
  } catch (e) {
    console.error('Analytics webhook DB error:', e.message);
  }
});

// ── Internal activate endpoint (called by Brantvale when firm enables add-on) ──
app.post('/api/activate', async (req, res) => {
  const { client_token, secret } = req.body || {};
  if (!client_token) return res.status(400).json({ error: 'Missing client_token' });
  if (!db) return res.json({ ok: true, message: 'DB not configured — dev mode' });

  const commitmentEnds = new Date();
  commitmentEnds.setMonth(commitmentEnds.getMonth() + 4);

  await db.query(
    `INSERT INTO analytics_subscriptions (client_token, commitment_ends_at, webhook_secret, active)
     VALUES ($1,$2,$3,TRUE)
     ON CONFLICT (client_token) DO UPDATE SET active=TRUE, commitment_ends_at=$2, webhook_secret=$3`,
    [client_token, commitmentEnds.toISOString(), secret || '']
  ).catch(e => console.error('Activate error:', e.message));

  res.json({ ok: true, commitment_ends: commitmentEnds.toISOString() });
});

// ── Overview KPIs ─────────────────────────────────────────────────────────────
app.get('/api/analytics/overview', requireAuth, async (req, res) => {
  const t = req.clientToken;
  const days = parseInt(req.query.days || '30');

  if (!db) return res.json(mockOverview());

  const [total, recent, consultations, retained, bySource, sub] = await Promise.all([
    query(`SELECT COUNT(*) FROM analytics_leads WHERE client_token=$1`, [t]),
    query(`SELECT COUNT(*) FROM analytics_leads WHERE client_token=$1 AND created_at > NOW()-INTERVAL '${days} days'`, [t]),
    query(`SELECT COUNT(*) FROM analytics_leads WHERE client_token=$1 AND consultation_booked=TRUE`, [t]),
    query(`SELECT COUNT(*) FROM analytics_leads WHERE client_token=$1 AND client_retained=TRUE`, [t]),
    query(`SELECT source, COUNT(*) as count FROM analytics_leads WHERE client_token=$1 GROUP BY source ORDER BY count DESC`, [t]),
    query(`SELECT activated_at, commitment_ends_at FROM analytics_subscriptions WHERE client_token=$1`, [t]),
  ]);

  const totalLeads      = parseInt(total[0]?.count || 0);
  const recentLeads     = parseInt(recent[0]?.count || 0);
  const consultBooked   = parseInt(consultations[0]?.count || 0);
  const retainedCount   = parseInt(retained[0]?.count || 0);
  const conversionRate  = totalLeads ? Math.round((consultBooked / totalLeads) * 100) : 0;
  const retentionRate   = consultBooked ? Math.round((retainedCount / consultBooked) * 100) : 0;

  const activatedAt      = sub[0]?.activated_at;
  const commitmentEnds   = sub[0]?.commitment_ends_at;
  const monthsCollecting = activatedAt
    ? Math.floor((Date.now() - new Date(activatedAt)) / (1000 * 60 * 60 * 24 * 30))
    : 0;

  res.json({
    total_leads:      totalLeads,
    recent_leads:     recentLeads,
    consultation_rate: conversionRate,
    retention_rate:   retentionRate,
    leads_by_source:  bySource,
    months_collecting: monthsCollecting,
    commitment_ends:  commitmentEnds,
    report_ready:     monthsCollecting >= 4,
  });
});

// ── Lead trend (daily volume) ─────────────────────────────────────────────────
app.get('/api/analytics/trend', requireAuth, async (req, res) => {
  const t    = req.clientToken;
  const days = parseInt(req.query.days || '30');
  if (!db) return res.json(mockTrend(days));

  const rows = await query(
    `SELECT DATE(created_at) as day, COUNT(*) as count
     FROM analytics_leads
     WHERE client_token=$1 AND created_at > NOW()-INTERVAL '${days} days'
     GROUP BY day ORDER BY day`,
    [t]
  );
  res.json(rows);
});

// ── Funnel ────────────────────────────────────────────────────────────────────
app.get('/api/analytics/funnel', requireAuth, async (req, res) => {
  const t = req.clientToken;
  if (!db) return res.json(mockFunnel());

  const rows = await query(
    `SELECT
       COUNT(*) as leads,
       COUNT(*) FILTER (WHERE consultation_booked) as consultations,
       COUNT(*) FILTER (WHERE client_retained) as retained,
       COALESCE(SUM(case_value) FILTER (WHERE client_retained), 0) as total_case_value
     FROM analytics_leads WHERE client_token=$1`,
    [t]
  );
  res.json(rows[0]);
});

// ── Ad spend ──────────────────────────────────────────────────────────────────
app.get('/api/analytics/spend', requireAuth, async (req, res) => {
  const t = req.clientToken;
  if (!db) return res.json(mockSpend());

  const rows = await query(
    `SELECT channel, SUM(amount) as total
     FROM analytics_ad_spend
     WHERE client_token=$1
     GROUP BY channel ORDER BY total DESC`,
    [t]
  );

  // Join with lead counts per source to get cost-per-lead
  const leads = await query(
    `SELECT source, COUNT(*) as count FROM analytics_leads WHERE client_token=$1 GROUP BY source`,
    [t]
  );
  const leadMap = Object.fromEntries(leads.map(l => [l.source, parseInt(l.count)]));

  res.json(rows.map(r => ({
    channel:       r.channel,
    total_spend:   parseFloat(r.total),
    leads:         leadMap[r.channel] || 0,
    cost_per_lead: leadMap[r.channel] ? Math.round(parseFloat(r.total) / leadMap[r.channel]) : null,
  })));
});

app.post('/api/analytics/spend', requireAuth, async (req, res) => {
  const { channel, amount, period_start, period_end } = req.body || {};
  if (!channel || !amount) return res.status(400).json({ error: 'Missing fields' });
  if (!db) return res.json({ ok: true });

  const { notes } = req.body || {};
  await db.query(
    `INSERT INTO analytics_ad_spend (client_token, channel, amount, notes, period_start, period_end)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [req.clientToken, channel, amount, notes || null,
     period_start || new Date().toISOString().slice(0, 10),
     period_end   || new Date().toISOString().slice(0, 10)]
  );
  res.json({ ok: true });
});

// ── Mark lead converted ───────────────────────────────────────────────────────
app.patch('/api/analytics/lead/:id', requireAuth, async (req, res) => {
  const { consultation_booked, client_retained, case_value } = req.body || {};
  if (!db) return res.json({ ok: true });

  const sets = [];
  const vals = [];
  if (consultation_booked !== undefined) { sets.push(`consultation_booked=$${sets.length+1}`); vals.push(consultation_booked); }
  if (client_retained !== undefined)     { sets.push(`client_retained=$${sets.length+1}`);     vals.push(client_retained); }
  if (case_value !== undefined)          { sets.push(`case_value=$${sets.length+1}`);           vals.push(case_value); }
  if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });

  vals.push(req.params.id, req.clientToken);
  await db.query(
    `UPDATE analytics_leads SET ${sets.join(',')} WHERE id=$${vals.length-1} AND client_token=$${vals.length}`,
    vals
  );
  res.json({ ok: true });
});

// ── Leads list (for conversion tracking) ─────────────────────────────────────
app.get('/api/analytics/leads', requireAuth, async (req, res) => {
  const t      = req.clientToken;
  const limit  = Math.min(parseInt(req.query.limit  || '50'), 200);
  const offset = parseInt(req.query.offset || '0');
  if (!db) return res.json([]);

  const rows = await query(
    `SELECT id, lead_id, source, case_type, score, city, state, created_at,
            consultation_booked, client_retained, case_value
     FROM analytics_leads WHERE client_token=$1
     ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
    [t, limit, offset]
  );
  res.json(rows);
});

// ── Monthly report ────────────────────────────────────────────────────────────
app.get('/api/analytics/report/:month', requireAuth, async (req, res) => {
  const t     = req.clientToken;
  const month = req.params.month; // YYYY-MM
  if (!db) return res.json(mockReport(month));

  const [leads, funnel, spend] = await Promise.all([
    query(
      `SELECT source, case_type, score, city, state, created_at,
              consultation_booked, client_retained, case_value
       FROM analytics_leads
       WHERE client_token=$1 AND TO_CHAR(created_at,'YYYY-MM')=$2
       ORDER BY created_at`,
      [t, month]
    ),
    query(
      `SELECT COUNT(*) as leads,
              COUNT(*) FILTER (WHERE consultation_booked) as consultations,
              COUNT(*) FILTER (WHERE client_retained) as retained,
              COALESCE(SUM(case_value) FILTER (WHERE client_retained),0) as case_value
       FROM analytics_leads WHERE client_token=$1 AND TO_CHAR(created_at,'YYYY-MM')=$2`,
      [t, month]
    ),
    query(
      `SELECT channel, SUM(amount) as spend
       FROM analytics_ad_spend
       WHERE client_token=$1 AND period_start >= $2 AND period_start < $3
       GROUP BY channel`,
      [t, `${month}-01`, `${month}-01`]
    ),
  ]);

  res.json({ month, leads, funnel: funnel[0], spend });
});

// ── Serve frontend ─────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'dist')));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'dist', 'index.html')));

// ── Mock data (dev / no DB) ───────────────────────────────────────────────────
function mockOverview() {
  return {
    total_leads: 87, recent_leads: 23,
    consultation_rate: 38, retention_rate: 62,
    leads_by_source: [
      { source: 'phone', count: '34' },
      { source: 'chat', count: '28' },
      { source: 'lawyers_com', count: '15' },
      { source: 'martindale', count: '10' },
    ],
    months_collecting: 2, report_ready: false,
    commitment_ends: new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString(),
  };
}

function mockTrend(days) {
  const rows = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    rows.push({ day: d.toISOString().slice(0, 10), count: String(Math.floor(Math.random() * 6) + 1) });
  }
  return rows;
}

function mockFunnel() {
  return { leads: '87', consultations: '33', retained: '20', total_case_value: '340000' };
}

function mockSpend() {
  return [
    { channel: 'google_ads',  total_spend: 4200, leads: 18, cost_per_lead: 233 },
    { channel: 'lawyers_com', total_spend: 2800, leads: 15, cost_per_lead: 187 },
    { channel: 'martindale',  total_spend: 1500, leads: 10, cost_per_lead: 150 },
  ];
}

function mockReport(month) {
  return {
    month,
    funnel: { leads: '29', consultations: '11', retained: '7', case_value: '112000' },
    spend:  [{ channel: 'google_ads', spend: '4200' }],
    leads:  [],
  };
}

// ── Start ──────────────────────────────────────────────────────────────────────
initDb().then(() => {
  app.listen(PORT, () => console.log(`Analytics service running on port ${PORT}`));
}).catch(e => {
  console.error('DB init failed:', e.message);
  app.listen(PORT, () => console.log(`Analytics service running on port ${PORT} (no DB)`));
});
