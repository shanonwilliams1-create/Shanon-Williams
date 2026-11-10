import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

const FEATURES = [
  {
    icon: '📞',
    category: 'Never Miss a Call',
    title: 'AI Phone Answering — 24/7',
    desc: 'Your phone gets answered every time, day or night, weekends and holidays. The AI qualifies the caller, gathers information, books appointments, and alerts you instantly — all without you picking up.',
    accent: '#06b6d4',
  },
  {
    icon: '🎯',
    category: 'Capture Every Lead',
    title: 'Instant Lead Capture and Follow-Up',
    desc: 'When someone reaches out — by phone, web form, text, or social media — the AI responds immediately, captures their information, and starts a follow-up sequence. No leads slip through the cracks at 2am.',
    accent: '#7c3aed',
  },
  {
    icon: '📅',
    category: 'Fill Your Calendar',
    title: 'Automatic Appointment Scheduling',
    desc: 'Customers book directly into your calendar without back-and-forth. The AI checks availability, confirms appointments, sends reminders, and fills cancellations automatically.',
    accent: '#059669',
  },
  {
    icon: '🔄',
    category: 'Stay Top of Mind',
    title: 'Automated Follow-Up Sequences',
    desc: "After every quote, appointment, or inquiry, the AI follows up at the right time with the right message. Customers who went quiet get re-engaged. Estimates that weren't accepted get a second chance.",
    accent: '#d97706',
  },
  {
    icon: '📄',
    category: 'Kill the Paper Chase',
    title: 'Document Collection and Forms',
    desc: 'The AI requests the documents and information you need, chases down missing items, and confirms when everything is received. No more following up on paperwork by hand.',
    accent: '#06b6d4',
  },
  {
    icon: '💳',
    category: 'Get Paid Faster',
    title: 'Invoice and Payment Reminders',
    desc: "Invoices go out automatically. Reminders fire when payment is overdue. The AI handles the follow-up so you don't have to. Integrates with QuickBooks, Square, Stripe, and more.",
    accent: '#10b981',
  },
  {
    icon: '⭐',
    category: 'Build Your Reputation',
    title: 'Automatic Review Requests',
    desc: 'After every completed job or appointment, the AI reaches out and asks for a review — at the right moment, with the right message. More reviews, more trust, more business.',
    accent: '#f59e0b',
  },
  {
    icon: '🔗',
    category: 'Connect Everything',
    title: 'CRM and Software Integration',
    desc: 'Every lead, booking, and interaction flows into your CRM automatically. No manual data entry. Works with Salesforce, HubSpot, GoHighLevel, and thousands of other tools.',
    accent: '#7c3aed',
  },
  {
    icon: '📱',
    category: 'Reach Customers Anywhere',
    title: 'SMS, Email, and Voice Campaigns',
    desc: 'Send targeted messages to past customers, re-engage cold leads, announce promotions, and run seasonal campaigns — all automated, all personalized, none of it manual.',
    accent: '#06b6d4',
  },
];

const INTEGRATIONS = ['Microsoft 365', 'Google Workspace', 'QuickBooks', 'Square', 'Stripe', 'Salesforce', 'HubSpot', 'GoHighLevel', 'Twilio', 'Gmail', 'Outlook', 'Google Calendar', 'Zapier', 'Make', '+ Thousands More'];

const STEPS = [
  { n: '1', title: 'Free Consultation', body: "We talk about your business, what's taking too long, and where you're losing leads. 30 minutes. No pressure.", color: '#06b6d4' },
  { n: '2', title: 'We Scope Your Automation', body: 'We design a custom phone system built around your exact business — your workflows, your tools, your customers.', color: '#7c3aed' },
  { n: '3', title: 'We Build and Launch', body: "We build it, connect it, test it, and turn it on. You don't touch any code or configuration. Most clients go live in 1–2 days.", color: '#059669' },
  { n: '4', title: 'We Monitor and Improve', body: "We watch it run, fix anything that breaks, and keep making it better. You get results — we do the ongoing work.", color: '#d97706' },
];

