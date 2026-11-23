// Knox registry — Shanon Williams' own book/product numbering system.
//
// What it is: a number + barcode (Code 128) the owner mints for a book, plus a
// small registry that remembers what each number points to. A Knox number is
// NOT an official ISBN — it works inside Brantvale's own world (the bookstore
// and platform). An author can carry their real ISBN AND a Knox number; the two
// live side by side. Minting costs nothing, so Knox numbers can be sold cheap
// or given free to authors who sell through the store.
//
// Owner pages are gated by the owner code (JAX_ADMIN_KEY) sent as X-Jax-Admin,
// the same gate the other Jax owner tools use. The public lookup (/k/:code) is
// open — that is what a scanned barcode resolves to.

const FORMATS = ['paperback', 'hardcover', 'ebook', 'audiobook', 'other'];

function padCode(seq) {
  return 'KNOX-' + String(seq).padStart(4, '0');
}

// Accept "KNOX-0001", "knox0001", "0001", "1" -> "KNOX-0001"
function normalizeCode(raw) {
  const s = String(raw || '').trim().toUpperCase().replace(/[^0-9]/g, '');
  if (!s) return null;
  const n = parseInt(s, 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return padCode(n);
}

export async function ensureJaxKnoxTable(pool) {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS knox_registry (
      code        TEXT PRIMARY KEY,
      seq         INTEGER NOT NULL UNIQUE,
      title       TEXT NOT NULL,
      author      TEXT,
      format      TEXT,
      isbn        TEXT,
      price       TEXT,
      notes       TEXT,
      is_public   BOOLEAN NOT NULL DEFAULT TRUE,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_knox_created ON knox_registry(created_at);
  `);
}

export function registerJaxKnoxRoutes(app, { getPool, codeMatches, adminKey = () => '' }) {
  const wrap = fn => async (req, res) => {
    try { await fn(req, res); }
    catch (e) { console.error('[knox]', e.message); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  };
  const admin = (req, res) => {
    if (!adminKey()) { res.status(503).json({ error: 'Owner code is not set up.' }); return null; }
    if (!codeMatches(req.get('x-jax-admin') || '', adminKey())) { res.status(401).json({ error: 'Wrong code.' }); return null; }
    const pool = getPool();
    if (!pool) { res.status(503).json({ error: 'No database' }); return null; }
    return pool;
  };

  // ── Owner: mint the next Knox number for a book ───────────────────────────
  // POST /api/knox/mint { title, author, format, isbn, price, notes, isPublic }
  app.post('/api/knox/mint', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const title = String(req.body?.title || '').replace(/\u0000/g, '').trim().slice(0, 300);
    if (title.length < 1) return res.status(400).json({ error: 'A title is required.' });
    const author = String(req.body?.author || '').trim().slice(0, 200) || null;
    const format = FORMATS.includes(req.body?.format) ? req.body.format : null;
    const isbn   = String(req.body?.isbn || '').trim().slice(0, 40) || null;
    const price  = String(req.body?.price || '').trim().slice(0, 40) || null;
    const notes  = String(req.body?.notes || '').trim().slice(0, 2000) || null;
    const isPublic = req.body?.isPublic !== false;

    // Next sequence. Owner-only and low volume, so a short retry on the unique
    // constraint is plenty to handle any race.
    let out = null, lastErr = null;
    for (let attempt = 0; attempt < 5 && !out; attempt++) {
      const { rows } = await pool.query(`SELECT COALESCE(MAX(seq),0)+1 AS next FROM knox_registry`);
      const seq = rows[0].next;
      const code = padCode(seq);
      try {
        await pool.query(
          `INSERT INTO knox_registry (code, seq, title, author, format, isbn, price, notes, is_public)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [code, seq, title, author, format, isbn, price, notes, isPublic]);
        out = { code, seq };
      } catch (e) { lastErr = e; } // likely unique collision — loop and try next seq
    }
    if (!out) throw (lastErr || new Error('Could not mint'));
    res.json({ ok: true, code: out.code, seq: out.seq });
  }));

  // ── Owner: list everything minted, newest first ──────────────────────────
  app.get('/api/knox/list', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const { rows } = await pool.query(
      `SELECT code, seq, title, author, format, isbn, price, notes, is_public, created_at
       FROM knox_registry ORDER BY seq DESC LIMIT 1000`);
    res.json({ books: rows.map(r => ({
      code: r.code, seq: r.seq, title: r.title, author: r.author, format: r.format,
      isbn: r.isbn, price: r.price, notes: r.notes, isPublic: r.is_public, createdAt: r.created_at,
    })) });
  }));

  // ── Owner: update or delete a record ─────────────────────────────────────
  app.post('/api/knox/:code/update', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const code = normalizeCode(req.params.code);
    if (!code) return res.status(400).json({ error: 'Bad code.' });
    const fields = [], vals = [];
    const set = (col, val) => { fields.push(col + '=$' + (vals.length + 1)); vals.push(val); };
    if (req.body?.title != null)  set('title',  String(req.body.title).trim().slice(0, 300));
    if (req.body?.author != null) set('author', String(req.body.author).trim().slice(0, 200) || null);
    if (req.body?.format != null) set('format', FORMATS.includes(req.body.format) ? req.body.format : null);
    if (req.body?.isbn != null)   set('isbn',   String(req.body.isbn).trim().slice(0, 40) || null);
    if (req.body?.price != null)  set('price',  String(req.body.price).trim().slice(0, 40) || null);
    if (req.body?.notes != null)  set('notes',  String(req.body.notes).trim().slice(0, 2000) || null);
    if (req.body?.isPublic != null) set('is_public', req.body.isPublic !== false);
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' });
    vals.push(code);
    const r = await pool.query(`UPDATE knox_registry SET ${fields.join(', ')} WHERE code=$${vals.length}`, vals);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  }));

  app.post('/api/knox/:code/delete', wrap(async (req, res) => {
    const pool = admin(req, res); if (!pool) return;
    const code = normalizeCode(req.params.code);
    if (!code) return res.status(400).json({ error: 'Bad code.' });
    const r = await pool.query(`DELETE FROM knox_registry WHERE code=$1`, [code]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  }));

  // ── Public: look up what a Knox number points to (a scan resolves here) ──
  app.get('/api/knox/lookup/:code', wrap(async (req, res) => {
    const pool = getPool();
    if (!pool) return res.status(503).json({ error: 'No database' });
    const code = normalizeCode(req.params.code);
    if (!code) return res.status(400).json({ error: 'Bad code.' });
    const { rows } = await pool.query(
      `SELECT code, title, author, format, price, is_public FROM knox_registry WHERE code=$1`, [code]);
    if (!rows.length || !rows[0].is_public) return res.status(404).json({ error: 'Not found' });
    const r = rows[0];
    res.json({ code: r.code, title: r.title, author: r.author, format: r.format, price: r.price });
  }));

  // ── Pages ────────────────────────────────────────────────────────────────
  const noStore = res => res.set('Cache-Control', 'no-store, no-cache, must-revalidate').type('html');
  app.get(['/knox', '/jax/knox'], (_req, res) => noStore(res).send(KNOX_OWNER_HTML));
  // Public lookup page — the short address a barcode / QR can point at.
  app.get(['/k/:code', '/knox/view/:code'], (_req, res) => noStore(res).send(KNOX_LOOKUP_HTML));
}

