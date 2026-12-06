import React from 'react';
import { useNavigate } from 'react-router-dom';

const INSTRUMENTS = [
  { emoji: '🎸', name: 'Guitar', desc: 'Acoustic and electric. Chords, strumming, and basic lead.' },
  { emoji: '🎹', name: 'Keyboard', desc: 'Notes, scales, and simple songs. No prior music reading needed.' },
  { emoji: '🥁', name: 'Drums', desc: 'Basic rhythm and timing. Bucket drums accepted for beginners.' },
  { emoji: '🎤', name: 'Voice', desc: 'Breathing, pitch, and confidence. Singing as a skill, not a gift.' },
  { emoji: '🎺', name: 'Trumpet', desc: 'Starting from zero. Tone, breath control, and simple melodies.' },
  { emoji: '🪗', name: 'More', desc: 'Tell us what you play or want to learn. We build around you.' },
];

const HOW = [
  { n: 1, color: '#6366F1', title: 'Pick your instrument', body: 'Choose what you want to learn. No experience needed. We start where you are.' },
  { n: 2, color: '#059669', title: 'Join a weekly session', body: 'Small groups. Live instruction. Real feedback. Sessions are one hour, once a week.' },
  { n: 3, color: '#D97706', title: 'Practice between sessions', body: 'Short daily practice builds faster than one long session. We give you a plan.' },
  { n: 4, color: '#7C3AED', title: 'Play something real', body: 'The goal is a real song — something you can play for someone else. That is the finish line.' },
];

const s = {
  page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { background: 'rgba(5,13,31,0.95)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 18, fontWeight: 800, color: '#00C2FF' },
  back: { background: 'transparent', border: '1px solid #1E3A5F', color: '#64748B', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13 },
  body: { maxWidth: 900, margin: '0 auto', padding: '48px 24px 80px' },
  tag: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#6366F1', marginBottom: 10 },
  h1: { fontSize: 32, fontWeight: 800, marginBottom: 12, lineHeight: 1.2 },
  lead: { fontSize: 16, color: '#94A3B8', lineHeight: 1.7, maxWidth: 600, marginBottom: 48 },
  sectionTitle: { fontSize: 18, fontWeight: 800, marginBottom: 20, marginTop: 48 },
  grid3: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 14 },
  instrCard: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '20px 18px' },
  stepRow: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '20px 24px', display: 'flex', gap: 20, alignItems: 'flex-start', marginBottom: 12 },
  bubble: { width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cta: { background: 'linear-gradient(135deg,#1E3A5F,#0B1629)', border: '1px solid #2D4A7A', borderRadius: 20, padding: '36px 32px', textAlign: 'center', marginTop: 48 },
};

export default function MusicRoomPage() {
  const navigate = useNavigate();
  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo}>BrantVale</div>
        <button style={s.back} onClick={() => navigate('/dashboard')}>← House</button>
      </nav>
      <div style={s.body}>
        <div style={s.tag}>BrantVale · Music Room</div>
        <h1 style={s.h1}>Real instruments.<br />Real instruction.</h1>
        <p style={s.lead}>
          Weekly group sessions with live instructors. You pick the instrument. We handle the rest.
          No music theory required. No prior experience required. Just show up ready to learn.
        </p>

        <div style={s.sectionTitle}>Choose your instrument</div>
        <div style={s.grid3}>
          {INSTRUMENTS.map(i => (
            <div key={i.name} style={s.instrCard}>
              <div style={{ fontSize: 32, marginBottom: 10 }}>{i.emoji}</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{i.name}</div>
              <div style={{ fontSize: 13, color: '#64748B', lineHeight: 1.6 }}>{i.desc}</div>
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
          <div style={{ fontSize: 28, marginBottom: 12 }}>🎵</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Sessions opening soon</div>
          <div style={{ fontSize: 14, color: '#64748B', marginBottom: 24, maxWidth: 440, margin: '0 auto 24px' }}>
            The Music Room is finishing setup. Email us to get on the first session list.
          </div>
          <a
            href="mailto:hello@brantvale.com?subject=Music Room — Add Me to the List"
            style={{ display: 'inline-block', background: '#6366F1', color: '#fff', borderRadius: 10, padding: '13px 28px', fontWeight: 800, fontSize: 15, textDecoration: 'none' }}
          >
            Get on the list →
          </a>
        </div>
      </div>
    </div>
  );
}
