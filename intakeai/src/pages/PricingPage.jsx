import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';

const FAQS = [
  {
    q: 'How much does Brantvale automation cost?',
    a: 'Every business is different â€” the cost depends on what we automate, how many workflows, which tools we connect, and the size of your operation. That\'s why we start with a free consultation. We\'ll scope your needs and give you a custom quote with no surprises.',
  },
  {
    q: 'Is there a setup fee?',
    a: 'Sometimes, sometimes not â€” it depends on the complexity of what we\'re building. Simple automations can go live quickly with no upfront cost. Custom integrations or complex multi-step workflows may have a one-time setup fee. We\'ll tell you exactly what to expect before you commit to anything.',
  },
  {
    q: 'Do I have to sign a long contract?',
    a: 'No long-term contracts required. We prefer to earn your business every month. Most clients stay because the automations save them real time and money â€” not because they\'re locked in.',
  },
  {
    q: 'What if I\'m not sure what I need automated?',
    a: "That's exactly what the free consultation is for. Tell us how your business runs â€” what takes too long, where you're losing leads, what you wish happened automatically. We'll identify the highest-value automations for your specific situation and show you a clear plan.",
  },
  {
    q: 'How fast can you get it running?',
    a: 'Simple automations â€” like missed-call follow-up or appointment reminders â€” can go live in one to two business days. More complex builds, like full CRM integrations or multi-step workflows, are scoped with you so you know the timeline before we start.',
  },
  {
    q: 'Will it work with the software I already use?',
    a: 'Yes. We integrate with Microsoft 365, Google Workspace, QuickBooks, Square, Stripe, Salesforce, HubSpot, GoHighLevel, Twilio, Gmail, Outlook, Google Calendar, Zapier, Make, and thousands more. If you use it, we can almost certainly connect to it.',
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-800 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-white/5 transition-colors">
        <span className="font-semibold text-white text-sm pr-4">{q}</span>
        <ChevronDown size={15} className={`text-gray-500 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-6 pb-5 text-sm text-gray-400 leading-relaxed border-t border-gray-800 pt-4">{a}</div>}
    </div>
  );
}

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/pricing" />

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-2xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Pricing</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Custom Pricing.<br />No Guesswork.
          </h1>
          <p className="text-gray-400 text-lg mb-8 leading-relaxed">
            Every automation we build is tailored to your business. We don't sell packages â€” we scope your exact needs and give you a quote that reflects what you actually get.
          </p>
          <a href="mailto:sales@brantvale.com"
             className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/20">
            Book Your Free Consultation â†’
          </a>
          <p className="mt-4 text-sm text-gray-600">
            Or call us: <a href="tel:+15126768893" className="text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
          </p>
        </div>
      </section>

      {/* What you get */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3 text-center">What's Included</p>
          <h2 className="text-3xl font-black text-center mb-10">Every client gets all of this</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { icon: 'ðŸ“ž', title: 'Free Consultation', body: 'We talk through your business, your pain points, and exactly what we\'d automate. No pitch â€” just a clear plan.' },
              { icon: 'ðŸ”§', title: 'Custom Build', body: 'We build automations designed around your exact workflows, tools, and customers. Nothing off-the-shelf.' },
              { icon: 'ðŸ”Œ', title: 'Full Integration', body: 'We connect your existing software â€” CRM, calendar, phone, email, billing â€” so everything works together.' },
              { icon: 'ðŸ“Š', title: 'Ongoing Support', body: 'We monitor your automations, fix anything that breaks, and keep improving them. You\'re never left on your own.' },
              { icon: 'âš¡', title: 'Fast Launch', body: 'Most automations go live within 1â€“2 business days. Complex builds are scoped with a clear timeline before we start.' },
              { icon: 'ðŸ”„', title: 'No Lock-In', body: 'Month-to-month. No long-term contracts. We earn your business every month by delivering real results.' },
            ].map(({ icon, title, body }) => (
              <div key={title} className="bg-gray-950 border border-white/5 rounded-2xl p-6 flex gap-4">
                <div className="text-2xl flex-shrink-0 mt-0.5">{icon}</div>
                <div>
                  <h3 className="font-bold text-white mb-1">{title}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How pricing works */}
      <section className="px-5 py-16">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">How It Works</p>
          <h2 className="text-3xl font-black mb-10">Three steps to a custom quote</h2>
          <div className="grid sm:grid-cols-3 gap-6 text-left">
            {[
              { n: '1', title: 'Tell Us About Your Business', body: "Book a free call or send us an email. Tell us what you do, how many people you have, what's taking too long, and where you're losing money." },
              { n: '2', title: 'We Scope Your Automations', body: "We map out exactly what we'd automate, what tools we'd connect, and how long it would take. You get a clear proposal â€” no hidden costs." },
              { n: '3', title: 'We Build and Launch', body: "Once you say go, we build, test, and launch. Most clients see the automation running within days, not weeks." },
            ].map(({ n, title, body }) => (
              <div key={n} className="bg-gray-900 border border-white/5 rounded-2xl p-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center font-black text-white mb-4">{n}</div>
                <h3 className="font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What drives cost */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3 text-center">What Affects Your Price</p>
          <h2 className="text-3xl font-black text-center mb-10">Honest factors that shape your quote</h2>
          <div className="space-y-3">
            {[
              { label: 'Number of automations', detail: 'One missed-call follow-up is simple. A full intake + CRM + calendar + billing system is more involved â€” and worth more.' },
              { label: 'Integrations required', detail: 'Connecting to tools you already use takes work. More connections = more setup time, but also more value.' },
              { label: 'Volume of activity', detail: 'A solo shop with 10 calls a week has different needs than a 20-person team handling 200 leads a month.' },
              { label: 'Ongoing management', detail: 'Some clients want us to monitor and improve automations every month. Others just need a one-time build. Both work.' },
            ].map(({ label, detail }) => (
              <div key={label} className="bg-gray-950 border border-white/5 rounded-xl p-5 flex gap-4">
                <div className="text-cyan-400 font-black mt-0.5 flex-shrink-0">âœ“</div>
                <div>
                  <p className="font-bold text-white text-sm">{label}</p>
                  <p className="text-sm text-gray-400 mt-1 leading-relaxed">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 max-w-3xl mx-auto px-5">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-2">Common questions</h2>
        </div>
        <div className="space-y-2">
          {FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center bg-gray-900 border-t border-white/5">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">Ready to see what your quote looks like?</h2>
          <p className="text-gray-400 mb-8">Free consultation. No obligation. No tech knowledge needed.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="mailto:sales@brantvale.com"
               className="px-8 py-4 font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors">
              Email Us â†’
            </a>
            <a href="tel:+15126768893"
               className="px-8 py-4 font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              Call (512) 676-8893
            </a>
          </div>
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
