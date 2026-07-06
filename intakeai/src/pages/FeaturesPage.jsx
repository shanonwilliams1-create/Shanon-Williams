import {
  Brain, Eye, Search, Layers, TrendingUp, Users,
  MessageCircle, Bell, FileCheck, ChevronRight,
} from 'lucide-react';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

const FEATURES = [
  {
    icon: Brain,
    label: 'Reasoning Engine',
    title: 'AI That Reasons, Not Just Sorts',
    desc: 'Every intake is analyzed across 9 dimensions — primary matter, hidden secondary issues, urgency drivers, conflict risk, retention probability, and what\'s still missing. Not a category. A judgment.',
    accent: '#7c3aed',
  },
  {
    icon: Eye,
    label: 'Evidence Examination',
    title: 'Upload a Photo. Get a Forensic Report.',
    desc: 'Drop in a dashcam frame, accident photo, or property image. The AI acts as a forensic examiner — cataloging what\'s found, what\'s missing, and flagging inconsistencies before the attorney ever sees the file.',
    accent: '#0891b2',
  },
  {
    icon: Search,
    label: 'Missing Info Detection',
    title: 'Knows What\'s Not There',
    desc: 'The AI tells you what information it still needs before intake is complete — date of incident, insurance information, police report number. No more attorneys picking up the phone without the full picture.',
    accent: '#d97706',
  },
  {
    icon: Layers,
    label: 'Firm Knowledge Engine',
    title: 'Learns Your Firm\'s Rules',
    desc: 'Build a library of firm-specific rules — which cases to reject, geographic limits, routing preferences, pricing rules. Every intake decision is filtered through your firm\'s own knowledge base.',
    accent: '#059669',
  },
  {
    icon: TrendingUp,
    label: 'Retention Probability',
    title: 'Predicts Who Will Retain',
    desc: 'Every lead gets a 0–100 retention probability score with specific factors — urgency signals, budget indicators, competing representation, emotional state. Prioritize calls that will close.',
    accent: '#7c3aed',
  },
  {
    icon: Users,
    label: 'Human Review Queue',
    title: 'Uncertain Decisions Go to a Human',
    desc: 'When AI confidence drops below your threshold, the lead automatically queues for attorney review. Staff corrections feed back into future decisions — the system gets smarter every week.',
    accent: '#dc2626',
  },
  {
    icon: MessageCircle,
    label: '24/7 AI Phone + Web',
    title: 'Every Call. Every Chat. Always.',
    desc: 'Rachel handles inbound calls with natural conversation — bilingual English and Spanish. Max handles web chat. Both run at 2am on Christmas. No voicemail. No missed leads.',
    accent: '#7c3aed',
  },
  {
    icon: Bell,
    label: 'Instant Alerts',
    title: 'Attorney Notified in Under 5 Minutes',
    desc: 'Hot and urgent leads fire an immediate SMS + email with the full case summary, AI reasoning, retention probability, and next actions — before your competitor even knows the client called.',
    accent: '#d97706',
  },
  {
    icon: FileCheck,
    label: 'Custom Config, Fast',
    title: 'Built for Your Firm Specifically',
    desc: 'Submit a custom request from your dashboard. Our team handles routing rules, intake questions, and firm-specific logic — most standard configs go live the same business day. Complex integrations scoped before start.',
    accent: '#059669',
  },
];

