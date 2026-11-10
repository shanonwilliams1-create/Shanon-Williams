import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

const PRODUCTS = [
  {
    name: 'BrantVale Phone System',
    tagline: 'AI Phone Answering & Business Automation',
    description: 'Your phone answered 24/7 by AI. Calls handled, leads captured, appointments booked, and customers followed up with — automatically, every time.',
    icon: '📞',
    href: '/phone-system',
    features: ['AI Phone Answering', 'Lead Capture & Follow-Up', 'Appointment Scheduling', 'SMS & Email Campaigns', 'CRM Integration', 'Invoice Reminders', 'Review Requests', 'Document Collection'],
    cta: 'View Phone System →',
  },
];

export default function BrantValeSoftwarePage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Nav */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center gap-3">
          <a href="/" className="text-xs text-gray-500 hover:text-white transition-colors flex items-center gap-1">
            ← BrantVale
          </a>
          <span className="text-gray-700 text-xs">/</span>
          <div className="flex items-center gap-2 flex-1">
            <div className="w-7 h-7 rounded-lg bg-cyan-600 flex items-center justify-center text-white font-black text-xs">SW</div>
            <span className="font-extrabold text-white text-base tracking-tight">BrantVale Software</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="tel:+15126768893" className="hidden sm:block text-sm text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:sales@myintakeai.com"
               className="px-4 py-2 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors">
              Contact Us
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">BrantVale Software</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Software Built to<br />
            <span className="text-cyan-400">Run Your Business</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">
            Custom AI-powered tools that automate the work you do every day — so you can focus on growing your business.
          </p>
        </div>
      </section>

      {/* Products Grid */}
      <section className="max-w-5xl mx-auto px-5 pb-20">
        <div className="grid md:grid-cols-2 gap-6">
          {PRODUCTS.map(({ name, tagline, description, icon, href, features, cta }) => (
            <div key={name}
                 className="bg-gray-900 border border-cyan-800/30 rounded-2xl overflow-hidden flex flex-col">
              <div className="h-1 w-full bg-gradient-to-r from-cyan-500 to-violet-600" />
              <div className="p-8 flex-1 flex flex-col">
                <div className="text-4xl mb-4">{icon}</div>
                <h2 className="text-xl font-black text-white mb-2">{name}</h2>
                <p className="text-sm font-semibold text-cyan-400 mb-4">{tagline}</p>
                <p className="text-sm text-gray-400 leading-relaxed mb-6 flex-1">{description}</p>
                <div className="flex flex-wrap gap-2 mb-8">
                  {features.map(f => (
                    <span key={f} className="px-2.5 py-1 rounded-full text-xs font-medium text-cyan-300 bg-cyan-950/60 border border-cyan-800/40">{f}</span>
                  ))}
                </div>
                <a href={href}
                   className="w-full py-3.5 rounded-xl text-sm font-bold text-center bg-cyan-400 hover:bg-cyan-300 text-gray-950 transition-colors">
                  {cta}
                </a>
              </div>
            </div>
          ))}

          {/* Future software placeholder */}
          <div className="bg-gray-900/40 border border-white/5 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center">
            <div className="text-4xl mb-4 opacity-20">➕</div>
            <h3 className="text-lg font-bold text-gray-500 mb-2">More Products Coming</h3>
            <p className="text-sm text-gray-600 leading-relaxed max-w-xs">
              New software products are in development. Contact us to find out what's coming next or to request a custom build.
            </p>
            <a href="mailto:sales@myintakeai.com"
               className="mt-6 px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-400 border border-gray-700 hover:border-gray-500 hover:text-white transition-colors">
              Contact Us
            </a>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-16 text-center bg-gray-900 border-t border-white/5">
        <div className="max-w-xl mx-auto">
          <h2 className="text-2xl font-black mb-3">Ready to automate your business?</h2>
          <p className="text-gray-400 mb-6 text-sm">Free consultation. We'll show you exactly what we'd automate and what it saves you.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="mailto:sales@myintakeai.com"
               className="px-7 py-3.5 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors text-sm">
              Book Free Consultation →
            </a>
            <a href="tel:+15126768893"
               className="px-7 py-3.5 font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors text-sm">
              Call (512) 676-8893
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <a href="/" className="font-bold text-white text-sm hover:text-cyan-400 transition-colors">← BrantVale Home</a>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} BrantVale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:sales@myintakeai.com" className="hover:text-white transition-colors">sales@myintakeai.com</a>
          </div>
        </div>
      </footer>

      <IntakeChatWidget />
    </div>
  );
}
