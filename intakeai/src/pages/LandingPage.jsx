import { useState } from 'react';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import SalesChatWidget from '../components/SalesChatWidget.jsx';

const DIVISIONS = [
  {
    id: 'software',
    name: 'BrantVale Software',
    tagline: 'AI-Powered Business Automation',
    description: 'Custom AI phone systems that answer calls, capture leads, book appointments, and follow up with customers automatically — 24 hours a day.',
    icon: '💻',
    color: '#06b6d4',
    href: '/software',
    features: ['AI Phone Answering', 'Lead Capture', 'Appointment Scheduling', 'Business Automation'],
  },
  {
    id: 'government',
    name: 'BrantVale Government Contracting',
    tagline: 'Federal & State Procurement Solutions',
    description: 'Helping small businesses navigate and win government contracts. From registration to proposal development, we guide you through the procurement process.',
    icon: '🏛️',
    color: '#3b82f6',
    href: '/government',
    features: ['SAM Registration', 'Contract Bidding', 'Proposal Support', 'Procurement Consulting'],
  },
  {
    id: 'house-covers',
    name: 'BrantVale House Covers & More',
    tagline: 'Professional Book Covers for Independent Authors',
    description: 'High-quality, genre-ready book covers for self-publishing artists. Ebook covers, print-on-demand, audiobook thumbnails, and full series designs.',
    icon: '📚',
    color: '#8b5cf6',
    href: '/house-covers',
    features: ['Ebook Covers', 'Print-On-Demand', 'Audiobook Covers', 'Series & Box Sets'],
  },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [salesOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Nav */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center font-black text-white text-sm">BV</div>
            <span className="font-extrabold text-white text-lg tracking-tight">BrantVale</span>
          </div>
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-gray-400">
            {DIVISIONS.map(d => (
              <a key={d.id} href={d.href} className="hover:text-white transition-colors text-xs">{d.name}</a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <a href="tel:+15126768893" className="hidden sm:block text-sm text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:sales@myintakeai.com"
               className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors">
              Contact Us
            </a>
            <button onClick={() => setMobileMenuOpen(o => !o)}
              className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors">
              <span className="text-lg leading-none">{mobileMenuOpen ? '✕' : '☰'}</span>
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="md:hidden bg-gray-950 border-t border-white/5 px-5 py-4 space-y-1">
            {DIVISIONS.map(d => (
              <a key={d.id} href={d.href} onClick={() => setMobileMenuOpen(false)}
                 className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">{d.name}</a>
            ))}
            <a href="mailto:sales@myintakeai.com" onClick={() => setMobileMenuOpen(false)}
               className="block w-full text-center px-4 py-3 rounded-xl text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 transition-colors mt-2">
              Contact Us
            </a>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-5 py-20 text-center">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-800/50 text-cyan-400 text-xs font-semibold tracking-wide mb-6">
            🏢 THREE COMPANIES. ONE TEAM.
          </div>
          <h1 className="text-5xl sm:text-6xl font-black leading-tight tracking-tight mb-6">
            Welcome to <span className="text-cyan-400">BrantVale</span>
          </h1>
          <p className="text-lg text-gray-400 leading-relaxed max-w-2xl mx-auto mb-4">
            We are a multi-division company with expertise in AI software automation, government contracting, and professional creative services for independent artists.
          </p>
          <p className="text-sm text-gray-500">Select a division below to get started.</p>
        </div>
      </section>

      {/* Division Cards */}
      <section className="px-5 pb-24">
        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-6">
          {DIVISIONS.map(({ id, name, tagline, description, icon, color, href, features }) => (
            <div key={id}
                 className="bg-gray-900 border border-white/5 rounded-2xl overflow-hidden flex flex-col hover:border-white/15 transition-colors">
              <div className="h-1 w-full" style={{ background: color }} />
              <div className="p-8 flex-1 flex flex-col">
                <div className="text-5xl mb-5">{icon}</div>
                <h2 className="text-xl font-black text-white mb-2">{name}</h2>
                <p className="text-sm font-semibold mb-4" style={{ color }}>{tagline}</p>
                <p className="text-sm text-gray-400 leading-relaxed mb-6 flex-1">{description}</p>
                <div className="flex flex-wrap gap-2 mb-8">
                  {features.map(f => (
                    <span key={f} className="px-2.5 py-1 rounded-full text-xs font-medium text-gray-400 bg-gray-800 border border-white/5">{f}</span>
                  ))}
                </div>
                <a href={href}
                   className="w-full py-3.5 rounded-xl text-sm font-bold text-center transition-colors text-gray-950"
                   style={{ background: color }}>
                  Enter {name} →
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center font-black text-white text-xs">BV</div>
            <span className="font-bold text-white">BrantVale</span>
          </div>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} BrantVale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:sales@myintakeai.com" className="hover:text-white transition-colors">sales@myintakeai.com</a>
          </div>
        </div>
      </footer>

      <div className="md:hidden h-16" />

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gray-950/95 backdrop-blur border-t border-white/10 flex items-center justify-around px-2 py-2">
        {[['/', '🏠', 'Home'], ['/software', '💻', 'Software'], ['/government', '🏛️', 'Gov'], ['/house-covers', '📚', 'Covers']].map(([href, icon, label]) => (
          <a key={href} href={href}
             className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-400 hover:text-cyan-400 transition-colors min-w-0">
            <span className="text-base leading-none">{icon}</span>
            <span className="text-[10px] font-semibold leading-none mt-0.5">{label}</span>
          </a>
        ))}
      </nav>

      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={null} onClose={() => {}} />
    </div>
  );
}