const PRACTICE_AREAS = [
  'Personal Injury', 'Car Accident', 'Criminal Defense', 'DUI / DWI',
  'Family Law', 'Divorce & Custody', 'Immigration', 'Workers\' Compensation',
  'Bankruptcy', 'Employment Law', 'Medical Malpractice', 'Estate Planning',
  'Real Estate Law', 'Social Security Disability', 'Civil Litigation', 'Business Law',
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/features" />

      {/* Hero */}
      <section className="pt-14 pb-10 md:pt-20 md:pb-14 text-center px-5">
        <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Everything included</p>
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4">Built for Law Firms. Not Generic Businesses.</h1>
        <p className="text-gray-400 max-w-2xl mx-auto text-sm md:text-base">
          Every feature exists because a law firm needed it. No bloat. No upsells on features that should be standard.
        </p>
      </section>

      {/* Feature grid */}
      <section className="max-w-7xl mx-auto px-5 pb-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, label, title, desc, accent }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-colors">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                     style={{ background: accent + '22', border: `1px solid ${accent}44` }}>
                  <Icon size={18} style={{ color: accent }} />
                </div>
                <span className="text-xs font-bold tracking-widest uppercase"
                      style={{ color: accent }}>{label}</span>
              </div>
              <h3 className="text-base font-black text-white mb-2">{title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Evidence examination detail */}
      <section className="bg-gray-900 border-y border-white/5 py-16">
        <div className="max-w-5xl mx-auto px-5">
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div>
              <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Evidence Examination</p>
              <h2 className="text-2xl md:text-3xl font-black text-white mb-4">
                Upload a Photo. Get a Forensic-Level Report.
              </h2>
              <p className="text-gray-300 leading-relaxed mb-6">
                Attorneys and staff upload photos or video frames directly to a lead — a dashcam image,
                accident scene photo, property damage shot. The AI produces a structured report in seconds.
              </p>
              <ul className="space-y-3">
                {[
                  'What\'s clearly visible and documented',
                  'What\'s missing that should be there',
                  'Inconsistencies that require attorney attention',
                  'Evidence strength rating for case viability',
                ].map(item => (
                  <li key={item} className="flex items-start gap-2 text-sm text-gray-300">
                    <span className="text-cyan-400 mt-0.5 flex-shrink-0">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-gray-950 border border-gray-800 rounded-2xl p-6 font-mono text-xs space-y-3">
              <p className="text-gray-500 mb-4">// Evidence report · dashcam_frame_002.jpg</p>
              <div className="flex gap-2">
                <span className="text-cyan-400 flex-shrink-0">visible</span>
                <span className="text-green-300">["rear-end impact", "deployed airbag", "skid marks ~40ft"]</span>
              </div>
              <div className="flex gap-2">
                <span className="text-cyan-400 flex-shrink-0">missing</span>
                <span className="text-red-300">["traffic signal", "speed indicator", "second vehicle plates"]</span>
              </div>
              <div className="flex gap-2">
                <span className="text-cyan-400 flex-shrink-0">flags</span>
                <span className="text-amber-300">["airbag deployment inconsistent with reported 15mph impact"]</span>
              </div>
              <div className="flex gap-2">
                <span className="text-cyan-400 flex-shrink-0">strength</span>
                <span className="text-green-400">"strong" · 78/100</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Practice areas */}
      <section className="py-16 max-w-5xl mx-auto px-5">
        <div className="text-center mb-10">
          <p className="text-xs font-bold tracking-widest text-gray-500 uppercase mb-4">Practice areas</p>
          <h2 className="text-xl md:text-2xl font-black text-white">Works Across Every Area of Law</h2>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          {PRACTICE_AREAS.map(area => (
            <span key={area}
                  className="px-3 py-1.5 rounded-full bg-gray-900 border border-gray-800 text-xs text-gray-400 font-medium">
              {area}
            </span>
          ))}
        </div>
        <p className="text-center text-xs text-gray-600 mt-6">
          Don't see your practice area? IntakeAI is fully configurable. <a href="mailto:hello@myintakeai.com" className="text-violet-400 hover:text-violet-300">Ask us.</a>
        </p>
      </section>

      {/* Before / After */}
      <section className="bg-gray-900 border-y border-white/5 py-16">
        <div className="max-w-5xl mx-auto px-5">
          <div className="text-center mb-10">
            <p className="text-xs font-bold tracking-widest text-gray-500 uppercase mb-4">The difference</p>
            <h2 className="text-xl md:text-2xl font-black text-white">Before IntakeAI vs. After</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-red-950/30 border border-red-900/30 rounded-2xl p-6">
              <p className="text-xs font-bold text-red-400 uppercase tracking-widest mb-4">Before</p>
              <ul className="space-y-3">
                {[
                  'Calls go to voicemail after hours',
                  'Attorney picks up the phone blind',
                  'Intake quality depends on who answers',
                  'Evidence reviewed during the consultation',
                  'No urgency scoring — every lead treated the same',
                  'Firm-specific rules exist only in people\'s heads',
                ].map(item => (
                  <li key={item} className="flex items-start gap-2 text-sm text-gray-400">
                    <span className="text-red-400 mt-0.5 flex-shrink-0">✗</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-green-950/30 border border-green-900/30 rounded-2xl p-6">
              <p className="text-xs font-bold text-green-400 uppercase tracking-widest mb-4">After</p>
              <ul className="space-y-3">
                {[
                  'Every call answered instantly, 24/7',
                  'Attorney gets full reasoning before they call back',
                  'Consistent AI intake quality every single time',
                  'Evidence examined and flagged before consultation',
                  'Leads ranked by urgency and retention probability',
                  'Firm rules encoded — AI enforces them automatically',
                ].map(item => (
                  <li key={item} className="flex items-start gap-2 text-sm text-gray-300">
                    <span className="text-green-400 mt-0.5 flex-shrink-0">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-5">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-4">See every feature in action</h2>
          <p className="text-gray-400 mb-8 text-sm">Talk to Max right now. Ask about a car accident case and watch the reasoning engine work.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
              className="inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors shadow-lg shadow-violet-900/50 cursor-pointer">
              Try Live Demo <ChevronRight size={18} />
            </button>
            <a href="/pricing"
               className="inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              See Pricing <ChevronRight size={18} />
            </a>
          </div>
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
