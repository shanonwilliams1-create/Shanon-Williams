import { useState, useEffect, useRef } from 'react';

const STYLES = [
  { id: 'cartoon',   label: '🎨 Cartoon',   desc: 'Bold & fun' },
  { id: 'kawaii',    label: '🐱 Kawaii',    desc: 'Cute & soft' },
  { id: 'graffiti',  label: '🎭 Graffiti',  desc: 'Street art' },
  { id: 'pixel',     label: '👾 Pixel',     desc: '8-bit retro' },
  { id: 'realistic', label: '🖼️ Realistic', desc: 'Detailed' },
  { id: 'logo',      label: '💎 Logo',      desc: 'Minimalist' },
];

const PLANS = [
  { tier: 'basic',     price: '0.99', label: 'Basic',     color: '#8b5cf6', badge: null,           features: ['1 sticker pack', '10 AI custom/month', 'Download & share', 'Cancel anytime'] },
  { tier: 'followers', price: '1.99', label: 'Followers', color: '#10b981', badge: null,           features: ['3 packs + growth pack', '30 AI custom/month', 'Social media stickers', 'TikTok & IG ready'] },
  { tier: 'pro',       price: '2.99', label: 'Pro',       color: '#ec4899', badge: '🔥 POPULAR',  features: ['5 packs', '100 AI custom/month', 'Priority AI generation', 'Logo designs included'] },
  { tier: 'drop',      price: '3.99', label: 'Unlimited', color: '#f59e0b', badge: '⚡ ALL ACCESS', features: ['ALL packs unlocked', 'Unlimited AI custom', 'Custom logo designs', 'First access to new packs'] },
];