// ─────────────────────────────────────────────────────────────────────────────
// Owner generator page. Gated by the owner code. Mints numbers, renders the
// barcode with JsBarcode (client-side), downloads a print-ready PNG, and lists
// everything already minted. Client JS uses string concatenation (no backticks /
// no ${}) so it sits safely inside this module's template literal.
// ─────────────────────────────────────────────────────────────────────────────
const KNOX_STYLE = `
  :root{--green:#103D3A;--green2:#2F6158;--ground:#EDE6D7;--paper:#FDFBF5;--ink:#23302E;--muted:#6C756F;--line:#E3DBCB}
  *{box-sizing:border-box}
  body{margin:0;background:var(--ground);color:var(--ink);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5;padding:16px}
  .wrap{max-width:620px;margin:0 auto}
  h1{font-size:1.5rem;letter-spacing:.02em;margin:.2rem 0 0;color:var(--green)}
  .sub{color:var(--muted);font-size:.9rem;margin:.2rem 0 1.2rem}
  .card{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:18px;margin-bottom:16px}
  label{display:block;font-size:.8rem;color:var(--green2);font-weight:600;margin:10px 0 4px}
  input,select,textarea{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:9px;font-size:1rem;background:#fff;color:var(--ink)}
  textarea{min-height:60px;resize:vertical}
  button{background:var(--green);color:#fff;border:0;border-radius:9px;padding:12px 16px;font-size:1rem;font-weight:600;cursor:pointer;margin-top:14px}
  button.ghost{background:transparent;color:var(--green);border:1px solid var(--green);padding:7px 12px;font-size:.85rem;margin-top:0}
  button:disabled{opacity:.5}
  .row{display:flex;gap:10px}.row>*{flex:1}
  .msg{font-size:.9rem;margin-top:10px;min-height:1.1em}
  .err{color:#9b1c1c}.ok{color:var(--green)}
  .result{text-align:center;padding:16px;border:1px dashed var(--line);border-radius:10px;margin-top:14px;background:#fff}
  .result .code{font-weight:700;letter-spacing:.04em;margin-bottom:6px}
  canvas{max-width:100%}
  .item{border-top:1px solid var(--line);padding:12px 0}
  .item:first-child{border-top:0}
  .item .t{font-weight:600}
  .item .m{color:var(--muted);font-size:.85rem}
  .item .c{font-family:ui-monospace,Menlo,monospace;font-size:.85rem;color:var(--green2)}
  .hint{font-size:.82rem;color:var(--muted);margin-top:8px}
  a{color:var(--green)}
`;

