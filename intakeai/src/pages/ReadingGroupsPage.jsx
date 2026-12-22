import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const VIOLET = '#7c3aed';
const BG = '#050D1F';
const CARD = '#0B1629';
const BORDER = '#1E3A5F';

const HOW = [
  {
    n: 1,
    color: '#7c3aed',
    title: 'Five books, one group',
    body: 'Every group reads five Brantvale books together over the course of a session. Groups are small — close enough that every kid knows everyone in the room.',
  },
  {
    n: 2,
    color: '#059669',
    title: 'Weekly sessions',
    body: 'Groups meet once a week. A facilitator leads the discussion — asking questions, keeping it moving, making sure every voice gets heard.',
  },
  {
    n: 3,
    color: '#d97706',
    title: 'Two ways in: the Draw and the Nomination',
    body: 'Half the spots in each group are filled by the Draw — anyone who signs up is in the pool. The other half come through Nominations — a member who already knows you invites you in.',
  },
  {
    n: 4,
    color: '#dc2626',
    title: 'Name your group',
    body: 'Once a group forms, the members name it themselves. That name is theirs. It goes on the board, on the site, and it stays.',
  },
];

const FOR_AUTHORS = [
  'Your book gets read by a real group — not just downloaded and forgotten.',
  'The group discusses it, which means real feedback from real readers.',
  'Author features appear in Brantvale World News after the session.',
  'You can join the final session to hear what the group thought.',
];

