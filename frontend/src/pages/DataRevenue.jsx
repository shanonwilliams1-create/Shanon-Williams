import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const s = {
  page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { position: 'sticky', top: 0, zIndex: 100, background: 'rgba(5,13,31,0.95)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 20, fontWeight: 800, color: '#00C2FF', letterSpacing: '-0.5px', cursor: 'pointer' },
  navTag: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: '#475569', textTransform: 'uppercase' },
  hero: { padding: '72px 24px 60px', maxWidth: 820, margin: '0 auto', textAlign: 'center' },
  badge: { display: 'inline-block', background: 'rgba(0,194,255,0.1)', border: '1px solid rgba(0,194,255,0.3)', color: '#00C2FF', borderRadius: 20, padding: '6px 16px', fontSize: 13, fontWeight: 600, marginBottom: 24, letterSpacing: '0.5px' },
  h1: { fontSize: 'clamp(28px,5vw,52px)', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-1px', marginBottom: 20 },
  heroSub: { fontSize: 'clamp(15px,2vw,18px)', color: '#94A3B8', maxWidth: 580, margin: '0 auto 0', lineHeight: 1.65 },
};

const TIERS = [
  { name: 'Base', price: '$4,000', desc: 'Standard session data. Single device, single interaction.' },
  { name: 'Kit', price: '$11,700', desc: 'Multi-session data with behavioral continuity across a week.' },
  { name: 'Prosumer', price: '$34,200', desc: 'High-frequency interaction data across multiple devices and contexts.' },
  { name: 'Production', price: '$100,000', desc: 'Full interaction dataset — clean, labeled, rare. What AI companies actually need.' },
];

export default function DataRevenue() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('plain');

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo} onClick={() => navigate('/')}>BrantVale</div>
        <div style={s.navTag}>Data Revenue Formula</div>
      </nav>

      <div style={s.hero}>
        <div style={s.badge}>BRANTVALE · DATA REVENUE FORMULA</div>
        <h1 style={s.h1}>
          Your data has value.<br />
          <span style={{ color: '#00C2FF' }}>Time to get paid for it.</span>
        </h1>
        <p style={s.heroSub}>
          The formula that powers the payout — from plain talk to the full math.
        </p>
      </div>

      <div style={{ maxWidth: 820, margin: '0 auto', padding: '0 24px 48px' }}>
        <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid #1E3A5F', marginBottom: 40 }}>
          {['plain', 'formula', 'numbers'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                background: 'transparent', border: 'none',
                borderBottom: tab === t ? '2px solid #00C2FF' : '2px solid transparent',
                color: tab === t ? '#00C2FF' : '#475569',
                fontWeight: 700, fontSize: 13, letterSpacing: '0.08em',
                textTransform: 'uppercase', padding: '12px 24px', cursor: 'pointer', marginBottom: '-1px',
              }}
            >
              {t === 'plain' ? 'In Plain Talk' : t === 'formula' ? 'The Formula' : 'Run the Numbers'}
            </button>
          ))}
        </div>

        {tab === 'plain' && (
          <div>
            <div style={{ background: '#0B1629', border: '1px solid #C0392B', borderRadius: 14, padding: '24px', marginBottom: 20 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: '#E74C3C', textTransform: 'uppercase', marginBottom: 12 }}>The Old Way</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#F1F5F9', marginBottom: 10 }}>Google / Facebook</div>
              <div style={{ fontSize: 15, color: '#94A3B8', lineHeight: 1.65, marginBottom: 20 }}>They collect your data. They sell it. They keep 100%.<br />You have never seen a dollar of it.</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 60, height: 60, borderRadius: '50%', border: '3px solid #E74C3C', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(231,76,60,0.08)' }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: '#E74C3C' }}>0%</span>
                </div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#E74C3C' }}>You get $0 back</div>
                  <div style={{ fontSize: 13, color: '#475569' }}>They keep everything.</div>
                </div>
              </div>
            </div>

            <div style={{ background: '#0B1629', border: '1px solid rgba(0,194,255,0.4)', borderRadius: 14, padding: '24px', marginBottom: 40 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 12 }}>The BrantVale Way</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#F1F5F9', marginBottom: 10 }}>BrantVale</div>
              <div style={{ fontSize: 15, color: '#94A3B8', lineHeight: 1.65, marginBottom: 20 }}>We collect your data. We sell it. We keep 50% to run the platform.<br />The other 50% goes back to you.</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 60, height: 60, borderRadius: '50%', border: '3px solid #00C2FF', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,194,255,0.08)' }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: '#00C2FF' }}>50%</span>
                </div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#00C2FF' }}>You get 50% back</div>
                  <div style={{ fontSize: 13, color: '#475569' }}>Paid out every quarter.</div>
                </div>
              </div>
            </div>

            <div style={{ fontSize: 20, fontWeight: 800, color: '#F1F5F9', marginBottom: 24 }}>How the payout works — four steps</div>
            {[
              { n: 1, title: 'You opt in. We ask you first.', body: 'One honest question upfront. Not buried in a terms of service. We tell you exactly what gets recorded, who buys it, and what you get back. You say yes. We start.', color: '#22C55E' },
              { n: 2, title: 'Every session gets a score.', body: 'Each time you use a device — a conversation, a group session, any interaction — the AI watches and scores it. The rarer your data, the higher your score. Common data scores lower. New stuff scores higher.', color: '#00C2FF' },
              { n: 3, title: 'BrantVale sells the data. We keep 50%.', body: 'AI companies — Anthropic, OpenAI, Google, DeepMind — pay for this data because they need it. BrantVale keeps half. We need it to build and run the platform. That\'s the honest deal.', color: '#A78BFA' },
              { n: 4, title: 'The other 50% comes back to you.', body: 'Every quarter, the participant pool splits the other half based on your score. The more you participated, the rarer your data, the more you get. A family of 12 all opted in? All 12 get a share. Kids included — that payout goes to the parents.', color: '#F59E0B' },
            ].map((step) => (
              <div key={step.n} style={{ background: '#0B1629', border: `1px solid ${step.color}40`, borderRadius: 14, padding: '20px 24px', marginBottom: 14, display: 'flex', gap: 20, alignItems: 'flex-start' }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: step.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: '#050D1F' }}>{step.n}</span>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: step.color, marginBottom: 6 }}>Step {step.n}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#F1F5F9', marginBottom: 8 }}>{step.title}</div>
                  <div style={{ fontSize: 14, color: '#64748B', lineHeight: 1.65 }}>{step.body}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'formula' && (
          <div>
            <div style={{ background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '28px', marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.1em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 16 }}>Tier Scaling Formula</div>
              <div style={{ fontFamily: 'monospace', fontSize: 20, color: '#F1F5F9', marginBottom: 8 }}>r = 25^(1/3) ≈ 2.924</div>
              <div style={{ fontSize: 14, color: '#64748B', lineHeight: 1.65 }}>Each tier multiplies the previous by the cube root of 25. Base starts at $4,000. Every step up is a meaningfully rarer and more valuable dataset.</div>
            </div>
            {TIERS.map((tier, i) => (
              <div key={tier.name} style={{ background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 12, padding: '18px 20px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#F1F5F9' }}>{tier.name}</div>
                  <div style={{ fontSize: 13, color: '#64748B', maxWidth: 480, marginTop: 4 }}>{tier.desc}</div>
                </div>
                <div style={{ fontSize: 20, fontWeight: 800, color: i === TIERS.length - 1 ? '#A78BFA' : '#00C2FF', whiteSpace: 'nowrap' }}>{tier.price}<span style={{ fontSize: 12, fontWeight: 500, color: '#475569' }}>/hr</span></div>
              </div>
            ))}
          </div>
        )}

        {tab === 'numbers' && (
          <div>
            <div style={{ background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '28px', marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.1em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 20 }}>Average Payout Per Person Per Hour</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 14 }}>
                {TIERS.slice(0, 4).map((tier) => (
                  <div key={tier.name} style={{ background: '#060D1E', border: '1px solid #1E3A5F', borderRadius: 10, padding: '16px' }}>
                    <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>{tier.name}</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#00C2FF' }}>{tier.price}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: '#0B1629', border: '1px solid rgba(0,194,255,0.3)', borderRadius: 14, padding: '28px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.1em', color: '#00C2FF', textTransform: 'uppercase', marginBottom: 16 }}>Pool Average</div>
              <div style={{ fontFamily: 'monospace', fontSize: 15, color: '#94A3B8', lineHeight: 1.8 }}>
                $4,000 + $11,700 + $34,200 + $100,000 = $149,900<br />
                $149,900 ÷ 9 participants = <span style={{ color: '#00C2FF', fontWeight: 700 }}>$16,656 / person / hour</span>
              </div>
              <div style={{ marginTop: 16, fontSize: 14, color: '#475569', lineHeight: 1.65 }}>
                Average hourly value per participant across all four base tiers over nine people.
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={{ background: '#060D1E', borderTop: '1px solid #1E3A5F', padding: '48px 24px', textAlign: 'center' }}>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#F1F5F9', marginBottom: 12 }}>Ready to get paid for your data?</div>
          <div style={{ fontSize: 15, color: '#64748B', marginBottom: 28 }}>Join BrantVale. Opt in. Every quarter, your share comes back to you.</div>
          <a
            href="mailto:hello@brantvale.com"
            style={{ display: 'inline-block', background: '#00C2FF', color: '#050D1F', borderRadius: 10, padding: '14px 32px', fontWeight: 800, fontSize: 15, textDecoration: 'none' }}
          >
            Contact us — hello@brantvale.com
          </a>
        </div>
      </div>

      <footer style={{ background: '#050D1F', borderTop: '1px solid #1E3A5F', padding: '28px 24px', textAlign: 'center', fontSize: 13, color: '#475569' }}>
        <div style={{ color: '#00C2FF', fontWeight: 700, fontSize: 15, marginBottom: 8 }}>BrantVale</div>
        <div>brantvale.com · Granite Shoals, Texas</div>
        <div style={{ marginTop: 8 }}>© 2026 BrantVale. All departments built, owned, and operated independently.</div>
      </footer>
    </div>
  );
}
