import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
const FAQS = [
  {
    q: 'How much does Brantvale cost for my law firm?',
    a: 'Pricing is custom-quoted based on your firm\'s size and needs — call volume, number of attorneys, and practice areas all factor in. We start with a free consultation, scope your firm\'s needs, and give you a specific quote with no surprises.',
  },
  {
    q: 'Is there a setup fee?',
    a: 'Yes. Rachel and Alex aren\'t off-the-shelf — every firm gets a custom build around its specific practice areas, disclosures, and attorney routing, and that setup work has a cost. We\'ll tell you exactly what to expect before you commit to anything.',
  },
  {
    q: 'Do I have to sign a long contract?',
    a: 'No long-term contracts required. We prefer to earn your firm\'s business every month. Most firms stay because they stop missing client calls — not because they\'re locked in.',
  },
  {
    q: 'What if I\'m not sure this fits my practice area?',
    a: "That's exactly what the free consultation is for. Tell us how your firm handles intake today — what's slipping through, where after-hours calls go, what your current answering service gets wrong. We'll show you exactly what Rachel and Alex would capture for your practice area.",
  },
  {
    q: 'How fast can you get it running?',
    a: 'Plan for about a month out. We configure Rachel and Alex around your firm\'s specific practice areas, disclosures, and routing before anything goes live — that\'s not a same-week job if it\'s done right. We\'ll give you a firm timeline once we\'ve scoped your firm\'s needs.',
  },
  {
    q: 'Will it work with the tools my firm already uses?',
    a: 'Yes. Brantvale connects to the phone number, email, and calendar your firm already runs on — Twilio, Gmail, Outlook, Google Calendar — plus Zapier and Make for anything else. No switching software, no new logins.',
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
  useSEO({
    title: 'Law Firm AI Intake Pricing | Brantvale',
    description: 'AI phone and chat intake for law firms, custom-quoted to your firm size and needs. See what\'s included and get a free quote.',
    path: '/pricing',
  });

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
            AI Intake, Custom-Quoted<br />for Your Law Firm
          </h1>
          <p className="text-gray-400 text-lg mb-8 leading-relaxed">
            Every firm's needs are different, so every quote is too. Tell us your call volume, practice areas, and how many attorneys need alerts, and we'll give you a specific number — not a generic price list.
          </p>
          <a href="/contact?subject=Free%20Consultation"
             className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/20">
            Book Your Free Consultation →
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
          <h2 className="text-3xl font-black text-center mb-10">Every quote includes all of this</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { icon: '📞', title: '24/7 Phone Intake', body: 'Rachel answers your firm\'s phone line day and night, qualifies every caller, and captures their case details — no voicemail, ever.' },
              { icon: '💬', title: 'Website Chat Intake', body: 'Alex answers your website chat the moment a visitor reaches out, collects their information, and routes them to the right attorney.' },
              { icon: '📲', title: 'Instant Alert Delivery', body: 'Text and email alerts reach your attorneys the moment intake is complete, with Call, Text, and Claim buttons built in.' },
              { icon: '🇪🇸', title: 'Bilingual — English & Spanish', body: 'Same intake quality in both languages, automatically — no separate setup, no add-on cost.' },
              { icon: '📊', title: 'Call Logging With Timestamps', body: 'Every call is logged with when it came in and when the attorney was alerted — reliable enough to show a client exactly how fast your firm responds.' },
              { icon: '🔧', title: 'Custom Intake Configuration', body: 'Rachel and Alex are configured around your firm\'s exact practice areas, disclosures, and attorney routing. Nothing off-the-shelf.' },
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
              { n: '1', title: 'Tell Us About Your Firm', body: "Book a free call or send us an email. Tell us your practice areas, how many attorneys need alerts, and where after-hours calls are going today." },
              { n: '2', title: 'We Scope Your Intake', body: "We map out exactly how Rachel and Alex would handle your calls and chats, and which practice-area questions they'd ask. You get a clear proposal — no hidden costs." },
              { n: '3', title: 'We Build and Launch', body: "Once you say go, we configure, test, and launch. Onboarding takes about 30 days from start to go-live." },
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
              { label: 'Number of practice areas', detail: 'A single practice area is simple. A firm handling personal injury, family law, and criminal defense needs more tuned intake questions — and more value delivered.' },
              { label: 'Number of attorneys', detail: 'One attorney getting alerts is different from routing leads across a multi-attorney firm with role-based escalation.' },
              { label: 'Call volume', detail: 'A solo practice with 10 calls a week has different needs than a firm handling 200 intake calls a month.' },
              { label: 'Multiple office locations', detail: 'Some firms want intake routed by office and practice area. Others just need one line answered. Both work.' },
            ].map(({ label, detail }) => (
              <div key={label} className="bg-gray-950 border border-white/5 rounded-xl p-5 flex gap-4">
                <div className="text-cyan-400 font-black mt-0.5 flex-shrink-0">✓</div>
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

      <RecoveryCallout note="Recovery is separate from intake pricing. Tell us what you need and we'll follow up." />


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
