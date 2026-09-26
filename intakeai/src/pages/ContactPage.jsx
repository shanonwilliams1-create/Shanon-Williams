import { useState } from 'react';
import PageNav from '../components/PageNav.jsx';
import useSEO from '../hooks/useSEO.js';

const INPUT = 'w-full px-4 py-3 bg-gray-900 border border-white/10 focus:border-cyan-500 rounded-xl text-gray-100 placeholder-gray-500 outline-none transition-colors';

export default function ContactPage() {
  useSEO({
    title: 'Contact Brantvale — Book a Free Consultation',
    description: 'Send Brantvale a message or book a free consultation. We reply within one business day.',
    path: '/contact',
  });

  const initialSubject = new URLSearchParams(window.location.search).get('subject') || '';
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', subject: initialSubject, message: '', website: '' });
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setStatus('sending');
    setError('');
    try {
      const r = await fetch('/api/contact', {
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

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/contact" />

      <section className="px-5 pt-16 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-2xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Contact</p>
            <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">Get in Touch</h1>
            <p className="text-gray-400 text-lg">
              Send us a message and we&rsquo;ll reply within one business day. Prefer to talk?
              Call <a href="tel:+15126768893" className="text-cyan-400 hover:text-cyan-300">(512) 676-8893</a>.
            </p>
          </div>

          {status === 'sent' ? (
            <div className="bg-gray-900 border border-cyan-700/40 rounded-2xl p-8 text-center">
              <p className="text-xl font-bold text-white mb-2">Message sent ✓</p>
              <p className="text-gray-400">Thanks, {form.name.split(' ')[0]}. We&rsquo;ll reply to {form.email} soon.</p>
              <a href="/" className="inline-block mt-6 text-sm font-semibold text-cyan-400 hover:text-cyan-300">← Back to home</a>
            </div>
          ) : (
            <form onSubmit={submit} className="bg-gray-900/60 border border-white/5 rounded-2xl p-6 sm:p-8 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <input className={INPUT} placeholder="Your name *" required value={form.name} onChange={set('name')} />
                <input className={INPUT} type="email" placeholder="Email *" required value={form.email} onChange={set('email')} />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <input className={INPUT} type="tel" placeholder="Phone (optional)" value={form.phone} onChange={set('phone')} />
                <input className={INPUT} placeholder="Firm / company (optional)" value={form.company} onChange={set('company')} />
              </div>
              <input className={INPUT} placeholder="Subject" value={form.subject} onChange={set('subject')} />
              <textarea className={INPUT} rows={6} placeholder="How can we help? *" required
                        value={form.message} onChange={set('message')} />
              {/* Honeypot: hidden from people, bots fill it in */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')}
                     className="hidden" aria-hidden="true" />
              {status === 'error' && <p className="text-sm text-red-400">{error}</p>}
              <button type="submit" disabled={status === 'sending'}
                      className="w-full inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-xl transition-colors shadow-lg shadow-cyan-900/30">
                {status === 'sending' ? 'Sending…' : 'Send Message →'}
              </button>
            </form>
          )}
        </div>
      </section>

      <div className="md:hidden h-16" />
    </div>
  );
}
