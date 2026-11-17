import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const PLACEMENTS = [
  {
    id: 'static',
    name: 'Inline Static',
    price: 150,
    per: 'per issue',
    tag: 'Starter',
    color: '#3b82f6',
    desc: "Your ad runs inside the article stream. Image, headline, one line of copy, one link. Readers encounter it mid-scroll, inside content they chose to read.",
    why: "The price reflects where it sits. This ad is in the content — not above it, not floating over it, not fighting for attention before the page loads. Readers are already engaged when they hit it. They see it.",
    tracks: ['Impressions', 'Scroll-visible time', 'Click-through rate'],
  },
  {
    id: 'coupon',
    name: 'Cache Coupon Slot',
    price: 300,
    per: 'per issue',
    tag: 'High Intent',
    color: '#10b981',
    highlight: true,
    desc: "Your offer runs in Cache — the section readers open specifically to find deals. They interact to reveal the code. Scratch it. Flip it. Spin it. They came there looking.",
    why: "You're not buying an impression. You're buying an interaction from someone who was already looking for a deal. When they redeem the code in-store, you have something nobody else can give you: proof this reader saw your ad and bought something.",
    tracks: ['Coupon opens', 'Code reveals', 'In-store attribution'],
  },
  {
    id: 'video',
    name: 'Inline Video',
    price: 500,
    per: 'per issue',
    tag: 'Premium',
    color: '#8b5cf6',
    desc: "Your video runs inside the content. Autoplay muted. Sound on tap. No skip for the first 10 seconds. After that it's their call — but most people watch.",
    why: "Video asks more from a reader than a static image. They give it time, not just a glance. The price accounts for that. You also get completion rate data — not just who saw the first frame, but who stayed all the way through. That number tells you something.",
    tracks: ['View time', '10-second hold rate', 'Completion rate', 'Click-through'],
  },
  {
    id: 'takeover',
    name: 'Full-Page Takeover',
    price: 750,
    per: 'per issue',
    tag: 'Maximum Visibility',
    color: '#f59e0b',
    desc: "Your ad is the first thing every reader sees. Full screen. Static or video. Before the issue loads. No other ads in the issue. Just you.",
    why: `This is the number that makes people pause. Here's the full answer.

When you buy a takeover, you're not sharing the issue with anyone. You're the only ad. For every reader, that issue opens with your name on it — before they see a single article, before they scroll, before they click anything.

You get the complete behavioral picture. How many people saw you first. What they did immediately after. Did they click through? Go straight to content? Come back later in the session? That's not an impression count. That's a read on how your ad moved people.

If it doesn't perform — if the data says the price wasn't justified — we'll tell you. We'll say what we think went wrong. And we'll show you what the ad should have been. Not to prove a point. Because if your next one does better, you spend more. That's the arrangement.`,
    tracks: ['100% share of voice', 'First-look impressions', 'Skip rate', 'Post-ad engagement time', 'Session return rate'],
  },
];

const REPORT_TILES = [
  { n: '100%', l: "Report delivery — after every issue, no exceptions" },
  { n: 'Real', l: "Impressions — only counted when the placement was in view" },
  { n: 'Full', l: "Engagement data — time, interaction rate, click-through, completion" },
  { n: 'Yours', l: "Your numbers stay yours — we don't sell your campaign data" },
];

