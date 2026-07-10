import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LoginPage() {
  const nav = useNavigate();
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw]   = useState(false);
  const [resent, setResent]   = useState(false);
  const [resending, setResending] = useState(false);

  const resendSetup = async () => {
    if (!email) { setError('Enter your email first, then click Resend.'); return; }
    setResending(true); setError('');
    try {
      const res = await fetch('/api/attorney/resend-setup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      setResent(true);
    } catch {
      setError('Could not send — check your connection.');
    } finally {
      setResending(false);
    }
  };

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
      if (!res.ok) { setError(data.error || 'Login failed'); return; }
      nav('/');
    } catch {
      setError('Network error — please try again.');
    } finally {
      setLoading(false);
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

          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Email</label>
              <input
                type="email" required value={email} onChange={e => setEmail(e.target.value)}
                style={{
                  width: '100%', padding: '10px 12px', border: '1px solid #d1d5db',
                  borderRadius: 10, fontSize: 14, outline: 'none',
                }}
                placeholder="you@lawfirm.com"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPw ? 'text' : 'password'} required value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 40px 10px 12px', border: '1px solid #d1d5db',
                    borderRadius: 10, fontSize: 14, outline: 'none',
                  }}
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
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              {loading ? 'Signing in…' : 'Sign in to Max'}
            </button>

            {resent ? (
              <p style={{ textAlign: 'center', fontSize: 13, color: '#059669', margin: 0 }}>
                ✅ Setup email sent — check your inbox (and spam).
              </p>
            ) : (
              <button type="button" onClick={resendSetup} disabled={resending} style={{
                background: 'none', border: 'none', color: '#7c3aed',
                fontSize: 13, textDecoration: 'underline', cursor: 'pointer', padding: 0, marginTop: 2,
              }}>
                {resending ? 'Sending…' : 'Resend setup email'}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
