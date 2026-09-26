import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
const FEATURES = [
  {
    icon: '📞',
    category: 'Never Miss a Call',
    title: 'AI Phone Answering — 24/7',
    desc: 'Your firm\'s phone gets answered every time, day or night, weekends and holidays. Rachel qualifies the caller, gathers their information, and alerts the right attorney instantly — the missed call solution for law firms that never sleeps.',
    accent: '#06b6d4',
  },
  {
    icon: '💬',
    category: 'Capture Every Website Visitor',
    title: 'AI Website Chat Intake',
    desc: 'Alex answers your website chat the moment a visitor reaches out, collects their name, case type, and contact info, and routes them to the right attorney. No leads slip through the cracks at 2am.',
    accent: '#7c3aed',
  },
  {
    icon: '🌙',
    category: 'Cover After-Hours Calls',
    title: 'Nights, Weekends & Holidays',
    desc: 'After-hours calls are exactly when most law firms lose clients to voicemail — or to the competitor who picks up. Brantvale answers every one of them, no exceptions.',
    accent: '#059669',
  },
  {
    icon: '⚖️',
    category: 'Tuned to Your Practice',
    title: 'Practice-Area-Specific Questions',
    desc: "Personal injury, criminal defense, family law, immigration — Rachel and Alex ask the right follow-up questions for your firm's practice areas, not a generic script.",
    accent: '#d97706',
  },
  {
    icon: '🇪🇸',
    category: 'Reach More Clients',
    title: 'Bilingual — English and Spanish',
    desc: 'Same AI, same intake quality, no separate setup. A large share of your callers may speak Spanish first — Brantvale handles both without missing a beat.',
    accent: '#06b6d4',
  },
  {
    icon: '📲',
    category: 'Alert the Right Attorney',
    title: 'Instant Text & Email Alerts',
    desc: 'The moment intake is complete, your attorney gets a text and email with the caller\'s name, callback number, case type, and description — with Call, Text, and Claim buttons built in.',
    accent: '#10b981',
  },
  {
    icon: '🔒',
    category: 'Built for Legal Intake',
    title: 'No Legal Advice, No Case Discussion',
    desc: 'Rachel and Alex are built with hard guardrails: they never give legal advice, never discuss case merits, and never quote fees. They collect information — the attorney gives the real answer.',
    accent: '#f59e0b',
  },
  {
    icon: '📊',
    category: 'Prove It Works',
    title: 'Call Logging With Timestamps',
    desc: 'Every call is logged with the time it came in and the time the lead alert reached your attorney — reliable enough to show a client exactly how fast their firm responds.',
    accent: '#7c3aed',
  },
];

export default function FeaturesPage() {
  useSEO({
    title: 'Missed Call Solution for Law Firms | Brantvale',
    description: "Stop losing clients to voicemail. Brantvale's missed call solution for law firms answers, qualifies, and alerts attorneys in real time.",
    path: '/features',
  });

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/features" />

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">What We Do</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            The Missed Call Solution<br />
            <span className="text-cyan-400">for Law Firms</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">
            Every feature below exists for one reason: never miss a client call. See what Rachel and Alex handle for your firm — we scope the details together in your free consultation.
          </p>
        </div>
      </section>

      {/* Feature cards */}
      <section className="px-5 pb-20">
        <div className="max-w-6xl mx-auto space-y-4">
          {FEATURES.map(({ icon, category, title, desc, accent }) => (
            <div key={title} className="bg-gray-900 border border-white/5 rounded-2xl p-7 flex gap-5 relative overflow-hidden">
              <div className="absolute top-0 left-0 bottom-0 w-1 rounded-l-2xl" style={{ background: accent }} />
              <div className="text-3xl flex-shrink-0 pl-2">{icon}</div>
              <div>
                <p className="text-xs font-bold tracking-widest uppercase mb-1" style={{ color: accent }}>{category}</p>
                <h3 className="text-lg font-black text-white mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* What we connect to */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5 text-center">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">Integrations</p>
          <h2 className="text-3xl font-black mb-3">Works With What Your Firm Already Uses</h2>
          <p className="text-gray-400 mb-10">No switching software. No new logins. We connect to the phone number, email, and calendar your firm already runs on.</p>
          <div className="flex flex-wrap gap-3 justify-center">
            {['Twilio','Gmail','Outlook','Google Calendar','QuickBooks','Stripe','Zapier','Make','+ Thousands More'].map(name => (
              <div key={name} className="px-4 py-2 bg-gray-950 border border-white/5 rounded-lg text-sm font-semibold text-gray-400">{name}</div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">See what Brantvale would catch for your firm</h2>
          <p className="text-gray-400 mb-8">Free consultation. We'll map out exactly what after-hours calls and chats you're currently missing.</p>
          <a href="/contact?subject=Free%20Consultation"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
            Book a Free Consultation →
          </a>
        </div>
        <div className="max-w-6xl mx-auto px-5">
          <PagePrevNext current="/features" />
        </div>
      </section>

      <RecoveryCallout />


      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-bold text-white text-sm">Brantvale</span>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="/specialty-sourcing" className="hover:text-white transition-colors">Recovery Services</a>
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="tel:+18445265845" className="hover:text-white transition-colors">(844) 526-5845</a>
            <a href="/contact" className="hover:text-white transition-colors">hello@brantvale.com</a>
          </div>
        </div>
      </footer>

      <div className="md:hidden h-16" />
      <IntakeChatWidget />
    </div>
  );
}