const s = {
  page: {
    minHeight: '100vh',
    background: '#050D1F',
    color: '#F1F5F9',
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  nav: {
    background: 'rgba(5,13,31,0.97)',
    borderBottom: '1px solid #1E3A5F',
    padding: '14px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'sticky',
    top: 0,
    zIndex: 100,
  },
  logo: { fontSize: 18, fontWeight: 800, color: '#00C2FF', cursor: 'pointer' },
  backBtn: {
    background: 'transparent',
    border: '1px solid #1E3A5F',
    color: '#64748B',
    borderRadius: 8,
    padding: '6px 14px',
    cursor: 'pointer',
    fontSize: 13,
  },
  body: { maxWidth: 900, margin: '0 auto', padding: '56px 24px 96px' },
  eyebrow: {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
    color: '#00C2FF',
    marginBottom: 16,
  },
  heroH: {
    fontSize: 'clamp(26px, 3.5vw, 46px)',
    fontWeight: 900,
    lineHeight: 1.1,
    marginBottom: 20,
    letterSpacing: '-0.02em',
  },
  heroSub: {
    fontSize: 16,
    color: '#94A3B8',
    lineHeight: 1.75,
    maxWidth: 560,
  },
  divider: { height: 1, background: '#1E3A5F', margin: '52px 0' },
  secEye: {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
    color: '#00C2FF',
    marginBottom: 10,
  },
  secH: { fontSize: 22, fontWeight: 800, marginBottom: 10 },
  secP: { fontSize: 15, color: '#94A3B8', lineHeight: 1.7, maxWidth: 640 },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
    gap: 20,
    marginTop: 28,
  },
  card: {
    background: '#0B1629',
    border: '1px solid #1E3A5F',
    borderRadius: 14,
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  cardName: { fontSize: 17, fontWeight: 700 },
  priceRow: { display: 'flex', alignItems: 'baseline', gap: 6 },
  priceN: { fontSize: 36, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1 },
  pricePer: { fontSize: 13, color: '#64748B' },
  cardDesc: { fontSize: 14, color: '#94A3B8', lineHeight: 1.7 },
  pillRow: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  pill: {
    fontSize: 11,
    background: 'rgba(100,116,139,0.08)',
    border: '1px solid #1E3A5F',
    borderRadius: 20,
    padding: '3px 10px',
    color: '#64748B',
  },
  whyBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748B',
    fontSize: 13,
    cursor: 'pointer',
    padding: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 5,
  },
  whyBox: {
    marginTop: 10,
    padding: '14px 16px',
    background: 'rgba(0,0,0,0.25)',
    borderRadius: 8,
    borderLeft: '2px solid #1E3A5F',
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 1.75,
  },
  reportGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
    gap: 16,
    marginTop: 24,
  },
  reportTile: {
    background: '#0B1629',
    border: '1px solid #1E3A5F',
    borderRadius: 10,
    padding: '18px 20px',
  },
  reportTileN: { fontSize: 24, fontWeight: 800, color: '#00C2FF', marginBottom: 4 },
  reportTileL: { fontSize: 13, color: '#64748B', lineHeight: 1.5 },
  honestBox: {
    background: '#0B1629',
    border: '1px solid #1E3A5F',
    borderRadius: 14,
    padding: '28px',
    marginTop: 24,
  },
  honestH: { fontSize: 17, fontWeight: 700, marginBottom: 10 },
  honestP: { fontSize: 14, color: '#94A3B8', lineHeight: 1.75, marginBottom: 14 },
  productionBox: {
    background: 'rgba(0,194,255,0.03)',
    border: '1px solid rgba(0,194,255,0.15)',
    borderRadius: 14,
    padding: 28,
    marginTop: 24,
  },
  ctaSection: { textAlign: 'center', paddingTop: 52 },
  ctaH: { fontSize: 28, fontWeight: 800, marginBottom: 12, letterSpacing: '-0.02em' },
  ctaP: { fontSize: 15, color: '#94A3B8', lineHeight: 1.7, maxWidth: 460, margin: '0 auto 28px' },
  ctaEmail: {
    fontSize: 20,
    fontWeight: 700,
    color: '#00C2FF',
    letterSpacing: '-0.01em',
    userSelect: 'all',
  },
};

