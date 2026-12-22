import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

export default function CarePackagePage() {
  const { slug } = useParams();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/care-package/${slug}`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { setPkg(data); setLoading(false); })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug]);

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#080808', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: '#4a4540', fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.15em' }}>LOADING…</div>
    </div>
  );

  if (notFound) return (
    <div style={{ minHeight: '100vh', background: '#080808', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px' }}>
      <div style={{ textAlign: 'center', maxWidth: 400 }}>
        <div style={{ fontFamily: 'monospace', fontSize: 10, letterSpacing: '0.2em', color: '#c9a84c', marginBottom: 16, textTransform: 'uppercase' }}>Brantvale World News</div>
        <div style={{ color: '#ede8e0', fontSize: '1.2rem', fontWeight: 700, marginBottom: 8 }}>This package isn't available.</div>
        <div style={{ color: '#4a4540', fontSize: '0.875rem' }}>It may have expired or the link may be incorrect.</div>
      </div>
    </div>
  );

  const items = pkg.items || [];

  return (
    <div style={{ minHeight: '100vh', background: '#080808', color: '#ede8e0', fontFamily: "'Inter', system-ui, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,400&family=Inter:wght@300;400;500;600&family=Space+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; }
      `}</style>

      {/* Masthead */}
      <div style={{ borderBottom: '1px solid rgba(201,168,76,0.18)', padding: '20px 24px', textAlign: 'center' }}>
        <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.22em', color: '#c9a84c', textTransform: 'uppercase' }}>Brantvale World News</div>
        <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.1em', color: '#2a2520', marginTop: 4, textTransform: 'uppercase' }}>Community Care Package</div>
      </div>

      <div style={{ maxWidth: 700, margin: '0 auto', padding: '0 24px 80px' }}>

        {/* Hero */}
        <div style={{ padding: '64px 0 48px', borderBottom: '1px solid rgba(201,168,76,0.18)', marginBottom: 48 }}>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.22em', color: '#c9a84c', textTransform: 'uppercase', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span>For {pkg.recipient_company}</span>
            <span style={{ flex: 1, height: 1, background: 'rgba(201,168,76,0.18)' }} />
          </div>

          <h1 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 'clamp(2rem, 7vw, 3.5rem)', fontWeight: 900, lineHeight: 1.08, marginBottom: 24, color: '#ede8e0' }}>
            We put this together<br />for you, {pkg.recipient_name}.
          </h1>

          {pkg.reason && (
            <p style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 'clamp(1rem, 2.5vw, 1.2rem)', fontStyle: 'italic', color: '#8a7f72', lineHeight: 1.65, marginBottom: 0 }}>
              {pkg.reason}
            </p>
          )}
        </div>

        {/* Package items */}
        {items.length > 0 && (
          <div style={{ marginBottom: 56 }}>
            <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.18em', color: '#4a4540', textTransform: 'uppercase', marginBottom: 24 }}>
              What's inside
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {items.map((item, i) => (
                <PackageItem key={i} item={item} />
              ))}
            </div>
          </div>
        )}

        {/* What is Brantvale */}
        <div style={{ background: '#0f0f0f', border: '1px solid rgba(201,168,76,0.18)', borderRadius: 4, padding: 36, marginBottom: 32 }}>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.18em', color: '#c9a84c', textTransform: 'uppercase', marginBottom: 20 }}>About Brantvale World News</div>
          <p style={{ fontSize: '0.9375rem', lineHeight: 1.78, color: '#ede8e0', marginBottom: 16 }}>
            Brantvale World News covers the people and companies that actually build things — in communities, in countries, and across the world. Two issues a week. Real stories. No noise.
          </p>
          <p style={{ fontSize: '0.9375rem', lineHeight: 1.78, color: '#8a7f72', marginBottom: 0 }}>
            We chose {pkg.recipient_company} because companies with people behind them tell stories worth telling. This package is a conversation starter, not a sales pitch.
          </p>
        </div>

        {/* Contact */}
        <div style={{ textAlign: 'center', paddingTop: 16 }}>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.15em', color: '#4a4540', textTransform: 'uppercase', marginBottom: 16 }}>To respond or connect</div>
          <div style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: '1.1rem', color: '#c9a84c', marginBottom: 6 }}>hello@brantvale.com</div>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 11, color: '#4a4540' }}>(512) 676-8893</div>
        </div>

      </div>

      {/* Footer */}
      <div style={{ borderTop: '1px solid rgba(201,168,76,0.12)', padding: '32px 24px', textAlign: 'center' }}>
        <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.14em', color: '#2a2520', textTransform: 'uppercase' }}>
          Brantvale World News · The paper that runs the other way
        </div>
      </div>
    </div>
  );
}

function PackageItem({ item }) {
  const typeColors = {
    article:      { bg: 'rgba(99,102,241,0.08)',  border: 'rgba(99,102,241,0.25)',  label: '#818cf8', tag: 'Article'      },
    subscription: { bg: 'rgba(16,185,129,0.08)',  border: 'rgba(16,185,129,0.25)', label: '#34d399', tag: 'Subscription' },
    note:         { bg: 'rgba(201,168,76,0.08)',  border: 'rgba(201,168,76,0.25)', label: '#c9a84c', tag: 'Note'         },
    offer:        { bg: 'rgba(245,158,11,0.08)',  border: 'rgba(245,158,11,0.25)', label: '#fbbf24', tag: 'Offer'        },
    custom:       { bg: 'rgba(255,255,255,0.03)', border: 'rgba(255,255,255,0.08)', label: '#6b7280', tag: 'Included'    },
  };
  const c = typeColors[item.type] || typeColors.custom;

  return (
    <div style={{ background: c.bg, border: `1px solid ${c.border}`, borderRadius: 4, padding: '24px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: item.description ? 10 : 0 }}>
        <div style={{ fontFamily: "'Inter', sans-serif", fontWeight: 600, fontSize: '0.9375rem', color: '#ede8e0', flex: 1 }}>{item.title}</div>
        <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 9, letterSpacing: '0.15em', color: c.label, textTransform: 'uppercase', whiteSpace: 'nowrap', paddingTop: 2 }}>{c.tag}</div>
      </div>
      {item.description && (
        <p style={{ fontSize: '0.875rem', lineHeight: 1.7, color: '#8a7f72', marginBottom: item.url ? 14 : 0 }}>{item.description}</p>
      )}
      {item.url && (
        <a href={item.url} target="_blank" rel="noopener noreferrer"
          style={{ display: 'inline-block', fontFamily: "'Space Mono', monospace", fontSize: 10, letterSpacing: '0.12em', color: c.label, textTransform: 'uppercase', textDecoration: 'none', borderBottom: `1px solid ${c.border}`, paddingBottom: 1 }}>
          Open →
        </a>
      )}
    </div>
  );
}
