import { ChevronLeft, ChevronRight } from 'lucide-react';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
export default function StatsPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans flex flex-col">
      <PageNav current="/stats" />

      <main className="flex-1 flex flex-col justify-center max-w-6xl mx-auto w-full px-5 py-8 md:py-10">
        <div className="text-center mb-8">
          <p className="text-xs font-bold tracking-widest text-red-400 uppercase mb-3">The numbers law firms don't want to see</p>
          <h1 className="text-3xl md:text-4xl font-black text-white">Every Missed Call Is a Case Walking Out the Door.</h1>
        </div>

        {/* Stat cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { stat: '62%',    label: 'of callers hang up instead of leaving voicemail',           note: 'They call your competitor next'         },
            { stat: '27%',    label: 'of law firm calls go unanswered on any given day',           note: 'Clio Legal Trends Report'               },
            { stat: '21×',    label: 'more likely to close when contacted within 5 min vs 30 min', note: 'Harvard Business Review'                },
            { stat: '$150K+', label: 'estimated annual revenue lost per firm from missed calls',    note: 'Based on avg case value × missed volume'},
          ].map(({ stat, label, note }) => (
            <div key={stat} className="bg-red-950/30 border border-red-900/30 rounded-2xl p-6 text-center">
              <p className="text-3xl font-black text-red-400 mb-2">{stat}</p>
              <p className="text-sm text-gray-300 leading-snug mb-2">{label}</p>
              <p className="text-xs text-gray-600 italic">{note}</p>
            </div>
          ))}
        </div>

        {/* Caller journey */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-8">
          <p className="text-xs font-bold text-gray-400 text-center mb-5 uppercase tracking-wide">What a caller does when nobody answers</p>
          <div className="hidden sm:flex flex-wrap justify-center gap-0">
            {[
              { icon: '📱', step: 'Calls your firm',    sub: 'after your Google ad'  },
              { icon: '🔇', step: 'Gets voicemail',     sub: 'or rings out'          },
              { icon: '❌', step: 'Hangs up',           sub: '62% leave no message'  },
              { icon: '🔍', step: 'Back to Google',     sub: 'calls next result'     },
              { icon: '🤝', step: 'Hires someone else', sub: 'within 30 minutes'     },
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
          <div className="sm:hidden flex flex-wrap justify-center gap-4">
            {[
              { icon: '📱', step: 'Calls your firm' },
              { icon: '🔇', step: 'Gets voicemail' },
              { icon: '❌', step: 'Hangs up' },
              { icon: '🔍', step: 'Back to Google' },
              { icon: '🤝', step: 'Hires someone else' },
            ].map(({ icon, step }) => (
              <div key={step} className="text-center w-20">
                <div className="text-xl mb-1">{icon}</div>
                <p className="text-xs text-white font-semibold leading-snug">{step}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3 justify-center">
          <a href="/why-we-win" className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
            <ChevronLeft size={15} /> Why We Win
          </a>
          <a href="/how-it-works" className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
            How It Works <ChevronRight size={15} />
          </a>
        </div>
      </main>

      <RecoveryCallout />


      <footer className="border-t border-white/5 py-4 mb-16 md:mb-0 flex-shrink-0">
        <div className="max-w-7xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="/specialty-sourcing" className="hover:text-white">Recovery Services</a>
            <a href="tel:+15126768893" className="hover:text-white">(512) 676-8893</a>
            <a href="tel:+18445265845" className="hover:text-white">(844) 526-5845</a>
            <a href="/contact" className="hover:text-white">hello@brantvale.com</a>
          </div>
        </div>
      </footer>

      <IntakeChatWidget />
    </div>
  );
}
