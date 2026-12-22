import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, ChevronLeft, Play } from 'lucide-react';

// ─── Fallback data (shown while loading or if API is down) ────────────────────
const FALLBACK_ISSUES = [
  {
    number: 1,
    date: 'November 2026',
    tagline: 'The paper that runs the other way.',
    frontPage: {
      headline: 'Three Communities Turned Empty Lots Into Libraries — And Nobody Paid Attention',
      deck: 'While every headline chased the noise, residents in Detroit, Memphis, and Fresno quietly converted abandoned land into free reading spaces. This is what that looked like from the inside.',
      author: 'Brantvale World News',
      readTime: '4 min read',
      context: 'The world has plenty of hard things happening right now. We know. This paper exists because the response to those things — the people who build something anyway — is the story nobody is running.',
    },
    spotlight: [
      {
        name: 'Marcus Webb',
        location: 'Birmingham, AL',
        headline: 'He Rebuilt the Scoreboard at His Old High School. It Took Him Three Years.',
        desc: "Nobody asked him to. He just remembered what it felt like to look up at a broken thing every game.",
      },
      {
        name: 'Dr. Priya Nair',
        location: 'Houston, TX',
        headline: 'She Teaches 11th Grade Chemistry and Runs a Free Saturday Tutoring Program',
        desc: "Fourteen years. Never charged a dollar. \"The kids who need it most can't afford it most.\"",
      },
    ],
    studentVoices: [
      {
        author: 'Jordan M., Age 9 — 3rd Grade, Austin TX',
        headline: 'My Grandma Makes The Best Food And Here Is Why',
        preview: 'Every Sunday she makes something different. Last week it was something she called sofrito rice and I ate three plates of it...',
      },
      {
        author: 'Aaliyah T., Age 10 — 4th Grade, Memphis TN',
        headline: 'What The Library Means To Me',
        preview: "Some people think libraries are quiet and boring. Those people have never been to my library on a Saturday morning...",
      },
      {
        author: 'Deon R., Age 9 — 3rd Grade, Detroit MI',
        headline: 'I Want To Be An Engineer Because Of A YouTube Video',
        preview: 'I did not know what an engineer was until six months ago. Now I want to be one and I can tell you exactly why...',
      },
    ],
    community: [
      { city: 'Chicago, IL', headline: 'Corner Store Owner Has Kept Prices Frozen For Three Years So His Block Can Eat', tag: 'Local Hero' },
      { city: 'Atlanta, GA', headline: 'The Barbershop That Doubles as a Financial Literacy Classroom Every Tuesday', tag: 'Community' },
      { city: 'Phoenix, AZ', headline: "17-Year-Old Starts Clothing Drive That's Now in 12 Cities", tag: 'Youth' },
    ],
    inside: [
      {
        type: 'video',
        title: 'Rap Battle — The House — October Session',
        desc: 'Members agreed to be recorded. This one went somewhere unexpected.',
        duration: '3:42',
        ageGated: true,
        tag: '🎤 Brantvale House',
        aiReport: {
          summary: 'Selected for high energy variance in the 2:14–2:58 segment. Engagement prediction: top 8% of House content. The exchange at 2:31 is the moment — unrehearsed, direct, authentic.',
          confidence: 94,
          selected: 'Nov 3, 2026',
        },
        participants: [
          { initials: 'D.R.', status: 'consented' },
          { initials: 'M.T.', status: 'consented' },
          { initials: 'K.W.', status: 'pending' },
        ],
      },
      {
        type: 'recap',
        title: 'Acting Workshop Recap — Guest Instructor Series',
        desc: "The first session. What happened, what was said, and what's coming next.",
        tag: '🎬 House Events',
        aiReport: {
          summary: "Selected for sustained engagement across full session length — unusual for recap format. Reader completion rate predicted at 71%, versus 34% average.",
          confidence: 88,
          selected: 'Nov 5, 2026',
        },
        participants: [
          { initials: 'S.W.', status: 'consented' },
          { initials: 'J.B.', status: 'consented' },
        ],
      },
    ],
    tech: [
      {
        headline: 'The Small Lab That Figured Out How to Desalinate Water With Almost No Energy',
        desc: 'Not a product. Not for sale yet. A result. And it matters.',
        tag: 'Science',
      },
      {
        headline: 'Teachers Are Using AI to Write IEPs in 20 Minutes Instead of 3 Hours',
        desc: "The hours they're getting back are going back to students. That's the story.",
        tag: 'Education Tech',
      },
    ],
    coupons: [
      { id: 1, brand: 'Tide', offer: '$1.50 off any Tide product', mechanic: 'scratch', code: 'BVCACHE-TIDE-01', rarity: 'common', color: '#3b82f6' },
      { id: 2, brand: "Domino's", offer: 'Free medium pizza', mechanic: 'puzzle', code: 'BVCACHE-DOM-FREE', rarity: 'jackpot', color: '#ef4444', remaining: 50 },
      { id: 3, brand: 'Nike', offer: '20% off your next order', mechanic: 'flip', code: 'BVCACHE-NIKE-20', rarity: 'common', color: '#10b981' },
      { id: 4, brand: 'Spotify', offer: '3 months Premium for $0.99', mechanic: 'spin', code: 'BVCACHE-SPOT-3M', rarity: 'rare', color: '#8b5cf6' },
    ],
    // Demo skin — remove this line to run unskinned; replace with a real sponsor's colors
    skin: { brand: 'Demo Sponsor', colorA: '#FFE000', colorB: '#003B8E', logo: '⭐' },
  },

  // ── Issue 2 — fill this in before publishing ──────────────────────────────
  {
    number: 2,
    date: 'December 2026',
    tagline: 'The paper that runs the other way.',
    frontPage: null,
    spotlight: [],
    studentVoices: [],
    community: [],
    inside: [],
    tech: [],
    coupons: [],
  },
];

const SECTIONS = [
  { id: 'front', label: 'Front Page', icon: '📰' },
  { id: 'spotlight', label: 'Spotlight', icon: '✨' },
  { id: 'student', label: 'Student Voices', icon: '📝' },
  { id: 'community', label: 'Community', icon: '🏘️' },
  { id: 'inside', label: 'Brantvale Inside', icon: '🎤' },
  { id: 'tech', label: 'Tech Corner', icon: '⚡' },
  { id: 'cache', label: 'Cache', icon: '🎯' },
  { id: 'sports', label: 'Sports', icon: '🏆' },
];

