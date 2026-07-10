import { useState, useEffect, useRef, useCallback } from 'react';

/* ─── StickerImage — shows emoji placeholder while Pollinations generates ── */
function StickerImage({ src, alt, emoji, style = {}, onClick }) {
  const [status, setStatus] = useState('loading'); // loading | loaded | error

  useEffect(() => { setStatus('loading'); }, [src]);

  if (status === 'error') {
    return (
      <div style={{ ...style, display:'flex', alignItems:'center', justifyContent:'center', background:'#f3f4f6', fontSize: typeof style.width === 'string' ? '2rem' : '1.75rem' }}
        onClick={onClick}>
        {emoji}
      </div>
    );
  }

  return (
    <div style={{ position:'relative', ...style }} onClick={onClick}>
      {status === 'loading' && (
        <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', background:'#f3f4f6', fontSize:'1.75rem' }}>
          <span style={{ animation:'spin 1.5s linear infinite', display:'inline-block' }}>{emoji}</span>
        </div>
      )}
      <img
        src={src} alt={alt}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        style={{ width:'100%', height:'100%', objectFit:'cover', display:'block', opacity: status === 'loaded' ? 1 : 0, transition:'opacity 0.3s' }}
      />
    </div>
  );
}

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
  { id: 'realistic', label: '📸 Realistic', desc: 'Photo quality' },
  { id: 'logo',      label: '💎 Logo',      desc: 'Minimalist' },
];

const PLANS = [
  { tier: 'basic',     price: '0.99', label: 'Basic',     color: '#8b5cf6', badge: null,             features: ['1 sticker pack', '10 AI custom/month', 'Post Maker included', 'Cancel anytime'] },
  { tier: 'followers', price: '1.99', label: 'Followers', color: '#10b981', badge: null,             features: ['3 packs + growth pack', '30 AI custom/month', 'Social media stickers', 'TikTok & IG ready'] },
  { tier: 'pro',       price: '2.99', label: 'Pro',       color: '#ec4899', badge: '🔥 POPULAR',    features: ['5 packs', '100 AI custom/month', 'Priority AI generation', 'Logo designs included'] },
  { tier: 'drop',      price: '3.99', label: 'Unlimited', color: '#f59e0b', badge: '⚡ ALL ACCESS',  features: ['ALL packs unlocked', 'Unlimited AI + logos', 'Disappearing drop links', 'First access to sports packs'] },
];

const TTL_OPTIONS = [
  { id: 'poof', label: '💨 Poof',     desc: 'Vanishes when opened' },
  { id: '1h',   label: '⚡ 1 Hour',   desc: 'Gone in 60 min' },
  { id: '24h',  label: '📖 24 Hours', desc: 'Like a story' },
  { id: '7d',   label: '📅 7 Days',   desc: 'One-week drop' },
];

const BG_COLORS = [
  { id: '#ffffff', label: 'White' },
  { id: '#000000', label: 'Black' },
  { id: '#fce7f3', label: 'Pink' },
  { id: '#ede9fe', label: 'Purple' },
  { id: '#dcfce7', label: 'Mint' },
  { id: '#fef9c3', label: 'Yellow' },
  { id: '#1e1e2e', label: 'Dark' },
  { id: 'gradient', label: 'Gradient' },
];

const SITE_URL = typeof window !== 'undefined' ? window.location.origin : 'https://stickerdrop.com';

