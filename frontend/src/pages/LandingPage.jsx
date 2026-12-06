import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { newsAPI } from '../services/api';

const STATIC_ARTICLES = [
  { id: 'art-007', slug: 'brantvale-dairy-queen-reading-rewards', title: 'BrantVale and Dairy Queen: Read 5 Books, Earn a Blizzard', summary: 'Every 8-year-old in America. Five books. One quiz. One Blizzard from Dairy Queen. Nobody gets left out.', category: 'announcement', published_at: '2026-05-10' },
  { id: 'art-001', slug: 'brantvale-launches-young-readers-initiative', title: 'BrantVale Launches Young Readers Initiative Targeting Third Grade Classrooms Nationwide', summary: 'BrantVale is kicking off Year 1 of its national Young Readers Initiative, bringing the BrantVale Series directly into third-grade classrooms.', category: 'announcement', published_at: '2026-01-15' },
  { id: 'art-008', slug: 'economic-case-for-reading-third-grade', title: 'The Economic Case for Reading: What Happens to a Child Who Can\'t', summary: 'Third grade is the pivot. Children who can\'t read by the end of third grade are four times more likely to drop out of high school.', category: 'reading', published_at: '2026-06-01' },
  { id: 'art-009', slug: 'how-brantvale-groups-work-draw-nomination', title: 'How BrantVale Groups Work: The Draw, the Nomination, and Why Both Matter', summary: 'BrantVale fills its reading groups through two pools: the Draw and the Nomination. Here\'s how they work.', category: 'news', published_at: '2026-07-14' },
];

const DEPARTMENTS = [
  {
    group: 'Community',
    items: [
      { icon: '🏠', name: 'The BrantVale House', desc: 'Reading rooms where kids gather, name their group, and belong to something real. Five books. One group. Weekly sessions.', path: '/dashboard/groups', status: 'live' },
      { icon: '📰', name: 'BrantVale World News', desc: 'A newsroom built for the community — stories, announcements, author features, and what\'s happening in the House.', path: '/dashboard/world-news', status: 'live' },
      { icon: '🎬', name: 'Book Trailers', desc: 'Video trailers for every book in the BrantVale series. Kids see the story before they open the page.', path: '/dashboard/video-trailers', status: 'live' },
      { icon: '🏆', name: 'Reading Rewards', desc: 'Read 5 books, pass the quiz, earn a Blizzard from Dairy Queen. Every 8-year-old in America. Nobody left out.', path: '/dashboard/reading-rewards', status: 'coming' },
      { icon: '📖', name: 'Books & Store', desc: '19 books on Amazon KDP and growing. Stories built for young readers who have never been spoken to honestly.', path: '/dashboard/books', status: 'coming' },
    ],
  },
  {
    group: 'The Rooms',
    items: [
      { icon: '🎵', name: 'Music Room', desc: 'JoJo\'s Music Room. Weekly group sessions, real instruments, real instruction.', path: '/dashboard/music-room', status: 'coming' },
      { icon: '🏺', name: 'Latin Room', desc: 'Latin language instruction. BrantVale absorbs the cost on this one — it\'s on us.', path: '/dashboard/latin-room', status: 'coming' },
      { icon: '✍️', name: 'Poetry Room', desc: 'Write it. Read it. Own it. Poetry for every voice, every background.', path: '/dashboard/poetry-room', status: 'coming' },
      { icon: '🤟', name: 'Sign Language Room', desc: 'ASL with Tanya Williams. Professional instruction, paid service.', path: '/dashboard/sign-language', status: 'coming' },
    ],
  },
  {
    group: 'Services',
    items: [
      { icon: '🎨', name: 'Book Covers & More', desc: 'Professional book cover design and formatting for independent authors. This is how BrantVale started.', path: '/dashboard/book-covers', status: 'live' },
      { icon: '📚', name: 'Tutoring', desc: 'One-on-one academic support. Professional tutors, paid service — tutors are never asked to volunteer.', path: '/dashboard/tutoring', status: 'coming' },
    ],
  },
  {
    group: 'Business',
    items: [
      { icon: '📊', name: 'Brantvale Jax: Get Paid for Your Data', desc: 'Real consent, in plain words. Share how you use your phone or computer, your health and more, only what you choose, and get half of what it earns after costs. Stop any time. Available now: Android phones, Android tablets (same app as the phone) and Windows computers. iPhone and iPad coming soon.', path: 'https://intakeai-production.up.railway.app/jax', status: 'live' },
      { icon: '💻', name: 'Software', desc: 'AI-powered automation tools for contractors and service businesses. Built and owned by BrantVale.', path: '/dashboard/software', status: 'live' },
      { icon: '🏛️', name: 'Government Contracting', desc: 'SAM.gov registered. Federal, state, and local government bids. Active and in process.', path: '/dashboard/gov-contracting', status: 'live' },
    ],
  },
];

