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
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
      localStorage.setItem('bv_token', data.token);
      localStorage.setItem('bv_user', JSON.stringify(data.user));
      navigate('/dashboard');
    } catch {
      setError('Something went wrong. Try again.');
      setLoading(false);
    }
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
          <label style={s.label}>Password</label>
          <input style={s.input} type="password" placeholder="At least 6 characters" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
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
