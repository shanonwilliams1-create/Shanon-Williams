import { useEffect, useState } from 'react';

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

function readSaved() {
  try { return JSON.parse(localStorage.getItem(LEAVE_KEY) || 'null'); } catch { return null; }
}

export default function JaxFamilyPage() {
  const [saved, setSaved] = useState(readSaved);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [phoneId, setPhoneId] = useState('');
  const [adult, setAdult] = useState(false);
  const [agree, setAgree] = useState(false);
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

  const ready = (invite || code.length === 6) && name.trim() && adult && agree && !busy;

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
        ? await post('join-invite', { invite: invite.code, name: name.trim(), adult, agree, phoneDeviceId: phoneId.trim() || undefined })
        : await post('join', { code, name: name.trim(), adult, agree, phoneDeviceId: phoneId.trim() || undefined });
      const v = { memberId: j.memberId, leaveToken: j.leaveToken, name: name.trim() };
      try { localStorage.setItem(LEAVE_KEY, JSON.stringify(v)); } catch {}
      setSaved(v);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  async function leave() {
    if (!window.confirm('Leave the family? The computer stops keeping recordings with you in them.')) return;
    setBusy(true); setError('');
    try {
      await post('leave', { memberId: saved.memberId, leaveToken: saved.leaveToken });
      try { localStorage.removeItem(LEAVE_KEY); } catch {}
      setSaved(null);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  if (saved) {
    return (
      <div style={s.page}><div style={s.wrap}>
        <h1 style={s.h1}>✅ You're in, {saved.name}</h1>
        <p style={s.p}>The family Jax computer can now keep recordings with you in them.</p>
        <div style={s.card}>
          <p style={{ ...s.p, margin: 0 }}>Want to stop? Press the button below at any time. To stop one recording right now, press the red <b>Stop</b> button on the computer screen.</p>
        </div>
        {error && <p style={s.err}>{error}</p>}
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

      <div style={s.card}>
        <b style={{ fontSize: 18 }}>What happens</b>
        <ul style={{ paddingLeft: 22, margin: '10px 0 0', listStyle: 'disc' }}>
          <li style={s.li}>The computer records short sound and video clips of the room.</li>
          <li style={s.li}>The clips go to the Brantvale research program, locked (encrypted).</li>
          <li style={s.li}>A computer check deletes any clip with a child, or with more people than the family.</li>
          <li style={s.li}>A red <b>Recording</b> sign shows on the computer, with a <b>Stop</b> button anyone can press.</li>
          <li style={s.li}>You can leave at any time on this page.</li>
        </ul>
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
        <label style={s.check}><input type="checkbox" style={s.box} checked={agree} onChange={e => setAgree(e.target.checked)} /> I agree to be recorded by my family's Jax computer, as explained above.</label>
      </div>

      {error && <p style={s.err}>{error}</p>}
      <button style={s.btn(c.green, !ready)} disabled={!ready} onClick={join}>{busy ? 'Joining…' : 'Yes, I agree — join'}</button>
    </div></div>
  );
}
