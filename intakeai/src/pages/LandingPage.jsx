import { useState } from 'react';
import {
  Scale, Zap, ChevronRight, Star,
  Brain, BarChart2, Layers, Eye, MessageCircle, DollarSign, Inbox,
} from 'lucide-react';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import SalesChatWidget from '../components/SalesChatWidget.jsx';

const SECTIONS = [
  { href: '/why-we-win',   icon: Zap,           label: 'Why We Win',     desc: 'See how IntakeAI beats Smith.ai, CaseGen, and Ruby'  },
  { href: '/how-it-works', icon: Layers,         label: 'How It Works',   desc: 'From first ring to attorney alert in under 5 min'     },
  { href: '/features',     icon: Brain,          label: 'Features',       desc: '9-dimension reasoning, evidence exam, bilingual'      },
  { href: '/evidence',     icon: Eye,            label: 'Evidence Exam',  desc: 'Upload a photo — get a forensic-level report'         },
  { href: '/stats',        icon: BarChart2,      label: 'The Numbers',    desc: 'How much revenue firms lose from missed calls'        },
  { href: '/demo',         icon: MessageCircle,  label: 'Live Demo',      desc: 'Talk to the actual intake bot right now'              },
  { href: '/pricing',      icon: DollarSign,     label: 'Pricing',        desc: 'Widget $99 · Pro from $299/mo'                        },
  { href: '/get-widget',  icon: Inbox,          label: 'Get Widget',     desc: 'Lead capture form for any website — $99 + $19.99/mo'  },
];