export default function PhoneSystemPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Nav */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center gap-3">
          <a href="/" className="text-xs text-gray-500 hover:text-white transition-colors">← BrantVale</a>
          <span className="text-gray-700 text-xs">/</span>
          <a href="/software" className="text-xs text-gray-500 hover:text-white transition-colors">Software</a>
          <span className="text-gray-700 text-xs">/</span>
          <div className="flex items-center gap-2 flex-1">
            <div className="w-7 h-7 rounded-lg bg-cyan-600 flex items-center justify-center text-white font-black text-xs">📞</div>
            <span className="font-extrabold text-white text-base tracking-tight">Phone System</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="tel:+15126768893" className="hidden sm:block text-sm text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:sales@myintakeai.com"
               className="px-4 py-2 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors">
              Free Consultation
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">BrantVale Phone System</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Your Business Running<br />
            <span className="text-cyan-400">Without You Doing It</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed mb-8">
            A complete AI phone and automation system that answers calls, captures leads, schedules appointments, and follows up with customers — 24 hours a day, every day.
          </p>
          <a href="mailto:sales@myintakeai.com"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
            Book a Free Consultation →
          </a>
        </div>
      </section>

      {/* Stats */}
      <div className="border-t border-b border-white/5 bg-gray-900 flex flex-wrap justify-center">
        {[['24/7', 'Always Answering'], ['0', 'Missed Calls'], ['1–2 Days', 'Average Launch Time'], ['$0', 'Cost to Consult']].map(([num, label], i, arr) => (
          <div key={label} className={`flex-1 min-w-[140px] text-center py-6 px-4 ${i < arr.length - 1 ? 'border-r border-white/5' : ''}`}>
            <div className="text-2xl font-black text-cyan-400">{num}</div>
            <div className="text-xs text-gray-500 mt-1">{label}</div>
          </div>
        ))}
      </div>

      {/* Features */}
      <section className="px-5 py-16">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">What's Included</p>
          <h2 className="text-3xl font-black mb-10">Everything in the System</h2>
          <div className="space-y-4">
            {FEATURES.map(({ icon, category, title, desc, accent }) => (
              <div key={title} className="bg-gray-900 border border-white/5 rounded-2xl p-7 flex gap-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 bottom-0 w-1 rounded-l-2xl" style={{ background: accent }} />
                <div className="text-3xl flex-shrink-0 pl-2">{icon}</div>
                <div>
                  <p className="text-xs font-bold tracking-widest uppercase mb-1" style={{ color: accent }}>{category}</p>
                  <h3 className="text-lg font-black text-white mb-2">{title}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3 text-center">How It Works</p>
          <h2 className="text-3xl font-black text-center mb-10">From Conversation to Running System</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map(({ n, title, body, color }) => (
              <div key={n} className="bg-gray-950 border border-white/5 rounded-2xl p-6">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-white mb-4" style={{ background: color }}>{n}</div>
                <h3 className="font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section className="px-5 py-16 text-center">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">Integrations</p>
          <h2 className="text-3xl font-black mb-3">Works With What You Already Use</h2>
          <p className="text-gray-400 mb-10">No switching tools. No new logins. We connect to what you already have.</p>
          <div className="flex flex-wrap gap-3 justify-center">
            {INTEGRATIONS.map(name => (
              <div key={name} className="px-4 py-2 bg-gray-900 border border-white/5 rounded-lg text-sm font-semibold text-gray-400">{name}</div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center bg-gray-900 border-t border-white/5">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">See it for your business</h2>
          <p className="text-gray-400 mb-8">Free consultation. We'll show you exactly what we'd automate and what it would save you. No obligation.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="mailto:sales@myintakeai.com"
               className="px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
              Book Free Consultation →
            </a>
            <a href="tel:+15126768893"
               className="px-8 py-4 font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              Call (512) 676-8893
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <a href="/" className="hover:text-white transition-colors">BrantVale</a>
            <span>/</span>
            <a href="/software" className="hover:text-white transition-colors">Software</a>
            <span>/</span>
            <span className="text-gray-400">Phone System</span>
          </div>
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
