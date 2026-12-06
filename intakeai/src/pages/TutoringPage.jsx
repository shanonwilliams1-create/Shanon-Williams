import React from 'react';
import { useNavigate } from 'react-router-dom';

const SUBJECTS = [
  { emoji: '📖', name: 'Reading', desc: 'Phonics, fluency, and comprehension. All grade levels.' },
  { emoji: '🔢', name: 'Math', desc: 'From basic arithmetic through algebra and geometry.' },
  { emoji: '✏️', name: 'Writing', desc: 'Sentences, paragraphs, essays, and research papers.' },
  { emoji: '🔬', name: 'Science', desc: 'Biology, earth science, chemistry basics, and lab prep.' },
  { emoji: '🌍', name: 'Social Studies', desc: 'History, geography, civics, and current events.' },
  { emoji: '🧠', name: 'Test Prep', desc: 'State tests, SAT/ACT prep, and study skills.' },
];

const HOW = [
  { n: 1, color: '#6366F1', title: 'Book a session', body: 'Pick a subject and a time. Sessions are one hour. We match you with a tutor who knows your grade level.' },
  { n: 2, color: '#059669', title: 'Meet your tutor', body: 'All BrantVale tutors are vetted professionals. Your first session includes a short assessment so the tutor knows exactly where to start.' },
  { n: 3, color: '#D97706', title: 'Work on real material', body: 'No worksheets pulled from the internet. We work on your actual assignments, upcoming tests, or specific gaps you want to close.' },
  { n: 4, color: '#DC2626', title: 'Track progress', body: 'After each session your tutor sends a short note — what was covered, what still needs work, and what to do before next time.' },
];

const s = {
  page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { background: 'rgba(5,13,31,0.95)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 18, fontWeight: 800, color: '#00C2FF' },
  back: { background: 'transparent', border: '1px solid #1E3A5F', color: '#64748B', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13 },
  body: { maxWidth: 900, margin: '0 auto', padding: '48px 24px 80px' },
  tag: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#059669', marginBottom: 10 },
  h1: { fontSize: 32, fontWeight: 800, marginBottom: 12, lineHeight: 1.2 },
  lead: { fontSize: 16, color: '#94A3B8', lineHeight: 1.7, maxWidth: 600, marginBottom: 48 },
  price: { display: 'inline-block', background: 'rgba(5,150,105,0.1)', border: '1px solid rgba(5,150,105,0.3)', borderRadius: 10, padding: '10px 20px', fontSize: 15, fontWeight: 700, color: '#10b981', marginBottom: 48 },
  sectionTitle: { fontSize: 18, fontWeight: 800, marginBottom: 20, marginTop: 48 },
  grid3: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 14 },
  subCard: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '20px 18px' },
  stepRow: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '20px 24px', display: 'flex', gap: 20, alignItems: 'flex-start', marginBottom: 12 },
  bubble: { width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cta: { background: 'linear-gradient(135deg,#0B2A1A,#0B1629)', border: '1px solid #1A4A2A', borderRadius: 20, padding: '36px 32px', textAlign: 'center', marginTop: 48 },
};

export default function TutoringPage() {
  const navigate = useNavigate();
  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo}>BrantVale</div>
        <button style={s.back} onClick={() => navigate('/dashboard')}>← House</button>
      </nav>
      <div style={s.body}>
        <div style={s.tag}>BrantVale · Tutoring</div>
        <h1 style={s.h1}>One-on-one.<br />Professional tutors.</h1>
        <p style={s.lead}>
          Real tutors. Real subjects. Sessions booked by the hour.
          We work on what you are actually struggling with — not a generic curriculum.
        </p>
        <div style={s.price}>$35 per hour · No contracts · Cancel anytime</div>

        <div style={s.sectionTitle}>Subjects we cover</div>
        <div style={s.grid3}>
          {SUBJECTS.map(s2 => (
            <div key={s2.name} style={s.subCard}>
              <div style={{ fontSize: 30, marginBottom: 10 }}>{s2.emoji}</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{s2.name}</div>
              <div style={{ fontSize: 13, color: '#64748B', lineHeight: 1.6 }}>{s2.desc}</div>
            </div>
          ))}
        </div>

        <div style={s.sectionTitle}>How it works</div>
        {HOW.map(step => (
          <div key={step.n} style={s.stepRow}>
            <div style={{ ...s.bubble, background: step.color }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: '#fff' }}>{step.n}</span>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: step.color, marginBottom: 4 }}>Step {step.n}</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 5 }}>{step.title}</div>
              <div style={{ fontSize: 13, color: '#64748B', lineHeight: 1.65 }}>{step.body}</div>
            </div>
          </div>
        ))}

        <div style={s.cta}>
          <div style={{ fontSize: 28, marginBottom: 12 }}>📚</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Book your first session</div>
          <div style={{ fontSize: 14, color: '#64748B', marginBottom: 24, maxWidth: 440, margin: '0 auto 24px' }}>
            Email us the subject, grade level, and what you want to work on. We'll match you with a tutor and get you scheduled.
          </div>
          <a
            href="mailto:hello@brantvale.com?subject=Tutoring — Book a Session"
            style={{ display: 'inline-block', background: '#059669', color: '#fff', borderRadius: 10, padding: '13px 28px', fontWeight: 800, fontSize: 15, textDecoration: 'none' }}
          >
            Book a session →
          </a>
        </div>
      </div>
    </div>
  );
}