const s = {
  page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { position: 'sticky', top: 0, zIndex: 100, background: 'rgba(5,13,31,0.95)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 20, fontWeight: 800, color: '#00C2FF', letterSpacing: '-0.5px' },
  navRight: { display: 'flex', gap: 10, alignItems: 'center' },
  navBtn: { background: 'transparent', border: '1px solid #1E3A5F', color: '#94A3B8', borderRadius: 8, padding: '8px 16px', fontWeight: 600, fontSize: 14, cursor: 'pointer' },
  navBtnPrimary: { background: '#00C2FF', border: 'none', color: '#050D1F', borderRadius: 8, padding: '8px 16px', fontWeight: 700, fontSize: 14, cursor: 'pointer' },
  hero: { padding: '72px 24px 60px', maxWidth: 820, margin: '0 auto', textAlign: 'center' },
  badge: { display: 'inline-block', background: 'rgba(0,194,255,0.1)', border: '1px solid rgba(0,194,255,0.3)', color: '#00C2FF', borderRadius: 20, padding: '6px 16px', fontSize: 13, fontWeight: 600, marginBottom: 24, letterSpacing: '0.5px' },
  h1: { fontSize: 'clamp(28px,5vw,52px)', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-1px', marginBottom: 20 },
  heroSub: { fontSize: 'clamp(15px,2vw,18px)', color: '#94A3B8', maxWidth: 620, margin: '0 auto 36px', lineHeight: 1.65 },
  heroBtns: { display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' },
  btnPrimary: { background: '#00C2FF', color: '#050D1F', border: 'none', borderRadius: 10, padding: '14px 28px', fontWeight: 800, fontSize: 15, cursor: 'pointer' },
  btnOutline: { background: 'transparent', color: '#F1F5F9', border: '1px solid #1E3A5F', borderRadius: 10, padding: '14px 28px', fontWeight: 600, fontSize: 15, cursor: 'pointer' },
  departments: { padding: '60px 24px 80px', maxWidth: 1100, margin: '0 auto' },
  groupLabel: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 14, marginTop: 48 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 16 },
  card: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '22px 20px', cursor: 'pointer', transition: 'border-color 0.15s, transform 0.15s', position: 'relative', display: 'flex', flexDirection: 'column', gap: 10 },
  cardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  cardIcon: { fontSize: 28 },
  liveBadge: { fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', background: 'rgba(0,194,255,0.12)', color: '#00C2FF', border: '1px solid rgba(0,194,255,0.25)', borderRadius: 20, padding: '3px 9px' },
  comingBadge: { fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', background: 'rgba(100,116,139,0.1)', color: '#64748B', border: '1px solid #1E3A5F', borderRadius: 20, padding: '3px 9px' },
  cardName: { fontSize: 16, fontWeight: 700, color: '#F1F5F9', lineHeight: 1.2 },
  cardDesc: { fontSize: 13, color: '#64748B', lineHeight: 1.6 },
  divider: { borderTop: '1px solid #1E3A5F', margin: '0 24px' },
  footer: { background: '#050D1F', borderTop: '1px solid #1E3A5F', padding: '28px 24px', textAlign: 'center', fontSize: 13, color: '#475569' },
  footerBrand: { color: '#00C2FF', fontWeight: 700, fontSize: 15, marginBottom: 8 },
};

const CATEGORY_COLORS = {
  announcement: { color: '#00C2FF', bg: 'rgba(0,194,255,0.1)' },
  reading:      { color: '#A78BFA', bg: 'rgba(167,139,250,0.1)' },
  news:         { color: '#34D399', bg: 'rgba(52,211,153,0.1)' },
  author:       { color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
};

function WorldNewsSection({ navigate }) {
  const [articles, setArticles] = useState(STATIC_ARTICLES);

  useEffect(() => {
    newsAPI.list().then(r => {
      const sorted = [...r.data.articles].sort((a, b) => b.published_at.localeCompare(a.published_at));
      setArticles(sorted.slice(0, 4));
    }).catch(() => {});
  }, []);

  return (
    <div style={{ background: '#060D1E', borderTop: '1px solid #1E3A5F', padding: '64px 24px' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 32, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 8 }}>BrantVale</div>
            <div style={{ fontSize: 'clamp(22px,3vw,32px)', fontWeight: 800, color: '#F1F5F9', letterSpacing: '-0.5px' }}>World News</div>
          </div>
          <button
            style={{ background: 'transparent', border: '1px solid #1E3A5F', color: '#94A3B8', borderRadius: 8, padding: '8px 18px', fontSize: 13, fontWeight: 600, cursor: 'default' }}
          >
            All Stories →
          </button>
        </div>

        {/* Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 16 }}>
          {articles.map((a) => {
            const cat = CATEGORY_COLORS[a.category] || CATEGORY_COLORS.news;
            return (
              <div
                key={a.id}
                style={{
                  background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14,
                  padding: '20px', cursor: 'default', display: 'flex', flexDirection: 'column', gap: 10,
                  transition: 'border-color 0.15s, transform 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = '#00C2FF'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#1E3A5F'; e.currentTarget.style.transform = 'translateY(0)'; }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: cat.color, background: cat.bg, border: `1px solid ${cat.color}40`, borderRadius: 20, padding: '3px 9px' }}>
                    {a.category}
                  </span>
                  <span style={{ fontSize: 11, color: '#475569' }}>
                    {new Date(a.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#F1F5F9', lineHeight: 1.3 }}>{a.title}</div>
                <div style={{ fontSize: 13, color: '#64748B', lineHeight: 1.6, flex: 1 }}>{a.summary}</div>
                <div style={{ fontSize: 12, color: '#00C2FF', fontWeight: 600, marginTop: 4 }}>Read →</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div style={s.page}>
      {/* Nav */}
      <nav style={s.nav}>
        <div style={s.logo}>BrantVale</div>
        <div style={s.navRight}>
          <button style={s.navBtn} onClick={() => navigate('/auth/login')}>Sign In</button>
          <button style={s.navBtnPrimary} onClick={() => document.getElementById('departments').scrollIntoView({behavior:'smooth'})}>Get Started</button>
        </div>
      </nav>

      {/* Hero */}
      <div style={s.hero}>
        <div style={s.badge}>BRANTVALE.COM</div>
        <h1 style={s.h1}>
          One brand.{' '}
          <span style={{ color: '#00C2FF' }}>Multiple departments.</span>
          <br />All built to last.
        </h1>
        <p style={s.heroSub}>
          BrantVale is a collection of businesses built, owned, and operated by one person.
          A reading community for kids. A newsroom. A book store. Government contracting. Software.
          All under one roof — all running on their own terms.
        </p>
        <div style={s.heroBtns}>
          <button style={s.btnPrimary} onClick={() => document.getElementById('departments')?.scrollIntoView({ behavior: 'smooth' })}>Enter BrantVale</button>
          <button style={s.btnOutline} onClick={() => document.getElementById('departments')?.scrollIntoView({ behavior: 'smooth' })}>See All Departments</button>
        </div>
      </div>

      <div style={s.divider} />

      {/* Departments */}
      <div id="departments" style={s.departments}>
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 10 }}>The Structure</div>
          <div style={{ fontSize: 'clamp(22px,3vw,34px)', fontWeight: 800, letterSpacing: '-0.5px', marginBottom: 10 }}>Every Department</div>
          <div style={{ fontSize: 15, color: '#64748B', maxWidth: 480, margin: '0 auto' }}>
            Finished or in progress — it's all here. Nothing is hidden, nothing is guesswork.
          </div>
        </div>

        {DEPARTMENTS.map((group) => (
          <div key={group.group}>
            <div style={s.groupLabel}>{group.group}</div>
            <div style={s.grid}>
              {group.items.map((dept) => {
                const cardStyle = { ...s.card, opacity: dept.status === 'coming' ? 0.7 : 1, cursor: dept.status === 'live' ? 'pointer' : 'default', textDecoration: 'none' };
                const inner = (
                  <>
                    <div style={s.cardTop}>
                      <span style={s.cardIcon}>{dept.icon}</span>
                      <span style={dept.status === 'live' ? s.liveBadge : s.comingBadge}>
                        {dept.status === 'live' ? 'Live' : 'Coming Soon'}
                      </span>
                    </div>
                    <div style={s.cardName}>{dept.name}</div>
                    <div style={s.cardDesc}>{dept.desc}</div>
                    {dept.status === 'live' && (
                      <div style={{ marginTop: 'auto', paddingTop: 12, display: 'flex', alignItems: 'center', gap: 6, color: '#22C55E', fontWeight: 700, fontSize: 14 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22C55E', display: 'inline-block' }} />
                        Click here to open →
                      </div>
                    )}
                    {dept.status === 'coming' && (
                      <div style={{ marginTop: 'auto', paddingTop: 12, fontSize: 13, color: '#475569' }}>
                        Not open yet
                      </div>
                    )}
                  </>
                );
                return dept.status === 'live' && dept.path.startsWith('http') ? (
                  <a
                    key={dept.name}
                    href={dept.path}
                    style={cardStyle}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#00C2FF'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#1E3A5F'; e.currentTarget.style.transform = 'translateY(0)'; }}
                  >
                    {inner}
                  </a>
                ) : dept.status === 'live' ? (
                  <Link
                    key={dept.name}
                    to={dept.path}
                    style={cardStyle}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#00C2FF'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#1E3A5F'; e.currentTarget.style.transform = 'translateY(0)'; }}
                  >
                    {inner}
                  </Link>
                ) : (
                  <div
                    key={dept.name}
                    style={cardStyle}
                  >
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* World News */}
      <WorldNewsSection navigate={navigate} />

      {/* Values */}
      <div style={{ background: '#080F22', borderTop: '1px solid #1E3A5F', borderBottom: '1px solid #1E3A5F', padding: '48px 24px', textAlign: 'center' }}>
        <div style={{ maxWidth: 680, margin: '0 auto' }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 16 }}>What We're Built On</div>
          <div style={{ fontSize: 'clamp(18px,2.5vw,26px)', fontWeight: 700, color: '#F1F5F9', lineHeight: 1.5, fontStyle: 'italic' }}>
            "BrantVale is built on the belief that money should never be the reason a family can't be part of this."
          </div>
          <div style={{ marginTop: 16, fontSize: 14, color: '#475569' }}>— Shanon Williams, Founder</div>
        </div>
      </div>

      {/* Footer */}
      <footer style={s.footer}>
        <div style={s.footerBrand}>BrantVale</div>
        <div>brantvale.com &nbsp;·&nbsp; (512) 676-8893 &nbsp;·&nbsp; Granite Shoals, Texas</div>
        <div style={{ marginTop: 8 }}>© 2026 BrantVale. All departments built, owned, and operated independently.</div>
      </footer>
    </div>
  );
}
