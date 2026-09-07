import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

const COMPARISONS = [
  {
    option: 'Hire More Staff',
    cost: '$35,000â€“$55,000/yr per person',
    problem: 'They call in sick. They quit. They make mistakes when they\'re busy. They don\'t work nights, weekends, or holidays. And when call volume spikes, you\'re scrambling.',
    badge: 'Expensive & Unpredictable',
    badgeColor: '#dc2626',
  },
  {
    option: 'Answer Services',
    cost: '$300â€“$1,500+/mo',
    problem: 'Generic agents who don\'t know your business. Per-call billing that spikes without warning. Scripts that don\'t match your process. No follow-up. No CRM integration.',
    badge: 'Generic & Costly',
    badgeColor: '#d97706',
  },
  {
    option: 'Cheap Chatbots',
    cost: '$30â€“$99/mo',
    problem: 'They answer the same three FAQs. They can\'t book appointments. They can\'t follow up. They don\'t connect to anything. Customers get frustrated and leave.',
    badge: 'Too Basic to Matter',
    badgeColor: '#6b7280',
  },
  {
    option: 'DIY with Zapier / Make',
    cost: 'Hours of your time every week',
    problem: 'You build it, you maintain it, you fix it when it breaks. Every new workflow is another project. It takes time you don\'t have and expertise most business owners don\'t have either.',
    badge: 'Time You Don\'t Have',
    badgeColor: '#d97706',
  },
  {
    option: 'Brantvale',
    cost: 'Custom â€” scoped to your business',
    problem: 'Built specifically for your workflows. Monitored and maintained by us. Connects to your existing tools. Works 24/7. Gets better over time. You get results â€” we do the work.',
    badge: 'Built for Your Business',
    badgeColor: '#06b6d4',
    highlight: true,
  },
];

const DIFFERENTIATORS = [
  { icon: 'ðŸŽ¯', title: 'Built for You, Not a Template', body: 'Every automation we build is designed around your specific business â€” your workflows, your tools, your customers. Nothing off-the-shelf.' },
  { icon: 'âš¡', title: 'We Do It for You', body: 'You don\'t configure anything. You don\'t learn new software. We build it, connect it, test it, and launch it. You just watch it run.' },
  { icon: 'ðŸ”Œ', title: 'Works With What You Have', body: 'We integrate with the tools you already use. No switching, no new logins, no learning curve. Your existing stack, finally connected.' },
  { icon: 'ðŸ”„', title: 'We Maintain and Improve It', body: 'When something breaks, we fix it. When we see a way to make it better, we do. This isn\'t a one-time setup â€” it\'s an ongoing relationship.' },
  { icon: 'ðŸ“ž', title: '24/7 Coverage', body: 'Automations don\'t call in sick. They answer at 3am, on Christmas, during your busiest season. Every lead gets a response every time.' },
  { icon: 'ðŸ“ˆ', title: 'Real Results You Can Measure', body: 'More leads captured. Fewer missed calls. Less time on admin work. Less money spent on staff. You see the difference in your schedule and your bank account.' },
];

export default function WhyWeWinPage() {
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
            Why Businesses Choose Us<br />
            <span className="text-cyan-400">Over Every Other Option</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">
            You have choices. Here's an honest look at why most of them leave money on the table â€” and why Brantvale is different.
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
          <h2 className="text-3xl font-black text-center mb-10">Six Things Clients Tell Us Matter Most</h2>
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
          <h2 className="text-3xl font-black mb-4">See it for your business</h2>
          <p className="text-gray-400 mb-8">Free consultation. We'll show you what we'd automate and what it would save you.</p>
          <a href="/pricing"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
            Book a Free Consultation â†’
          </a>
        </div>
        <div className="max-w-6xl mx-auto px-5">
          <PagePrevNext current="/why-we-win" />
        </div>
      </section>

      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-bold text-white text-sm">Brantvale</span>
          <p className="text-xs text-gray-600">Â© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="tel:+18445265845" className="hover:text-white transition-colors">(844) 526-5845</a>
            <a href="mailto:sales@brantvale.com" className="hover:text-white transition-colors">sales@brantvale.com</a>
          </div>
        </div>
      </footer>

      <div className="md:hidden h-16" />
      <IntakeChatWidget />
    </div>
  );
}
