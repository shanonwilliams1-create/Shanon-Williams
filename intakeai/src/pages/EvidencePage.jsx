import { Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
export default function EvidencePage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans flex flex-col">
      <PageNav current="/evidence" />

      <main className="flex-1 flex flex-col justify-center max-w-6xl mx-auto w-full px-5 py-8 md:py-12">
        <div className="grid md:grid-cols-2 gap-10 items-center">

          {/* Left: explanation */}
          <div>
            <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">Built for PI, criminal defense &amp; property cases</p>
            <h1 className="text-3xl md:text-4xl font-black text-white mb-5 leading-tight">
              Upload a Photo.<br />Get a Forensic Report.
            </h1>
            <p className="text-gray-300 leading-relaxed mb-6 text-sm md:text-base">
              Attorneys upload photos or video frames directly to a lead — a dashcam image, accident scene
              photo, security screenshot, or property damage shot.
              The AI produces a structured forensic report in seconds.
            </p>
            <div className="space-y-3 mb-8">
              {[
                { color: '#22c55e', label: 'Found',                 desc: 'Every item, condition, and marking clearly visible' },
                { color: '#f59e0b', label: 'Missing / Not Visible', desc: 'Items you\'d expect in this evidence that aren\'t there' },
                { color: '#ef4444', label: 'Flagged for Attorney',  desc: 'Inconsistencies and anomalies that change the case' },
                { color: '#6b7280', label: 'Quality Issues',        desc: 'Anything that could hurt evidentiary value in court' },
              ].map(({ color, label, desc }) => (
                <div key={label} className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5" style={{ background: color }} />
                  <div>
                    <span className="text-sm font-bold" style={{ color }}>{label}</span>
                    <span className="text-xs text-gray-400"> — {desc}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <a href="/features" className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
                <ChevronLeft size={15} /> All Features
              </a>
              <a href="/demo" className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
                Try Live Demo <ChevronRight size={15} />
              </a>
            </div>
          </div>

          {/* Right: evidence report mockup */}
          <div className="bg-gray-950 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-2">
              <Eye size={14} className="text-cyan-400" />
              <span className="text-xs font-bold text-white">Evidence Examination</span>
              <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full font-bold"
                    style={{ background: '#22c55e22', color: '#22c55e', border: '1px solid #22c55e44' }}>Strong</span>
              <span className="text-[10px] text-gray-500">91% conf</span>
            </div>
            <div className="p-4 space-y-4 text-xs">
              <p className="text-gray-300 leading-relaxed italic">
                "Vehicle impact at approximately 40–50 mph. Primary damage concentrated on driver-side front quarter panel. Tire marks consistent with emergency braking visible on asphalt."
              </p>
              <div>
                <p className="text-[10px] font-black text-green-500 uppercase tracking-wide mb-1.5">Found</p>
                <ul className="space-y-1">
                  {[
                    'Front-end collision damage, driver side',
                    'Deployed airbag visible through windshield',
                    'License plate: partial TX 7K•-•••',
                    'Skid marks: ~38 ft measured against lane markings',
                    'Timestamp: 2026-03-14 23:17 (security cam overlay)',
                  ].map(f => (
                    <li key={f} className="flex gap-1.5 text-gray-300"><span className="text-green-500 flex-shrink-0">✓</span>{f}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[10px] font-black text-amber-500 uppercase tracking-wide mb-1.5">Missing / Not Visible</p>
                <ul className="space-y-1">
                  {[
                    'Opposing vehicle not in frame',
                    'Point of impact on roadway not captured',
                    'Traffic signal state at time of collision',
                  ].map(m => (
                    <li key={m} className="flex gap-1.5 text-amber-200/70"><span className="flex-shrink-0">⚠</span>{m}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[10px] font-black text-red-500 uppercase tracking-wide mb-1.5">Flagged</p>
                <ul className="space-y-1">
                  {[
                    'Airbag deployed suggests 25+ mph impact — inconsistent with reported "slow-speed accident"',
                    "Fresh paint transfer on bumper doesn't match reported vehicle color",
                  ].map(f => (
                    <li key={f} className="flex gap-1.5 text-red-300"><span className="flex-shrink-0">🚩</span>{f}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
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
