import { useState, useEffect, useCallback } from 'react';

/* ─── helpers ─────────────────────────────────────────────────────────────── */
const fmtCountdown = (ms) => {
  if (ms <= 0) return '00:00:00';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2,'0')}m ${String(sec).padStart(2,'0')}s`;
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
};

/* ─── constants ───────────────────────────────────────────────────────────── */
const STYLES = [
  { id: 'cartoon',   label: '🎨 Cartoon',   desc: 'Bold & fun' },
  { id: 'kawaii',    label: '🐱 Kawaii',    desc: 'Cute & soft' },
  { id: 'graffiti',  label: '🎭 Graffiti',  desc: 'Street art' },
  { id: 'pixel',     label: '👾 Pixel',     desc: '8-bit retro' },
  { id: 'realistic', label: '🖼️ Realistic', desc: 'Detailed' },
  { id: 'logo',      label: '💎 Logo',      desc: 'Minimalist' },
];

const PLANS = [
  { tier: 'basic',     price: '0.99', label: 'Basic',     color: '#8b5cf6', badge: null,             features: ['1 sticker pack', '10 AI custom/month', 'Download & share', 'Cancel anytime'] },
  { tier: 'followers', price: '1.99', label: 'Followers', color: '#10b981', badge: null,             features: ['3 packs + growth pack', '30 AI custom/month', 'Social media stickers', 'TikTok & IG ready'] },
  { tier: 'pro',       price: '2.99', label: 'Pro',       color: '#ec4899', badge: '🔥 POPULAR',    features: ['5 packs', '100 AI custom/month', 'Priority AI generation', 'Logo designs included'] },
  { tier: 'drop',      price: '3.99', label: 'Unlimited', color: '#f59e0b', badge: '⚡ ALL ACCESS',  features: ['ALL packs unlocked', 'Unlimited AI + logos', 'Disappearing drop links', 'First access to new packs'] },
];

const TTL_OPTIONS = [
  { id: 'poof', label: '💨 Poof',    desc: 'Vanishes when opened' },
  { id: '1h',   label: '⚡ 1 Hour',  desc: 'Gone in 60 min' },
  { id: '24h',  label: '📖 24 Hours', desc: 'Like a story' },
  { id: '7d',   label: '📅 7 Days',  desc: 'One-week drop' },
];

const SITE_URL = typeof window !== 'undefined'
  ? window.location.origin
  : 'https://stickerdrop.com';

/* ════════════════════════════════════════════════════════════════════════════
   DROP VIEW PAGE  (/drop/:id)
════════════════════════════════════════════════════════════════════════════ */
function DropViewPage({ dropId }) {
  const [state, setState]       = useState('loading'); // loading | alive | vanished
  const [drop, setDrop]         = useState(null);
  const [vanishReason, setVR]   = useState('');
  const [msLeft, setMsLeft]     = useState(null);
  const [justOpened, setJO]     = useState(false);

  useEffect(() => {
    fetch(`/api/drop/${dropId}`)
      .then(r => r.json())
      .then(d => {
        if (d.status === 'vanished') { setState('vanished'); setVR(d.reason); return; }
        setDrop(d);
        setState('alive');
        if (d.self_destruct && d.destroyed) setJO(true);
        if (d.expires_at) setMsLeft(d.expires_at - Date.now());
      })
      .catch(() => { setState('vanished'); setVR('error'); });
  }, [dropId]);

  // Countdown tick
  useEffect(() => {
    if (msLeft === null || msLeft <= 0) return;
    const t = setInterval(() => setMsLeft(ms => {
      if (ms <= 1000) { setState('vanished'); setVR('expired'); clearInterval(t); return 0; }
      return ms - 1000;
    }), 1000);
    return () => clearInterval(t);
  }, [msLeft]);

  const bg = 'linear-gradient(145deg, #08080f 0%, #12042a 50%, #020c1b 100%)';

  if (state === 'loading') return (
    <div style={{ minHeight: '100vh', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="animate-spin" style={{ fontSize: '3rem' }}>✨</div>
    </div>
  );

  if (state === 'vanished') return (
    <div style={{ minHeight: '100vh', background: bg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '2rem' }}>
      {/* Branding */}
      <a href="/" style={{ position: 'absolute', top: '1.25rem', left: '1.5rem', fontWeight: 900, fontSize: '1.1rem', background: 'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', textDecoration: 'none' }}>
        🎨 StickerDrop
      </a>

      <div style={{ fontSize: '5rem', marginBottom: '1.5rem', animation: 'fadeIn 0.5s ease-out' }}>👻</div>
      <h1 style={{ fontWeight: 900, fontSize: 'clamp(1.75rem,6vw,2.75rem)', color: '#fff', marginBottom: '0.75rem' }}>
        This sticker has vanished.
      </h1>
      <p style={{ color: '#64748b', fontSize: '1rem', marginBottom: '2rem', maxWidth: '360px', lineHeight: 1.5 }}>
        {vanishReason === 'opened'  && 'That was a poof drop — it vanished as soon as it was opened.'}
        {vanishReason === 'expired' && 'This drop expired and has been removed.'}
        {vanishReason === 'not_found' && "This drop doesn't exist or was never created."}
        {vanishReason === 'error'   && 'Could not load this drop.'}
      </p>
      <a href="/" style={{
        display: 'inline-block', padding: '0.75rem 2rem', borderRadius: '999px', textDecoration: 'none',
        background: 'linear-gradient(135deg,#8b5cf6,#ec4899)', color: '#fff', fontWeight: 800, fontSize: '0.9rem',
      }}>
        ✨ Get Your Own Stickers at StickerDrop.com
      </a>
    </div>
  );

  // Alive
  return (
    <div style={{ minHeight: '100vh', background: bg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem', textAlign: 'center' }}>
      {/* Branding top */}
      <a href="/" style={{ position: 'absolute', top: '1.25rem', left: '1.5rem', fontWeight: 900, fontSize: '1.1rem', background: 'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', textDecoration: 'none' }}>
        🎨 StickerDrop
      </a>

      {/* Sticker */}
      <div className="animate-in" style={{
        background: '#fff', borderRadius: '2rem', overflow: 'hidden',
        width: 'min(85vw, 340px)', boxShadow: '0 0 80px rgba(139,92,246,0.5)',
        marginBottom: '1.5rem',
      }}>
        <img src={drop.sticker_url} alt={drop.name} style={{ width: '100%', display: 'block' }} />
        <div style={{ padding: '0.9rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9' }}>
          <span style={{ fontWeight: 800, color: '#111', fontSize: '0.95rem' }}>{drop.emoji} {drop.name}</span>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>StickerDrop.com</span>
        </div>
      </div>

      {/* Countdown / poof notice */}
      {drop.self_destruct && !justOpened && (
        <div style={{ background: 'rgba(244,63,94,0.15)', border: '1px solid rgba(244,63,94,0.4)', borderRadius: '1rem', padding: '0.75rem 1.5rem', marginBottom: '1.25rem' }}>
          <p style={{ color: '#fb7185', fontWeight: 800, fontSize: '0.9rem', margin: 0 }}>💨 Poof drop — vanishes when you leave this page</p>
        </div>
      )}
      {drop.self_destruct && justOpened && (
        <div style={{ background: 'rgba(244,63,94,0.15)', border: '1px solid rgba(244,63,94,0.4)', borderRadius: '1rem', padding: '0.75rem 1.5rem', marginBottom: '1.25rem' }}>
          <p style={{ color: '#fb7185', fontWeight: 800, fontSize: '0.9rem', margin: 0 }}>💨 Poof! — you opened it first</p>
        </div>
      )}
      {!drop.self_destruct && msLeft !== null && msLeft > 0 && (
        <div style={{ background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '1rem', padding: '0.75rem 1.5rem', marginBottom: '1.25rem' }}>
          <p style={{ color: '#c4b5fd', fontSize: '0.75rem', margin: '0 0 0.2rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Vanishes in</p>
          <p style={{ color: '#fff', fontWeight: 900, fontSize: '1.5rem', margin: 0, fontVariantNumeric: 'tabular-nums' }}>{fmtCountdown(msLeft)}</p>
        </div>
      )}

      {/* Download button */}
      <a href={drop.sticker_url} download={`${drop.name}.png`} target="_blank" rel="noreferrer"
        style={{ display: 'inline-block', marginBottom: '1.25rem', padding: '0.7rem 2rem', background: 'linear-gradient(135deg,#8b5cf6,#ec4899)', color: '#fff', borderRadius: '999px', fontWeight: 800, fontSize: '0.9rem', textDecoration: 'none' }}>
        ⬇️ Save This Sticker
      </a>

      {/* CTA */}
      <p style={{ color: '#475569', fontSize: '0.82rem', marginBottom: '0.5rem' }}>Want stickers like this?</p>
      <a href="/" style={{ color: '#a78bfa', fontWeight: 800, fontSize: '0.9rem', textDecoration: 'none' }}>
        ✨ Make your own at StickerDrop.com →
      </a>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   DROP MODAL  (create a disappearing link for a sticker)
════════════════════════════════════════════════════════════════════════════ */
function DropModal({ sticker, packId, onClose }) {
  const [ttl, setTtl]         = useState('24h');
  const [creating, setCreating] = useState(false);
  const [result, setResult]   = useState(null);
  const [copied, setCopied]   = useState(false);

  const create = async () => {
    setCreating(true);
    try {
      const r = await fetch('/api/drop', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sticker_url: sticker.image_url, name: sticker.name, emoji: sticker.emoji, pack_id: packId, ttl }),
      });
      const d = await r.json();
      setResult({ ...d, link: `${SITE_URL}/drop/${d.id}` });
    } catch { alert('Failed to create drop link.'); }
    setCreating(false);
  };

  const copy = () => {
    navigator.clipboard?.writeText(result.link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div style={{ background: '#0d0d1a', border: '1px solid rgba(139,92,246,0.4)', borderRadius: '1.5rem', padding: '2rem', width: '100%', maxWidth: '420px', boxShadow: '0 0 60px rgba(139,92,246,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ fontWeight: 900, color: '#fff', fontSize: '1.15rem', margin: 0 }}>💨 Drop a Disappearing Sticker</h2>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.07)', border: 'none', color: '#94a3b8', width: '2rem', height: '2rem', borderRadius: '50%', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
        </div>

        {/* Sticker preview */}
        <div style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', width: '120px', margin: '0 auto 1.5rem' }}>
          <img src={sticker.image_url} alt={sticker.name} style={{ width: '100%', display: 'block' }} />
          <p style={{ textAlign: 'center', padding: '0.4rem', color: '#111', fontSize: '0.7rem', fontWeight: 800 }}>{sticker.emoji} {sticker.name}</p>
        </div>

        {!result ? (
          <>
            <p style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.6rem' }}>How long before it vanishes?</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1.5rem' }}>
              {TTL_OPTIONS.map(opt => (
                <button key={opt.id} onClick={() => setTtl(opt.id)} style={{
                  padding: '0.7rem', borderRadius: '0.75rem', border: `1px solid ${ttl === opt.id ? '#8b5cf6' : 'rgba(255,255,255,0.07)'}`,
                  background: ttl === opt.id ? 'rgba(139,92,246,0.2)' : 'rgba(255,255,255,0.03)',
                  cursor: 'pointer', textAlign: 'center', transition: 'all 0.15s',
                }}>
                  <div style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 700 }}>{opt.label}</div>
                  <div style={{ fontSize: '0.65rem', color: '#64748b', marginTop: '0.15rem' }}>{opt.desc}</div>
                </button>
              ))}
            </div>

            <button onClick={create} disabled={creating} style={{
              width: '100%', padding: '0.8rem', borderRadius: '0.9rem', border: 'none', cursor: 'pointer',
              fontWeight: 900, fontSize: '0.95rem', background: 'linear-gradient(135deg,#8b5cf6,#ec4899)',
              color: '#fff', opacity: creating ? 0.6 : 1,
            }}>
              {creating ? '⏳ Creating link…' : '✨ Create Drop Link'}
            </button>
          </>
        ) : (
          <div className="animate-in">
            <p style={{ fontSize: '0.78rem', color: '#a78bfa', fontWeight: 700, textAlign: 'center', marginBottom: '1rem' }}>
              {ttl === 'poof' ? '💨 Poof link ready — vanishes when opened!' : `🔗 Drop link created — expires ${ttl === '1h' ? 'in 1 hour' : ttl === '24h' ? 'in 24 hours' : 'in 7 days'}`}
            </p>

            <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '0.75rem', padding: '0.9rem', marginBottom: '1rem', wordBreak: 'break-all', fontSize: '0.8rem', color: '#c4b5fd', fontFamily: 'monospace' }}>
              {result.link}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button onClick={copy} style={{
                flex: 1, padding: '0.7rem', borderRadius: '0.75rem', border: 'none', cursor: 'pointer',
                fontWeight: 800, fontSize: '0.85rem',
                background: copied ? '#10b981' : '#8b5cf6', color: '#fff', transition: 'background 0.2s',
              }}>
                {copied ? '✅ Copied!' : '📋 Copy Link'}
              </button>
              <button onClick={() => {
                if (navigator.share) {
                  navigator.share({ title: `${sticker.name} sticker from StickerDrop`, url: result.link });
                } else {
                  copy();
                }
              }} style={{ padding: '0.7rem 1rem', borderRadius: '0.75rem', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem' }}>
                🔗 Share
              </button>
            </div>

            <p style={{ textAlign: 'center', fontSize: '0.7rem', color: '#334155', marginTop: '1rem' }}>
              Branded with StickerDrop.com · Recipients can save the sticker + visit the store
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   MAIN STORE PAGE
════════════════════════════════════════════════════════════════════════════ */
function StorePage() {
  const [packs, setPacks]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [tab, setTab]             = useState('packs');
  const [openPack, setOpenPack]   = useState(null);
  const [dropModal, setDropModal] = useState(null); // { sticker, packId }
  const [favorites, setFavorites] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('sd_favs') || '[]')); } catch { return new Set(); }
  });

  const [desc, setDesc]               = useState('');
  const [style, setStyle]             = useState('cartoon');
  const [genLoading, setGenLoading]   = useState(false);
  const [genResult, setGenResult]     = useState(null);
  const [genError, setGenError]       = useState('');
  const [history, setHistory]         = useState(() => {
    try { return JSON.parse(localStorage.getItem('sd_history') || '[]'); } catch { return []; }
  });
  const [rateLimited, setRateLimited] = useState(false);

  useEffect(() => {
    fetch('/api/packs')
      .then(r => r.json())
      .then(d => { setPacks(d.packs || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const saveFavs = (set) => localStorage.setItem('sd_favs', JSON.stringify([...set]));
  const toggleFav = (id) => {
    setFavorites(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      saveFavs(next);
      return next;
    });
  };

  const download = (url, name) => {
    const a = document.createElement('a'); a.href = url; a.download = `${name.replace(/\s+/g,'_')}.png`; a.target = '_blank'; a.click();
  };

  const generate = async () => {
    if (!desc.trim() || genLoading) return;
    setGenLoading(true); setGenResult(null); setGenError('');
    try {
      const r = await fetch('/api/generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: desc, style }),
      });
      const d = await r.json();
      if (r.status === 429) { setRateLimited(true); setGenError(d.error); return; }
      if (!r.ok || d.error) { setGenError(d.error || 'Something went wrong'); return; }
      setGenResult(d.sticker);
      const updated = [d.sticker, ...history].slice(0, 20);
      setHistory(updated);
      localStorage.setItem('sd_history', JSON.stringify(updated));
    } catch { setGenError('Network error — please try again.'); }
    finally { setGenLoading(false); }
  };

  const favStickers = packs.flatMap(p => p.stickers.filter(s => favorites.has(s.id)));

  /* Sticker action buttons (reused in pack grid + expanded view) */
  const StickerActions = ({ s, pack, stopProp = true }) => (
    <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
      <button
        onClick={e => { if (stopProp) e.stopPropagation(); toggleFav(s.id); }}
        title={favorites.has(s.id) ? 'Remove' : 'Save'}
        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>
        {favorites.has(s.id) ? '❤️' : '🤍'}
      </button>
      <button
        onClick={e => { if (stopProp) e.stopPropagation(); download(s.image_url, s.name); }}
        title="Download" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>⬇️</button>
      <button
        onClick={e => { if (stopProp) e.stopPropagation(); setDropModal({ sticker: s, packId: pack.id }); }}
        title="Send as disappearing link" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>💨</button>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh' }}>
      {dropModal && <DropModal sticker={dropModal.sticker} packId={dropModal.packId} onClose={() => setDropModal(null)} />}

      {/* NAVBAR */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(8,8,15,0.88)', backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.9rem 1.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '1.5rem' }}>🎨</span>
          <span style={{ fontWeight: 900, fontSize: '1.25rem', letterSpacing: '-0.02em', background: 'linear-gradient(90deg,#a78bfa 0%,#f472b6 60%,#fb923c 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>StickerDrop</span>
          <span style={{ fontSize: '0.62rem', color: '#64748b' }}>stickerdrop.com</span>
        </div>
        <div style={{ display: 'flex', gap: '0.45rem' }}>
          {[['packs','🎨'],['create','✨'],['saved',`💖${favorites.size ? ` ${favorites.size}` : ''}`]].map(([t, icon]) => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '0.4rem 0.9rem', borderRadius: '999px', border: 'none', cursor: 'pointer',
              fontWeight: 700, fontSize: '0.8rem', transition: 'all 0.18s',
              background: tab === t ? 'linear-gradient(135deg,#7c3aed,#db2777)' : 'rgba(255,255,255,0.07)',
              color: '#fff',
            }}>{icon}</button>
          ))}
        </div>
      </nav>

      {/* HERO */}
      {tab === 'packs' && (
        <header style={{
          textAlign: 'center', padding: 'clamp(3rem,8vw,5rem) 1.5rem 3rem',
          background: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(139,92,246,0.25) 0%, transparent 70%)',
          position: 'relative', overflow: 'hidden',
        }}>
          <div className="animate-float"  style={{ position: 'absolute', top: '15%', left: '8%',  fontSize: 'clamp(2rem,5vw,3.5rem)', opacity: 0.55, userSelect: 'none' }}>🐱</div>
          <div className="animate-float2" style={{ position: 'absolute', top: '20%', right: '10%', fontSize: 'clamp(1.5rem,4vw,3rem)',   opacity: 0.5,  userSelect: 'none' }}>🦋</div>
          <div className="animate-float"  style={{ position: 'absolute', bottom: '10%', left: '15%', fontSize: 'clamp(1.5rem,3vw,2.5rem)', opacity: 0.4, userSelect: 'none' }}>🌸</div>
          <div className="animate-float2" style={{ position: 'absolute', bottom: '15%', right: '8%',  fontSize: 'clamp(1.5rem,3vw,2.5rem)', opacity: 0.4, userSelect: 'none' }}>♎</div>

          <h1 style={{ fontSize: 'clamp(2.5rem,9vw,5.5rem)', fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 1, marginBottom: '1rem', background: 'linear-gradient(130deg,#fff 0%,#a78bfa 40%,#f472b6 70%,#fb923c 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Drop Your<br />Vibe
          </h1>
          <p style={{ color: '#94a3b8', fontSize: 'clamp(0.95rem,2.5vw,1.2rem)', maxWidth: '520px', margin: '0 auto 0.6rem', lineHeight: 1.55 }}>
            AI stickers for TikTok, texts, stories, and everywhere you post.<br />
            Animals 🐱 · Zodiac ♓ · Selfie moods 💅 · Bugs 🦋 + disappearing drops 💨
          </p>
          <p style={{ color: '#64748b', fontSize: '0.82rem', marginBottom: '2.25rem' }}>
            Starting at <strong style={{ color: '#a78bfa' }}>$0.99/month</strong> · $3.99 unlocks <em>everything</em>
          </p>

          {/* Pricing */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.9rem', maxWidth: '780px', margin: '0 auto' }}>
            {PLANS.map((plan, i) => (
              <div key={plan.tier} className={i === 2 ? 'animate-glow' : ''} style={{
                background: i === 2 ? `linear-gradient(145deg,${plan.color}33,rgba(8,8,15,0.9))` : 'rgba(255,255,255,0.04)',
                border: `1px solid ${i === 2 ? plan.color + '88' : 'rgba(255,255,255,0.08)'}`,
                borderRadius: '1.25rem', padding: '1.4rem', position: 'relative', textAlign: 'left',
              }}>
                {plan.badge && <span style={{ position: 'absolute', top: '-10px', right: '12px', background: `linear-gradient(90deg,${plan.color},#f59e0b)`, color: '#fff', fontSize: '0.58rem', fontWeight: 900, padding: '3px 10px', borderRadius: '999px', whiteSpace: 'nowrap' }}>{plan.badge}</span>}
                <div style={{ fontSize: '0.65rem', fontWeight: 800, color: plan.color, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.35rem' }}>{plan.label}</div>
                <div style={{ fontSize: '2.2rem', fontWeight: 900, color: '#fff', lineHeight: 1 }}>${plan.price}<span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>/mo</span></div>
                <ul style={{ listStyle: 'none', margin: '0.8rem 0 1rem' }}>
                  {plan.features.map(f => (
                    <li key={f} style={{ fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.3rem', display: 'flex', gap: '0.4rem' }}>
                      <span style={{ color: plan.color, flexShrink: 0 }}>✓</span>{f}
                    </li>
                  ))}
                </ul>
                <button onClick={() => alert('Subscriptions launching soon! Everything is free during beta 🎉')}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.65rem', border: 'none', cursor: 'pointer', fontWeight: 800, fontSize: '0.8rem', background: i === 2 ? `linear-gradient(90deg,${plan.color},#7c3aed)` : `${plan.color}22`, color: i === 2 ? '#fff' : plan.color }}>
                  {i === 2 ? '🚀 Subscribe' : 'Get Started'}
                </button>
              </div>
            ))}
          </div>
          <p style={{ marginTop: '1rem', fontSize: '0.7rem', color: '#1e293b' }}>
            ✨ Free to browse, download & send during beta · 💨 Tap the ghost to drop disappearing stickers
          </p>
        </header>
      )}

      {/* PACKS TAB */}
      {tab === 'packs' && (
        <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 1.25rem 6rem' }}>
          {loading ? <div style={{ textAlign: 'center', padding: '4rem', color: '#334155' }}>Loading sticker packs…</div> : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1.1rem' }}>
                {packs.map(pack => {
                  const isOpen = openPack?.id === pack.id;
                  return (
                    <article key={pack.id} onClick={() => setOpenPack(isOpen ? null : pack)} style={{
                      background: `linear-gradient(160deg,${pack.color}12 0%,rgba(8,8,15,0.9) 100%)`,
                      border: `1px solid ${isOpen ? pack.color + '66' : 'rgba(255,255,255,0.07)'}`,
                      borderRadius: '1.25rem', cursor: 'pointer', transition: 'all 0.22s', overflow: 'hidden',
                      boxShadow: isOpen ? `0 0 40px ${pack.glow}` : 'none',
                    }}>
                      <header style={{ padding: '1rem 1.25rem 0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <h2 style={{ fontWeight: 900, fontSize: '1.05rem', color: '#fff', marginBottom: '0.2rem' }}>{pack.emoji} {pack.name}</h2>
                          <p style={{ fontSize: '0.72rem', color: '#64748b' }}>{pack.tagline}</p>
                        </div>
                        <span style={{ fontSize: '0.65rem', fontWeight: 800, color: pack.color, background: `${pack.color}1a`, padding: '3px 9px', borderRadius: '999px', whiteSpace: 'nowrap', flexShrink: 0, marginLeft: '0.5rem' }}>{pack.stickers.length} stickers</span>
                      </header>
                      <div style={{ padding: '0 1rem 1rem', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '0.4rem' }}>
                        {pack.stickers.slice(0, 4).map(s => (
                          <div key={s.id} style={{ aspectRatio: '1', background: '#fff', borderRadius: '0.6rem', overflow: 'hidden' }}>
                            <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>
                        ))}
                      </div>
                      {!isOpen && <p style={{ textAlign: 'center', padding: '0 1rem 0.85rem', fontSize: '0.7rem', color: '#334155' }}>Tap to see all {pack.stickers.length} · 💨 send disappearing drops</p>}
                    </article>
                  );
                })}
              </div>

              {/* Expanded pack */}
              {openPack && (
                <section className="animate-in" style={{
                  marginTop: '1.25rem', padding: '1.5rem',
                  background: `linear-gradient(160deg,${openPack.color}12 0%,rgba(8,8,15,0.95) 100%)`,
                  border: `1px solid ${openPack.color}44`, borderRadius: '1.5rem',
                  boxShadow: `0 0 60px ${openPack.glow}`,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div>
                      <h2 style={{ fontWeight: 900, fontSize: '1.3rem', color: '#fff' }}>{openPack.emoji} {openPack.name}</h2>
                      <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>{openPack.tagline}</p>
                    </div>
                    <button onClick={() => setOpenPack(null)} style={{ background: 'rgba(255,255,255,0.07)', border: 'none', color: '#94a3b8', width: '2.1rem', height: '2.1rem', borderRadius: '50%', cursor: 'pointer', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.7rem' }}>
                    {openPack.stickers.map(s => (
                      <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                        <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} />
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0.45rem 0.55rem', background: 'rgba(0,0,0,0.84)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.62rem', color: '#fff', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '65px' }}>{s.emoji} {s.name}</span>
                          <StickerActions s={s} pack={openPack} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.7rem', color: '#334155' }}>
                    💨 Tap the ghost icon to create a disappearing sticker link · Branded StickerDrop.com
                  </p>
                </section>
              )}
            </>
          )}
        </main>
      )}

      {/* CREATE TAB */}
      {tab === 'create' && (
        <main style={{ maxWidth: '680px', margin: '0 auto', padding: '2.5rem 1.25rem 6rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '0.6rem' }}>✨</div>
            <h1 style={{ fontWeight: 900, fontSize: 'clamp(1.75rem,5vw,2.5rem)', marginBottom: '0.5rem', background: 'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>AI Sticker Creator</h1>
            <p style={{ color: '#64748b', fontSize: '0.92rem' }}>Describe any sticker in any language — AI designs it instantly.</p>
          </div>

          <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.25)', borderRadius: '1.5rem', padding: '1.75rem' }}>
            <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.65rem' }}>Choose Style</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1.25rem' }}>
              {STYLES.map(s => (
                <button key={s.id} onClick={() => setStyle(s.id)} style={{
                  padding: '0.6rem 0.4rem', borderRadius: '0.75rem',
                  border: `1px solid ${style === s.id ? '#8b5cf6' : 'rgba(255,255,255,0.07)'}`,
                  background: style === s.id ? 'rgba(139,92,246,0.25)' : 'rgba(255,255,255,0.03)',
                  cursor: 'pointer', textAlign: 'center', transition: 'all 0.15s',
                }}>
                  <div style={{ fontSize: '0.85rem', marginBottom: '0.2rem' }}>{s.label}</div>
                  <div style={{ fontSize: '0.65rem', color: '#64748b' }}>{s.desc}</div>
                </button>
              ))}
            </div>

            <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.65rem' }}>Describe Your Sticker</p>
            <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.75rem' }}>
              <input value={desc} onChange={e => setDesc(e.target.value)} onKeyDown={e => e.key === 'Enter' && generate()}
                placeholder="e.g. a cat in a suit, my zodiac sign gemini, cute dragon…"
                style={{ flex: 1, padding: '0.8rem 1rem', borderRadius: '0.8rem', border: '1px solid rgba(139,92,246,0.35)', background: 'rgba(255,255,255,0.04)', color: '#fff', fontSize: '0.9rem', outline: 'none' }} />
              <button onClick={generate} disabled={genLoading || !desc.trim()} style={{
                padding: '0.8rem 1.25rem', borderRadius: '0.8rem', border: 'none', cursor: 'pointer',
                fontWeight: 800, fontSize: '0.9rem', whiteSpace: 'nowrap',
                background: (genLoading || !desc.trim()) ? '#1e1e30' : 'linear-gradient(135deg,#8b5cf6,#ec4899)',
                color: (genLoading || !desc.trim()) ? '#475569' : '#fff', transition: 'all 0.15s',
              }}>{genLoading ? <span className="animate-spin" style={{ display: 'inline-block' }}>✨</span> : '✨ Create'}</button>
            </div>

            {genError && (
              <div style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: '0.6rem', padding: '0.65rem 0.9rem', marginBottom: '0.75rem' }}>
                <p style={{ color: '#fb7185', fontSize: '0.82rem', margin: 0 }}>⚠️ {genError}</p>
                {rateLimited && <button onClick={() => alert('Subscriptions launching soon!')} style={{ marginTop: '0.5rem', padding: '0.4rem 1rem', background: '#8b5cf6', color: '#fff', border: 'none', borderRadius: '0.5rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.78rem' }}>Unlock Unlimited →</button>}
              </div>
            )}

            {genLoading && <div style={{ textAlign: 'center', padding: '2rem 0' }}><div className="animate-spin" style={{ display: 'inline-block', fontSize: '2.5rem' }}>✨</div><p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '0.75rem' }}>AI is creating your sticker…</p></div>}

            {genResult && (
              <div className="animate-in">
                <div style={{ background: '#fff', borderRadius: '1.25rem', overflow: 'hidden', maxWidth: '240px', margin: '0 auto 0.75rem' }}>
                  <img src={genResult.image_url} alt={genResult.name} style={{ width: '100%', display: 'block' }} />
                  <div style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9' }}>
                    <span style={{ color: '#111', fontWeight: 800, fontSize: '0.9rem' }}>{genResult.emoji} {genResult.name}</span>
                    <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>StickerDrop.com</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', maxWidth: '240px', margin: '0 auto' }}>
                  <button onClick={() => download(genResult.image_url, genResult.name)}
                    style={{ flex: 1, padding: '0.55rem', background: 'linear-gradient(90deg,#8b5cf6,#ec4899)', color: '#fff', border: 'none', borderRadius: '0.6rem', cursor: 'pointer', fontWeight: 800, fontSize: '0.8rem' }}>
                    ⬇️ Save
                  </button>
                  <button onClick={() => setDropModal({ sticker: genResult, packId: 'custom' })}
                    style={{ flex: 1, padding: '0.55rem', background: 'rgba(139,92,246,0.2)', color: '#a78bfa', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '0.6rem', cursor: 'pointer', fontWeight: 800, fontSize: '0.8rem' }}>
                    💨 Drop
                  </button>
                </div>
              </div>
            )}

            <p style={{ textAlign: 'center', fontSize: '0.7rem', color: '#1e293b', marginTop: '1rem' }}>5 free AI stickers per day · Subscribe for unlimited · Powered by StickerDrop.com</p>
          </div>

          {history.length > 0 && (
            <div style={{ marginTop: '2rem' }}>
              <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>Recent Creations</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.6rem' }}>
                {history.map((s, i) => (
                  <div key={i} style={{ background: '#fff', borderRadius: '0.9rem', overflow: 'hidden', position: 'relative' }}>
                    <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block', cursor: 'pointer' }} onClick={() => download(s.image_url, s.name)} />
                    <div style={{ padding: '0.35rem', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.6rem', color: '#fff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.emoji} {s.name}</span>
                      <button onClick={() => setDropModal({ sticker: s, packId: 'custom' })} title="Disappearing drop" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', lineHeight: 1 }}>💨</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      )}

      {/* SAVED TAB */}
      {tab === 'saved' && (
        <main style={{ maxWidth: '900px', margin: '0 auto', padding: '2.5rem 1.25rem 6rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <h1 style={{ fontWeight: 900, fontSize: '1.75rem', marginBottom: '0.4rem', background: 'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>💖 My Saved Stickers</h1>
            <p style={{ color: '#475569', fontSize: '0.85rem' }}>Saved on this device · Tap 💨 to send disappearing drops</p>
          </div>

          {favStickers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#334155' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💭</div>
              <p style={{ fontSize: '1rem', marginBottom: '0.5rem', color: '#64748b' }}>No saved stickers yet</p>
              <p style={{ fontSize: '0.82rem', color: '#334155' }}>Browse packs and tap 🤍 to save stickers here</p>
              <button onClick={() => setTab('packs')} style={{ marginTop: '1.25rem', padding: '0.6rem 1.5rem', background: 'linear-gradient(90deg,#7c3aed,#ec4899)', color: '#fff', border: 'none', borderRadius: '0.75rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem' }}>Browse Packs →</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem' }}>
              {favStickers.map(s => {
                const pack = packs.find(p => p.stickers.some(ps => ps.id === s.id)) || { id: 'unknown' };
                return (
                  <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                    <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} />
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0.5rem 0.6rem', background: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.62rem', color: '#fff', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '65px' }}>{s.emoji} {s.name}</span>
                      <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
                        <button onClick={() => download(s.image_url, s.name)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.88rem', lineHeight: 1 }}>⬇️</button>
                        <button onClick={() => toggleFav(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.88rem', lineHeight: 1 }}>💔</button>
                        <button onClick={() => setDropModal({ sticker: s, packId: pack.id })} title="Disappearing drop" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.88rem', lineHeight: 1 }}>💨</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      <footer style={{ textAlign: 'center', padding: '2rem 1rem', color: '#1e293b', fontSize: '0.72rem', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <strong style={{ color: '#334155' }}>StickerDrop.com</strong> — Drop Your Vibe · AI Stickers © 2026
      </footer>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   ROOT — route between store and drop view
════════════════════════════════════════════════════════════════════════════ */
export default function App() {
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (path.startsWith('/drop/')) {
    const dropId = path.split('/')[2];
    return <DropViewPage dropId={dropId} />;
  }
  return <StorePage />;
}