const KNOX_OWNER_HTML = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Knox Numbers — Brantvale</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js"></script>
<style>${KNOX_STYLE}</style></head><body><div class="wrap">
<h1>Knox Numbers</h1>
<p class="sub">Your own book &amp; product register. A Knox number isn't an official ISBN &mdash; it's yours, it works in your store and platform, and it costs nothing to make.</p>

<div class="card" id="gate">
  <label for="code">Owner code</label>
  <input id="code" type="password" autocomplete="off" placeholder="owner code">
  <button id="open">Open</button>
  <div class="msg" id="gateMsg"></div>
</div>

<div id="app" style="display:none">
  <div class="card">
    <strong>Mint a number</strong>
    <label for="title">Book / product title *</label>
    <input id="title" placeholder="e.g. The Fae Uprising">
    <label for="author">Author</label>
    <input id="author" placeholder="e.g. your cousin's name">
    <div class="row">
      <div>
        <label for="format">Format</label>
        <select id="format">
          <option value="">—</option>
          <option value="paperback">Paperback</option>
          <option value="hardcover">Hardcover</option>
          <option value="ebook">Ebook</option>
          <option value="audiobook">Audiobook</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div>
        <label for="price">Price (optional)</label>
        <input id="price" placeholder="$14.99">
      </div>
    </div>
    <label for="isbn">Real ISBN, if they also have one (optional)</label>
    <input id="isbn" placeholder="978...">
    <label for="notes">Notes (optional)</label>
    <textarea id="notes" placeholder="anything you want remembered about this one"></textarea>
    <button id="mint">Mint Knox number</button>
    <div class="msg" id="mintMsg"></div>
    <div class="result" id="result" style="display:none">
      <div class="code" id="rcode"></div>
      <canvas id="bc"></canvas>
      <div><button class="ghost" id="dl">Download PNG</button></div>
      <div class="hint" id="rlink"></div>
    </div>
  </div>

  <div class="card">
    <strong>Your numbers</strong>
    <div id="list"><p class="m" style="color:var(--muted)">Loading…</p></div>
  </div>
</div>

<script>
var CODE = sessionStorage.getItem('knoxCode') || '';
function hdr(){ return { 'Content-Type':'application/json', 'X-Jax-Admin': CODE }; }
function el(id){ return document.getElementById(id); }

function renderBarcode(canvas, code, scale){
  try {
    JsBarcode(canvas, code, { format:'CODE128', width:(scale||2), height:70, fontSize:16, margin:10, displayValue:true });
    return true;
  } catch(e){ return false; }
}

function openApp(){
  el('gate').style.display='none';
  el('app').style.display='block';
  loadList();
}

el('open').onclick = function(){
  CODE = el('code').value.trim();
  if(!CODE){ el('gateMsg').className='msg err'; el('gateMsg').textContent='Type your owner code.'; return; }
  // Validate by hitting the list endpoint.
  fetch('/api/knox/list',{headers:hdr()}).then(function(r){
    if(r.status===401){ el('gateMsg').className='msg err'; el('gateMsg').textContent='Wrong code.'; return; }
    if(!r.ok){ el('gateMsg').className='msg err'; el('gateMsg').textContent='Not ready yet — try again in a minute.'; return; }
    sessionStorage.setItem('knoxCode', CODE);
    openApp();
  }).catch(function(){ el('gateMsg').className='msg err'; el('gateMsg').textContent='Network trouble — try again.'; });
};

el('mint').onclick = function(){
  var title = el('title').value.trim();
  if(!title){ el('mintMsg').className='msg err'; el('mintMsg').textContent='A title is required.'; return; }
  el('mint').disabled=true;
  el('mintMsg').className='msg'; el('mintMsg').textContent='Minting…';
  var body = {
    title: title, author: el('author').value.trim(), format: el('format').value,
    price: el('price').value.trim(), isbn: el('isbn').value.trim(), notes: el('notes').value.trim()
  };
  fetch('/api/knox/mint',{method:'POST',headers:hdr(),body:JSON.stringify(body)})
    .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
    .then(function(x){
      el('mint').disabled=false;
      if(!x.ok){ el('mintMsg').className='msg err'; el('mintMsg').textContent=(x.j&&x.j.error)||'Could not mint.'; return; }
      el('mintMsg').className='msg ok'; el('mintMsg').textContent='Minted '+x.j.code;
      showResult(x.j.code);
      el('title').value=''; el('author').value=''; el('price').value=''; el('isbn').value=''; el('notes').value='';
      loadList();
    }).catch(function(){ el('mint').disabled=false; el('mintMsg').className='msg err'; el('mintMsg').textContent='Network trouble.'; });
};

