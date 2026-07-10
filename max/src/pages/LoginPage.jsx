import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const INPUT = { width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none', boxSizing: 'border-box' };
const BTN   = { background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 12, padding: '12px 0', fontSize: 15, fontWeight: 700, cursor: 'pointer' };

export default function LoginPage() {
  const nav = useNavigate();

  // step: 'login' | '2fa' | 'setup'
  const [step, setStep]         = useState('login');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  // 2FA state
  const [tempToken, setTempToken] = useState('');
  const [twoFaVia, setTwoFaVia]   = useState('');   // 'sms' | 'email'
  const [twoFaPhone, setTwoFaPhone] = useState(''); // last 4 digits
  const [code, setCode]           = useState('');
  const [remember, setRemember]   = useState(false);

  // Setup state
  const [setupCode, setSetupCode] = useState('');

  const submit = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res  = await fetch('/api/attorney/login', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        if ((data.error || '').toLowerCase().includes('not set up')) setStep('setup');
        return;
      }
      if (data.ok) {
        nav('/');
        return;
      }
      if (data.requires2fa) {
        setTempToken(data.tempToken || '');
        setTwoFaVia(data.via || 'email');
        setTwoFaPhone(data.phone || '');
        setCode('');
        setStep('2fa');
        return;
      }
      // Unexpected 200 — still try navigating
      nav('/');
    } catch {
      setError('Network error — please try again.');
    } finally {
      setLoading(false);
    }
  };

  const submitCode = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await fetch('/api/attorney/verify-2fa', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tempToken, code: code.trim(), rememberDevice: remember }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Incorrect code — try again.');
        return;
      }
      nav('/');
    } catch {
      setError('Network error — please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getSetupLink = e => {
    e.preventDefault();
    if (!email)      { setError('Enter your email above first.'); return; }
    if (!setupCode)  { setError('Enter your setup code.'); return; }
    window.location.href = `/api/attorney/get-setup-link?email=${encodeURIComponent(email)}&code=${encodeURIComponent(setupCode)}`;
  };

  const shell = children => (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4c1d95 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 56, marginBottom: 8 }}>🤖</div>
          <h1 style={{ color: '#fff', fontSize: 26, fontWeight: 700, margin: 0 }}>Max</h1>
          <p style={{ color: '#c4b5fd', fontSize: 14, margin: '6px 0 0' }}>Sign in to continue</p>
        </div>
        <div style={{ background: '#fff', borderRadius: 20, padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
          {error && (
            <div style={{ marginBottom: 16, padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, fontSize: 13, color: '#b91c1c' }}>
              {error}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );

  if (step === '2fa') return shell(
    <form onSubmit={submitCode} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 8 }}>📱</div>
        <div style={{ fontWeight: 700, fontSize: 16, color: '#111827' }}>Enter your verification code</div>
        <div style={{ fontSize: 13, color: '#6b7280', marginTop: 6, lineHeight: 1.5 }}>
          {twoFaVia === 'sms'
            ? <>We sent a 6-digit code to the phone ending in <strong>{twoFaPhone}</strong>.</>
            : <>We emailed a 6-digit code to <strong>{email}</strong>.</>}
        </div>
      </div>

      <div>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>6-digit code</label>
        <input
          type="text" inputMode="numeric" pattern="[0-9]*" maxLength={6}
          required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
          autoFocus autoComplete="one-time-code"
          style={{ ...INPUT, textAlign: 'center', letterSpacing: 6, fontSize: 22, fontWeight: 700 }}
          placeholder="000000"
        />
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
        <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ width: 16, height: 16 }} />
        Remember this browser for 30 days
      </label>

      <button type="submit" disabled={loading || code.length !== 6} style={{ ...BTN, opacity: (loading || code.length !== 6) ? 0.65 : 1 }}>
        {loading ? 'Verifying…' : 'Verify →'}
      </button>

      <button type="button" onClick={() => { setStep('login'); setError(''); setCode(''); }} style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 13, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>
        ← Back to sign in
      </button>
    </form>
  );

  if (step === 'setup') return shell(
    <form onSubmit={getSetupLink} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ margin: 0, fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
        Your account isn't set up yet. Enter the setup code to create your password.
      </p>
      <div>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Setup Code</label>
        <input type="text" required value={setupCode} onChange={e => setSetupCode(e.target.value)} style={INPUT} placeholder="Enter code" autoFocus />
      </div>
      <button type="submit" style={BTN}>Set my password →</button>
      <button type="button" onClick={() => { setStep('login'); setError(''); }} style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 13, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>
        Back to sign in
      </button>
    </form>
  );

  return shell(
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Email</label>
        <input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" style={INPUT} placeholder="you@lawfirm.com" />
      </div>

      <div>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Password</label>
        <div style={{ position: 'relative' }}>
          <input
            type={showPw ? 'text' : 'password'} required value={password}
            onChange={e => setPassword(e.target.value)} autoComplete="current-password"
            style={{ ...INPUT, paddingRight: 40 }} placeholder="••••••••"
          />
          <button type="button" onClick={() => setShowPw(v => !v)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#9ca3af', fontSize: 14, padding: 2 }}>
            {showPw ? '🙈' : '👁️'}
          </button>
        </div>
      </div>

      <button type="submit" disabled={loading} style={{ ...BTN, marginTop: 4, opacity: loading ? 0.7 : 1 }}>
        {loading ? 'Signing in…' : 'Sign in to Max'}
      </button>
    </form>
  );
}
