import { useEffect, useState } from 'react';
import JaxReadThrough from '../components/JaxReadThrough';

// Brantvale Jax family sign-up. A family member opens this on their own phone,
// types the 6-digit code shown on the family's Jax computer, and agrees for
// themselves to be recorded by that computer. They can leave from this page.
// Words are kept short and plain on purpose.

const LEAVE_KEY = 'jaxFamilyMember';
const c = { bg: '#050D1F', panel: '#0B1730', line: '#1E3A5F', text: '#F1F5F9', muted: '#94A3B8', accent: '#00C2FF', green: '#22C55E', red: '#EF4444' };
const s = {
  page: { minHeight: '100vh', background: c.bg, color: c.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", padding: '32px 16px' },
  wrap: { maxWidth: 520, margin: '0 auto' },
  h1: { fontSize: 30, fontWeight: 800, margin: '0 0 8px' },
  p: { fontSize: 18, lineHeight: 1.6, color: c.muted, margin: '0 0 16px' },
  card: { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 14, padding: 18, margin: '0 0 16px' },
  label: { display: 'block', fontSize: 18, fontWeight: 700, margin: '0 0 8px' },
  input: { width: '100%', boxSizing: 'border-box', background: c.bg, border: `1px solid ${c.line}`, borderRadius: 10, color: c.text, padding: 14, fontSize: 20, margin: '0 0 16px' },
  check: { display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 18, lineHeight: 1.5, margin: '0 0 14px', cursor: 'pointer' },
  box: { width: 26, height: 26, flex: '0 0 26px', marginTop: 2 },
  btn: (color, off) => ({ width: '100%', background: off ? '#334155' : color, color: off ? c.muted : '#04210F', border: 'none', borderRadius: 12, padding: 18, fontSize: 20, fontWeight: 800, cursor: off ? 'default' : 'pointer' }),
  err: { color: '#FCA5A5', fontSize: 18, margin: '0 0 14px' },
  li: { fontSize: 18, lineHeight: 1.6, color: c.muted, margin: '0 0 6px' },
};

// Several people can sign up on one phone (e.g. a visiting parent using a
// friend's phone), so every sign-up on this phone is kept in a list.
function readAll() {
  try {
    const v = JSON.parse(localStorage.getItem(LEAVE_KEY) || 'null');
    return Array.isArray(v) ? v : v ? [v] : [];
  } catch { return []; }
}
const readSaved = () => readAll().at(-1) || null;
function remember(v) {
  try { localStorage.setItem(LEAVE_KEY, JSON.stringify([...readAll().filter(x => x.memberId !== v.memberId), v])); } catch {}
}
function forget(id) {
  try { localStorage.setItem(LEAVE_KEY, JSON.stringify(readAll().filter(x => x.memberId !== id))); } catch {}
}

// Shrinks a photo so it uploads quickly (max 1600 px, JPEG).
function shrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      resolve(cv.toDataURL('image/jpeg', 0.8));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error('Could not read that photo.'));
    img.src = URL.createObjectURL(file);
  });
}

const METHODS = [
  { id: 'id', label: 'Photo of my ID', note: 'Take a picture of your driver license or state ID. We check it, then delete it.' },
  { id: 'doc', label: "A paper showing I'm the parent", note: "No ID? A photo of your child's birth certificate, a school paper, a Medicaid or CHIP card or letter, or a custody paper with your name on it. We check it, then delete it." },
  { id: 'call', label: 'A phone call with Brantvale', note: 'About 5 minutes. Leave a number and a good time to call.' },
  { id: 'card', label: 'A $1 card check (coming soon)', note: 'A $1 charge on a debit or prepaid card, refunded.', soon: true },
  { id: 'mail', label: 'A signed paper form by mail (coming soon)', note: 'For anyone without ID, card or internet.', soon: true },
];

