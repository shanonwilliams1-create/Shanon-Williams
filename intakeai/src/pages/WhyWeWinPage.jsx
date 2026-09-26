import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
const COMPARISONS = [
  {
    option: 'Hire More Staff',
    cost: '$35,000–$55,000/yr per person',
    problem: 'They call in sick. They quit. They make mistakes when they\'re busy. They don\'t work nights, weekends, or holidays. And when call volume spikes, your firm is scrambling.',
    badge: 'Expensive & Unpredictable',
    badgeColor: '#dc2626',
  },
  {
    option: 'Traditional Law Firm Answering Service',
    cost: '$300–$1,500+/mo',
    problem: 'Generic agents who don\'t know your practice areas. Per-call billing that spikes without warning. Scripts that don\'t match how your firm actually works. No attorney alerts, no follow-up.',
    badge: 'Generic & Costly',
    badgeColor: '#d97706',
  },
  {
    option: 'Cheap Chatbot Widgets',
    cost: '$30–$99/mo',
    problem: 'They answer the same three FAQs. They can\'t qualify a caller. They can\'t alert an attorney. Clients get frustrated and call a firm that actually picks up.',
    badge: 'Too Basic to Matter',
    badgeColor: '#6b7280',
  },
  {
    option: 'DIY with Zapier / Make',
    cost: 'Hours of your time every week',
    problem: 'You build it, you maintain it, you fix it when it breaks. Every new practice area is another project. It takes time and expertise most attorneys don\'t have to spare.',
    badge: 'Time You Don\'t Have',
    badgeColor: '#d97706',
  },
  {
    option: 'Brantvale',
    cost: 'Flat rate — scoped to your firm',
    problem: 'Built specifically for your firm\'s practice areas. Monitored and maintained by us. Never gives legal advice, never discusses case merits, never quotes fees. Works 24/7. You get the client — we do the intake.',
    badge: 'Built for Law Firms',
    badgeColor: '#06b6d4',
    highlight: true,
  },
];

const DIFFERENTIATORS = [
  { icon: '🎯', title: 'Built for Law Firms, Not a Template', body: 'Rachel and Alex are configured around your firm\'s specific practice areas, disclosures, and attorney routing. Nothing off-the-shelf.' },
  { icon: '⚡', title: 'We Do It for You', body: 'You don\'t configure anything. You don\'t learn new software. We build it, connect it, test it, and launch it. You just watch the leads come in.' },
  { icon: '🔌', title: 'Works With What You Have', body: 'We connect to the phone number, email, and calendar your firm already uses. No switching, no new logins, no learning curve.' },
  { icon: '🔄', title: 'We Maintain and Improve It', body: 'When something breaks, we fix it. When we see a way to capture more of your calls, we do. This isn\'t a one-time setup — it\'s an ongoing relationship.' },
  { icon: '📞', title: 'After-Hours Calls, Covered', body: 'Brantvale doesn\'t call in sick. It answers at 3am, on Christmas, during your busiest season. Every client call gets a response, every time.' },
  { icon: '📈', title: 'Real Results You Can Measure', body: 'More clients captured. Never miss a client call. Reliable call logs with timestamps, so you can show exactly how fast your firm responds.' },
];

export default function WhyWeWinPage() {
  useSEO({
    title: 'Best AI Answering Service for Law Firms | Brantvale',
    description: 'Comparing options for your law firm? See why Brantvale beats traditional answering services, extra staff, and DIY chatbots.',
    path: '/why-we-win',
  });

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/why-we-win" />

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Why Brantvale</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Why Law Firms<br />
            <span className="text-cyan-400">Choose Brantvale</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">
            You have choices for handling your firm's calls. Here's an honest look at why most of them leave clients on the table — and why Brantvale is different. Texas-based, serving law firms nationwide.
          </p>
        </div>
      </section>

      {/* Comparison cards */}
      <section className="max-w-5xl mx-auto px-5 pb-20">
        <div className="space-y-4">
          {COMPARISONS.map(({ option, cost, problem, badge, badgeColor, highlight }) => (
            <div key={option}
                 className={`rounded-2xl p-7 border relative overflow-hidden ${
                   highlight
                     ? 'bg-cyan-950/30 border-cyan-700/50'
                     : 'bg-gray-900 border-white/5'
                 }`}>
              {highlight && (
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-violet-600" />
              )}
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-3 mb-2">
                    <h3 className={`text-lg font-black ${highlight ? 'text-white' : 'text-gray-300'}`}>{option}</h3>
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold" style={{ background: `${badgeColor}22`, color: badgeColor, border: `1px solid ${badgeColor}44` }}>
                      {badge}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-gray-500 mb-3">{cost}</p>
                  <p className={`text-sm leading-relaxed ${highlight ? 'text-gray-300' : 'text-gray-400'}`}>{problem}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* What makes us different */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3 text-center">What Makes Us Different</p>
          <h2 className="text-3xl font-black text-center mb-10">Six Things Law Firms Tell Us Matter Most</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {DIFFERENTIATORS.map(({ icon, title, body }) => (
              <div key={title} className="bg-gray-950 border border-white/5 rounded-2xl p-6">
                <div className="text-2xl mb-3">{icon}</div>
                <h3 className="font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">See it for your firm</h2>
          <p className="text-gray-400 mb-8">Free consultation. We'll show you exactly what Brantvale would catch that you're missing today.</p>
          <a href="/contact?subject=Free%20Consultation"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
            Book a Free Consultation →
          </a>
        </div>
        <div className="max-w-6xl mx-auto px-5">
          <PagePrevNext current="/why-we-win" />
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
