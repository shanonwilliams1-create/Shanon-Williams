import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const ROOMS = [
  { icon: '🏠', name: 'The BrantVale House', desc: 'Reading rooms. Five books. One group. Weekly sessions.', status: 'coming' },
  { icon: '📰', name: 'World News', desc: 'Stories, announcements, and what\'s happening in the House.', status: 'live', path: '/world-news' },
  { icon: '🎵', name: 'Music Room', desc: 'Weekly group sessions, real instruments, real instruction.', status: 'coming' },
  { icon: '📚', name: 'Tutoring', desc: 'One-on-one academic support. Paid service. Professional tutors.', status: 'coming' },
  { icon: '🎬', name: 'Book Trailers', desc: 'Video trailers for every book in the BrantVale series.', status: 'coming' },
  { icon: '🎨', name: 'Book Covers & More', desc: 'Professional book cover design and formatting.', status: 'coming' },
];

const s = {
  page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { background: 'rgba(5,13,31,0.95)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 18, fontWeight: 800, color: '#00C2FF' },
  navRight: { display: 'flex', gap: 12, alignItems: 'center', fontSize: 13 },
  signOut: { background: 'transparent', border: '1px solid #1E3A5F', color: '#64748B', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13 },
  body: { maxWidth: 1000, margin: '0 auto', padding: '48px 24px' },
  welcome: { fontSize: 26, fontWeight: 800, marginBottom: 6 },
  sub: { fontSize: 14, color: '#64748B', marginBottom: 40 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 16 },
  card: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '22px 20px', display: 'flex', flexDirection: 'column', gap: 10 },
  cardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  badge: { fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', background: 'rgba(100,116,139,0.1)', color: '#64748B', border: '1px solid #1E3A5F', borderRadius: 20, padding: '3px 9px' },
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('bv_user');
      if (!stored) { navigate('/auth/login'); return; }
      setUser(JSON.parse(stored));
    } catch {
      navigate('/auth/login');
    }
  }, []);

  function signOut() {
    localStorage.removeItem('bv_token');
    localStorage.removeItem('bv_user');
    navigate('/');
  }

  if (!user) return null;

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo}>BrantVale</div>
        <div style={s.navRight}>
          <span style={{ color: '#94A3B8' }}>{user.name}</span>
          <button style={s.signOut} onClick={signOut}>Sign Out</button>
        </div>
      </nav>
      <div style={s.body}>
        <div style={s.welcome}>Welcome, {user.name.split(' ')[0]}.</div>
        <div style={s.sub}>The rooms are being built. Check back — things are moving fast.</div>
        <div style={s.grid}>
          {ROOMS.map(r => (
            <div
              key={r.name}
              style={{ ...s.card, opacity: r.status === 'live' ? 1 : 0.75, cursor: r.path ? 'pointer' : 'default' }}
              onClick={() => r.path && navigate(r.path)}
            >
              <div style={s.cardTop}>
                <span style={{ fontSize: 28 }}>{r.icon}</span>
                <span style={{ ...s.badge, ...(r.status === 'live' ? { background: 'rgba(16,185,129,0.1)', color: '#10b981', border: '1px solid rgba(16,185,129,0.3)' } : {}) }}>
                  {r.status === 'live' ? 'Live' : 'Coming Soon'}
                </span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#F1F5F9' }}>{r.name}</div>
              <div style={{ fontSize: 13, color: '#64748B', lineHeight: 1.6 }}>{r.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