function showResult(code){
  el('result').style.display='block';
  el('rcode').textContent=code;
  renderBarcode(el('bc'), code, 2);
  el('rlink').innerHTML='Scans to: <a href="/k/'+code+'">brantvale.com/k/'+code+'</a>';
  el('dl').onclick=function(){ downloadPng(code); };
}

function downloadPng(code){
  // Render a fresh, high-res canvas just for the download (print-ready).
  var c = document.createElement('canvas');
  JsBarcode(c, code, { format:'CODE128', width:3, height:90, fontSize:20, margin:14, displayValue:true });
  var a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = code + '.png';
  document.body.appendChild(a); a.click(); a.remove();
}

function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(ch){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch];}); }

function loadList(){
  fetch('/api/knox/list',{headers:hdr()}).then(function(r){ return r.json(); }).then(function(j){
    var books = (j&&j.books)||[];
    if(!books.length){ el('list').innerHTML='<p class="m" style="color:var(--muted)">None yet — mint your first one above.</p>'; return; }
    var html='';
    for(var i=0;i<books.length;i++){
      var b=books[i];
      var meta=[]; if(b.author)meta.push(esc(b.author)); if(b.format)meta.push(esc(b.format)); if(b.price)meta.push(esc(b.price));
      html+='<div class="item"><div class="t">'+esc(b.title)+'</div>'
          + (meta.length?'<div class="m">'+meta.join(' · ')+'</div>':'')
          + '<div class="c">'+esc(b.code)+' · <a href="/k/'+esc(b.code)+'">view</a></div></div>';
    }
    el('list').innerHTML=html;
  }).catch(function(){ el('list').innerHTML='<p class="m err">Could not load.</p>'; });
}

if(CODE){ openApp(); }
el('code') && el('code').addEventListener('keydown',function(e){ if(e.key==='Enter') el('open').click(); });
</script>
</div></body></html>`;

// ─────────────────────────────────────────────────────────────────────────────
// Public lookup page. A scanned Knox barcode (pointed at /k/CODE) lands here and
// shows what the number is registered to. No owner code needed.
// ─────────────────────────────────────────────────────────────────────────────
const KNOX_LOOKUP_HTML = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Knox Registry — Brantvale</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js"></script>
<style>${KNOX_STYLE}
  .big{text-align:center;padding:10px}
  .big .title{font-size:1.4rem;font-weight:700;color:var(--green);margin:6px 0}
  .big .by{color:var(--muted)}
  .badge{display:inline-block;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--green2);border:1px solid var(--line);border-radius:999px;padding:3px 10px;margin-top:10px}
</style></head><body><div class="wrap">
<h1>Knox Registry</h1>
<p class="sub">Brantvale's own book &amp; product register.</p>
<div class="card"><div id="out" class="big"><p class="m" style="color:var(--muted)">Looking it up…</p></div></div>
<p class="hint" style="text-align:center">Powered by Brantvale &middot; <a href="/">brantvale.com</a></p>
<script>
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(ch){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch];}); }
var parts = location.pathname.split('/').filter(Boolean);
var raw = parts[parts.length-1] || '';
fetch('/api/knox/lookup/'+encodeURIComponent(raw)).then(function(r){ return r.json().then(function(j){return {ok:r.ok,j:j};}); })
 .then(function(x){
   var out=document.getElementById('out');
   if(!x.ok){ out.innerHTML='<p class="m" style="color:var(--muted)">No book is registered to this Knox number.</p>'; return; }
   var b=x.j;
   var meta=[]; if(b.format)meta.push(esc(b.format)); if(b.price)meta.push(esc(b.price));
   out.innerHTML='<canvas id="bc"></canvas>'
     + '<div class="title">'+esc(b.title)+'</div>'
     + (b.author?'<div class="by">by '+esc(b.author)+'</div>':'')
     + (meta.length?'<div class="by">'+meta.join(' · ')+'</div>':'')
     + '<div class="badge">'+esc(b.code)+' · Knox Registered</div>';
   try{ JsBarcode(document.getElementById('bc'), b.code, {format:'CODE128',width:2,height:60,fontSize:14,margin:8,displayValue:true}); }catch(e){}
 }).catch(function(){ document.getElementById('out').innerHTML='<p class="m err">Could not look it up.</p>'; });
</script>
</div></body></html>`;
