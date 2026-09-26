import { useState } from 'react';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';

export const SERVICES = [
  { icon: '🚗', title: 'Rare & Discontinued Automotive Parts', body: 'Out-of-production parts for classic, imported, and hard-to-service vehicles.' },
  { icon: '⛵', title: 'Vintage Marine & Boat Components', body: 'Hardware, engines, and fittings for older boats where the manufacturer is long gone.' },
  { icon: '📚', title: 'Rare & Out-of-Print Books', body: 'Out-of-print titles, first editions, and books that never made it to a shelf near you.' },
  { icon: '🏺', title: 'Collectibles & Specialty Items', body: 'Vintage collectibles and one-of-a-kind pieces tracked down through private sellers and specialty markets.' },
  { icon: '🌍', title: 'International Sourcing', body: 'We search overseas suppliers and international markets to find what is not sold in your country.' },
  { icon: '🔧', title: 'Obsolete Replacement Parts', body: 'Replacement components and specialty equipment parts that are no longer in production.' },
];

export const WHERE = ['Suppliers', 'Salvage yards', 'Private sellers', 'International markets'];

const INPUT = 'w-full px-4 py-3 bg-gray-900 border border-white/10 focus:border-cyan-500 rounded-xl text-gray-100 placeholder-gray-500 outline-none transition-colors';

export function SourcingForm() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', item: '', details: '', website: '' });
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setStatus('sending');
    setError('');
    try {
      const r = await fetch('/api/sourcing/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      setStatus('sent');
    } catch (err) {
      setError(err.message);
      setStatus('error');
    }
  }

  if (status === 'sent') {
    return (
      <div className="bg-gray-900 border border-cyan-700/40 rounded-2xl p-8">
        <p className="text-xl font-bold text-white mb-2">Request received ✓</p>
        <p className="text-gray-400">Thanks, {form.name.split(' ')[0]}. We&rsquo;ll start searching and reply to {form.email} soon.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="text-left bg-gray-900/60 border border-white/5 rounded-2xl p-6 sm:p-8 space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <input className={INPUT} placeholder="Your name *" required value={form.name} onChange={set('name')} />
        <input className={INPUT} type="email" placeholder="Email *" required value={form.email} onChange={set('email')} />
      </div>
      <input className={INPUT} type="tel" placeholder="Phone (optional)" value={form.phone} onChange={set('phone')} />
      <input className={INPUT} placeholder="What are you looking for? *" required value={form.item} onChange={set('item')} />
      <textarea className={INPUT} rows={5} placeholder="Details — make, model, year, part numbers, condition, budget, etc."
                value={form.details} onChange={set('details')} />
      {/* Honeypot: hidden from people, bots fill it in */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')}
             className="hidden" aria-hidden="true" />
      {status === 'error' && <p className="text-sm text-red-400">{error}</p>}
      <button type="submit" disabled={status === 'sending'}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-xl transition-colors shadow-lg shadow-cyan-900/30">
        {status === 'sending' ? 'Sending…' : 'Send Request →'}
      </button>
    </form>
  );
}

export default function SpecialtySourcingPage() {
  useSEO({
    title: 'Specialty Sourcing & Research — Find Rare & Discontinued Items | Brantvale',
    description: 'Brantvale locates rare, discontinued, obsolete, and hard-to-find items worldwide — automotive parts, marine components, out-of-print books, collectibles, and more.',
    path: '/specialty-sourcing',
  });

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/specialty-sourcing" />

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Brantvale Services</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Specialty Sourcing<br />
            <span className="text-cyan-400">&amp; Research</span>
          </h1>
          <p className="text-xl font-bold text-white mb-4">Can&rsquo;t find it? We can help.</p>
          <p className="text-gray-400 text-lg leading-relaxed">
            Brantvale helps individuals and businesses locate rare, discontinued, obsolete, and hard-to-find items.
          </p>
        </div>
      </section>

      {/* About */}
      <section className="px-5 pb-16">
        <div className="max-w-3xl mx-auto bg-gray-900 border border-white/5 rounded-2xl p-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-violet-600" />
          <p className="text-gray-300 leading-relaxed mb-4">
            Brantvale specializes in locating rare, discontinued, obsolete, and hard-to-find items worldwide.
            From vintage collectibles to replacement components and specialty equipment, we research suppliers,
            salvage yards, private sellers, and international markets to find what others can&rsquo;t.
          </p>
          <p className="text-lg font-bold text-cyan-400">We do the searching so you don&rsquo;t have to.</p>
          <div className="flex flex-wrap gap-2 mt-6">
            {WHERE.map(w => (
              <span key={w} className="px-3 py-1.5 bg-gray-950 border border-white/5 rounded-lg text-xs font-semibold text-gray-400">{w}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">What We Find</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-10">Our Services Include</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES.map(({ icon, title, body }) => (
              <div key={title} className="bg-gray-950 border border-white/5 rounded-2xl p-7">
                <div className="text-3xl mb-4">{icon}</div>
                <h3 className="text-base font-bold mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-24 text-center relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center, rgba(6,182,212,0.07) 0%, transparent 70%)' }} />
        <div className="relative max-w-2xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Start a Search</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-4">Have Something You&rsquo;re Looking For?</h2>
          <p className="text-gray-400 text-lg mb-10">
            Tell us what you&rsquo;re looking for and we&rsquo;ll get back to you by email.
          </p>
          <SourcingForm />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-bold text-white">Brantvale</span>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <a href="/contact" className="text-xs text-gray-600 hover:text-white transition-colors">hello@brantvale.com</a>
        </div>
      </footer>

      <div className="md:hidden h-16" />
      <IntakeChatWidget />
    </div>
  );
}
