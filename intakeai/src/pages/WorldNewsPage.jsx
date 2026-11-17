import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Play, Zap, Users, BookOpen, Globe, Cpu, Lightbulb, Trophy } from 'lucide-react';

// ─── Mock issue data ───────────────────────────────────────────────────────────
const ISSUE = {
  number: 1,
  date: 'November 2026',
  tagline: 'The paper that runs the other way.',
};

const FRONT_PAGE = {
  headline: 'Three Communities Turned Empty Lots Into Libraries — And Nobody Paid Attention',
  deck: 'While every headline chased the noise, residents in Detroit, Memphis, and Fresno quietly converted abandoned land into free reading spaces. This is what that looked like from the inside.',
  author: 'BrantVale World News',
  readTime: '4 min read',
  context: 'The world has plenty of hard things happening right now. We know. This paper exists because the response to those things — the people who build something anyway — is the story nobody is running.',
};

const SECTIONS = [
  { id: 'front', label: 'Front Page', icon: '📰' },
  { id: 'spotlight', label: 'Spotlight', icon: '✨' },
  { id: 'student', label: 'Student Voices', icon: '📝' },
  { id: 'community', label: 'Community', icon: '🏘️' },
  { id: 'inside', label: 'BrantVale Inside', icon: '🎤' },
  { id: 'tech', label: 'Tech Corner', icon: '⚡' },
  { id: 'cache', label: 'Cache', icon: '🎯' },
  { id: 'sports', label: 'Sports', icon: '🏆' },
];

const SPOTLIGHT_STORIES = [
  {
    name: 'Marcus Webb',
    location: 'Birmingham, AL',
    headline: 'He Rebuilt the Scoreboard at His Old High School. It Took Him Three Years.',
    desc: 'Nobody asked him to. He just remembered what it felt like to look up at a broken thing every game.',
  },
  {
    name: 'Dr. Priya Nair',
    location: 'Houston, TX',
    headline: 'She Teaches 11th Grade Chemistry and Runs a Free Saturday Tutoring Program',
    desc: 'Fourteen years. Never charged a dollar. "The kids who need it most can\'t afford it most."',
  },
];

const STUDENT_STORIES = [
  {
    author: 'Jordan M., Age 9 — 3rd Grade, Austin TX',
    headline: 'My Grandma Makes The Best Food And Here Is Why',
    preview: 'Every Sunday she makes something different. Last week it was something she called sofrito rice and I ate three plates of it...',
  },
  {
    author: 'Aaliyah T., Age 10 — 4th Grade, Memphis TN',
    headline: 'What The Library Means To Me',
    preview: 'Some people think libraries are quiet and boring. Those people have never been to my library on a Saturday morning...',
  },
  {
    author: 'Deon R., Age 9 — 3rd Grade, Detroit MI',
    headline: 'I Want To Be An Engineer Because Of A YouTube Video',
    preview: 'I did not know what an engineer was until six months ago. Now I want to be one and I can tell you exactly why...',
  },
];

const COMMUNITY_STORIES = [
  {
    city: 'Chicago, IL',
    headline: 'Corner Store Owner Has Kept Prices Frozen For Three Years So His Block Can Eat',
    tag: 'Local Hero',
  },
  {
    city: 'Atlanta, GA',
    headline: 'The Barbershop That Doubles as a Financial Literacy Classroom Every Tuesday',
    tag: 'Community',
  },
  {
    city: 'Phoenix, AZ',
    headline: '17-Year-Old Starts Clothing Drive That\'s Now in 12 Cities',
    tag: 'Youth',
  },
];

