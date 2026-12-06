import React from 'react';
import { useNavigate } from 'react-router-dom';

const BOOKS = [
  { n: 1, title: 'Back of the Ridge', genre: 'Horror', emoji: '🏔️', desc: 'Something lives in the ridge behind Millhaven. The town has known it for generations. Nobody talks about it out loud.' },
  { n: 2, title: 'What the River Gives', genre: 'Fiction', emoji: '🌊', desc: 'A family, a drought, and a river that keeps giving things back that should have stayed gone.' },
  { n: 3, title: 'The Count', genre: 'Mystery', emoji: '🔍', desc: 'Four bodies. One county. And a detective who keeps finding the same fingerprint.' },
  { n: 4, title: 'Granite Ridge: The Frequency', genre: 'Speculative', emoji: '⚡', desc: 'The signal started in 2019. By 2022 it had a pattern. By 2024 it had a name.' },
  { n: 5, title: 'The Hole Watch', genre: 'Thriller', emoji: '⚠️', desc: 'Three workers. One deep mine. And a shift that started six hours ago with no end in sight.' },
];

const s = {
  page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { background: 'rgba(5,13,31,0.95)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 18, fontWeight: 800, color: '#00C2FF' },
  back: { background: 'transparent', border: '1px solid #1E3A5F', color: '#64748B', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13 },
  body: { maxWidth: 900, margin: '0 auto', padding: '48px 24px 80px' },
  tag: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#F59E0B', marginBottom: 10 },
  h1: { fontSize: 32, fontWeight: 800, marginBottom: 12, lineHeight: 1.2 },
  lead: { fontSize: 16, color: '#94A3B8', lineHeight: 1.7, maxWidth: 600, marginBottom: 48 },
  bookCard: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 16, padding: '28px 24px', marginBottom: 16, display: 'flex', gap: 24, alignItems: 'flex-start' },
  num: { width: 48, height: 48, borderRadius: 12, background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  badge: { fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', background: 'rgba(100,116,139,0.1)', color: '#64748B', border: '1px solid #1E3A5F', borderRadius: 20, padding: '3px 9px', display: 'inline-block', marginBottom: 8 },
  trailerBox: { background: 'rgba(245,158,11,0.05)', border: '2px dashed rgba(245,158,11,0.2)', borderRadius: 12, padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 10, color: '#64748B', fontSize: 13 },
  cta: { background: 'linear-gradient(135deg,#1A1500,#0B1629)', border: '1px solid #3D2800', borderRadius: 20, padding: '36px 32px', textAlign: 'center', marginTop: 48 },
};

export default function BookTrailersPage() {
  const navigate = useNavigate();
  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo}>BrantVale</div>
        <button style={s.back} onClick={() => navigate('/dashboard')}>← House</button>
      </nav>
      <div style={s.body}>
        <div style={s.tag}>BrantVale · Book Trailers</div>
        <h1 style={s.h1}>Every book.<br />A video trailer.</h1>
        <p style={s.lead}>
          Short video previews for every book in the BrantVale series.
          Watch before you read. Know what you're getting into.
        </p>

        {BOOKS.map(b => (
          <div key={b.n} style={s.bookCard}>
            <div style={s.num}>
              <span style={{ fontSize: 24 }}>{b.emoji}</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={s.badge}>{b.genre}</div>
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Book {b.n} — {b.title}</div>
              <div style={{ fontSize: 14, color: '#64748B', lineHeight: 1.65, marginBottom: 14 }}>{b.desc}</div>
              <div style={s.trailerBox}>
                <span style={{ fontSize: 20 }}>🎬</span>
                <span>Trailer coming soon — production in progress</span>
              </div>
            </div>
          </div>
        ))}

        <div style={s.cta}>
          <div style={{ fontSize: 28, marginBottom: 12 }}>🎬</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Trailers drop soon</div>
          <div style={{ fontSize: 14, color: '#64748B', marginBottom: 24, maxWidth: 440, margin: '0 auto 24px' }}>
            We're filming now. Get notified when the first trailer drops.
          </div>
          <a
            href="mailto:hello@brantvale.com?subject=Book Trailers — Notify Me"
            style={{ display: 'inline-block', background: '#D97706', color: '#fff', borderRadius: 10, padding: '13px 28px', fontWeight: 800, fontSize: 15, textDecoration: 'none' }}
          >
            Notify me →
          </a>
        </div>
      </div>
    </div>
  );
}
