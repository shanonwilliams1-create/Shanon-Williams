import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

const FEATURES = [
  {
    icon: 'ðŸ“ž',
    category: 'Never Miss a Call',
    title: 'AI Phone Answering â€” 24/7',
    desc: 'Your phone gets answered every time, day or night, weekends and holidays. The AI qualifies the caller, gathers information, books appointments, and alerts you instantly â€” all without you picking up.',
    accent: '#06b6d4',
  },
  {
    icon: 'ðŸŽ¯',
    category: 'Capture Every Lead',
    title: 'Instant Lead Capture and Follow-Up',
    desc: 'When someone reaches out â€” by phone, web form, text, or social media â€” the AI responds immediately, captures their information, and starts a follow-up sequence. No leads slip through the cracks at 2am.',
    accent: '#7c3aed',
  },
  {
    icon: 'ðŸ“…',
    category: 'Fill Your Calendar',
    title: 'Automatic Appointment Scheduling',
    desc: 'Customers book directly into your calendar without back-and-forth. The AI checks availability, confirms appointments, sends reminders, and fills cancellations automatically.',
    accent: '#059669',
  },
  {
    icon: 'ðŸ”„',
    category: 'Stay Top of Mind',
    title: 'Automated Follow-Up Sequences',
    desc: "After every quote, appointment, or inquiry, the AI follows up at the right time with the right message. Customers who went quiet get re-engaged. Estimates that weren't accepted get a second chance.",
    accent: '#d97706',
  },
  {
    icon: 'ðŸ“„',
    category: 'Kill the Paper Chase',
    title: 'Document Collection and Forms',
    desc: 'The AI requests the documents and information you need, chases down missing items, and confirms when everything is received. No more following up on paperwork by hand.',
    accent: '#06b6d4',
  },
  {
    icon: 'ðŸ’³',
    category: 'Get Paid Faster',
    title: 'Invoice and Payment Reminders',
    desc: 'Invoices go out automatically. Reminders fire when payment is overdue. The AI handles the awkward follow-up so you don\'t have to. Integrates with QuickBooks, Square, Stripe, and more.',
    accent: '#10b981',
  },
  {
    icon: 'â­',
    category: 'Build Your Reputation',
    title: 'Automatic Review Requests',
    desc: 'After every completed job or appointment, the AI reaches out and asks for a review â€” at the right moment, with the right message. More reviews, more trust, more business.',
    accent: '#f59e0b',
  },
  {
    icon: 'ðŸ”—',
    category: 'Connect Everything',
    title: 'CRM and Software Integration',
    desc: 'Every lead, booking, and interaction flows into your CRM automatically. No manual data entry. Works with Salesforce, HubSpot, GoHighLevel, and thousands of other tools through Zapier, Make, and direct API.',
    accent: '#7c3aed',
  },
  {
    icon: 'ðŸ“±',
    category: 'Reach Customers Anywhere',
    title: 'SMS, Email, and Voice Campaigns',
    desc: 'Send targeted messages to past customers, re-engage leads who went cold, announce promotions, and run seasonal campaigns â€” all automated, all personalized, none of it manual.',
    accent: '#06b6d4',
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/features" />

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">What We Do</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Everything Running.<br />
            <span className="text-cyan-400">Without You Doing It.</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">
            These are the automations we build for businesses across every industry. Mix and match what applies to you â€” we scope it together in your free consultation.
          </p>
        </div>
      </section>

      {/* Feature cards */}
      <section className="px-5 pb-20">
        <div className="max-w-6xl mx-auto space-y-4">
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
      </section>

      {/* What we connect to */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5 text-center">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">Integrations</p>
          <h2 className="text-3xl font-black mb-3">Works With What You Already Use</h2>
          <p className="text-gray-400 mb-10">No switching tools. No new logins. We connect to what you already have.</p>
          <div className="flex flex-wrap gap-3 justify-center">
            {['Microsoft 365','Google Workspace','QuickBooks','Square','Stripe','Salesforce','HubSpot','GoHighLevel','Twilio','Gmail','Outlook','Google Calendar','Zapier','Make','+ Thousands More'].map(name => (
              <div key={name} className="px-4 py-2 bg-gray-950 border border-white/5 rounded-lg text-sm font-semibold text-gray-400">{name}</div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">See what we'd automate for your business</h2>
          <p className="text-gray-400 mb-8">Free consultation. We'll map out the highest-value automations for your specific situation.</p>
          <a href="/pricing"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
            Book a Free Consultation â†’
          </a>
        </div>
        <div className="max-w-6xl mx-auto px-5">
          <PagePrevNext current="/features" />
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