// ─── Subscribe box ─────────────────────────────────────────────────────────────
function SubscribeBox() {
  const [plan, setPlan] = useState('annual'); // 'annual' | 'quarterly'
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubscribe(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/stripe/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), plan }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError(data.error || 'Something went wrong.');
        setLoading(false);
      }
    } catch {
      setError('Could not connect. Try again.');
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl p-6" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
      <div className="text-xs font-black uppercase tracking-widest text-blue-400 mb-2">Subscribe</div>
      <h3 className="font-black text-white text-xl mb-1">Two deals pays for a whole year.</h3>
      <p className="text-gray-400 text-sm leading-relaxed mb-4">
        Every issue comes with exclusive member coupon codes from real brands. Use two, your subscription is covered. The news — and every deal after that — is on us.
      </p>

      {/* Plan toggle */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setPlan('annual')}
          className="flex-1 rounded-xl py-3 px-4 text-left transition-all"
          style={{
            background: plan === 'annual' ? '#1e3a5f' : 'rgba(255,255,255,0.03)',
            border: plan === 'annual' ? '1px solid #2563eb' : '1px solid #1f2937',
          }}
        >
          <div className="flex items-center justify-between mb-0.5">
            <span className="font-black text-white text-sm">Annual</span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: '#14532d', color: '#4ade80' }}>Best value</span>
          </div>
          <div className="text-blue-300 font-black text-lg">$45<span className="text-sm font-normal text-gray-400">/year</span></div>
          <div className="text-xs text-gray-500 mt-0.5">Pay once. All deals, all year. Save $17.52.</div>
        </button>
        <button
          onClick={() => setPlan('quarterly')}
          className="flex-1 rounded-xl py-3 px-4 text-left transition-all"
          style={{
            background: plan === 'quarterly' ? '#1e3a5f' : 'rgba(255,255,255,0.03)',
            border: plan === 'quarterly' ? '1px solid #2563eb' : '1px solid #1f2937',
          }}
        >
          <div className="font-black text-white text-sm mb-0.5">Quarterly</div>
          <div className="text-blue-300 font-black text-lg">$15.63<span className="text-sm font-normal text-gray-400">/quarter</span></div>
          <div className="text-xs text-gray-500 mt-0.5">Every 3 months. That quarter's deals only.</div>
        </button>
      </div>

      {plan === 'quarterly' && (
        <div className="rounded-xl px-4 py-3 mb-4 text-xs leading-relaxed space-y-1" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1f2937' }}>
          <div><span className="text-white font-bold">How it works:</span> <span className="text-gray-400">Pay $15.63 every 3 months. Each payment unlocks that quarter's deals — Q1, Q2, Q3, Q4.</span></div>
          <div><span className="text-amber-400 font-bold">Missed payment?</span> <span className="text-gray-400">Your access resets. You start the year over from Q1.</span></div>
          <div className="text-gray-500">Pay the full year upfront for $45 and that never happens. All deals, all year, locked in.</div>
        </div>
      )}

      <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2">
        <input
          type="email"
          required
          placeholder="your@email.com"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="flex-1 px-4 py-2.5 rounded-xl text-sm"
          style={{ background: '#0f172a', border: '1px solid #1e3a5f', color: '#f3f4f6', outline: 'none' }}
        />
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 rounded-xl text-sm font-black whitespace-nowrap transition-opacity"
          style={{ background: '#2563eb', color: '#fff', opacity: loading ? 0.6 : 1 }}>
          {loading ? 'Redirecting…' : 'Subscribe →'}
        </button>
      </form>
      {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
    </div>
  );
}

