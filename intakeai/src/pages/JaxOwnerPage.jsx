import { useEffect, useState } from 'react';

// Brantvale owner page: everyone's contact and payout info (from About me), so
// the owner can reach and pay members. "Pick someone at random" = the dartboard.
// Needs the JAX_ADMIN_KEY set on Railway (kept only in this browser tab).
// Every time the list is opened, the server logs it.

const KEY = 'jaxAdminKey';
const c = { bg: '#050D1F', panel: '#0B1730', line: '#1E3A5F', text: '#F1F5F9', muted: '#94A3B8', green: '#22C55E', blue: '#00C2FF', gold: '#F59E0B' };
const s = {
  page: { minHeight: '100vh', background: c.bg, color: c.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", padding: '28px 16px' },
  wrap: { maxWidth: 640, margin: '0 auto' },
  card: { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 14, padding: 18, margin: '0 0 14px' },
  pick: { background: '#14250F', border: `2px solid ${c.green}`, borderRadius: 14, padding: 18, margin: '0 0 18px' },
  p: { fontSize: 18, lineHeight: 1.5, color: c.muted, margin: '0 0 8px' },
  name: { fontSize: 22, fontWeight: 800, margin: '0 0 6px' },
  row: { fontSize: 18, margin: '4px 0', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' },
  input: { width: '100%', boxSizing: 'border-box', background: c.bg, border: `1px solid ${c.line}`, borderRadius: 10, color: c.text, padding: 14, fontSize: 18, margin: '0 0 12px' },
  btn: (bg) => ({ background: bg, color: '#04210F', border: 'none', borderRadius: 12, padding: '14px 16px', fontSize: 18, fontWeight: 800, cursor: 'pointer' }),
  small: { background: 'transparent', color: c.blue, border: `1px solid ${c.line}`, borderRadius: 8, padding: '4px 10px', fontSize: 15, cursor: 'pointer' },
};
const PAY = { venmo: 'Venmo', paypal: 'PayPal' };
const phone = (p) => (/^\d{10}$/.test(p || '') ? `(${p.slice(0, 3)}) ${p.slice(3, 6)}-${p.slice(6)}` : p || '');

function Copy({ text }) {
  const [done, setDone] = useState(false);
  if (!text) return null;
  return <button style={s.small} onClick={() => { navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? 'Copied' : 'Copy'}</button>;
}

function Person({ p, big }) {
  const pay = p.payMethod ? `${PAY[p.payMethod] || p.payMethod}: ${p.payHandle}` : '';
  return (
    <div style={big ? s.pick : s.card}>
      <div style={s.name}>{p.fullName || '(no name)'}</div>
      {p.phone && <div style={s.row}>📞 <a href={`tel:${p.phone}`} style={{ color: c.text }}>{phone(p.phone)}</a> <Copy text={p.phone} /></div>}
      {p.email && <div style={s.row}>✉️ {p.email} <Copy text={p.email} /></div>}
      {pay ? <div style={s.row}>💵 {pay} <Copy text={p.payHandle} /></div> : <div style={{ ...s.row, color: c.gold }}>💵 No Venmo or PayPal yet</div>}
      {(p.city || p.state) && <div style={{ ...s.row, color: c.muted }}>📍 {[p.city, p.state].filter(Boolean).join(', ')}</div>}
      <div style={{ ...s.row, color: c.muted, fontSize: 15 }}>{p.nameOnData ? '🏷️ Name goes on their data (they said yes)' : '🔒 Code only (name not on their data)'}</div>
    </div>
  );
}

const KIND = { idea: '💡 Idea', problem: '⚠️ Problem', question: '❓ Question', other: '💬 Other' };
function Feedback({ adminKey }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  async function load() {
    const r = await fetch('/api/jax/admin/feedback', { headers: { 'X-Jax-Admin': adminKey } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setError(j.error || 'Could not load'); return; }
    setItems(j.feedback);
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function mark(id, done) {
    await fetch(`/api/jax/admin/feedback/${id}/done`, { method: 'POST', headers: { 'X-Jax-Admin': adminKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ done }) });
    load();
  }
  if (error) return <p style={{ ...s.p, color: '#FCA5A5' }}>{error}</p>;
  if (!items) return <p style={s.p}>Loading…</p>;
  if (!items.length) return <p style={s.p}>Nothing yet. When members send ideas or problems from the app, they show up here.</p>;
  return items.map(f => (
    <div key={f.id} style={{ ...s.card, opacity: f.done ? 0.55 : 1 }}>
      <div style={{ ...s.row, color: c.muted, fontSize: 15 }}>{KIND[f.kind] || f.kind} · {new Date(f.createdAt).toLocaleString()} · from the {f.app}</div>
      <p style={{ ...s.p, color: c.text, whiteSpace: 'pre-wrap' }}>{f.text}</p>
      {f.from
        ? <div style={{ ...s.row, fontSize: 16 }}>👤 {f.from.fullName}{f.from.phone && <> · <a href={`tel:${f.from.phone}`} style={{ color: c.text }}>{phone(f.from.phone)}</a></>}{f.from.email && <> · {f.from.email}</>}</div>
        : <div style={{ ...s.row, fontSize: 15, color: c.muted }}>{f.canReply ? 'OK to reply, but they haven\'t filled in About me' : 'Sent without contact info'}</div>}
      <button style={{ ...s.small, marginTop: 8 }} onClick={() => mark(f.id, !f.done)}>{f.done ? 'Mark not done' : '✓ Mark done'}</button>
    </div>
  ));
}

export default function JaxOwnerPage() {
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } });
  const [typed, setTyped] = useState('');
  const [people, setPeople] = useState(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState(null);
  const [onlyPayable, setOnlyPayable] = useState(true);
  const [find, setFind] = useState('');
  const [tab, setTab] = useState('members');

  async function load(k = key) {
    setError('');
    const r = await fetch('/api/jax/admin/contacts', { headers: { 'X-Jax-Admin': k } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setError(j.error || 'Could not load'); setPeople(null); return false; }
    setPeople(j.people); return true;
  }
  useEffect(() => { if (key) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!key || (error && !people)) return (
    <div style={s.page}><div style={s.wrap}>
      <h1>Members</h1>
      <p style={s.p}>Enter your Jax admin key.</p>
      <input style={s.input} type="password" value={typed} onChange={e => setTyped(e.target.value)} />
      {error && <p style={{ ...s.p, color: '#FCA5A5' }}>{error}</p>}
      <button style={{ ...s.btn(c.green), width: '100%' }} onClick={async () => {
        if (await load(typed)) { setKey(typed); try { sessionStorage.setItem(KEY, typed); } catch {} }
      }}>Open</button>
    </div></div>
  );
  if (!people) return <div style={s.page}><div style={s.wrap}><p style={s.p}>Loading…</p></div></div>;

  const pool = onlyPayable ? people.filter(p => p.payMethod && p.payHandle) : people;
  const q = find.trim().toLowerCase();
  const shown = q ? people.filter(p => [p.fullName, p.phone, p.email, p.payHandle, p.city].join(' ').toLowerCase().includes(q)) : people;
  const throwDart = () => setPicked(pool.length ? pool[Math.floor(Math.random() * pool.length)] : null);

  return (
    <div style={s.page}><div style={s.wrap}>
      <div style={{ display: 'flex', gap: 10, margin: '0 0 16px' }}>
        <button style={{ ...s.btn(tab === 'members' ? c.green : c.line), flex: 1, color: tab === 'members' ? '#04210F' : c.text }} onClick={() => setTab('members')}>Members</button>
        <button style={{ ...s.btn(tab === 'feedback' ? c.green : c.line), flex: 1, color: tab === 'feedback' ? '#04210F' : c.text }} onClick={() => setTab('feedback')}>Ideas & problems</button>
      </div>
      {tab === 'feedback' ? <Feedback adminKey={key} /> : <>
      <p style={s.p}>{people.length} {people.length === 1 ? 'person has' : 'people have'} filled in About me. This list is private: it's never sold, and every time it's opened is logged.</p>

      <div style={s.card}>
        <button style={{ ...s.btn(c.green), width: '100%' }} onClick={throwDart} disabled={!pool.length}>🎯 Pick someone at random</button>
        <label style={{ ...s.p, display: 'flex', gap: 10, alignItems: 'center', marginTop: 12 }}>
          <input type="checkbox" checked={onlyPayable} onChange={e => setOnlyPayable(e.target.checked)} style={{ width: 22, height: 22 }} />
          Only people with Venmo or PayPal ({people.filter(p => p.payMethod && p.payHandle).length})
        </label>
        {!pool.length && <p style={{ ...s.p, color: c.gold }}>Nobody to pick yet.</p>}
        <p style={{ ...s.p, fontSize: 15 }}>Send it first, then call: "This is Shanon Williams with Brantvale, the Jax app. Check your Venmo (or PayPal)."</p>
      </div>
      {picked && <Person p={picked} big />}

      <input style={s.input} placeholder="Find someone (name, phone, email...)" value={find} onChange={e => setFind(e.target.value)} />
      {shown.map(p => <Person key={p.deviceId} p={p} />)}
      </>}
      <button style={{ ...s.small, marginTop: 10 }} onClick={() => { try { sessionStorage.removeItem(KEY); } catch {} setKey(''); setPeople(null); }}>Log out</button>
    </div></div>
  );
}
