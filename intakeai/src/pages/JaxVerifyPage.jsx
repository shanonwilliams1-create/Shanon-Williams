import { useEffect, useState } from 'react';

// Brantvale owner page: check that people who added children are really the
// parent. Shows each waiting parent with their ID photo or call details.
// Approve or reject; either way the ID photo is deleted right away.
// Needs the JAX_ADMIN_KEY set on Railway (kept only in this browser tab).

const KEY = 'jaxAdminKey';
const c = { bg: '#050D1F', panel: '#0B1730', line: '#1E3A5F', text: '#F1F5F9', muted: '#94A3B8', green: '#22C55E', red: '#EF4444' };
const s = {
  page: { minHeight: '100vh', background: c.bg, color: c.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", padding: '28px 16px' },
  wrap: { maxWidth: 560, margin: '0 auto' },
  card: { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 14, padding: 18, margin: '0 0 16px' },
  p: { fontSize: 18, lineHeight: 1.5, color: c.muted, margin: '0 0 10px' },
  input: { width: '100%', boxSizing: 'border-box', background: c.bg, border: `1px solid ${c.line}`, borderRadius: 10, color: c.text, padding: 14, fontSize: 18, margin: '0 0 12px' },
  btn: (bg) => ({ flex: 1, background: bg, color: '#04210F', border: 'none', borderRadius: 12, padding: 16, fontSize: 18, fontWeight: 800, cursor: 'pointer' }),
};

export default function JaxVerifyPage() {
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } });
  const [typed, setTyped] = useState('');
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [reviewer, setReviewer] = useState(() => { try { return localStorage.getItem('jaxReviewer') || ''; } catch { return ''; } });
  const [notes, setNotes] = useState({});

  async function load(k = key) {
    setError('');
    const r = await fetch('/api/jax/admin/verify', { headers: { 'X-Jax-Admin': k } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setError(j.error || 'Could not load'); setList(null); return false; }
    setList(j.waiting); return true;
  }
  useEffect(() => { if (key) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function decide(id, decision) {
    if (decision === 'reject' && !window.confirm('Reject this parent? Their children stay treated as visitors.')) return;
    if (!reviewer.trim()) { setError('Type your name at the top first.'); return; }
    try { localStorage.setItem('jaxReviewer', reviewer.trim()); } catch {}
    const r = await fetch(`/api/jax/admin/verify/${id}`, { method: 'POST', headers: { 'X-Jax-Admin': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ decision, reviewer: reviewer.trim(), notes: notes[id] || '' }) });
    if (!r.ok) { setError((await r.json().catch(() => ({}))).error || 'Failed'); return; }
    load();
  }

  if (!key || (error && !list)) return (
    <div style={s.page}><div style={s.wrap}>
      <h1>Check parents</h1>
      <p style={s.p}>Enter your Jax admin key.</p>
      <input style={s.input} type="password" value={typed} onChange={e => setTyped(e.target.value)} />
      {error && <p style={{ ...s.p, color: '#FCA5A5' }}>{error}</p>}
      <button style={{ ...s.btn(c.green), width: '100%' }} onClick={async () => {
        if (await load(typed)) { setKey(typed); try { sessionStorage.setItem(KEY, typed); } catch {} }
      }}>Open</button>
    </div></div>
  );

  return (
    <div style={s.page}><div style={s.wrap}>
      <h1>Check parents</h1>
      <p style={s.p}>Approve only if you're sure this person is the child's parent or legal guardian. Never judge by credit, money or someone's past: only "are you the parent, and do you agree?" Photos are deleted as soon as you decide.</p>
      <input style={s.input} placeholder="Your name (who is checking)" value={reviewer} onChange={e => setReviewer(e.target.value)} />
      {error && <p style={{ ...s.p, color: '#FCA5A5' }}>{error}</p>}
      {list && !list.length && <p style={s.p}>Nobody waiting. 👍</p>}
      {list?.map(p => (
        <div key={p.guardianId} style={s.card}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{p.parent}</div>
          <p style={s.p}>In {p.family}'s family · {new Date(p.askedAt).toLocaleString()}</p>
          <p style={{ ...s.p, color: c.text }}>Children: {p.children.map(k => `${k.name} (${k.age})`).join(', ')}</p>
          <p style={s.p}>Money: {p.split === 'half_now' ? 'half to parent now, half saved' : 'all saved for the child'}</p>
          <p style={s.p}>Proof: {{ id: 'ID photo', doc: "paper showing they're the parent", call: 'phone call', card: 'card check', mail: 'mailed form' }[p.method] || p.method}</p>
          {['id', 'doc'].includes(p.method) && (p.idImage ? <img src={p.idImage} alt="Proof photo" style={{ width: '100%', borderRadius: 10, margin: '6px 0 12px' }} /> : <p style={s.p}>No photo.</p>)}
          {p.method === 'call' && p.contact && <p style={{ ...s.p, color: c.text }}>📞 Call <a style={{ color: '#7DD3FC' }} href={`tel:${p.contact.phone}`}>{p.contact.phone}</a>{p.contact.bestTime ? ` · ${p.contact.bestTime}` : ''}</p>}
          <textarea style={{ ...s.input, minHeight: 70 }} placeholder={p.method === 'call' ? 'Call notes: what they confirmed (name, child, age, house, agreed)' : 'Notes (optional)'}
            value={notes[p.guardianId] || ''} onChange={e => setNotes({ ...notes, [p.guardianId]: e.target.value })} />
          <div style={{ display: 'flex', gap: 10 }}>
            <button style={s.btn(c.green)} onClick={() => decide(p.guardianId, 'approve')}>Approve</button>
            <button style={s.btn(c.red)} onClick={() => decide(p.guardianId, 'reject')}>Reject</button>
          </div>
        </div>
      ))}
    </div></div>
  );
}