function KidsForm({ who, post }) {
  const [kids, setKids] = useState([{ name: '', age: '', look: '' }]);
  const [guardian, setGuardian] = useState(false);
  const [method, setMethod] = useState('');
  const [idImage, setIdImage] = useState('');
  const [phone, setPhone] = useState('');
  const [bestTime, setBestTime] = useState('');
  const [split, setSplit] = useState('save_all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const setKid = (i, k, v) => setKids(kids.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const kidsOk = kids.every(k => k.name.trim() && k.age !== '' && Number(k.age) >= 0 && Number(k.age) < 18);
  const ready = kidsOk && guardian && method && !METHODS.find(m => m.id === method)?.soon
    && (!['id', 'doc'].includes(method) || idImage) && (method !== 'call' || phone.replace(/\D/g, '').length >= 10) && !busy;

  async function send() {
    setBusy(true); setError('');
    try {
      const j = await post('children', { memberId: who.memberId, leaveToken: who.leaveToken, guardian, method, split,
        idImage: ['id', 'doc'].includes(method) ? idImage : undefined, phone: method === 'call' ? phone : undefined, bestTime: method === 'call' ? bestTime : undefined,
        children: kids.map(k => ({ name: k.name.trim(), age: Number(k.age), look: k.look.trim() })) });
      setDone(j);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  if (done) return (
    <div style={s.card}>
      <p style={{ ...s.p, color: c.green, fontWeight: 700, margin: 0 }}>
        ✅ {done.children.map(k => k.name).join(' and ')} added. {done.verify === 'call' ? 'Brantvale will call you to check you are the parent.' : `Brantvale will check your ${done.verify === 'id' ? 'ID' : 'paper'}, then delete it.`} Until then, clips with them are held, not used.
      </p>
    </div>
  );
  return (
    <div style={s.card}>
      <b style={{ fontSize: 20 }}>Add your children (optional)</b>
      <p style={{ ...s.p, marginTop: 8 }}>Only a parent or legal guardian can do this. Until Brantvale checks that you're the parent, clips with your child are held and not used.</p>
      {kids.map((k, i) => (
        <div key={i} style={{ borderTop: i ? `1px solid ${c.line}` : 'none', paddingTop: i ? 12 : 0 }}>
          <label style={s.label}>Child's first name</label>
          <input style={s.input} maxLength={40} value={k.name} onChange={e => setKid(i, 'name', e.target.value)} />
          <label style={s.label}>Age</label>
          <input style={s.input} inputMode="numeric" maxLength={2} value={k.age} onChange={e => setKid(i, 'age', e.target.value.replace(/\D/g, ''))} />
          <label style={s.label}>How to tell them apart (optional)</label>
          <input style={s.input} maxLength={200} placeholder="boy about 10, short brown hair" value={k.look} onChange={e => setKid(i, 'look', e.target.value)} />
        </div>
      ))}
      {kids.length < 6 && <button style={{ ...s.btn(c.accent, false), background: 'transparent', color: c.accent, border: `1px solid ${c.accent}`, marginBottom: 16 }} onClick={() => setKids([...kids, { name: '', age: '', look: '' }])}>+ Add another child</button>}
      <label style={s.check}><input type="checkbox" style={s.box} checked={guardian} onChange={e => setGuardian(e.target.checked)} /> I am this child's parent or legal guardian, and I agree for them to be recorded by this family's Jax computer.</label>
      <b style={{ fontSize: 18 }}>How will you prove you're the parent?</b>
      {METHODS.map(m => (
        <label key={m.id} style={{ ...s.check, opacity: m.soon ? 0.5 : 1, marginTop: 10 }}>
          <input type="radio" name="method" style={s.box} disabled={m.soon} checked={method === m.id} onChange={() => setMethod(m.id)} />
          <span><b>{m.label}</b><br /><span style={{ color: c.muted, fontSize: 16 }}>{m.note}</span></span>
        </label>
      ))}
      {['id', 'doc'].includes(method) && (
        <>
          <label style={s.label}>{method === 'id' ? 'Photo of your ID' : 'Photo of the paper'}</label>
          <input type="file" accept="image/*" capture="environment" style={{ ...s.input, fontSize: 16 }}
            onChange={async e => { const f = e.target.files?.[0]; if (f) { try { setIdImage(await shrink(f)); } catch (x) { setError(x.message); } } }} />
          {idImage && <p style={{ ...s.p, color: c.green }}>Photo ready ✓</p>}
        </>
      )}
      {method === 'call' && (
        <>
          <label style={s.label}>Phone number</label>
          <input style={s.input} inputMode="tel" maxLength={30} value={phone} onChange={e => setPhone(e.target.value)} />
          <label style={s.label}>Best time to call</label>
          <input style={s.input} maxLength={100} placeholder="weekdays after 5 pm" value={bestTime} onChange={e => setBestTime(e.target.value)} />
        </>
      )}
      <b style={{ fontSize: 18 }}>Your child's money</b>
      <label style={{ ...s.check, marginTop: 10 }}><input type="radio" name="split" style={s.box} checked={split === 'save_all'} onChange={() => setSplit('save_all')} /> Save all of it for my child until they're 18</label>
      <label style={s.check}><input type="radio" name="split" style={s.box} checked={split === 'half_now'} onChange={() => setSplit('half_now')} /> Half to me now for the family, half saved for my child</label>
      {error && <p style={s.err}>{error}</p>}
      <button style={s.btn(c.green, !ready)} disabled={!ready} onClick={send}>{busy ? 'Sending…' : 'Add my children'}</button>
    </div>
  );
}

export default function JaxFamilyPage() {
  const [saved, setSaved] = useState(readSaved);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [phoneId, setPhoneId] = useState('');
  const [adult, setAdult] = useState(false);
  const [agree, setAgree] = useState(false);
  const [consent, setConsent] = useState(null); // the read-through record, once finished
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // ?invite=CODE: a family's permanent invite link (guest joins, no code needed)
  const [invite, setInvite] = useState(null); // { code, owner } once checked

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('code');
    if (q) setCode(q.replace(/\D/g, '').slice(0, 6));
    const inv = (params.get('invite') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
    if (inv) {
      fetch(`/api/jax/family/invite/${inv}`).then(r => r.json()).then(j => {
        if (j.ok) setInvite({ code: inv, owner: j.ownerFirstName });
        else setError(j.error || 'This invite link is not active.');
      }).catch(() => setError('Could not check the invite link. Try again.'));
    }
  }, []);

  const ready = (invite || code.length === 6) && name.trim() && adult && agree && consent && !busy;

  async function post(path, body) {
    const r = await fetch(`/api/jax/family/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
    return j;
  }

  async function join() {
    if (!ready) return;
    setBusy(true); setError('');
    try {
      const j = invite
        ? await post('join-invite', { invite: invite.code, name: name.trim(), adult, agree, consent, phoneDeviceId: phoneId.trim() || undefined })
        : await post('join', { code, name: name.trim(), adult, agree, consent, phoneDeviceId: phoneId.trim() || undefined });
      const v = { memberId: j.memberId, leaveToken: j.leaveToken, name: name.trim() };
      remember(v);
      setSaved(v);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  async function leave() {
    if (!window.confirm('Leave the family? The computer stops keeping recordings with you in them.')) return;
    setBusy(true); setError('');
    try {
      await post('leave', { memberId: saved.memberId, leaveToken: saved.leaveToken });
      forget(saved.memberId);
      setSaved(null);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  if (saved) {
    return (
      <div style={s.page}><div style={s.wrap}>
        <h1 style={s.h1}>✅ You're in, {saved.name}</h1>
        <p style={s.p}>The family Jax computer can now keep recordings with you in them.</p>
        <KidsForm who={saved} post={post} />
        <div style={s.card}>
          <p style={{ ...s.p, margin: 0 }}>Want to stop? Press the button below at any time, or email hello@brantvale.com. To stop one recording right now, press the red <b>Stop</b> button on the computer screen.</p>
        </div>
        {error && <p style={s.err}>{error}</p>}
        <button style={{ ...s.btn(c.accent, busy), marginBottom: 12 }} disabled={busy} onClick={() => { setSaved(null); setName(''); setAdult(false); setAgree(false); setConsent(null); setPhoneId(''); }}>Done — someone else can sign up on this phone</button>
        <button style={s.btn(c.red, busy)} disabled={busy} onClick={leave}>Leave the family</button>
      </div></div>
    );
  }

  return (
    <div style={s.page}><div style={s.wrap}>
      <h1 style={s.h1}>{invite ? `Join ${invite.owner}'s family on Jax` : 'Join your family on Jax'}</h1>
      <p style={s.p}>
        {invite
          ? `${invite.owner}'s family has a Jax computer that records short sound and video clips at home. You were in one. If you say yes, clips with you in them can be kept. If you don't, you'll be blacked out and your voice removed.`
          : 'Your family has a Jax computer that records sound and video in the room. Only you can say yes for yourself.'}
      </p>

      {!consent ? (
        <>
          <p style={s.p}>First, go through the agreement. Read each part, or tap <b>Read it to me</b>.</p>
          <JaxReadThrough kind="member" colors={c} onDone={(r) => { setConsent(r); setAgree(true); setAdult(true); window.scrollTo(0, 0); }} />
        </>
      ) : <>
      <div style={s.card}>
        <p style={{ ...s.p, margin: 0 }}>✅ You went through the agreement. <button style={{ background: 'none', border: 'none', color: c.accent, fontSize: 16, padding: 0, cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setConsent(null)}>Go through it again</button></p>
      </div>
      <div style={s.card}>
        {!invite && <>
          <label style={s.label} htmlFor="code">Code from the computer</label>
          <input id="code" style={{ ...s.input, letterSpacing: 6, fontWeight: 800 }} inputMode="numeric" autoComplete="one-time-code" placeholder="123456"
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
        </>}
        <label style={s.label} htmlFor="name">Your first name</label>
        <input id="name" style={s.input} maxLength={40} autoComplete="given-name" value={name} onChange={e => setName(e.target.value)} />
        <label style={s.label} htmlFor="phone">Your Jax phone ID (if you have the Jax app)</label>
        <input id="phone" style={s.input} placeholder="BV-…" maxLength={40} value={phoneId} onChange={e => setPhoneId(e.target.value.toUpperCase())} />
        <label style={s.check}><input type="checkbox" style={s.box} checked={adult} onChange={e => setAdult(e.target.checked)} /> I am 18 or older.</label>
        <label style={s.check}><input type="checkbox" style={s.box} checked={agree} onChange={e => setAgree(e.target.checked)} /> I agree to be recorded by my family's Jax computer, as explained in the agreement.</label>
      </div>

      {error && <p style={s.err}>{error}</p>}
      <button style={s.btn(c.green, !ready)} disabled={!ready} onClick={join}>{busy ? 'Joining…' : 'Yes, I agree — join'}</button>
      </>}
    </div></div>
  );
}
