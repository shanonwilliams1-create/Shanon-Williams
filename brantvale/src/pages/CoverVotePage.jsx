import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { COVERS } from '../data/covers-catalog.js';

const ROUNDS = 10;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function endOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
}

function lastDayOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

export default function CoverVotePage() {
  const navigate = useNavigate();

  const pairs = useMemo(() => {
    let pool = shuffle(COVERS);
    // need at least ROUNDS*2 unique-ish covers
    while (pool.length < ROUNDS * 2) pool = [...pool, ...shuffle(COVERS)];
    const result = [];
    for (let i = 0; i < ROUNDS; i++) {
      result.push([pool[i * 2], pool[i * 2 + 1]]);
    }
    return result;
  }, []);

  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState(null); // 0 or 1 — which side was tapped
  const [done, setDone] = useState(false);
  const expiryDisplay = lastDayOfMonth();

  function pick(idx) {
    if (picked !== null || done) return;
    setPicked(idx);
    setTimeout(() => {
      if (round + 1 >= ROUNDS) {
        try {
          localStorage.setItem('bv_game_expiry', endOfMonth().toISOString());
        } catch {}
        setDone(true);
      } else {
        setRound(r => r + 1);
        setPicked(null);
      }
    }, 380);
  }

  // ── Done screen ──────────────────────────────────────────────────────────────
  if (done) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-sm w-full">
          <div className="text-6xl mb-5">🎉</div>
          <h1 className="text-3xl font-black text-white mb-2">You earned 10% off</h1>
          <p className="text-gray-200 text-sm mb-1">
            Saved to this device automatically.
          </p>
          <p className="text-amber-400 text-sm font-semibold mb-1">
            Expires {expiryDisplay} — use it before the month's out.
          </p>
          <p className="text-xs text-gray-300 mb-8">Not valid on any handwork covers (hand-painted, hand-drawn, pencil, colored pencil, pen &amp; ink).</p>
          <a
            href="/order-cover"
            className="flex items-center justify-center gap-2 w-full py-4 rounded-2xl bg-violet-600 hover:bg-violet-500 text-white font-black text-base transition-colors mb-4"
          >
            <ShoppingBag className="w-5 h-5" />
            Order a cover — discount already applied
          </a>
          <button
            onClick={() => navigate('/house-covers')}
            className="w-full py-3 rounded-2xl border border-white/10 text-gray-200 hover:text-white text-sm font-semibold transition-colors"
          >
            Browse the cover catalog
          </button>
        </div>
      </div>
    );
  }

  // ── Game screen ──────────────────────────────────────────────────────────────
  const [a, b] = pairs[round];
  const progress = round / ROUNDS;

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col select-none">

      {/* Header */}
      <header className="border-b border-white/5 bg-gray-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => navigate('/house-covers')}
            className="flex items-center gap-2 text-violet-300 hover:text-violet-300 text-sm transition-colors"
          >
            <ArrowLeft size={16} />
            House Covers
          </button>
          <span className="text-sm font-bold text-white tabular-nums">
            {round} <span className="text-gray-300">/ {ROUNDS}</span>
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-0.5 bg-gray-800">
          <div
            className="h-full bg-violet-500 transition-all duration-300"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </header>

      {/* Prompt */}
      <div className="text-center pt-6 pb-4 px-4">
        <p className="text-white font-black text-base">Which one do you like?</p>
        {round === 0 && picked === null && (
          <p className="text-gray-300 text-xs mt-1.5 max-w-xs mx-auto leading-relaxed">
            10 choices — 20 covers, 2 at a time. Tap the one you like and the next pair loads.
            Finish all 10 and you'll earn <span className="text-violet-300 font-semibold">10% off your order.</span> Takes less than a minute.
          </p>
        )}
      </div>

      {/* Cover pair */}
      <div className="flex-1 flex items-start justify-center px-3 pb-8 gap-3 sm:gap-5">
        {[a, b].map((cover, idx) => {
          const isChosen = picked === idx;
          const isRejected = picked !== null && picked !== idx;
          return (
            <button
              key={`${round}-${idx}`}
              onClick={() => pick(idx)}
              className="flex-1 max-w-xs relative rounded-2xl overflow-hidden focus:outline-none"
              style={{
                transform: isChosen ? 'scale(1.03)' : isRejected ? 'scale(0.96)' : 'scale(1)',
                opacity: isRejected ? 0.4 : 1,
                transition: 'transform 0.25s ease, opacity 0.25s ease',
                boxShadow: isChosen ? '0 0 0 3px #8b5cf6, 0 20px 60px rgba(139,92,246,0.4)' : 'none',
              }}
            >
              <img
                src={cover.image}
                alt=""
                draggable={false}
                className="w-full object-cover rounded-2xl"
                style={{ aspectRatio: '2/3' }}
              />
              {/* Letter label */}
              <div className={`absolute top-3 left-3 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-colors ${
                isChosen ? 'bg-violet-500 text-white' : 'bg-black/50 text-white/70'
              }`}>
                {idx === 0 ? 'A' : 'B'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Remaining picks teaser */}
      {picked === null && round > 0 && (
        <div className="text-center pb-6">
          <p className="text-xs text-gray-400">
            {ROUNDS - round} {ROUNDS - round === 1 ? 'pick' : 'picks'} left to unlock 10% off
          </p>
        </div>
      )}
    </div>
  );
}