// ─── Nomination form ───────────────────────────────────────────────────────────
function NominateSection() {
  const [form, setForm] = useState({ nomineeName: '', nomineeLocation: '', whatTheyDid: '', nominatorEmail: '' });
  const [state, setState] = useState('idle'); // idle | loading | success | error

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (!form.nomineeName.trim() || !form.nomineeLocation.trim() || !form.whatTheyDid.trim()) return;
    setState('loading');
    try {
      const res = await fetch('/api/world-news/nominations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('server error');
      setState('success');
    } catch {
      setState('error');
    }
  }

  const inputStyle = {
    background: '#0b1629',
    border: '1px solid #1e3a5f',
    borderRadius: '10px',
    color: '#f3f4f6',
    padding: '10px 14px',
    fontSize: '14px',
    width: '100%',
    outline: 'none',
  };

  if (state === 'success') {
    return (
      <div className="rounded-2xl p-6 text-center" style={{ background: 'linear-gradient(135deg,#0b1e14,#0d2010)', border: '1px solid rgba(16,185,129,0.4)' }}>
        <div className="text-4xl mb-3">✨</div>
        <div className="font-black text-white text-lg mb-2">Nomination received.</div>
        <p className="text-gray-400 text-sm leading-relaxed">We read every one. If this person's story runs, it runs worldwide — and they get a free year. So does their circle.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl p-6" style={{ background: '#0b1629', border: '1px solid rgba(139,92,246,0.3)' }}>
      <div className="text-xs font-black uppercase tracking-widest text-violet-400 mb-1">Nominate Someone</div>
      <h3 className="font-black text-white text-lg mb-1">Know someone worth spotlighting?</h3>
      <p className="text-gray-400 text-sm mb-5 leading-relaxed">Any person. Any country. Anywhere. We read every nomination. If their story runs, it runs worldwide — and they get a free year of Brantvale World News. So does their family and close circle.</p>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-gray-400 mb-1 uppercase tracking-widest">Who are you nominating?</label>
          <input style={inputStyle} placeholder="Full name" value={form.nomineeName} onChange={e => set('nomineeName', e.target.value)} required />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 mb-1 uppercase tracking-widest">Where are they from?</label>
          <input style={inputStyle} placeholder="City, Country" value={form.nomineeLocation} onChange={e => set('nomineeLocation', e.target.value)} required />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 mb-1 uppercase tracking-widest">What did they do?</label>
          <textarea
            style={{ ...inputStyle, resize: 'vertical', minHeight: '90px', lineHeight: '1.5' }}
            placeholder="Tell us what makes them worth spotlighting. The more specific, the better."
            value={form.whatTheyDid}
            onChange={e => set('whatTheyDid', e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 mb-1 uppercase tracking-widest">Your email (optional)</label>
          <input style={inputStyle} type="email" placeholder="So we can let you know if it runs" value={form.nominatorEmail} onChange={e => set('nominatorEmail', e.target.value)} />
        </div>
        {state === 'error' && <p className="text-red-400 text-xs">Something went wrong — try again.</p>}
        <button
          type="submit"
          disabled={state === 'loading'}
          className="w-full py-3 rounded-xl font-black text-sm transition-opacity"
          style={{ background: 'rgba(139,92,246,0.25)', color: '#a78bfa', border: '1px solid rgba(139,92,246,0.5)', opacity: state === 'loading' ? 0.6 : 1 }}>
          {state === 'loading' ? 'Submitting…' : 'Submit Nomination →'}
        </button>
      </form>
    </div>
  );
}

// ─── Empty state ───────────────────────────────────────────────────────────────
function EmptySection({ label }) {
  return (
    <div className="rounded-2xl p-10 text-center" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
      <div className="text-4xl mb-4">📝</div>
      <div className="font-black text-white text-lg mb-2">{label}</div>
      <p className="text-gray-400 text-sm leading-relaxed max-w-xs mx-auto">
        This section is being written. Check back when the issue drops.
      </p>
    </div>
  );
}

// ─── Coupon mechanics ──────────────────────────────────────────────────────────
function ScratchCoupon({ coupon, onReveal, revealed }) {
  const canvasRef = useRef(null);

  useRef(() => {
    if (revealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#374151';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#6b7280';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE', canvas.width / 2, canvas.height / 2 - 8);
    ctx.fillText('👆', canvas.width / 2, canvas.height / 2 + 16);
  }, [revealed]);

  // init canvas on mount
  const initRef = useRef(false);
  if (!initRef.current && typeof document !== 'undefined') {
    initRef.current = true;
    setTimeout(() => {
      if (revealed) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#374151';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#6b7280';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCRATCH HERE', canvas.width / 2, canvas.height / 2 - 8);
      ctx.fillText('👆', canvas.width / 2, canvas.height / 2 + 16);
    }, 50);
  }

  function scratch(e) {
    if (revealed) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = ((e.touches ? e.touches[0].clientX : e.clientX) - rect.left) * scaleX;
    const y = ((e.touches ? e.touches[0].clientY : e.clientY) - rect.top) * scaleY;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    let cleared = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] === 0) cleared++;
    const pct = (cleared / (pixels.length / 4)) * 100;
    if (pct > 55) onReveal();
  }

  if (revealed) return null;

  return (
    <canvas
      ref={canvasRef}
      width={280}
      height={80}
      className="absolute inset-0 w-full h-full rounded-xl cursor-pointer touch-none"
      onMouseMove={e => e.buttons === 1 && scratch(e)}
      onMouseDown={scratch}
      onTouchMove={e => { e.preventDefault(); scratch(e); }}
      style={{ touchAction: 'none' }}
    />
  );
}

function FlipCoupon({ coupon, onReveal, revealed }) {
  return (
    <div className="relative cursor-pointer select-none" style={{ perspective: 600 }} onClick={!revealed ? onReveal : undefined}>
      <div className="relative w-full transition-transform duration-700" style={{ transformStyle: 'preserve-3d', transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)', height: 80 }}>
        <div className="absolute inset-0 rounded-xl flex items-center justify-center" style={{ backfaceVisibility: 'hidden', background: '#374151' }}>
          <span className="text-gray-300 font-bold text-sm">TAP TO FLIP 🃏</span>
        </div>
        <div className="absolute inset-0 rounded-xl flex items-center justify-center" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: coupon.color + '33', border: `1px solid ${coupon.color}66` }}>
          <div className="text-center">
            <div className="font-black text-white text-base">{coupon.offer}</div>
            <div className="text-xs mt-1" style={{ color: coupon.color }}>Code: {coupon.code}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PuzzleCoupon({ coupon, onReveal, revealed }) {
  const [pieces, setPieces] = useState([false, false, false, false]);
  function tap(i) {
    if (revealed) return;
    const next = [...pieces]; next[i] = true; setPieces(next);
    if (next.every(Boolean)) setTimeout(onReveal, 300);
  }
  if (revealed) return null;
  return (
    <div className="grid grid-cols-2 gap-1.5 h-20">
      {pieces.map((done, i) => (
        <button key={i} onClick={() => tap(i)} className="rounded-lg transition-all duration-300 font-bold text-xs flex items-center justify-center"
          style={{ background: done ? coupon.color + '55' : '#374151', border: `2px solid ${done ? coupon.color : '#4b5563'}`, color: done ? coupon.color : '#9ca3af' }}>
          {done ? '✓' : `Piece ${i + 1}`}
        </button>
      ))}
    </div>
  );
}

function SpinCoupon({ coupon, onReveal, revealed }) {
  const [spinning, setSpinning] = useState(false);
  const [deg, setDeg] = useState(0);
  function spin() {
    if (spinning || revealed) return;
    setSpinning(true);
    setDeg(d => d + 1440 + Math.floor(Math.random() * 360));
    setTimeout(() => { setSpinning(false); onReveal(); }, 1800);
  }
  return (
    <div className="flex items-center justify-center gap-6 h-20">
      <div className="w-14 h-14 rounded-full border-4 flex items-center justify-center cursor-pointer text-2xl transition-transform duration-[1800ms]"
        style={{ borderColor: coupon.color, transform: `rotate(${deg}deg)`, background: coupon.color + '22' }} onClick={spin}>🎰</div>
      {!revealed && (
        <button onClick={spin} disabled={spinning} className="text-sm font-bold px-4 py-2 rounded-lg"
          style={{ background: coupon.color, color: '#fff', opacity: spinning ? 0.6 : 1 }}>
          {spinning ? 'Spinning…' : 'SPIN'}
        </button>
      )}
    </div>
  );
}

function CacheCard({ coupon }) {
  const [revealed, setRevealed] = useState(false);
  const [won, setWon] = useState(false);
  const isJackpot = coupon.rarity === 'jackpot';
  function handleReveal() { setRevealed(true); setTimeout(() => setWon(true), 400); }
  return (
    <div className="rounded-2xl p-5 relative overflow-hidden"
      style={{ background: isJackpot ? 'linear-gradient(135deg,#1c0a00,#3b1500)' : '#111827', border: `1px solid ${isJackpot ? '#f59e0b88' : coupon.color + '44'}`, boxShadow: isJackpot ? '0 0 30px rgba(245,158,11,0.15)' : 'none' }}>
      {isJackpot && (
        <div className="absolute top-3 right-3 px-2 py-1 rounded-full text-xs font-black" style={{ background: '#f59e0b', color: '#000' }}>
          🏆 JACKPOT — {coupon.remaining} left
        </div>
      )}
      <div className="mb-3">
        <div className="text-xs font-black uppercase tracking-widest mb-1" style={{ color: coupon.color }}>{coupon.brand}</div>
        {!won && <div className="text-gray-400 text-xs">{coupon.mechanic === 'scratch' && 'Scratch to reveal'}{coupon.mechanic === 'flip' && 'Tap to flip'}{coupon.mechanic === 'puzzle' && 'Tap all 4 pieces to unlock'}{coupon.mechanic === 'spin' && 'Spin to reveal'}</div>}
        {won && <div className="text-white font-black text-lg">{coupon.offer}</div>}
      </div>
      {!won && (
        <div className="relative">
          {coupon.mechanic === 'scratch' && (
            <div className="relative rounded-xl overflow-hidden" style={{ height: 80 }}>
              <div className="absolute inset-0 rounded-xl flex items-center justify-center" style={{ background: coupon.color + '22', border: `1px solid ${coupon.color}44` }}>
                <div className="text-center"><div className="font-black text-white">{coupon.offer}</div><div className="text-xs mt-1" style={{ color: coupon.color }}>Code: {coupon.code}</div></div>
              </div>
              <ScratchCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />
            </div>
          )}
          {coupon.mechanic === 'flip' && <FlipCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />}
          {coupon.mechanic === 'puzzle' && <PuzzleCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />}
          {coupon.mechanic === 'spin' && <SpinCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />}
        </div>
      )}
      {won && (
        <div className="mt-3">
          <div className="bg-black/40 rounded-xl px-4 py-3 font-mono text-sm flex items-center justify-between gap-3" style={{ border: `1px solid ${coupon.color}44` }}>
            <span style={{ color: coupon.color }}>{coupon.code}</span>
            <button onClick={() => navigator.clipboard.writeText(coupon.code).catch(() => {})} className="text-xs font-bold px-3 py-1 rounded-lg" style={{ background: coupon.color + '33', color: coupon.color }}>Copy</button>
          </div>
          {isJackpot && (
            <div className="mt-3 p-3 rounded-xl text-xs text-amber-200 leading-relaxed" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)' }}>
              🎉 You got the jackpot. That's real money back.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Ad slot ───────────────────────────────────────────────────────────────────
function AdSlot({ size = 'inline', slot }) {
  const contact = () => { navigator.clipboard.writeText('hello@brantvale.com'); };

  if (size === 'takeover') {
    return (
      <div className="relative w-full rounded-2xl overflow-hidden" style={{ background: 'linear-gradient(135deg,#0f172a,#1a1040)', border: '1px solid #312e81' }}>
        <div className="px-6 py-8 text-center">
          <div className="text-xs font-black uppercase tracking-widest text-indigo-400 mb-3">Ad Placement · {slot || 'Mid-Read Takeover'}</div>
          <div className="text-white font-black text-2xl mb-2">Your Video Ad Runs Here</div>
          <div className="text-indigo-300 text-sm mb-4 max-w-sm mx-auto">
            Full-screen video · 15 or 30 seconds · Runs between sections like a TV time slot. Readers see it, skip it, or watch — you pay only for views.
          </div>
          <div className="flex flex-wrap gap-3 justify-center mb-5">
            {['Pre-roll video', '30-sec spot', 'Sponsored section', 'Time-slot buy'].map(tag => (
              <span key={tag} className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.3)' }}>{tag}</span>
            ))}
          </div>
          <button onClick={contact} className="px-6 py-2.5 rounded-xl text-sm font-black transition-colors" style={{ background: '#4f46e5', color: '#fff' }}>
            ✉️ Copy email to advertise
          </button>
          <div className="text-xs text-indigo-700 mt-2">hello@brantvale.com · (512) 676-8893</div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl px-5 py-4 flex items-center gap-4 cursor-pointer hover:border-blue-500/50 transition-colors" style={{ background: '#0f172a', border: '1px solid #1e3a5f' }} onClick={contact}>
      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#1e3a5f' }}><Play size={16} className="text-blue-400" /></div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-blue-400 font-bold uppercase tracking-widest mb-0.5">Ad Slot · {slot || 'Inline'}</div>
        <div className="text-sm text-gray-200 font-semibold">Your video or static ad runs here</div>
        <div className="text-xs text-gray-500">Video · time slots · sponsored sections · tap to get rates</div>
      </div>
      <div className="text-xs text-blue-500 shrink-0 font-bold">Advertise →</div>
    </div>
  );
}

// ─── Section components ────────────────────────────────────────────────────────
function FrontPageSection({ frontPage }) {
  if (!frontPage) return <EmptySection label="Front Page" />;
  return (
    <div className="space-y-8">
      <div className="rounded-2xl overflow-hidden" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
        <div className="p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest mb-4" style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>Lead Story</div>
          <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight mb-3">{frontPage.headline}</h2>
          <p className="text-gray-300 leading-relaxed mb-5">{frontPage.deck}</p>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="text-xs text-gray-400">{frontPage.author} · {frontPage.readTime}</div>
            <button className="flex items-center gap-1.5 text-sm font-bold text-blue-400 hover:text-blue-300 transition-colors">Read the full story <ChevronRight size={16} /></button>
          </div>
        </div>
        <div className="px-6 sm:px-8 pb-6">
          <div className="rounded-xl p-4 text-sm text-gray-300 leading-relaxed italic" style={{ background: 'rgba(255,255,255,0.03)', borderLeft: '3px solid #3b82f6' }}>{frontPage.context}</div>
        </div>
      </div>
      <AdSlot size="inline" slot="Front Page · Issue Sponsor" />
    </div>
  );
}

function SpotlightSection({ stories }) {
  if (!stories?.length) return <EmptySection label="Spotlight" />;
  return (
    <div className="space-y-5">
      <p className="text-gray-400 text-sm leading-relaxed">People doing something worth seeing. Nominated by the community. Published worldwide.</p>
      {stories.map((s, i) => (
        <div key={i} className="rounded-2xl p-6" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 font-black text-lg" style={{ background: 'rgba(139,92,246,0.2)', border: '1px solid rgba(139,92,246,0.3)', color: '#a78bfa' }}>{s.name[0]}</div>
            <div className="flex-1 min-w-0">
              <div className="font-black text-white text-base leading-tight mb-1">{s.headline}</div>
              <div className="text-xs text-violet-400 mb-3">{s.name} · {s.location}</div>
              <p className="text-gray-300 text-sm leading-relaxed">{s.desc}</p>
            </div>
          </div>
        </div>
      ))}
      <div className="rounded-xl p-4" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)' }}>
        <div className="text-emerald-300 font-black text-sm mb-1">✨ Featured here? You and your circle get a free year.</div>
        <div className="text-gray-400 text-xs leading-relaxed">Every person in Spotlight gets a free year of Brantvale World News — and so does their family and close friends. People have small circles. We want all of them here. Reach out and tell us who to cover.</div>
      </div>
      <NominateSection />
    </div>
  );
}

function StudentVoicesSection({ stories }) {
  if (!stories?.length) return <EmptySection label="Student Voices" />;
  return (
    <div className="space-y-5">
      <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
        <span className="text-emerald-300 font-black">These are real voices.</span>
        <span className="text-gray-300"> Every article in this section was written by a Brantvale student member, 3rd grade and up. No edits to their words. No corrections to their voice.</span>
      </div>
      {stories.map((s, i) => (
        <div key={i} className="rounded-2xl p-5" style={{ background: '#0b1629', border: '1px solid rgba(16,185,129,0.2)' }}>
          <div className="text-xs text-emerald-400 font-bold uppercase tracking-widest mb-2">{s.author}</div>
          <div className="font-black text-white text-base mb-2">{s.headline}</div>
          <p className="text-gray-300 text-sm leading-relaxed">{s.preview}</p>
          <button className="mt-3 text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors">Read the full piece <ChevronRight size={14} /></button>
        </div>
      ))}
      <AdSlot size="inline" slot="Student Voices · Section Sponsor" />
    </div>
  );
}

function CommunitySection({ stories }) {
  if (!stories?.length) return <EmptySection label="Community" />;
  return (
    <div className="space-y-4">
      <p className="text-gray-400 text-sm">What's actually happening in people's neighborhoods. The stories that don't travel.</p>
      {stories.map((s, i) => (
        <div key={i} className="rounded-2xl p-5 flex items-start gap-4" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="text-xs font-black px-2 py-0.5 rounded-full" style={{ background: 'rgba(59,130,246,0.15)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.3)' }}>{s.tag}</span>
              <span className="text-xs text-gray-400">{s.city}</span>
            </div>
            <div className="font-black text-white text-base leading-tight">{s.headline}</div>
            <button className="mt-2 text-xs font-bold text-blue-400 flex items-center gap-1 hover:text-blue-300 transition-colors">Read more <ChevronRight size={14} /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ConsentBadge({ participants }) {
  const total = participants.length;
  const consented = participants.filter(p => p.status === 'consented').length;
  const pending = participants.filter(p => p.status === 'pending').length;
  const declined = participants.filter(p => p.status === 'declined').length;
  const allClear = consented === total;
  return (
    <div className="rounded-xl p-4 space-y-3" style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${allClear ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}` }}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="text-xs font-black uppercase tracking-widest" style={{ color: allClear ? '#10b981' : '#f59e0b' }}>
          {allClear ? '✓ All Consented · Cleared to Run' : `⏳ Awaiting Consent · ${pending} pending`}
        </span>
        <span className="text-xs text-gray-500">{consented}/{total} confirmed</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {participants.map((p, i) => (
          <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
            style={{ background: p.status === 'consented' ? 'rgba(16,185,129,0.1)' : p.status === 'declined' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)', border: `1px solid ${p.status === 'consented' ? 'rgba(16,185,129,0.3)' : p.status === 'declined' ? 'rgba(239,68,68,0.3)' : 'rgba(245,158,11,0.3)'}`, color: p.status === 'consented' ? '#10b981' : p.status === 'declined' ? '#ef4444' : '#f59e0b' }}>
            <span>{p.initials}</span><span>{p.status === 'consented' ? '✓' : p.status === 'declined' ? '✗' : '…'}</span>
          </div>
        ))}
      </div>
      {pending > 0 && <p className="text-xs text-gray-400 leading-relaxed">Brantvale contacted each participant individually. Content holds until everyone replies.</p>}
      {declined > 0 && <p className="text-xs text-gray-400 leading-relaxed">One or more participants declined. Their appearance will be handled before this runs.</p>}
    </div>
  );
}

function AIReport({ report, expanded, onToggle }) {
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(99,102,241,0.3)', background: 'rgba(99,102,241,0.05)' }}>
      <button onClick={onToggle} className="w-full flex items-center justify-between px-4 py-3 text-left">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-widest text-indigo-400">⚡ Why AI picked this</span>
          <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: 'rgba(99,102,241,0.2)', color: '#818cf8' }}>{report.confidence}% confidence</span>
        </div>
        <ChevronRight size={14} className="text-indigo-400 transition-transform" style={{ transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)' }} />
      </button>
      {expanded && (
        <div className="px-4 pb-4 space-y-2">
          <p className="text-sm text-gray-300 leading-relaxed">{report.summary}</p>
          <div className="flex items-center gap-4 text-xs text-gray-500 pt-1">
            <span>Selected {report.selected}</span><span>·</span><span>No human reviewed this content to make this selection</span>
          </div>
        </div>
      )}
    </div>
  );
}

function BrantValeInsideSection({ content }) {
  const [expandedReports, setExpandedReports] = useState({});
  if (!content?.length) return <EmptySection label="Brantvale Inside" />;
  function toggleReport(i) { setExpandedReports(prev => ({ ...prev, [i]: !prev[i] })); }
  const allConsented = item => item.participants.every(p => p.status === 'consented');
  return (
    <div className="space-y-5">
      <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)' }}>
        <span className="text-amber-300 font-black">How this works.</span>
        <span className="text-gray-300"> AI selects content from House recordings. No human watches the footage to pick it. Every person gets contacted individually and asked for consent. It doesn't run until everyone says yes.</span>
      </div>
      {content.map((item, i) => (
        <div key={i} className="rounded-2xl overflow-hidden" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
          <div className="p-5 space-y-4">
            <div>
              <div className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: '#f59e0b' }}>{item.tag}</div>
              <div className="font-black text-white text-base mb-1">{item.title}</div>
              <p className="text-gray-300 text-sm leading-relaxed">{item.desc}</p>
            </div>
            <AIReport report={item.aiReport} expanded={!!expandedReports[i]} onToggle={() => toggleReport(i)} />
            <ConsentBadge participants={item.participants} />
            {allConsented(item) && item.type === 'video' && (
              <div>
                {item.ageGated && <div className="rounded-xl p-3 text-xs text-amber-200" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)' }}>🔞 Strong language. 18+ to watch.</div>}
                <div className="rounded-xl flex items-center justify-center cursor-pointer group transition-colors mt-3" style={{ height: 110, background: 'rgba(255,255,255,0.03)', border: '1px dashed #374151' }}>
                  <div className="flex items-center gap-3 text-gray-400 group-hover:text-white transition-colors">
                    <div className="w-12 h-12 rounded-full border-2 border-current flex items-center justify-center"><Play size={20} className="ml-1" /></div>
                    <div><div className="font-bold text-sm">Play</div><div className="text-xs opacity-60">{item.duration}</div></div>
                  </div>
                </div>
              </div>
            )}
            {!allConsented(item) && (
              <div className="rounded-xl flex items-center justify-center" style={{ height: 90, background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.08)' }}>
                <div className="text-center"><div className="text-gray-500 text-sm font-bold">Held — pending consent</div><div className="text-gray-600 text-xs mt-1">Content releases when all participants confirm</div></div>
              </div>
            )}
            {allConsented(item) && item.type === 'recap' && (
              <button className="text-sm font-bold text-amber-400 flex items-center gap-1 hover:text-amber-300 transition-colors">Read the recap <ChevronRight size={16} /></button>
            )}
          </div>
        </div>
      ))}
      <AdSlot size="takeover" slot="Brantvale Inside · Pre-Roll Video" />
    </div>
  );
}

function TechCornerSection({ stories }) {
  if (!stories?.length) return <EmptySection label="Tech Corner" />;
  return (
    <div className="space-y-5">
      <p className="text-gray-400 text-sm">New things actually worth knowing about. Not product releases. Not spec sheets. Things that move.</p>
      {stories.map((s, i) => (
        <div key={i} className="rounded-2xl p-5" style={{ background: '#0b1629', border: '1px solid rgba(99,102,241,0.3)' }}>
          <span className="inline-block text-xs font-black px-2 py-0.5 rounded-full mb-3" style={{ background: 'rgba(99,102,241,0.15)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.3)' }}>{s.tag}</span>
          <div className="font-black text-white text-base leading-tight mb-2">{s.headline}</div>
          <p className="text-gray-300 text-sm leading-relaxed">{s.desc}</p>
          <button className="mt-3 text-xs font-bold text-indigo-400 flex items-center gap-1 hover:text-indigo-300 transition-colors">Full story <ChevronRight size={14} /></button>
        </div>
      ))}
    </div>
  );
}

function CacheSection({ coupons }) {
  const [activeIdx, setActiveIdx] = useState(0);
  if (!coupons?.length) return <EmptySection label="The Cache" />;
  const coupon = coupons[activeIdx];
  return (
    <div className="space-y-5">
      <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
        <span className="text-amber-300 font-black">The Cache.</span>
        <span className="text-gray-300"> Every coupon works different. Every one is live. One of them this issue is a jackpot — free product, limited count. Swipe through and find it.</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
        {coupons.map((c, i) => (
          <button key={c.id} onClick={() => setActiveIdx(i)} className="shrink-0 px-4 py-2 rounded-full text-xs font-black transition-all"
            style={{ background: activeIdx === i ? c.color : 'rgba(255,255,255,0.05)', color: activeIdx === i ? '#fff' : '#9ca3af', border: `1px solid ${activeIdx === i ? c.color : 'rgba(255,255,255,0.1)'}` }}>
            {c.brand} {c.rarity === 'jackpot' ? '🏆' : ''}
          </button>
        ))}
      </div>
      <CacheCard key={coupon.id} coupon={coupon} />
      <div className="text-center text-xs text-gray-500 leading-relaxed">{activeIdx + 1} of {coupons.length} · Codes are unique per issue. Redemption tracked.</div>
    </div>
  );
}

function SportsSection() {
  return (
    <div className="rounded-2xl p-8 text-center" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
      <div className="text-5xl mb-4">🏆</div>
      <h3 className="font-black text-white text-xl mb-3">Sports Section</h3>
      <p className="text-gray-400 text-sm leading-relaxed max-w-sm mx-auto mb-5">
        This section runs when a team sponsors it. Brantvale doesn't cover sports generically — if a team wants to be the sports section of Brantvale World News worldwide, that's the conversation.
      </p>
      <div className="inline-block text-xs font-black uppercase tracking-widest px-4 py-2 rounded-full" style={{ background: 'rgba(100,116,139,0.1)', color: '#64748b', border: '1px solid #1e3a5f' }}>Pending Sponsorship</div>
    </div>
  );
}

// ─── Page Skin (surround / wrap-around ad) ────────────────────────────────────
// When an issue has a sponsor skin set, their brand wraps the whole page.
// Example skin: { brand: 'Best Buy', colorA: '#FFE000', colorB: '#003B8E', logo: '🛒' }
// Set skin on the issue object to activate it.
function SponsorSkin({ skin, children }) {
  if (!skin) return <>{children}</>;
  return (
    <div className="relative min-h-screen" style={{ background: skin.colorB }}>
      {/* Top banner */}
      <div className="w-full flex items-center justify-center gap-4 py-2 px-4" style={{ background: skin.colorA }}>
        <span className="text-2xl">{skin.logo}</span>
        <span className="font-black text-sm uppercase tracking-widest" style={{ color: skin.colorB }}>{skin.brand}</span>
        <span className="text-xs font-bold opacity-70" style={{ color: skin.colorB }}>Sponsored</span>
        <span className="text-2xl">{skin.logo}</span>
      </div>

      {/* Side rails + center content */}
      <div className="flex">
        {/* Left rail */}
        <div className="hidden lg:flex flex-col items-center justify-start pt-10 gap-6 w-32 shrink-0 sticky top-0 h-screen"
          style={{ background: `linear-gradient(180deg, ${skin.colorA}22, ${skin.colorA}11)` }}>
          <div className="font-black text-xs uppercase tracking-widest rotate-90 whitespace-nowrap mt-20" style={{ color: skin.colorA }}>{skin.brand}</div>
          <span className="text-4xl opacity-30">{skin.logo}</span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 bg-gray-950">
          {children}
        </div>

        {/* Right rail */}
        <div className="hidden lg:flex flex-col items-center justify-start pt-10 gap-6 w-32 shrink-0 sticky top-0 h-screen"
          style={{ background: `linear-gradient(180deg, ${skin.colorA}22, ${skin.colorA}11)` }}>
          <div className="font-black text-xs uppercase tracking-widest rotate-90 whitespace-nowrap mt-20" style={{ color: skin.colorA }}>{skin.brand}</div>
          <span className="text-4xl opacity-30">{skin.logo}</span>
        </div>
      </div>

      {/* Bottom banner */}
      <div className="w-full flex items-center justify-center gap-4 py-2 px-4" style={{ background: skin.colorA }}>
        <span className="font-black text-xs uppercase tracking-widest" style={{ color: skin.colorB }}>Sponsored by {skin.brand}</span>
      </div>
    </div>
  );
}

// ─── Countdown Timer ───────────────────────────────────────────────────────────
function Countdown({ expiresAt }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, new Date(expiresAt) - Date.now()));

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setInterval(() => {
      setRemaining(r => {
        const next = Math.max(0, new Date(expiresAt) - Date.now());
        if (next <= 0) clearInterval(id);
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (remaining <= 0) return <span style={{ color: '#ef4444' }}>Offer expired</span>;

  const h = Math.floor(remaining / 3_600_000);
  const m = Math.floor((remaining % 3_600_000) / 60_000);
  const s = Math.floor((remaining % 60_000) / 1000);
  const days = Math.floor(remaining / 86_400_000);
  const urgent = remaining <= 10_000;

  if (days >= 1) return <span>{days}d {h % 24}h left</span>;
  return (
    <span style={{ color: urgent ? '#ef4444' : 'inherit', animation: urgent ? 'pulse 0.5s ease-in-out infinite' : 'none', fontWeight: urgent ? 700 : 'inherit' }}>
      {String(h).padStart(2,'0')}:{String(m).padStart(2,'0')}:{String(s).padStart(2,'0')} left
      {urgent && ' 🔥'}
    </span>
  );
}

// ─── Member Deals (advertiser coupons) ─────────────────────────────────────────
function MemberDealsSection() {
  const [deals, setDeals] = useState([]);
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    fetch('/api/world-news/coupons')
      .then(r => r.ok ? r.json() : [])
      .then(setDeals)
      .catch(() => {});
  }, []);

  if (deals.length === 0) return null;

  function copy(e, code, id) {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  }

  const tierColor = pct => pct >= 20 ? '#f59e0b' : pct >= 10 ? '#6366f1' : '#14b8a6';

  return (
    <div className="max-w-2xl mx-auto px-4 pb-8" style={{ paddingLeft: 'max(16px,env(safe-area-inset-left,0px))', paddingRight: 'max(16px,env(safe-area-inset-right,0px))' }}>
      <div className="rounded-2xl p-6" style={{ background: '#0a1225', border: '1px solid #1e3a5f' }}>
        <div className="text-xs font-black uppercase tracking-widest mb-1" style={{ color: '#60a5fa' }}>Member Deals</div>
        <h3 className="font-black text-white text-lg mb-1">Exclusive deals for readers</h3>
        <p className="text-gray-400 text-sm mb-5">Brantvale-approved deals. Click any card to go straight to the offer.</p>
        <div className="space-y-3">
          {deals.map(d => {
            const isFlashActive = d.flash_expires_at && new Date(d.flash_expires_at) > new Date();
            const activePct = isFlashActive ? d.flash_discount_pct : d.discount_pct;
            const color = tierColor(activePct);
            const channelLabel = d.channel === 'in_store' ? 'In-Store' : d.channel === 'online' ? 'Online' : null;

            const CardInner = (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <div className="font-black text-white text-sm">{d.brand_name}</div>
                    {channelLabel && (
                      <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: color + '22', color, fontSize: 10 }}>{channelLabel}</span>
                    )}
                    {isFlashActive && (
                      <span className="text-xs font-black px-2 py-0.5 rounded animate-pulse" style={{ background: '#ef444422', color: '#ef4444', fontSize: 10 }}>⚡ FLASH</span>
                    )}
                  </div>
                  {d.description && <div className="text-xs text-gray-400 mt-0.5">{d.description}</div>}
                  <div className="text-xs mt-1 flex items-center gap-3 flex-wrap" style={{ color }}>
                    <span>{activePct}% off{d.min_purchase > 0 ? ` on $${d.min_purchase}+` : ''}</span>
                    {isFlashActive && (
                      <span className="font-mono" style={{ color: '#ef4444' }}>
                        <Countdown expiresAt={d.flash_expires_at} />
                      </span>
                    )}
                    {!isFlashActive && d.flash_expires_at && (
                      <span style={{ color: '#6b7280' }}>Flash ended · {d.discount_pct}% off</span>
                    )}
                  </div>
                </div>
                <button
                  onClick={(e) => copy(e, d.coupon_code, d.id)}
                  className="shrink-0 font-mono font-bold text-sm px-4 py-2 rounded-xl transition-all"
                  style={{ background: color + '22', color, border: `1px solid ${color}55` }}
                >
                  {copied === d.id ? '✓ Copied!' : d.coupon_code}
                </button>
              </>
            );

            return d.click_url ? (
              <a
                key={d.id}
                href={d.click_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl px-4 py-4 flex items-center justify-between gap-4 no-underline block"
                style={{ background: '#0b1629', border: `1px solid ${color}33`, textDecoration: 'none', display: 'flex', cursor: 'pointer' }}
              >
                {CardInner}
              </a>
            ) : (
              <div
                key={d.id}
                className="rounded-xl px-4 py-4 flex items-center justify-between gap-4"
                style={{ background: '#0b1629', border: `1px solid ${color}33` }}
              >
                {CardInner}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function WorldNewsPage() {
  const navigate = useNavigate();
  const [issues, setIssues] = useState(FALLBACK_ISSUES);
  const [loading, setLoading] = useState(true);
  const [issueIdx, setIssueIdx] = useState(0);
  const [activeSection, setActiveSection] = useState('front');
  const contentRef = useRef(null);

  useEffect(() => {
    fetch('/api/world-news/issues')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data) && data.length) {
          setIssues(data);
          setIssueIdx(data.length - 1);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const issue = issues[issueIdx] || issues[0];

  function goTo(id) {
    setActiveSection(id);
    contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function prevIssue() { if (issueIdx > 0) { setIssueIdx(i => i - 1); setActiveSection('front'); } }
  function nextIssue() { if (issueIdx < issues.length - 1) { setIssueIdx(i => i + 1); setActiveSection('front'); } }

  const currentSection = SECTIONS.find(s => s.id === activeSection);

  const sectionContent = {
    front: <FrontPageSection frontPage={issue.frontPage} />,
    spotlight: <SpotlightSection stories={issue.spotlight} />,
    student: <StudentVoicesSection stories={issue.studentVoices} />,
    community: <CommunitySection stories={issue.community} />,
    inside: <BrantValeInsideSection content={issue.inside} />,
    tech: <TechCornerSection stories={issue.tech} />,
    cache: <CacheSection coupons={issue.coupons} />,
    sports: <SportsSection />,
  };

  const skin = issue.skin || null;

  return (
    <SponsorSkin skin={skin}>
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      {/* Masthead */}
      <header className="border-b border-white/5" style={{ background: 'rgba(5,10,25,0.98)', backdropFilter: 'blur(12px)', position: 'sticky', top: 0, zIndex: 50 }}>
        <div className="max-w-2xl mx-auto" style={{ paddingLeft: 'max(16px,env(safe-area-inset-left,0px))', paddingRight: 'max(16px,env(safe-area-inset-right,0px))', paddingBlock: '12px' }}>
          <div className="flex items-center justify-between gap-3">
            <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition-colors">
              <ArrowLeft size={18} />
            </button>
            <div className="text-center flex-1">
              <div className="font-black text-white text-lg tracking-tight">Brantvale World News</div>
              <div className="text-xs text-gray-400">{issue.date} · Issue {issue.number}</div>
            </div>
            {/* Issue navigation */}
            <div className="flex items-center gap-1">
              <button onClick={prevIssue} disabled={issueIdx === 0}
                className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                style={{ background: issueIdx === 0 ? 'transparent' : 'rgba(255,255,255,0.08)', color: issueIdx === 0 ? '#374151' : '#9ca3af' }}>
                <ChevronLeft size={14} />
              </button>
              <span className="text-xs text-gray-500 font-mono w-10 text-center">{issueIdx + 1}/{issues.length}</span>
              <button onClick={nextIssue} disabled={issueIdx === issues.length - 1}
                className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                style={{ background: issueIdx === issues.length - 1 ? 'transparent' : 'rgba(255,255,255,0.08)', color: issueIdx === issues.length - 1 ? '#374151' : '#9ca3af' }}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Section nav */}
        <div className="border-t border-white/5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          <div className="flex" style={{ paddingLeft: 'max(12px,env(safe-area-inset-left,0px))', paddingRight: 'max(12px,env(safe-area-inset-right,0px))' }}>
            {SECTIONS.map(sec => (
              <button key={sec.id} onClick={() => goTo(sec.id)}
                className="shrink-0 px-3 py-2.5 text-xs font-bold transition-all whitespace-nowrap border-b-2"
                style={{ color: activeSection === sec.id ? '#60a5fa' : '#6b7280', borderBottomColor: activeSection === sec.id ? '#60a5fa' : 'transparent' }}>
                {sec.icon} {sec.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Recognition banner */}
      <div className="text-center py-2.5 px-4" style={{ background: 'linear-gradient(90deg,#1e3a2f,#1a3a1e,#1e3a2f)', borderBottom: '1px solid rgba(16,185,129,0.25)' }}>
        <span className="text-emerald-300 font-black text-xs">Featured in Brantvale?</span>
        <span className="text-emerald-600 text-xs"> Your first year is free. That's how we say thank you.</span>
      </div>

      {/* Hero tagline */}
      <div className="text-center py-6 px-5 border-b border-white/5" style={{ background: 'linear-gradient(180deg,rgba(30,58,95,0.15) 0%,transparent 100%)' }}>
        <div className="text-xs font-black uppercase tracking-widest text-blue-400 mb-1">{issue.tagline}</div>
        <div className="text-gray-500 text-xs">The news that doesn't get made — made.</div>
      </div>

      {/* Content */}
      <main ref={contentRef} className="max-w-2xl mx-auto py-8" style={{ paddingLeft: 'max(16px,env(safe-area-inset-left,0px))', paddingRight: 'max(16px,env(safe-area-inset-right,0px))' }}>
        <div className="flex items-center gap-3 mb-6">
          <span className="text-2xl">{currentSection.icon}</span>
          <div>
            <h2 className="font-black text-white text-xl">{currentSection.label}</h2>
            {activeSection === 'cache' && <div className="text-xs text-amber-400 font-bold">Scratch. Flip. Spin. Win.</div>}
          </div>
        </div>
        {sectionContent[activeSection]}
      </main>

      {/* Issue navigation footer */}
      <div className="max-w-2xl mx-auto px-4 py-6 flex items-center justify-between gap-4 border-t border-white/5">
        <button onClick={prevIssue} disabled={issueIdx === 0}
          className="flex items-center gap-2 text-sm font-bold transition-colors"
          style={{ color: issueIdx === 0 ? '#374151' : '#60a5fa' }}>
          <ChevronLeft size={16} /> {issueIdx > 0 ? `Issue ${issues[issueIdx - 1].number}` : ''}
        </button>
        <div className="text-xs text-gray-600">Issue {issue.number} of {issues.length}</div>
        <button onClick={nextIssue} disabled={issueIdx === issues.length - 1}
          className="flex items-center gap-2 text-sm font-bold transition-colors"
          style={{ color: issueIdx === issues.length - 1 ? '#374151' : '#60a5fa' }}>
          {issueIdx < issues.length - 1 ? `Issue ${issues[issueIdx + 1].number}` : ''} <ChevronRight size={16} />
        </button>
      </div>

      {/* Subscribe CTA */}
      <div className="max-w-2xl mx-auto px-4 pb-8 space-y-4">

        {/* Earned free year */}
        <div className="rounded-2xl p-6" style={{ background: 'linear-gradient(135deg,#0b1e14,#0d2010)', border: '1px solid rgba(16,185,129,0.4)' }}>
          <div className="flex items-start gap-4">
            <div className="text-3xl shrink-0">✨</div>
            <div className="flex-1">
              <div className="text-xs font-black uppercase tracking-widest text-emerald-400 mb-1">You Earned It</div>
              <h3 className="font-black text-white text-lg mb-2">Featured in Brantvale? You and your people are covered.</h3>
              <p className="text-gray-400 text-sm leading-relaxed mb-3">
                If Brantvale World News ran your story — or your company did something the world should see — your first year is free. So is your family's. So are your close friends'. The people who were there with you, who know what it took — they get it too.
              </p>
              <p className="text-gray-500 text-xs leading-relaxed mb-4">
                People have small circles. We know that. This isn't a giveaway — it's how a community grows. You bring the people who know you. They read the issue you're in. Some of them become readers for life. That's how this works.
              </p>
              <p className="text-gray-500 text-xs leading-relaxed mb-4">
                Covers Spotlight features, Student Voices authors, Community heroes, and any person or organization we published. Reach out and tell us who you're bringing — we'll take care of it.
              </p>
              <button onClick={() => { navigator.clipboard.writeText('hello@brantvale.com'); }}
                className="px-5 py-2.5 rounded-xl text-sm font-black"
                style={{ background: 'rgba(16,185,129,0.2)', color: '#10b981', border: '1px solid rgba(16,185,129,0.4)' }}>
                ✉️ Claim it — copy hello@brantvale.com
              </button>
            </div>
          </div>
        </div>

        {/* Paid subscription */}
        <SubscribeBox />

      </div>

      {/* Member deals — advertiser coupons */}
      <MemberDealsSection />

      {/* Advertiser CTA */}
      <div className="max-w-2xl mx-auto px-4 pb-8">
        <div className="rounded-2xl p-6" style={{ background: '#0f172a', border: '1px solid #1e3a5f' }}>
          <div className="text-xs font-black uppercase tracking-widest text-blue-400 mb-3">Advertise in Brantvale World News</div>
          <h3 className="font-black text-white text-lg mb-2">Buy a time slot. Run a campaign.</h3>
          <p className="text-gray-400 text-sm leading-relaxed mb-4">
            Three placements. No interruptions. Readers who actually read — and subscribers who showed up for the deals.
          </p>
          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              { label: 'Pre-roll video', desc: 'Plays before the issue loads' },
              { label: 'Section sponsor', desc: 'Your name on a full section' },
              { label: 'Issue takeover', desc: 'Own a whole issue end to end' },
              { label: 'Member deal', desc: 'Your coupon in the deals section' },
            ].map(item => (
              <div key={item.label} className="rounded-xl p-3" style={{ background: '#111827', border: '1px solid #1e3a5f' }}>
                <div className="text-white font-black text-xs mb-0.5">{item.label}</div>
                <div className="text-gray-500 text-xs">{item.desc}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => { navigator.clipboard.writeText('hello@brantvale.com'); }}
              className="flex-1 py-2.5 rounded-xl text-sm font-black transition-colors"
              style={{ background: '#1e3a5f', color: '#60a5fa', border: '1px solid #2563eb' }}>
              ✉️ Copy email — hello@brantvale.com
            </button>
            <a href="tel:+15126768893"
              className="flex-1 py-2.5 rounded-xl text-sm font-black text-center transition-colors"
              style={{ background: 'rgba(255,255,255,0.04)', color: '#9ca3af', border: '1px solid #1f2937' }}>
              📞 (512) 676-8893
            </a>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 mt-4">
        <div className="max-w-2xl mx-auto text-center" style={{ paddingLeft: 'max(16px,env(safe-area-inset-left,0px))', paddingRight: 'max(16px,env(safe-area-inset-right,0px))' }}>
          <div className="font-black text-white text-base mb-1">Brantvale World News</div>
          <div className="text-xs text-gray-500 mb-4">{issue.tagline}</div>
          <div className="text-xs text-gray-500">
            Advertise ·{' '}
            <button onClick={() => navigator.clipboard.writeText('hello@brantvale.com')} className="text-gray-400 hover:text-white transition-colors bg-transparent border-none cursor-pointer text-xs p-0">hello@brantvale.com</button>
            {' · '}
            <a href="tel:+15126768893" className="text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
          </div>
          <div className="text-xs text-gray-600 mt-3">© {new Date().getFullYear()} Brantvale. All rights reserved.</div>
        </div>
      </footer>
    </div>
    </SponsorSkin>
  );
}