export default function ReadingGroupsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('join'); // 'join' | 'author'
  const [form, setForm] = useState({ name: '', email: '', child_name: '', child_age: '', how: '' });
  const [authorForm, setAuthorForm] = useState({ name: '', email: '', book_title: '', book_link: '', note: '' });
  const [submitted, setSubmitted] = useState(false);
  const [authorSubmitted, setAuthorSubmitted] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleJoin(e) {
    e.preventDefault();
    setSending(true);
    try {
      await fetch('/api/reading-group/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
    } catch (_) {}
    setSending(false);
    setSubmitted(true);
  }

  async function handleAuthor(e) {
    e.preventDefault();
    setSending(true);
    try {
      await fetch('/api/reading-group/author', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authorForm),
      });
    } catch (_) {}
    setSending(false);
    setAuthorSubmitted(true);
  }

  const s = {
    page: { minHeight: '100vh', background: BG, color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
    nav: { background: 'rgba(5,13,31,0.95)', borderBottom: `1px solid ${BORDER}`, padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(12px)' },
    logo: { fontSize: 18, fontWeight: 800, color: '#00C2FF', cursor: 'pointer' },
    back: { background: 'transparent', border: `1px solid ${BORDER}`, color: '#94A3B8', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13 },
    body: { maxWidth: 900, margin: '0 auto', padding: '48px 24px 80px' },
    tag: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: VIOLET, marginBottom: 10 },
    h1: { fontSize: 'clamp(28px,5vw,44px)', fontWeight: 800, lineHeight: 1.1, marginBottom: 16, letterSpacing: '-0.5px' },
    lead: { fontSize: 16, color: '#94A3B8', lineHeight: 1.7, maxWidth: 640, marginBottom: 56 },
    sectionTitle: { fontSize: 20, fontWeight: 800, marginBottom: 20, marginTop: 56, color: '#F1F5F9' },
    howGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 16, marginBottom: 56 },
    howCard: { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: '22px 20px' },
    num: (color) => ({ width: 32, height: 32, borderRadius: 8, background: `${color}22`, border: `1px solid ${color}44`, color, fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }),
    howTitle: { fontSize: 15, fontWeight: 700, marginBottom: 8, color: '#F1F5F9' },
    howBody: { fontSize: 13, color: '#64748B', lineHeight: 1.65 },
    tabRow: { display: 'flex', gap: 8, marginBottom: 28 },
    tab: (active) => ({ background: active ? VIOLET : 'transparent', color: active ? '#fff' : '#94A3B8', border: `1px solid ${active ? VIOLET : BORDER}`, borderRadius: 8, padding: '8px 20px', fontWeight: 700, fontSize: 14, cursor: 'pointer' }),
    form: { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 16, padding: '28px 24px', maxWidth: 540 },
    label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#94A3B8', marginBottom: 6 },
    input: { width: '100%', background: '#060f24', border: `1px solid ${BORDER}`, borderRadius: 8, padding: '10px 12px', color: '#F1F5F9', fontSize: 14, boxSizing: 'border-box', marginBottom: 16 },
    textarea: { width: '100%', background: '#060f24', border: `1px solid ${BORDER}`, borderRadius: 8, padding: '10px 12px', color: '#F1F5F9', fontSize: 14, boxSizing: 'border-box', marginBottom: 16, resize: 'vertical', minHeight: 80 },
    btn: { background: VIOLET, color: '#fff', border: 'none', borderRadius: 8, padding: '12px 28px', fontWeight: 700, fontSize: 15, cursor: 'pointer', width: '100%' },
    success: { background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 12, padding: '20px 24px', color: '#10b981', fontWeight: 600, fontSize: 15 },
    authorList: { display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 32 },
    authorItem: { display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14, color: '#94A3B8', lineHeight: 1.5 },
    dot: { width: 6, height: 6, borderRadius: '50%', background: VIOLET, marginTop: 7, flexShrink: 0 },
  };

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo} onClick={() => navigate('/')}>Brantvale</div>
        <button style={s.back} onClick={() => navigate('/')}>← Home</button>
      </nav>

      <div style={s.body}>
        <div style={s.tag}>The Brantvale House</div>
        <h1 style={s.h1}>Reading Groups</h1>
        <p style={s.lead}>
          Small groups. Real books. Weekly sessions with a facilitator who keeps the conversation going.
          Kids name their group and belong to something that's theirs. Self-published authors get a room where their work is actually read.
        </p>

        {/* How it works */}
        <div style={s.sectionTitle}>How it works</div>
        <div style={s.howGrid}>
          {HOW.map(h => (
            <div key={h.n} style={s.howCard}>
              <div style={s.num(h.color)}>{h.n}</div>
              <div style={s.howTitle}>{h.title}</div>
              <div style={s.howBody}>{h.body}</div>
            </div>
          ))}
        </div>

        {/* For authors section */}
        <div style={s.sectionTitle}>For self-published authors</div>
        <p style={{ fontSize: 14, color: '#64748B', lineHeight: 1.7, marginBottom: 20, maxWidth: 580 }}>
          There is almost nowhere for independent authors to get their book in front of readers who will actually discuss it.
          Brantvale reading groups are one of those places. Submit your book and if it's a fit, we'll schedule it.
        </p>
        <div style={s.authorList}>
          {FOR_AUTHORS.map((item, i) => (
            <div key={i} style={s.authorItem}>
              <div style={s.dot} />
              <span>{item}</span>
            </div>
          ))}
        </div>

        {/* Tab: join or author */}
        <div style={s.sectionTitle}>Sign up</div>
        <div style={s.tabRow}>
          <button style={s.tab(tab === 'join')} onClick={() => setTab('join')}>Join a group</button>
          <button style={s.tab(tab === 'author')} onClick={() => setTab('author')}>Submit a book</button>
        </div>

        {tab === 'join' && (
          submitted ? (
            <div style={s.success}>
              You're on the list. We'll reach out when a group forms near you or a spot opens up. Thank you for signing up.
            </div>
          ) : (
            <form style={s.form} onSubmit={handleJoin}>
              <label style={s.label}>Your name</label>
              <input style={s.input} required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Your full name" />

              <label style={s.label}>Your email</label>
              <input style={s.input} type="email" required value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@email.com" />

              <label style={s.label}>Child's name</label>
              <input style={s.input} required value={form.child_name} onChange={e => setForm(f => ({ ...f, child_name: e.target.value }))} placeholder="First name is fine" />

              <label style={s.label}>Child's age</label>
              <input style={s.input} required value={form.child_age} onChange={e => setForm(f => ({ ...f, child_age: e.target.value }))} placeholder="e.g. 8" />

              <label style={s.label}>How did you hear about Brantvale? (optional)</label>
              <textarea style={s.textarea} value={form.how} onChange={e => setForm(f => ({ ...f, how: e.target.value }))} placeholder="A friend, the website, social media..." />

              <button style={s.btn} type="submit" disabled={sending}>{sending ? 'Sending…' : 'Sign me up'}</button>
            </form>
          )
        )}

        {tab === 'author' && (
          authorSubmitted ? (
            <div style={s.success}>
              Got it. We'll review your book and reach out within a week. Thank you for submitting.
            </div>
          ) : (
            <form style={s.form} onSubmit={handleAuthor}>
              <label style={s.label}>Your name</label>
              <input style={s.input} required value={authorForm.name} onChange={e => setAuthorForm(f => ({ ...f, name: e.target.value }))} placeholder="Author name" />

              <label style={s.label}>Your email</label>
              <input style={s.input} type="email" required value={authorForm.email} onChange={e => setAuthorForm(f => ({ ...f, email: e.target.value }))} placeholder="you@email.com" />

              <label style={s.label}>Book title</label>
              <input style={s.input} required value={authorForm.book_title} onChange={e => setAuthorForm(f => ({ ...f, book_title: e.target.value }))} placeholder="Title of your book" />

              <label style={s.label}>Link to your book (Amazon, website, etc.)</label>
              <input style={s.input} value={authorForm.book_link} onChange={e => setAuthorForm(f => ({ ...f, book_link: e.target.value }))} placeholder="https://..." />

              <label style={s.label}>Tell us about your book and who it's for</label>
              <textarea style={s.textarea} required value={authorForm.note} onChange={e => setAuthorForm(f => ({ ...f, note: e.target.value }))} placeholder="Age range, genre, what it's about..." />

              <button style={s.btn} type="submit" disabled={sending}>{sending ? 'Sending…' : 'Submit my book'}</button>
            </form>
          )
        )}
      </div>
    </div>
  );
}
