import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Check, Gift } from 'lucide-react';

const VIOLET = '#8b5cf6';
const BASE_URL = 'https://brantvale.com';

function makeRefCode(name, email) {
  const namePart = name.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
  let h = 0;
  const str = email.toLowerCase().trim();
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  const numPart = String(Math.abs(h) % 9000 + 1000);
  return `${namePart}${numPart}`;
}

const inputClass = 'w-full bg-gray-800 border border-white/10 text-gray-100 rounded-xl px-4 py-3 text-sm placeholder-gray-400 focus:outline-none focus:border-violet-500/60 focus:ring-1 focus:ring-violet-500/30 transition-colors';

export default function ReferralPage() {
  const navigate = useNavigate();
  const [name, setName]       = useState('');
  const [email, setEmail]     = useState('');
  const [code, setCode]       = useState('');
  const [copied, setCopied]   = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [error, setError]     = useState('');

  // Restore saved code on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('bv_ref_code');
      const savedName = localStorage.getItem('bv_ref_name');
      if (saved) {
        setCode(saved);
        if (savedName) setName(savedName);
      }
    } catch {}
  }, []);

  async function generate(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Enter your name and email to generate your code.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    const newCode = makeRefCode(name.trim(), email.trim());
    setCode(newCode);
    try {
      localStorage.setItem('bv_ref_code', newCode);
      localStorage.setItem('bv_ref_name', name.trim());
    } catch {}
    // Register with backend so we can track referrals and credits
    try {
      await fetch('/api/referral/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), code: newCode }),
      });
    } catch {}
  }

  const refLink = `${BASE_URL}/order-cover?ref=${code}`;

  function copyLink() {
    navigator.clipboard.writeText(refLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function copyCode() {
    navigator.clipboard.writeText(code).catch(() => {});
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Header */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-3xl mx-auto px-5 py-3.5 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-violet-300 hover:text-violet-300 text-sm transition-colors"
          >
            <ArrowLeft size={16} />
            Back
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-5 py-14 text-center">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(139,92,246,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-950/80 border border-violet-800/50 text-violet-300 text-xs font-semibold tracking-wide mb-6">
            🎁 Brantvale Referral Program
          </div>
          <h1 className="text-4xl sm:text-5xl font-black leading-tight mb-4">
            Send a Friend.<br />
            <span style={{ color: VIOLET }}>Get Paid.</span>
          </h1>
          <p className="text-gray-200 leading-relaxed">
            Share your unique link. Every time someone clicks it and orders a cover,
            that's a referral. Hit the milestones and we'll pay you — real money or store credit.
          </p>
        </div>
      </section>

      {/* Tiers */}
      <section className="max-w-3xl mx-auto px-5 pb-14">
        <h2 className="text-xs font-bold tracking-widest text-violet-300 uppercase mb-6 text-center">The Rewards</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {/* Tier 0 — 1 referral */}
          <div className="sm:col-span-2 bg-gray-900 border border-blue-800/40 rounded-2xl p-5 flex items-center gap-5">
            <div className="w-10 h-10 rounded-xl bg-blue-900/50 border border-blue-700/40 flex items-center justify-center text-xl shrink-0">
              🎟️
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-3 flex-wrap">
                <p className="font-black text-white text-base">1 Referral</p>
                <span className="text-xs text-gray-300">First one counts</span>
              </div>
              <p className="text-xs text-gray-300 mt-1">
                Send one person who places an order → <strong className="text-blue-300">$10 store credit</strong> off your next order. No waiting, no minimums.
              </p>
            </div>
            <p className="text-2xl font-black text-blue-300 shrink-0">$10 off</p>
          </div>

          {/* Tier 1 */}
          <div className="bg-gray-900 border border-violet-800/40 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-violet-900/60 border border-violet-700/40 flex items-center justify-center text-xl">
                🏆
              </div>
              <div>
                <p className="font-black text-white text-base">5 Referrals</p>
                <p className="text-xs text-gray-300">First milestone</p>
              </div>
            </div>
            <p className="text-3xl font-black text-violet-300 mb-1">$50</p>
            <p className="text-sm text-gray-200 mb-3">Store Credit</p>
            <p className="text-xs text-gray-300 leading-relaxed">
              Applied to your account for your next order. Stack it with your earned discounts.
            </p>
          </div>

          {/* Tier 2 */}
          <div className="bg-gray-900 border border-emerald-800/40 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-900/60 border border-emerald-700/40 flex items-center justify-center text-xl">
                💵
              </div>
              <div>
                <p className="font-black text-white text-base">10 Referrals</p>
                <p className="text-xs text-gray-300">Power referrer</p>
              </div>
            </div>
            <p className="text-3xl font-black text-emerald-300 mb-1">$100 Cash</p>
            <p className="text-sm text-gray-200 mb-3">Venmo or PayPal</p>
            <p className="text-xs text-gray-300 leading-relaxed">
              Real money, sent to your Venmo or PayPal within a day or two of hitting 10.
            </p>
          </div>

          {/* Tier 3 */}
          <div className="sm:col-span-2 bg-gray-900 border border-amber-700/40 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-900/40 border border-amber-700/40 flex items-center justify-center text-xl">
                👑
              </div>
              <div>
                <p className="font-black text-white text-base">20 Referrals</p>
                <p className="text-xs text-gray-300">Elite referrer</p>
              </div>
            </div>
            <p className="text-3xl font-black text-amber-300 mb-1">Big Reward</p>
            <p className="text-sm text-gray-200 mb-3">Something seriously worth your while</p>
            <p className="text-xs text-gray-300 leading-relaxed">
              We haven't set the official number yet — but if you hit 20, we're doing something for you.
              It's worthy of it. Email us at <a href="mailto:hello@brantvale.com" className="text-amber-300">hello@brantvale.com</a> when you hit 20 and we'll work it out.
            </p>
          </div>
        </div>

        <div className="mt-4 p-4 bg-gray-900 border border-white/5 rounded-xl">
          <p className="text-xs text-gray-300 leading-relaxed text-center">
            Referrals count when the person you sent uses your link and places an order.
            We track it from the order form submissions and pay out as milestones are hit.
            Rewards stack — 10 referrals earns both the $50 store credit and the $50 cash.
          </p>
        </div>
      </section>

      {/* Code Generator */}
      <section className="max-w-xl mx-auto px-5 pb-24">
        <div className="bg-gray-900 border border-white/5 rounded-2xl p-6 sm:p-8">

          {!code ? (
            <>
              <h2 className="text-base font-black text-white uppercase tracking-wide mb-1" style={{ color: VIOLET }}>
                Get Your Referral Code
              </h2>
              <p className="text-sm text-gray-300 mb-6">
                Enter your name and email to generate your unique code and shareable link.
              </p>

              <form onSubmit={generate} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Your Name</label>
                  <input
                    className={inputClass}
                    placeholder="Your name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Your Email</label>
                  <input
                    className={inputClass}
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
                {error && <p className="text-red-400 text-xs">{error}</p>}
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl font-black text-sm text-white transition-opacity"
                  style={{ background: VIOLET }}
                >
                  Generate My Referral Code →
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-violet-900/60 border border-violet-700/40 flex items-center justify-center">
                  <Gift className="w-5 h-5 text-violet-300" />
                </div>
                <div>
                  <p className="font-black text-white">Your Referral Code</p>
                  <p className="text-xs text-gray-300">Saved to this device</p>
                </div>
              </div>

              {/* Code display */}
              <div className="bg-gray-800 border border-violet-700/40 rounded-xl px-5 py-4 mb-4 flex items-center justify-between gap-3">
                <span className="font-black text-2xl text-violet-200 tracking-widest">{code}</span>
                <button
                  onClick={copyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-900/60 hover:bg-violet-800/60 text-violet-300 text-xs font-bold transition-colors shrink-0"
                >
                  {codeCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {codeCopied ? 'Copied' : 'Copy code'}
                </button>
              </div>

              {/* Full link */}
              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-300 uppercase tracking-widest mb-2">Your Shareable Link</label>
                <div className="bg-gray-800 border border-white/10 rounded-xl px-4 py-3 flex items-center gap-3">
                  <span className="text-xs text-gray-200 flex-1 truncate font-mono">{refLink}</span>
                  <button
                    onClick={copyLink}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-900/60 hover:bg-violet-800/60 text-violet-300 text-xs font-bold transition-colors shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied!' : 'Copy link'}
                  </button>
                </div>
                <p className="text-xs text-gray-300 mt-2">
                  Anyone who clicks this link and orders a cover gets counted as your referral.
                </p>
              </div>

              {/* How to share */}
              <div className="bg-gray-800/50 border border-white/5 rounded-xl p-4 mb-5">
                <p className="text-xs font-bold text-gray-200 uppercase tracking-widest mb-3">Share it anywhere</p>
                <ul className="space-y-1.5 text-xs text-gray-300">
                  <li>• Post it in your author Facebook group or Discord</li>
                  <li>• Send it to a writing partner who needs a cover</li>
                  <li>• Put it in your email signature or author newsletter</li>
                  <li>• Share in NaNoWriMo forums, Reddit writing communities</li>
                </ul>
              </div>

              {/* Payout note */}
              <div className="text-xs text-gray-300 leading-relaxed space-y-1.5 border-t border-white/5 pt-4">
                <p><strong className="text-blue-300">1 referral</strong> → $10 store credit off your next order</p>
                <p><strong className="text-gray-300">5 referrals</strong> → $50 store credit applied to your account</p>
                <p><strong className="text-gray-300">10 referrals</strong> → $100 cash via Venmo or PayPal, within a day or two</p>
                <p><strong className="text-amber-300">20 referrals</strong> → Big reward — email us and we'll make it right</p>
                <p className="text-gray-400 mt-2">
                  Questions? <a href="mailto:hello@brantvale.com" className="text-violet-300 hover:text-violet-300">hello@brantvale.com</a> or <a href="tel:+15126768893" className="text-violet-300 hover:text-violet-300">(512) 676-8893</a>
                </p>
              </div>

              {/* Reset */}
              <button
                onClick={() => { setCode(''); setName(''); setEmail(''); try { localStorage.removeItem('bv_ref_code'); localStorage.removeItem('bv_ref_name'); } catch {} }}
                className="mt-5 text-xs text-gray-400 hover:text-gray-300 transition-colors"
              >
                Generate a different code
              </button>
            </>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-3xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-bold text-white text-sm">Brantvale House Covers & More</span>
          <p className="text-xs text-gray-300">© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-300">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@brantvale.com" className="hover:text-white transition-colors">hello@brantvale.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
