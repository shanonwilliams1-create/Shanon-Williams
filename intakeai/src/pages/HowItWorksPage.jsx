import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
const STEPS = [
  {
    n: '01',
    title: 'Free Consultation',
    desc: 'We start with a conversation — no pitch, no pressure. Tell us your practice areas, how intake works today, and where after-hours calls are going right now.',
    detail: 'Most consultations are 30 minutes. By the end, you\'ll have a clear picture of exactly what Rachel and Alex would capture for your firm.',
    color: '#06b6d4',
  },
  {
    n: '02',
    title: 'We Configure Your Intake',
    desc: 'We tune Rachel and Alex to your firm\'s practice areas, disclosures, attorney roles, and after-hours rules — not a generic script.',
    detail: 'You get a written proposal with everything included, the timeline, and the cost. No surprises.',
    color: '#7c3aed',
  },
  {
    n: '03',
    title: 'We Connect Your Line',
    desc: 'Your firm\'s phone number is connected to Rachel, and Alex drops into your website with one line of code. No new phone number to hand out, no forwarding hassle.',
    detail: 'You don\'t touch any code or configure anything. We handle all of it. Onboarding takes about 30 days from start to go-live.',
    color: '#059669',
  },
  {
    n: '04',
    title: 'We Test Every Scenario',
    desc: 'Before we hand anything over, we run through every scenario — after-hours calls, emergency mentions, wrong numbers, existing clients — and make sure every piece works.',
    detail: 'You get a walkthrough of everything that\'s running before we go live. You hear it working before a client does.',
    color: '#d97706',
  },
  {
    n: '05',
    title: 'Go Live',
    desc: 'We flip the switch. Calls get answered. Chats get answered. Clients get qualified. Attorneys get alerted. All without you doing a thing.',
    detail: 'We\'re with you on launch day in case anything needs a quick adjustment.',
    color: '#10b981',
  },
  {
    n: '06',
    title: 'We Monitor and Improve',
    desc: 'We watch call quality, fix anything that breaks, and keep looking for ways to make intake better. This isn\'t a one-time setup — it\'s an ongoing service.',
    detail: 'Most firms find new practice-area questions worth adding after the first month, once they see the call logs.',
    color: '#06b6d4',
  },
];

const EXAMPLES = [
  {
    industry: '🚑 Personal Injury Firm',
    before: 'Intake calls after an accident go to a generic answering service. Attorney gets a message with no context.',
    after: 'Rachel answers, asks about the accident, injuries, and other party\'s insurance, and alerts the attorney with a full summary.',
  },
  {
    industry: '⚖️ Criminal Defense Firm',
    before: 'A client calls at midnight after an arrest. It goes to voicemail. They call the next firm that answers.',
    after: 'Rachel answers immediately, captures the details, and texts the attorney within minutes — even at 2am.',
  },
  {
    industry: '👨‍👩‍👧 Family Law Firm',
    before: 'Someone visits the website after hours with a custody question. No one responds until the next business day.',
    after: 'Alex answers the chat instantly, collects their information, and the attorney has it waiting first thing.',
  },
  {
    industry: '🌎 Immigration Firm',
    before: 'A Spanish-speaking caller can\'t get through to anyone who speaks their language after hours.',
    after: 'Rachel handles the call fully in Spanish, captures every detail, and alerts the attorney the same as any other call.',
  },
];

export default function HowItWorksPage() {
  useSEO({
    title: 'How AI Legal Intake Works | Brantvale',
    description: "See exactly how Brantvale's AI phone intake works for law firms, from the first ring to the attorney's phone, start to finish.",
    path: '/how-it-works',
  });

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/how-it-works" />

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">The Process</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            From First Consultation<br />
            <span className="text-cyan-400">to 24/7 Client Intake</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">
            Here's exactly what happens from the moment you reach out to the moment your firm never misses a client call again.
          </p>
        </div>
      </section>

      {/* Steps */}
      <section className="max-w-4xl mx-auto px-5 pb-20">
        <div className="relative">
          <div className="absolute left-8 top-0 bottom-0 w-px bg-gradient-to-b from-cyan-500 via-violet-600 to-cyan-500 opacity-20 hidden md:block" />
          <div className="space-y-6">
            {STEPS.map(({ n, title, desc, detail, color }) => (
              <div key={n} className="bg-gray-900 border border-white/5 rounded-2xl p-7 md:ml-16 relative">
                <div className="absolute -left-8 top-7 w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-black hidden md:flex"
                     style={{ borderColor: color, color, background: '#030712' }}>
                  {n.replace('0','')}
                </div>
                <div className="absolute top-0 left-0 bottom-0 w-1 rounded-l-2xl" style={{ background: color }} />
                <p className="text-xs font-black tracking-widest uppercase mb-2 pl-2" style={{ color }}>Step {n}</p>
                <h3 className="text-xl font-black text-white mb-3 pl-2">{title}</h3>
                <p className="text-sm text-gray-300 leading-relaxed mb-3 pl-2">{desc}</p>
                <p className="text-xs text-gray-500 leading-relaxed pl-2 italic">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Real examples */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3 text-center">Real Examples</p>
          <h2 className="text-3xl font-black text-center mb-10">Before and After Brantvale</h2>
          <div className="grid sm:grid-cols-2 gap-5">
            {EXAMPLES.map(({ industry, before, after }) => (
              <div key={industry} className="bg-gray-950 border border-white/5 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/5">
                  <span className="font-black text-white">{industry}</span>
                </div>
                <div className="p-6 space-y-4">
                  <div>
                    <p className="text-xs font-bold text-red-400 uppercase tracking-wide mb-2">Before</p>
                    <p className="text-sm text-gray-400 leading-relaxed">{before}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-cyan-400 uppercase tracking-wide mb-2">After Brantvale</p>
                    <p className="text-sm text-gray-200 leading-relaxed">{after}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">Ready to get started?</h2>
          <p className="text-gray-400 mb-8">The consultation is free. The conversation takes 30 minutes. The results last.</p>
          <a href="/contact?subject=Free%20Consultation"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
            Book Your Free Consultation →
          </a>
        </div>
        <div className="max-w-6xl mx-auto px-5">
          <PagePrevNext current="/how-it-works" />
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
