import React from 'react';
import { useNavigate } from 'react-router-dom';

const BG = '#050D1F';
const CARD = '#0B1629';
const BORDER = '#1E3A5F';
const BLUE = '#00C2FF';
const VIOLET = '#7c3aed';

const PIECES = [
  {
    icon: '📊',
    name: 'Brantvale Jax',
    color: BLUE,
    summary: 'Adults 18 and older install the Jax app on their phone or computer. With their full consent, in plain language, the app records data about how they use their device. That data is sold to researchers and businesses. The person who shared it gets half of what it earns after costs. Brantvale keeps the other half.',
    why: 'Jax is how Brantvale funds itself. No outside investors. No grants. The revenue from Jax pays for the tutors, the reading groups, the writers, and everything else Brantvale is building.',
  },
  {
    icon: '🏠',
    name: 'The Brantvale House',
    color: '#10b981',
    summary: 'Reading groups for kids. Small groups, five books, weekly sessions with a real facilitator. Families pay $25 a year to join. That membership fee goes directly toward paying the tutors and facilitators who run the sessions. No tutor is ever asked to volunteer.',
    why: 'Kids who can\'t read by the end of third grade are four times more likely to drop out of high school. This is the problem Brantvale was built to work on. The House is where that work happens.',
  },
  {
    icon: '📰',
    name: 'Brantvale World News',
    color: '#f59e0b',
    summary: 'A publication that covers community stories — what athletes do at children\'s hospitals, what self-published authors are building, what\'s happening inside the House. Free for the first year. After that, $45 a year. Advertising from brands that want to reach families helps cover costs.',
    why: 'The subscription revenue and ad money go back into the operation — paying writers, paying tutors, keeping the platform running. We write the good stuff. That\'s the whole idea.',
  },
  {
    icon: '🎨',
    name: 'House Covers & More',
    color: VIOLET,
    summary: 'Professional book cover design for independent and self-published authors. This is where Brantvale started. Ebook covers, paperback wraps, hardcover jackets, interior formatting. Authors pay for the work. Tutors and reading groups get the benefit.',
    why: 'The cover business was the first thing. It proved the model — do real work, charge fair prices, use the revenue to build something bigger.',
  },
  {
    icon: '💻',
    name: 'Brantvale Software',
    color: '#6366f1',
    summary: 'AI-powered tools for law firms and service businesses. IntakeAI handles client intake for attorneys — automating the first contact so no lead gets missed. Built and owned by Brantvale.',
    why: 'Software revenue is another funding stream that feeds the whole operation. Everything Brantvale builds either generates revenue or uses it to do something good.',
  },
];

export default function HowBrantvaleWorksPage() {
  const navigate = useNavigate();

  const s = {
    page: { minHeight: '100vh', background: BG, color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
    nav: { background: 'rgba(5,13,31,0.95)', borderBottom: `1px solid ${BORDER}`, padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(12px)' },
    logo: { fontSize: 18, fontWeight: 800, color: BLUE, cursor: 'pointer' },
    back: { background: 'transparent', border: `1px solid ${BORDER}`, color: '#94A3B8', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13 },
    body: { maxWidth: 800, margin: '0 auto', padding: '56px 24px 100px' },
    tag: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: BLUE, marginBottom: 12 },
    h1: { fontSize: 'clamp(28px,5vw,44px)', fontWeight: 800, lineHeight: 1.1, marginBottom: 20, letterSpacing: '-0.5px' },
    lead: { fontSize: 17, color: '#94A3B8', lineHeight: 1.8, marginBottom: 16, maxWidth: 680 },
    leadBold: { fontSize: 17, color: '#F1F5F9', lineHeight: 1.8, marginBottom: 48, maxWidth: 680, fontWeight: 600 },
    divider: { borderTop: `1px solid ${BORDER}`, margin: '48px 0' },
    card: { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 16, padding: '28px 24px', marginBottom: 20 },
    cardTop: { display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 },
    iconBox: (color) => ({ width: 44, height: 44, borderRadius: 10, background: `${color}22`, border: `1px solid ${color}44`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }),
    cardName: { fontSize: 18, fontWeight: 800, color: '#F1F5F9' },
    cardBody: { fontSize: 14, color: '#94A3B8', lineHeight: 1.75, marginBottom: 14 },
    whyBox: (color) => ({ background: `${color}11`, border: `1px solid ${color}33`, borderRadius: 10, padding: '12px 16px' }),
    whyLabel: { fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#64748B', marginBottom: 6 },
    whyText: { fontSize: 13, color: '#94A3B8', lineHeight: 1.65 },
    closingBox: { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 16, padding: '32px 28px', marginTop: 48 },
    closingTitle: { fontSize: 20, fontWeight: 800, marginBottom: 14, color: '#F1F5F9' },
    closingBody: { fontSize: 15, color: '#94A3B8', lineHeight: 1.8 },
  };

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo} onClick={() => navigate('/')}>Brantvale</div>
        <button style={s.back} onClick={() => navigate('/')}>← Home</button>
      </nav>

      <div style={s.body}>
        <div style={s.tag}>Brantvale</div>
        <h1 style={s.h1}>How Brantvale Works</h1>

        <p style={s.lead}>
          Brantvale is not one thing. It is several things that work together — each one generating revenue or doing something good with it, usually both at the same time.
        </p>
        <p style={s.leadBold}>
          We say this ourselves because we want you to understand it before someone else explains it wrong.
        </p>

        <div style={s.divider} />

        {PIECES.map(p => (
          <div key={p.name} style={s.card}>
            <div style={s.cardTop}>
              <div style={s.iconBox(p.color)}>{p.icon}</div>
              <div style={s.cardName}>{p.name}</div>
            </div>
            <p style={s.cardBody}>{p.summary}</p>
            <div style={s.whyBox(p.color)}>
              <div style={s.whyLabel}>Why it exists</div>
              <div style={s.whyText}>{p.why}</div>
            </div>
          </div>
        ))}

        <div style={s.closingBox}>
          <div style={s.closingTitle}>The honest version</div>
          <p style={s.closingBody}>
            Jax collects data. That is true. Every person who uses it reads exactly what is collected, in plain language, before they agree to anything. They can stop any time with one button. They get paid for what they share.
          </p>
          <p style={{ ...s.closingBody, marginTop: 14 }}>
            That money funds tutors for kids who need them, reading groups for families who can't always afford what their child deserves, and writers who tell stories that don't get told anywhere else.
          </p>
          <p style={{ ...s.closingBody, marginTop: 14 }}>
            If that sounds like a strange combination — good. It is. We built it this way on purpose.
          </p>
          <p style={{ ...s.closingBody, marginTop: 14, color: '#F1F5F9', fontWeight: 700 }}>
            Brantvale is built by Shanon Williams. brantvale.com
          </p>
        </div>
      </div>
    </div>
  );
}
