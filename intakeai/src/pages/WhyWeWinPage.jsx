import { ChevronRight } from 'lucide-react';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

export default function WhyWeWinPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/why-we-win" />

      {/* Hero */}
      <section className="pt-14 pb-10 md:pt-20 md:pb-14 text-center px-5">
        <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">What they won't tell you</p>
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4">The Gaps Every Competitor Leaves Open</h1>
        <p className="text-gray-400 max-w-2xl mx-auto text-sm md:text-base">
          We spent months studying Smith.ai, CaseGen, Clio Grow, Ruby, and Lawmatics. Here's what we found.
        </p>
      </section>

      {/* Competitor cards */}
      <section className="max-w-7xl mx-auto px-5 pb-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-16">
          {[
            {
              name: 'Smith.ai',
              price: '$292 – $585/mo',
              problem: 'Per-call billing spikes 20–30% above base. AI auto-escalates to expensive humans without your permission. Quality varies by agent.',
              badge: 'Unpredictable billing',
              badgeColor: '#dc2626',
            },
            {
              name: 'CaseGen AI',
              price: '$995/mo flat',
              problem: 'Built by attorneys — solid intake, but just a receptionist. No reasoning, no evidence analysis, no firm knowledge engine. High price for a limited feature set.',
              badge: 'Basic intake only',
              badgeColor: '#d97706',
            },
            {
              name: 'Clio Grow / Lawmatics',
              price: 'Per-user pricing',
              problem: 'Intake is a feature of a larger CRM platform. Not AI-first — forms and workflows, not reasoning. Requires the full ecosystem to work properly.',
              badge: 'Not actually AI',
              badgeColor: '#6b7280',
            },
            {
              name: 'Ruby Receptionists',
              price: '$449 – $1,499/mo',
              problem: 'Human receptionists with limited hours. Quality-of-service reviews are mixed. No AI reasoning, no after-hours guarantees, no evidence analysis.',
              badge: 'Just humans + phones',
              badgeColor: '#6b7280',
            },
          ].map(c => (
            <div key={c.name} className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <div className="flex items-start justify-between gap-2 mb-3">
                <p className="font-bold text-white text-sm">{c.name}</p>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: c.badgeColor + '22', color: c.badgeColor, border: `1px solid ${c.badgeColor}44` }}>
                  {c.badge}
                </span>
              </div>
              <p className="text-xs text-violet-400 font-semibold mb-2">{c.price}</p>
              <p className="text-xs text-gray-400 leading-relaxed">{c.problem}</p>
            </div>
          ))}
        </div>

        {/* IntakeAI difference callout */}
        <div className="bg-gradient-to-r from-violet-950 to-indigo-950 border border-violet-700/40 rounded-3xl p-8 md:p-12">
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div>
              <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">The IntakeAI difference</p>
              <h2 className="text-2xl md:text-3xl font-black text-white mb-4">
                Flat rate. Real reasoning. Configured for your firm fast.
              </h2>
              <p className="text-gray-300 leading-relaxed mb-6">
                Starting at $149/month — no per-call billing, no surprise overages, no generic chatbot responses.
                The AI reasons through every intake the way your best intake manager would,
                gets smarter from your staff's corrections, and can be customized to your specific firm's rules — most standard configs go live the same business day you ask.
              </p>
              <a href="/pricing" className="inline-flex items-center gap-2 px-6 py-3 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl transition-colors text-sm">
                See Pricing <ChevronRight size={16} />
              </a>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Per-call billing',   us: 'Never',               them: 'Smith: $1.60–$11.50/call' },
                { label: 'AI Reasoning',        us: '9-dimension analysis', them: 'Category labels only'    },
                { label: 'Evidence exam',       us: 'Photo + video',        them: 'Not offered'             },
                { label: 'Custom config time',  us: 'Same business day*',   them: 'Weeks or never'          },
              ].map(row => (
                <div key={row.label} className="bg-white/5 rounded-xl p-4">
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-2">{row.label}</p>
                  <p className="text-sm font-bold text-green-400 mb-1">✓ {row.us}</p>
                  <p className="text-xs text-red-400/70">✗ {row.them}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="text-[10px] text-gray-600 mt-4">* For standard routing, intake question, and persona configs. Complex integrations scoped before start.</p>
        </div>
      </section>

      {/* Pain stats */}
      <section className="bg-gray-900 py-16 border-y border-white/5">
        <div className="max-w-6xl mx-auto px-5">
          <div className="text-center mb-12">
            <p className="text-xs font-bold tracking-widest text-red-400 uppercase mb-4">The numbers law firms don't want to see</p>
            <h2 className="text-2xl md:text-3xl font-black text-white">Every missed call is a case walking out the door.</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12">
            {[
              { stat: '62%',   label: 'of callers hang up instead of leaving voicemail',                          note: 'They call your competitor next'              },
              { stat: '27%',   label: 'of law firm calls go unanswered on any given day',                         note: 'Clio Legal Trends Report'                    },
              { stat: '21×',   label: 'more likely to close when contacted within 5 minutes vs. 30 minutes',      note: 'Harvard Business Review'                     },
              { stat: '$150K+',label: 'estimated annual revenue lost per firm from missed calls',                  note: 'Based on avg case value × missed volume'     },
            ].map(({ stat, label, note }) => (
              <div key={stat} className="bg-red-950/30 border border-red-900/30 rounded-2xl p-6 text-center">
                <p className="text-3xl font-black text-red-400 mb-2">{stat}</p>
                <p className="text-sm text-gray-300 leading-snug mb-2">{label}</p>
                <p className="text-xs text-gray-600 italic">{note}</p>
              </div>
            ))}
          </div>

          {/* Caller journey */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
            <p className="text-xs font-bold text-gray-400 text-center mb-7 uppercase tracking-wide">What a caller does when nobody answers</p>
            <div className="hidden sm:flex flex-wrap justify-center gap-0">
              {[
                { icon: '📱', step: 'Calls your firm',    sub: 'after your Google ad'    },
                { icon: '🔇', step: 'Gets voicemail',     sub: 'or rings out'            },
                { icon: '❌', step: 'Hangs up',           sub: '62% leave no message'    },
                { icon: '🔍', step: 'Back to Google',     sub: 'calls next result'       },
                { icon: '🤝', step: 'Hires someone else', sub: 'within 30 minutes'       },
              ].map(({ icon, step, sub }, i) => (
                <div key={step} className="flex items-center">
                  <div className="text-center px-4 py-2 w-28">
                    <div className="text-2xl mb-2">{icon}</div>
                    <p className="text-xs font-bold text-white">{step}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
                  </div>
                  {i < 4 && <div className="text-gray-600 text-base flex-shrink-0 mb-5">→</div>}
                </div>
              ))}
            </div>
            <div className="sm:hidden space-y-2">
              {[
                { icon: '📱', step: 'Calls your firm',    sub: 'after your Google ad'  },
                { icon: '🔇', step: 'Gets voicemail',     sub: 'or rings out'          },
                { icon: '❌', step: 'Hangs up',           sub: '62% leave no message'  },
                { icon: '🔍', step: 'Back to Google',     sub: 'calls next result'     },
                { icon: '🤝', step: 'Hires someone else', sub: 'within 30 minutes'     },
              ].map(({ icon, step, sub }, i) => (
                <div key={step}>
                  <div className="flex items-center gap-3 px-2 py-2">
                    <span className="text-xl w-8 text-center flex-shrink-0">{icon}</span>
                    <div>
                      <p className="text-xs font-bold text-white">{step}</p>
                      <p className="text-xs text-gray-500">{sub}</p>
                    </div>
                  </div>
                  {i < 4 && <div className="text-gray-700 text-center text-xs">↓</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Comparison table */}
      <section className="py-16 max-w-4xl mx-auto px-5">
        <h2 className="text-xl md:text-2xl font-black text-white text-center mb-8">IntakeAI vs. the Alternatives</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="text-left text-xs text-gray-500 font-semibold py-3 pr-4">Option</th>
                <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">Monthly cost</th>
                <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">24/7</th>
                <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">AI Reasoning</th>
                <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">No per-call</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {[
                { name: 'Full-time receptionist', cost: '$4,200–$5,400', always: '❌', reasoning: '❌', flat: '—' },
                { name: 'Ruby Receptionists',     cost: '$449–$1,499',   always: '⚠',  reasoning: '❌', flat: '—' },
                { name: 'Smith.ai',               cost: '$292–$585+',    always: '✓',  reasoning: '❌', flat: '❌' },
                { name: 'CaseGen AI',             cost: '$995',          always: '✓',  reasoning: '❌', flat: '✓' },
                { name: 'Clio Grow',              cost: 'Per user',      always: '❌', reasoning: '❌', flat: '—' },
                { name: 'IntakeAI',               cost: '$149–$499',     always: '✓',  reasoning: '✓',  flat: '✓', highlight: true },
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
        <div className="text-center mt-10">
          <a href="/pricing"
             className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors shadow-lg shadow-violet-900/50">
            See Pricing <ChevronRight size={18} />
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-950 border-t border-white/5 py-10 mb-16 md:mb-0">
        <div className="max-w-7xl mx-auto px-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="font-black text-white text-sm tracking-tight">IntakeAI</span>
          <p className="text-xs text-gray-600 text-center">© {new Date().getFullYear()} IntakeAI. All rights reserved.</p>
          <div className="flex gap-5 text-xs text-gray-500 flex-wrap justify-center">
            <a href="tel:+15126768893" className="hover:text-white">(512) 676-8893</a>
            <a href="mailto:hello@myintakeai.com" className="hover:text-white">hello@myintakeai.com</a>
            <a href="/privacy" className="hover:text-white">Privacy</a>
            <a href="/terms" className="hover:text-white">Terms</a>
          </div>
        </div>
      </footer>

      <IntakeChatWidget />
    </div>
  );
}