export default function LandingPage() {
  const [salesOpen, setSalesOpen] = useState(false);
  const [salesPlan, setSalesPlan] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openSales = (plan) => { setSalesPlan(plan); setSalesOpen(true); };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans flex flex-col">

      {/* ── Nav ── */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5 flex-shrink-0">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={15} className="text-white" />
            </div>
            <span className="font-extrabold text-white text-lg tracking-tight">IntakeAI</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-400">
            {SECTIONS.map(({ href, label }) => (
              <a key={href} href={href} className="hover:text-white transition-colors">{label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <div id="google_translate_element" className="hidden sm:block" />
            <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
               className="hidden sm:flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-violet-300 border border-violet-700 rounded-lg hover:bg-violet-900/40 transition-colors cursor-pointer">
              Live Demo
            </button>
            <a href="/pricing"
               className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors">
              Get Started
            </a>
            <button
              onClick={() => setMobileMenuOpen(o => !o)}
              className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Toggle menu">
              {mobileMenuOpen
                ? <span className="text-lg leading-none">✕</span>
                : <span className="text-lg leading-none">☰</span>}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-gray-950 border-t border-white/5 px-5 py-4 space-y-1">
            {SECTIONS.map(({ href, label }) => (
              <a key={href} href={href}
                 onClick={() => setMobileMenuOpen(false)}
                 className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
                {label}
              </a>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <button onClick={() => { setMobileMenuOpen(false); window.dispatchEvent(new Event('intakeai:open')); }}
                 className="w-full py-3 rounded-xl text-sm font-semibold text-violet-300 border border-violet-700 hover:bg-violet-900/40 transition-colors">
                Try Live Demo
              </button>
              <a href="/pricing" onClick={() => setMobileMenuOpen(false)}
                 className="w-full py-3 rounded-xl text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 transition-colors text-center block">
                Get Started
              </a>
            </div>
          </div>
        )}
      </header>

      {/* ── Hero (no scroll — fills remaining height) ── */}
      <main className="flex-1 flex flex-col justify-center relative overflow-hidden px-5 py-10">
        {/* Grid background */}
        <div className="absolute inset-0 pointer-events-none"
             style={{ backgroundImage: 'linear-gradient(rgba(124,58,237,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(124,58,237,0.06) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full pointer-events-none"
             style={{ background: 'radial-gradient(ellipse, rgba(124,58,237,0.18) 0%, transparent 70%)' }} />

        <div className="relative max-w-7xl mx-auto w-full">
          {/* Badge */}
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-900/60 border border-violet-700/50 text-violet-300 text-xs font-semibold tracking-wide">
              <Zap size={11} className="text-yellow-400" />
              LIVE IN ONE BUSINESS DAY
            </div>
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[0.95] tracking-tight text-center mb-6">
            Other intake bots have scripts.<br />
            <span className="text-transparent bg-clip-text"
                  style={{ backgroundImage: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 50%, #6d28d9 100%)' }}>
              IntakeAI has judgment.
            </span>
          </h1>

          <p className="text-base text-gray-400 leading-relaxed text-center max-w-2xl mx-auto mb-8">
            Every competitor categorizes your calls. IntakeAI reasons through them —
            primary matter, hidden secondary issues, urgency drivers, retention probability —
            before your attorney picks up the phone.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
            <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors shadow-lg shadow-violet-900/40 cursor-pointer">
              Try the Live Demo <ChevronRight size={16} />
            </button>
            <a href="/pricing"
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              See Pricing
            </a>
          </div>

          {/* Social proof */}
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-1.5 text-xs font-medium text-gray-500 mb-10">
            <span className="flex items-center gap-1.5"><Star size={11} className="text-yellow-400 fill-yellow-400" /> 4.9 / 5 attorney rating</span>
            <span className="hidden sm:inline text-gray-700">·</span>
            <span>500+ law firms</span>
            <span className="hidden sm:inline text-gray-700">·</span>
            <span>First month free</span>
            <span className="hidden sm:inline text-gray-700">·</span>
            <span>No per-call billing</span>
          </div>

          {/* Widget callout strip */}
          <a href="/get-widget"
             className="flex items-center justify-between gap-4 mb-6 px-5 py-3.5 rounded-2xl bg-violet-900/40 border border-violet-700/50 hover:bg-violet-900/60 hover:border-violet-600 transition-all group">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-violet-700/60 flex items-center justify-center flex-shrink-0">
                <Inbox size={15} className="text-violet-300" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white leading-tight">Add a lead capture widget to any website</p>
                <p className="text-xs text-violet-300/80 leading-tight mt-0.5">$99 setup · $19.99/month · No coding required</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0 text-xs font-semibold text-violet-300 group-hover:text-white transition-colors">
              Get Started <ChevronRight size={14} />
            </div>
          </a>

          {/* Section navigation cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {SECTIONS.map(({ href, icon: Icon, label, desc }) => (
              <a key={href} href={href}
                 className="group bg-gray-900/80 border border-gray-800 rounded-2xl p-4 hover:border-violet-600/60 hover:bg-gray-900 transition-all text-left">
                <div className="w-8 h-8 rounded-lg bg-violet-900/50 border border-violet-700/30 flex items-center justify-center mb-3 group-hover:bg-violet-700/40 transition-colors">
                  <Icon size={15} className="text-violet-400" />
                </div>
                <p className="font-bold text-white text-sm mb-1">{label}</p>
                <p className="text-xs text-gray-500 leading-snug">{desc}</p>
              </a>
            ))}
          </div>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="flex-shrink-0 border-t border-white/5 py-4 md:mb-0 mb-16">
        <div className="max-w-7xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} IntakeAI. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@myintakeai.com" className="hover:text-white transition-colors">hello@myintakeai.com</a>
          </div>
        </div>
      </footer>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gray-950/95 backdrop-blur border-t border-white/10 flex items-center justify-around px-2 py-2">
        {[
          { href: '/',              label: 'Home',    icon: '🏠' },
          { href: '/why-we-win',   label: 'Why Us',  icon: '⚡' },
          { href: '/features',     label: 'Features', icon: '🧠' },
          { href: '/pricing',      label: 'Pricing',  icon: '💰' },
        ].map(({ href, label, icon }) => (
          <a key={href} href={href}
             className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-violet-400 transition-colors min-w-0">
            <span className="text-base leading-none">{icon}</span>
            <span className="text-[10px] font-semibold leading-none mt-0.5">{label}</span>
          </a>
        ))}
        <button
          onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
          className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-colors min-w-0">
          <span className="text-base leading-none">💬</span>
          <span className="text-[10px] font-semibold leading-none mt-0.5">Demo</span>
        </button>
      </nav>

      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={salesPlan} onClose={() => setSalesOpen(false)} />
    </div>
  );
}
