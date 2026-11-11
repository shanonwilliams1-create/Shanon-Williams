import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingBag, Tag } from 'lucide-react';
import { COVERS, CATALOG_GENRES, HANDWORK_GENRES } from '../data/covers-catalog.js';

function endOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
}

function lastDayOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

const SERVICES = [
  {
    emoji: '🔍',
    title: 'Cover Checker',
    desc: 'Upload your existing cover and get a real honest breakdown — contrast, readability at thumbnail size, genre fit. Free.',
    href: '/cover-checker',
    cta: 'Check my cover →',
  },
  {
    emoji: '🗳️',
    title: 'Cover Vote',
    desc: 'Two covers, one tap. Browse 20 covers in 10 quick picks and earn 10% off your order.',
    href: '/cover-vote',
    cta: 'Start voting →',
  },
  {
    emoji: '📚',
    title: 'Premade Covers — $39',
    desc: 'Professional covers ready to go. Add your title and author name, pick your platform, done the same day.',
    href: '/order-cover',
    cta: 'Order a premade →',
  },
  {
    emoji: '🎨',
    title: 'Custom Cover Design — $45+',
    desc: 'We design a cover built around your book, your genre, and your vision. One character, simple background base price.',
    href: '/order-cover',
    cta: 'Start a custom →',
  },
  {
    emoji: '📋',
    title: 'Pre-Publish Audit — $3',
    desc: 'We read your KDP/IngramSpark submission and flag anything that will get it rejected before you submit. We fix it if we miss one.',
    href: '/pre-publish-audit',
    cta: 'Get audited →',
  },
];

const TYPE_LABELS = { premade: 'Premade', custom: 'Custom', handpainted: 'Hand Painted', series: 'Series' };
const TYPE_STYLES = {
  premade:    { bg: 'bg-violet-950/60', text: 'text-violet-300', border: 'border-violet-800/40' },
  custom:     { bg: 'bg-blue-950/60',   text: 'text-blue-300',   border: 'border-blue-800/40'   },
  handpainted:{ bg: 'bg-amber-950/60',  text: 'text-amber-300',  border: 'border-amber-800/40'  },
  series:     { bg: 'bg-emerald-950/60',text: 'text-emerald-300',border: 'border-emerald-800/40'},
};

