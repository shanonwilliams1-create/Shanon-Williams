import { useState, useEffect } from 'react';

const PLANS = [
  {
    tier: 'starter', price: '0.99', label: 'Starter', badge: null,
    features: ['1 sticker pack', '5 AI custom stickers/month', 'Download all stickers', 'Save to My Collection'],
  },
  {
    tier: 'pro', price: '2.99', label: 'Pro', badge: 'MOST POPULAR',
    features: ['All 6 sticker packs', '20 AI custom/month', 'Business card sticker badge', 'Priority AI generation'],
  },
  {
    tier: 'unlimited', price: '3.99', label: 'Unlimited', badge: null,
    features: ['Everything in Pro', 'Unlimited AI custom', 'Early access to new packs', 'Commercial use license'],
  },
];

export default function StickerStorePage() {
  const [packs, setPacks]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [openPack, setOpenPack]     = useState(null);
  const [loggedIn, setLoggedIn]     = useState(false);
  const [favorites, setFavorites]   = useState(new Set());
  const [customs, setCustoms]       = useState([]);
  const [activeTab, setActiveTab]   = useState('packs');
  const [savingId, setSavingId]     = useState(null);
  const [genDesc, setGenDesc]       = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [genResult, setGenResult]   = useState(null);
  const [genError, setGenError]     = useState('');
  const [credits, setCredits]       = useState(0);

  useEffect(() => {
    fetch('/api/stickers/packs')
      .then(r => r.json())
      .then(d => { setPacks(d.packs || []); setLoading(false); })
      .catch(() => setLoading(false));

    fetch('/api/stickers/mine', { credentials: 'include' })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => {
        setLoggedIn(true);
        setFavorites(new Set((d.favorites || []).map(f => f.sticker_id)));
        setCustoms(d.custom || []);
        setCredits(d.subscription?.ai_credits_used || 0);
      })
      .catch(() => setLoggedIn(false));
  }, []);

  const toggleFave = async (sticker, pack) => {
    if (!loggedIn) { alert('Sign in to save stickers to your collection!'); return; }
    const isFaved = favorites.has(sticker.id);
    setSavingId(sticker.id);
    try {
      if (isFaved) {
        await fetch(`/api/stickers/favorite/${sticker.id}`, { method: 'DELETE', credentials: 'include' });
        setFavorites(s => { const n = new Set(s); n.delete(sticker.id); return n; });
      } else {
        await fetch('/api/stickers/favorite', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sticker_id: sticker.id, sticker_url: sticker.image_url, sticker_name: sticker.name, sticker_emoji: sticker.emoji, pack_id: pack.id }),
        });
        setFavorites(s => new Set([...s, sticker.id]));
      }
    } catch { /* silent */ }
    setSavingId(null);
  };

  const downloadSticker = (url, name) => {
    const a = document.createElement('a');
    a.href = url; a.download = `${name.replace(/\s+/g, '_')}.png`; a.target = '_blank'; a.click();
  };

  const generateSticker = async () => {
    if (!loggedIn) { alert('Sign in to create custom AI stickers!'); return; }
    if (!genDesc.trim()) return;
    setGenLoading(true); setGenResult(null); setGenError('');
    try {
      const r = await fetch('/api/stickers/generate', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: genDesc }),
      });
      const d = await r.json();
      if (!r.ok || d.error) { setGenError(d.error || 'Generation failed'); return; }
      setGenResult(d.sticker);
      setCustoms(s => [d.sticker, ...s]);
      setCredits(c => c + 1);
    } catch { setGenError('Something went wrong — please try again.'); }
    setGenLoading(false);
  };

  const deleteCustom = async (id) => {
    await fetch(`/api/stickers/custom/${id}`, { method: 'DELETE', credentials: 'include' });
    setCustoms(s => s.filter(c => c.id !== id));
    if (genResult?.id === id) setGenResult(null);
  };

  // Gather all favored stickers across packs for "My Stickers" tab
  const favStickers = packs.flatMap(pack =>
    pack.stickers.filter(s => favorites.has(s.id)).map(s => ({ ...s, packColor: pack.color }))
  );

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(145deg, #0d0117 0%, #12042a 35%, #020c1b 70%, #0d0117 100%)',
      color: '#fff',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem 1.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '1.5rem' }}>✨</span>
          <span style={{ fontWeight: 900, fontSize: '1.1rem', background: 'linear-gradient(90deg, #a78bfa, #f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Sticker Store</span>
          <span style={{ fontSize: '0.7rem', background: 'rgba(167,139,250,0.2)', color: '#a78bfa', borderRadius: '999px', padding: '2px 8px', fontWeight: 700 }}>BETA</span>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {loggedIn && <span style={{ fontSize: '0.75rem', color: '#64748b' }}>👤 Signed in</span>}
          <a href="/attorney/dashboard" style={{ fontSize: '0.8rem', color: '#a78bfa', textDecoration: 'none', fontWeight: 600 }}>← Dashboard</a>
        </div>
      </div>

      {/* Hero */}
      <div style={{ textAlign: 'center', padding: '3rem 1.5rem 2.5rem', maxWidth: '800px', margin: '0 auto' }}>
        <div style={{ fontSize: '3.5rem', lineHeight: 1, marginBottom: '0.75rem' }}>🎨</div>
        <h1 style={{
          fontSize: 'clamp(2rem, 7vw, 3.75rem)', fontWeight: 900, margin: '0 0 0.75rem', lineHeight: 1.05,
          background: 'linear-gradient(130deg, #a78bfa 0%, #f472b6 50%, #fb923c 100%)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        }}>
          Stick Your Vibe<br />Everywhere
        </h1>
        <p style={{ color: '#94a3b8', fontSize: 'clamp(0.95rem, 2.5vw, 1.15rem)', maxWidth: '480px', margin: '0 auto 2.5rem', lineHeight: 1.5 }}>
          AI-made digital stickers for texts, emails, and your business card.
          Download any sticker free — or go Pro for unlimited custom designs.
        </p>

        {/* Pricing cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', maxWidth: '680px', margin: '0 auto' }}>
          {PLANS.map((plan, i) => (
            <div key={plan.tier} style={{
              background: i === 1 ? 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)' : 'rgba(255,255,255,0.04)',
              border: i === 1 ? '2px solid #a78bfa' : '1px solid rgba(255,255,255,0.09)',
              borderRadius: '1.25rem', padding: '1.5rem', position: 'relative',
              boxShadow: i === 1 ? '0 0 40px rgba(124,58,237,0.35)' : 'none',
            }}>
              {plan.badge && (
                <div style={{ position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(90deg,#f472b6,#fb923c)', color: '#fff', fontSize: '0.6rem', fontWeight: 900, padding: '3px 12px', borderRadius: '999px', whiteSpace: 'nowrap', letterSpacing: '0.05em' }}>
                  {plan.badge}
                </div>
              )}
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: i === 1 ? '#c4b5fd' : '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.5rem' }}>{plan.label}</div>
              <div style={{ fontSize: '2.75rem', fontWeight: 900, lineHeight: 1, color: '#fff' }}>
                ${plan.price}<span style={{ fontSize: '0.85rem', fontWeight: 500, opacity: 0.6 }}>/mo</span>
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: '1rem 0 1.25rem', textAlign: 'left' }}>
                {plan.features.map(f => (
                  <li key={f} style={{ fontSize: '0.78rem', color: i === 1 ? '#ddd6fe' : '#94a3b8', marginBottom: '0.4rem', display: 'flex', gap: '0.5rem', alignItems: 'flex-start', lineHeight: 1.35 }}>
                    <span style={{ color: i === 1 ? '#a78bfa' : '#4ade80', flexShrink: 0, marginTop: '0.05rem' }}>✓</span>{f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => alert('Subscriptions coming soon! All stickers are free during beta.')}
                style={{
                  width: '100%', padding: '0.6rem', borderRadius: '0.75rem', border: 'none', cursor: 'pointer', fontWeight: 800, fontSize: '0.85rem', transition: 'opacity 0.15s',
                  background: i === 1 ? '#fff' : 'rgba(167,139,250,0.18)',
                  color: i === 1 ? '#7c3aed' : '#a78bfa',
                }}>
                {i === 1 ? '🚀 Get Pro' : `Start ${plan.label}`}
              </button>
            </div>
          ))}
        </div>
        <p style={{ marginTop: '1rem', fontSize: '0.75rem', color: '#334155' }}>🎁 All stickers free to browse & download during beta</p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', padding: '0 1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        {[
          ['packs', '🎨 All Packs'],
          ['ai',    '✨ AI Creator'],
          ...(loggedIn ? [['mine', `💖 My Stickers${favorites.size ? ` (${favorites.size})` : ''}`]] : []),
        ].map(([t, label]) => (
          <button key={t} onClick={() => setActiveTab(t)} style={{
            padding: '0.5rem 1.25rem', borderRadius: '999px', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem', transition: 'all 0.18s',
            background: activeTab === t ? '#7c3aed' : 'rgba(255,255,255,0.07)',
            color: activeTab === t ? '#fff' : '#94a3b8',
            boxShadow: activeTab === t ? '0 0 20px rgba(124,58,237,0.4)' : 'none',
          }}>{label}</button>
        ))}
      </div>

      {/* ── ALL PACKS TAB ── */}
      {activeTab === 'packs' && (
        <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 1.25rem 5rem' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Loading sticker packs…</div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem' }}>
                {packs.map(pack => {
                  const isOpen = openPack?.id === pack.id;
                  return (
                    <div key={pack.id}
                      onClick={() => setOpenPack(isOpen ? null : pack)}
                      style={{
                        background: 'rgba(255,255,255,0.03)', border: `1px solid ${isOpen ? pack.color + '66' : 'rgba(255,255,255,0.08)'}`,
                        borderRadius: '1.25rem', overflow: 'hidden', cursor: 'pointer', transition: 'all 0.2s',
                        boxShadow: isOpen ? `0 0 30px ${pack.color}33` : 'none',
                      }}>
                      <div style={{ background: `${pack.color}18`, borderBottom: '1px solid rgba(255,255,255,0.06)', padding: '0.9rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '1rem', color: '#fff' }}>{pack.emoji} {pack.name}</div>
                          <div style={{ fontSize: '0.73rem', color: '#94a3b8', marginTop: '0.1rem' }}>{pack.description}</div>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: pack.color, fontWeight: 800, background: `${pack.color}22`, padding: '3px 10px', borderRadius: '999px', whiteSpace: 'nowrap' }}>
                          {pack.stickers.length} stickers
                        </div>
                      </div>
                      <div style={{ padding: '0.9rem', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem' }}>
                        {pack.stickers.slice(0, 4).map(s => (
                          <div key={s.id} style={{ aspectRatio: '1', background: '#fff', borderRadius: '0.6rem', overflow: 'hidden' }}>
                            <img src={s.image_url} alt={s.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                          </div>
                        ))}
                      </div>
                      {!isOpen && <div style={{ textAlign: 'center', padding: '0 1rem 0.85rem', fontSize: '0.72rem', color: '#475569' }}>
                        Tap to see all {pack.stickers.length} stickers ↓
                      </div>}
                    </div>
                  );
                })}
              </div>

              {/* Expanded pack view */}
              {openPack && (
                <div style={{
                  marginTop: '1.5rem', background: 'rgba(255,255,255,0.03)',
                  border: `1px solid ${openPack.color}55`, borderRadius: '1.5rem', padding: '1.5rem',
                  boxShadow: `0 0 50px ${openPack.color}22`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 900, color: '#fff' }}>{openPack.emoji} {openPack.name}</h2>
                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#64748b' }}>{openPack.description}</p>
                    </div>
                    <button onClick={() => setOpenPack(null)} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: '#94a3b8', width: '2rem', height: '2rem', borderRadius: '50%', cursor: 'pointer', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem' }}>
                    {openPack.stickers.map(s => (
                      <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                        <img src={s.image_url} alt={s.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} loading="lazy" />
                        <div style={{ padding: '0.5rem 0.6rem', background: 'rgba(0,0,0,0.82)', position: 'absolute', bottom: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.68rem', color: '#fff', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80px' }}>{s.emoji} {s.name}</span>
                          <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
                            <button onClick={e => { e.stopPropagation(); toggleFave(s, openPack); }}
                              title={favorites.has(s.id) ? 'Remove from collection' : 'Save to collection'}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.95rem', opacity: savingId === s.id ? 0.4 : 1, lineHeight: 1 }}>
                              {favorites.has(s.id) ? '❤️' : '🤍'}
                            </button>
                            <button onClick={e => { e.stopPropagation(); downloadSticker(s.image_url, s.name); }}
                              title="Download sticker"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.95rem', lineHeight: 1 }}>⬇️</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── AI CREATOR TAB ── */}
      {activeTab === 'ai' && (
        <div style={{ maxWidth: '640px', margin: '0 auto', padding: '0 1.25rem 5rem' }}>
          <div style={{ background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.3)', borderRadius: '1.5rem', padding: '2rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '3rem', lineHeight: 1, marginBottom: '0.5rem' }}>✨</div>
              <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.5rem', fontWeight: 900, color: '#fff' }}>AI Sticker Creator</h2>
              <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0 }}>Describe any sticker — in any language — and AI designs it for you.</p>
            </div>

            {!loggedIn && (
              <div style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: '0.9rem', padding: '1rem 1.25rem', marginBottom: '1.5rem', textAlign: 'center' }}>
                <p style={{ color: '#fb7185', fontSize: '0.85rem', margin: '0 0 0.75rem' }}>🔐 Sign in to your Brantvale account to create custom stickers</p>
                <a href="/attorney/login" style={{ display: 'inline-block', padding: '0.5rem 1.5rem', background: '#7c3aed', color: '#fff', borderRadius: '0.6rem', textDecoration: 'none', fontSize: '0.85rem', fontWeight: 700 }}>Sign In →</a>
              </div>
            )}

            {loggedIn && credits > 0 && (
              <div style={{ background: 'rgba(167,139,250,0.1)', borderRadius: '0.6rem', padding: '0.5rem 0.9rem', marginBottom: '1rem', fontSize: '0.78rem', color: '#a78bfa', textAlign: 'center' }}>
                ✨ {credits} custom sticker{credits !== 1 ? 's' : ''} created this month
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1rem' }}>
              <input
                value={genDesc} onChange={e => setGenDesc(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && generateSticker()}
                placeholder="e.g. a cool basketball on fire, a cat lawyer, a heart with wings…"
                disabled={!loggedIn}
                style={{
                  flex: 1, padding: '0.75rem 1rem', borderRadius: '0.75rem',
                  border: '1px solid rgba(124,58,237,0.4)', background: 'rgba(255,255,255,0.05)',
                  color: '#fff', fontSize: '0.9rem', outline: 'none',
                  opacity: loggedIn ? 1 : 0.5,
                }}
              />
              <button onClick={generateSticker} disabled={genLoading || !loggedIn || !genDesc.trim()}
                style={{
                  padding: '0.75rem 1.25rem', borderRadius: '0.75rem', border: 'none', cursor: 'pointer',
                  fontWeight: 800, fontSize: '0.9rem', background: '#7c3aed', color: '#fff',
                  opacity: (genLoading || !loggedIn || !genDesc.trim()) ? 0.4 : 1, transition: 'opacity 0.15s',
                  whiteSpace: 'nowrap',
                }}>
                {genLoading ? '⏳ …' : '✨ Create'}
              </button>
            </div>
            {genError && <p style={{ color: '#fb7185', fontSize: '0.82rem', margin: '0 0 1rem' }}>⚠️ {genError}</p>}

            {genLoading && (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#a78bfa' }}>
                <div style={{ fontSize: '2rem', animation: 'spin 1s linear infinite' }}>✨</div>
                <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>AI is creating your sticker…</p>
                <style>{`@keyframes spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }`}</style>
              </div>
            )}

            {genResult && (
              <div style={{ background: '#fff', borderRadius: '1.25rem', overflow: 'hidden', maxWidth: '260px', margin: '0 auto 1.5rem' }}>
                <img src={genResult.image_url} alt={genResult.name} style={{ width: '100%', display: 'block' }} />
                <div style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ color: '#1f2937', fontWeight: 800, fontSize: '0.9rem' }}>{genResult.emoji} {genResult.name}</span>
                  <button onClick={() => downloadSticker(genResult.image_url, genResult.name)}
                    style={{ background: '#7c3aed', color: '#fff', border: 'none', borderRadius: '0.5rem', padding: '0.4rem 0.8rem', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700 }}>
                    ⬇️ Save
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Custom sticker gallery */}
          {customs.length > 0 && (
            <div style={{ marginTop: '2rem' }}>
              <p style={{ color: '#475569', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>My Custom Stickers ({customs.length})</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '0.65rem' }}>
                {customs.map(s => (
                  <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                    <img src={s.image_url} alt={s.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} loading="lazy" />
                    <div style={{ padding: '0.4rem 0.5rem', background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.65rem', color: '#fff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.emoji} {s.name}</span>
                      <div style={{ display: 'flex', gap: '0.15rem', flexShrink: 0 }}>
                        <button onClick={() => downloadSticker(s.image_url, s.name)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.8rem', lineHeight: 1 }}>⬇️</button>
                        <button onClick={() => deleteCustom(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.8rem', lineHeight: 1 }}>🗑️</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── MY STICKERS TAB ── */}
      {activeTab === 'mine' && (
        <div style={{ maxWidth: '900px', margin: '0 auto', padding: '0 1.25rem 5rem' }}>
          {favStickers.length === 0 && customs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#475569' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💭</div>
              <p style={{ fontSize: '1rem', marginBottom: '0.5rem', color: '#64748b' }}>No saved stickers yet</p>
              <p style={{ fontSize: '0.85rem' }}>Browse packs and tap ❤️ to save, or create custom ones in AI Creator.</p>
            </div>
          ) : (
            <>
              {favStickers.length > 0 && (
                <>
                  <p style={{ color: '#475569', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>Saved from Packs ({favStickers.length})</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '2rem' }}>
                    {favStickers.map(s => (
                      <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                        <img src={s.image_url} alt={s.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} loading="lazy" />
                        <div style={{ padding: '0.5rem 0.6rem', background: 'rgba(0,0,0,0.82)', position: 'absolute', bottom: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.68rem', color: '#fff', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80px' }}>{s.emoji} {s.name}</span>
                          <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
                            <button onClick={() => downloadSticker(s.image_url, s.name)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>⬇️</button>
                            <button onClick={() => toggleFave(s, { id: '' })} title="Remove" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>💔</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {customs.length > 0 && (
                <>
                  <p style={{ color: '#475569', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>My AI Custom Stickers ({customs.length})</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem' }}>
                    {customs.map(s => (
                      <div key={s.id} style={{ background: '#fff', borderRadius: '1rem', overflow: 'hidden', position: 'relative' }}>
                        <img src={s.image_url} alt={s.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} loading="lazy" />
                        <div style={{ padding: '0.5rem 0.6rem', background: 'rgba(0,0,0,0.82)', position: 'absolute', bottom: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.68rem', color: '#fff', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80px' }}>{s.emoji} {s.name}</span>
                          <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
                            <button onClick={() => downloadSticker(s.image_url, s.name)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>⬇️</button>
                            <button onClick={() => deleteCustom(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1 }}>🗑️</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      <div style={{ textAlign: 'center', padding: '2rem', color: '#1e293b', fontSize: '0.72rem' }}>
        Powered by Brantvale · AI Sticker Store © 2026
      </div>
    </div>
  );
}