/* ════════════════════════════════════════════════════════════════════════════
   DROP VIEW PAGE  (/drop/:id)
════════════════════════════════════════════════════════════════════════════ */
function DropViewPage({ dropId }) {
  const [state, setState]     = useState('loading');
  const [drop, setDrop]       = useState(null);
  const [card, setCard]       = useState(null);
  const [vanishReason, setVR] = useState('');
  const [msLeft, setMsLeft]   = useState(null);
  const [justOpened, setJO]   = useState(false);

  useEffect(() => {
    fetch(`/api/drop/${dropId}`)
      .then(r => r.json())
      .then(d => {
        if (d.status === 'vanished') { setState('vanished'); setVR(d.reason); return; }
        setDrop(d); setState('alive');
        if (d.self_destruct && d.destroyed) setJO(true);
        if (d.expires_at) setMsLeft(d.expires_at - Date.now());
        if (d.card_id) {
          fetch(`/api/biz-card/${d.card_id}`)
            .then(r => r.ok ? r.json() : null)
            .then(c => { if (c && c.name) setCard(c); })
            .catch(() => {});
        }
      })
      .catch(() => { setState('vanished'); setVR('error'); });
  }, [dropId]);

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
    <div style={{ minHeight:'100vh', background: bg, display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div className="animate-spin" style={{ fontSize:'3rem' }}>✨</div>
    </div>
  );

  if (state === 'vanished') return (
    <div style={{ minHeight:'100vh', background: bg, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', textAlign:'center', padding:'2rem' }}>
      <a href="/" style={{ position:'absolute', top:'1.25rem', left:'1.5rem', fontWeight:900, fontSize:'1.1rem', background:'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', textDecoration:'none' }}>🎨 StickerDrop</a>
      <div style={{ fontSize:'5rem', marginBottom:'1.5rem', animation:'fadeIn 0.5s ease-out' }}>👻</div>
      <h1 style={{ fontWeight:900, fontSize:'clamp(1.75rem,6vw,2.75rem)', color:'#fff', marginBottom:'0.75rem' }}>This sticker has vanished.</h1>
      <p style={{ color:'#64748b', fontSize:'1rem', marginBottom:'2rem', maxWidth:'360px', lineHeight:1.5 }}>
        {vanishReason === 'opened'    && 'That was a poof drop — it vanished as soon as it was opened.'}
        {vanishReason === 'expired'   && 'This drop expired and has been removed.'}
        {vanishReason === 'not_found' && "This drop doesn't exist or was never created."}
        {vanishReason === 'error'     && 'Could not load this drop.'}
      </p>
      <a href="/" style={{ display:'inline-block', padding:'0.75rem 2rem', borderRadius:'999px', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', color:'#fff', fontWeight:800, fontSize:'0.9rem', textDecoration:'none' }}>
        ✨ Get Your Own Stickers at StickerDrop.com
      </a>
    </div>
  );

  const cardColor = card?.color || '#7c3aed';

  return (
    <div style={{ minHeight:'100vh', background: bg, display:'flex', flexDirection:'column', alignItems:'center', padding:'4rem 1rem 3rem', gap:'1.25rem' }}>
      <div style={{ position:'absolute', top:'1rem', left:'1rem', right:'1rem', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <button onClick={() => history.length > 1 ? history.back() : window.location.href = '/'} style={{ display:'flex', alignItems:'center', gap:'0.4rem', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', color:'rgba(255,255,255,0.7)', borderRadius:'0.7rem', padding:'0.45rem 0.85rem', fontSize:'0.8rem', fontWeight:700, cursor:'pointer' }}>← Back</button>
        <a href="/" style={{ fontWeight:900, fontSize:'1rem', background:'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', textDecoration:'none' }}>🎨 StickerDrop</a>
      </div>

      {/* ── Sticker ── */}
      <div className="animate-in" style={{ background:'#fff', borderRadius:'2rem', overflow:'hidden', width:'min(85vw,300px)', boxShadow:'0 0 60px rgba(139,92,246,0.5)' }}>
        <img src={drop.sticker_url} alt={drop.name} style={{ width:'100%', display:'block' }} />
        <div style={{ padding:'0.75rem 1.25rem', display:'flex', alignItems:'center', justifyContent:'space-between', borderTop:'1px solid #f1f5f9' }}>
          <span style={{ fontWeight:800, color:'#111', fontSize:'0.9rem' }}>{drop.emoji} {drop.name}</span>
          <a href={drop.sticker_url} download={`${drop.name}.png`} target="_blank" rel="noreferrer"
            style={{ fontSize:'0.75rem', color:'#8b5cf6', fontWeight:700, textDecoration:'none' }}>⬇️ Save</a>
        </div>
      </div>

      {/* ── Self-destruct / countdown badges ── */}
      {drop.self_destruct && !justOpened && (
        <div style={{ background:'rgba(244,63,94,0.15)', border:'1px solid rgba(244,63,94,0.4)', borderRadius:'1rem', padding:'0.65rem 1.5rem', textAlign:'center' }}>
          <p style={{ color:'#fb7185', fontWeight:800, fontSize:'0.85rem', margin:0 }}>💨 Poof drop — vanishes when you leave</p>
        </div>
      )}
      {!drop.self_destruct && msLeft !== null && msLeft > 0 && (
        <div style={{ background:'rgba(139,92,246,0.12)', border:'1px solid rgba(139,92,246,0.3)', borderRadius:'1rem', padding:'0.65rem 1.5rem', textAlign:'center' }}>
          <p style={{ color:'#c4b5fd', fontSize:'0.65rem', margin:'0 0 0.15rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em' }}>Vanishes in</p>
          <p style={{ color:'#fff', fontWeight:900, fontSize:'1.4rem', margin:0, fontVariantNumeric:'tabular-nums' }}>{fmtCountdown(msLeft)}</p>
        </div>
      )}

      {/* ── Business card ── */}
      {card && (
        <div style={{ width:'100%', maxWidth:'360px', borderRadius:'1.5rem', overflow:'hidden', boxShadow:'0 0 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06)' }}>
          {/* header band */}
          <div style={{ background:`linear-gradient(135deg, ${cardColor}, ${cardColor}99)`, padding:'1.5rem 1.25rem 1.25rem', textAlign:'center' }}>
            <div style={{ width:64, height:64, borderRadius:'50%', background:'rgba(255,255,255,0.15)', border:'2.5px solid rgba(255,255,255,0.4)', margin:'0 auto 0.75rem', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'2rem' }}>
              {card.sticker_url
                ? <img src={card.sticker_url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', borderRadius:'50%' }} />
                : '🔨'}
            </div>
            <div style={{ fontWeight:900, fontSize:'1.25rem', color:'#fff', marginBottom:'0.15rem' }}>{card.name}</div>
            {card.title   && <div style={{ color:'rgba(255,255,255,0.9)',  fontSize:'0.82rem', fontWeight:600 }}>{card.title}</div>}
            {card.company && <div style={{ color:'rgba(255,255,255,0.65)', fontSize:'0.75rem', marginTop:'0.1rem' }}>{card.company}</div>}
          </div>

          {/* body */}
          <div style={{ background:'#0d0d1a', padding:'1.1rem 1.25rem', display:'flex', flexDirection:'column', gap:'0.6rem' }}>
            {card.bio && <p style={{ color:'#94a3b8', fontSize:'0.8rem', lineHeight:1.5, textAlign:'center', margin:0 }}>{card.bio}</p>}

            <div style={{ display:'flex', flexDirection:'column', gap:'0.4rem' }}>
              {card.phone   && <a href={`tel:${card.phone}`}   style={{ color:'#c4b5fd', fontWeight:700, fontSize:'0.82rem', textDecoration:'none', display:'flex', gap:'0.5rem', alignItems:'center' }}>📞 {card.phone}</a>}
              {card.email   && <a href={`mailto:${card.email}`} style={{ color:'#c4b5fd', fontWeight:700, fontSize:'0.82rem', textDecoration:'none', display:'flex', gap:'0.5rem', alignItems:'center' }}>📧 {card.email}</a>}
              {card.website && <a href={card.website} target="_blank" rel="noreferrer" style={{ color:'#c4b5fd', fontWeight:700, fontSize:'0.82rem', textDecoration:'none', display:'flex', gap:'0.5rem', alignItems:'center' }}>🌐 {card.website.replace(/^https?:\/\//, '')}</a>}
            </div>

            {/* payment chips */}
            {card.payment && Object.keys(card.payment).filter(k => card.payment[k]).length > 0 && (
              <div style={{ display:'flex', flexWrap:'wrap', gap:'0.4rem' }}>
                {card.payment.cashapp && <a href={`https://cash.app/${card.payment.cashapp}`} target="_blank" rel="noreferrer" style={{ padding:'0.35rem 0.8rem', borderRadius:'999px', background:'rgba(0,200,83,0.14)', border:'1px solid rgba(0,200,83,0.3)', color:'#4ade80', fontSize:'0.75rem', fontWeight:700, textDecoration:'none' }}>💚 Cash App</a>}
                {card.payment.venmo   && <a href={`https://venmo.com/${card.payment.venmo}`}   target="_blank" rel="noreferrer" style={{ padding:'0.35rem 0.8rem', borderRadius:'999px', background:'rgba(0,132,255,0.14)', border:'1px solid rgba(0,132,255,0.3)', color:'#60a5fa', fontSize:'0.75rem', fontWeight:700, textDecoration:'none' }}>💙 Venmo</a>}
                {card.payment.zelle   && <span style={{ padding:'0.35rem 0.8rem', borderRadius:'999px', background:'rgba(124,58,237,0.14)', border:'1px solid rgba(124,58,237,0.3)', color:'#c4b5fd', fontSize:'0.75rem', fontWeight:700 }}>🟣 Zelle</span>}
              </div>
            )}

            <a href={`/card/${card.id}`} style={{ display:'block', textAlign:'center', padding:'0.65rem', borderRadius:'0.85rem', background:`${cardColor}22`, border:`1px solid ${cardColor}55`, color:'#fff', fontWeight:900, fontSize:'0.88rem', textDecoration:'none' }}>
              📇 View Full Card
            </a>
          </div>
        </div>
      )}

      {/* ── Footer promo ── */}
      <div style={{ textAlign:'center', marginTop:'0.5rem' }}>
        <p style={{ color:'#334155', fontSize:'0.78rem', marginBottom:'0.4rem' }}>Want stickers &amp; a digital business card?</p>
        <a href="/" style={{ color:'#a78bfa', fontWeight:800, fontSize:'0.88rem', textDecoration:'none' }}>
          ✨ Get yours free at StickerDrop.com →
        </a>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   SUCCESS PAGE  (/success?orderId=xxx&pack=xxx)
════════════════════════════════════════════════════════════════════════════ */
function SuccessPage() {
  const params = new URLSearchParams(window.location.search);
  // Square appends orderId to the redirect URL
  const orderId = params.get('orderId') || params.get('order_id');
  const packId  = params.get('pack');
  const [status, setStatus] = useState('verifying');
  const [packName, setPackName] = useState('');

  useEffect(() => {
    if (!orderId) { setStatus('error'); return; }
    fetch(`/api/verify-purchase?order_id=${encodeURIComponent(orderId)}`)
      .then(r => r.json())
      .then(d => {
        if (d.paid) {
          if (d.pack_id === 'biz_monthly' && d.expires_at) {
            localStorage.setItem('sd_biz_expires', String(d.expires_at));
          } else {
            const purchased = JSON.parse(localStorage.getItem('sd_purchased') || '[]');
            if (!purchased.includes(d.pack_id)) purchased.push(d.pack_id);
            localStorage.setItem('sd_purchased', JSON.stringify(purchased));
          }
          setPackName(d.pack_name || packId);
          setStatus('success');
        } else {
          setStatus('error');
        }
      })
      .catch(() => setStatus('error'));
  }, [orderId]);

  const bg = 'linear-gradient(145deg, #08080f 0%, #12042a 50%, #020c1b 100%)';

  return (
    <div style={{ minHeight:'100vh', background: bg, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', textAlign:'center', padding:'2rem' }}>
      <div style={{ position:'absolute', top:'1rem', left:'1rem', right:'1rem', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <button onClick={() => history.length > 1 ? history.back() : window.location.href = '/'} style={{ display:'flex', alignItems:'center', gap:'0.4rem', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', color:'rgba(255,255,255,0.7)', borderRadius:'0.7rem', padding:'0.45rem 0.85rem', fontSize:'0.8rem', fontWeight:700, cursor:'pointer' }}>← Back</button>
        <a href="/" style={{ fontWeight:900, fontSize:'1rem', background:'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', textDecoration:'none' }}>🎨 StickerDrop</a>
      </div>
      {status === 'verifying' && <div className="animate-spin" style={{ fontSize:'3rem' }}>✨</div>}
      {status === 'success' && (
        <>
          <div style={{ fontSize:'4rem', marginBottom:'1rem' }}>🎉</div>
          <h1 style={{ fontWeight:900, fontSize:'2rem', color:'#fff', marginBottom:'0.5rem' }}>You're in!</h1>
          <p style={{ color:'#94a3b8', marginBottom:'2rem' }}>{packName} is now unlocked.</p>
          <a href="/" style={{ padding:'0.8rem 2rem', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', color:'#fff', borderRadius:'999px', fontWeight:800, fontSize:'0.95rem', textDecoration:'none' }}>Go to My Stickers →</a>
        </>
      )}
      {status === 'error' && (
        <>
          <div style={{ fontSize:'4rem', marginBottom:'1rem' }}>⚠️</div>
          <h1 style={{ fontWeight:900, fontSize:'1.75rem', color:'#fff', marginBottom:'0.5rem' }}>Could not verify</h1>
          <p style={{ color:'#94a3b8', marginBottom:'2rem' }}>If you were charged, contact us and we'll sort it out.</p>
          <a href="/" style={{ padding:'0.8rem 2rem', background:'rgba(255,255,255,0.08)', color:'#fff', borderRadius:'999px', fontWeight:800, fontSize:'0.9rem', textDecoration:'none' }}>← Back to Store</a>
        </>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   DROP MODAL
════════════════════════════════════════════════════════════════════════════ */
/* ─── card-attach helpers ──────────────────────────────────────────────────── */
function getCardAttachMode() {
  try { return localStorage.getItem('sd_card_attach') || 'ask'; } catch { return 'ask'; }
}
function getSavedCardUrl() {
  try { return localStorage.getItem('sd_card_url') || ''; } catch { return ''; }
}
function getSavedCardName() {
  try {
    const f = JSON.parse(localStorage.getItem('sd_bizcard') || 'null');
    return f?.name || '';
  } catch { return ''; }
}
function getSavedCardId() {
  try {
    const m = (localStorage.getItem('sd_card_url') || '').match(/\/card\/([a-z0-9]+)/);
    return m ? m[1] : '';
  } catch { return ''; }
}

function DropModal({ sticker, packId, onClose }) {
  const [ttl, setTtl]           = useState('24h');
  const [creating, setCreating] = useState(false);
  const [result, setResult]     = useState(null);
  const [copied, setCopied]     = useState(false);

  const cardUrl  = getSavedCardUrl();
  const cardName = getSavedCardName();
  const mode     = getCardAttachMode();
  const [attachCard, setAttachCard] = useState(!!cardUrl && mode === 'auto');

  const shareText = result
    ? (attachCard && cardUrl
        ? `${sticker.emoji} ${sticker.name} sticker 👇\n${result.link}\n\n📇 ${cardName ? cardName + "'s " : ''}Digital Business Card:\n${cardUrl}`
        : result.link)
    : '';

  const create = async () => {
    setCreating(true);
    try {
      const cardId = (attachCard && cardUrl) ? getSavedCardId() : null;
      const r = await fetch('/api/drop', {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ sticker_url: sticker.image_url, name: sticker.name, emoji: sticker.emoji, pack_id: packId, ttl, card_id: cardId || null }),
      });
      const d = await r.json();
      setResult({ ...d, link: `${SITE_URL}/drop/${d.id}` });
    } catch { alert('Failed to create drop link.'); }
    setCreating(false);
  };

  const copy = () => {
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.75)', backdropFilter:'blur(8px)', zIndex:200, display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem' }}>
      <div style={{ background:'#0d0d1a', border:'1px solid rgba(139,92,246,0.4)', borderRadius:'1.5rem', padding:'2rem', width:'100%', maxWidth:'420px', boxShadow:'0 0 60px rgba(139,92,246,0.3)' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.25rem' }}>
          <h2 style={{ fontWeight:900, color:'#fff', fontSize:'1.15rem', margin:0 }}>💨 Drop a Disappearing Sticker</h2>
          <button onClick={onClose} style={{ background:'rgba(255,255,255,0.07)', border:'none', color:'#94a3b8', width:'2rem', height:'2rem', borderRadius:'50%', cursor:'pointer', fontSize:'1rem' }}>×</button>
        </div>
        <div style={{ background:'#fff', borderRadius:'1rem', overflow:'hidden', width:'120px', margin:'0 auto 1.5rem' }}>
          <img src={sticker.image_url} alt={sticker.name} style={{ width:'100%', display:'block' }} />
          <p style={{ textAlign:'center', padding:'0.4rem', color:'#111', fontSize:'0.7rem', fontWeight:800 }}>{sticker.emoji} {sticker.name}</p>
        </div>
        {!result ? (
          <>
            <p style={{ fontSize:'0.75rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.6rem' }}>How long before it vanishes?</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.5rem', marginBottom:'1.25rem' }}>
              {TTL_OPTIONS.map(opt => (
                <button key={opt.id} onClick={() => setTtl(opt.id)} style={{
                  padding:'0.7rem', borderRadius:'0.75rem', cursor:'pointer', textAlign:'center', transition:'all 0.15s',
                  border: `1px solid ${ttl === opt.id ? '#8b5cf6' : 'rgba(255,255,255,0.07)'}`,
                  background: ttl === opt.id ? 'rgba(139,92,246,0.2)' : 'rgba(255,255,255,0.03)',
                }}>
                  <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700 }}>{opt.label}</div>
                  <div style={{ fontSize:'0.65rem', color:'#64748b', marginTop:'0.15rem' }}>{opt.desc}</div>
                </button>
              ))}
            </div>

            {/* Card attach toggle — shown if user has a saved card */}
            {cardUrl && (
              <button onClick={() => setAttachCard(a => !a)} style={{ width:'100%', marginBottom:'1.25rem', padding:'0.75rem 1rem', borderRadius:'0.9rem', cursor:'pointer', display:'flex', alignItems:'center', gap:'0.75rem', transition:'all 0.15s', border:`1px solid ${attachCard ? 'rgba(16,185,129,0.5)' : 'rgba(255,255,255,0.1)'}`, background: attachCard ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.03)' }}>
                <span style={{ fontSize:'1.3rem', lineHeight:1 }}>{attachCard ? '✅' : '⬜'}</span>
                <div style={{ textAlign:'left' }}>
                  <p style={{ color: attachCard ? '#34d399' : '#94a3b8', fontWeight:800, fontSize:'0.85rem', margin:0 }}>
                    📇 Attach my business card
                  </p>
                  <p style={{ color:'#475569', fontSize:'0.7rem', margin:0 }}>
                    {attachCard ? `Your card link goes with the sticker` : `Tap to include your card link`}
                  </p>
                </div>
              </button>
            )}

            <button onClick={create} disabled={creating} style={{ width:'100%', padding:'0.8rem', borderRadius:'0.9rem', border:'none', cursor:'pointer', fontWeight:900, fontSize:'0.95rem', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', color:'#fff', opacity: creating ? 0.6 : 1 }}>
              {creating ? '⏳ Creating link…' : '✨ Create Drop Link'}
            </button>
          </>
        ) : (
          <div className="animate-in">
            <p style={{ fontSize:'0.78rem', color:'#a78bfa', fontWeight:700, textAlign:'center', marginBottom:'1rem' }}>
              {ttl === 'poof' ? '💨 Poof link ready — vanishes when opened!' : `🔗 Link created — expires ${ttl === '1h' ? 'in 1 hour' : ttl === '24h' ? 'in 24 hours' : 'in 7 days'}`}
            </p>

            {/* Share text preview — shows both links if card attached */}
            <div style={{ background:'rgba(255,255,255,0.04)', border:`1px solid ${attachCard && cardUrl ? 'rgba(16,185,129,0.4)' : 'rgba(139,92,246,0.3)'}`, borderRadius:'0.75rem', padding:'0.9rem', marginBottom:'1rem', wordBreak:'break-all', fontSize:'0.78rem', color:'#c4b5fd', fontFamily:'monospace', whiteSpace:'pre-wrap' }}>
              {shareText}
            </div>
            {attachCard && cardUrl && (
              <p style={{ fontSize:'0.68rem', color:'#34d399', marginBottom:'0.75rem', textAlign:'center' }}>📇 Your business card is attached — recipients can tap your card link directly</p>
            )}

            <div style={{ display:'flex', gap:'0.5rem' }}>
              <button onClick={copy} style={{ flex:1, padding:'0.7rem', borderRadius:'0.75rem', border:'none', cursor:'pointer', fontWeight:800, fontSize:'0.85rem', background: copied ? '#10b981' : '#8b5cf6', color:'#fff', transition:'background 0.2s' }}>
                {copied ? '✅ Copied!' : '📋 Copy'}
              </button>
              <button onClick={() => navigator.share ? navigator.share({ title:`${sticker.name} sticker`, text: shareText, url: result.link }) : copy()}
                style={{ padding:'0.7rem 1rem', borderRadius:'0.75rem', border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#fff', cursor:'pointer', fontWeight:700, fontSize:'0.85rem' }}>
                📱 Share
              </button>
            </div>
            <p style={{ textAlign:'center', fontSize:'0.7rem', color:'#334155', marginTop:'1rem' }}>Branded with StickerDrop.com</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   POST MAKER  — place stickers around the outside of a photo
════════════════════════════════════════════════════════════════════════════ */
function PostMaker({ packs }) {
  const [photo, setPhoto]         = useState(null);         // data URL
  const [placed, setPlaced]       = useState([]);           // { uid, image_url, name, emoji, x, y, size, rot }
  const [dragging, setDragging]   = useState(null);         // { uid, offX, offY }
  const [selected, setSelected]   = useState(null);         // uid
  const [activePack, setActivePack] = useState(0);
  const [bgColor, setBgColor]     = useState('#ffffff');
  const [downloading, setDownloading] = useState(false);
  const composerRef = useRef(null);
  const fileRef     = useRef(null);

  const CSIZE   = 540;  // canvas square size
  const BORDER  = 90;   // border zone width
  const SSIZE   = 82;   // sticker render size

  // 8 default snap positions in the border zone
  const snapPositions = [
    { x: 4,                    y: 4 },
    { x: CSIZE/2 - SSIZE/2,   y: 4 },
    { x: CSIZE - SSIZE - 4,   y: 4 },
    { x: CSIZE - SSIZE - 4,   y: CSIZE/2 - SSIZE/2 },
    { x: CSIZE - SSIZE - 4,   y: CSIZE - SSIZE - 4 },
    { x: CSIZE/2 - SSIZE/2,   y: CSIZE - SSIZE - 4 },
    { x: 4,                    y: CSIZE - SSIZE - 4 },
    { x: 4,                    y: CSIZE/2 - SSIZE/2 },
  ];

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setPhoto(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => setPhoto(ev.target.result);
    reader.readAsDataURL(file);
  };

  const addSticker = (s) => {
    const pos = snapPositions[placed.length % snapPositions.length];
    setPlaced(prev => [...prev, {
      uid: Date.now().toString(),
      image_url: s.image_url, name: s.name, emoji: s.emoji,
      x: pos.x, y: pos.y, size: SSIZE, rot: 0,
    }]);
  };

  const removeSticker = (uid) => {
    setPlaced(prev => prev.filter(s => s.uid !== uid));
    if (selected === uid) setSelected(null);
  };

  const rotateSticker = (uid, dir) => {
    setPlaced(prev => prev.map(s => s.uid === uid ? { ...s, rot: (s.rot + dir * 15 + 360) % 360 } : s));
  };

  const resizeSticker = (uid, delta) => {
    setPlaced(prev => prev.map(s => s.uid === uid ? { ...s, size: Math.max(40, Math.min(160, s.size + delta)) } : s));
  };

  const onMouseDown = (e, uid) => {
    e.preventDefault(); e.stopPropagation();
    setSelected(uid);
    const rect  = composerRef.current.getBoundingClientRect();
    const scale = CSIZE / rect.width;
    const stk   = placed.find(s => s.uid === uid);
    setDragging({ uid, offX: (e.clientX - rect.left) * scale - stk.x, offY: (e.clientY - rect.top) * scale - stk.y });
  };

  const onMouseMove = useCallback((e) => {
    if (!dragging) return;
    const rect  = composerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const scale = CSIZE / rect.width;
    const raw = placed.find(s => s.uid === dragging.uid);
    const sz  = raw?.size || SSIZE;
    const x = Math.max(0, Math.min(CSIZE - sz, (e.clientX - rect.left) * scale - dragging.offX));
    const y = Math.max(0, Math.min(CSIZE - sz, (e.clientY - rect.top)  * scale - dragging.offY));
    setPlaced(prev => prev.map(s => s.uid === dragging.uid ? { ...s, x, y } : s));
  }, [dragging, placed]);

  const onMouseUp = useCallback(() => setDragging(null), []);

  const onTouchStart = (e, uid) => {
    setSelected(uid);
    const t    = e.touches[0];
    const rect = composerRef.current.getBoundingClientRect();
    const scale = CSIZE / rect.width;
    const stk  = placed.find(s => s.uid === uid);
    setDragging({ uid, offX: (t.clientX - rect.left) * scale - stk.x, offY: (t.clientY - rect.top) * scale - stk.y });
  };

  const onTouchMove = useCallback((e) => {
    if (!dragging) return;
    e.preventDefault();
    const t    = e.touches[0];
    const rect = composerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const scale = CSIZE / rect.width;
    const raw = placed.find(s => s.uid === dragging.uid);
    const sz  = raw?.size || SSIZE;
    const x = Math.max(0, Math.min(CSIZE - sz, (t.clientX - rect.left) * scale - dragging.offX));
    const y = Math.max(0, Math.min(CSIZE - sz, (t.clientY - rect.top)  * scale - dragging.offY));
    setPlaced(prev => prev.map(s => s.uid === dragging.uid ? { ...s, x, y } : s));
  }, [dragging, placed]);

  const onTouchEnd = useCallback(() => setDragging(null), []);

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [onMouseMove, onMouseUp, onTouchMove, onTouchEnd]);

  const download = async () => {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width  = CSIZE;
      canvas.height = CSIZE;
      const ctx = canvas.getContext('2d');

      // Background
      if (bgColor === 'gradient') {
        const grd = ctx.createLinearGradient(0, 0, CSIZE, CSIZE);
        grd.addColorStop(0, '#8b5cf6');
        grd.addColorStop(1, '#ec4899');
        ctx.fillStyle = grd;
      } else {
        ctx.fillStyle = bgColor;
      }
      ctx.fillRect(0, 0, CSIZE, CSIZE);

      // Photo centered in the inner area
      if (photo) {
        const img = new Image();
        await new Promise(res => { img.onload = res; img.src = photo; });
        const inner = CSIZE - BORDER * 2;
        ctx.drawImage(img, BORDER, BORDER, inner, inner);
      }

      // Stickers (proxy through our server to avoid CORS)
      for (const s of placed) {
        try {
          const img   = new Image();
          const url   = `/api/img?url=${encodeURIComponent(s.image_url)}`;
          await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
          ctx.save();
          ctx.translate(s.x + s.size / 2, s.y + s.size / 2);
          ctx.rotate((s.rot * Math.PI) / 180);
          ctx.drawImage(img, -s.size / 2, -s.size / 2, s.size, s.size);
          ctx.restore();
        } catch { /* skip failed sticker */ }
      }

      // Watermark
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.textAlign = 'right';
      ctx.fillText('StickerDrop.com', CSIZE - 8, CSIZE - 8);

      const a = document.createElement('a');
      a.href     = canvas.toDataURL('image/png');
      a.download = 'stickerdrop-post.png';
      a.click();
    } catch (err) {
      alert('Download failed. Try again.');
    }
    setDownloading(false);
  };

  const currentPack = packs[activePack];
  const innerSize   = CSIZE - BORDER * 2;
  const scale       = Math.min(1, (typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 420) : 420) / CSIZE);

  return (
    <main style={{ maxWidth:'1000px', margin:'0 auto', padding:'2rem 1rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'1.5rem' }}>
        <div style={{ fontSize:'2.5rem', marginBottom:'0.4rem' }}>🖼️</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.5rem,5vw,2.25rem)', background:'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', marginBottom:'0.35rem' }}>Post Maker</h1>
        <p style={{ color:'#64748b', fontSize:'0.9rem' }}>Upload a photo · Add stickers around the border · Download and post</p>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr auto', gap:'1.25rem', alignItems:'start' }}>

        {/* LEFT — sticker picker */}
        <div style={{ minWidth:0 }}>
          {/* Pack tabs */}
          <div style={{ display:'flex', gap:'0.4rem', overflowX:'auto', paddingBottom:'0.4rem', marginBottom:'0.75rem' }}>
            {packs.map((p, i) => (
              <button key={p.id} onClick={() => setActivePack(i)} style={{
                padding:'0.35rem 0.8rem', borderRadius:'999px', border:'none', cursor:'pointer', whiteSpace:'nowrap',
                fontWeight:700, fontSize:'0.75rem', flexShrink:0, transition:'all 0.15s',
                background: activePack === i ? `linear-gradient(90deg,${p.color},${p.color}aa)` : 'rgba(255,255,255,0.06)',
                color: activePack === i ? '#fff' : '#64748b',
              }}>{p.emoji} {p.name}</button>
            ))}
          </div>

          {currentPack && (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(76px, 1fr))', gap:'0.45rem' }}>
              {currentPack.stickers.map(s => (
                <button key={s.id} onClick={() => addSticker(s)}
                  title={`Add ${s.name}`}
                  style={{ background:'#fff', border:'2px solid transparent', borderRadius:'0.65rem', overflow:'hidden', cursor:'pointer', transition:'all 0.15s', padding:0 }}
                  onMouseOver={e => e.currentTarget.style.borderColor = currentPack.color}
                  onMouseOut={e => e.currentTarget.style.borderColor = 'transparent'}>
                  <StickerImage src={s.image_url} alt={s.name} emoji={s.emoji} style={{ width:'100%', aspectRatio:'1' }} />
                </button>
              ))}
            </div>
          )}

          <p style={{ fontSize:'0.7rem', color:'#334155', marginTop:'0.75rem', textAlign:'center' }}>
            Tap a sticker to add it → then drag it where you want
          </p>

          {placed.length > 0 && (
            <div style={{ marginTop:'1.25rem', background:'rgba(255,255,255,0.04)', borderRadius:'0.9rem', padding:'0.9rem', border:'1px solid rgba(255,255,255,0.07)' }}>
              <p style={{ fontSize:'0.7rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.6rem' }}>On Canvas ({placed.length})</p>
              <div style={{ display:'flex', flexWrap:'wrap', gap:'0.4rem' }}>
                {placed.map(s => (
                  <div key={s.uid} onClick={() => setSelected(s.uid)} style={{
                    background:'#fff', borderRadius:'0.5rem', overflow:'hidden', width:'44px', cursor:'pointer',
                    border: `2px solid ${selected === s.uid ? '#8b5cf6' : 'transparent'}`, transition:'all 0.12s',
                  }}>
                    <img src={s.image_url} alt={s.name} style={{ width:'100%', aspectRatio:'1', objectFit:'cover', display:'block' }} />
                  </div>
                ))}
              </div>
              {selected && (
                <div style={{ marginTop:'0.65rem', display:'flex', gap:'0.35rem', flexWrap:'wrap' }}>
                  <button onClick={() => rotateSticker(selected, -1)} style={ctrlBtn}>↺ Rotate L</button>
                  <button onClick={() => rotateSticker(selected, 1)}  style={ctrlBtn}>↻ Rotate R</button>
                  <button onClick={() => resizeSticker(selected, 12)} style={ctrlBtn}>＋ Bigger</button>
                  <button onClick={() => resizeSticker(selected,-12)} style={ctrlBtn}>－ Smaller</button>
                  <button onClick={() => removeSticker(selected)} style={{ ...ctrlBtn, background:'rgba(239,68,68,0.15)', color:'#f87171', borderColor:'rgba(239,68,68,0.3)' }}>🗑 Remove</button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT — composition canvas */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:'0.75rem' }}>
          {/* Bg color picker */}
          <div style={{ display:'flex', gap:'0.35rem', flexWrap:'wrap', justifyContent:'center' }}>
            {BG_COLORS.map(c => (
              <button key={c.id} onClick={() => setBgColor(c.id)}
                title={c.label}
                style={{
                  width:'28px', height:'28px', borderRadius:'50%', cursor:'pointer', transition:'all 0.15s',
                  border: `2px solid ${bgColor === c.id ? '#8b5cf6' : 'transparent'}`,
                  background: c.id === 'gradient' ? 'linear-gradient(135deg,#8b5cf6,#ec4899)' : c.id,
                  boxShadow: c.id === '#ffffff' ? 'inset 0 0 0 1px rgba(0,0,0,0.15)' : 'none',
                }} />
            ))}
          </div>

          {/* Canvas area */}
          <div
            ref={composerRef}
            onClick={() => setSelected(null)}
            onDragOver={e => e.preventDefault()}
            onDrop={handleDrop}
            style={{
              position:'relative',
              width: `${CSIZE * scale}px`, height: `${CSIZE * scale}px`,
              background: bgColor === 'gradient' ? 'linear-gradient(135deg,#8b5cf6,#ec4899)' : bgColor,
              borderRadius:'0.5rem',
              boxShadow:'0 0 40px rgba(0,0,0,0.5)',
              cursor:'default', flexShrink:0,
              overflow:'hidden',
            }}>

            {/* Inner photo zone guide */}
            <div style={{
              position:'absolute',
              left: `${BORDER * scale}px`, top: `${BORDER * scale}px`,
              width: `${innerSize * scale}px`, height: `${innerSize * scale}px`,
              border:'1px dashed rgba(255,255,255,0.2)',
              pointerEvents:'none',
            }} />

            {/* Photo */}
            {photo ? (
              <img src={photo} alt="your photo"
                style={{
                  position:'absolute',
                  left: `${BORDER * scale}px`, top: `${BORDER * scale}px`,
                  width: `${innerSize * scale}px`, height: `${innerSize * scale}px`,
                  objectFit:'cover',
                  pointerEvents:'none',
                }} />
            ) : (
              <div onClick={() => fileRef.current?.click()}
                style={{
                  position:'absolute',
                  left: `${BORDER * scale}px`, top: `${BORDER * scale}px`,
                  width: `${innerSize * scale}px`, height: `${innerSize * scale}px`,
                  display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
                  background:'rgba(255,255,255,0.08)', border:'2px dashed rgba(255,255,255,0.25)',
                  cursor:'pointer', gap:'0.35rem',
                }}>
                <span style={{ fontSize:'2rem' }}>📷</span>
                <span style={{ color:'rgba(255,255,255,0.6)', fontSize:'0.78rem', fontWeight:700 }}>Tap to upload</span>
                <span style={{ color:'rgba(255,255,255,0.35)', fontSize:'0.65rem' }}>or drag & drop</span>
              </div>
            )}

            {/* Placed stickers */}
            {placed.map(s => (
              <div key={s.uid}
                onMouseDown={e => onMouseDown(e, s.uid)}
                onTouchStart={e => onTouchStart(e, s.uid)}
                style={{
                  position:'absolute',
                  left: `${s.x * scale}px`, top: `${s.y * scale}px`,
                  width: `${s.size * scale}px`, height: `${s.size * scale}px`,
                  transform: `rotate(${s.rot}deg)`,
                  cursor: dragging?.uid === s.uid ? 'grabbing' : 'grab',
                  userSelect:'none', touchAction:'none',
                  outline: selected === s.uid ? '2px solid #8b5cf6' : 'none',
                  outlineOffset:'2px',
                  borderRadius:'0.3rem',
                }}>
                <img src={s.image_url} alt={s.name} draggable={false}
                  style={{ width:'100%', height:'100%', objectFit:'contain', display:'block', pointerEvents:'none' }} />
              </div>
            ))}
          </div>

          {/* Upload + Download */}
          <div style={{ display:'flex', gap:'0.6rem', width:'100%' }}>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display:'none' }} />
            <button onClick={() => fileRef.current?.click()} style={{
              flex:1, padding:'0.65rem', borderRadius:'0.75rem', border:'1px solid rgba(255,255,255,0.1)',
              background:'rgba(255,255,255,0.06)', color:'#94a3b8', cursor:'pointer', fontWeight:700, fontSize:'0.82rem',
            }}>📷 {photo ? 'Change Photo' : 'Upload Photo'}</button>
            <button onClick={download} disabled={downloading || !photo} style={{
              flex:1, padding:'0.65rem', borderRadius:'0.75rem', border:'none', cursor:'pointer',
              fontWeight:800, fontSize:'0.85rem',
              background: (!photo || downloading) ? '#1e1e30' : 'linear-gradient(135deg,#8b5cf6,#ec4899)',
              color: (!photo || downloading) ? '#475569' : '#fff',
            }}>
              {downloading ? '⏳ Saving…' : '⬇️ Download Post'}
            </button>
          </div>
          {!photo && <p style={{ fontSize:'0.68rem', color:'#334155', textAlign:'center' }}>Upload a photo first, then add stickers around the border</p>}
        </div>
      </div>
    </main>
  );
}

const ctrlBtn = {
  padding:'0.3rem 0.7rem', borderRadius:'0.45rem', border:'1px solid rgba(255,255,255,0.1)',
  background:'rgba(255,255,255,0.06)', color:'#94a3b8', cursor:'pointer', fontSize:'0.72rem', fontWeight:700,
};

const MEMORY_STYLES = [
  { id: 'cartoon',    label: '🎨 Cartoon',    desc: 'Bold & fun' },
  { id: 'kawaii',     label: '🐱 Kawaii',     desc: 'Cute & soft' },
  { id: 'watercolor', label: '🖌️ Watercolor', desc: 'Dreamy art' },
  { id: 'anime',      label: '⛩️ Anime',      desc: 'Manga style' },
  { id: 'sketch',     label: '✏️ Sketch',     desc: 'Hand-drawn' },
  { id: 'realistic',  label: '📸 Realistic',  desc: 'Photo quality' },
];

/* ════════════════════════════════════════════════════════════════════════════
   MEMORY MAKER  — upload a photo, get a sticker
════════════════════════════════════════════════════════════════════════════ */
function MemoryMaker({ onDrop, onDownload }) {
  const [photo, setPhoto]         = useState(null);
  const [photoB64, setPhotoB64]   = useState('');
  const [caption, setCaption]     = useState('');
  const [style, setStyle]         = useState('cartoon');
  const [generating, setGenerating] = useState(false);
  const [result, setResult]       = useState(null);
  const [error, setError]         = useState('');
  const fileRef = useRef(null);

  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 800;
      const ratio = Math.min(MAX / img.width, MAX / img.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width  = Math.round(img.width  * ratio);
      canvas.height = Math.round(img.height * ratio);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setPhoto(dataUrl);
      setPhotoB64(dataUrl.split(',')[1]);
      URL.revokeObjectURL(objUrl);
      setResult(null); setError('');
    };
    img.src = objUrl;
  };

  const generate = async () => {
    if (!photoB64 || generating) return;
    setGenerating(true); setResult(null); setError('');
    try {
      const r = await fetch('/api/memory-sticker', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: photoB64, mime_type: 'image/jpeg', style, caption }),
      });
      const d = await r.json();
      if (r.status === 429) { setError(d.error); return; }
      if (!r.ok || d.error) { setError(d.error || 'Something went wrong'); return; }
      setResult(d.sticker);
    } catch { setError('Network error — try again.'); }
    finally { setGenerating(false); }
  };

  return (
    <main style={{ maxWidth:'680px', margin:'0 auto', padding:'2.5rem 1.25rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'2rem' }}>
        <div style={{ fontSize:'3.5rem', marginBottom:'0.6rem' }}>📸</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.75rem,5vw,2.5rem)', marginBottom:'0.5rem', background:'linear-gradient(90deg,#f472b6,#fb923c)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Memory Stickers</h1>
        <p style={{ color:'#64748b', fontSize:'0.92rem' }}>Upload a photo — AI turns your memory into a sticker you can share forever.</p>
        <div style={{ display:'inline-block', marginTop:'0.5rem', padding:'0.25rem 0.9rem', background:'linear-gradient(90deg,#f59e0b,#f97316)', borderRadius:'999px', fontSize:'0.68rem', fontWeight:900, color:'#fff' }}>⚡ Unlimited Plan · $3.99/mo</div>
      </div>

      <div style={{ background:'rgba(244,114,182,0.08)', border:'1px solid rgba(244,114,182,0.25)', borderRadius:'1.5rem', padding:'1.75rem' }}>
        <input ref={fileRef} type="file" accept="image/*" onChange={e => handleFile(e.target.files?.[0])} style={{ display:'none' }} />
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files?.[0]); }}
          style={{
            borderRadius:'1rem', overflow:'hidden', marginBottom:'1.25rem', cursor:'pointer',
            border: photo ? 'none' : '2px dashed rgba(244,114,182,0.4)',
            background: photo ? 'transparent' : 'rgba(244,114,182,0.05)',
            minHeight: photo ? 'auto' : '160px',
            display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:'0.5rem',
          }}>
          {photo ? (
            <div style={{ position:'relative', width:'100%' }}>
              <img src={photo} alt="Your memory" style={{ width:'100%', maxHeight:'320px', objectFit:'contain', borderRadius:'1rem', display:'block' }} />
              <div style={{ position:'absolute', bottom:'0.6rem', right:'0.6rem', background:'rgba(0,0,0,0.65)', color:'#fff', padding:'0.3rem 0.8rem', borderRadius:'999px', fontSize:'0.72rem', fontWeight:700 }}>📷 Change</div>
            </div>
          ) : (
            <>
              <span style={{ fontSize:'2.5rem' }}>📷</span>
              <span style={{ color:'#94a3b8', fontSize:'0.88rem', fontWeight:700 }}>Tap to upload your memory</span>
              <span style={{ color:'#475569', fontSize:'0.72rem' }}>or drag & drop · JPG, PNG, HEIC</span>
            </>
          )}
        </div>

        <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.5rem' }}>Caption (optional)</p>
        <input
          value={caption} onChange={e => setCaption(e.target.value)}
          placeholder="e.g. Paris trip 2026, beach day with the crew…"
          style={{ width:'100%', padding:'0.7rem 0.9rem', borderRadius:'0.75rem', border:'1px solid rgba(244,114,182,0.35)', background:'rgba(255,255,255,0.04)', color:'#fff', fontSize:'0.88rem', outline:'none', marginBottom:'1.1rem', boxSizing:'border-box' }}
        />

        <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.6rem' }}>Sticker Style</p>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'0.5rem', marginBottom:'1.25rem' }}>
          {MEMORY_STYLES.map(s => (
            <button key={s.id} onClick={() => setStyle(s.id)} style={{
              padding:'0.6rem 0.4rem', borderRadius:'0.75rem', cursor:'pointer', textAlign:'center', transition:'all 0.15s',
              border:`1px solid ${style === s.id ? '#ec4899' : 'rgba(255,255,255,0.07)'}`,
              background: style === s.id ? 'rgba(236,72,153,0.2)' : 'rgba(255,255,255,0.03)',
            }}>
              <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:700 }}>{s.label}</div>
              <div style={{ fontSize:'0.65rem', color:'#64748b', marginTop:'0.15rem' }}>{s.desc}</div>
            </button>
          ))}
        </div>

        <button onClick={generate} disabled={!photo || generating} style={{
          width:'100%', padding:'0.9rem', borderRadius:'0.9rem', border:'none',
          cursor: (!photo || generating) ? 'not-allowed' : 'pointer', fontWeight:900, fontSize:'1rem',
          background: (!photo || generating) ? '#1e1e30' : 'linear-gradient(135deg,#f472b6,#fb923c)',
          color: (!photo || generating) ? '#475569' : '#fff', transition:'all 0.15s',
        }}>
          {generating
            ? <><span className="animate-spin" style={{ display:'inline-block', marginRight:'0.5rem' }}>✨</span>Creating your memory sticker…</>
            : '✨ Turn Photo Into Sticker'}
        </button>

        {error && (
          <div style={{ marginTop:'0.9rem', background:'rgba(244,63,94,0.1)', border:'1px solid rgba(244,63,94,0.3)', borderRadius:'0.75rem', padding:'0.65rem 0.9rem' }}>
            <p style={{ color:'#fb7185', fontSize:'0.82rem', margin:0 }}>⚠️ {error}</p>
          </div>
        )}
      </div>

      {result && (
        <div className="animate-in" style={{ marginTop:'1.5rem', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(244,114,182,0.3)', borderRadius:'1.5rem', padding:'1.5rem', textAlign:'center' }}>
          <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#f9a8d4', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'1rem' }}>Your Memory Sticker ✨</p>
          <div style={{ background:'#fff', borderRadius:'1.25rem', overflow:'hidden', maxWidth:'240px', margin:'0 auto 1rem', boxShadow:'0 0 40px rgba(244,114,182,0.35)' }}>
            <img src={result.image_url} alt={result.name} style={{ width:'100%', display:'block' }} />
            <div style={{ padding:'0.65rem 1rem', display:'flex', alignItems:'center', justifyContent:'space-between', borderTop:'1px solid #f1f5f9' }}>
              <span style={{ color:'#111', fontWeight:800, fontSize:'0.88rem' }}>{result.emoji} {result.name}</span>
              <span style={{ fontSize:'0.65rem', color:'#94a3b8' }}>StickerDrop.com</span>
            </div>
          </div>
          <div style={{ display:'flex', gap:'0.6rem', maxWidth:'280px', margin:'0 auto' }}>
            <button onClick={() => onDownload(result.image_url, result.name)} style={{ flex:1, padding:'0.6rem', background:'linear-gradient(90deg,#f472b6,#fb923c)', color:'#fff', border:'none', borderRadius:'0.7rem', cursor:'pointer', fontWeight:800, fontSize:'0.85rem' }}>⬇️ Save</button>
            <button onClick={() => onDrop({ sticker: result, packId: 'memory' })} style={{ flex:1, padding:'0.6rem', background:'rgba(244,114,182,0.15)', color:'#f9a8d4', border:'1px solid rgba(244,114,182,0.3)', borderRadius:'0.7rem', cursor:'pointer', fontWeight:800, fontSize:'0.85rem' }}>💨 Drop Link</button>
          </div>
          <p style={{ marginTop:'0.75rem', fontSize:'0.7rem', color:'#334155' }}>Save it or send as a disappearing drop link</p>
        </div>
      )}
    </main>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   FREE PACKS — downloadable stickers, no account needed
════════════════════════════════════════════════════════════════════════════ */
function FreePacks({ packs, onDrop }) {
  const [downloaded, setDownloaded] = useState({});

  const FEATURED_IDS = ['boss-moves','teen-fire','celebration','love-vibes','cute-animals','flowers-nature','selfie-moods','zodiac'];
  const freebies = packs
    .filter(p => FEATURED_IDS.includes(p.id))
    .flatMap(p => [p.stickers[0], p.stickers[3]].filter(Boolean));

  const dl = (s) => {
    const a = document.createElement('a');
    a.href = s.image_url; a.download = `${s.name.replace(/\s+/g,'_')}.png`; a.target = '_blank'; a.click();
    setDownloaded(prev => ({ ...prev, [s.id]: true }));
  };

  return (
    <main style={{ maxWidth:'820px', margin:'0 auto', padding:'2.5rem 1.25rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'2rem' }}>
        <div style={{ fontSize:'3rem', marginBottom:'0.5rem' }}>🆓</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.75rem,5vw,2.5rem)', marginBottom:'0.5rem', background:'linear-gradient(90deg,#34d399,#10b981)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Free Stickers</h1>
        <p style={{ color:'#64748b', fontSize:'0.9rem', maxWidth:'400px', margin:'0 auto 0.65rem', lineHeight:1.55 }}>No account, no catch. Download any of these and share them anywhere — text, DM, story, wherever.</p>
        <div style={{ display:'inline-block', padding:'0.25rem 0.9rem', background:'rgba(52,211,153,0.1)', border:'1px solid rgba(52,211,153,0.3)', borderRadius:'999px', fontSize:'0.72rem', fontWeight:800, color:'#34d399' }}>
          ✨ Free forever · More packs added every week
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(145px, 1fr))', gap:'0.75rem', marginBottom:'2.5rem' }}>
        {freebies.map(s => (
          <div key={s.id} style={{ background:'#fff', borderRadius:'1rem', overflow:'hidden', boxShadow:'0 2px 12px rgba(0,0,0,0.15)', position:'relative' }}>
            <div style={{ position:'absolute', top:'6px', left:'6px', background:'#10b981', color:'#fff', fontSize:'0.55rem', fontWeight:900, padding:'2px 7px', borderRadius:'999px', letterSpacing:'0.05em', zIndex:5 }}>FREE</div>
            <StickerImage src={s.image_url} alt={s.name} emoji={s.emoji} style={{ width:'100%', aspectRatio:'1' }} />
            <div style={{ padding:'0.65rem' }}>
              <p style={{ color:'#111', fontWeight:800, fontSize:'0.72rem', marginBottom:'0.45rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.emoji} {s.name}</p>
              <div style={{ display:'flex', gap:'0.3rem' }}>
                <button onClick={() => dl(s)} style={{ flex:1, padding:'0.4rem', background: downloaded[s.id] ? '#10b981' : 'linear-gradient(90deg,#10b981,#34d399)', border:'none', borderRadius:'0.5rem', color:'#fff', fontWeight:800, fontSize:'0.7rem', cursor:'pointer' }}>
                  {downloaded[s.id] ? '✅ Saved' : '⬇️ Download'}
                </button>
                <button onClick={() => onDrop({ sticker: s, packId: 'free' })} title="Send as disappearing drop" style={{ padding:'0.4rem 0.55rem', background:'rgba(139,92,246,0.12)', border:'1px solid rgba(139,92,246,0.25)', borderRadius:'0.5rem', color:'#a78bfa', fontWeight:800, fontSize:'0.7rem', cursor:'pointer' }}>
                  💨
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ background:'linear-gradient(135deg,rgba(139,92,246,0.1),rgba(236,72,153,0.1))', border:'1px solid rgba(139,92,246,0.2)', borderRadius:'1.5rem', padding:'1.75rem', textAlign:'center' }}>
        <div style={{ fontSize:'2rem', marginBottom:'0.5rem' }}>✨</div>
        <h2 style={{ fontWeight:900, color:'#fff', fontSize:'1.2rem', marginBottom:'0.5rem' }}>Want ALL 200+ stickers?</h2>
        <p style={{ color:'#94a3b8', fontSize:'0.85rem', maxWidth:'380px', margin:'0 auto 1.25rem', lineHeight:1.55 }}>
          14 packs · AI custom sticker creator · Disappearing drop links · Digital business card · Post Maker
        </p>
        <button onClick={() => alert('Subscriptions launching soon! Everything is free during beta 🎉')}
          style={{ padding:'0.75rem 2rem', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', border:'none', borderRadius:'999px', color:'#fff', fontWeight:900, fontSize:'0.9rem', cursor:'pointer' }}>
          🚀 Subscribe from $0.99/month
        </button>
        <p style={{ fontSize:'0.68rem', color:'#334155', marginTop:'0.75rem' }}>⚡ Lock in early pricing during beta — free to try now</p>
      </div>
    </main>
  );
}

/* ─── HowItWorks — simple guide modal ───────────────────────────────────── */
function HowItWorks({ onClose }) {
  const [screen, setScreen] = useState(0); // 0 = stickers, 1 = biz card

  const guides = [
    {
      title: '🎨 Sending a Sticker',
      color: '#8b5cf6',
      steps: [
        { icon: '👇', title: 'Pick any sticker', body: 'Browse the packs tab and find a sticker you like.' },
        { icon: '💨', title: 'Tap the 💨 button', body: 'Choose how long it stays alive — 1 hour, 24 hours, or forever. Tap Create Drop Link.' },
        { icon: '📱', title: 'Send the link', body: 'Copy the link and paste it in any text, DM, or group chat. The person on the other end taps it and sees the sticker.' },
      ],
      tip: 'Set it to "Poof" and the sticker vanishes the second they open it — great for a surprise.',
    },
    {
      title: '💼 Your Business Card',
      color: '#10b981',
      steps: [
        { icon: '✏️', title: 'Fill in your info', body: 'Tap the 💼 tab. Add your name, phone, email, and your payment links (Cash App, Venmo, etc.).' },
        { icon: '✨', title: 'Generate your card', body: 'Tap Generate. You get a link like stickerdrop.com/card/yourname — share it anywhere.' },
        { icon: '🔄', title: 'Set to Always attach', body: 'Choose "Always" at the top of the 💼 tab. Now every sticker drop you send automatically includes your card link — one tap and they can pay you or save your contact.' },
      ],
      tip: 'Paste your card link at the bottom of every invoice. Clients tap once and pay directly.',
    },
  ];

  const g = guides[screen];

  return (
    <div style={{ position:'fixed', inset:0, zIndex:9800, display:'flex', alignItems:'flex-end', justifyContent:'center', background:'rgba(0,0,0,0.7)' }} onClick={onClose}>
      <div style={{ width:'100%', maxWidth:'520px', background:'#0d0d1a', borderRadius:'2rem 2rem 0 0', padding:'0', border:'1px solid rgba(255,255,255,0.08)', maxHeight:'88vh', display:'flex', flexDirection:'column' }} onClick={e => e.stopPropagation()}>

        {/* Drag handle */}
        <div style={{ padding:'1rem 0 0', display:'flex', justifyContent:'center' }}>
          <div style={{ width:'40px', height:'4px', borderRadius:'99px', background:'rgba(255,255,255,0.15)' }} />
        </div>

        {/* Tab switcher */}
        <div style={{ display:'flex', gap:'0.4rem', padding:'1rem 1.5rem 0' }}>
          {guides.map((g, i) => (
            <button key={i} onClick={() => setScreen(i)} style={{ flex:1, padding:'0.6rem', borderRadius:'0.8rem', border:`1px solid ${screen===i ? g.color+'88' : 'rgba(255,255,255,0.08)'}`, background: screen===i ? g.color+'18' : 'rgba(255,255,255,0.03)', color: screen===i ? '#fff' : '#64748b', fontWeight:800, fontSize:'0.85rem', cursor:'pointer' }}>
              {g.title}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ padding:'1.5rem', overflowY:'auto', flex:1 }}>
          <div style={{ display:'flex', flexDirection:'column', gap:'1rem', marginBottom:'1.25rem' }}>
            {g.steps.map((s, i) => (
              <div key={i} style={{ display:'flex', gap:'1rem', alignItems:'flex-start', padding:'1rem', background:'rgba(255,255,255,0.03)', borderRadius:'1rem', border:'1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ width:'42px', height:'42px', borderRadius:'0.75rem', background:`${g.color}22`, border:`1px solid ${g.color}44`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}>
                  {s.icon}
                </div>
                <div>
                  <div style={{ display:'flex', alignItems:'center', gap:'0.5rem', marginBottom:'0.25rem' }}>
                    <span style={{ width:'20px', height:'20px', borderRadius:'50%', background:g.color, color:'#fff', fontWeight:900, fontSize:'0.7rem', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{i+1}</span>
                    <p style={{ color:'#fff', fontWeight:800, fontSize:'0.9rem', margin:0 }}>{s.title}</p>
                  </div>
                  <p style={{ color:'#94a3b8', fontSize:'0.83rem', lineHeight:1.55, margin:0 }}>{s.body}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Pro tip */}
          <div style={{ background:`${g.color}12`, border:`1px solid ${g.color}33`, borderRadius:'0.9rem', padding:'0.85rem 1rem' }}>
            <p style={{ color: g.color === '#8b5cf6' ? '#c4b5fd' : '#34d399', fontWeight:800, fontSize:'0.78rem', margin:'0 0 0.25rem' }}>💡 Pro tip</p>
            <p style={{ color:'#94a3b8', fontSize:'0.82rem', lineHeight:1.5, margin:0 }}>{g.tip}</p>
          </div>
        </div>

        <div style={{ padding:'0 1.5rem 2rem' }}>
          {screen === 0 ? (
            <button onClick={() => setScreen(1)} style={{ width:'100%', padding:'0.85rem', borderRadius:'1rem', border:'none', cursor:'pointer', fontWeight:900, fontSize:'0.95rem', background:'linear-gradient(135deg,#10b981,#8b5cf6)', color:'#fff' }}>
              Next: Business Card →
            </button>
          ) : (
            <button onClick={onClose} style={{ width:'100%', padding:'0.85rem', borderRadius:'1rem', border:'none', cursor:'pointer', fontWeight:900, fontSize:'0.95rem', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', color:'#fff' }}>
              Got it — let's go! 🚀
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── NoteModal — bottom-sheet for writing / reading sticker notes ──────── */
function NoteModal({ sticker, packName, existing, onSave, onClose }) {
  const [text, setText] = useState(existing || '');
  const readOnly = !onSave;
  return (
    <div style={{ position:'fixed', inset:0, zIndex:9500, display:'flex', alignItems:'flex-end', justifyContent:'center', background:'rgba(0,0,0,0.65)' }} onClick={onClose}>
      <div style={{ width:'100%', maxWidth:'500px', background:'#0d0d1a', borderRadius:'1.75rem 1.75rem 0 0', padding:'1.5rem 1.5rem 2rem', border:'1px solid rgba(255,255,255,0.09)' }} onClick={e => e.stopPropagation()}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1rem' }}>
          <h3 style={{ color:'#fff', fontWeight:900, fontSize:'1rem' }}>📝 {existing && !onSave ? 'Sticker Note' : existing ? 'Edit Note' : 'Add Note'}</h3>
          <button onClick={onClose} style={{ background:'none', border:'none', color:'#64748b', fontSize:'1.3rem', cursor:'pointer', lineHeight:1 }}>✕</button>
        </div>
        {sticker && (
          <div style={{ display:'flex', alignItems:'center', gap:'0.75rem', marginBottom:'1rem', padding:'0.65rem', background:'rgba(255,255,255,0.04)', borderRadius:'0.85rem' }}>
            <div style={{ width:'46px', height:'46px', background:'#fff', borderRadius:'0.5rem', overflow:'hidden', flexShrink:0 }}>
              <img src={sticker.image_url} alt={sticker.name} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
            </div>
            <div>
              <p style={{ color:'#fff', fontWeight:800, fontSize:'0.85rem' }}>{sticker.emoji} {sticker.name}</p>
              <p style={{ color:'#64748b', fontSize:'0.7rem' }}>{packName}</p>
            </div>
          </div>
        )}
        <textarea value={text} onChange={e => setText(e.target.value)} readOnly={readOnly}
          placeholder="Write your note — a memory, inside joke, or message 💬"
          style={{ width:'100%', minHeight:'110px', padding:'0.9rem', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'0.85rem', color: readOnly ? '#c4b5fd' : '#fff', fontSize:'0.9rem', resize:'vertical', outline:'none', boxSizing:'border-box', fontFamily:'inherit', lineHeight:1.55 }}
          autoFocus={!readOnly}
        />
        <div style={{ display:'flex', gap:'0.5rem', marginTop:'0.75rem' }}>
          {onSave ? (
            <>
              <button onClick={() => { onSave(text.trim()); onClose(); }} style={{ flex:1, padding:'0.75rem', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', border:'none', borderRadius:'0.85rem', color:'#fff', fontWeight:900, fontSize:'0.9rem', cursor:'pointer' }}>
                Save Note
              </button>
              {existing && (
                <button onClick={() => { onSave(''); onClose(); }} style={{ padding:'0.75rem 1.1rem', background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:'0.85rem', color:'#f87171', fontWeight:700, fontSize:'0.85rem', cursor:'pointer' }}>
                  Delete
                </button>
              )}
            </>
          ) : (
            <button onClick={() => { onSave && onSave(text); onClose(); }} style={{ flex:1, padding:'0.75rem', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'0.85rem', color:'#94a3b8', fontWeight:700, fontSize:'0.9rem', cursor:'pointer' }}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── ShareButtons — every social platform, used in biz card ────────────── */
function ShareButtons({ url, name, invoiceFooter }) {
  const [copied, setCopied] = useState('');
  const [tab, setTab]       = useState('share'); // 'share' | 'comments' | 'qr'
  const copyText = (key, text) => {
    navigator.clipboard?.writeText(text || url);
    setCopied(key);
    setTimeout(() => setCopied(''), 3000);
  };
  const msg = `Hey! Check out my digital business card 👇\n${url}`;
  const enc = (s) => encodeURIComponent(s);

  const direct = [
    { key:'sms',      icon:'💬', label:'Text/iMessage', href:`sms:?&body=${enc(msg)}`,                                                                             bg:'rgba(16,185,129,0.14)', bd:'rgba(16,185,129,0.3)',  tc:'#34d399' },
    { key:'email',    icon:'📧', label:'Email',          href:`mailto:?subject=${enc(`${name} — Digital Business Card`)}&body=${enc(msg + (invoiceFooter ? '\n\n'+invoiceFooter : ''))}`, bg:'rgba(99,102,241,0.14)', bd:'rgba(99,102,241,0.3)',  tc:'#a5b4fc' },
    { key:'whatsapp', icon:'🟢', label:'WhatsApp',        href:`https://wa.me/?text=${enc(msg)}`,                                                                    bg:'rgba(37,211,102,0.12)', bd:'rgba(37,211,102,0.3)', tc:'#4ade80' },
    { key:'facebook', icon:'👍', label:'Facebook Post',  href:`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,                                           bg:'rgba(24,119,242,0.14)', bd:'rgba(24,119,242,0.3)',  tc:'#60a5fa' },
    { key:'twitter',  icon:'🐦', label:'X / Twitter',    href:`https://twitter.com/intent/tweet?text=${enc(`Check out ${name}'s digital business card!`)}&url=${enc(url)}`, bg:'rgba(29,155,240,0.12)', bd:'rgba(29,155,240,0.3)', tc:'#38bdf8' },
    { key:'telegram', icon:'✈️', label:'Telegram',        href:`https://t.me/share/url?url=${enc(url)}&text=${enc(`Check out my digital business card!`)}`,          bg:'rgba(0,136,204,0.14)',   bd:'rgba(0,136,204,0.3)',   tc:'#38bdf8' },
    { key:'linkedin', icon:'💼', label:'LinkedIn',        href:`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`,                                    bg:'rgba(0,119,181,0.14)',   bd:'rgba(0,119,181,0.3)',   tc:'#60a5fa' },
    { key:'threads',  icon:'🧵', label:'Threads',         href:`https://www.threads.net/intent/post?text=${enc(`${name} — Digital Business Card\n${url}`)}`,         bg:'rgba(255,255,255,0.05)', bd:'rgba(255,255,255,0.12)',tc:'#e2e8f0' },
    { key:'reddit',   icon:'🔴', label:'Reddit',          href:`https://reddit.com/submit?url=${enc(url)}&title=${enc(`${name} — Digital Business Card`)}`,          bg:'rgba(255,69,0,0.12)',    bd:'rgba(255,69,0,0.3)',    tc:'#fb923c' },
    { key:'pinterest',icon:'📌', label:'Pinterest',       href:`https://pinterest.com/pin/create/button/?url=${enc(url)}&description=${enc(`${name} — Digital Business Card`)}`, bg:'rgba(189,8,28,0.12)', bd:'rgba(189,8,28,0.3)', tc:'#f87171' },
  ];
  const copyOnly = [
    { key:'messenger', icon:'💬', label:'Messenger',        bg:'rgba(0,132,255,0.12)',   bd:'rgba(0,132,255,0.3)',   tc:'#60a5fa' },
    { key:'instagram', icon:'📷', label:'Instagram DM',     bg:'rgba(225,48,108,0.12)',  bd:'rgba(225,48,108,0.3)',  tc:'#f472b6' },
    { key:'ig-story',  icon:'🌀', label:'IG Story Link',    bg:'rgba(225,48,108,0.08)',  bd:'rgba(225,48,108,0.2)',  tc:'#fb923c' },
    { key:'tiktok',    icon:'🎵', label:'TikTok Bio/DM',    bg:'rgba(0,0,0,0.35)',       bd:'rgba(255,255,255,0.15)',tc:'#e2e8f0' },
    { key:'snapchat',  icon:'👻', label:'Snapchat',         bg:'rgba(255,252,0,0.08)',   bd:'rgba(255,252,0,0.22)',  tc:'#fde047' },
    { key:'nextdoor',  icon:'🏘️', label:'Nextdoor',         bg:'rgba(82,184,101,0.12)',  bd:'rgba(82,184,101,0.3)',  tc:'#4ade80' },
    { key:'discord',   icon:'🎮', label:'Discord',          bg:'rgba(88,101,242,0.14)',  bd:'rgba(88,101,242,0.3)',  tc:'#a5b4fc' },
    { key:'signal',    icon:'🔒', label:'Signal',           bg:'rgba(59,183,126,0.12)',  bd:'rgba(59,183,126,0.3)',  tc:'#34d399' },
    { key:'google-biz',icon:'⭐', label:'Google Business',  bg:'rgba(251,188,4,0.1)',    bd:'rgba(251,188,4,0.3)',   tc:'#fbbf24' },
    { key:'yelp',      icon:'🍽️', label:'Yelp Profile',     bg:'rgba(196,18,0,0.1)',     bd:'rgba(196,18,0,0.3)',    tc:'#f87171' },
  ];

  const commentTemplates = [
    { key:'generic',    icon:'📋', label:'All-purpose', text:`Hi! I'd love to help — here's my digital business card with everything you need:\n👉 ${url}` },
    { key:'fb-group',   icon:'👥', label:'Facebook Group', text:`Hey neighbors! If anyone needs help, feel free to reach out. Here's my info 👇\n📲 ${url}\n(tap the link — no app needed!)` },
    { key:'nextdoor',   icon:'🏘️', label:'Nextdoor Post', text:`Hi! I'm local and would love to help. All my contact info is right here:\n${url}\nJust tap the link — you'll have my number, email, and socials instantly.` },
    { key:'quote-req',  icon:'💰', label:'Quote Request Reply', text:`Thanks for reaching out! Here's my business card with all my contact info:\n${url}\nI'll follow up with a quote shortly — feel free to text or call me directly from the card!` },
    { key:'reddit',     icon:'🔴', label:'Reddit Reply', text:`Happy to help — here's my digital business card if you want to reach out directly:\n${url}` },
    { key:'craigslist', icon:'📰', label:'Craigslist / Classifieds', text:`Interested! Here's my digital business card so you have all my contact info:\n${url}` },
    { key:'youtube',    icon:'▶️', label:'YouTube Comment', text:`Great video! If anyone needs help with this, feel free to reach out — my info is here: ${url}` },
    { key:'yelp-rep',   icon:'🍽️', label:'Yelp Review Reply', text:`Thank you so much! You can always reach us here: ${url}` },
    { key:'google-rep', icon:'⭐', label:'Google Review Reply', text:`Thanks for the kind words! You can find all our contact info here anytime: ${url}` },
    { key:'email-sig',  icon:'📧', label:'Email Signature', text:`${name}\n📲 Digital Business Card: ${url}${invoiceFooter ? '\n\n'+invoiceFooter : ''}` },
  ];

  const btnBase = { display:'flex', alignItems:'center', justifyContent:'center', gap:'0.35rem', padding:'0.58rem 0.4rem', borderRadius:'0.75rem', fontWeight:800, fontSize:'0.77rem', textDecoration:'none', cursor:'pointer' };
  const tabStyle = (t) => ({ flex:1, padding:'0.5rem', borderRadius:'0.65rem', border:'none', fontWeight:800, fontSize:'0.75rem', cursor:'pointer', background: tab===t ? 'rgba(124,58,237,0.35)' : 'transparent', color: tab===t ? '#c4b5fd' : '#64748b' });

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=12&color=ffffff&bgcolor=08080f&data=${enc(url)}`;

  return (
    <div>
      {/* Tab bar */}
      <div style={{ display:'flex', gap:'0.3rem', background:'rgba(255,255,255,0.04)', borderRadius:'0.85rem', padding:'0.3rem', marginBottom:'0.85rem' }}>
        <button onClick={() => setTab('share')}    style={tabStyle('share')}>📤 Share</button>
        <button onClick={() => setTab('comments')} style={tabStyle('comments')}>💬 Comments</button>
        <button onClick={() => setTab('qr')}       style={tabStyle('qr')}>📷 QR Code</button>
      </div>

      {tab === 'share' && (
        <div>
          {/* Native share — mobile only */}
          {typeof navigator !== 'undefined' && navigator.share && (
            <button onClick={() => navigator.share({ title:`${name} — Digital Business Card`, text:`Check out my digital business card!`, url }).catch(()=>{})}
              style={{ width:'100%', padding:'0.75rem', borderRadius:'0.85rem', border:'none', cursor:'pointer', fontWeight:900, fontSize:'0.92rem', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', color:'#fff', marginBottom:'0.5rem' }}>
              📱 Share via Any App (Text · DM · Everywhere)
            </button>
          )}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.42rem' }}>
            {direct.map(p => (
              <a key={p.key} href={p.href} target={p.key === 'sms' || p.key === 'email' ? undefined : '_blank'} rel="noreferrer"
                style={{ ...btnBase, background:p.bg, border:`1px solid ${p.bd}`, color:p.tc }}>
                {p.icon} {p.label}
              </a>
            ))}
            {copyOnly.map(p => (
              <button key={p.key} onClick={() => copyText(p.key)}
                style={{ ...btnBase, background: copied===p.key ? 'rgba(16,185,129,0.2)' : p.bg, border:`1px solid ${copied===p.key ? 'rgba(16,185,129,0.5)' : p.bd}`, color: copied===p.key ? '#34d399' : p.tc }}>
                {copied === p.key ? `✅ Copied!` : `${p.icon} ${p.label}`}
              </button>
            ))}
          </div>
          {copied && copyOnly.find(p=>p.key===copied) && (
            <p style={{ fontSize:'0.7rem', color:'#34d399', marginTop:'0.45rem', textAlign:'center' }}>
              ✅ Link copied — open {copyOnly.find(p=>p.key===copied).label} and paste it in!
            </p>
          )}
        </div>
      )}

      {tab === 'comments' && (
        <div style={{ display:'flex', flexDirection:'column', gap:'0.55rem' }}>
          <p style={{ fontSize:'0.7rem', color:'#64748b', marginBottom:'0.2rem', lineHeight:1.45 }}>
            Tap any template below to copy it — then paste straight into a comment, group post, or reply.
          </p>
          {commentTemplates.map(t => (
            <div key={t.key} style={{ background:'rgba(255,255,255,0.04)', border:`1px solid ${copied===t.key ? 'rgba(16,185,129,0.5)' : 'rgba(255,255,255,0.08)'}`, borderRadius:'0.85rem', padding:'0.75rem' }}>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'0.4rem' }}>
                <span style={{ fontWeight:800, fontSize:'0.75rem', color:'#94a3b8' }}>{t.icon} {t.label}</span>
                <button onClick={() => copyText(t.key, t.text)} style={{ padding:'0.3rem 0.75rem', borderRadius:'999px', border:'none', background: copied===t.key ? '#10b981' : 'rgba(124,58,237,0.3)', color: copied===t.key ? '#fff' : '#c4b5fd', fontWeight:800, fontSize:'0.7rem', cursor:'pointer' }}>
                  {copied===t.key ? '✅ Copied!' : '📋 Copy'}
                </button>
              </div>
              <pre style={{ fontSize:'0.72rem', color:'#64748b', whiteSpace:'pre-wrap', margin:0, fontFamily:'inherit', lineHeight:1.5 }}>{t.text}</pre>
            </div>
          ))}
        </div>
      )}

      {tab === 'qr' && (
        <div style={{ textAlign:'center' }}>
          {/* Primary action — mobile friendly */}
          <button onClick={() => copyText('qr-link', url)} style={{ width:'100%', padding:'0.75rem', borderRadius:'0.9rem', border:'none', cursor:'pointer', fontWeight:900, fontSize:'0.92rem', background:'linear-gradient(135deg,#7c3aed,#ec4899)', color:'#fff', marginBottom:'1rem' }}>
            {copied==='qr-link' ? '✅ Link Copied!' : '📋 Copy Card Link'}
          </button>
          <p style={{ fontSize:'0.72rem', color:'#64748b', marginBottom:'0.75rem' }}>
            On your phone? Tap above to copy the link and paste it anywhere.<br />
            The QR below is for others to scan — <strong style={{ color:'#94a3b8' }}>print it, screenshot it, or put it on your truck.</strong>
          </p>
          <div style={{ display:'inline-block', background:'#08080f', borderRadius:'1rem', padding:'0.75rem', border:'1px solid rgba(255,255,255,0.1)', marginBottom:'0.75rem' }}>
            <img src={qrUrl} alt="QR code for your digital business card" style={{ width:'180px', height:'180px', display:'block', borderRadius:'0.5rem' }} />
          </div>
          <div style={{ display:'flex', gap:'0.4rem' }}>
            <a href={qrUrl} download="business-card-qr.png" target="_blank" rel="noreferrer"
              style={{ flex:1, padding:'0.6rem', borderRadius:'0.75rem', border:'1px solid rgba(16,185,129,0.3)', background:'rgba(16,185,129,0.1)', color:'#34d399', fontWeight:800, fontSize:'0.78rem', textDecoration:'none', display:'flex', alignItems:'center', justifyContent:'center' }}>
              💾 Save QR Image
            </a>
          </div>
          <p style={{ fontSize:'0.68rem', color:'#334155', marginTop:'0.6rem' }}>Print on invoices · truck decal · job signs · Instagram posts</p>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   AGE GATE MODAL  — shown before No Filter pack
════════════════════════════════════════════════════════════════════════════ */
const ageSelectStyle = {
  padding:'0.6rem 0.4rem', borderRadius:'0.65rem', border:'1px solid rgba(255,255,255,0.15)',
  background:'rgba(20,10,30,0.9)', color:'#fff', fontSize:'0.85rem', cursor:'pointer',
  outline:'none', width:'100%',
};

function AgeGateModal({ onVerified, onClose }) {
  const [month, setMonth] = useState('');
  const [day,   setDay]   = useState('');
  const [year,  setYear]  = useState('');
  const [error, setError] = useState('');

  const verify = () => {
    if (!month || !day || !year) { setError('Please fill in your full birthday.'); return; }
    const dob   = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    if (age >= 18) {
      localStorage.setItem('sd_age_ok', '1');
      onVerified();
    } else {
      setError('You must be 18 or older to view this content.');
    }
  };

  const curYear = new Date().getFullYear();
  const years   = Array.from({ length: 100 }, (_, i) => curYear - i);
  const months  = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.92)', backdropFilter:'blur(14px)', zIndex:9999, display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem' }}>
      <div style={{ background:'#0d0d1a', border:'1px solid rgba(220,38,38,0.5)', borderRadius:'1.5rem', padding:'2rem', width:'100%', maxWidth:'400px', textAlign:'center', boxShadow:'0 0 60px rgba(220,38,38,0.2)' }}>
        <div style={{ fontSize:'3.5rem', marginBottom:'0.75rem' }}>🔞</div>
        <h2 style={{ color:'#fff', fontWeight:900, fontSize:'1.5rem', marginBottom:'0.4rem' }}>Adults Only</h2>
        <p style={{ color:'#94a3b8', fontSize:'0.87rem', marginBottom:'1.5rem', lineHeight:1.55 }}>
          The <strong style={{ color:'#f87171' }}>No Filter</strong> pack contains explicit adult content.<br />
          You must be <strong style={{ color:'#fff' }}>18 or older</strong> to view it.
        </p>

        <p style={{ fontSize:'0.7rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.65rem' }}>Enter Your Birthday</p>
        <div style={{ display:'grid', gridTemplateColumns:'1.4fr 0.8fr 1.2fr', gap:'0.45rem', marginBottom:'1rem' }}>
          <select value={month} onChange={e => setMonth(e.target.value)} style={ageSelectStyle}>
            <option value=''>Month</option>
            {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
          <select value={day} onChange={e => setDay(e.target.value)} style={ageSelectStyle}>
            <option value=''>Day</option>
            {Array.from({ length: 31 }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={year} onChange={e => setYear(e.target.value)} style={ageSelectStyle}>
            <option value=''>Year</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>

        {error && <p style={{ color:'#f87171', fontSize:'0.82rem', marginBottom:'0.75rem' }}>{error}</p>}

        <button onClick={verify} style={{ width:'100%', padding:'0.85rem', borderRadius:'0.9rem', border:'none', cursor:'pointer', fontWeight:900, fontSize:'0.95rem', background:'linear-gradient(135deg,#dc2626,#7f1d1d)', color:'#fff', marginBottom:'0.75rem' }}>
          ✅ I Am 18 or Older — Continue
        </button>
        <button onClick={onClose} style={{ background:'none', border:'none', color:'#475569', cursor:'pointer', fontSize:'0.82rem' }}>
          ← Go Back
        </button>
        <p style={{ fontSize:'0.62rem', color:'#1e293b', marginTop:'1rem', lineHeight:1.5 }}>
          By continuing you confirm you are of legal age to view adult content in your region.
        </p>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   QR SCANNER MODAL  — camera mode + screenshot/photo mode
   Solves: can't scan a QR code that's ON your own phone screen.
   Screenshot it → come here → tap "From Screenshot" → done.
════════════════════════════════════════════════════════════════════════════ */
function QRScannerModal({ onClose }) {
  const videoRef    = useRef(null);
  const streamRef   = useRef(null);
  const rafRef      = useRef(null);
  const pausedRef   = useRef(false);
  const detectorRef = useRef(null);
  const fileRef     = useRef(null);

  const [mode, setMode]     = useState('choose');  // choose | camera | photo
  const [status, setStatus] = useState('idle');     // idle|starting|scanning|reading|result|noresult|error|unsupported
  const [result, setResult] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);

  const supported = 'BarcodeDetector' in window;

  // ── camera scanning loop ──────────────────────────────────────────────────
  const runLoop = useCallback(() => {
    const loop = async () => {
      if (pausedRef.current) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && detectorRef.current) {
        try {
          const codes = await detectorRef.current.detect(video);
          if (codes.length > 0 && !pausedRef.current) {
            pausedRef.current = true;
            setResult(codes[0].rawValue);
            setStatus('result');
            return;
          }
        } catch {}
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  // ── start camera ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (mode !== 'camera') return;
    if (!supported) { setStatus('unsupported'); return; }

    detectorRef.current = new BarcodeDetector({ formats: ['qr_code'] });
    setStatus('starting');
    pausedRef.current = false;

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(stream => {
        streamRef.current = stream;
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        v.onloadedmetadata = () => {
          v.play()
            .then(() => { setStatus('scanning'); runLoop(); })
            .catch(() => setStatus('error'));
        };
      })
      .catch(() => setStatus('error'));

    return () => {
      pausedRef.current = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, [mode, runLoop, supported]);

  // ── scan from image file ──────────────────────────────────────────────────
  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewSrc(URL.createObjectURL(file));
    setStatus('reading');
    setResult(null);

    if (!supported) { setStatus('unsupported'); return; }
    if (!detectorRef.current) detectorRef.current = new BarcodeDetector({ formats: ['qr_code'] });

    try {
      const bitmap = await createImageBitmap(file);
      const codes  = await detectorRef.current.detect(bitmap);
      if (codes.length > 0) {
        setResult(codes[0].rawValue);
        setStatus('result');
      } else {
        setStatus('noresult');
      }
    } catch {
      setStatus('noresult');
    }
  };

  const close = () => {
    pausedRef.current = true;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    onClose();
  };

  const reset = () => {
    pausedRef.current = true;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    setMode('choose');
    setStatus('idle');
    setResult(null);
    setPreviewSrc(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const isStickerDrop = result && (result.includes('sticker-drop.onrender.com') || result.includes('stickerdrop.com') || result.includes('localhost'));
  const isURL = result && /^https?:\/\//i.test(result);

  const cornerStyle = (corner) => {
    const base = { position:'absolute', width:28, height:28, border:'3px solid #7c3aed' };
    if (corner === 'tl') return { ...base, top:14, left:14, borderRight:'none', borderBottom:'none', borderRadius:'4px 0 0 0' };
    if (corner === 'tr') return { ...base, top:14, right:14, borderLeft:'none', borderBottom:'none', borderRadius:'0 4px 0 0' };
    if (corner === 'bl') return { ...base, bottom:14, left:14, borderRight:'none', borderTop:'none', borderRadius:'0 0 0 4px' };
    return { ...base, bottom:14, right:14, borderLeft:'none', borderTop:'none', borderRadius:'0 0 4px 0' };
  };

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.94)', backdropFilter:'blur(14px)', zIndex:400, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'1.25rem' }}>
      <div style={{ width:'100%', maxWidth:'380px' }}>

        {/* Header */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.1rem' }}>
          <div>
            <h2 style={{ fontWeight:900, color:'#fff', fontSize:'1.15rem', margin:0 }}>📷 QR Scanner</h2>
            <p style={{ color:'#475569', fontSize:'0.7rem', margin:0 }}>No app. Never leaves this page.</p>
          </div>
          <button onClick={close} style={{ background:'rgba(255,255,255,0.08)', border:'none', color:'#fff', width:'2.1rem', height:'2.1rem', borderRadius:'50%', cursor:'pointer', fontSize:'1.1rem', display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
        </div>

        {/* ── Mode chooser ── */}
        {mode === 'choose' && (
          <div style={{ display:'flex', flexDirection:'column', gap:'0.75rem' }}>
            {/* Screenshot / photo mode — the big feature */}
            <button onClick={() => { setMode('photo'); setStatus('idle'); }} style={{ padding:'1.25rem', borderRadius:'1.25rem', border:'2px solid rgba(124,58,237,0.5)', background:'rgba(124,58,237,0.12)', cursor:'pointer', textAlign:'left', display:'flex', gap:'1rem', alignItems:'center' }}>
              <span style={{ fontSize:'2.25rem', flexShrink:0 }}>🖼️</span>
              <div>
                <div style={{ fontWeight:900, color:'#fff', fontSize:'0.97rem', marginBottom:'0.2rem' }}>From Screenshot</div>
                <div style={{ color:'#94a3b8', fontSize:'0.76rem', lineHeight:1.45 }}>
                  See a QR code on your screen but can't scan it?<br />
                  <strong style={{ color:'#c4b5fd' }}>Screenshot it → come back here → tap this.</strong>
                </div>
              </div>
            </button>

            {/* Camera mode */}
            <button onClick={() => setMode('camera')} style={{ padding:'1rem', borderRadius:'1.25rem', border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.04)', cursor:'pointer', textAlign:'left', display:'flex', gap:'1rem', alignItems:'center' }}>
              <span style={{ fontSize:'2rem', flexShrink:0 }}>📷</span>
              <div>
                <div style={{ fontWeight:800, color:'#fff', fontSize:'0.9rem', marginBottom:'0.15rem' }}>Point Camera at QR Code</div>
                <div style={{ color:'#64748b', fontSize:'0.74rem' }}>For physical QR codes — signs, flyers, business cards, menus</div>
              </div>
            </button>

            <p style={{ textAlign:'center', fontSize:'0.68rem', color:'#334155', marginTop:'0.25rem' }}>
              Works in Chrome &amp; Safari 17+ · No install · Stays in this page
            </p>
          </div>
        )}

        {/* ── Photo / screenshot mode ── */}
        {mode === 'photo' && status === 'idle' && (
          <div style={{ textAlign:'center' }}>
            <div style={{ background:'rgba(124,58,237,0.08)', border:'2px dashed rgba(124,58,237,0.4)', borderRadius:'1.25rem', padding:'2rem 1rem', marginBottom:'1rem', cursor:'pointer' }}
              onClick={() => fileRef.current?.click()}>
              <div style={{ fontSize:'3rem', marginBottom:'0.6rem' }}>🖼️</div>
              <p style={{ color:'#c4b5fd', fontWeight:800, fontSize:'0.92rem', marginBottom:'0.3rem' }}>Tap to choose your screenshot</p>
              <p style={{ color:'#475569', fontSize:'0.75rem', lineHeight:1.5 }}>
                Take a screenshot of the QR code first,<br />then pick it from your camera roll here.
              </p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display:'none' }} />
            <button onClick={() => fileRef.current?.click()} style={{ width:'100%', padding:'0.8rem', borderRadius:'0.9rem', border:'none', background:'linear-gradient(135deg,#7c3aed,#ec4899)', color:'#fff', fontWeight:900, fontSize:'0.92rem', cursor:'pointer', marginBottom:'0.6rem' }}>
              📂 Choose Screenshot
            </button>
            <button onClick={reset} style={{ width:'100%', padding:'0.6rem', borderRadius:'0.75rem', background:'transparent', border:'1px solid rgba(255,255,255,0.08)', color:'#475569', fontWeight:700, fontSize:'0.8rem', cursor:'pointer' }}>← Back</button>
          </div>
        )}

        {mode === 'photo' && status === 'reading' && (
          <div style={{ textAlign:'center', padding:'2rem 0' }}>
            {previewSrc && <img src={previewSrc} alt="screenshot" style={{ maxWidth:'100%', maxHeight:'220px', objectFit:'contain', borderRadius:'0.75rem', marginBottom:'1rem' }} />}
            <div className="animate-spin" style={{ fontSize:'2.5rem', marginBottom:'0.75rem' }}>🔍</div>
            <p style={{ color:'#c4b5fd', fontWeight:700 }}>Reading QR code…</p>
          </div>
        )}

        {mode === 'photo' && status === 'noresult' && (
          <div style={{ background:'rgba(245,158,11,0.1)', border:'1px solid rgba(245,158,11,0.3)', borderRadius:'1.25rem', padding:'1.5rem', textAlign:'center' }}>
            {previewSrc && <img src={previewSrc} alt="screenshot" style={{ maxWidth:'100%', maxHeight:'160px', objectFit:'contain', borderRadius:'0.75rem', marginBottom:'0.75rem', opacity:0.6 }} />}
            <div style={{ fontSize:'2.5rem', marginBottom:'0.5rem' }}>🤔</div>
            <p style={{ color:'#fbbf24', fontWeight:800, fontSize:'0.9rem', marginBottom:'0.4rem' }}>No QR code found in that image</p>
            <p style={{ color:'#64748b', fontSize:'0.76rem', marginBottom:'1rem', lineHeight:1.5 }}>Make sure the QR code is clear and fully visible in the screenshot. Try cropping closer to just the QR code.</p>
            <button onClick={() => { setStatus('idle'); setPreviewSrc(null); if (fileRef.current) fileRef.current.value = ''; }} style={{ width:'100%', padding:'0.7rem', borderRadius:'0.85rem', border:'none', background:'linear-gradient(135deg,#7c3aed,#ec4899)', color:'#fff', fontWeight:900, fontSize:'0.88rem', cursor:'pointer', marginBottom:'0.5rem' }}>
              Try Another Screenshot
            </button>
            <button onClick={reset} style={{ width:'100%', padding:'0.55rem', borderRadius:'0.75rem', background:'transparent', border:'1px solid rgba(255,255,255,0.08)', color:'#475569', fontWeight:700, fontSize:'0.78rem', cursor:'pointer' }}>← Back</button>
          </div>
        )}

        {/* ── Camera mode ── */}
        {mode === 'camera' && (status === 'starting' || status === 'scanning') && (
          <div>
            <div style={{ position:'relative', borderRadius:'1.25rem', overflow:'hidden', background:'#000', aspectRatio:'1', marginBottom:'0.75rem' }}>
              <video ref={videoRef} autoPlay playsInline muted style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
              <div style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
                <div style={cornerStyle('tl')} /><div style={cornerStyle('tr')} />
                <div style={cornerStyle('bl')} /><div style={cornerStyle('br')} />
                <div style={{ position:'absolute', top:'50%', left:'10%', right:'10%', height:'2px', background:'linear-gradient(90deg,transparent,#7c3aed,transparent)', transform:'translateY(-50%)', animation:'qrScanLine 2s ease-in-out infinite' }} />
              </div>
              {status === 'starting' && (
                <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', background:'rgba(0,0,0,0.55)' }}>
                  <p style={{ color:'#fff', fontWeight:700, fontSize:'0.85rem' }}>Starting camera…</p>
                </div>
              )}
            </div>
            <p style={{ textAlign:'center', color:'#475569', fontSize:'0.75rem', marginBottom:'0.75rem' }}>
              {status === 'scanning' ? 'Hold a QR code steady in frame' : 'Requesting camera…'}
            </p>
            <button onClick={reset} style={{ width:'100%', padding:'0.55rem', borderRadius:'0.75rem', background:'transparent', border:'1px solid rgba(255,255,255,0.08)', color:'#475569', fontWeight:700, fontSize:'0.78rem', cursor:'pointer' }}>← Back</button>
          </div>
        )}

        {/* ── Error states ── */}
        {status === 'unsupported' && (
          <div style={{ background:'rgba(244,63,94,0.1)', border:'1px solid rgba(244,63,94,0.3)', borderRadius:'1.25rem', padding:'1.75rem', textAlign:'center' }}>
            <div style={{ fontSize:'3rem', marginBottom:'0.75rem' }}>😔</div>
            <p style={{ color:'#fb7185', fontWeight:800, fontSize:'0.92rem', marginBottom:'0.4rem' }}>Not supported on this browser</p>
            <p style={{ color:'#64748b', fontSize:'0.78rem', lineHeight:1.5 }}>Try Chrome or Safari 17+ on your phone.</p>
            <button onClick={reset} style={{ marginTop:'1rem', width:'100%', padding:'0.55rem', borderRadius:'0.75rem', background:'transparent', border:'1px solid rgba(255,255,255,0.08)', color:'#475569', fontWeight:700, fontSize:'0.78rem', cursor:'pointer' }}>← Back</button>
          </div>
        )}

        {status === 'error' && (
          <div style={{ background:'rgba(244,63,94,0.1)', border:'1px solid rgba(244,63,94,0.3)', borderRadius:'1.25rem', padding:'1.75rem', textAlign:'center' }}>
            <div style={{ fontSize:'3rem', marginBottom:'0.75rem' }}>🚫</div>
            <p style={{ color:'#fb7185', fontWeight:800, fontSize:'0.92rem', marginBottom:'0.4rem' }}>Camera access denied</p>
            <p style={{ color:'#64748b', fontSize:'0.78rem', lineHeight:1.5 }}>Allow camera access in your browser settings, then try again.</p>
            <button onClick={reset} style={{ marginTop:'1rem', width:'100%', padding:'0.55rem', borderRadius:'0.75rem', background:'transparent', border:'1px solid rgba(255,255,255,0.08)', color:'#475569', fontWeight:700, fontSize:'0.78rem', cursor:'pointer' }}>← Back</button>
          </div>
        )}

        {/* ── Result ── */}
        {status === 'result' && (
          <div style={{ background:'rgba(16,185,129,0.08)', border:'1px solid rgba(16,185,129,0.35)', borderRadius:'1.25rem', padding:'1.25rem', textAlign:'center' }}>
            {previewSrc && <img src={previewSrc} alt="screenshot" style={{ maxWidth:'100%', maxHeight:'140px', objectFit:'contain', borderRadius:'0.75rem', marginBottom:'0.75rem', border:'1px solid rgba(16,185,129,0.3)' }} />}
            <div style={{ fontSize:'2.5rem', marginBottom:'0.5rem' }}>{isStickerDrop ? '🎨' : '✅'}</div>
            <p style={{ color:'#34d399', fontWeight:900, fontSize:'0.92rem', marginBottom:'0.6rem' }}>
              {isStickerDrop ? 'StickerDrop link found!' : 'QR Code read!'}
            </p>
            <div style={{ background:'rgba(0,0,0,0.35)', borderRadius:'0.65rem', padding:'0.6rem 0.75rem', marginBottom:'1rem', wordBreak:'break-all', fontSize:'0.72rem', color:'#94a3b8', fontFamily:'monospace', textAlign:'left' }}>
              {result}
            </div>
            {isStickerDrop ? (
              <a href={result} onClick={close} style={{ display:'block', padding:'0.75rem', borderRadius:'0.85rem', background:'linear-gradient(135deg,#7c3aed,#ec4899)', color:'#fff', fontWeight:900, fontSize:'0.92rem', textDecoration:'none', marginBottom:'0.5rem' }}>
                🎨 Open in StickerDrop
              </a>
            ) : isURL ? (
              <a href={result} target="_blank" rel="noreferrer" onClick={close} style={{ display:'block', padding:'0.75rem', borderRadius:'0.85rem', background:'linear-gradient(135deg,#0ea5e9,#6366f1)', color:'#fff', fontWeight:900, fontSize:'0.92rem', textDecoration:'none', marginBottom:'0.5rem' }}>
                🔗 Open Link
              </a>
            ) : (
              <button onClick={() => navigator.clipboard?.writeText(result)} style={{ width:'100%', padding:'0.75rem', borderRadius:'0.85rem', background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.15)', color:'#fff', fontWeight:800, fontSize:'0.92rem', cursor:'pointer', marginBottom:'0.5rem' }}>
                📋 Copy Text
              </button>
            )}
            <button onClick={reset} style={{ width:'100%', padding:'0.6rem', borderRadius:'0.75rem', background:'transparent', border:'1px solid rgba(255,255,255,0.1)', color:'#64748b', fontWeight:700, fontSize:'0.82rem', cursor:'pointer' }}>
              🔄 Scan Another
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   BANNER MAKER — scrolling marquee GIF generator
════════════════════════════════════════════════════════════════════════════ */
const BANNER_THEMES = [
  { id:'neon',    label:'Neon',    bg:'#0d0d1a', text:'#00ffff', accent:'#ff00ff' },
  { id:'fire',    label:'Fire',    bg:'#1a0500', text:'#ff6600', accent:'#ffcc00' },
  { id:'purple',  label:'Purple',  bg:'#1a0533', text:'#c084fc', accent:'#f0abfc' },
  { id:'matrix',  label:'Matrix',  bg:'#000d00', text:'#00ff41', accent:'#00cc33' },
  { id:'gold',    label:'Gold',    bg:'#1a1400', text:'#fbbf24', accent:'#f59e0b' },
  { id:'ocean',   label:'Ocean',   bg:'#00111a', text:'#38bdf8', accent:'#7dd3fc' },
];
const BANNER_EMOJIS = ['🔥','⚡','💥','🎯','💎','✨','🚀','💰','👑','🎉','🌟','❤️','🎁'];
const BANNER_SPEEDS = [
  { id:'slow',   label:'Slow',   value:60 },
  { id:'normal', label:'Normal', value:100 },
  { id:'fast',   label:'Fast',   value:160 },
];

function BannerMaker() {
  const [message, setMessage]   = useState('');
  const [emoji, setEmoji]       = useState('🔥');
  const [theme, setTheme]       = useState(BANNER_THEMES[0]);
  const [fontSize, setFontSize] = useState(32);
  const [speed, setSpeed]       = useState(BANNER_SPEEDS[1]);
  const [generating, setGenerating] = useState(false);
  const [gifUrl, setGifUrl]     = useState(null);
  const [error, setError]       = useState('');
  const [history, setHistory]   = useState(() => {
    try { return JSON.parse(localStorage.getItem('sd_banners') || '[]'); } catch { return []; }
  });

  const previewText = `${emoji} ${message || 'Your message here'} ${emoji}`;

  async function generate() {
    if (!message.trim()) { setError('Enter a message first'); return; }
    setError(''); setGenerating(true); setGifUrl(null);
    try {
      const res = await fetch('/api/banner/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: message.trim(),
          emoji,
          bg_color: theme.bg,
          text_color: theme.text,
          accent_color: theme.accent,
          font_size: fontSize,
          scroll_speed: speed.value,
        }),
      });
      if (!res.ok) { const t = await res.text(); throw new Error(t || 'Generation failed'); }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setGifUrl(url);
      const entry = { url, message: message.trim(), emoji, theme: theme.id, ts: Date.now() };
      const next = [entry, ...history].slice(0, 12);
      setHistory(next);
      localStorage.setItem('sd_banners', JSON.stringify(next.map(e => ({ ...e, url: '' }))));
    } catch (e) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  }

  function download() {
    if (!gifUrl) return;
    const a = document.createElement('a');
    a.href = gifUrl;
    a.download = `banner-${Date.now()}.gif`;
    a.click();
  }

  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: '2rem 1.25rem 6rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>📢</div>
        <h1 style={{ fontWeight: 900, fontSize: 'clamp(1.6rem,5vw,2.2rem)', marginBottom: '0.4rem', background: 'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Banner GIF Maker
        </h1>
        <p style={{ color: '#64748b', fontSize: '0.88rem' }}>Drop a scrolling banner in any social media comment to grab attention.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

        {/* Message */}
        <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '1.25rem', padding: '1.25rem' }}>
          <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>
            Your Message
          </label>
          <input
            value={message}
            onChange={e => setMessage(e.target.value)}
            maxLength={80}
            placeholder="DM me for a free quote! 🔥"
            style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid rgba(139,92,246,0.3)', background: 'rgba(255,255,255,0.06)', color: '#f1f5f9', fontSize: '0.95rem', outline: 'none', boxSizing: 'border-box' }}
          />
          <div style={{ fontSize: '0.7rem', color: '#475569', marginTop: '0.3rem', textAlign: 'right' }}>{message.length}/80</div>

          {/* Emoji picker */}
          <p style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0.85rem 0 0.4rem' }}>Emoji</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {BANNER_EMOJIS.map(e => (
              <button key={e} onClick={() => setEmoji(e)}
                style={{ padding: '0.35rem 0.55rem', borderRadius: '0.5rem', border: '2px solid', borderColor: emoji === e ? '#8b5cf6' : 'transparent', background: emoji === e ? 'rgba(139,92,246,0.2)' : 'rgba(255,255,255,0.06)', fontSize: '1.15rem', cursor: 'pointer', lineHeight: 1 }}>
                {e}
              </button>
            ))}
          </div>
        </div>

        {/* Color theme */}
        <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '1.25rem', padding: '1.25rem' }}>
          <p style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.65rem' }}>Color Theme</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '0.5rem' }}>
            {BANNER_THEMES.map(t => (
              <button key={t.id} onClick={() => setTheme(t)}
                style={{ padding: '0.6rem', borderRadius: '0.75rem', border: '2px solid', borderColor: theme.id === t.id ? t.accent : 'transparent', background: t.bg, color: t.text, fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: t.accent, flexShrink: 0 }} />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Font size + Speed */}
        <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '1.25rem', padding: '1.25rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <p style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>Font Size — {fontSize}px</p>
            <input type="range" min={20} max={52} step={2} value={fontSize} onChange={e => setFontSize(+e.target.value)}
              style={{ width: '100%', accentColor: '#8b5cf6' }} />
          </div>
          <div>
            <p style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>Scroll Speed</p>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              {BANNER_SPEEDS.map(s => (
                <button key={s.id} onClick={() => setSpeed(s)}
                  style={{ flex: 1, padding: '0.45rem 0', borderRadius: '0.6rem', border: '2px solid', borderColor: speed.id === s.id ? '#8b5cf6' : 'rgba(139,92,246,0.25)', background: speed.id === s.id ? 'rgba(139,92,246,0.25)' : 'transparent', color: speed.id === s.id ? '#c4b5fd' : '#64748b', fontWeight: 700, fontSize: '0.72rem', cursor: 'pointer' }}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live preview */}
        <div style={{ borderRadius: '1.25rem', overflow: 'hidden', border: '1px solid rgba(139,92,246,0.2)', background: theme.bg }}>
          <p style={{ fontSize: '0.65rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '0.6rem 1rem 0' }}>Preview</p>
          <div style={{ overflow: 'hidden', whiteSpace: 'nowrap', padding: '1.25rem 0', position: 'relative' }}>
            <style>{`@keyframes sd-scroll{from{transform:translateX(100%)}to{transform:translateX(-100%)}}`}</style>
            <span style={{ display: 'inline-block', animation: `sd-scroll ${3 / (speed.value / 100)}s linear infinite`, color: theme.text, fontSize: fontSize * 0.7, fontWeight: 900, fontFamily: 'monospace', textShadow: `0 0 10px ${theme.accent}` }}>
              {previewText} &nbsp;&nbsp;&nbsp; {previewText} &nbsp;&nbsp;&nbsp; {previewText}
            </span>
          </div>
        </div>

        {error && <p style={{ color: '#f87171', fontSize: '0.82rem', textAlign: 'center' }}>{error}</p>}

        {/* Generate button */}
        <button onClick={generate} disabled={generating}
          style={{ width: '100%', padding: '1rem', borderRadius: '1rem', border: 'none', cursor: generating ? 'default' : 'pointer', fontWeight: 900, fontSize: '1rem', background: generating ? '#1e1e30' : 'linear-gradient(135deg,#8b5cf6,#ec4899)', color: generating ? '#475569' : '#fff', transition: 'opacity 0.15s' }}>
          {generating ? '⏳ Generating GIF…' : '🎬 Generate Banner GIF'}
        </button>

        {/* Result */}
        {gifUrl && (
          <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '1.25rem', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', alignItems: 'center' }}>
            <img src={gifUrl} alt="banner gif" style={{ width: '100%', borderRadius: '0.75rem' }} />
            <button onClick={download}
              style={{ padding: '0.75rem 2rem', borderRadius: '0.85rem', border: 'none', cursor: 'pointer', fontWeight: 900, fontSize: '0.95rem', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff' }}>
              ⬇️ Download GIF
            </button>
            <p style={{ fontSize: '0.75rem', color: '#64748b', textAlign: 'center', margin: 0 }}>Post this GIF in any comment or story to grab eyeballs! Keep looping.</p>
          </div>
        )}

        {/* History */}
        {history.filter(h => h.url).length > 0 && (
          <div>
            <p style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.65rem' }}>Recent Banners</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {history.filter(h => h.url).map((h, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '0.75rem', padding: '0.65rem 0.9rem' }}>
                  <img src={h.url} alt="" style={{ width: 80, height: 30, objectFit: 'cover', borderRadius: '0.4rem', flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: '0.82rem', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.emoji} {h.message}</span>
                  <a href={h.url} download={`banner-${i}.gif`} style={{ fontSize: '0.75rem', color: '#8b5cf6', fontWeight: 700, textDecoration: 'none', flexShrink: 0 }}>⬇️</a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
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
  const [dropModal, setDropModal] = useState(null);
  const [favorites, setFavorites] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('sd_favs') || '[]')); } catch { return new Set(); }
  });
  const [stickerNotes, setStickerNotes] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sd_notes') || '{}'); } catch { return {}; }
  });
  const [noteModal, setNoteModal]   = useState(null); // { sticker, packName }
  const [showHelp, setShowHelp]     = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [hoveredCard, setHoveredCard] = useState(null); // sticker id
  const [ageVerified, setAgeVerified] = useState(() => localStorage.getItem('sd_age_ok') === '1');
  const [showAgeGate, setShowAgeGate] = useState(false);
  const [sportsPacks, setSportsPacks] = useState([]);
  const [purchasedPacks, setPurchasedPacks] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sd_purchased') || '[]'); } catch { return []; }
  });

  const saveNote = (stickerId, text) => {
    setStickerNotes(prev => {
      const next = { ...prev };
      if (text) next[stickerId] = text; else delete next[stickerId];
      localStorage.setItem('sd_notes', JSON.stringify(next));
      return next;
    });
  };

  const [desc, setDesc]               = useState('');
  const [style, setStyle]             = useState('cartoon');
  const [genLoading, setGenLoading]   = useState(false);
  const [genResult, setGenResult]     = useState(null);
  const [genError, setGenError]       = useState('');
  const [history, setHistory]         = useState(() => {
    try { return JSON.parse(localStorage.getItem('sd_history') || '[]'); } catch { return []; }
  });
  const [rateLimited, setRateLimited] = useState(false);

  // Name sticker mode
  const [nameMode, setNameMode]     = useState(false);
  const [nameInput, setNameInput]   = useState('');

  // Splatter effect
  const [splatter, setSplatter]     = useState(null); // { url, x, y, key }
  const triggerSplatter = (s) => {
    const size = 200;
    const x = Math.max(8, Math.min(window.innerWidth - size - 8, Math.random() * (window.innerWidth - size)));
    const y = Math.max(60, Math.min(window.innerHeight * 0.55, Math.random() * (window.innerHeight * 0.45) + 80));
    setSplatter({ url: s.image_url, x, y, key: Date.now() });
    setTimeout(() => setSplatter(null), 1900);
  };

  // Paint Bomb prank effect
  const [prankSplatter, setPrankSplatter] = useState(null); // { phase, key }
  const triggerPaintPrank = () => {
    const key = Date.now();
    setPrankSplatter({ phase: 1, key });
    setTimeout(() => setPrankSplatter(p => p?.key === key ? { ...p, phase: 2 } : p), 3000);
    setTimeout(() => setPrankSplatter(p => p?.key === key ? null : p), 5000);
  };

  // Cracked Screen prank effect
  const [crackedScreen, setCrackedScreen] = useState(null); // { phase, key }
  const triggerCrackedScreen = () => {
    const key = Date.now();
    setCrackedScreen({ phase: 1, key });
    setTimeout(() => setCrackedScreen(p => p?.key === key ? { ...p, phase: 2 } : p), 2500);
  };

  const [snakePit, setSnakePit] = useState(null); // { phase, key }
  const triggerSnakePit = () => {
    const key = Date.now();
    setSnakePit({ phase: 1, key });
    setTimeout(() => setSnakePit(p => p?.key === key ? { ...p, phase: 2 } : p), 2800);
    setTimeout(() => setSnakePit(p => p?.key === key ? null : p), 6000);
  };

  const [spiderPrank, setSpiderPrank] = useState(null);
  const triggerSpiderPrank = () => {
    const key = Date.now();
    const rng = () => Math.random();
    const spiders = Array.from({ length: 14 }, (_, i) => ({
      id: i,
      x: 8 + rng() * 82,
      y: 8 + rng() * 82,
      alive: true,
      squished: false,
      dur: 7 + rng() * 11,
      delay: -(rng() * 6),
      size: 1.8 + rng() * 2.2,
      rotate: rng() * 360,
      wp: [
        { x: (rng()-0.5)*28, y: (rng()-0.5)*28 },
        { x: (rng()-0.5)*28, y: (rng()-0.5)*28 },
        { x: (rng()-0.5)*28, y: (rng()-0.5)*28 },
      ],
    }));
    setSpiderPrank({ key, spiders, phase: 'active' });
    setTimeout(() => setSpiderPrank(p => p?.key === key ? null : p), 5 * 60 * 1000);
  };
  const squishSpider = (prankKey, id) => {
    setSpiderPrank(p => {
      if (!p || p.key !== prankKey) return p;
      const spiders = p.spiders.map(s => s.id === id ? { ...s, alive: false, squished: true } : s);
      setTimeout(() => setSpiderPrank(pp => pp?.key === prankKey ? { ...pp, spiders: pp.spiders.map(s => s.id === id ? { ...s, squished: false } : s) } : pp), 550);
      const remaining = spiders.filter(s => s.alive).length;
      if (remaining === 0) setTimeout(() => setSpiderPrank(pp => pp?.key === prankKey ? null : pp), 3500);
      return { ...p, spiders, phase: remaining === 0 ? 'done' : 'active' };
    });
  };

  // Click Me promo widget
  const [promoOpen, setPromoOpen]   = useState(false);

  useEffect(() => {
    fetch('/api/packs')
      .then(r => r.json())
      .then(d => { setPacks(d.packs || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch('/api/sports-packs')
      .then(r => r.json())
      .then(d => setSportsPacks(d.packs || []))
      .catch(() => {});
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
    const effectiveDesc = nameMode
      ? `the name "${nameInput.trim()}" in bold decorative colorful sticker lettering, stylish custom name tag`
      : desc.trim();
    if (!effectiveDesc || genLoading) return;
    setGenLoading(true); setGenResult(null); setGenError('');
    try {
      const r = await fetch('/api/generate', {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ description: effectiveDesc, style }),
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

  const StickerActions = ({ s, pack, stopProp = true }) => (
    <div style={{ display:'flex', gap:'0.2rem', flexShrink:0 }}>
      <button onClick={e => { if (stopProp) e.stopPropagation(); toggleFav(s.id); }} title={favorites.has(s.id) ? 'Remove' : 'Save'}
        style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.9rem', lineHeight:1 }}>
        {favorites.has(s.id) ? '❤️' : '🤍'}
      </button>
      <button onClick={e => { if (stopProp) e.stopPropagation(); download(s.image_url, s.name); }} title="Download"
        style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.9rem', lineHeight:1 }}>⬇️</button>
      <button onClick={e => { if (stopProp) e.stopPropagation(); setDropModal({ sticker: s, packId: pack.id }); }} title="Disappearing link"
        style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.9rem', lineHeight:1 }}>💨</button>
    </div>
  );

  const TABS = [['packs','🎨'],['post','🖼️'],['create','✨'],['memory','📸'],['banner','📢'],['biz','📇 Card'],['free','🆓'],['saved',`💖${favorites.size ? ` ${favorites.size}` : ''}`]];

  return (
    <div style={{ minHeight:'100vh' }}>
      {dropModal && <DropModal sticker={dropModal.sticker} packId={dropModal.packId} onClose={() => setDropModal(null)} />}
      {noteModal && <NoteModal sticker={noteModal.sticker} packName={noteModal.packName} existing={stickerNotes[noteModal.sticker?.id] || ''} onSave={(text) => saveNote(noteModal.sticker.id, text)} onClose={() => setNoteModal(null)} />}
      {showHelp && <HowItWorks onClose={() => setShowHelp(false)} />}
      {showAgeGate && <AgeGateModal onVerified={() => { setAgeVerified(true); setShowAgeGate(false); }} onClose={() => setShowAgeGate(false)} />}

      {/* SPLATTER OVERLAY */}
      {splatter && (
        <div key={splatter.key} style={{ position:'fixed', inset:0, pointerEvents:'none', zIndex:9999, overflow:'hidden' }}>
          <img
            src={splatter.url}
            alt=""
            className="animate-splatter"
            style={{ position:'absolute', left: splatter.x, top: splatter.y, width:200, height:200, objectFit:'contain' }}
          />
        </div>
      )}

      {/* PAINT BOMB PRANK OVERLAY */}
      {prankSplatter && (
        <div key={prankSplatter.key} style={{ position:'fixed', inset:0, zIndex:99998, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'rgba(0,0,0,0.92)' }}>
          {[
            { color:'#ff0066', w:180, h:110, l:'8%',  t:'10%', rx:'60% 40% 55% 45% / 55% 60% 40% 45%' },
            { color:'#ffcc00', w:140, h:160, l:'68%', t:'5%',  rx:'40% 60% 45% 55% / 50% 40% 60% 50%' },
            { color:'#00cc66', w:200, h:90,  l:'33%', t:'70%', rx:'55% 45% 60% 40% / 45% 55% 40% 60%' },
            { color:'#ff6600', w:120, h:130, l:'78%', t:'52%', rx:'45% 55% 40% 60% / 60% 40% 55% 45%' },
            { color:'#9900ff', w:160, h:100, l:'3%',  t:'58%', rx:'60% 40% 50% 50% / 40% 60% 50% 50%' },
            { color:'#00aaff', w:100, h:150, l:'53%', t:'28%', rx:'50% 50% 60% 40% / 55% 45% 40% 60%' },
            { color:'#ff3366', w:130, h:120, l:'18%', t:'32%', rx:'40% 60% 55% 45% / 60% 40% 45% 55%' },
            { color:'#44ff00', w:90,  h:110, l:'86%', t:'80%', rx:'55% 45% 40% 60% / 45% 55% 60% 40%' },
            { color:'#ff9900', w:110, h:80,  l:'45%', t:'5%',  rx:'50% 50% 45% 55% / 60% 40% 55% 45%' },
            { color:'#ff00cc', w:75,  h:95,  l:'2%',  t:'25%', rx:'45% 55% 60% 40% / 40% 60% 45% 55%' },
          ].map((b, i) => (
            <div key={i} style={{ position:'absolute', left:b.l, top:b.t, width:b.w, height:b.h, background:b.color, borderRadius:b.rx, opacity:0.85 }} />
          ))}
          <div style={{ position:'relative', zIndex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
            {prankSplatter.phase < 2 ? (
              <div style={{ fontSize:'5rem', animation:'bounce 0.6s ease-in-out infinite alternate' }}>🎨</div>
            ) : (
              <>
                <div style={{ fontSize:'4rem', marginBottom:'0.5rem' }}>😈</div>
                <h2 style={{ color:'#fff', fontWeight:900, fontSize:'clamp(1.75rem,7vw,3rem)', textShadow:'0 0 30px #ff0066', textAlign:'center', margin:'0 0 1rem', letterSpacing:'-0.02em' }}>YOU'VE BEEN HAD!</h2>
                <div style={{ background:'linear-gradient(135deg,#7c3aed,#ec4899)', borderRadius:'1rem', padding:'0.6rem 1.5rem', marginBottom:'1.25rem', textAlign:'center', boxShadow:'0 0 24px rgba(236,72,153,0.5)' }}>
                  <div style={{ color:'#fff', fontWeight:900, fontSize:'1.1rem', letterSpacing:'0.04em' }}>🎨 StickerDrop</div>
                  <div style={{ color:'rgba(255,255,255,0.85)', fontWeight:700, fontSize:'0.78rem', letterSpacing:'0.06em' }}>sticker-drop.onrender.com</div>
                </div>
                <button onClick={() => setPrankSplatter(null)} style={{ padding:'0.65rem 1.75rem', background:'rgba(255,255,255,0.15)', border:'1px solid rgba(255,255,255,0.3)', color:'#fff', borderRadius:'999px', cursor:'pointer', fontWeight:800, fontSize:'0.9rem' }}>
                  😂 Got me! Close
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* CRACKED SCREEN PRANK OVERLAY */}
      {crackedScreen && (
        <div key={crackedScreen.key} onClick={() => setCrackedScreen(null)}
          style={{ position:'fixed', inset:0, zIndex:99999, cursor:'pointer', background: crackedScreen.phase === 2 ? 'rgba(0,0,0,0.88)' : 'rgba(12,12,20,0.96)' }}>
          {/* Glass white sheen */}
          <div style={{ position:'absolute', inset:0, background:'rgba(200,215,235,0.1)', pointerEvents:'none' }} />
          {/* SVG crack lines radiating from impact point */}
          <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"
            style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
            {/* Impact glow rings */}
            <circle cx="40" cy="32" r="4" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.3" />
            <circle cx="40" cy="32" r="2" fill="rgba(255,255,255,0.5)" />
            <circle cx="40" cy="32" r="0.8" fill="rgba(255,255,255,0.95)" />
            {/* Primary cracks */}
            <path d="M40,32 L28,18 L15,8 L0,0" stroke="rgba(255,255,255,0.9)" strokeWidth="0.5" fill="none" />
            <path d="M40,32 L50,14 L60,5 L72,0" stroke="rgba(255,255,255,0.85)" strokeWidth="0.45" fill="none" />
            <path d="M40,32 L55,20 L72,10 L100,2" stroke="rgba(255,255,255,0.9)" strokeWidth="0.5" fill="none" />
            <path d="M40,32 L62,28 L80,22 L100,18" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" fill="none" />
            <path d="M40,32 L65,40 L84,46 L100,50" stroke="rgba(255,255,255,0.9)" strokeWidth="0.5" fill="none" />
            <path d="M40,32 L60,52 L75,68 L88,82 L100,100" stroke="rgba(255,255,255,0.9)" strokeWidth="0.5" fill="none" />
            <path d="M40,32 L46,54 L50,72 L56,88 L60,100" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" fill="none" />
            <path d="M40,32 L36,56 L30,78 L24,100" stroke="rgba(255,255,255,0.9)" strokeWidth="0.5" fill="none" />
            <path d="M40,32 L22,54 L10,76 L0,100" stroke="rgba(255,255,255,0.9)" strokeWidth="0.5" fill="none" />
            <path d="M40,32 L18,44 L6,60 L0,72" stroke="rgba(255,255,255,0.75)" strokeWidth="0.4" fill="none" />
            <path d="M40,32 L16,32 L5,30 L0,30" stroke="rgba(255,255,255,0.9)" strokeWidth="0.5" fill="none" />
            <path d="M40,32 L22,20 L10,10 L0,6" stroke="rgba(255,255,255,0.85)" strokeWidth="0.45" fill="none" />
            {/* Secondary branching cracks */}
            <path d="M28,18 L18,14 L8,6" stroke="rgba(255,255,255,0.6)" strokeWidth="0.3" fill="none" />
            <path d="M50,14 L58,8 L68,2" stroke="rgba(255,255,255,0.55)" strokeWidth="0.28" fill="none" />
            <path d="M62,28 L70,18 L78,8" stroke="rgba(255,255,255,0.55)" strokeWidth="0.28" fill="none" />
            <path d="M65,40 L72,30 L80,20" stroke="rgba(255,255,255,0.5)" strokeWidth="0.25" fill="none" />
            <path d="M60,52 L70,46 L82,38" stroke="rgba(255,255,255,0.6)" strokeWidth="0.3" fill="none" />
            <path d="M46,54 L36,62 L24,74" stroke="rgba(255,255,255,0.55)" strokeWidth="0.28" fill="none" />
            <path d="M22,54 L30,46 L34,36" stroke="rgba(255,255,255,0.5)" strokeWidth="0.25" fill="none" />
            <path d="M16,32 L24,24 L30,16" stroke="rgba(255,255,255,0.5)" strokeWidth="0.25" fill="none" />
          </svg>
          {/* Gotcha reveal */}
          {crackedScreen.phase === 2 && (
            <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'rgba(0,0,0,0.65)' }}>
              <div style={{ fontSize:'4rem', marginBottom:'0.5rem' }}>💀</div>
              <h2 style={{ color:'#fff', fontWeight:900, fontSize:'clamp(1.75rem,7vw,2.75rem)', textShadow:'0 0 30px rgba(255,255,255,0.4)', textAlign:'center', margin:'0 0 0.35rem', letterSpacing:'-0.02em' }}>GOTCHA! 😂</h2>
              <p style={{ color:'rgba(255,255,255,0.7)', fontSize:'1rem', margin:'0 0 0.85rem', letterSpacing:'0.1em' }}>Your screen is fine.</p>
              <div style={{ background:'linear-gradient(135deg,#7c3aed,#ec4899)', borderRadius:'1rem', padding:'0.6rem 1.5rem', marginBottom:'1.25rem', textAlign:'center', boxShadow:'0 0 24px rgba(124,58,237,0.5)' }}>
                <div style={{ color:'#fff', fontWeight:900, fontSize:'1.1rem', letterSpacing:'0.04em' }}>🎨 StickerDrop</div>
                <div style={{ color:'rgba(255,255,255,0.85)', fontWeight:700, fontSize:'0.78rem', letterSpacing:'0.06em' }}>sticker-drop.onrender.com</div>
              </div>
              <button onClick={e => { e.stopPropagation(); setCrackedScreen(null); }} style={{ padding:'0.65rem 1.75rem', background:'rgba(255,255,255,0.15)', border:'1px solid rgba(255,255,255,0.3)', color:'#fff', borderRadius:'999px', cursor:'pointer', fontWeight:800, fontSize:'0.9rem' }}>
                😅 Tap to close
              </button>
            </div>
          )}
        </div>
      )}

      {/* SNAKE PIT PRANK OVERLAY */}
      {snakePit && (() => {
        const snakes = [
          { top:'-8%',  left:'10%',  rotate:'-30deg', delay:'0s',    size:'6rem' },
          { top:'-8%',  left:'40%',  rotate:'10deg',  delay:'0.15s', size:'5rem' },
          { top:'-8%',  left:'70%',  rotate:'25deg',  delay:'0.05s', size:'6.5rem' },
          { top:'20%',  left:'-8%',  rotate:'90deg',  delay:'0.1s',  size:'5.5rem' },
          { top:'60%',  left:'-8%',  rotate:'75deg',  delay:'0.2s',  size:'6rem' },
          { top:'20%',  right:'-2%', rotate:'-90deg', delay:'0.08s', size:'6rem' },
          { top:'55%',  right:'-2%', rotate:'-75deg', delay:'0.18s', size:'5rem' },
          { bottom:'-5%',left:'15%', rotate:'160deg', delay:'0.12s', size:'6rem' },
          { bottom:'-5%',left:'50%', rotate:'175deg', delay:'0.06s', size:'5.5rem' },
          { bottom:'-5%',left:'80%', rotate:'145deg', delay:'0.22s', size:'6.5rem' },
          { top:'5%',   left:'25%',  rotate:'0deg',   delay:'0.3s',  size:'3.5rem' },
          { top:'35%',  left:'50%',  rotate:'-15deg', delay:'0.35s', size:'3rem' },
          { top:'75%',  left:'25%',  rotate:'20deg',  delay:'0.28s', size:'3.5rem' },
          { top:'50%',  left:'75%',  rotate:'-20deg', delay:'0.32s', size:'3rem' },
        ];
        return (
          <div onClick={() => setSnakePit(null)}
            style={{ position:'fixed', inset:0, zIndex:99999, cursor:'pointer', background:'rgba(4,24,6,0.97)', overflow:'hidden' }}>
            <style>{`
              @keyframes snakeIn {
                0%   { opacity:0; transform: var(--start) scale(0.2); }
                60%  { opacity:1; transform: translate(0,0) scale(1.15); }
                80%  { transform: translate(0,0) scale(0.95); }
                100% { opacity:1; transform: translate(0,0) scale(1); }
              }
              @keyframes snakelurk {
                0%,100% { transform: translate(0,0) rotate(var(--r,0deg)) scale(1); }
                50%     { transform: translate(0,-6px) rotate(calc(var(--r,0deg) + 8deg)) scale(1.06); }
              }
            `}</style>
            {snakes.map((s, i) => {
              const style = {
                position:'absolute', fontSize: s.size,
                ...(s.top    !== undefined ? { top:    s.top    } : {}),
                ...(s.bottom !== undefined ? { bottom: s.bottom } : {}),
                ...(s.left   !== undefined ? { left:   s.left   } : {}),
                ...(s.right  !== undefined ? { right:  s.right  } : {}),
                '--r': s.rotate,
                animationDelay: s.delay,
                animation: snakePit.phase === 2
                  ? `snakelurk ${0.9 + (i % 3) * 0.25}s ease-in-out infinite`
                  : `snakeIn 0.6s cubic-bezier(0.22,1,0.36,1) forwards`,
                transform: snakePit.phase === 1 ? 'scale(0.2)' : `rotate(${s.rotate})`,
                filter: 'drop-shadow(0 0 12px rgba(0,220,60,0.7))',
                lineHeight: 1,
              };
              return <div key={i} style={style}>🐍</div>;
            })}
            {snakePit.phase === 2 && (
              <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', pointerEvents:'none' }}>
                <div style={{ background:'rgba(0,0,0,0.8)', borderRadius:'1.5rem', padding:'1.75rem 2rem', textAlign:'center', border:'2px solid rgba(0,220,60,0.4)', backdropFilter:'blur(8px)' }}>
                  <div style={{ fontSize:'3.5rem', marginBottom:'0.5rem' }}>😱</div>
                  <h2 style={{ color:'#00dc3c', fontWeight:900, fontSize:'clamp(2rem,8vw,3rem)', margin:'0 0 0.35rem', letterSpacing:'-0.02em', textShadow:'0 0 30px rgba(0,220,60,0.7)' }}>SSSNAAAAAKED!</h2>
                  <p style={{ color:'rgba(255,255,255,0.65)', fontSize:'0.95rem', margin:'0 0 0.85rem' }}>You just fell into the snake pit 🐍</p>
                  <div style={{ background:'linear-gradient(135deg,#7c3aed,#ec4899)', borderRadius:'1rem', padding:'0.6rem 1.5rem', textAlign:'center', boxShadow:'0 0 24px rgba(124,58,237,0.5)' }}>
                    <div style={{ color:'#fff', fontWeight:900, fontSize:'1.1rem', letterSpacing:'0.04em' }}>🎨 StickerDrop</div>
                    <div style={{ color:'rgba(255,255,255,0.85)', fontWeight:700, fontSize:'0.78rem', letterSpacing:'0.06em' }}>sticker-drop.onrender.com</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* SPIDER PRANK OVERLAY */}
      {spiderPrank && (() => {
        const { key, spiders, phase } = spiderPrank;
        const alive = spiders.filter(s => s.alive).length;
        const styleTag = spiders.map(s => `
          @keyframes sp-${key}-${s.id} {
            0%   { transform: translate(0,0) rotate(${s.rotate}deg) scale(1); }
            25%  { transform: translate(${s.wp[0].x}vw,${s.wp[0].y}vh) rotate(${s.rotate+130}deg) scale(1.12); }
            50%  { transform: translate(${s.wp[1].x}vw,${s.wp[1].y}vh) rotate(${s.rotate+255}deg) scale(0.88); }
            75%  { transform: translate(${s.wp[2].x}vw,${s.wp[2].y}vh) rotate(${s.rotate+370}deg) scale(1.06); }
            100% { transform: translate(0,0) rotate(${s.rotate+480}deg) scale(1); }
          }
          @keyframes sp-squish-${s.id} {
            0%   { transform: scale(1); opacity:1; filter:drop-shadow(0 0 0px transparent); }
            35%  { transform: scale(2.4) rotate(25deg); opacity:0.85; filter:drop-shadow(0 0 12px rgba(255,80,80,0.9)); }
            100% { transform: scale(0.05) rotate(200deg); opacity:0; }
          }
        `).join('');
        return (
          <div style={{ position:'fixed', inset:0, zIndex:99999, background:'rgba(4,4,8,0.92)', overflow:'hidden' }}>
            <style>{styleTag}</style>
            {/* counter */}
            {phase === 'active' && (
              <div style={{ position:'absolute', top:'1rem', left:'50%', transform:'translateX(-50%)', background:'rgba(0,0,0,0.75)', border:'1px solid rgba(200,50,50,0.45)', borderRadius:'999px', padding:'0.42rem 1.1rem', color:'#fff', fontWeight:900, fontSize:'0.85rem', zIndex:3, pointerEvents:'none', whiteSpace:'nowrap', boxShadow:'0 0 20px rgba(200,50,50,0.2)' }}>
                🕷️ {alive} spider{alive !== 1 ? 's' : ''} left — SMASH THEM!
              </div>
            )}
            {/* spiders */}
            {spiders.map(s => {
              if (!s.alive && !s.squished) return null;
              return (
                <div key={s.id}
                  onPointerDown={s.alive ? (e) => { e.stopPropagation(); squishSpider(key, s.id); } : undefined}
                  style={{
                    position:'absolute', left:`${s.x}%`, top:`${s.y}%`,
                    fontSize:`${s.size}rem`, lineHeight:1, userSelect:'none',
                    touchAction:'manipulation', cursor: s.alive ? 'pointer' : 'default',
                    zIndex:2,
                    animation: s.squished
                      ? `sp-squish-${s.id} 0.52s ease-out forwards`
                      : `sp-${key}-${s.id} ${s.dur}s ease-in-out ${s.delay}s infinite`,
                    filter: s.alive ? 'drop-shadow(0 2px 6px rgba(0,0,0,0.9))' : undefined,
                    WebkitUserSelect:'none',
                  }}>
                  {s.squished ? '💥' : '🕷️'}
                </div>
              );
            })}
            {/* all-clear */}
            {phase === 'done' && (
              <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', pointerEvents:'none' }}>
                <div style={{ background:'rgba(0,0,0,0.88)', borderRadius:'1.5rem', padding:'1.75rem 2.25rem', textAlign:'center', border:'1px solid rgba(255,255,255,0.18)' }}>
                  <div style={{ fontSize:'3.5rem', marginBottom:'0.5rem' }}>🥊</div>
                  <h2 style={{ color:'#fff', fontWeight:900, fontSize:'clamp(1.75rem,7vw,2.6rem)', margin:'0 0 0.35rem', letterSpacing:'-0.02em' }}>GOT 'EM ALL!</h2>
                  <p style={{ color:'#94a3b8', fontSize:'0.9rem', margin:'0 0 0.85rem' }}>Spider pit defeated 🕷️</p>
                  <div style={{ background:'linear-gradient(135deg,#7c3aed,#ec4899)', borderRadius:'1rem', padding:'0.6rem 1.5rem', textAlign:'center', boxShadow:'0 0 24px rgba(124,58,237,0.5)' }}>
                    <div style={{ color:'#fff', fontWeight:900, fontSize:'1.1rem', letterSpacing:'0.04em' }}>🎨 StickerDrop</div>
                    <div style={{ color:'rgba(255,255,255,0.85)', fontWeight:700, fontSize:'0.78rem', letterSpacing:'0.06em' }}>sticker-drop.onrender.com</div>
                  </div>
                </div>
              </div>
            )}
            {/* 5-min hint */}
            {phase === 'active' && (
              <div style={{ position:'absolute', bottom:'1.25rem', left:'50%', transform:'translateX(-50%)', color:'rgba(255,255,255,0.25)', fontSize:'0.65rem', whiteSpace:'nowrap', pointerEvents:'none' }}>
                Smash all spiders or wait 5 min 🕷️
              </div>
            )}
          </div>
        );
      })()}

      {/* CLICK ME PROMO WIDGET */}
      <div style={{ position:'fixed', bottom:'1.5rem', left:'1.25rem', zIndex:500, display:'flex', flexDirection:'column', alignItems:'flex-start', gap:'0.4rem' }}>
        {promoOpen && (
          <div className="animate-bubble" style={{
            background:'#fff', color:'#111', borderRadius:'1rem', padding:'0.85rem 1rem',
            boxShadow:'0 8px 32px rgba(0,0,0,0.25)', maxWidth:'220px', position:'relative',
            border:'1px solid #e5e7eb', fontSize:'0.85rem', lineHeight:1.45,
          }}>
            <strong style={{ display:'block', marginBottom:'0.25rem', color:'#7c3aed' }}>🎨 StickerDrop.com</strong>
            AI stickers for TikTok, texts &amp; posts. Free to start!
            <div style={{ position:'absolute', bottom:'-8px', left:'22px', width:0, height:0, borderLeft:'8px solid transparent', borderRight:'8px solid transparent', borderTop:'8px solid #fff' }} />
            <button onClick={() => setPromoOpen(false)} style={{ position:'absolute', top:'6px', right:'8px', background:'none', border:'none', cursor:'pointer', color:'#9ca3af', fontSize:'0.8rem', lineHeight:1 }}>×</button>
          </div>
        )}
        <button
          onClick={() => setPromoOpen(o => !o)}
          className="animate-glow"
          style={{
            padding:'0.6rem 1.1rem', borderRadius:'999px', border:'none', cursor:'pointer',
            background:'linear-gradient(135deg,#7c3aed,#db2777)', color:'#fff',
            fontWeight:800, fontSize:'0.82rem', boxShadow:'0 4px 20px rgba(124,58,237,0.45)',
            display:'flex', alignItems:'center', gap:'0.4rem',
          }}>
          ✨ Click me
        </button>
      </div>

      {/* NAVBAR */}
      <nav style={{ position:'sticky', top:0, zIndex:100, background:'rgba(8,8,15,0.88)', backdropFilter:'blur(12px)', borderBottom:'1px solid rgba(255,255,255,0.07)', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0.9rem 1.5rem' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'0.6rem' }}>
          <span style={{ fontSize:'1.5rem' }}>🎨</span>
          <span style={{ fontWeight:900, fontSize:'1.25rem', letterSpacing:'-0.02em', background:'linear-gradient(90deg,#a78bfa 0%,#f472b6 60%,#fb923c 100%)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>StickerDrop</span>
          <span style={{ fontSize:'0.62rem', color:'#64748b' }}>stickerdrop.com</span>
        </div>
        <div style={{ display:'flex', gap:'0.4rem', alignItems:'center' }}>
          {TABS.map(([t, icon]) => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding:'0.4rem 0.9rem', borderRadius:'999px', border:'none', cursor:'pointer',
              fontWeight:700, fontSize:'0.8rem', transition:'all 0.18s',
              background: tab === t ? 'linear-gradient(135deg,#7c3aed,#db2777)' : 'rgba(255,255,255,0.07)',
              color:'#fff',
            }}>{icon}</button>
          ))}
          <button onClick={() => setShowScanner(true)} title="Scan a QR code"
            style={{ width:'32px', height:'32px', borderRadius:'50%', border:'1px solid rgba(124,58,237,0.4)', background:'rgba(124,58,237,0.12)', color:'#c4b5fd', cursor:'pointer', fontWeight:900, fontSize:'0.9rem', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            📷
          </button>
          <button onClick={() => setShowHelp(true)} title="How it works"
            style={{ width:'32px', height:'32px', borderRadius:'50%', border:'1px solid rgba(255,255,255,0.15)', background:'rgba(255,255,255,0.06)', color:'#94a3b8', cursor:'pointer', fontWeight:900, fontSize:'0.85rem', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            ?
          </button>
        </div>
      </nav>

      {/* HERO */}
      {tab === 'packs' && (
        <header style={{ textAlign:'center', padding:'clamp(3rem,8vw,5rem) 1.5rem 3rem', background:'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(139,92,246,0.25) 0%, transparent 70%)', position:'relative', overflow:'hidden' }}>
          <div className="animate-float"  style={{ position:'absolute', top:'15%', left:'8%',  fontSize:'clamp(2rem,5vw,3.5rem)', opacity:0.55, userSelect:'none' }}>🐱</div>
          <div className="animate-float2" style={{ position:'absolute', top:'20%', right:'10%', fontSize:'clamp(1.5rem,4vw,3rem)',   opacity:0.5,  userSelect:'none' }}>🦋</div>
          <div className="animate-float"  style={{ position:'absolute', bottom:'10%', left:'15%', fontSize:'clamp(1.5rem,3vw,2.5rem)', opacity:0.4, userSelect:'none' }}>🌸</div>
          <div className="animate-float2" style={{ position:'absolute', bottom:'15%', right:'8%',  fontSize:'clamp(1.5rem,3vw,2.5rem)', opacity:0.4, userSelect:'none' }}>♎</div>

          <h1 style={{ fontSize:'clamp(2.5rem,9vw,5.5rem)', fontWeight:900, letterSpacing:'-0.04em', lineHeight:1, marginBottom:'1rem', background:'linear-gradient(130deg,#fff 0%,#a78bfa 40%,#f472b6 70%,#fb923c 100%)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>
            Drop Your<br />Vibe
          </h1>
          <p style={{ color:'#94a3b8', fontSize:'clamp(0.95rem,2.5vw,1.2rem)', maxWidth:'520px', margin:'0 auto 0.6rem', lineHeight:1.55 }}>
            AI stickers for TikTok, texts, stories, and everywhere you post.<br />
            Animals 🐱 · Zodiac ♓ · Selfie moods 💅 · Bugs 🦋 + border drops 💨
          </p>
          <p style={{ color:'#64748b', fontSize:'0.82rem', marginBottom:'2.25rem' }}>
            Starting at <strong style={{ color:'#a78bfa' }}>$0.99/month</strong> · $3.99 unlocks <em>everything</em>
          </p>

          {/* Pricing */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(175px, 1fr))', gap:'0.9rem', maxWidth:'780px', margin:'0 auto' }}>
            {PLANS.map((plan, i) => (
              <div key={plan.tier} className={i === 2 ? 'animate-glow' : ''} style={{
                background: i === 2 ? `linear-gradient(145deg,${plan.color}33,rgba(8,8,15,0.9))` : 'rgba(255,255,255,0.04)',
                border: `1px solid ${i === 2 ? plan.color + '88' : 'rgba(255,255,255,0.08)'}`,
                borderRadius:'1.25rem', padding:'1.4rem', position:'relative', textAlign:'left',
              }}>
                {plan.badge && <span style={{ position:'absolute', top:'-10px', right:'12px', background:`linear-gradient(90deg,${plan.color},#f59e0b)`, color:'#fff', fontSize:'0.58rem', fontWeight:900, padding:'3px 10px', borderRadius:'999px', whiteSpace:'nowrap' }}>{plan.badge}</span>}
                <div style={{ fontSize:'0.65rem', fontWeight:800, color:plan.color, textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:'0.35rem' }}>{plan.label}</div>
                <div style={{ fontSize:'2.2rem', fontWeight:900, color:'#fff', lineHeight:1 }}>${plan.price}<span style={{ fontSize:'0.75rem', color:'#64748b', fontWeight:400 }}>/mo</span></div>
                <ul style={{ listStyle:'none', margin:'0.8rem 0 1rem' }}>
                  {plan.features.map(f => (
                    <li key={f} style={{ fontSize:'0.72rem', color:'#94a3b8', marginBottom:'0.3rem', display:'flex', gap:'0.4rem' }}>
                      <span style={{ color:plan.color, flexShrink:0 }}>✓</span>{f}
                    </li>
                  ))}
                </ul>
                <button onClick={() => alert('Subscriptions launching soon! Everything is free during beta 🎉')}
                  style={{ width:'100%', padding:'0.5rem', borderRadius:'0.65rem', border:'none', cursor:'pointer', fontWeight:800, fontSize:'0.8rem', background: i === 2 ? `linear-gradient(90deg,${plan.color},#7c3aed)` : `${plan.color}22`, color: i === 2 ? '#fff' : plan.color }}>
                  {i === 2 ? '🚀 Subscribe' : 'Get Started'}
                </button>
              </div>
            ))}
          </div>
          <p style={{ marginTop:'1rem', fontSize:'0.7rem', color:'#1e293b' }}>
            ✨ Free to browse, download & send during beta · 🖼️ Post Maker — decorate your posts with border stickers
          </p>

          {/* Digital Business Card CTA */}
          <div style={{ margin:'2rem auto 0', maxWidth:'520px', background:'linear-gradient(135deg,rgba(124,58,237,0.18),rgba(236,72,153,0.12))', border:'1px solid rgba(124,58,237,0.4)', borderRadius:'1.5rem', padding:'1.25rem 1.5rem', display:'flex', alignItems:'center', gap:'1rem', textAlign:'left' }}>
            <div style={{ fontSize:'2.5rem', flexShrink:0 }}>📇</div>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:900, color:'#fff', fontSize:'1rem', marginBottom:'0.2rem' }}>Digital Business Card</div>
              <div style={{ fontSize:'0.78rem', color:'#94a3b8', lineHeight:1.4 }}>Your name, number, and links — one tap to save to any phone. Drop it anywhere, works like a sticker.</div>
            </div>
            <button onClick={() => setTab('biz')} style={{ padding:'0.6rem 1.1rem', borderRadius:'0.85rem', border:'none', cursor:'pointer', fontWeight:900, fontSize:'0.82rem', background:'linear-gradient(135deg,#7c3aed,#ec4899)', color:'#fff', whiteSpace:'nowrap', flexShrink:0 }}>
              Create Card →
            </button>
          </div>
        </header>
      )}

      {/* PACKS TAB */}
      {tab === 'packs' && (
        <main style={{ maxWidth:'1100px', margin:'0 auto', padding:'0 1.25rem 6rem' }}>
          {loading ? <div style={{ textAlign:'center', padding:'4rem', color:'#334155' }}>Loading sticker packs…</div> : (
            <>
              {packs.map(pack => {
                const packNeedsAge = pack.badge?.includes('ADULTS') && !ageVerified;
                return (
                <section key={pack.id} style={{ marginBottom:'2.5rem' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:'0.6rem', marginBottom:'0.9rem', paddingBottom:'0.6rem', borderBottom:`1px solid ${pack.color}33` }}>
                    <span style={{ fontSize:'1.4rem' }}>{pack.emoji}</span>
                    <div>
                      <h2 style={{ fontWeight:900, fontSize:'1.05rem', color:'#fff', lineHeight:1 }}>{pack.name}</h2>
                      <p style={{ fontSize:'0.7rem', color:'#64748b', marginTop:'0.15rem' }}>{pack.tagline}</p>
                    </div>
                    {pack.badge
                      ? <span style={{ marginLeft:'auto', fontSize:'0.6rem', fontWeight:800, color:pack.color, background:`${pack.color}1a`, padding:'3px 9px', borderRadius:'999px', whiteSpace:'nowrap' }}>{pack.badge}</span>
                      : <span style={{ marginLeft:'auto', fontSize:'0.65rem', fontWeight:800, color:pack.color, background:`${pack.color}1a`, padding:'3px 9px', borderRadius:'999px', whiteSpace:'nowrap' }}>{pack.stickers.length} stickers</span>
                    }
                  </div>

                  {/* Age gate for adult packs */}
                  {packNeedsAge ? (
                    <div style={{ position:'relative', borderRadius:'0.85rem', overflow:'hidden', minHeight:'140px' }}>
                      <div style={{ filter:'blur(10px)', opacity:0.18, display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(90px, 1fr))', gap:'0.5rem', pointerEvents:'none' }}>
                        {pack.stickers.slice(0, 8).map(s => (
                          <div key={s.id} style={{ background:'#fff', borderRadius:'0.65rem', aspectRatio:'1', overflow:'hidden' }}>
                            <StickerImage src={s.image_url} alt={s.name} emoji={s.emoji} style={{ width:'100%', aspectRatio:'1' }} />
                          </div>
                        ))}
                      </div>
                      <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'0.65rem', background:'rgba(0,0,0,0.55)' }}>
                        <div style={{ fontSize:'2.25rem' }}>🔞</div>
                        <p style={{ color:'#fff', fontWeight:800, fontSize:'0.88rem' }}>Adults Only (18+)</p>
                        <button onClick={() => setShowAgeGate(true)} style={{ padding:'0.5rem 1.4rem', background:`linear-gradient(135deg,${pack.color},${pack.color}99)`, border:'none', borderRadius:'999px', color:'#fff', fontWeight:800, fontSize:'0.82rem', cursor:'pointer' }}>
                          Verify Age to Unlock
                        </button>
                      </div>
                    </div>
                  ) : (
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(110px, 1fr))', gap:'0.55rem' }}>
                    {pack.stickers.map(s => {
                      const isHovered = hoveredCard === s.id;
                      return (
                      <div key={s.id}
                        onMouseEnter={() => setHoveredCard(s.id)}
                        onMouseLeave={() => setHoveredCard(null)}
                        style={{ background:'#fff', borderRadius:'0.85rem', overflow:'hidden', position:'relative' }}>
                        {/* Prank sticker "Click Me" bubble */}
                        {(s.id === 'prk-paint' || s.id === 'prk-1' || s.id === 'prk-snake' || s.id === 'prk-spider') && !isHovered && (
                          <div style={{ position:'absolute', top:'6px', left:'50%', transform:'translateX(-50%)', zIndex:15, background: s.id === 'prk-1' ? '#6366f1' : s.id === 'prk-snake' ? '#16a34a' : s.id === 'prk-spider' ? '#7c2d12' : '#ff0066', color:'#fff', fontWeight:900, fontSize:'0.5rem', padding:'2px 7px', borderRadius:'999px', whiteSpace:'nowrap', letterSpacing:'0.04em', boxShadow:`0 2px 8px ${s.id === 'prk-1' ? 'rgba(99,102,241,0.5)' : s.id === 'prk-snake' ? 'rgba(22,163,74,0.5)' : s.id === 'prk-spider' ? 'rgba(124,45,18,0.6)' : 'rgba(255,0,102,0.5)'}`, animation:'click-me-bounce 0.75s ease-in-out infinite alternate', pointerEvents:'none' }}>
                            {s.id === 'prk-1' ? '😱 CLICK ME' : s.id === 'prk-snake' ? '🐍 CLICK ME' : s.id === 'prk-spider' ? '🕷️ CLICK ME' : '👆 CLICK ME!'}
                          </div>
                        )}
                        {/* Orange dot = note attached */}
                        {stickerNotes[s.id] && !isHovered && (
                          <button onClick={e => { e.stopPropagation(); setNoteModal({ sticker:s, packName:pack.name }); }}
                            style={{ position:'absolute', top:'6px', right:'6px', zIndex:10, width:'13px', height:'13px', borderRadius:'50%', background:'#f97316', border:'2px solid #fff', cursor:'pointer', padding:0, boxShadow:'0 0 8px #f9731666', animation:'pulse-glow 2s ease-in-out infinite' }} />
                        )}
                        <StickerImage src={s.image_url} alt={s.name} emoji={s.emoji}
                          onClick={() => s.id === 'prk-paint' ? triggerPaintPrank() : s.id === 'prk-1' ? triggerCrackedScreen() : s.id === 'prk-snake' ? triggerSnakePit() : s.id === 'prk-spider' ? triggerSpiderPrank() : stickerNotes[s.id] ? setNoteModal({ sticker:s, packName:pack.name }) : triggerSplatter(s)}
                          style={{ width:'100%', aspectRatio:'1', cursor:'pointer' }} />

                        {/* Hover overlay — labeled action buttons */}
                        {isHovered && (
                          <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.78)', display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.35rem', padding:'0.5rem', zIndex:20, borderRadius:'0.85rem' }}>
                            <button onClick={e => { e.stopPropagation(); toggleFav(s.id); }}
                              style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'2px', background: favorites.has(s.id) ? 'rgba(239,68,68,0.25)' : 'rgba(255,255,255,0.1)', border: favorites.has(s.id) ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(255,255,255,0.15)', borderRadius:'0.5rem', cursor:'pointer', padding:'0.35rem 0.2rem', color:'#fff' }}>
                              <span style={{ fontSize:'1rem', lineHeight:1 }}>{favorites.has(s.id) ? '❤️' : '🤍'}</span>
                              <span style={{ fontSize:'0.5rem', fontWeight:700, color: favorites.has(s.id) ? '#fca5a5' : '#cbd5e1', letterSpacing:'0.02em' }}>{favorites.has(s.id) ? 'SAVED' : 'SAVE'}</span>
                            </button>
                            <button onClick={e => { e.stopPropagation(); download(s.image_url, s.name); }}
                              style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'2px', background:'rgba(255,255,255,0.1)', border:'1px solid rgba(255,255,255,0.15)', borderRadius:'0.5rem', cursor:'pointer', padding:'0.35rem 0.2rem', color:'#fff' }}>
                              <span style={{ fontSize:'1rem', lineHeight:1 }}>⬇️</span>
                              <span style={{ fontSize:'0.5rem', fontWeight:700, color:'#cbd5e1', letterSpacing:'0.02em' }}>DOWNLOAD</span>
                            </button>
                            <button onClick={e => { e.stopPropagation(); setDropModal({ sticker:s, packId:pack.id }); }}
                              style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'2px', background:'rgba(255,255,255,0.1)', border:'1px solid rgba(255,255,255,0.15)', borderRadius:'0.5rem', cursor:'pointer', padding:'0.35rem 0.2rem', color:'#fff' }}>
                              <span style={{ fontSize:'1rem', lineHeight:1 }}>💨</span>
                              <span style={{ fontSize:'0.5rem', fontWeight:700, color:'#cbd5e1', letterSpacing:'0.02em' }}>DROP LINK</span>
                            </button>
                            <button onClick={e => { e.stopPropagation(); setNoteModal({ sticker:s, packName:pack.name }); }}
                              style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'2px', background: stickerNotes[s.id] ? 'rgba(249,115,22,0.25)' : 'rgba(255,255,255,0.1)', border: stickerNotes[s.id] ? '1px solid rgba(249,115,22,0.5)' : '1px solid rgba(255,255,255,0.15)', borderRadius:'0.5rem', cursor:'pointer', padding:'0.35rem 0.2rem', color:'#fff' }}>
                              <span style={{ fontSize:'1rem', lineHeight:1 }}>📝</span>
                              <span style={{ fontSize:'0.5rem', fontWeight:700, color: stickerNotes[s.id] ? '#fed7aa' : '#cbd5e1', letterSpacing:'0.02em' }}>{stickerNotes[s.id] ? 'EDIT NOTE' : 'ADD NOTE'}</span>
                            </button>
                          </div>
                        )}

                        {/* Bottom bar — hidden on hover */}
                        {!isHovered && (
                          <div style={{ position:'absolute', bottom:0, left:0, right:0, padding:'0.4rem 0.5rem', background:'rgba(0,0,0,0.82)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                            <span style={{ fontSize:'0.58rem', color:'#fff', fontWeight:700, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'45px' }}>{s.emoji} {s.name}</span>
                            <div style={{ display:'flex', alignItems:'center', gap:'0.15rem' }}>
                              <button onClick={e => { e.stopPropagation(); setNoteModal({ sticker:s, packName:pack.name }); }}
                                style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.78rem', padding:'2px', lineHeight:1, color: stickerNotes[s.id] ? '#f97316' : '#64748b' }}>📝</button>
                              <StickerActions s={s} pack={pack} />
                            </div>
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                  )} {/* end age gate conditional */}
                </section>
                );
              })}

              {/* Paid packs (sports + adults only) */}
              {sportsPacks.length > 0 && (
                <div style={{ marginTop:'1.5rem' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:'0.5rem', marginBottom:'1rem' }}>
                    <span style={{ fontSize:'0.6rem', fontWeight:800, color:'#f59e0b', background:'rgba(245,158,11,0.12)', padding:'3px 10px', borderRadius:'999px', letterSpacing:'0.08em' }}>PREMIUM PACKS</span>
                    <span style={{ fontSize:'0.65rem', color:'#334155' }}>$0.99 one-time unlock</span>
                  </div>
                  {sportsPacks.map(pack => {
                    const owned = purchasedPacks.includes(pack.id);
                    const needsAge = pack.badge?.includes('ADULTS') && !ageVerified;
                    return (
                      <section key={pack.id} style={{ marginBottom:'2rem', background:'rgba(255,255,255,0.02)', border:`1px solid ${pack.color}33`, borderRadius:'1.25rem', padding:'1.1rem' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:'0.6rem', marginBottom:'0.85rem' }}>
                          <span style={{ fontSize:'1.4rem' }}>{pack.emoji}</span>
                          <div style={{ flex:1 }}>
                            <h2 style={{ fontWeight:900, fontSize:'1.05rem', color:'#fff', lineHeight:1 }}>{pack.name}</h2>
                            <p style={{ fontSize:'0.7rem', color:'#64748b', marginTop:'0.15rem' }}>{pack.tagline}</p>
                          </div>
                          {pack.badge && <span style={{ fontSize:'0.6rem', fontWeight:800, color:pack.color, background:`${pack.color}1a`, padding:'3px 9px', borderRadius:'999px', whiteSpace:'nowrap' }}>{pack.badge}</span>}
                          {!owned && (
                            <button
                              onClick={() => {
                                if (needsAge) { setShowAgeGate(true); return; }
                                fetch('/api/checkout', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ pack_id: pack.id }) })
                                  .then(r => r.json())
                                  .then(d => { if (d.checkout_url) window.location.href = d.checkout_url; else alert(d.error || 'Checkout unavailable'); })
                                  .catch(() => alert('Checkout unavailable'));
                              }}
                              style={{ padding:'0.45rem 1rem', background:`linear-gradient(135deg,${pack.color},${pack.color}99)`, border:'none', borderRadius:'999px', color:'#fff', fontWeight:800, fontSize:'0.78rem', cursor:'pointer', whiteSpace:'nowrap', flexShrink:0 }}>
                              {needsAge ? '🔞 Verify Age' : `Unlock $${pack.price?.toFixed(2)}`}
                            </button>
                          )}
                          {owned && <span style={{ fontSize:'0.65rem', fontWeight:800, color:'#22c55e', whiteSpace:'nowrap' }}>✓ Unlocked</span>}
                        </div>
                        {/* Content */}
                        {needsAge && !owned ? (
                          <div style={{ position:'relative', borderRadius:'0.75rem', overflow:'hidden', minHeight:'120px' }}>
                            <div style={{ filter:'blur(8px)', opacity:0.2, display:'grid', gridTemplateColumns:'repeat(6, 1fr)', gap:'0.4rem', pointerEvents:'none' }}>
                              {pack.stickers.slice(0, 6).map(s => (
                                <div key={s.id} style={{ background:'#fff', borderRadius:'0.65rem', aspectRatio:'1', overflow:'hidden' }}>
                                  <img src={s.image_url} alt={s.name} style={{ width:'100%', aspectRatio:'1', objectFit:'cover' }} />
                                </div>
                              ))}
                            </div>
                            <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', background:'rgba(0,0,0,0.6)' }}>
                              <div style={{ textAlign:'center' }}>
                                <div style={{ fontSize:'2rem' }}>🔞</div>
                                <p style={{ color:'#94a3b8', fontSize:'0.75rem', marginTop:'0.4rem' }}>Verify age to preview</p>
                              </div>
                            </div>
                          </div>
                        ) : !owned ? (
                          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(80px, 1fr))', gap:'0.4rem', opacity:0.6, filter:'blur(2px)', pointerEvents:'none' }}>
                            {pack.stickers.slice(0, 6).map(s => (
                              <div key={s.id} style={{ background:'#fff', borderRadius:'0.65rem', overflow:'hidden', aspectRatio:'1' }}>
                                <img src={s.image_url} alt={s.name} style={{ width:'100%', aspectRatio:'1', objectFit:'cover' }} />
                              </div>
                            ))}
                            <div style={{ borderRadius:'0.65rem', background:'rgba(255,255,255,0.06)', border:'1px dashed rgba(255,255,255,0.15)', aspectRatio:'1', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.2rem' }}>+{pack.stickers.length - 6}</div>
                          </div>
                        ) : (
                          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(90px, 1fr))', gap:'0.4rem' }}>
                            {pack.stickers.map(s => (
                              <div key={s.id} style={{ background:'#fff', borderRadius:'0.75rem', overflow:'hidden', position:'relative', cursor:'pointer' }} onClick={() => triggerSplatter(s)}>
                                <img src={s.image_url} alt={s.name} style={{ width:'100%', aspectRatio:'1', objectFit:'cover', display:'block' }} />
                                <div style={{ position:'absolute', bottom:0, left:0, right:0, padding:'0.3rem 0.4rem', background:'rgba(0,0,0,0.8)' }}>
                                  <span style={{ fontSize:'0.5rem', color:'#fff', fontWeight:700 }}>{s.emoji} {s.name}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>
      )}

      {/* POST MAKER TAB */}
      {tab === 'post' && !loading && <PostMaker packs={packs} />}
      {tab === 'post' && loading && <div style={{ textAlign:'center', padding:'4rem', color:'#334155' }}>Loading stickers…</div>}

      {/* MEMORY TAB */}
      {tab === 'memory' && <MemoryMaker onDrop={setDropModal} onDownload={download} />}

      {/* FREE STICKERS TAB */}
      {tab === 'free' && !loading && <FreePacks packs={packs} onDrop={setDropModal} />}
      {tab === 'free' && loading && <div style={{ textAlign:'center', padding:'4rem', color:'#334155' }}>Loading stickers…</div>}

      {/* BANNER GIF TAB */}
      {tab === 'banner' && <BannerMaker />}

      {/* BIZ CARD TAB */}
      {tab === 'biz' && <BizCardBuilder packs={packs} />}

      {/* CREATE TAB */}
      {tab === 'create' && (
        <main style={{ maxWidth:'680px', margin:'0 auto', padding:'2.5rem 1.25rem 6rem' }}>
          <div style={{ textAlign:'center', marginBottom:'2rem' }}>
            <div style={{ fontSize:'3.5rem', marginBottom:'0.6rem' }}>✨</div>
            <h1 style={{ fontWeight:900, fontSize:'clamp(1.75rem,5vw,2.5rem)', marginBottom:'0.5rem', background:'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>AI Sticker Creator</h1>
            <p style={{ color:'#64748b', fontSize:'0.92rem' }}>Describe any sticker in any language — AI designs it instantly.</p>
          </div>

          <div style={{ background:'rgba(139,92,246,0.08)', border:'1px solid rgba(139,92,246,0.25)', borderRadius:'1.5rem', padding:'1.75rem' }}>
            <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.65rem' }}>Choose Style</p>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'0.5rem', marginBottom:'1.25rem' }}>
              {STYLES.map(s => (
                <button key={s.id} onClick={() => setStyle(s.id)} style={{
                  padding:'0.6rem 0.4rem', borderRadius:'0.75rem', cursor:'pointer', textAlign:'center', transition:'all 0.15s',
                  border:`1px solid ${style === s.id ? '#8b5cf6' : 'rgba(255,255,255,0.07)'}`,
                  background: style === s.id ? 'rgba(139,92,246,0.25)' : 'rgba(255,255,255,0.03)',
                }}>
                  <div style={{ fontSize:'0.85rem', marginBottom:'0.2rem' }}>{s.label}</div>
                  <div style={{ fontSize:'0.65rem', color:'#64748b' }}>{s.desc}</div>
                </button>
              ))}
            </div>

            {/* Name sticker / describe toggle */}
            <div style={{ display:'flex', gap:'0.4rem', marginBottom:'1rem' }}>
              <button onClick={() => setNameMode(false)} style={{
                flex:1, padding:'0.5rem', borderRadius:'0.65rem', border:'none', cursor:'pointer', fontWeight:700, fontSize:'0.78rem',
                background: !nameMode ? 'rgba(139,92,246,0.3)' : 'rgba(255,255,255,0.05)',
                color: !nameMode ? '#c4b5fd' : '#475569',
              }}>✏️ Describe Sticker</button>
              <button onClick={() => setNameMode(true)} style={{
                flex:1, padding:'0.5rem', borderRadius:'0.65rem', border:'none', cursor:'pointer', fontWeight:700, fontSize:'0.78rem',
                background: nameMode ? 'rgba(236,72,153,0.3)' : 'rgba(255,255,255,0.05)',
                color: nameMode ? '#f9a8d4' : '#475569',
              }}>🔤 Name Sticker</button>
            </div>

            {nameMode ? (
              <>
                <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.5rem' }}>Enter a Name</p>
                <div style={{ display:'flex', gap:'0.6rem', marginBottom:'0.75rem' }}>
                  <input value={nameInput} onChange={e => setNameInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && generate()}
                    placeholder="e.g. Shannon, Mike, Bella, Coach T…"
                    style={{ flex:1, padding:'0.85rem 1rem', borderRadius:'0.8rem', border:'1px solid rgba(236,72,153,0.4)', background:'rgba(255,255,255,0.04)', color:'#fff', fontSize:'1rem', outline:'none', fontWeight:700 }} />
                  <button onClick={generate} disabled={genLoading || !nameInput.trim()} style={{
                    padding:'0.8rem 1.25rem', borderRadius:'0.8rem', border:'none', cursor:'pointer', fontWeight:800, fontSize:'0.9rem', whiteSpace:'nowrap',
                    background: (genLoading || !nameInput.trim()) ? '#1e1e30' : 'linear-gradient(135deg,#ec4899,#8b5cf6)',
                    color: (genLoading || !nameInput.trim()) ? '#475569' : '#fff', transition:'all 0.15s',
                  }}>{genLoading ? <span className="animate-spin" style={{ display:'inline-block' }}>✨</span> : '🔤 Make It'}</button>
                </div>
                <p style={{ fontSize:'0.7rem', color:'#334155', marginBottom:'0.5rem' }}>AI will render the name as a decorative sticker — pick a style above to match the vibe</p>
              </>
            ) : (
              <>
                <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.65rem' }}>Describe Your Sticker</p>
                <div style={{ display:'flex', gap:'0.6rem', marginBottom:'0.75rem' }}>
                  <input value={desc} onChange={e => setDesc(e.target.value)} onKeyDown={e => e.key === 'Enter' && generate()}
                    placeholder="e.g. a cat in a suit, my zodiac sign gemini, cute dragon…"
                    style={{ flex:1, padding:'0.8rem 1rem', borderRadius:'0.8rem', border:'1px solid rgba(139,92,246,0.35)', background:'rgba(255,255,255,0.04)', color:'#fff', fontSize:'0.9rem', outline:'none' }} />
                  <button onClick={generate} disabled={genLoading || !desc.trim()} style={{
                    padding:'0.8rem 1.25rem', borderRadius:'0.8rem', border:'none', cursor:'pointer', fontWeight:800, fontSize:'0.9rem', whiteSpace:'nowrap',
                    background: (genLoading || !desc.trim()) ? '#1e1e30' : 'linear-gradient(135deg,#8b5cf6,#ec4899)',
                    color: (genLoading || !desc.trim()) ? '#475569' : '#fff', transition:'all 0.15s',
                  }}>{genLoading ? <span className="animate-spin" style={{ display:'inline-block' }}>✨</span> : '✨ Create'}</button>
                </div>
              </>
            )}

            {genError && (
              <div style={{ background:'rgba(244,63,94,0.1)', border:'1px solid rgba(244,63,94,0.3)', borderRadius:'0.6rem', padding:'0.65rem 0.9rem', marginBottom:'0.75rem' }}>
                <p style={{ color:'#fb7185', fontSize:'0.82rem', margin:0 }}>⚠️ {genError}</p>
                {rateLimited && <button onClick={() => alert('Subscriptions launching soon!')} style={{ marginTop:'0.5rem', padding:'0.4rem 1rem', background:'#8b5cf6', color:'#fff', border:'none', borderRadius:'0.5rem', cursor:'pointer', fontWeight:700, fontSize:'0.78rem' }}>Unlock Unlimited →</button>}
              </div>
            )}

            {genLoading && <div style={{ textAlign:'center', padding:'2rem 0' }}><div className="animate-spin" style={{ display:'inline-block', fontSize:'2.5rem' }}>✨</div><p style={{ color:'#64748b', fontSize:'0.85rem', marginTop:'0.75rem' }}>AI is creating your sticker…</p></div>}

            {genResult && (
              <div className="animate-in">
                <div style={{ background:'#fff', borderRadius:'1.25rem', overflow:'hidden', maxWidth:'240px', margin:'0 auto 0.75rem' }}>
                  <img src={genResult.image_url} alt={genResult.name} style={{ width:'100%', display:'block' }} />
                  <div style={{ padding:'0.75rem 1rem', display:'flex', alignItems:'center', justifyContent:'space-between', borderTop:'1px solid #f1f5f9' }}>
                    <span style={{ color:'#111', fontWeight:800, fontSize:'0.9rem' }}>{genResult.emoji} {genResult.name}</span>
                    <span style={{ fontSize:'0.65rem', color:'#94a3b8' }}>StickerDrop.com</span>
                  </div>
                </div>
                <div style={{ display:'flex', gap:'0.5rem', maxWidth:'240px', margin:'0 auto' }}>
                  <button onClick={() => download(genResult.image_url, genResult.name)}
                    style={{ flex:1, padding:'0.55rem', background:'linear-gradient(90deg,#8b5cf6,#ec4899)', color:'#fff', border:'none', borderRadius:'0.6rem', cursor:'pointer', fontWeight:800, fontSize:'0.8rem' }}>
                    ⬇️ Save
                  </button>
                  <button onClick={() => setDropModal({ sticker: genResult, packId: 'custom' })}
                    style={{ flex:1, padding:'0.55rem', background:'rgba(139,92,246,0.2)', color:'#a78bfa', border:'1px solid rgba(139,92,246,0.3)', borderRadius:'0.6rem', cursor:'pointer', fontWeight:800, fontSize:'0.8rem' }}>
                    💨 Drop
                  </button>
                </div>
              </div>
            )}
            <p style={{ textAlign:'center', fontSize:'0.7rem', color:'#1e293b', marginTop:'1rem' }}>5 free AI stickers per day · Subscribe for unlimited · Powered by StickerDrop.com</p>
          </div>

          {history.length > 0 && (
            <div style={{ marginTop:'2rem' }}>
              <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#334155', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.75rem' }}>Recent Creations</p>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(110px, 1fr))', gap:'0.6rem' }}>
                {history.map((s, i) => (
                  <div key={i} style={{ background:'#fff', borderRadius:'0.9rem', overflow:'hidden', position:'relative' }}>
                    <img src={s.image_url} alt={s.name} loading="lazy" style={{ width:'100%', aspectRatio:'1', objectFit:'cover', display:'block', cursor:'pointer' }} onClick={() => download(s.image_url, s.name)} />
                    <div style={{ padding:'0.35rem', background:'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                      <span style={{ fontSize:'0.6rem', color:'#fff', fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.emoji} {s.name}</span>
                      <button onClick={() => setDropModal({ sticker: s, packId: 'custom' })} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.75rem', lineHeight:1 }}>💨</button>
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
        <main style={{ maxWidth:'900px', margin:'0 auto', padding:'2.5rem 1.25rem 6rem' }}>
          <div style={{ textAlign:'center', marginBottom:'2rem' }}>
            <h1 style={{ fontWeight:900, fontSize:'1.75rem', marginBottom:'0.4rem', background:'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>💖 My Saved Stickers</h1>
            <p style={{ color:'#475569', fontSize:'0.85rem' }}>Saved on this device · Use them in Post Maker · 💨 to send drops</p>
          </div>
          {favStickers.length === 0 ? (
            <div style={{ textAlign:'center', padding:'4rem 1rem', color:'#334155' }}>
              <div style={{ fontSize:'3rem', marginBottom:'1rem' }}>💭</div>
              <p style={{ fontSize:'1rem', marginBottom:'0.5rem', color:'#64748b' }}>No saved stickers yet</p>
              <p style={{ fontSize:'0.82rem', color:'#334155' }}>Browse packs and tap 🤍 to save stickers here</p>
              <button onClick={() => setTab('packs')} style={{ marginTop:'1.25rem', padding:'0.6rem 1.5rem', background:'linear-gradient(90deg,#7c3aed,#ec4899)', color:'#fff', border:'none', borderRadius:'0.75rem', cursor:'pointer', fontWeight:700, fontSize:'0.85rem' }}>Browse Packs →</button>
            </div>
          ) : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(140px, 1fr))', gap:'0.75rem' }}>
              {favStickers.map(s => {
                const pack = packs.find(p => p.stickers.some(ps => ps.id === s.id)) || { id:'unknown' };
                return (
                  <div key={s.id} style={{ background:'#fff', borderRadius:'1rem', overflow:'hidden', position:'relative' }}>
                    <StickerImage src={s.image_url} alt={s.name} emoji={s.emoji} style={{ width:'100%', aspectRatio:'1' }} />
                    <div style={{ position:'absolute', bottom:0, left:0, right:0, padding:'0.5rem 0.6rem', background:'rgba(0,0,0,0.82)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                      <span style={{ fontSize:'0.62rem', color:'#fff', fontWeight:700, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'65px' }}>{s.emoji} {s.name}</span>
                      <div style={{ display:'flex', gap:'0.2rem', flexShrink:0 }}>
                        <button onClick={() => { const a = document.createElement('a'); a.href = s.image_url; a.download = `${s.name}.png`; a.target='_blank'; a.click(); }} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.88rem', lineHeight:1 }}>⬇️</button>
                        <button onClick={() => toggleFav(s.id)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.88rem', lineHeight:1 }}>💔</button>
                        <button onClick={() => setDropModal({ sticker: s, packId: pack.id })} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.88rem', lineHeight:1 }}>💨</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      <footer style={{ textAlign:'center', padding:'2rem 1rem', color:'#1e293b', fontSize:'0.72rem', borderTop:'1px solid rgba(255,255,255,0.05)' }}>
        <strong style={{ color:'#334155' }}>StickerDrop.com</strong> — Drop Your Vibe · AI Stickers © 2026
      </footer>

      {showScanner && <QRScannerModal onClose={() => setShowScanner(false)} />}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   CARD IMAGE GENERATOR  — Canvas → PNG → Web Share API
════════════════════════════════════════════════════════════════════════════ */
async function generateCardImage(card) {
  const W = 1080, H = 1400;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const c = card.color || '#7c3aed';

  // Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#08080f');
  bg.addColorStop(0.5, '#12042a');
  bg.addColorStop(1, '#020c1b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Header band
  const hh = 440;
  const hGrad = ctx.createLinearGradient(0, 0, W, hh);
  hGrad.addColorStop(0, c);
  hGrad.addColorStop(1, c + '88');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, W, hh);

  // Draw sticker image if present
  if (card.sticker_url) {
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image(); i.crossOrigin = 'anonymous';
        i.onload = () => res(i); i.onerror = rej;
        i.src = card.sticker_url;
      });
      const r = 90, cx2 = W / 2, cy2 = 130;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx2, cy2, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, cx2 - r, cy2 - r, r * 2, r * 2);
      ctx.restore();
    } catch {}
  }

  // Name
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 78px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
  ctx.fillText(card.name || '', W / 2, card.sticker_url ? 310 : 220);
  let nameBase = card.sticker_url ? 310 : 220;

  if (card.title) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 46px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
    ctx.fillText(card.title, W / 2, nameBase + 70);
    nameBase += 70;
  }
  if (card.company) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '400 38px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
    ctx.fillText(card.company, W / 2, nameBase + 56);
  }

  // Body content
  const lx = 90;
  let y = hh + 80;

  const wrapText = (text, x, maxY, maxW, lineH, style, align = 'left') => {
    ctx.fillStyle = style;
    ctx.textAlign = align;
    const words = text.split(' ');
    let line = '';
    for (const w of words) {
      const t = line + w + ' ';
      if (ctx.measureText(t).width > maxW && line) {
        ctx.fillText(line.trim(), x, y);
        y = Math.min(y + lineH, maxY);
        line = w + ' ';
      } else { line = t; }
    }
    if (line.trim()) { ctx.fillText(line.trim(), x, y); y += lineH; }
    ctx.textAlign = 'left';
  };

  const sectionLabel = (text) => {
    ctx.fillStyle = '#475569';
    ctx.font = '800 24px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(text, lx, y);
    y += 48;
  };

  // Bio
  if (card.bio) {
    ctx.font = '400 36px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
    wrapText(card.bio, W / 2, H - 200, W - 160, 52, '#94a3b8', 'center');
    y += 28;
  }

  // Contact
  if (card.email || card.phone || card.website) {
    sectionLabel('CONTACT');
    ctx.font = '600 38px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
    if (card.email)   { ctx.fillStyle = '#c4b5fd'; ctx.fillText(`📧  ${card.email}`,   lx, y); y += 58; }
    if (card.phone)   { ctx.fillStyle = '#c4b5fd'; ctx.fillText(`📞  ${card.phone}`,   lx, y); y += 58; }
    if (card.website) { ctx.fillStyle = '#c4b5fd'; ctx.fillText(`🌐  ${card.website}`, lx, y); y += 58; }
    y += 28;
  }

  // Payment
  const pays = Object.entries(card.payment || {}).filter(([, v]) => v);
  if (pays.length > 0) {
    sectionLabel('PAY ME');
    const payLabels = { cashapp:'💚 Cash App', venmo:'💙 Venmo', paypal:'💛 PayPal', zelle:'🟣 Zelle', square:'🟦 Square' };
    ctx.font = '600 36px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(pays.map(([k]) => payLabels[k] || k).join('   ·   '), lx, y);
    y += 60;
  }

  // Divider
  ctx.fillStyle = 'rgba(124,58,237,0.3)';
  ctx.fillRect(lx, H - 130, W - lx * 2, 1);

  // Branding
  ctx.textAlign = 'center';
  ctx.fillStyle = '#334155';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
  ctx.fillText('Powered by StickerDrop.com', W / 2, H - 80);

  return canvas;
}

function CardImagePreview({ card }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    generateCardImage(card).then(canvas => {
      if (alive) setSrc(canvas.toDataURL('image/png'));
    }).catch(() => {});
    return () => { alive = false; };
  }, [card]);
  if (!src) return <div style={{ height:120, borderRadius:'0.75rem', background:'rgba(255,255,255,0.04)', display:'flex', alignItems:'center', justifyContent:'center', color:'#475569', fontSize:'0.8rem' }}>Generating preview…</div>;
  return <img src={src} alt="Your business card" style={{ width:'100%', borderRadius:'0.75rem', boxShadow:'0 4px 24px rgba(0,0,0,0.4)' }} />;
}

async function shareCardImage(card, setSharing) {
  if (setSharing) setSharing(true);
  try {
    const canvas = await generateCardImage(card);
    await new Promise((res, rej) => canvas.toBlob(async (blob) => {
      if (!blob) { rej(new Error('blob failed')); return; }
      const slug = (card.name || 'card').replace(/\s+/g, '-');
      const file = new File([blob], `${slug}-business-card.png`, { type: 'image/png' });
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: `${card.name || 'Business'} Card` });
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `${slug}-business-card.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
        }
        res();
      } catch (e) { rej(e); }
    }, 'image/png'));
  } catch (e) {
    if (e?.name !== 'AbortError') console.error('Share card image failed', e);
  } finally {
    if (setSharing) setSharing(false);
  }
}

/* ════════════════════════════════════════════════════════════════════════════
   BIZ CARD VIEW PAGE  (/card/:id)
════════════════════════════════════════════════════════════════════════════ */
function BizCardViewPage({ cardId }) {
  const [card, setCard]       = useState(null);
  const [status, setStatus]   = useState('loading');
  const [vcardDone, setVcardDone] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    fetch(`/api/biz-card/${cardId}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => { setCard(d); setStatus('loaded'); })
      .catch(() => setStatus('error'));
  }, [cardId]);

  useEffect(() => {
    if (status !== 'loaded') return;
    fetch(`/api/biz-card/${cardId}/view`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ referrer: document.referrer }),
    }).catch(() => {});
  }, [status, cardId]);

  const bg = 'linear-gradient(145deg,#08080f 0%,#12042a 50%,#020c1b 100%)';
  const cardUrl = typeof window !== 'undefined' ? window.location.href : '';
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(cardUrl)}`;

  const shareCard = () => {
    const name = card?.name || 'Business Card';
    if (navigator.share) {
      navigator.share({ title:`${name} — Digital Business Card`, text:`Check out ${name}'s digital business card!`, url: cardUrl }).catch(()=>{});
    } else {
      navigator.clipboard?.writeText(cardUrl);
    }
  };

  const downloadVCard = () => {
    if (!card) return;
    const lines = [
      'BEGIN:VCARD', 'VERSION:3.0',
      `FN:${card.name || ''}`,
      card.title ? `TITLE:${card.title}` : '',
      card.company ? `ORG:${card.company}` : '',
      card.phone ? `TEL:${card.phone}` : '',
      card.email ? `EMAIL:${card.email}` : '',
      card.website ? `URL:${card.website}` : '',
      `URL;type=pref:${cardUrl}`,
      'END:VCARD',
    ].filter(Boolean).join('\r\n');
    const blob = new Blob([lines], { type:'text/vcard' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(card.name||'card').replace(/\s+/g,'_')}.vcf`;
    a.click();
    setVcardDone(true);
    setTimeout(() => setVcardDone(false), 3000);
  };

  if (status === 'loading') return (
    <div style={{ minHeight:'100vh', background:bg, display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div className="animate-spin" style={{ fontSize:'3rem' }}>✨</div>
    </div>
  );
  if (status === 'error') return (
    <div style={{ minHeight:'100vh', background:bg, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', textAlign:'center', padding:'2rem' }}>
      <div style={{ fontSize:'4rem', marginBottom:'1rem' }}>💼</div>
      <h1 style={{ color:'#fff', fontWeight:900, fontSize:'1.5rem' }}>Card not found</h1>
      <p style={{ color:'#64748b', marginTop:'0.5rem' }}>This card may have expired. Ask for a new link.</p>
      <a href="/" style={{ marginTop:'1.5rem', padding:'0.7rem 1.8rem', background:'linear-gradient(135deg,#8b5cf6,#ec4899)', color:'#fff', borderRadius:'999px', fontWeight:800, fontSize:'0.9rem', textDecoration:'none' }}>Make Your Own Card →</a>
    </div>
  );

  const c = card.color || '#7c3aed';
  const paymentIcons = { cashapp:'💚', venmo:'💙', paypal:'💛', zelle:'🟣', square:'🟦' };
  const paymentLabels = { cashapp:'Cash App', venmo:'Venmo', paypal:'PayPal', zelle:'Zelle', square:'Square' };
  const socialIcons = { instagram:'📷', tiktok:'🎵', linkedin:'💼', twitter:'🐦', website:'🌐', youtube:'▶️' };

  return (
    <div style={{ minHeight:'100vh', background:bg, display:'flex', flexDirection:'column', alignItems:'center', padding:'2rem 1rem 4rem' }}>
      <div style={{ alignSelf:'stretch', display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'1.5rem' }}>
        <button onClick={() => history.length > 1 ? history.back() : window.location.href = '/'} style={{ display:'flex', alignItems:'center', gap:'0.4rem', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', color:'rgba(255,255,255,0.7)', borderRadius:'0.7rem', padding:'0.5rem 0.9rem', fontSize:'0.82rem', fontWeight:700, cursor:'pointer' }}>← Back</button>
        <a href="/" style={{ fontWeight:900, fontSize:'0.9rem', background:'linear-gradient(90deg,#a78bfa,#f472b6)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', textDecoration:'none' }}>🎨 StickerDrop</a>
      </div>

      <div style={{ width:'100%', maxWidth:'400px', background:'#0d0d1a', border:`1px solid ${c}44`, borderRadius:'2rem', overflow:'hidden', boxShadow:`0 0 80px ${c}44` }}>
        {/* Header band */}
        <div style={{ background:`linear-gradient(135deg,${c},${c}88)`, padding:'2rem 1.5rem 1.5rem', textAlign:'center', position:'relative' }}>
          {card.sticker_url && (
            <div style={{ width:'90px', height:'90px', borderRadius:'50%', overflow:'hidden', background:'#fff', margin:'0 auto 0.9rem', border:'3px solid rgba(255,255,255,0.4)', boxShadow:'0 4px 20px rgba(0,0,0,0.3)' }}>
              <img src={card.sticker_url} alt="brand" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
            </div>
          )}
          <h1 style={{ fontWeight:900, fontSize:'1.6rem', color:'#fff', marginBottom:'0.25rem' }}>{card.name}</h1>
          {card.title && <p style={{ color:'rgba(255,255,255,0.85)', fontSize:'0.9rem', fontWeight:600 }}>{card.title}</p>}
          {card.company && <p style={{ color:'rgba(255,255,255,0.65)', fontSize:'0.8rem', marginTop:'0.2rem' }}>{card.company}</p>}
        </div>

        {/* Share as Image — PRIMARY action, most visible */}
        <div style={{ padding:'1rem 1.25rem', background:`${c}0f`, borderBottom:`1px solid ${c}25` }}>
          <button
            onClick={() => shareCardImage(card, setSharing)}
            disabled={sharing}
            style={{ width:'100%', padding:'0.8rem', borderRadius:'0.85rem', border:'none', cursor: sharing ? 'default' : 'pointer', fontWeight:900, fontSize:'0.95rem', background: sharing ? '#1e1e30' : `linear-gradient(135deg,${c},${c}bb)`, color: sharing ? '#475569' : '#fff', marginBottom:'0.5rem', transition:'opacity 0.15s' }}>
            {sharing ? '⏳ Creating image…' : '📤 Share Card as Image'}
          </button>
          <p style={{ fontSize:'0.65rem', color:'#475569', textAlign:'center', margin:0 }}>Posts directly to Facebook, Instagram, texts — no link, just your card</p>
        </div>

        {/* Forward link — secondary action */}
        <div style={{ padding:'0.75rem 1.25rem', background:`${c}08`, borderBottom:`1px solid ${c}18` }}>
          <p style={{ fontSize:'0.6rem', fontWeight:800, color:'#475569', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.45rem', textAlign:'center' }}>📤 Know someone who needs this?</p>
          <button
            onClick={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                navigator.share({ title:`${card.name} — Digital Business Card`, text:`Check out ${card.name}'s digital business card!`, url: cardUrl }).catch(()=>{});
              } else {
                navigator.clipboard?.writeText(cardUrl);
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 2500);
              }
            }}
            style={{ width:'100%', padding:'0.6rem', borderRadius:'0.75rem', border:`1px solid ${c}33`, background:`${c}12`, color:'#94a3b8', fontWeight:800, fontSize:'0.85rem', cursor:'pointer' }}>
            {copiedUrl ? '✅ Link Copied — Paste to Forward!' : (typeof navigator !== 'undefined' && navigator.share) ? `🔗 Forward ${card.name}'s Card Link` : `📋 Copy to Forward This Card`}
          </button>
        </div>

        <div style={{ padding:'1.5rem' }}>
          {card.bio && <p style={{ color:'#94a3b8', fontSize:'0.85rem', lineHeight:1.55, marginBottom:'1.25rem', textAlign:'center' }}>{card.bio}</p>}

          {/* Contact */}
          {(card.email || card.phone || card.website) && (
            <div style={{ display:'flex', flexDirection:'column', gap:'0.5rem', marginBottom:'1.25rem' }}>
              {card.email && <a href={`mailto:${card.email}`} style={{ display:'flex', alignItems:'center', gap:'0.6rem', color:'#c4b5fd', fontSize:'0.85rem', fontWeight:600, textDecoration:'none' }}>📧 {card.email}</a>}
              {card.phone && <a href={`tel:${card.phone}`} style={{ display:'flex', alignItems:'center', gap:'0.6rem', color:'#c4b5fd', fontSize:'0.85rem', fontWeight:600, textDecoration:'none' }}>📞 {card.phone}</a>}
              {card.website && <a href={card.website.startsWith('http') ? card.website : `https://${card.website}`} target="_blank" rel="noreferrer" style={{ display:'flex', alignItems:'center', gap:'0.6rem', color:'#c4b5fd', fontSize:'0.85rem', fontWeight:600, textDecoration:'none' }}>🌐 {card.website}</a>}
            </div>
          )}

          {/* Payment links */}
          {card.payment && Object.entries(card.payment).filter(([,v]) => v).length > 0 && (
            <div style={{ marginBottom:'1.25rem' }}>
              <p style={{ fontSize:'0.65rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.6rem' }}>Pay Me</p>
              <div style={{ display:'flex', flexWrap:'wrap', gap:'0.5rem' }}>
                {Object.entries(card.payment).filter(([,v]) => v).map(([key, val]) => (
                  <a key={key} href={val.startsWith('http') ? val : `https://${val}`} target="_blank" rel="noreferrer"
                    style={{ display:'flex', alignItems:'center', gap:'0.4rem', padding:'0.5rem 1rem', background:`${c}22`, border:`1px solid ${c}44`, borderRadius:'999px', color:'#fff', fontSize:'0.8rem', fontWeight:700, textDecoration:'none' }}>
                    {paymentIcons[key] || '💳'} {paymentLabels[key] || key}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Social */}
          {card.social && Object.entries(card.social).filter(([,v]) => v).length > 0 && (
            <div style={{ marginBottom:'1.5rem' }}>
              <p style={{ fontSize:'0.65rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.6rem' }}>Find Me</p>
              <div style={{ display:'flex', flexWrap:'wrap', gap:'0.5rem' }}>
                {Object.entries(card.social).filter(([,v]) => v).map(([key, val]) => (
                  <a key={key} href={val.startsWith('http') ? val : `https://${val}`} target="_blank" rel="noreferrer"
                    style={{ display:'flex', alignItems:'center', gap:'0.35rem', padding:'0.45rem 0.9rem', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'999px', color:'#94a3b8', fontSize:'0.78rem', fontWeight:600, textDecoration:'none' }}>
                    {socialIcons[key] || '🔗'} {val.replace(/^https?:\/\//, '')}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Share buttons */}
          <div style={{ marginBottom:'1.25rem' }}>
            <button onClick={downloadVCard}
              style={{ width:'100%', padding:'0.75rem', borderRadius:'0.85rem', border:`1px solid ${c}44`, cursor:'pointer', fontWeight:900, fontSize:'0.9rem', background:`${c}22`, color:'#fff', marginBottom:'0.6rem' }}>
              {vcardDone ? '✅ Saved to Contacts!' : '📇 Save Contact (add to phone)'}
            </button>
            <ShareButtons url={cardUrl} name={card.name || ''} />
          </div>

          {/* QR code */}
          <div style={{ textAlign:'center', padding:'1rem', background:'rgba(255,255,255,0.03)', borderRadius:'1rem', border:'1px solid rgba(255,255,255,0.06)' }}>
            <img src={qr} alt="QR code" style={{ width:'100px', height:'100px', borderRadius:'0.5rem', background:'#fff', padding:'6px' }} />
            <p style={{ fontSize:'0.65rem', color:'#475569', marginTop:'0.5rem' }}>Scan to save this card</p>
            <button onClick={() => { navigator.clipboard?.writeText(cardUrl); }}
              style={{ marginTop:'0.5rem', padding:'0.4rem 1.2rem', background:`${c}22`, border:`1px solid ${c}44`, color:'#c4b5fd', borderRadius:'999px', cursor:'pointer', fontSize:'0.72rem', fontWeight:700 }}>
              📋 Copy Card Link
            </button>
          </div>
        </div>
      </div>

      <p style={{ marginTop:'1.5rem', fontSize:'0.72rem', color:'#334155' }}>Powered by <a href="/" style={{ color:'#7c3aed', fontWeight:700, textDecoration:'none' }}>StickerDrop.com</a></p>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   BIZ CARD BUILDER  (tab inside store)
════════════════════════════════════════════════════════════════════════════ */
const BRAND_COLORS = ['#7c3aed','#ec4899','#f97316','#10b981','#0ea5e9','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#84cc16'];

function BizCardBuilder({ packs }) {
  const [form, setForm] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sd_bizcard') || 'null') || {}; } catch { return {}; }
  });
  const [saving, setSaving]       = useState(false);
  const [saved, setSaved]         = useState(null); // { id, url }
  const [copied, setCopied]       = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [attachMode, setAttachMode] = useState(getCardAttachMode);
  const [stats, setStats]         = useState(null);
  const [sharing, setSharing]     = useState(false);

  useEffect(() => {
    const id = saved?.id || getSavedCardId();
    if (!id) return;
    fetch(`/api/biz-card/${id}/stats`)
      .then(r => r.json())
      .then(setStats)
      .catch(() => {});
  }, [saved]);

  const setMode = (m) => {
    setAttachMode(m);
    try { localStorage.setItem('sd_card_attach', m); } catch {}
  };

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));
  const setPayment = (key, val) => setForm(f => ({ ...f, payment: { ...(f.payment||{}), [key]: val } }));
  const setSocial = (key, val) => setForm(f => ({ ...f, social: { ...(f.social||{}), [key]: val } }));

  const save = async () => {
    if (!form.name?.trim()) { alert('Add your name first.'); return; }
    setSaving(true);
    try {
      const r = await fetch('/api/biz-card', {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify(form),
      });
      const d = await r.json();
      const full = { ...d, link: `${window.location.origin}/card/${d.id}` };
      setSaved(full);
      localStorage.setItem('sd_bizcard', JSON.stringify(form));
      localStorage.setItem('sd_card_url', full.link);
    } catch { alert('Could not save card. Try again.'); }
    setSaving(false);
  };

  const copy = (text) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const invoiceFooter = saved
    ? `---\n${form.name || ''}${form.title ? ` · ${form.title}` : ''}${form.company ? ` · ${form.company}` : ''}\n${form.email || ''}${form.phone ? ` · ${form.phone}` : ''}\nDigital Business Card: ${saved.link}`
    : '';

  const inputStyle = { width:'100%', padding:'0.65rem 0.85rem', borderRadius:'0.7rem', border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#fff', fontSize:'0.88rem', outline:'none', boxSizing:'border-box' };
  const labelStyle = { fontSize:'0.68rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', display:'block', marginBottom:'0.35rem' };

  const [subChecking, setSubChecking] = useState(false);
  const isSubscribed = true; // payments not yet active — open access

  const subscribe = async () => {
    setSubChecking(true);
    try {
      const r = await fetch('/api/checkout', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify({ pack_id:'biz_monthly' }) });
      const d = await r.json();
      if (d.url) { window.location.href = d.url; return; }
      alert(d.error || 'Could not start checkout.');
    } catch { alert('Could not connect. Try again.'); }
    setSubChecking(false);
  };

  if (!isSubscribed) {
    return (
      <main style={{ maxWidth:'520px', margin:'0 auto', padding:'3rem 1.25rem 6rem', textAlign:'center' }}>
        <div style={{ fontSize:'3.5rem', marginBottom:'0.75rem' }}>💼</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.75rem,5vw,2.4rem)', marginBottom:'0.5rem', background:'linear-gradient(90deg,#a78bfa,#10b981)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Digital Business Card</h1>
        <p style={{ color:'#64748b', fontSize:'0.9rem', marginBottom:'2.5rem' }}>Your permanent link — share it everywhere.</p>

        <div style={{ background:'linear-gradient(145deg,rgba(124,58,237,0.15),rgba(16,185,129,0.08))', border:'1px solid rgba(124,58,237,0.35)', borderRadius:'1.5rem', padding:'2rem 1.5rem', marginBottom:'1.5rem' }}>
          <div style={{ fontWeight:900, fontSize:'2.5rem', color:'#fff', lineHeight:1, marginBottom:'0.25rem' }}>$0.99</div>
          <div style={{ color:'#94a3b8', fontSize:'0.85rem', marginBottom:'1.75rem' }}>per month · cancel anytime</div>
          <ul style={{ listStyle:'none', padding:0, margin:'0 0 1.75rem', display:'flex', flexDirection:'column', gap:'0.65rem', textAlign:'left' }}>
            {[
              '💼 Permanent shareable card link',
              '✏️ Edit your info anytime',
              '📊 See how many people viewed it',
              '📎 Attach to every sticker drop automatically',
              '🔗 Works in texts, DMs & invoices',
            ].map(f => (
              <li key={f} style={{ display:'flex', alignItems:'center', gap:'0.6rem', color:'#cbd5e1', fontSize:'0.88rem' }}>
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <button onClick={subscribe} disabled={subChecking} style={{ width:'100%', padding:'0.9rem', borderRadius:'999px', border:'none', background: subChecking ? 'rgba(255,255,255,0.1)' : 'linear-gradient(135deg,#7c3aed,#10b981)', color:'#fff', fontWeight:900, fontSize:'1rem', cursor: subChecking ? 'default' : 'pointer', transition:'opacity 0.15s' }}>
            {subChecking ? '⏳ Loading...' : '🚀 Subscribe for $0.99/mo'}
          </button>
        </div>
        <p style={{ color:'#475569', fontSize:'0.75rem' }}>Secure checkout via Square. Your card is charged $0.99 today and renews monthly.</p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth:'680px', margin:'0 auto', padding:'2.5rem 1.25rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'2rem' }}>
        <div style={{ fontSize:'3rem', marginBottom:'0.5rem' }}>💼</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.75rem,5vw,2.5rem)', marginBottom:'0.5rem', background:'linear-gradient(90deg,#a78bfa,#10b981)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Digital Business Card</h1>
        <p style={{ color:'#64748b', fontSize:'0.88rem' }}>Create once — share with every invoice, text, and DM.</p>
      </div>

      {/* Card attach preference */}
      <div style={{ background:'rgba(16,185,129,0.07)', border:'1px solid rgba(16,185,129,0.2)', borderRadius:'1.25rem', padding:'1rem', marginBottom:'1.25rem' }}>
        <p style={{ fontWeight:800, color:'#fff', fontSize:'0.88rem', marginBottom:'0.75rem' }}>📇 When should your card be attached?</p>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'0.4rem' }}>
          {[
            { id:'auto', label:'Always',       icon:'🔄', desc:'Auto-attach every time' },
            { id:'ask',  label:'Ask me',        icon:'❓', desc:'I decide each time' },
            { id:'never',label:'Never',         icon:'🚫', desc:'Keep card separate' },
          ].map(opt => (
            <button key={opt.id} onClick={() => setMode(opt.id)} style={{ padding:'0.6rem 0.35rem', borderRadius:'0.8rem', border:`1px solid ${attachMode===opt.id ? 'rgba(16,185,129,0.6)' : 'rgba(255,255,255,0.08)'}`, background: attachMode===opt.id ? 'rgba(16,185,129,0.18)' : 'rgba(255,255,255,0.03)', cursor:'pointer', textAlign:'center' }}>
              <div style={{ fontSize:'1.1rem', marginBottom:'0.2rem' }}>{opt.icon}</div>
              <div style={{ fontWeight:800, color: attachMode===opt.id ? '#34d399' : '#94a3b8', fontSize:'0.75rem' }}>{opt.label}</div>
              <div style={{ fontSize:'0.6rem', color:'#475569', marginTop:'0.1rem', lineHeight:1.3 }}>{opt.desc}</div>
            </button>
          ))}
        </div>
        {attachMode !== 'never' && !getSavedCardUrl() && (
          <p style={{ fontSize:'0.7rem', color:'#64748b', marginTop:'0.6rem', textAlign:'center' }}>👇 Create your card below — then it will attach automatically when you share stickers</p>
        )}
        {attachMode !== 'never' && getSavedCardUrl() && (
          <p style={{ fontSize:'0.7rem', color:'#34d399', marginTop:'0.6rem', textAlign:'center' }}>✅ Card saved — {attachMode === 'auto' ? 'will attach automatically when you drop or share stickers' : 'you\'ll be asked each time you share'}</p>
        )}
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
        {/* Basic info */}
        <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1.25rem', padding:'1.25rem', display:'flex', flexDirection:'column', gap:'0.75rem' }}>
          <p style={{ fontWeight:800, color:'#fff', fontSize:'0.9rem', marginBottom:'0.25rem' }}>Your Info</p>
          <div><label style={labelStyle}>Full Name *</label><input value={form.name||''} onChange={e=>set('name',e.target.value)} placeholder="Shanon Williams" style={inputStyle}/></div>
          <div><label style={labelStyle}>Title / Role</label><input value={form.title||''} onChange={e=>set('title',e.target.value)} placeholder="Licensed Electrician · Contractor · Realtor…" style={inputStyle}/></div>
          <div><label style={labelStyle}>Company</label><input value={form.company||''} onChange={e=>set('company',e.target.value)} placeholder="SW Electric LLC" style={inputStyle}/></div>
          <div><label style={labelStyle}>Bio / Tagline</label><input value={form.bio||''} onChange={e=>set('bio',e.target.value)} placeholder="Serving Dallas · Licensed & Insured · Free estimates" style={inputStyle}/></div>
        </div>

        {/* Contact */}
        <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1.25rem', padding:'1.25rem', display:'flex', flexDirection:'column', gap:'0.75rem' }}>
          <p style={{ fontWeight:800, color:'#fff', fontSize:'0.9rem', marginBottom:'0.25rem' }}>Contact</p>
          <div><label style={labelStyle}>Email</label><input value={form.email||''} onChange={e=>set('email',e.target.value)} placeholder="you@email.com" style={inputStyle}/></div>
          <div><label style={labelStyle}>Phone</label><input value={form.phone||''} onChange={e=>set('phone',e.target.value)} placeholder="(555) 000-0000" style={inputStyle}/></div>
          <div><label style={labelStyle}>Website</label><input value={form.website||''} onChange={e=>set('website',e.target.value)} placeholder="mysite.com" style={inputStyle}/></div>
        </div>

        {/* Payment links */}
        <div style={{ background:'rgba(16,185,129,0.06)', border:'1px solid rgba(16,185,129,0.2)', borderRadius:'1.25rem', padding:'1.25rem', display:'flex', flexDirection:'column', gap:'0.75rem' }}>
          <p style={{ fontWeight:800, color:'#fff', fontSize:'0.9rem', marginBottom:'0.25rem' }}>💳 Payment Links <span style={{ fontSize:'0.72rem', color:'#10b981', fontWeight:600 }}>(goes on your invoice)</span></p>
          {[['cashapp','Cash App tag (e.g. $yourname)'],['venmo','Venmo handle (@yourname)'],['paypal','PayPal.me link'],['zelle','Zelle email or phone'],['square','Square payment link']].map(([k,ph]) => (
            <div key={k}><label style={labelStyle}>{k.charAt(0).toUpperCase()+k.slice(1)}</label><input value={(form.payment||{})[k]||''} onChange={e=>setPayment(k,e.target.value)} placeholder={ph} style={inputStyle}/></div>
          ))}
        </div>

        {/* Social */}
        <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1.25rem', padding:'1.25rem', display:'flex', flexDirection:'column', gap:'0.75rem' }}>
          <p style={{ fontWeight:800, color:'#fff', fontSize:'0.9rem', marginBottom:'0.25rem' }}>Social</p>
          {[['instagram','Instagram URL or @handle'],['tiktok','TikTok URL or @handle'],['linkedin','LinkedIn URL'],['youtube','YouTube channel URL']].map(([k,ph]) => (
            <div key={k}><label style={labelStyle}>{k.charAt(0).toUpperCase()+k.slice(1)}</label><input value={(form.social||{})[k]||''} onChange={e=>setSocial(k,e.target.value)} placeholder={ph} style={inputStyle}/></div>
          ))}
        </div>

        {/* Brand */}
        <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1.25rem', padding:'1.25rem' }}>
          <p style={{ fontWeight:800, color:'#fff', fontSize:'0.9rem', marginBottom:'0.9rem' }}>Brand Color & Sticker</p>
          <div style={{ display:'flex', gap:'0.5rem', flexWrap:'wrap', marginBottom:'1rem' }}>
            {BRAND_COLORS.map(c => (
              <button key={c} onClick={() => set('color',c)} style={{ width:'32px', height:'32px', borderRadius:'50%', background:c, border:`3px solid ${(form.color||'#7c3aed')===c ? '#fff' : 'transparent'}`, cursor:'pointer' }} />
            ))}
          </div>
          <p style={{ fontSize:'0.72rem', color:'#64748b', marginBottom:'0.6rem' }}>Pick a sticker as your brand icon (optional)</p>
          <button onClick={() => setPickerOpen(o=>!o)} style={{ padding:'0.5rem 1.2rem', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', color:'#94a3b8', borderRadius:'0.7rem', cursor:'pointer', fontSize:'0.82rem', fontWeight:700 }}>
            {form.sticker_url ? '✅ Sticker chosen — change' : '🎨 Pick a sticker'}
          </button>
          {pickerOpen && (
            <div style={{ marginTop:'0.75rem', maxHeight:'200px', overflowY:'auto', display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(60px,1fr))', gap:'0.4rem' }}>
              {packs.flatMap(p=>p.stickers).map(s => (
                <button key={s.id} onClick={() => { set('sticker_url', s.image_url); setPickerOpen(false); }}
                  style={{ background:'#fff', border:`2px solid ${form.sticker_url===s.image_url ? (form.color||'#7c3aed') : 'transparent'}`, borderRadius:'0.5rem', overflow:'hidden', cursor:'pointer', padding:0 }}>
                  <img src={s.image_url} alt={s.name} style={{ width:'100%', aspectRatio:'1', objectFit:'cover', display:'block' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Card Analytics */}
        {stats && (stats.total > 0 || getSavedCardId()) && (
          <div style={{ background:'rgba(139,92,246,0.07)', border:'1px solid rgba(139,92,246,0.2)', borderRadius:'1.25rem', padding:'1.25rem' }}>
            <p style={{ fontWeight:900, color:'#fff', fontSize:'0.9rem', marginBottom:'0.9rem' }}>📊 Your Card Stats</p>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:'0.6rem', marginBottom:'1rem' }}>
              {[
                { label:'Total Views', value: stats.total, color:'#a78bfa' },
                { label:'Mobile',      value: stats.mobile,  color:'#34d399' },
                { label:'Desktop',     value: stats.desktop, color:'#60a5fa' },
              ].map(({label,value,color}) => (
                <div key={label} style={{ textAlign:'center', background:'rgba(255,255,255,0.04)', borderRadius:'0.75rem', padding:'0.75rem' }}>
                  <div style={{ fontSize:'1.5rem', fontWeight:900, color }}>{value}</div>
                  <div style={{ fontSize:'0.6rem', color:'#64748b', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em' }}>{label}</div>
                </div>
              ))}
            </div>
            {/* 7-day bar chart */}
            <p style={{ fontSize:'0.62rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.5rem' }}>Views — Last 7 Days</p>
            <div style={{ display:'flex', gap:'0.3rem', alignItems:'flex-end', height:'54px' }}>
              {Object.entries(stats.byDay).map(([day, count]) => {
                const max = Math.max(...Object.values(stats.byDay), 1);
                const h = Math.max(4, Math.round((count / max) * 46));
                return (
                  <div key={day} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:'3px' }}>
                    <div title={`${count} view${count!==1?'s':''}`} style={{ width:'100%', height:`${h}px`, background:'linear-gradient(to top,#8b5cf6,#a78bfa)', borderRadius:'3px 3px 0 0', minHeight:'4px' }} />
                    <div style={{ fontSize:'0.48rem', color:'#334155', fontVariantNumeric:'tabular-nums' }}>{day.slice(5)}</div>
                  </div>
                );
              })}
            </div>
            {stats.referrers?.length > 0 && (
              <div style={{ marginTop:'0.85rem' }}>
                <p style={{ fontSize:'0.62rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.4rem' }}>Where Views Are Coming From</p>
                {stats.referrers.map(r => (
                  <div key={r.host} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'0.3rem 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                    <span style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{r.host || 'Direct / Unknown'}</span>
                    <span style={{ fontSize:'0.75rem', color:'#a78bfa', fontWeight:700, fontVariantNumeric:'tabular-nums' }}>{r.count} view{r.count!==1?'s':''}</span>
                  </div>
                ))}
              </div>
            )}
            {stats.total === 0 && (
              <p style={{ fontSize:'0.72rem', color:'#475569', textAlign:'center', marginTop:'0.5rem' }}>No views yet — share your card link to get started</p>
            )}
            {stats.lastViewed && (
              <p style={{ fontSize:'0.62rem', color:'#475569', marginTop:'0.5rem' }}>Last viewed {new Date(stats.lastViewed).toLocaleDateString()}</p>
            )}
          </div>
        )}

        {/* Generate */}
        <button onClick={save} disabled={saving} style={{ padding:'1rem', borderRadius:'1rem', border:'none', cursor:saving?'not-allowed':'pointer', fontWeight:900, fontSize:'1.05rem', background:saving?'#1e1e30':'linear-gradient(135deg,#8b5cf6,#10b981)', color:saving?'#475569':'#fff' }}>
          {saving ? '⏳ Saving…' : '✨ Generate My Business Card'}
        </button>

        {/* Result */}
        {saved && (
          <div className="animate-in" style={{ background:'rgba(16,185,129,0.08)', border:'1px solid rgba(16,185,129,0.3)', borderRadius:'1.25rem', padding:'1.5rem', display:'flex', flexDirection:'column', gap:'1rem' }}>
            <p style={{ fontWeight:900, color:'#34d399', fontSize:'0.9rem' }}>✅ Your card is live!</p>

            {/* Card image preview */}
            <CardImagePreview card={form} />

            <div style={{ background:'rgba(255,255,255,0.05)', borderRadius:'0.75rem', padding:'0.8rem', wordBreak:'break-all', fontSize:'0.82rem', color:'#a78bfa', fontFamily:'monospace' }}>{saved.link}</div>

            {/* Share as Image — PRIMARY */}
            <button
              onClick={() => shareCardImage(form, setSharing)}
              disabled={sharing}
              style={{ width:'100%', padding:'0.85rem', borderRadius:'0.85rem', border:'none', cursor: sharing ? 'default' : 'pointer', fontWeight:900, fontSize:'1rem', background: sharing ? '#1e1e30' : 'linear-gradient(135deg,#8b5cf6,#ec4899)', color: sharing ? '#475569' : '#fff', transition:'opacity 0.15s' }}>
              {sharing ? '⏳ Creating image…' : '📤 Share Card as Image'}
            </button>
            <p style={{ fontSize:'0.7rem', color:'#475569', textAlign:'center', margin:'-0.25rem 0 0' }}>Tap → pick Facebook, Instagram, Messages — goes directly, no links</p>

            {/* Copy + Preview */}
            <div style={{ display:'flex', gap:'0.5rem' }}>
              <button onClick={() => copy(saved.link)} style={{ flex:1, padding:'0.65rem', borderRadius:'0.75rem', border:'none', cursor:'pointer', fontWeight:800, fontSize:'0.85rem', background:copied?'#10b981':'rgba(139,92,246,0.3)', color:'#fff' }}>
                {copied ? '✅ Copied!' : '📋 Copy Link'}
              </button>
              <a href={saved.link} target="_blank" rel="noreferrer" style={{ padding:'0.65rem 1rem', borderRadius:'0.75rem', background:'rgba(255,255,255,0.07)', color:'#fff', fontWeight:700, fontSize:'0.85rem', textDecoration:'none' }}>👁 Preview</a>
            </div>

            {/* Delivery methods */}
            <div style={{ background:'rgba(139,92,246,0.08)', border:'1px solid rgba(139,92,246,0.2)', borderRadius:'1rem', padding:'1rem' }}>
              <ShareButtons url={saved.link} name={form.name || 'My'} invoiceFooter={invoiceFooter} />
            </div>

            {/* Invoice Footer */}
            <div>
              <p style={{ fontSize:'0.72rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.5rem' }}>Invoice Footer — paste into every invoice</p>
              <div style={{ background:'rgba(0,0,0,0.4)', borderRadius:'0.7rem', padding:'0.85rem', fontFamily:'monospace', fontSize:'0.78rem', color:'#94a3b8', whiteSpace:'pre-wrap', marginBottom:'0.5rem' }}>{invoiceFooter}</div>
              <button onClick={() => copy(invoiceFooter)} style={{ padding:'0.45rem 1.2rem', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', color:'#94a3b8', borderRadius:'0.65rem', cursor:'pointer', fontSize:'0.75rem', fontWeight:700 }}>
                📋 Copy Invoice Footer
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   ROOT — route between views
════════════════════════════════════════════════════════════════════════════ */
export default function App() {
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (path.startsWith('/drop/')) {
    const dropId = path.split('/')[2];
    return <DropViewPage dropId={dropId} />;
  }
  if (path.startsWith('/card/')) {
    const cardId = path.split('/')[2];
    return <BizCardViewPage cardId={cardId} />;
  }
  if (path.startsWith('/success')) return <SuccessPage />;
  return <StorePage />;
}
