import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LoginPage() {
  const nav = useNavigate();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPw, setShowPw]     = useState(false);
  const [setupMode, setSetupMode] = useState(false);
  const [setupCode, setSetupCode] = useState('');
  const [setupLoading, setSetupLoading] = useState(false);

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
        if ((data.error || '').includes('not set up')) setSetupMode(true);
        return;
      }
      nav('/');
    } catch {
      setError('Network error — please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getSetupLink = async e => {
    e.preventDefault();
    if (!email) { setError('Enter your email above first.'); return; }
    setSetupLoading(true); setError('');
    try {
      const res  = await fetch(
        `/api/attorney/get-setup-link?email=${encodeURIComponent(email)}&code=${encodeURIComponent(setupCode)}`
      );
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Invalid code.'); return; }
      window.location.href = `/attorney/set-password?token=${data.token}`;
    } catch {
      setError('Network error — please try again.');
    } finally {
      setSetupLoading(false);
    }
  };

  return (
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

        <div style={{
          background: '#fff', borderRadius: 20, padding: 28,
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        }}>
          {error && (
            <div style={{
              marginBottom: 16, padding: '10px 14px', background: '#fef2f2',
              border: '1px solid #fecaca', borderRadius: 10, fontSize: 13, color: '#b91c1c',
            }}>{error}</div>
          )}

          {!setupMode ? (
            <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Email</label>
                <input
                  type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none' }}
                  placeholder="you@lawfirm.com"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPw ? 'text' : 'password'} required value={password}
                    onChange={e => setPassword(e.target.value)}
                    style={{ width: '100%', padding: '10px 40px 10px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none' }}
                    placeholder="••••••••"
                  />
                  <button type="button" onClick={() => setShowPw(v => !v)} style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: '#9ca3af', fontSize: 14, padding: 2,
                  }}>{showPw ? '🙈' : '👁️'}</button>
                </div>
              </div>

              <button type="submit" disabled={loading} style={{
                background: loading ? '#8b5cf6' : '#7c3aed', color: '#fff',
                border: 'none', borderRadius: 12, padding: '12px 0',
                fontSize: 15, fontWeight: 700, marginTop: 4, opacity: loading ? 0.7 : 1,
              }}>
                {loading ? 'Signing in…' : 'Sign in to Max'}
              </button>
            </form>
          ) : (
            <form onSubmit={getSetupLink} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ margin: 0, fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
                Your account isn't set up yet. Enter the setup code to create your password.
              </p>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Setup Code</label>
                <input
                  type="text" required value={setupCode} onChange={e => setSetupCode(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none' }}
                  placeholder="Enter code"
                  autoFocus
                />
              </div>

              <button type="submit" disabled={setupLoading} style={{
                background: setupLoading ? '#8b5cf6' : '#7c3aed', color: '#fff',
                border: 'none', borderRadius: 12, padding: '12px 0',
                fontSize: 15, fontWeight: 700, opacity: setupLoading ? 0.7 : 1,
              }}>
                {setupLoading ? 'Loading…' : 'Set my password →'}
              </button>

              <button type="button" onClick={() => { setSetupMode(false); setError(''); }} style={{
                background: 'none', border: 'none', color: '#6b7280',
                fontSize: 13, textDecoration: 'underline', cursor: 'pointer', padding: 0,
              }}>
                Back to sign in
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