export default function App() {
  const [packs, setPacks]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [tab, setTab]             = useState('packs');
  const [openPack, setOpenPack]   = useState(null);
  const [favorites, setFavorites] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('sd_favs') || '[]')); } catch { return new Set(); }
  });

  const [desc, setDesc]         = useState('');
  const [style, setStyle]       = useState('cartoon');
  const [genLoading, setGenLoading] = useState(false);
  const [genResult, setGenResult]   = useState(null);
  const [genError, setGenError]     = useState('');
  const [history, setHistory]       = useState(() => {
    try { return JSON.parse(localStorage.getItem('sd_history') || '[]'); } catch { return []; }
  });
  const [rateLimited, setRateLimited] = useState(false);

  useEffect(() => {
    fetch('/api/packs')
      .then(r => r.json())
      .then(d => { setPacks(d.packs || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const saveFavs = (set) => {
    localStorage.setItem('sd_favs', JSON.stringify([...set]));
  };
  const toggleFav = (id) => {
    setFavorites(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      saveFavs(next);
      return next;
    });
  };

  const download = (url, name) => {
    const a = document.createElement('a');
    a.href = url; a.download = `${name.replace(/\s+/g, '_')}.png`; a.target = '_blank'; a.click();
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

  return (
    <div style={{ minHeight: '100vh' }}>

      {/* ── NAVBAR ── */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(8,8,15,0.85)', backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0.9rem 1.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '1.5rem' }}>🎨</span>
          <span style={{
            fontWeight: 900, fontSize: '1.25rem', letterSpacing: '-0.02em',
            background: 'linear-gradient(90deg, #a78bfa 0%, #f472b6 60%, #fb923c 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>StickerDrop</span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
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

      {/* ── HERO ── */}
      {tab === 'packs' && (
        <header style={{
          textAlign: 'center', padding: 'clamp(3rem,8vw,5rem) 1.5rem 3rem',
          background: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(139,92,246,0.25) 0%, transparent 70%)',
          position: 'relative', overflow: 'hidden',
        }}>
          {/* Floating sticker decorations */}
          <div className="animate-float" style={{ position: 'absolute', top: '15%', left: '8%', fontSize: 'clamp(2rem,5vw,3.5rem)', opacity: 0.6, userSelect: 'none' }}>🎉</div>
          <div className="animate-float2" style={{ position: 'absolute', top: '20%', right: '10%', fontSize: 'clamp(1.5rem,4vw,3rem)', opacity: 0.5, userSelect: 'none' }}>⚡</div>
          <div className="animate-float" style={{ position: 'absolute', bottom: '10%', left: '15%', fontSize: 'clamp(1.5rem,3vw,2.5rem)', opacity: 0.4, userSelect: 'none' }}>💕</div>
          <div className="animate-float2" style={{ position: 'absolute', bottom: '15%', right: '8%', fontSize: 'clamp(1.5rem,3vw,2.5rem)', opacity: 0.4, userSelect: 'none' }}>🏀</div>

          <h1 style={{
            fontSize: 'clamp(2.5rem,9vw,5.5rem)', fontWeight: 900,
            letterSpacing: '-0.04em', lineHeight: 1, marginBottom: '1rem',
            background: 'linear-gradient(130deg, #fff 0%, #a78bfa 40%, #f472b6 70%, #fb923c 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            Drop Your<br />Vibe
          </h1>
          <p style={{ color: '#94a3b8', fontSize: 'clamp(0.95rem,2.5vw,1.2rem)', maxWidth: '520px', margin: '0 auto 0.6rem', lineHeight: 1.55 }}>
            AI stickers for TikTok, texts, stories, and everywhere else you post.
            Animals 🐱 · Zodiac ♓ · Selfie moods 💅 · Bugs 🦋 · Custom designs.
          </p>
          <p style={{ color: '#64748b', fontSize: '0.82rem', marginBottom: '2.25rem' }}>
            Starting at <strong style={{ color: '#a78bfa' }}>$0.99/month</strong> · $3.99 unlocks <em>everything</em>
          </p>

          {/* Pricing cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.9rem', maxWidth: '660px', margin: '0 auto' }}>
            {PLANS.map((plan, i) => (
              <div key={plan.tier} className={i === 1 ? 'animate-glow' : ''} style={{
                background: i === 1
                  ? `linear-gradient(145deg, ${plan.color}33, rgba(8,8,15,0.9))`
                  : 'rgba(255,255,255,0.04)',
                border: `1px solid ${i === 1 ? plan.color + '88' : 'rgba(255,255,255,0.08)'}`,
                borderRadius: '1.25rem', padding: '1.5rem', position: 'relative', textAlign: 'left',
              }}>
                {plan.badge && (
                  <span style={{
                    position: 'absolute', top: '-10px', right: '12px',
                    background: `linear-gradient(90deg, ${plan.color}, ${PLANS[2].color})`,
                    color: '#fff', fontSize: '0.6rem', fontWeight: 900,
                    padding: '3px 10px', borderRadius: '999px',
                  }}>{plan.badge}</span>
                )}
                <div style={{ fontSize: '0.68rem', fontWeight: 800, color: plan.color, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.4rem' }}>{plan.label}</div>
                <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#fff', lineHeight: 1 }}>
                  ${plan.price}<span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 400 }}>/mo</span>
                </div>
                <ul style={{ listStyle: 'none', margin: '0.9rem 0 1.1rem' }}>
                  {plan.features.map(f => (
                    <li key={f} style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.35rem', display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                      <span style={{ color: plan.color, flexShrink: 0 }}>✓</span>{f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => alert('Subscriptions launching soon! Browse and download free during beta.')}
                  style={{
                    width: '100%', padding: '0.55rem', borderRadius: '0.7rem', border: 'none',
                    cursor: 'pointer', fontWeight: 800, fontSize: '0.82rem',
                    background: i === 1 ? `linear-gradient(90deg,${plan.color},#7c3aed)` : `${plan.color}22`,
                    color: i === 1 ? '#fff' : plan.color,
                  }}>
                  {i === 1 ? '🚀 Subscribe' : 'Get Started'}
                </button>
              </div>
            ))}
          </div>
          <p style={{ marginTop: '1rem', fontSize: '0.72rem', color: '#1e293b' }}>✨ Free to browse + download during beta · AI creator included</p>
        </header>
      )}

      {/* ── PACKS TAB ── */}
      {tab === 'packs' && (
        <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 1.25rem 6rem' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '4rem', color: '#334155' }}>Loading sticker packs…</div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1.1rem' }}>
                {packs.map(pack => {
                  const isOpen = openPack?.id === pack.id;
                  return (
                    <article key={pack.id}
                      onClick={() => setOpenPack(isOpen ? null : pack)}
                      style={{
                        background: `linear-gradient(160deg, ${pack.color}12 0%, rgba(8,8,15,0.9) 100%)`,
                        border: `1px solid ${isOpen ? pack.color + '66' : 'rgba(255,255,255,0.07)'}`,
                        borderRadius: '1.25rem', cursor: 'pointer', transition: 'all 0.22s',
                        overflow: 'hidden',
                        boxShadow: isOpen ? `0 0 40px ${pack.glow}` : 'none',
                      }}>
                      <header style={{ padding: '1rem 1.25rem 0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <h2 style={{ fontWeight: 900, fontSize: '1.05rem', color: '#fff', marginBottom: '0.2rem' }}>
                            {pack.emoji} {pack.name}
                          </h2>
                          <p style={{ fontSize: '0.72rem', color: '#64748b' }}>{pack.tagline}</p>
                        </div>
                        <span style={{ fontSize: '0.65rem', fontWeight: 800, color: pack.color, background: `${pack.color}1a`, padding: '3px 9px', borderRadius: '999px', whiteSpace: 'nowrap', flexShrink: 0, marginLeft: '0.5rem' }}>
                          {pack.stickers.length} stickers
                        </span>
                      </header>
                      <div style={{ padding: '0 1rem 1rem', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '0.4rem' }}>
                        {pack.stickers.slice(0, 4).map(s => (
                          <div key={s.id} style={{ aspectRatio: '1', background: '#fff', borderRadius: '0.6rem', overflow: 'hidden' }}>
                            <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>
                        ))}
                      </div>
                      {!isOpen && (
                        <p style={{ textAlign: 'center', padding: '0 1rem 0.85rem', fontSize: '0.7rem', color: '#334155' }}>
                          Tap to expand all {pack.stickers.length} stickers ↓
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Expanded pack */}
              {openPack && (
                <section className="animate-in" style={{
                  marginTop: '1.25rem', padding: '1.5rem',
                  background: `linear-gradient(160deg, ${openPack.color}12 0%, rgba(8,8,15,0.95) 100%)`,
                  border: `1px solid ${openPack.color}44`,
                  borderRadius: '1.5rem',
                  boxShadow: `0 0 60px ${openPack.glow}`,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div>
                      <h2 style={{ fontWeight: 900, fontSize: '1.3rem', color: '#fff' }}>{openPack.emoji} {openPack.name}</h2>
                      <p style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem' }}>{openPack.tagline}</p>
                    </div>
                    <button onClick={() => setOpenPack(null)} style={{ background: 'rgba(255,255,255,0.07)', border: 'none', color: '#94a3b8', width: '2.1rem', height: '2.1rem', borderRadius: '50%', cursor: 'pointer', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.7rem' }}>
                    {openPack.stickers.map(s => (
                      <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                        <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} />
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0.45rem 0.55rem', background: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.65rem', color: '#fff', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75px' }}>{s.emoji} {s.name}</span>
                          <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
                            <button onClick={e => { e.stopPropagation(); toggleFav(s.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }} title={favorites.has(s.id) ? 'Remove' : 'Save'}>
                              {favorites.has(s.id) ? '❤️' : '🤍'}
                            </button>
                            <button onClick={e => { e.stopPropagation(); download(s.image_url, s.name); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }} title="Download">⬇️</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      )}

      {/* ── CREATE TAB ── */}
      {tab === 'create' && (
        <main style={{ maxWidth: '680px', margin: '0 auto', padding: '2.5rem 1.25rem 6rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '0.6rem' }}>✨</div>
            <h1 style={{ fontWeight: 900, fontSize: 'clamp(1.75rem,5vw,2.5rem)', marginBottom: '0.5rem', background: 'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              AI Sticker Creator
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.92rem' }}>
              Describe any sticker in any language — AI designs it instantly.
            </p>
          </div>

          <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.25)', borderRadius: '1.5rem', padding: '1.75rem' }}>
            {/* Style selector */}
            <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.65rem' }}>Choose Style</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1.25rem' }}>
              {STYLES.map(s => (
                <button key={s.id} onClick={() => setStyle(s.id)} style={{
                  padding: '0.6rem 0.4rem', borderRadius: '0.75rem', border: `1px solid ${style === s.id ? '#8b5cf6' : 'rgba(255,255,255,0.07)'}`,
                  background: style === s.id ? 'rgba(139,92,246,0.25)' : 'rgba(255,255,255,0.03)',
                  cursor: 'pointer', textAlign: 'center', transition: 'all 0.15s',
                }}>
                  <div style={{ fontSize: '0.85rem', marginBottom: '0.2rem' }}>{s.label}</div>
                  <div style={{ fontSize: '0.65rem', color: '#64748b' }}>{s.desc}</div>
                </button>
              ))}
            </div>

            {/* Input */}
            <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.65rem' }}>Describe Your Sticker</p>
            <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.75rem' }}>
              <input
                value={desc} onChange={e => setDesc(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && generate()}
                placeholder="e.g. a cat in a suit, basketball on fire, cute dragon…"
                style={{
                  flex: 1, padding: '0.8rem 1rem', borderRadius: '0.8rem',
                  border: '1px solid rgba(139,92,246,0.35)', background: 'rgba(255,255,255,0.04)',
                  color: '#fff', fontSize: '0.9rem', outline: 'none',
                }}
              />
              <button onClick={generate} disabled={genLoading || !desc.trim()} style={{
                padding: '0.8rem 1.25rem', borderRadius: '0.8rem', border: 'none', cursor: 'pointer',
                fontWeight: 800, fontSize: '0.9rem', whiteSpace: 'nowrap',
                background: (genLoading || !desc.trim()) ? '#1e1e30' : 'linear-gradient(135deg,#8b5cf6,#ec4899)',
                color: (genLoading || !desc.trim()) ? '#475569' : '#fff',
                transition: 'all 0.15s',
              }}>
                {genLoading ? <span className="animate-spin" style={{ display: 'inline-block' }}>✨</span> : '✨ Create'}
              </button>
            </div>

            {genError && (
              <div style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: '0.6rem', padding: '0.65rem 0.9rem', marginBottom: '0.75rem' }}>
                <p style={{ color: '#fb7185', fontSize: '0.82rem', margin: 0 }}>⚠️ {genError}</p>
                {rateLimited && (
                  <button onClick={() => alert('Subscriptions launching soon!')} style={{ marginTop: '0.5rem', padding: '0.4rem 1rem', background: '#8b5cf6', color: '#fff', border: 'none', borderRadius: '0.5rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.78rem' }}>
                    Unlock Unlimited →
                  </button>
                )}
              </div>
            )}

            {genLoading && (
              <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                <div className="animate-spin" style={{ display: 'inline-block', fontSize: '2.5rem' }}>✨</div>
                <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '0.75rem' }}>AI is creating your sticker…</p>
              </div>
            )}

            {genResult && (
              <div className="animate-in" style={{ background: '#fff', borderRadius: '1.25rem', overflow: 'hidden', maxWidth: '240px', margin: '0 auto 0.75rem' }}>
                <img src={genResult.image_url} alt={genResult.name} style={{ width: '100%', display: 'block' }} />
                <div style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ color: '#111', fontWeight: 800, fontSize: '0.9rem' }}>{genResult.emoji} {genResult.name}</span>
                  <button onClick={() => download(genResult.image_url, genResult.name)} style={{ background: 'linear-gradient(90deg,#8b5cf6,#ec4899)', color: '#fff', border: 'none', borderRadius: '0.5rem', padding: '0.4rem 0.8rem', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 800 }}>
                    ⬇️ Save
                  </button>
                </div>
              </div>
            )}

            <p style={{ textAlign: 'center', fontSize: '0.7rem', color: '#1e293b', marginTop: '0.5rem' }}>
              5 free AI stickers per day · Subscribe for unlimited
            </p>
          </div>

          {/* History */}
          {history.length > 0 && (
            <div style={{ marginTop: '2rem' }}>
              <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>Recent Creations</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.6rem' }}>
                {history.map((s, i) => (
                  <div key={i} style={{ background: '#fff', borderRadius: '0.9rem', overflow: 'hidden', position: 'relative', cursor: 'pointer' }} onClick={() => download(s.image_url, s.name)}>
                    <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} />
                    <div style={{ padding: '0.35rem', background: 'rgba(0,0,0,0.8)', textAlign: 'center' }}>
                      <span style={{ fontSize: '0.6rem', color: '#fff', fontWeight: 600 }}>{s.emoji} {s.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      )}

      {/* ── SAVED TAB ── */}
      {tab === 'saved' && (
        <main style={{ maxWidth: '900px', margin: '0 auto', padding: '2.5rem 1.25rem 6rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <h1 style={{ fontWeight: 900, fontSize: '1.75rem', marginBottom: '0.4rem', background: 'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              💖 My Saved Stickers
            </h1>
            <p style={{ color: '#475569', fontSize: '0.85rem' }}>Saved locally on this device</p>
          </div>

          {favStickers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#334155' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💭</div>
              <p style={{ fontSize: '1rem', marginBottom: '0.5rem', color: '#64748b' }}>No saved stickers yet</p>
              <p style={{ fontSize: '0.82rem', color: '#334155' }}>Browse packs and tap 🤍 to save stickers here</p>
              <button onClick={() => setTab('packs')} style={{ marginTop: '1.25rem', padding: '0.6rem 1.5rem', background: 'linear-gradient(90deg,#7c3aed,#ec4899)', color: '#fff', border: 'none', borderRadius: '0.75rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem' }}>
                Browse Packs →
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem' }}>
              {favStickers.map(s => (
                <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                  <img src={s.image_url} alt={s.name} loading="lazy" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} />
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0.5rem 0.6rem', background: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.65rem', color: '#fff', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75px' }}>{s.emoji} {s.name}</span>
                    <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
                      <button onClick={() => download(s.image_url, s.name)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>⬇️</button>
                      <button onClick={() => toggleFav(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>💔</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '2rem 1rem', color: '#1e293b', fontSize: '0.72rem', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        StickerDrop — Drop Your Vibe · AI Stickers © 2026
      </footer>
    </div>
  );
}
