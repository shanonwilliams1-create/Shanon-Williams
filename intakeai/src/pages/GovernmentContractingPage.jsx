import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const SERVICES = [
  {
    icon: '📋',
    title: 'SAM.gov Registration & Maintenance',
    desc: 'Get registered in the System for Award Management — the required portal for doing business with the federal government. We handle initial registration and annual renewals so your status never lapses.',
    accent: '#3b82f6',
  },
  {
    icon: '🔍',
    title: 'Contract & Bid Opportunity Research',
    desc: 'We identify active opportunities that match your capabilities and certifications across SAM.gov, USASpending, and agency-specific portals. Know what\'s available before deadlines hit.',
    accent: '#06b6d4',
  },
  {
    icon: '📝',
    title: 'Proposal Development & Writing',
    desc: 'A winning proposal requires more than capability — it requires structure, compliance, and clarity. We help develop technical volumes, past performance narratives, and pricing strategies.',
    accent: '#8b5cf6',
  },
  {
    icon: '🏷️',
    title: 'Set-Aside Certifications',
    desc: 'Small Business, 8(a), HUBZone, WOSB, SDVOSB — we help you identify which certifications you qualify for and guide you through the application process to open doors to set-aside contracts.',
    accent: '#10b981',
  },
  {
    icon: '🤝',
    title: 'Teaming & Subcontracting',
    desc: 'Some contracts require capabilities you don\'t have alone. We help identify teaming partners, structure agreements, and position your business as a valuable subcontractor on larger awards.',
    accent: '#f59e0b',
  },
  {
    icon: '📊',
    title: 'Contract Compliance & Performance',
    desc: 'Once you win, you have to deliver. We help you understand reporting requirements, deliverable deadlines, and compliance obligations so your first contract leads to your next.',
    accent: '#3b82f6',
  },
];

const STEPS = [
  { n: '1', title: 'Capability Assessment', body: 'We start by understanding your business — what you do, your past performance, your certifications, and your goals. We identify where you are most competitive.', color: '#3b82f6' },
  { n: '2', title: 'Registration & Certifications', body: 'We get you properly registered and help you pursue any certifications that strengthen your position in the marketplace.', color: '#06b6d4' },
  { n: '3', title: 'Opportunity Targeting', body: 'We identify active contracts and upcoming opportunities that match your capabilities and position you for a realistic win.', color: '#8b5cf6' },
  { n: '4', title: 'Proposal Support & Submission', body: 'We help you build a compliant, compelling proposal and ensure it is submitted correctly and on time.', color: '#10b981' },
];

