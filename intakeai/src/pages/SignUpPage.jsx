import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const s = {
  page: { minHeight: '100vh', background: '#050D1F', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  card: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 16, padding: '40px 36px', width: '100%', maxWidth: 420 },
  logo: { fontSize: 22, fontWeight: 800, color: '#00C2FF', marginBottom: 8 },
  h1: { fontSize: 24, fontWeight: 800, color: '#F1F5F9', marginBottom: 6 },
  sub: { fontSize: 14, color: '#64748B', marginBottom: 32 },
  label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#94A3B8', marginBottom: 6 },
  input: { width: '100%', padding: '12px 14px', background: '#060D1E', border: '1px solid #1E3A5F', borderRadius: 8, color: '#F1F5F9', fontSize: 14, outline: 'none', boxSizing: 'border-box', marginBottom: 20 },
  btn: { width: '100%', padding: '13px', background: '#00C2FF', border: 'none', borderRadius: 8, color: '#050D1F', fontSize: 15, fontWeight: 800, cursor: 'pointer' },
  err: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#FCA5A5', borderRadius: 8, padding: '10px 14px', fontSize: 13, marginBottom: 20 },
  foot: { marginTop: 24, textAlign: 'center', fontSize: 13, color: '#475569' },
  link: { color: '#00C2FF', cursor: 'pointer', fontWeight: 600 },
};

export default function SignUpPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', email: '', password: '', phone: '', address: '',
    paymentMethod: 'venmo', paymentHandle: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [deviceCode, setDeviceCode] = useState('');
  const [showConsent, setShowConsent] = useState(false);
  const [consentTimer, setConsentTimer] = useState(10);
  const [consentAgreed, setConsentAgreed] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/community/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Signup failed.'); setLoading(false); return; }
      setDeviceCode(data.deviceCode || '');
      setShowConsent(true);
      setConsentTimer(10);
      setLoading(false);
    } catch {
      setError('Something went wrong. Try again.');
      setLoading(false);
    }
  }

  React.useEffect(() => {
    if (!showConsent || consentAgreed || consentTimer <= 0) return;
    const timer = setTimeout(() => setConsentTimer(t => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [showConsent, consentTimer, consentAgreed]);

  function handleAgreeConsent() {
    setConsentAgreed(true);
    localStorage.setItem('bv_deviceCode', deviceCode);
    setTimeout(() => navigate('/dashboard'), 500);
  }

  if (showConsent) {
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.h1}>Read the Agreement</div>
          <div style={{ ...s.sub, marginBottom: 20 }}>You must read and agree to continue.</div>
          <div style={{ background: '#060D1E', border: '1px solid #1E3A5F', borderRadius: 8, padding: 16, minHeight: 200, maxHeight: 300, overflowY: 'auto', marginBottom: 20, color: '#B0BEC5', fontSize: 13, lineHeight: 1.6 }}>
            <p><strong>Brantvale Contributor Agreement</strong></p>
            <p>These are the same promises as in the Jax app. By agreeing:</p>
            <ul>
              <li>You are 18 or older, and you are agreeing for yourself.</li>
              <li>What you share is truly yours to share.</li>
              <li>Brantvale may organize your data into sets and sell them to companies and researchers.</li>
              <li>When a set sells, the costs of running Brantvale are paid first, and half of what's left goes to the people in it, paid by Venmo or PayPal. Nothing has sold yet; amounts are estimates.</li>
              <li>Your phone, email, address and payment details are never sold. Buyers see a code, your age range and state, and your name only if you choose to put it on your data.</li>
              <li>We never sell location data alone. Before any health, religion or politics data is sold, we ask you first, every time.</li>
              <li>You can pause, stop, withdraw or delete your data at any time. Data already sold stays with that buyer, and you still get your share.</li>
              <li>Your copyright stays yours; you let Brantvale include your work in sets and sell them.</li>
            </ul>
            <p>Full details: <a href="/policy" target="_blank" rel="noreferrer" style={{ color: '#00C2FF' }}>Privacy Policy</a> · <a href="/terms" target="_blank" rel="noreferrer" style={{ color: '#00C2FF' }}>Terms</a> · <a href="/jax/privacy" target="_blank" rel="noreferrer" style={{ color: '#00C2FF' }}>Jax privacy</a></p>
          </div>
          <button
            style={{ ...s.btn, opacity: consentTimer > 0 ? 0.5 : 1, cursor: consentTimer > 0 ? 'not-allowed' : 'pointer' }}
            onClick={handleAgreeConsent}
            disabled={consentTimer > 0}
          >
            {consentTimer > 0 ? `I Agree (${consentTimer}s)` : 'I Agree'}
          </button>
          {deviceCode && <div style={{ ...s.sub, marginTop: 20, color: '#00C2FF' }}>Device code: <code style={{ background: '#060D1E', padding: '4px 8px' }}>{deviceCode}</code></div>}
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.logo}>BrantVale</div>
        <div style={s.h1}>Create your account</div>
        <div style={s.sub}>Free to join. No card required.</div>
        {error && <div style={s.err}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <label style={s.label}>Your name</label>
          <input style={s.input} placeholder="First Last" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          <label style={s.label}>Email</label>
          <input style={s.input} type="email" placeholder="you@example.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
          <label style={s.label}>Phone</label>
          <input style={s.input} type="tel" placeholder="+1 (555) 000-0000" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} required />
          <label style={s.label}>Mailing Address</label>
          <input style={s.input} placeholder="Street, City, State, ZIP" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} required />
          <label style={s.label}>Password</label>
          <input style={s.input} type="password" placeholder="At least 6 characters" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
          <label style={s.label}>How should we pay you?</label>
          <select style={{ ...s.input, marginBottom: 20 }} value={form.paymentMethod} onChange={e => setForm(f => ({ ...f, paymentMethod: e.target.value }))}>
            <option value="venmo">Venmo</option>
            <option value="paypal">PayPal</option>
          </select>
          <label style={s.label}>{form.paymentMethod === 'venmo' ? 'Venmo username' : 'PayPal email'}</label>
          <input style={s.input} placeholder={form.paymentMethod === 'venmo' ? '@yourname' : 'you@paypal.com'} value={form.paymentHandle} onChange={e => setForm(f => ({ ...f, paymentHandle: e.target.value }))} required />
          <button style={s.btn} type="submit" disabled={loading}>{loading ? 'Creating account…' : 'Create Account'}</button>
        </form>
        <div style={s.foot}>
          Already have an account?{' '}
          <span style={s.link} onClick={() => navigate('/auth/login')}>Sign in</span>
        </div>
        <div style={{ ...s.foot, marginTop: 12 }}>
          <span style={s.link} onClick={() => navigate('/')}>← Back to BrantVale</span>
        </div>
      </div>
    </div>
  );
}