const INSIDE_CONTENT = [
  {
    type: 'video',
    title: 'Rap Battle — The House — October Session',
    desc: 'Members agreed to be recorded. This one went somewhere unexpected.',
    duration: '3:42',
    ageGated: true,
    tag: '🎤 BrantVale House',
    aiReport: {
      summary: 'Selected for high energy variance in the 2:14–2:58 segment. Engagement prediction: top 8% of House content. The exchange at 2:31 is the moment — unrehearsed, direct, authentic. No comparable segment found in prior sessions.',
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
    desc: 'The first session. What happened, what was said, and what\'s coming next.',
    tag: '🎬 House Events',
    aiReport: {
      summary: 'Selected for sustained engagement across full session length — unusual for recap format. Reader completion rate predicted at 71%, versus 34% average. The guest instructor\'s approach to failure as a tool is the anchor.',
      confidence: 88,
      selected: 'Nov 5, 2026',
    },
    participants: [
      { initials: 'S.W.', status: 'consented' },
      { initials: 'J.B.', status: 'consented' },
    ],
  },
];

const TECH_STORIES = [
  {
    headline: 'The Small Lab That Figured Out How to Desalinate Water With Almost No Energy',
    desc: 'Not a product. Not for sale yet. A result. And it matters.',
    tag: 'Science',
  },
  {
    headline: 'Teachers Are Using AI to Write IEPs in 20 Minutes Instead of 3 Hours',
    desc: 'The hours they\'re getting back are going back to students. That\'s the story.',
    tag: 'Education Tech',
  },
];

// ─── Cache Section ─────────────────────────────────────────────────────────────
const COUPONS = [
  {
    id: 1,
    brand: 'Tide',
    offer: '$1.50 off any Tide product',
    mechanic: 'scratch',
    code: 'BVCACHE-TIDE-01',
    rarity: 'common',
    color: '#3b82f6',
  },
  {
    id: 2,
    brand: 'Domino\'s',
    offer: 'Free medium pizza',
    mechanic: 'puzzle',
    code: 'BVCACHE-DOM-FREE',
    rarity: 'jackpot',
    color: '#ef4444',
    remaining: 50,
  },
  {
    id: 3,
    brand: 'Nike',
    offer: '20% off your next order',
    mechanic: 'flip',
    code: 'BVCACHE-NIKE-20',
    rarity: 'common',
    color: '#10b981',
  },
  {
    id: 4,
    brand: 'Spotify',
    offer: '3 months Premium for $0.99',
    mechanic: 'spin',
    code: 'BVCACHE-SPOT-3M',
    rarity: 'rare',
    color: '#8b5cf6',
  },
];

function ScratchCoupon({ coupon, onReveal, revealed }) {
  const canvasRef = useRef(null);
  const [scratching, setScratching] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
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
    setProgress(pct);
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
    <div
      className="relative cursor-pointer select-none"
      style={{ perspective: 600 }}
      onClick={!revealed ? onReveal : undefined}
    >
      <div
        className="relative w-full transition-transform duration-700"
        style={{
          transformStyle: 'preserve-3d',
          transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
          height: 80,
        }}
      >
        <div
          className="absolute inset-0 rounded-xl flex items-center justify-center"
          style={{ backfaceVisibility: 'hidden', background: '#374151' }}
        >
          <span className="text-gray-300 font-bold text-sm">TAP TO FLIP 🃏</span>
        </div>
        <div
          className="absolute inset-0 rounded-xl flex items-center justify-center"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: coupon.color + '33', border: `1px solid ${coupon.color}66` }}
        >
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
    const next = [...pieces];
    next[i] = true;
    setPieces(next);
    if (next.every(Boolean)) setTimeout(onReveal, 300);
  }

  if (revealed) return null;

  return (
    <div className="grid grid-cols-2 gap-1.5 h-20">
      {pieces.map((done, i) => (
        <button
          key={i}
          onClick={() => tap(i)}
          className="rounded-lg transition-all duration-300 font-bold text-xs flex items-center justify-center"
          style={{
            background: done ? coupon.color + '55' : '#374151',
            border: `2px solid ${done ? coupon.color : '#4b5563'}`,
            color: done ? coupon.color : '#9ca3af',
          }}
        >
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
    const extra = 1440 + Math.floor(Math.random() * 360);
    setDeg(d => d + extra);
    setTimeout(() => { setSpinning(false); onReveal(); }, 1800);
  }

  return (
    <div className="flex items-center justify-center gap-6 h-20">
      <div
        className="w-14 h-14 rounded-full border-4 flex items-center justify-center cursor-pointer text-2xl transition-transform duration-[1800ms]"
        style={{
          borderColor: coupon.color,
          transform: `rotate(${deg}deg)`,
          background: coupon.color + '22',
        }}
        onClick={spin}
      >
        🎰
      </div>
      {!revealed && (
        <button
          onClick={spin}
          disabled={spinning}
          className="text-sm font-bold px-4 py-2 rounded-lg"
          style={{ background: coupon.color, color: '#fff', opacity: spinning ? 0.6 : 1 }}
        >
          {spinning ? 'Spinning…' : 'SPIN'}
        </button>
      )}
    </div>
  );
}

function CacheCard({ coupon, idx }) {
  const [revealed, setRevealed] = useState(false);
  const [won, setWon] = useState(false);
  const isJackpot = coupon.rarity === 'jackpot';

  function handleReveal() {
    setRevealed(true);
    setTimeout(() => setWon(true), 400);
  }

  return (
    <div
      className="rounded-2xl p-5 relative overflow-hidden"
      style={{
        background: isJackpot ? 'linear-gradient(135deg, #1c0a00 0%, #3b1500 100%)' : '#111827',
        border: `1px solid ${isJackpot ? '#f59e0b88' : coupon.color + '44'}`,
        boxShadow: isJackpot ? '0 0 30px rgba(245,158,11,0.15)' : 'none',
      }}
    >
      {isJackpot && (
        <div className="absolute top-3 right-3 px-2 py-1 rounded-full text-xs font-black"
          style={{ background: '#f59e0b', color: '#000' }}>
          🏆 JACKPOT — {coupon.remaining} left
        </div>
      )}

      <div className="mb-3">
        <div className="text-xs font-black uppercase tracking-widest mb-1" style={{ color: coupon.color }}>
          {coupon.brand}
        </div>
        {!won && (
          <div className="text-gray-400 text-xs">
            {coupon.mechanic === 'scratch' && 'Scratch to reveal'}
            {coupon.mechanic === 'flip' && 'Tap to flip'}
            {coupon.mechanic === 'puzzle' && 'Tap all 4 pieces to unlock'}
            {coupon.mechanic === 'spin' && 'Spin to reveal'}
          </div>
        )}
        {won && (
          <div className="text-white font-black text-lg">{coupon.offer}</div>
        )}
      </div>

      {!won && (
        <div className="relative">
          {coupon.mechanic === 'scratch' && (
            <div className="relative rounded-xl overflow-hidden" style={{ height: 80 }}>
              <div className="absolute inset-0 rounded-xl flex items-center justify-center"
                style={{ background: coupon.color + '22', border: `1px solid ${coupon.color}44` }}>
                <div className="text-center">
                  <div className="font-black text-white">{coupon.offer}</div>
                  <div className="text-xs mt-1" style={{ color: coupon.color }}>Code: {coupon.code}</div>
                </div>
              </div>
              <ScratchCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />
            </div>
          )}
          {coupon.mechanic === 'flip' && (
            <FlipCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />
          )}
          {coupon.mechanic === 'puzzle' && (
            <PuzzleCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />
          )}
          {coupon.mechanic === 'spin' && (
            <SpinCoupon coupon={coupon} onReveal={handleReveal} revealed={revealed} />
          )}
        </div>
      )}

      {won && (
        <div className="mt-3">
          <div className="bg-black/40 rounded-xl px-4 py-3 font-mono text-sm flex items-center justify-between gap-3"
            style={{ border: `1px solid ${coupon.color}44` }}>
            <span style={{ color: coupon.color }}>{coupon.code}</span>
            <button
              onClick={() => navigator.clipboard.writeText(coupon.code).catch(() => {})}
              className="text-xs font-bold px-3 py-1 rounded-lg"
              style={{ background: coupon.color + '33', color: coupon.color }}
            >
              Copy
            </button>
          </div>
          {isJackpot && (
            <div className="mt-3 p-3 rounded-xl text-xs text-amber-200 leading-relaxed"
              style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)' }}>
              🎉 You got the jackpot. Your BrantVale subscription just got a lot cheaper — you paid $25 for the year and you just walked away with a free {coupon.brand}. That's real money back.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Ad Slot ───────────────────────────────────────────────────────────────────
function AdSlot({ size = 'inline', label }) {
  if (size === 'takeover') {
    return (
      <div className="relative w-full flex items-center justify-center rounded-2xl overflow-hidden"
        style={{ minHeight: 220, background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)', border: '1px solid #312e81' }}>
        <div className="text-center px-6">
          <div className="text-xs font-black uppercase tracking-widest text-indigo-400 mb-2">Sponsored</div>
          <div className="text-white font-black text-xl mb-1">{label || 'Your brand here'}</div>
          <div className="text-indigo-300 text-xs">Full-page video ad · Swipe up to continue reading</div>
          <div className="mt-4 flex items-center justify-center gap-2 text-indigo-300 text-xs">
            <Play size={14} />
            <span>Video plays here</span>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl px-5 py-4 flex items-center gap-4"
      style={{ background: '#0f172a', border: '1px solid #1e3a5f' }}>
      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: '#1e3a5f' }}>
        <Play size={16} className="text-blue-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-blue-400 font-bold uppercase tracking-widest mb-0.5">Sponsored</div>
        <div className="text-sm text-gray-200 font-semibold truncate">{label || 'Your ad runs here'}</div>
        <div className="text-xs text-gray-400">Inline video or static placement</div>
      </div>
      <div className="text-xs text-gray-500 shrink-0">ad</div>
    </div>
  );
}

// ─── Section components ────────────────────────────────────────────────────────
function FrontPageSection() {
  return (
    <div className="space-y-8">
      <div className="rounded-2xl overflow-hidden"
        style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
        <div className="p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest mb-4"
            style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>
            Lead Story
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight mb-3">
            {FRONT_PAGE.headline}
          </h2>
          <p className="text-gray-300 leading-relaxed mb-5">{FRONT_PAGE.deck}</p>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="text-xs text-gray-400">{FRONT_PAGE.author} · {FRONT_PAGE.readTime}</div>
            <button className="flex items-center gap-1.5 text-sm font-bold text-blue-400 hover:text-blue-300 transition-colors">
              Read the full story <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="px-6 sm:px-8 pb-6">
          <div className="rounded-xl p-4 text-sm text-gray-300 leading-relaxed italic"
            style={{ background: 'rgba(255,255,255,0.03)', borderLeft: '3px solid #3b82f6' }}>
            {FRONT_PAGE.context}
          </div>
        </div>
      </div>

      <AdSlot size="inline" label="Your commercial runs here — static or video" />
    </div>
  );
}

function SpotlightSection() {
  return (
    <div className="space-y-5">
      <p className="text-gray-400 text-sm leading-relaxed">
        People doing something worth seeing. Nominated by the community. Published worldwide.
      </p>
      {SPOTLIGHT_STORIES.map((s, i) => (
        <div key={i} className="rounded-2xl p-6"
          style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 font-black text-lg"
              style={{ background: 'rgba(139,92,246,0.2)', border: '1px solid rgba(139,92,246,0.3)', color: '#a78bfa' }}>
              {s.name[0]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-black text-white text-base leading-tight mb-1">{s.headline}</div>
              <div className="text-xs text-violet-400 mb-3">{s.name} · {s.location}</div>
              <p className="text-gray-300 text-sm leading-relaxed">{s.desc}</p>
            </div>
          </div>
        </div>
      ))}
      <div className="rounded-xl p-4 text-center"
        style={{ background: 'rgba(139,92,246,0.05)', border: '1px dashed rgba(139,92,246,0.3)' }}>
        <div className="text-violet-300 font-bold text-sm mb-1">Know someone worth spotlighting?</div>
        <div className="text-gray-400 text-xs">Submit a nomination and BrantVale reviews it. If it runs, it runs worldwide.</div>
      </div>
    </div>
  );
}

function StudentVoicesSection() {
  return (
    <div className="space-y-5">
      <div className="rounded-xl p-4 text-sm leading-relaxed"
        style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
        <span className="text-emerald-300 font-black">These are real voices.</span>
        <span className="text-gray-300"> Every article in this section was written by a BrantVale student member, 3rd grade and up. No edits to their words. No corrections to their voice. This is what they said.</span>
      </div>
      {STUDENT_STORIES.map((s, i) => (
        <div key={i} className="rounded-2xl p-5"
          style={{ background: '#0b1629', border: '1px solid rgba(16,185,129,0.2)' }}>
          <div className="text-xs text-emerald-400 font-bold uppercase tracking-widest mb-2">{s.author}</div>
          <div className="font-black text-white text-base mb-2">{s.headline}</div>
          <p className="text-gray-300 text-sm leading-relaxed">{s.preview}</p>
          <button className="mt-3 text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors">
            Read the full piece <ChevronRight size={14} />
          </button>
        </div>
      ))}
      <AdSlot size="inline" label="Sponsor a student issue — your name here" />
    </div>
  );
}

function CommunitySection() {
  return (
    <div className="space-y-4">
      <p className="text-gray-400 text-sm">What's actually happening in people's neighborhoods. The stories that don't travel.</p>
      {COMMUNITY_STORIES.map((s, i) => (
        <div key={i} className="rounded-2xl p-5 flex items-start gap-4"
          style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="text-xs font-black px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(59,130,246,0.15)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.3)' }}>
                {s.tag}
              </span>
              <span className="text-xs text-gray-400">{s.city}</span>
            </div>
            <div className="font-black text-white text-base leading-tight">{s.headline}</div>
            <button className="mt-2 text-xs font-bold text-blue-400 flex items-center gap-1 hover:text-blue-300 transition-colors">
              Read more <ChevronRight size={14} />
            </button>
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
    <div className="rounded-xl p-4 space-y-3"
      style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${allClear ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}` }}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-widest"
            style={{ color: allClear ? '#10b981' : '#f59e0b' }}>
            {allClear ? '✓ All Consented · Cleared to Run' : `⏳ Awaiting Consent · ${pending} pending`}
          </span>
        </div>
        <span className="text-xs text-gray-500">{consented}/{total} confirmed</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {participants.map((p, i) => (
          <div key={i}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
            style={{
              background: p.status === 'consented' ? 'rgba(16,185,129,0.1)' : p.status === 'declined' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
              border: `1px solid ${p.status === 'consented' ? 'rgba(16,185,129,0.3)' : p.status === 'declined' ? 'rgba(239,68,68,0.3)' : 'rgba(245,158,11,0.3)'}`,
              color: p.status === 'consented' ? '#10b981' : p.status === 'declined' ? '#ef4444' : '#f59e0b',
            }}>
            <span>{p.initials}</span>
            <span>{p.status === 'consented' ? '✓' : p.status === 'declined' ? '✗' : '…'}</span>
          </div>
        ))}
      </div>
      {pending > 0 && (
        <p className="text-xs text-gray-400 leading-relaxed">
          BrantVale contacted each participant individually. Content holds until everyone replies. No human reviewed the footage to select it — see AI report below.
        </p>
      )}
      {declined > 0 && (
        <p className="text-xs text-gray-400 leading-relaxed">
          One or more participants declined. Their appearance will be handled creatively before this runs — their call, their terms.
        </p>
      )}
    </div>
  );
}

function AIReport({ report, expanded, onToggle }) {
  return (
    <div className="rounded-xl overflow-hidden"
      style={{ border: '1px solid rgba(99,102,241,0.3)', background: 'rgba(99,102,241,0.05)' }}>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-widest text-indigo-400">⚡ Why AI picked this</span>
          <span className="text-xs px-2 py-0.5 rounded-full font-bold"
            style={{ background: 'rgba(99,102,241,0.2)', color: '#818cf8' }}>
            {report.confidence}% confidence
          </span>
        </div>
        <ChevronRight size={14} className="text-indigo-400 transition-transform"
          style={{ transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)' }} />
      </button>
      {expanded && (
        <div className="px-4 pb-4 space-y-2">
          <p className="text-sm text-gray-300 leading-relaxed">{report.summary}</p>
          <div className="flex items-center gap-4 text-xs text-gray-500 pt-1">
            <span>Selected {report.selected}</span>
            <span>·</span>
            <span>No human reviewed this content to make this selection</span>
          </div>
        </div>
      )}
    </div>
  );
}

function BrantValeInsideSection() {
  const [expandedReports, setExpandedReports] = useState({});

  function toggleReport(i) {
    setExpandedReports(prev => ({ ...prev, [i]: !prev[i] }));
  }

  const allConsented = item => item.participants.every(p => p.status === 'consented');

  return (
    <div className="space-y-5">
      <div className="rounded-xl p-4 text-sm leading-relaxed"
        style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)' }}>
        <span className="text-amber-300 font-black">How this works.</span>
        <span className="text-gray-300"> AI selects content from House recordings. No human watches the footage to pick it. Every person in the content gets contacted individually — told what AI found and why, what they'd be paid, and asked for consent. It doesn't run until everyone says yes.</span>
      </div>

      {INSIDE_CONTENT.map((item, i) => (
        <div key={i} className="rounded-2xl overflow-hidden"
          style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
          <div className="p-5 space-y-4">
            <div>
              <div className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: '#f59e0b' }}>
                {item.tag}
              </div>
              <div className="font-black text-white text-base mb-1">{item.title}</div>
              <p className="text-gray-300 text-sm leading-relaxed">{item.desc}</p>
            </div>

            <AIReport report={item.aiReport} expanded={!!expandedReports[i]} onToggle={() => toggleReport(i)} />

            <ConsentBadge participants={item.participants} />

            {allConsented(item) && item.type === 'video' && (
              <div>
                {item.ageGated && (
                  <div className="rounded-xl p-3 text-xs text-amber-200"
                    style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)' }}>
                    🔞 Strong language. 18+ to watch.
                  </div>
                )}
                <div className="rounded-xl flex items-center justify-center cursor-pointer group transition-colors mt-3"
                  style={{ height: 110, background: 'rgba(255,255,255,0.03)', border: '1px dashed #374151' }}>
                  <div className="flex items-center gap-3 text-gray-400 group-hover:text-white transition-colors">
                    <div className="w-12 h-12 rounded-full border-2 border-current flex items-center justify-center">
                      <Play size={20} className="ml-1" />
                    </div>
                    <div>
                      <div className="font-bold text-sm">Play</div>
                      <div className="text-xs opacity-60">{item.duration}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!allConsented(item) && (
              <div className="rounded-xl flex items-center justify-center"
                style={{ height: 90, background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.08)' }}>
                <div className="text-center">
                  <div className="text-gray-500 text-sm font-bold">Held — pending consent</div>
                  <div className="text-gray-600 text-xs mt-1">Content releases when all participants confirm</div>
                </div>
              </div>
            )}

            {allConsented(item) && item.type === 'recap' && (
              <button className="text-sm font-bold text-amber-400 flex items-center gap-1 hover:text-amber-300 transition-colors">
                Read the recap <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      ))}
      <AdSlot size="takeover" label="Full-page video ad — your commercial, your audience" />
    </div>
  );
}

function TechCornerSection() {
  return (
    <div className="space-y-5">
      <p className="text-gray-400 text-sm">New things actually worth knowing about. Not product releases. Not spec sheets. Things that move.</p>
      {TECH_STORIES.map((s, i) => (
        <div key={i} className="rounded-2xl p-5"
          style={{ background: '#0b1629', border: '1px solid rgba(99,102,241,0.3)' }}>
          <span className="inline-block text-xs font-black px-2 py-0.5 rounded-full mb-3"
            style={{ background: 'rgba(99,102,241,0.15)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.3)' }}>
            {s.tag}
          </span>
          <div className="font-black text-white text-base leading-tight mb-2">{s.headline}</div>
          <p className="text-gray-300 text-sm leading-relaxed">{s.desc}</p>
          <button className="mt-3 text-xs font-bold text-indigo-400 flex items-center gap-1 hover:text-indigo-300 transition-colors">
            Full story <ChevronRight size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

function CacheSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const coupon = COUPONS[activeIdx];

  return (
    <div className="space-y-5">
      <div className="rounded-xl p-4 text-sm leading-relaxed"
        style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
        <span className="text-amber-300 font-black">The Cache.</span>
        <span className="text-gray-300"> Every coupon works different. Every one is live. One of them this issue is a jackpot — free product, limited count. Swipe through and find it.</span>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
        {COUPONS.map((c, i) => (
          <button
            key={c.id}
            onClick={() => setActiveIdx(i)}
            className="shrink-0 px-4 py-2 rounded-full text-xs font-black transition-all"
            style={{
              background: activeIdx === i ? c.color : 'rgba(255,255,255,0.05)',
              color: activeIdx === i ? '#fff' : '#9ca3af',
              border: `1px solid ${activeIdx === i ? c.color : 'rgba(255,255,255,0.1)'}`,
            }}
          >
            {c.brand} {c.rarity === 'jackpot' ? '🏆' : ''}
          </button>
        ))}
      </div>

      <CacheCard key={coupon.id} coupon={coupon} idx={activeIdx} />

      <div className="text-center text-xs text-gray-500 leading-relaxed">
        {activeIdx + 1} of {COUPONS.length} · Codes are unique per issue. Redemption tracked. Advertisers receive performance reports.
      </div>
    </div>
  );
}

function SportsSection() {
  return (
    <div className="rounded-2xl p-8 text-center"
      style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
      <div className="text-5xl mb-4">🏆</div>
      <h3 className="font-black text-white text-xl mb-3">Sports Section</h3>
      <p className="text-gray-400 text-sm leading-relaxed max-w-sm mx-auto mb-5">
        This section runs when a team sponsors it. BrantVale doesn't cover sports generically —
        if a team wants to be the sports section of BrantVale World News worldwide, that's the conversation.
      </p>
      <div className="inline-block text-xs font-black uppercase tracking-widest px-4 py-2 rounded-full"
        style={{ background: 'rgba(100,116,139,0.1)', color: '#64748b', border: '1px solid #1e3a5f' }}>
        Pending Sponsorship
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function WorldNewsPage() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('front');
  const contentRef = useRef(null);

  function goTo(id) {
    setActiveSection(id);
    contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const sectionContent = {
    front: <FrontPageSection />,
    spotlight: <SpotlightSection />,
    student: <StudentVoicesSection />,
    community: <CommunitySection />,
    inside: <BrantValeInsideSection />,
    tech: <TechCornerSection />,
    cache: <CacheSection />,
    sports: <SportsSection />,
  };

  const currentSection = SECTIONS.find(s => s.id === activeSection);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <meta name="claude:viewport-fit-sides" content="cover" />

      {/* Masthead */}
      <header className="border-b border-white/5"
        style={{ background: 'rgba(5,10,25,0.98)', backdropFilter: 'blur(12px)', position: 'sticky', top: 0, zIndex: 50 }}>
        <div className="max-w-2xl mx-auto"
          style={{ paddingLeft: 'max(16px, env(safe-area-inset-left,0px))', paddingRight: 'max(16px, env(safe-area-inset-right,0px))', paddingBlock: '12px' }}>
          <div className="flex items-center justify-between gap-3">
            <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition-colors">
              <ArrowLeft size={18} />
            </button>
            <div className="text-center flex-1">
              <div className="font-black text-white text-lg tracking-tight">BrantVale World News</div>
              <div className="text-xs text-gray-400">{ISSUE.date} · Issue {ISSUE.number}</div>
            </div>
            <div className="text-xs text-gray-500 font-mono">#{ISSUE.number}</div>
          </div>
        </div>

        {/* Section nav */}
        <div className="border-t border-white/5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          <div className="flex" style={{ paddingLeft: 'max(12px, env(safe-area-inset-left,0px))', paddingRight: 'max(12px, env(safe-area-inset-right,0px))' }}>
            {SECTIONS.map(sec => (
              <button
                key={sec.id}
                onClick={() => goTo(sec.id)}
                className="shrink-0 px-3 py-2.5 text-xs font-bold transition-all whitespace-nowrap border-b-2"
                style={{
                  color: activeSection === sec.id ? '#60a5fa' : '#6b7280',
                  borderBottomColor: activeSection === sec.id ? '#60a5fa' : 'transparent',
                }}
              >
                {sec.icon} {sec.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Hero tagline */}
      <div className="text-center py-6 px-5 border-b border-white/5"
        style={{ background: 'linear-gradient(180deg, rgba(30,58,95,0.15) 0%, transparent 100%)' }}>
        <div className="text-xs font-black uppercase tracking-widest text-blue-400 mb-1">
          {ISSUE.tagline}
        </div>
        <div className="text-gray-500 text-xs">The news that doesn't get made — made.</div>
      </div>

      {/* Content */}
      <main
        ref={contentRef}
        className="max-w-2xl mx-auto py-8"
        style={{ paddingLeft: 'max(16px, env(safe-area-inset-left,0px))', paddingRight: 'max(16px, env(safe-area-inset-right,0px))' }}
      >
        {/* Section header */}
        <div className="flex items-center gap-3 mb-6">
          <span className="text-2xl">{currentSection.icon}</span>
          <div>
            <h2 className="font-black text-white text-xl">{currentSection.label}</h2>
            {activeSection === 'cache' && (
              <div className="text-xs text-amber-400 font-bold">Scratch. Flip. Spin. Win.</div>
            )}
          </div>
        </div>

        {sectionContent[activeSection]}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 mt-8">
        <div className="max-w-2xl mx-auto text-center"
          style={{ paddingLeft: 'max(16px, env(safe-area-inset-left,0px))', paddingRight: 'max(16px, env(safe-area-inset-right,0px))' }}>
          <div className="font-black text-white text-base mb-1">BrantVale World News</div>
          <div className="text-xs text-gray-500 mb-4">{ISSUE.tagline}</div>
          <div className="text-xs text-gray-500">
            Advertise · <a href="mailto:hello@brantvale.com" className="text-gray-400 hover:text-white transition-colors">hello@brantvale.com</a>
            {' · '}
            <a href="tel:+15126768893" className="text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
          </div>
          <div className="text-xs text-gray-600 mt-3">© {new Date().getFullYear()} BrantVale. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
