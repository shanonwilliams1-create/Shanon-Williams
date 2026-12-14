// Jax Agent Dashboard — served at /jax-agents (requires X-Jax-Admin header)
// The page itself is public HTML; API calls it makes carry the key the user enters.

export const JAX_AGENT_DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Jax Agent Dashboard</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#0a0a0f;color:#e5e7eb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;min-height:100vh}
  .top{background:#111827;border-bottom:1px solid #1f2937;padding:16px 24px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
  .logo{font-size:18px;font-weight:800;color:#a78bfa;letter-spacing:-0.5px;white-space:nowrap}
  .key-row{display:flex;gap:8px;align-items:center;flex:1;min-width:200px}
  .key-row input{flex:1;background:#1f2937;border:1px solid #374151;border-radius:8px;padding:8px 12px;color:#e5e7eb;font-size:13px;font-family:monospace;outline:none;min-width:0}
  .key-row input:focus{border-color:#7c3aed}
  .btn{background:#7c3aed;color:#fff;border:none;border-radius:8px;padding:8px 16px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
  .btn:hover{background:#6d28d9}
  .btn.sm{padding:5px 10px;font-size:12px}
  .btn.outline{background:transparent;border:1px solid #374151;color:#9ca3af}
  .btn.outline:hover{border-color:#7c3aed;color:#a78bfa}
  .btn.danger{background:#7f1d1d;color:#fca5a5}
  .btn.danger:hover{background:#991b1b}
  .status-row{margin-left:auto;display:flex;align-items:center;gap:10px;font-size:12px;color:#6b7280}
  .dot{width:8px;height:8px;border-radius:50%;background:#374151;display:inline-block}
  .dot.ok{background:#10b981}
  .dot.warn{background:#f59e0b;animation:pulse 1.5s infinite}
  .dot.err{background:#ef4444}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
  .main{padding:24px;max-width:1200px;margin:0 auto}
  .section-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;margin:0 0 12px}
  .grid5{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-bottom:28px}
  .agent-card{background:#111827;border:1px solid #1f2937;border-radius:12px;padding:16px;transition:border-color .2s}
  .agent-card:hover{border-color:#374151}
  .agent-card.running{border-color:#7c3aed44}
  .agent-card.error{border-color:#ef444444}
  .agent-name{font-size:13px;font-weight:700;color:#fff;margin-bottom:2px}
  .agent-title{font-size:11px;color:#6b7280;margin-bottom:12px}
  .stat-row{display:flex;justify-content:space-between;margin-bottom:8px}
  .stat-label{font-size:11px;color:#6b7280}
  .stat-val{font-size:11px;font-weight:700;color:#e5e7eb}
  .stat-val.purple{color:#a78bfa}
  .stat-val.amber{color:#fbbf24}
  .stat-val.green{color:#34d399}
  .stat-val.red{color:#f87171}
  .badge{display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:700;padding:2px 8px;border-radius:20px;margin-bottom:12px}
  .badge.idle{background:#1f2937;color:#6b7280}
  .badge.running{background:#2e1065;color:#a78bfa}
  .badge.done{background:#064e3b;color:#34d399}
  .badge.error{background:#450a0a;color:#f87171}
  .badge.never{background:#1c1917;color:#78716c}
  .run-btn{width:100%;margin-top:12px}
  .divider{border:none;border-top:1px solid #1f2937;margin:28px 0}
  .stats-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:28px}
  .stat-tile{background:#111827;border:1px solid #1f2937;border-radius:10px;padding:14px}
  .tile-num{font-size:26px;font-weight:800;color:#fff;line-height:1}
  .tile-label{font-size:11px;color:#6b7280;margin-top:4px}
  .flags-table{background:#111827;border:1px solid #1f2937;border-radius:10px;overflow:hidden;margin-bottom:28px}
  .flags-table table{width:100%;border-collapse:collapse}
  .flags-table th{background:#1f2937;font-size:11px;font-weight:700;color:#9ca3af;padding:9px 14px;text-align:left;text-transform:uppercase;letter-spacing:.05em}
  .flags-table td{padding:9px 14px;font-size:12px;border-top:1px solid #1f2937;color:#d1d5db;vertical-align:top}
  .flags-table td:first-child{color:#a78bfa;font-weight:700;white-space:nowrap}
  .empty{color:#4b5563;font-size:13px;padding:20px 14px}
  .device-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:28px}
  .device-card{background:#111827;border:1px solid #1f2937;border-radius:12px;padding:16px}
  .device-id{font-size:12px;font-family:monospace;color:#a78bfa;font-weight:700;margin-bottom:4px;word-break:break-all}
  .device-platform{font-size:11px;color:#6b7280;margin-bottom:10px}
  .device-active{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;padding:2px 8px;border-radius:20px;margin-bottom:10px}
  .device-active.fresh{background:#064e3b;color:#34d399}
  .device-active.old{background:#1f2937;color:#6b7280}
  .error-banner{background:#450a0a;border:1px solid #991b1b;border-radius:8px;padding:12px 16px;color:#fca5a5;font-size:13px;margin-bottom:20px;display:none}
  .refresh-info{font-size:11px;color:#4b5563;margin-top:-8px;margin-bottom:20px}
  .time{font-variant-numeric:tabular-nums}
</style>
</head>
<body>

<div class="top">
  <div class="logo">⬡ Jax Agents</div>
  <div class="key-row">
    <input type="password" id="keyInput" placeholder="Admin key (JAX_ADMIN_KEY)" autocomplete="off">
    <button class="btn" onclick="load()">Connect</button>
  </div>
  <div class="status-row">
    <span class="dot" id="statusDot"></span>
    <span id="statusText">Not connected</span>
    <button class="btn outline sm" onclick="load()">↻ Refresh</button>
  </div>
</div>

<div class="main">
  <div class="error-banner" id="errBanner"></div>
  <p class="refresh-info" id="refreshInfo"></p>

  <p class="section-title">Signed-Up Devices</p>
  <div class="device-grid" id="deviceGrid"><div style="color:#4b5563;font-size:13px">Enter your admin key above to connect.</div></div>

  <hr class="divider">
  <p class="section-title">Analysis Agents</p>
  <div class="grid5" id="agentGrid"></div>

  <hr class="divider">
  <p class="section-title">Data Collection Totals</p>
  <div class="stats-grid" id="statsGrid"></div>

  <p class="section-title" style="margin-top:4px">Open Flags (unanswered questions)</p>
  <div class="flags-table" id="flagsBox">
    <div class="empty">Connect to see flags.</div>
  </div>
</div>

<script>
const KEY_STORE = 'jaxAdminKey';
let refreshTimer = null;

function fmt(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
}
function ago(ts) {
  if (!ts) return '—';
  const s = Math.round((Date.now() - new Date(ts)) / 1000);
  if (s < 60) return s + 's ago';
  if (s < 3600) return Math.floor(s/60) + 'm ago';
  if (s < 86400) return Math.round(s/3600*10)/10 + 'h ago';
  return Math.floor(s/86400) + 'd ago';
}
function dur(start, end) {
  if (!start || !end) return '';
  const s = Math.round((new Date(end) - new Date(start)) / 1000);
  if (s < 60) return s + 's';
  return Math.floor(s/60) + 'm ' + (s%60) + 's';
}

function getKey() {
  const v = document.getElementById('keyInput').value.trim();
  if (v) { localStorage.setItem(KEY_STORE, v); return v; }
  return localStorage.getItem(KEY_STORE) || '';
}

async function api(path) {
  const key = getKey();
  if (!key) throw new Error('No admin key');
  const r = await fetch(path, { headers: { 'X-Jax-Admin': key } });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

function statusBadge(last) {
  if (!last) return '<span class="badge never">Never run</span>';
  if (last.status === 'running') return '<span class="badge running">● Running</span>';
  if (last.status === 'error') return '<span class="badge error">✕ Error</span>';
  return '<span class="badge done">✓ Done</span>';
}

async function runAgent(name) {
  try {
    const key = getKey();
    const r = await fetch('/api/jax/admin/agents/' + name + '/run', { method:'POST', headers:{'X-Jax-Admin':key} });
    const j = await r.json();
    if (j.error) alert(j.error);
    else { setTimeout(load, 2000); }
  } catch(e) { alert(e.message); }
}

async function load() {
  const key = getKey();
  if (!key) { document.getElementById('statusText').textContent = 'Enter admin key'; return; }
  if (document.getElementById('keyInput').value.trim()) document.getElementById('keyInput').value = '';

  document.getElementById('statusDot').className = 'dot warn';
  document.getElementById('statusText').textContent = 'Loading…';
  document.getElementById('errBanner').style.display = 'none';

  try {
    const [agents, coll, flags] = await Promise.all([
      api('/api/jax/admin/agents'),
      api('/api/jax/admin/collection'),
      api('/api/jax/admin/agents/flags'),
    ]);

    renderDevices(coll.phones || []);
    renderAgents(agents.agents);
    renderCollection(coll);
    renderFlags(flags.flags);

    document.getElementById('statusDot').className = 'dot ok';
    document.getElementById('statusText').textContent = 'Connected — ' + new Date().toLocaleTimeString();
    document.getElementById('refreshInfo').textContent = 'Auto-refreshes every 30 seconds.';

    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(load, 30000);

  } catch(e) {
    document.getElementById('statusDot').className = 'dot err';
    document.getElementById('statusText').textContent = 'Error';
    const b = document.getElementById('errBanner');
    b.style.display = 'block';
    b.textContent = e.message.includes('401') ? 'Wrong admin key.' : ('Error: ' + e.message);
  }
}

function renderDevices(phones) {
  if (!phones || !phones.length) {
    document.getElementById('deviceGrid').innerHTML = '<div style="color:#4b5563;font-size:13px">No devices signed up yet.</div>';
    return;
  }
  const now = Date.now();
  document.getElementById('deviceGrid').innerHTML = phones.map(p => {
    const lastMs = p.last_sync_at ? new Date(p.last_sync_at).getTime() : 0;
    const fresh = lastMs > now - 24 * 3600 * 1000;
    const platform = p.platform === '?' ? 'Unknown platform' : p.platform;
    const build = p.app_build && p.app_build !== '1 or older' ? 'Build ' + p.app_build : 'Older build';
    return \`
    <div class="device-card">
      <div class="device-id">\${p.device_id}</div>
      <div class="device-platform">\${platform} · \${build} · \${p.uses_newer_features ? 'New features ✓' : 'Basic'}</div>
      <span class="device-active \${fresh ? 'fresh' : 'old'}">\${fresh ? '● Active' : '○ Quiet'}</span>
      <div class="stat-row"><span class="stat-label">Last check-in</span><span class="stat-val time">\${p.last_sync_at ? ago(p.last_sync_at) : '—'}</span></div>
      <div class="stat-row"><span class="stat-label">Events sent</span><span class="stat-val purple">\${(p.events||0).toLocaleString()}</span></div>
    </div>\`;
  }).join('');
}

function renderAgents(agents) {
  if (!agents || !agents.length) { document.getElementById('agentGrid').innerHTML = '<div style="color:#4b5563;font-size:13px">No agents found.</div>'; return; }
  document.getElementById('agentGrid').innerHTML = agents.map(a => {
    const last = a.lastRun;
    const isRunning = last && last.status === 'running';
    const isErr = last && last.status === 'error';
    return \`
    <div class="agent-card \${isRunning?'running':isErr?'error':''}">
      \${statusBadge(last)}
      <div class="agent-name">\${a.agent}</div>
      <div class="agent-title">\${a.title}</div>
      <div class="stat-row"><span class="stat-label">Last run</span><span class="stat-val time">\${last ? ago(last.started_at) : '—'}</span></div>
      <div class="stat-row"><span class="stat-label">Duration</span><span class="stat-val">\${last ? dur(last.started_at, last.finished_at) || '…' : '—'}</span></div>
      <div class="stat-row"><span class="stat-label">Device-days</span><span class="stat-val">\${last ? last.device_days : '—'}</span></div>
      <div class="stat-row"><span class="stat-label">Findings</span><span class="stat-val purple">\${a.findings}</span></div>
      <div class="stat-row"><span class="stat-label">Open flags</span><span class="stat-val \${a.openFlags.length?'amber':'green'}">\${a.openFlags.length}</span></div>
      \${isErr ? \`<div class="stat-row"><span class="stat-label">Error</span><span class="stat-val red" style="font-size:10px;word-break:break-all">\${last.error||'unknown'}</span></div>\` : ''}
      <div class="stat-row"><span class="stat-label">Runs every</span><span class="stat-val">\${a.runsEveryMinutes >= 60 ? a.runsEveryMinutes/60 + 'h' : a.runsEveryMinutes + 'm'}</span></div>
      <button class="btn sm run-btn" onclick="runAgent('\${a.agent}')">\${isRunning ? '⏳ Running…' : '▶ Run now'}</button>
    </div>\`;
  }).join('');
}

function renderCollection(c) {
  const tiles = [
    { n: c.devices?.registered ?? '?', label: 'Devices registered' },
    { n: c.events?.count ?? '?', label: 'Events total' },
    { n: c.events?.devices ?? '?', label: 'Active devices' },
    { n: c.answers?.reduce((s,r)=>s+r.count,0) ?? '?', label: 'Survey answers' },
    { n: c.trips?.count ?? '?', label: 'Trips logged' },
    { n: c.groupSessions?.count ?? '?', label: 'Group sessions' },
  ];
  document.getElementById('statsGrid').innerHTML = tiles.map(t =>
    \`<div class="stat-tile"><div class="tile-num">\${t.n.toLocaleString?.() ?? t.n}</div><div class="tile-label">\${t.label}</div></div>\`
  ).join('');
}

function renderFlags(flags) {
  if (!flags || !flags.length) {
    document.getElementById('flagsBox').innerHTML = '<div class="empty">No open flags — all agents are caught up.</div>';
    return;
  }
  document.getElementById('flagsBox').innerHTML = \`
    <table>
      <thead><tr><th>Agent</th><th>Flag</th><th>Question</th><th>Reason</th><th>Day</th></tr></thead>
      <tbody>\${flags.slice(0,100).map(f => \`
        <tr>
          <td>\${f.agent}</td>
          <td>\${f.flag_type}</td>
          <td style="color:#e5e7eb">\${f.question}</td>
          <td style="color:#9ca3af">\${f.reason}</td>
          <td style="color:#6b7280;white-space:nowrap">\${f.day}</td>
        </tr>\`).join('')}
      </tbody>
    </table>\`;
}

// Load saved key on page open
window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem(KEY_STORE);
  if (saved) load();
});
document.getElementById('keyInput').addEventListener('keydown', e => { if (e.key === 'Enter') load(); });
</script>
</body>
</html>`;
