import { ChevronRight } from 'lucide-react';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

const STEPS = [
  {
    n: '01',
    title: 'Client calls or messages',
    desc: 'Rachel answers the phone. Max answers the web chat. Both respond instantly — no hold music, no voicemail, no missed leads at 2am on a Sunday.',
    detail: 'Natural conversation, bilingual English and Spanish, tailored to your firm\'s practice areas from day one.',
    color: '#7c3aed',
  },
  {
    n: '02',
    title: 'Reasoning engine fires',
    desc: 'The AI thinks through the intake in real time — not just a category label. It identifies the primary matter, hidden secondary issues, urgency factors, and retention probability.',
    detail: 'This happens in under 2 seconds. Every intake. Every time.',
    color: '#0891b2',
  },
  {
    n: '03',
    title: 'Lead is scored and examined',
    desc: 'An urgency score and confidence rating are assigned. If the client uploaded evidence — a photo, a dashcam frame — the AI runs a forensic examination and flags inconsistencies.',
    detail: 'Low-confidence decisions automatically queue for human review. Nothing falls through the cracks.',
    color: '#d97706',
  },
  {
    n: '04',
    title: 'Attorney alerted immediately',
    desc: 'SMS and email fire within 5 minutes of first contact — full case summary, AI reasoning, retention probability, and recommended next action.',
    detail: 'Your attorney knows what the client called about before they pick up the phone.',
    color: '#059669',
  },
];

const INTEGRATIONS = [
  { name: 'Clio',         cat: 'Practice Management' },
  { name: 'MyCase',       cat: 'Practice Management' },
  { name: 'Lawmatics',    cat: 'CRM'                 },
  { name: 'Filevine',     cat: 'Case Management'     },
  { name: 'Google Cal',   cat: 'Scheduling'          },
  { name: 'Outlook',      cat: 'Email'               },
  { name: 'Twilio',       cat: 'SMS'                 },
  { name: 'Zapier',       cat: 'Automation'          },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/how-it-works" />

      {/* Hero */}
      <section className="pt-14 pb-10 md:pt-20 md:pb-14 text-center px-5">
        <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Under the hood</p>
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4">From First Ring to Attorney Alert in Under 5 Minutes</h1>
        <p className="text-gray-400 max-w-2xl mx-auto text-sm md:text-base">
          No scripts. No hold queues. No missed calls. Here's exactly what happens when a client contacts your firm.
        </p>
      </section>

      {/* Steps */}
      <section className="max-w-5xl mx-auto px-5 pb-20">
        <div className="space-y-6">
          {STEPS.map((step, i) => (
            <div key={step.n} className="relative">
              {/* Connector line */}
              {i < STEPS.length - 1 && (
                <div className="absolute left-8 top-full w-0.5 h-6 bg-gray-800 z-10" />
              )}
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 md:p-8 flex gap-6 items-start">
                <div className="flex-shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg"
                     style={{ background: step.color + '22', color: step.color, border: `1px solid ${step.color}44` }}>
                  {step.n}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-black text-white mb-2">{step.title}</h3>
                  <p className="text-gray-300 leading-relaxed mb-2 text-sm">{step.desc}</p>
                  <p className="text-xs text-gray-500 italic">{step.detail}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Timeline summary */}
        <div className="mt-12 bg-gradient-to-r from-violet-950 to-indigo-950 border border-violet-700/40 rounded-2xl p-6 md:p-8">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-6 text-center">Total elapsed time</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { time: '0:00', event: 'Client contacts firm' },
              { time: '0:02', event: 'AI answers, intake begins' },
              { time: '2:00', event: 'Reasoning complete, lead scored' },
              { time: '5:00', event: 'Attorney alert sent' },
            ].map(({ time, event }) => (
              <div key={time} className="text-center">
                <p className="text-2xl font-black text-violet-300 font-mono">{time}</p>
                <p className="text-xs text-gray-400 mt-1 leading-snug">{event}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Try it live */}
      <section className="bg-gray-900 border-y border-white/5 py-16">
        <div className="max-w-3xl mx-auto px-5 text-center">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Try it right now</p>
          <h2 className="text-2xl md:text-3xl font-black text-white mb-4">See the Reasoning Engine Live</h2>
          <p className="text-gray-400 mb-8 text-sm md:text-base">
            Tell Max you were in a car accident. Watch the AI reason through your case in real time —
            urgency, retention probability, missing information, and all.
          </p>
          <button
            onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
            className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors shadow-lg shadow-violet-900/50 cursor-pointer">
            Start Live Demo <ChevronRight size={18} />
          </button>
          <p className="text-gray-600 text-xs mt-4">No signup required. Real AI. Real reasoning.</p>
        </div>
      </section>

      {/* Integrations */}
      <section className="py-16 max-w-5xl mx-auto px-5">
        <div className="text-center mb-10">
          <p className="text-xs font-bold tracking-widest text-gray-500 uppercase mb-4">Plays well with your stack</p>
          <h2 className="text-xl md:text-2xl font-black text-white">Works With the Tools You Already Use</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {INTEGRATIONS.map(({ name, cat }) => (
            <div key={name} className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
              <p className="font-bold text-white text-sm">{name}</p>
              <p className="text-xs text-gray-500 mt-1">{cat}</p>
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-gray-600 mt-6">+ Zapier connects to 5,000+ additional tools. Custom integrations scoped on request.</p>
      </section>

      {/* CTA */}
      <section className="pb-20 px-5">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-4">Ready to go live?</h2>
          <p className="text-gray-400 mb-8 text-sm">Most firms are up and running the same business day they sign up.</p>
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