export default function BrowseSavePage() {
  const navigate = useNavigate();
  const sentinelRef = useRef(null);
  const [earned, setEarned] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const expiryDisplay = lastDayOfMonth();

  // Check if already earned this month
  useEffect(() => {
    try {
      const exp = localStorage.getItem('bv_browse_expiry');
      if (exp && new Date() < new Date(exp)) setEarned(true);
    } catch {}
  }, []);

  // Scroll progress
  useEffect(() => {
    function onScroll() {
      const el = document.documentElement;
      const scrolled = el.scrollTop || document.body.scrollTop;
      const total = el.scrollHeight - el.clientHeight;
      setScrollPct(total > 0 ? Math.min(100, Math.round((scrolled / total) * 100)) : 0);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Sentinel at bottom — when it enters view, award discount
  useEffect(() => {
    if (earned) return;
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          try { localStorage.setItem('bv_browse_expiry', endOfMonth().toISOString()); } catch {}
          setEarned(true);
          obs.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [earned]);

  const genreGroups = CATALOG_GENRES.map(g => ({
    ...g,
    covers: COVERS.filter(c => c.genre === g.id),
  })).filter(g => g.covers.length > 0);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Sticky header with progress bar */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-violet-400 hover:text-violet-300 text-sm transition-colors"
          >
            <ArrowLeft size={16} />
            Back
          </button>
          <div className="flex items-center gap-3">
            {!earned ? (
              <span className="text-xs text-gray-500 font-medium">
                Scroll to the bottom — earn <span className="text-violet-400 font-bold">10% off</span>
              </span>
            ) : (
              <span className="text-xs text-emerald-400 font-bold">✓ 10% off earned</span>
            )}
            <span className="text-xs text-gray-600 tabular-nums w-8 text-right">{scrollPct}%</span>
          </div>
        </div>
        {/* Progress bar */}
        <div className="h-0.5 bg-gray-800">
          <div
            className="h-full transition-all duration-150"
            style={{
              width: `${scrollPct}%`,
              background: earned ? '#34d399' : '#8b5cf6',
            }}
          />
        </div>
      </header>

      {/* Hero */}
      <section className="px-5 pt-14 pb-10 text-center max-w-2xl mx-auto">
        <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3">BrantVale House Covers & More</p>
        <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-4">
          Browse & Save
        </h1>
        <p className="text-gray-400 leading-relaxed">
          Scroll through our covers and services. When you reach the bottom you'll earn{' '}
          <span className="text-white font-semibold">10% off your order</span> — saved to this device automatically.
        </p>
      </section>

      {/* Services strip */}
      <section className="max-w-6xl mx-auto px-5 pb-16">
        <h2 className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-6">What We Do</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SERVICES.map(s => (
            <a
              key={s.title}
              href={s.href}
              className="bg-gray-900 border border-white/5 rounded-2xl p-5 hover:border-violet-500/30 transition-colors group"
            >
              <div className="text-3xl mb-3">{s.emoji}</div>
              <p className="font-black text-white text-sm mb-2">{s.title}</p>
              <p className="text-xs text-gray-500 leading-relaxed mb-4">{s.desc}</p>
              <span className="text-xs text-violet-400 font-semibold group-hover:text-violet-300 transition-colors">
                {s.cta}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Covers by genre */}
      {genreGroups.map(group => (
        <section key={group.id} className="max-w-6xl mx-auto px-5 pb-16">
          <h2 className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-6 flex items-center gap-2">
            <span>{group.icon}</span> {group.label}
            <span className="text-gray-700 font-normal normal-case tracking-normal ml-1">
              {group.covers.length} cover{group.covers.length !== 1 ? 's' : ''}
            </span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {group.covers.map(cover => {
              const tc = TYPE_STYLES[cover.type] || TYPE_STYLES.premade;
              return (
                <a key={cover.id} href="/order-cover"
                   className="bg-gray-900 rounded-xl overflow-hidden border border-white/5 hover:border-violet-500/30 transition-colors group">
                  <div className="relative bg-gray-800" style={{ aspectRatio: '2/3' }}>
                    <img
                      src={cover.image}
                      alt={cover.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-bold text-white leading-tight mb-1.5 line-clamp-2">{cover.title}</p>
                    <div className="flex items-center justify-between">
                      <span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${tc.bg} ${tc.text} ${tc.border}`}>
                        {TYPE_LABELS[cover.type] || 'Cover'}
                      </span>
                      <span className={`text-xs font-black ${HANDWORK_GENRES.has(cover.genre) ? 'text-amber-400' : 'text-violet-300'}`}>
                        {HANDWORK_GENRES.has(cover.genre) ? 'Quote' : '$39'}
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      ))}

      {/* Bottom sentinel + reward */}
      <div ref={sentinelRef} className="max-w-2xl mx-auto px-5 pb-24 text-center">
        {earned ? (
          <div className="bg-gray-900 border border-emerald-700/50 rounded-2xl p-8">
            <div className="text-5xl mb-4">🎉</div>
            <h2 className="text-2xl font-black text-white mb-2">You earned 10% off</h2>
            <p className="text-gray-400 text-sm mb-1">Saved to this device automatically.</p>
            <p className="text-amber-400 text-sm font-semibold mb-1">
              Expires {expiryDisplay} — use it before the month's out.
            </p>
            <p className="text-xs text-gray-600 mb-8">Not valid on any handwork covers (hand-painted, hand-drawn, pencil, colored pencil, pen &amp; ink).</p>
            <a
              href="/order-cover"
              className="flex items-center justify-center gap-2 w-full py-4 rounded-2xl bg-violet-600 hover:bg-violet-500 text-white font-black text-base transition-colors mb-4"
            >
              <ShoppingBag className="w-5 h-5" />
              Order a cover — discount already applied
            </a>
            <button
              onClick={() => navigate('/house-covers')}
              className="w-full py-3 rounded-2xl border border-white/10 text-gray-400 hover:text-white text-sm font-semibold transition-colors"
            >
              Back to House Covers
            </button>
          </div>
        ) : (
          <div className="text-gray-700 text-sm py-12">
            Keep scrolling — 10% off is waiting at the bottom
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-bold text-white text-sm">BrantVale House Covers & More</span>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} BrantVale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@brantvale.com" className="hover:text-white transition-colors">hello@brantvale.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
