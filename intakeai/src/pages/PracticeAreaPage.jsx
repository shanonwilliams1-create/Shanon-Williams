import { Navigate } from 'react-router-dom';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';
import practiceAreas from '../data/practiceAreas.js';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
export default function PracticeAreaPage({ slug }) {
  const area = practiceAreas[slug];

  useSEO(area ? {
    title: area.title,
    description: area.description,
    path: `/${slug}`,
  } : { title: 'Brantvale', description: '', path: '/' });

  if (!area) return <Navigate to="/" replace />;

  const otherAreas = Object.entries(practiceAreas).filter(([id]) => id !== slug);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current={`/${slug}`} />

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">{area.heroKicker}</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            {area.icon} {area.heroTitle}
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">{area.heroBody}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
            <a href="/demo"
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/30">
              See Rachel & Alex in Action →
            </a>
            <a href="/contact?subject=Free%20Consultation"
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              Book a Free Consultation
            </a>
          </div>
        </div>
      </section>

      {/* Pain point */}
      <section className="px-5 py-14 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">Why This Matters for Law Firms</p>
          <p className="text-gray-300 text-base leading-relaxed">{area.painPoint}</p>
        </div>
      </section>

      {/* What Rachel captures */}
      <section className="px-5 py-16">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-black mb-8 text-center">{area.captureFieldsTitle}</h2>
          <div className="space-y-3">
            {area.captureFields.map((field) => (
              <div key={field} className="bg-gray-900 border border-white/5 rounded-xl p-5 flex gap-4">
                <div className="text-cyan-400 font-black mt-0.5 flex-shrink-0">✓</div>
                <p className="text-sm text-gray-300 leading-relaxed">{field}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why choose Brantvale */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-black mb-6 text-center">{area.whyTitle}</h2>
          <p className="text-gray-300 text-base leading-relaxed text-center">{area.whyBody}</p>
          <div className="grid sm:grid-cols-3 gap-4 mt-10 text-center">
            <div className="bg-gray-950 border border-white/5 rounded-xl p-5">
              <div className="text-2xl mb-2">🌙</div>
              <p className="text-sm font-bold text-white">After-Hours Calls Answered</p>
            </div>
            <div className="bg-gray-950 border border-white/5 rounded-xl p-5">
              <div className="text-2xl mb-2">📲</div>
              <p className="text-sm font-bold text-white">Instant Attorney Alerts</p>
            </div>
            <div className="bg-gray-950 border border-white/5 rounded-xl p-5">
              <div className="text-2xl mb-2">🇪🇸</div>
              <p className="text-sm font-bold text-white">English & Spanish</p>
            </div>
          </div>
        </div>
      </section>

      {/* Other practice areas */}
      <section className="px-5 py-16">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-black mb-6 text-center">AI Intake for Other Practice Areas</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {otherAreas.map(([id, other]) => (
              <a key={id} href={`/${id}`}
                 className="rounded-xl p-4 bg-gray-900 border border-white/5 hover:border-cyan-700 transition-all text-center">
                <div className="text-xl mb-1">{other.icon}</div>
                <div className="text-xs font-bold text-white">{other.name}</div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center bg-gray-900 border-t border-white/5">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">Never Miss a Client Call Again</h2>
          <p className="text-gray-400 mb-8">Free consultation. We'll show you exactly what Brantvale would capture for your {area.name.toLowerCase()} practice.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="/contact?subject=Free%20Consultation"
               className="px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
              Email Us →
            </a>
            <a href="tel:+15126768893"
               className="px-8 py-4 font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              Call (512) 676-8893
            </a>
          </div>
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