export default function AdvertisePage() {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState({});

  function toggle(id) {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo} onClick={() => navigate('/')}>BrantVale</div>
        <button style={s.backBtn} onClick={() => navigate(-1)}>← Back</button>
      </nav>

      <div style={s.body}>
        {/* Hero */}
        <div style={s.eyebrow}>Advertise in BrantVale World News</div>
        <h1 style={s.heroH}>
          Here's what we sell.<br />
          And why the price is what it is.
        </h1>
        <p style={s.heroSub}>
          Our readers signed up. They paid for access. They come back every issue.
          That's the audience — not random traffic, not scroll-through on a feed.
          People who chose to be here. When you buy an ad in BrantVale World News, that's who you're talking to.
        </p>

        <div style={s.divider} />

        {/* Placements */}
        <div style={s.secEye}>The Placements</div>
        <div style={s.secH}>Four ways to be in the issue.</div>
        <p style={s.secP}>
          Each placement reaches the same readers at a different moment and asks for a different
          amount of their attention. The price reflects that.
        </p>

        <div style={s.grid}>
          {PLACEMENTS.map(p => (
            <div
              key={p.id}
              style={{
                ...s.card,
                ...(p.highlight ? { borderColor: '#10b98130', background: 'rgba(16,185,129,0.025)' } : {}),
                ...(expanded[p.id] ? { borderColor: p.color + '55' } : {}),
              }}
            >
              <div style={s.cardTop}>
                <div style={s.cardName}>{p.name}</div>
                <div style={{
                  fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
                  background: p.color + '20', color: p.color, border: `1px solid ${p.color}40`,
                  borderRadius: 20, padding: '3px 10px', whiteSpace: 'nowrap',
                }}>
                  {p.tag}
                </div>
              </div>

              <div style={s.priceRow}>
                <span style={s.priceN}>${p.price}</span>
                <span style={s.pricePer}>{p.per}</span>
              </div>

              <p style={s.cardDesc}>{p.desc}</p>

              <div style={s.pillRow}>
                {p.tracks.map(t => <span key={t} style={s.pill}>{t}</span>)}
              </div>

              <div>
                <button style={s.whyBtn} onClick={() => toggle(p.id)}>
                  <span style={{ fontSize: 9 }}>{expanded[p.id] ? '▲' : '▼'}</span>
                  Why this price
                </button>
                {expanded[p.id] && (
                  <div style={s.whyBox}>
                    {p.why.split('\n\n').map((para, i) => (
                      <p key={i} style={{ margin: i > 0 ? '12px 0 0' : 0 }}>{para}</p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div style={s.divider} />

        {/* Report */}
        <div style={s.secEye}>Every Ad, Every Issue</div>
        <div style={s.secH}>The report comes standard.</div>
        <p style={s.secP}>
          After every issue, every advertiser gets a performance report.
          Not a summary email. A real breakdown — by the numbers, no spin.
        </p>
        <div style={s.reportGrid}>
          {REPORT_TILES.map((tile, i) => (
            <div key={i} style={s.reportTile}>
              <div style={s.reportTileN}>{tile.n}</div>
              <div style={s.reportTileL}>{tile.l}</div>
            </div>
          ))}
        </div>

        <div style={s.divider} />

        {/* Honest feedback */}
        <div style={s.secEye}>If the Numbers Don't Work</div>
        <div style={s.secH}>We'll tell you.</div>
        <div style={s.honestBox}>
          <div style={s.honestH}>The honest performance report</div>
          <p style={s.honestP}>
            If your ad underperformed — if the data says the price wasn't justified —
            we say that. Directly. No spinning it, no burying the bad number in a wall of metrics.
          </p>
          <p style={s.honestP}>
            We'll tell you what we think went wrong. And we'll show you what the ad should have been —
            the creative, the message, what we would have done differently.
            Not to prove a point. Not to sell you a revision.
          </p>
          <p style={{ ...s.honestP, marginBottom: 0, borderLeft: '2px solid #1E3A5F', paddingLeft: 16, fontStyle: 'italic' }}>
            Most ad vendors don't do this. They hand you an impressions report and move on to the next sale.
            We'd rather you understand what happened — because an advertiser who gets better results comes back
            and spends more. That's the whole arrangement.
          </p>
        </div>

        <div style={s.divider} />

        {/* Production */}
        <div style={s.secEye}>If You Need the Creative Made</div>
        <div style={s.secH}>We can do that too.</div>
        <div style={s.productionBox}>
          <p style={{ fontSize: 15, color: '#94A3B8', lineHeight: 1.75, margin: 0 }}>
            If you don't have an ad — no image, no video, no copy — we can build it.
            That's a separate conversation with a separate price depending on what you need.
            But it's available. You don't have to show up with a finished creative.
            You can show up with what you're trying to say, and we'll figure out
            how to say it in a way that fits the issue and works for the audience.
          </p>
        </div>

        <div style={s.divider} />

        {/* CTA */}
        <div style={s.ctaSection}>
          <div style={s.ctaH}>Ready to be in the issue?</div>
          <p style={s.ctaP}>
            Email us. Tell us which placement, which issue, and what you're selling.
            We'll confirm availability and walk you through the rest.
          </p>
          <div style={s.ctaEmail}>hello@brantvale.com</div>
        </div>
      </div>
    </div>
  );
}