const FAQS = [
  {
    q: 'Do I need to be an established business to pursue government contracts?',
    a: 'Most federal contracting programs require you to be in business for at least two years with demonstrated past performance, though there are pathways for newer businesses through mentorship programs and subcontracting. We will assess your situation and identify the right entry points.',
  },
  {
    q: 'What certifications help the most?',
    a: 'The most valuable depend on your situation. The 8(a) Business Development Program offers significant advantages for economically disadvantaged business owners. HUBZone can open doors if your business is in a qualifying area. SDVOSB is powerful for veteran-owned businesses. We help you determine which apply.',
  },
  {
    q: 'How long does it take to win a first contract?',
    a: 'The timeline varies. Some businesses win subcontracts within months. Prime contracting typically takes 6–18 months from first pursuing opportunities to award. The right positioning and preparation make a significant difference.',
  },
  {
    q: 'What size contracts are available to small businesses?',
    a: 'The federal government spends over $500 billion annually, with a mandated goal of awarding 23% to small businesses. Contracts range from a few thousand dollars to multi-million dollar awards, with set-aside programs specifically reserving opportunities for qualifying businesses.',
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-800 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-white/5 transition-colors">
        <span className="font-semibold text-white text-sm pr-4">{q}</span>
        <ChevronDown size={15} className={`text-gray-500 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-6 pb-5 text-sm text-gray-400 leading-relaxed border-t border-gray-800 pt-4">{a}</div>}
    </div>
  );
}

export default function GovernmentContractingPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Nav */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center gap-3">
          <a href="/" className="text-xs text-gray-500 hover:text-white transition-colors">← BrantVale</a>
          <span className="text-gray-700 text-xs">/</span>
          <div className="flex items-center gap-2 flex-1">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-xs">🏛️</div>
            <span className="font-extrabold text-white text-base tracking-tight">Government Contracting</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="tel:+15126768893" className="hidden sm:block text-sm text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:sales@myintakeai.com"
               className="px-4 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors">
              Contact Us
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(59,130,246,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-blue-400 uppercase mb-4">BrantVale Government Contracting</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Win Government Contracts<br />
            <span className="text-blue-400">Built for Your Business</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed mb-8">
            The federal government spends over $500 billion every year with businesses like yours. We help you get registered, get certified, and get in front of the right opportunities.
          </p>
          <a href="mailto:sales@myintakeai.com"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-colors">
            Talk to Us About Your Business →
          </a>
        </div>
      </section>

      {/* Stats */}
      <div className="border-t border-b border-white/5 bg-gray-900 flex flex-wrap justify-center">
        {[['$500B+', 'Federal Spend Annually'], ['23%', 'Reserved for Small Business'], ['50+', 'Federal Agencies Buying'], ['$0', 'Cost to Consult']].map(([num, label], i, arr) => (
          <div key={label} className={`flex-1 min-w-[140px] text-center py-6 px-4 ${i < arr.length - 1 ? 'border-r border-white/5' : ''}`}>
            <div className="text-2xl font-black text-blue-400">{num}</div>
            <div className="text-xs text-gray-500 mt-1">{label}</div>
          </div>
        ))}
      </div>

      {/* Services */}
      <section className="px-5 py-16">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-blue-400 uppercase mb-3">Our Services</p>
          <h2 className="text-3xl font-black mb-10">Everything You Need to Compete</h2>
          <div className="space-y-4">
            {SERVICES.map(({ icon, title, desc, accent }) => (
              <div key={title} className="bg-gray-900 border border-white/5 rounded-2xl p-7 flex gap-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 bottom-0 w-1 rounded-l-2xl" style={{ background: accent }} />
                <div className="text-3xl flex-shrink-0 pl-2">{icon}</div>
                <div>
                  <h3 className="text-lg font-black text-white mb-2">{title}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-blue-400 uppercase mb-3 text-center">How It Works</p>
          <h2 className="text-3xl font-black text-center mb-10">From Assessment to Award</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map(({ n, title, body, color }) => (
              <div key={n} className="bg-gray-950 border border-white/5 rounded-2xl p-6">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-white mb-4 text-lg" style={{ background: color }}>{n}</div>
                <h3 className="font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who We Help */}
      <section className="px-5 py-16">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-blue-400 uppercase mb-3">Who We Help</p>
          <h2 className="text-3xl font-black mb-10">Businesses Ready to Pursue Federal Work</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: '🔨', label: 'Construction & Contracting', note: 'Renovation, maintenance, facilities' },
              { icon: '💻', label: 'Technology & IT Services', note: 'Software, support, cybersecurity' },
              { icon: '🧹', label: 'Janitorial & Facilities', note: 'Cleaning, landscaping, maintenance' },
              { icon: '🚗', label: 'Transportation & Logistics', note: 'Fleet, shipping, moving services' },
              { icon: '🍽️', label: 'Food & Catering Services', note: 'Catering, cafeteria, food supply' },
              { icon: '📦', label: 'Supplies & Manufacturing', note: 'Products, materials, equipment' },
            ].map(({ icon, label, note }) => (
              <div key={label} className="bg-gray-900 border border-white/5 rounded-xl p-5 flex gap-4">
                <div className="text-2xl flex-shrink-0">{icon}</div>
                <div>
                  <p className="font-bold text-white text-sm">{label}</p>
                  <p className="text-xs text-gray-500 mt-1">{note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="py-16 max-w-3xl mx-auto px-5">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-2">Common Questions</h2>
        </div>
        <div className="space-y-2">
          {FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center bg-gray-900 border-t border-white/5">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">Ready to pursue government contracts?</h2>
          <p className="text-gray-400 mb-8">Free consultation. We'll assess your business and show you where the opportunities are.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="mailto:sales@myintakeai.com"
               className="px-8 py-4 font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-colors">
              Contact Us →
            </a>
            <a href="tel:+15126768893"
               className="px-8 py-4 font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              Call (512) 676-8893
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <a href="/" className="font-bold text-white text-sm hover:text-blue-400 transition-colors">← BrantVale Home</a>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} BrantVale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:sales@myintakeai.com" className="hover:text-white transition-colors">sales@myintakeai.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
