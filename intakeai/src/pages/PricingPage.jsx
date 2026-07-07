import { useState, useEffect } from 'react';
import { Scale, ChevronDown, Menu, X } from 'lucide-react';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import SalesChatWidget from '../components/SalesChatWidget.jsx';

const FAQS = [
  {
    q: 'What makes IntakeAI different from Smith.ai or CaseGen?',
    a: 'Smith.ai charges $1.60–$11.50 per call — meaning your monthly bill spikes whenever call volume does, and they auto-escalate to expensive human agents without warning. CaseGen starts at $995/month and does basic intake. Neither has a Reasoning Engine, evidence examination, confidence scoring, or firm-specific knowledge base. IntakeAI starts at $99 setup + $19.99/month for the website widget, or $299/month for full AI phone intake management — flat rate, no per-call billing, no surprises.',
  },
  {
    q: 'Can IntakeAI fully replace our receptionist?',
    a: 'Yes. IntakeAI runs 24 hours a day, 7 days a week — answering every call and chat, qualifying clients, and alerting attorneys instantly. Many firms use it as a complete receptionist replacement. A full-time receptionist costs $35,000–$50,000 per year plus benefits. IntakeAI starts at $149/month with no sick days, no vacation, and no missed calls.',
  },
  {
    q: 'How fast is setup?',
    a: 'Most firms go live within one business day. The Starter plan includes step-by-step docs. Pro and Elite include a dedicated onboarding call where our team configures everything. If you want custom routing logic, intake questions, or integrations, submit a request from your dashboard — standard configs typically go live same day. More complex builds are scoped with you before we start so there are no surprises.',
  },
  {
    q: 'How much does IntakeAI cost?',
    a: 'The Lead Capture Widget is $99 setup + $19.99/month — lead capture form for any website, instant alerts, optional appointment scheduling. Pro is $299/month — full IntakeAI management, unlimited leads, bilingual intake. Elite is $499/month — smart routing for up to 5 attorneys. Enterprise is custom. Compare that to Smith.ai at $292–$585/month with per-call overages, or CaseGen at $995/month.',
  },
  {
    q: 'Does IntakeAI work after hours?',
    a: "That's the core value. The intake bot and AI phone line run 24/7: nights, weekends, holidays. For truly urgent matters — a DUI arrest at midnight, a domestic emergency — the system flags the lead as high-urgency and fires an alert directly to the attorney's cell so they can decide whether to call back immediately.",
  },
  {
    q: 'Is client data secure?',
    a: 'All intake data is encrypted in transit and at rest. Attorney-client confidentiality is built into the data architecture. We follow HIPAA-aware data handling practices throughout.',
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-800 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-white/5 transition-colors">
        <span className="font-semibold text-white text-sm pr-4">{q}</span>
        <ChevronDown size={15} className={`text-gray-500 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-6 pb-5 text-sm text-gray-400 leading-relaxed border-t border-gray-800 pt-4">{a}</div>
      )}
    </div>
  );
}

export default function PricingPage() {
  const [plans, setPlans] = useState([]);
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const [checkoutBanner, setCheckoutBanner] = useState(
    () => new URLSearchParams(window.location.search).get('checkout') === 'success'
  );
  const [salesOpen, setSalesOpen] = useState(false);
  const [salesPlan, setSalesPlan] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/plans').then(r => r.json()).then(setPlans).catch(() => {});
  }, []);

  const openSales = (plan) => { setSalesPlan(plan); setSalesOpen(true); };

  const startCheckout = async (plan) => {
    setCheckoutLoading(plan);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) { window.location.href = data.url; }
      else { openSales(plan); }
    } catch { openSales(plan); }
    finally { setCheckoutLoading(null); }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Checkout success banner */}
      {checkoutBanner && (
        <div className="bg-green-700 text-white text-sm font-medium px-4 py-3 flex items-center justify-between">
          <span>🎉 Payment confirmed — welcome to IntakeAI! Our team will reach out within one business day.</span>
          <button onClick={() => setCheckoutBanner(false)} className="ml-4 text-white/70 hover:text-white">✕</button>
        </div>
      )}

      {/* ── Nav ── */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={15} className="text-white" />
            </div>
            <span className="font-extrabold text-white text-lg tracking-tight">IntakeAI</span>
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-400">
            <a href="/" className="hover:text-white transition-colors">Home</a>
            <a href="/#judgment" className="hover:text-white transition-colors">Why We Win</a>
            <a href="/#features" className="hover:text-white transition-colors">Features</a>
            <span className="text-white font-semibold border-b border-violet-500 pb-0.5">Pricing</span>
          </nav>
          <div className="flex items-center gap-3">
            <button
              onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
              className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-violet-300 border border-violet-700 rounded-lg hover:bg-violet-900/40 transition-colors cursor-pointer">
              Live Demo
            </button>
            <button
              onClick={() => setMobileMenuOpen(o => !o)}
              className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Toggle menu">
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-gray-950 border-t border-white/5 px-5 py-4 space-y-1">
            <a href="/" onClick={() => setMobileMenuOpen(false)}
               className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
              Home
            </a>
            <a href="/#features" onClick={() => setMobileMenuOpen(false)}
               className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
              Features
            </a>
            <div className="pt-2">
              <button
                onClick={() => { setMobileMenuOpen(false); window.dispatchEvent(new Event('intakeai:open')); }}
                className="w-full py-3 rounded-xl text-sm font-semibold text-violet-300 border border-violet-700 hover:bg-violet-900/40 transition-colors">
                Try Live Demo
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ── Hero ── */}
      <section className="pt-14 pb-10 md:pt-20 md:pb-14 text-center px-5">
        <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Transparent pricing</p>
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4">No per-call billing. Ever.</h1>
        <p className="text-gray-400 max-w-xl mx-auto text-sm md:text-base">
          Flat monthly rate. No surprises. Cancel anytime. First month free on all self-serve plans.
        </p>
      </section>

      {/* ── Plans ── */}
      <section className="max-w-7xl mx-auto px-5 pb-16">

        {/* Standard plans */}
        {(() => {
          const standard = plans.filter(p => p.badge_style !== 'dark');
          const cols = Math.min(standard.length, 3);
          const colClass = cols <= 1
            ? 'grid-cols-1'
            : cols === 2
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
          return (
            <div className={`grid gap-6 max-w-5xl mx-auto ${colClass}`}>
              {standard.map(plan => {
                const hl = plan.highlight;
                return (
                  <div key={plan.key}
                       className={`rounded-2xl p-8 flex flex-col relative ${
                         hl
                           ? 'bg-violet-700 border border-violet-500 shadow-xl shadow-violet-900/30'
                           : 'bg-gray-950 border border-gray-800'
                       }`}>
                    {plan.badge && (
                      <div className={`absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-bold whitespace-nowrap
                        ${plan.badge_style === 'yellow' ? 'bg-amber-400 text-amber-900'
                          : plan.badge_style === 'gray' ? 'bg-gray-700 text-gray-200 border border-gray-600'
                          : 'bg-indigo-600 text-white'}`}>
                        {plan.badge}
                      </div>
                    )}
                    <p className="font-black text-xl mb-1 text-white">{plan.name}</p>
                    <p className={`text-sm mb-6 ${hl ? 'text-violet-200' : 'text-gray-500'}`}>{plan.tagline}</p>
                    <div className="flex items-end gap-1 mb-2">
                      <span className="text-4xl font-black text-white">${plan.price?.toLocaleString()}</span>
                      <span className={`text-sm mb-1.5 ${hl ? 'text-violet-200' : 'text-gray-500'}`}>/{plan.interval}</span>
                    </div>
                    {plan.retainer ? (
                      <p className={`text-xs mb-8 ${hl ? 'text-violet-300' : 'text-gray-500'}`}>
                        ${plan.retainer.toLocaleString()} one-time retainer · {plan.trial_days > 0 ? 'First month free · ' : ''}Cancel anytime
                      </p>
                    ) : (
                      <p className={`text-xs mb-8 ${hl ? 'text-violet-300' : 'text-gray-500'}`}>
                        {plan.trial_days > 0 ? 'First month free · ' : ''}No retainer · Cancel anytime
                      </p>
                    )}
                    <ul className="space-y-3 mb-8 flex-1">
                      {plan.features?.map(f => (
                        <li key={f} className={`flex items-start gap-2 text-sm ${hl ? 'text-violet-100' : 'text-gray-400'}`}>
                          <span className={`font-bold mt-0.5 flex-shrink-0 ${hl ? 'text-amber-300' : 'text-violet-500'}`}>✓</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                    {plan.responsibility_notice && (
                      <div className="mb-6 rounded-xl bg-amber-950/40 border border-amber-700/30 p-4">
                        <p className="text-xs font-bold text-amber-400 uppercase tracking-wide mb-2">Self-Serve — Important to Know</p>
                        <ul className="space-y-1.5">
                          {plan.responsibility_notice.map((line, i) => (
                            <li key={i} className="text-xs text-amber-200/70 leading-snug flex gap-2">
                              <span className="mt-0.5 flex-shrink-0">•</span><span>{line}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="text-xs text-amber-400 mt-2 font-medium">
                          Need full management? <a href="/pricing" className="underline font-semibold">Upgrade to Pro →</a>
                        </p>
                      </div>
                    )}
                    <button
                      onClick={() => {
                        if (plan.key === 'starter') { window.location.href = '/get-widget'; return; }
                        if (plan.contact_sales) { openSales(plan.key); return; }
                        window.location.href = '/onboarding?plan=' + plan.key;
                      }}
                      disabled={checkoutLoading === plan.key}
                      className={`w-full py-3.5 rounded-xl font-bold text-sm disabled:opacity-60 transition-colors flex items-center justify-center gap-2
                        ${hl ? 'bg-white text-violet-700 hover:bg-violet-50' : 'bg-violet-600 text-white hover:bg-violet-500'}`}>
                      {checkoutLoading === plan.key
                        ? <><span className="w-4 h-4 border-2 border-current/40 border-t-current rounded-full animate-spin" />Redirecting…</>
                        : plan.cta}
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Enterprise plans */}
        {plans.filter(p => p.badge_style === 'dark').map(plan => (
          <div key={plan.key} className="mt-8 max-w-5xl mx-auto rounded-2xl border border-gray-700 bg-gradient-to-r from-slate-900 to-indigo-950 shadow-xl overflow-hidden">
            <div className="flex flex-col md:flex-row items-center gap-8 p-8 md:p-10">
              <div className="flex-1">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 mb-4">
                  <span className="text-amber-400 text-xs font-black tracking-wider uppercase">Custom Enterprise</span>
                </div>
                <p className="text-2xl font-black text-white mb-2">{plan.tagline}</p>
                {plan.description && <p className="text-slate-300 text-sm leading-relaxed mb-2">{plan.description}</p>}
                {plan.price ? (
                  <div className="flex flex-wrap gap-6 text-sm mt-4">
                    <div>
                      <p className="text-slate-400 text-xs mb-1">Monthly base</p>
                      <p className="text-white font-black text-xl">${plan.price?.toLocaleString()}<span className="text-slate-400 font-normal text-sm">/mo</span></p>
                    </div>
                    {plan.seat_price && (
                      <div>
                        <p className="text-slate-400 text-xs mb-1">Per attorney seat</p>
                        <p className="text-white font-black text-xl">${plan.seat_price}<span className="text-slate-400 font-normal text-sm">/seat/mo</span></p>
                      </div>
                    )}
                    {plan.retainer && (
                      <div>
                        <p className="text-slate-400 text-xs mb-1">Setup retainer</p>
                        <p className="text-white font-black text-xl">${plan.retainer?.toLocaleString()}<span className="text-slate-400 font-normal text-sm"> one-time</span></p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/10 border border-amber-400/30">
                      <span className="text-amber-300 font-black text-sm">Enterprise</span>
                      <span className="text-slate-300 text-sm">— Custom Pricing</span>
                    </div>
                    <p className="text-slate-400 text-xs mt-2">Pricing is tailored to your firm's size and needs.</p>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-3 min-w-[200px] w-full md:w-auto">
                <ul className="space-y-2 mb-4">
                  {plan.features?.map(f => (
                    <li key={f} className="flex items-center gap-2 text-sm text-slate-200">
                      <span className="text-amber-400 font-bold">✓</span>{f}
                    </li>
                  ))}
                </ul>
                {plan.features_footer && <p className="text-xs text-slate-400 mb-3 leading-snug">{plan.features_footer}</p>}
                <a href="/quote"
                   className="w-full py-3.5 rounded-xl font-bold text-sm bg-amber-400 text-slate-900 hover:bg-amber-300 transition-colors flex items-center justify-center gap-2">
                  Build Your Quote →
                </a>
                <button onClick={() => openSales(plan.key)}
                        className="w-full py-3 rounded-xl font-bold text-sm border border-slate-600 text-slate-300 hover:border-slate-400 transition-colors mt-2">
                  {plan.cta}
                </button>
                {plan.sales_email && (
                  <p className="text-xs text-slate-400 text-center mt-1">
                    <a href={`mailto:${plan.sales_email}`} className="text-amber-400 hover:text-amber-300">{plan.sales_email}</a>
                  </p>
                )}
              </div>
            </div>
            {plan.storage_notice && (
              <div className="border-t border-white/10 px-8 md:px-10 py-5 bg-white/5">
                <p className="text-xs font-black text-amber-400/80 uppercase tracking-wide mb-2">Storage &amp; Data — Enterprise Terms</p>
                <ul className="space-y-1.5">
                  {plan.storage_notice.map((line, i) => (
                    <li key={i} className="text-xs text-slate-400 leading-snug flex gap-2">
                      <span className="mt-0.5 flex-shrink-0 text-amber-400/60">•</span><span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}

        <p className="text-center text-xs text-gray-600 mt-10">
          Self-serve plans include your first month free. Enterprise pricing is scoped per firm. No per-call billing on any plan.
        </p>
      </section>

      {/* ── Comparison table ── */}
      <section className="bg-gray-900 border-y border-white/5 py-14">
        <div className="max-w-4xl mx-auto px-5">
          <h2 className="text-xl md:text-2xl font-black text-white text-center mb-8">IntakeAI vs. the Alternatives</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left text-xs text-gray-500 font-semibold py-3 pr-4">Option</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">Monthly cost</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">24/7</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">AI Reasoning</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">No per-call billing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {[
                  { name: 'Full-time receptionist', cost: '$4,200–$5,400', always: '❌', reasoning: '❌', flat: '—' },
                  { name: 'Ruby Receptionists', cost: '$449–$1,499', always: '⚠ Limited', reasoning: '❌', flat: '—' },
                  { name: 'Smith.ai', cost: '$292–$585+', always: '✓', reasoning: '❌', flat: '❌' },
                  { name: 'CaseGen AI', cost: '$995', always: '✓', reasoning: '❌', flat: '✓' },
                  { name: 'Clio Grow', cost: 'Per user', always: '❌', reasoning: '❌', flat: '—' },
                  { name: 'IntakeAI', cost: '$99+$19.99/mo–$499', always: '✓', reasoning: '✓', flat: '✓', highlight: true },
                ].map(row => (
                  <tr key={row.name} className={row.highlight ? 'bg-violet-950/40' : ''}>
                    <td className={`py-3.5 pr-4 font-semibold ${row.highlight ? 'text-violet-300' : 'text-gray-300'}`}>{row.name}</td>
                    <td className={`py-3.5 px-3 text-right font-mono text-xs ${row.highlight ? 'text-amber-300 font-bold' : 'text-gray-400'}`}>{row.cost}</td>
                    <td className="py-3.5 px-3 text-right text-xs">{row.always}</td>
                    <td className="py-3.5 px-3 text-right text-xs">{row.reasoning}</td>
                    <td className="py-3.5 px-3 text-right text-xs">{row.flat}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="py-16 max-w-3xl mx-auto px-5">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-2">Common questions</h2>
          <p className="text-gray-400 text-sm">Especially about switching from Smith.ai or CaseGen.</p>
        </div>
        <div className="space-y-2">
          {FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-gray-950 border-t border-white/5 py-10">
        <div className="max-w-7xl mx-auto px-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={13} className="text-white" />
            </div>
            <span className="font-black text-white text-sm tracking-tight">IntakeAI</span>
          </div>
          <p className="text-xs text-gray-600 text-center">
            © {new Date().getFullYear()} IntakeAI. All rights reserved.
            &nbsp;|&nbsp; The AI that reasons through intakes, not just sorts them.
          </p>
          <div className="flex gap-5 text-xs text-gray-500 items-center flex-wrap justify-center">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@myintakeai.com" className="hover:text-white transition-colors">hello@myintakeai.com</a>
            <a href="/privacy" className="hover:text-white transition-colors">Privacy</a>
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
          </div>
        </div>
      </footer>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gray-950/95 backdrop-blur border-t border-white/10 flex items-center justify-around px-2 py-2">
        <a href="/"
           className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-colors min-w-0">
          <span className="text-base leading-none">🏠</span>
          <span className="text-[10px] font-semibold leading-none mt-0.5">Home</span>
        </a>
        <a href="/#features"
           className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-colors min-w-0">
          <span className="text-base leading-none">🧠</span>
          <span className="text-[10px] font-semibold leading-none mt-0.5">Features</span>
        </a>
        <a href="/pricing"
           className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-violet-400 hover:text-violet-300 hover:bg-violet-900/20 transition-colors min-w-0">
          <span className="text-base leading-none">💰</span>
          <span className="text-[10px] font-semibold leading-none mt-0.5">Pricing</span>
        </a>
        <button
          onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
          className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-colors min-w-0">
          <span className="text-base leading-none">💬</span>
          <span className="text-[10px] font-semibold leading-none mt-0.5">Demo</span>
        </button>
      </nav>

      <div className="md:hidden h-16" />

      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={salesPlan} onClose={() => setSalesOpen(false)} />
    </div>
  );
}
