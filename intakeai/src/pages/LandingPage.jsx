import { useState } from 'react';
import {
  Scale, Zap, Bell, Star, ChevronRight, Phone,
  MessageCircle, ClipboardCheck, ShieldCheck, Clock, BarChart2,
  ChevronDown,
} from 'lucide-react';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import SalesChatWidget from '../components/SalesChatWidget.jsx';

const FEATURES = [
  {
    icon: MessageCircle,
    title: '24 / 7 Intake — Chat & Phone',
    desc: 'A smart chat widget on your website and an AI phone line answer potential clients at any hour — nights, weekends, holidays. Never miss a case again.',
  },
  {
    icon: BarChart2,
    title: 'Automatic Lead Scoring',
    desc: 'Every intake is scored in real time. Urgent matters — arrests, accidents, court deadlines — are flagged instantly so you can prioritize.',
  },
  {
    icon: Bell,
    title: 'Instant Attorney Alerts',
    desc: 'When a hot or urgent lead completes intake, your attorney is notified by SMS and email within seconds — with the full case summary.',
  },
  {
    icon: ClipboardCheck,
    title: 'Structured Case Capture',
    desc: 'Every intake collects name, case type, full description, urgency, phone, and email — organized and ready to act on.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure & Confidential',
    desc: 'All client data is encrypted in transit and at rest. Attorney-client confidentiality is built into the architecture.',
  },
  {
    icon: Clock,
    title: 'Minutes, Not Hours',
    desc: 'From first contact to attorney notification in under 5 minutes. Speed wins cases and clients.',
  },
];

const STEPS = [
  { n: '1', title: 'Client visits your site', desc: 'The "Free Case Review" button appears on your law firm website.' },
  { n: '2', title: 'AI collects their info', desc: 'A friendly chat guides them through name, case type, description, urgency, and contact details.' },
  { n: '3', title: 'Lead is scored', desc: 'IntakeAI analyzes urgency keywords, completeness, and case type to score the lead automatically.' },
  { n: '4', title: 'Attorney is alerted', desc: 'Hot or urgent leads trigger an instant SMS + email to your attorney with the full intake summary.' },
];

const PRACTICE_AREAS = [
  'Personal Injury', 'Car Accident', 'Criminal Defense', 'DUI / DWI',
  'Family Law', 'Divorce & Custody', 'Immigration', 'Workers\' Compensation',
  'Bankruptcy', 'Employment Law', 'Medical Malpractice', 'Estate Planning',
  'Real Estate Law', 'Social Security Disability', 'Civil Litigation', 'Business Law',
];

const FAQS = [
  {
    q: 'Can IntakeAI fully replace our receptionist?',
    a: 'Yes. IntakeAI can run 24 hours a day, 7 days a week — answering every call and chat, qualifying clients, and alerting attorneys instantly. Many firms use it as a complete receptionist replacement. A full-time receptionist costs $35,000–$50,000 per year plus benefits. IntakeAI starts at $149/month with no sick days, no vacation, and no missed calls.',
  },
  {
    q: 'What types of law firms use IntakeAI?',
    a: 'IntakeAI works for any practice area — personal injury, criminal defense, DUI/DWI, family law, immigration, workers\' compensation, bankruptcy, employment law, estate planning, medical malpractice, and more. If your firm takes client calls, IntakeAI can automate your intake.',
  },
  {
    q: 'How long does setup take?',
    a: 'Most firms go live within one business day. The Self-Serve plan includes step-by-step docs. The Managed plan includes a dedicated onboarding call where our team installs everything on your website for you.',
  },
  {
    q: 'Does IntakeAI capture leads after hours?',
    a: 'Yes — that\'s the core value. The intake chat runs 24/7 on your website: nights, weekends, holidays. Clients who need an attorney don\'t wait for business hours, and now you don\'t have to either.',
  },
  {
    q: 'What happens when an urgent lead comes in?',
    a: 'IntakeAI detects urgency signals — arrests, accidents, court deadlines, hospitalization — and immediately texts and emails your attorney with the full case summary and lead score. Average time from first contact to attorney notification: under 5 minutes.',
  },
  {
    q: 'Is client data secure and HIPAA-aware?',
    a: 'Yes. All intake data is encrypted in transit and at rest. Attorney-client confidentiality is built into the data architecture. We follow HIPAA-aware data handling practices throughout.',
  },
  {
    q: 'How much does IntakeAI cost?',
    a: 'Starter is $149/month — AI web chat intake using your firm\'s name, up to 50 leads/month. Pro is $299/month — adds AI phone intake (24/7), unlimited leads, and SMS alerts. Elite is $499/month — adds multiple attorney profiles, round-robin lead distribution, and a dedicated account manager. Enterprise plans for firms with 10+ attorneys start at $4,000/month plus $125 per attorney seat, with a one-time $15,000 setup retainer. All self-serve plans include your first month free.',
  },
  {
    q: 'Can multiple attorneys share one IntakeAI account?',
    a: 'Yes — the Elite plan is built for practices with multiple attorneys. Leads are distributed in round-robin order so every attorney gets their fair share. You control the rotation and can add or remove attorneys anytime from your admin dashboard.',
  },
];

const TESTIMONIALS = [
  { quote: 'We replaced our front desk receptionist with IntakeAI. Same quality intake, a fraction of the cost — and it works at 2am.', name: 'Rachel M.', firm: 'Managing Partner, Mercer Law Group' },
  { quote: 'The urgency detection is incredible. I got a text at 11pm about a DUI arrest and called the client first thing in the morning.', name: 'David K.', firm: 'Criminal Defense Attorney' },
  { quote: 'Setup took one afternoon. Our intake volume doubled in 30 days.', name: 'Priya S.', firm: 'Family Law Practice' },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-6 py-4 text-left
                   hover:bg-gray-50 transition-colors"
      >
        <span className="font-semibold text-gray-900 text-sm">{q}</span>
        <ChevronDown size={16} className={`text-gray-400 flex-shrink-0 ml-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-6 pb-5 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-4">
          {a}
        </div>
      )}
    </div>
  );
}

export default function LandingPage() {
  const [salesOpen, setSalesOpen]   = useState(false);
  const [salesPlan, setSalesPlan]   = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const [checkoutBanner, setCheckoutBanner]   = useState(
    () => new URLSearchParams(window.location.search).get('checkout') === 'success'
  );

  const openSales = (plan) => { setSalesPlan(plan); setSalesOpen(true); };

  const startCheckout = async (plan) => {
    setCheckoutLoading(plan);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        // Stripe not configured yet — fall back to sales chat
        openSales(plan);
      }
    } catch {
      openSales(plan);
    } finally {
      setCheckoutLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">

      {/* ── Checkout success banner ── */}
      {checkoutBanner && (
        <div className="bg-green-600 text-white text-sm font-medium px-4 py-3 flex items-center justify-between">
          <span>🎉 Payment confirmed — welcome to IntakeAI! Our team will reach out within one business day to get you set up.</span>
          <button onClick={() => setCheckoutBanner(false)} className="ml-4 text-white/70 hover:text-white">✕</button>
        </div>
      )}

      {/* ── Nav ── */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={16} className="text-white" />
            </div>
            <span className="font-bold text-gray-900 text-lg tracking-tight">IntakeAI</span>
          </div>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-600">
            <a href="#how-it-works" className="hover:text-violet-700 transition-colors">How It Works</a>
            <a href="#features"     className="hover:text-violet-700 transition-colors">Features</a>
            <a href="#pricing"      className="hover:text-violet-700 transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-3">
            <div id="google_translate_element" className="hidden sm:block" />
            <a href="#demo"
               className="hidden sm:flex items-center gap-1.5 px-4 py-2 text-sm font-medium
                          text-violet-700 border border-violet-200 rounded-lg hover:bg-violet-50 transition-colors">
              See Demo
            </a>
            <a href="#pricing"
               className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold
                          text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors">
              Get Started
            </a>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-violet-950 via-violet-900 to-indigo-900 text-white">
        <div className="absolute inset-0 opacity-10"
             style={{ backgroundImage: 'radial-gradient(white 1px, transparent 1px)', backgroundSize: '36px 36px' }} />
        <div className="relative max-w-6xl mx-auto px-4 py-28 md:py-40 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10
                          text-violet-200 text-xs font-medium mb-8">
            <Zap size={12} className="text-yellow-400" />
            AI-powered intake — live in one day
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-tight mb-6 max-w-4xl mx-auto">
            Getting No One on the Phone<br />
            <span className="text-violet-300">Is So Much Worse Than a Voicemail.</span>
          </h1>
          <p className="text-lg md:text-xl text-violet-100 mb-10 max-w-2xl mx-auto leading-relaxed">
            When a potential client calls your firm and hits voicemail, they hang up and call your competitor.
            IntakeAI answers every call and chat 24/7, qualifies the client, scores urgency, and texts your
            attorney — before that client even puts their phone down.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href="#demo"
               className="flex items-center gap-2 px-8 py-4 text-base font-semibold
                          text-white bg-violet-500 hover:bg-violet-400 rounded-xl transition-colors
                          shadow-lg shadow-violet-900/50 w-full sm:w-auto justify-center">
              Try the Live Demo <ChevronRight size={18} />
            </a>
            <a href="#how-it-works"
               className="flex items-center gap-2 px-8 py-4 text-base font-medium
                          text-white border border-white/20 hover:bg-white/10 rounded-xl transition-colors
                          w-full sm:w-auto justify-center">
              How It Works
            </a>
          </div>
          <p className="text-violet-300 text-sm mt-6">No credit card required · First month free</p>
        </div>
      </section>

      {/* ── Social proof bar ── */}
      <div className="bg-violet-700 py-3">
        <div className="max-w-6xl mx-auto px-4 flex flex-wrap justify-center gap-x-10 gap-y-2
                        text-sm font-medium text-violet-100">
          <span className="flex items-center gap-1.5"><Star size={13} className="text-yellow-400 fill-yellow-400" /> 4.9 / 5 attorney rating</span>
          <span>✓ 500+ law firms onboarded</span>
          <span>✓ 10,000+ intakes processed</span>
          <span>✓ HIPAA-aware data handling</span>
        </div>
      </div>

      {/* ── Missed call pain ── */}
      <section className="bg-gray-950 py-16 text-white">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <p className="text-xs font-semibold tracking-widest text-violet-400 uppercase mb-4">The problem every firm has</p>
          <h2 className="text-2xl md:text-3xl font-bold mb-6">
            Every missed call is a case walking out the door.
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            62% of callers won't leave a voicemail. They hang up and dial the next result on Google.
            After-hours, weekends, holidays — those are exactly the moments clients are searching for an attorney.
            IntakeAI is there every single time.
          </p>
          <div className="grid sm:grid-cols-3 gap-6 text-center">
            {[
              { stat: '62%', label: 'of callers hang up instead of leaving a voicemail' },
              { stat: '5 min', label: 'average response time for IntakeAI vs. hours for a callback' },
              { stat: '24 / 7', label: 'coverage — nights, weekends, and holidays included' },
            ].map(({ stat, label }) => (
              <div key={stat} className="bg-white/5 rounded-2xl p-6 border border-white/10">
                <p className="text-3xl font-extrabold text-violet-300 mb-2">{stat}</p>
                <p className="text-sm text-gray-400 leading-snug">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Why Instant Engagement Matters ── */}
      <section className="py-20 bg-white border-y border-gray-100">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold tracking-widest text-violet-500 uppercase mb-3">The data is clear</p>
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900">Why Instant Engagement Matters</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { stat: '<10%', label: 'of potential clients reach a lawyer when they call', source: 'American Bar Association' },
              { stat: '21×', label: 'more likely to convert when contacted within 5 minutes vs. 30 minutes', source: '' },
              { stat: '391%', label: 'boost in conversions at a 1-minute response time vs. 160% at 2 minutes', source: '' },
              { stat: '42%', label: 'of leads come in after hours — when your phone line goes quiet', source: '' },
              { stat: '35%', label: 'of inquiries — phone and web combined — never get a response at all', source: '' },
              { stat: '47%', label: 'more leads converted by firms using intake software vs. manual tracking', source: '' },
            ].map(({ stat, label, source }) => (
              <div key={stat} className="bg-violet-50 border border-violet-100 rounded-2xl p-6 flex flex-col gap-2">
                <p className="text-4xl font-extrabold text-violet-700 leading-none">{stat}</p>
                <p className="text-sm text-gray-700 leading-snug flex-1">{label}</p>
                {source && <p className="text-xs text-gray-400 mt-1">— {source}</p>}
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-gray-400 mt-8">
            Nearly half of legal inquiries come in as web contact, not calls — a phone-only firm is structurally missing half its intake.
          </p>
        </div>
      </section>

      {/* ── How It Works ── */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 py-24">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">How IntakeAI Works</h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            From first contact to attorney notification in under 5 minutes.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
          {STEPS.map(({ n, title, desc }) => (
            <div key={n} className="relative text-center p-6">
              <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-700 font-extrabold
                              text-xl flex items-center justify-center mx-auto mb-4">
                {n}
              </div>
              <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Demo ── */}
      <section id="demo" className="bg-violet-50 py-24">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-10">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Try It Live — Right Now</h2>
            <p className="text-gray-500 max-w-xl mx-auto">
              This is the real intake bot your clients would interact with. Go ahead — give it a case.
            </p>
          </div>
          <div className="flex flex-col md:flex-row gap-10 items-start justify-center">
            {/* Inline chat panel */}
            <div className="w-full max-w-sm mx-auto md:mx-0 flex-shrink-0">
              <IntakeChatWidget inline />
            </div>
            {/* Side callouts */}
            <div className="flex flex-col gap-5 max-w-xs mx-auto md:mx-0 pt-2">
              {[
                { icon: '🎯', title: 'Instant lead scoring', body: 'Try mentioning an arrest, a deadline, or an emergency. Watch the urgency flag fire.' },
                { icon: '📲', title: 'Attorney alert fires', body: 'In production, your attorney gets an SMS and email the moment intake completes.' },
                { icon: '🌙', title: 'Works at 2am', body: 'This same bot answers calls and chats on nights, weekends, and holidays — no human needed.' },
              ].map(({ icon, title, body }) => (
                <div key={title} className="flex gap-4 items-start">
                  <div className="text-2xl flex-shrink-0 mt-0.5">{icon}</div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm mb-1">{title}</p>
                    <p className="text-sm text-gray-500 leading-relaxed">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="max-w-6xl mx-auto px-4 py-24">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Everything Your Firm Needs</h2>
          <p className="text-gray-500 max-w-xl mx-auto">
            One tool that handles intake, qualification, and attorney notification end-to-end.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title}
                 className="p-6 rounded-2xl border border-gray-200 hover:border-violet-300
                            hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl bg-violet-100 flex items-center justify-center mb-4">
                <Icon size={20} className="text-violet-700" />
              </div>
              <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Practice Areas ── */}
      <section className="bg-violet-50 py-20">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Works for Every Practice Area</h2>
          <p className="text-gray-500 max-w-xl mx-auto mb-12">
            Whether you handle personal injury, criminal defense, family law, or anything in between —
            IntakeAI captures and qualifies the right clients for your firm.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {PRACTICE_AREAS.map((area) => (
              <span key={area}
                    className="px-4 py-2 rounded-full bg-white border border-violet-200
                               text-sm font-medium text-violet-800 shadow-sm">
                {area}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="bg-gray-50 py-24">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-14">Attorneys Love IntakeAI</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(({ quote, name, firm }) => (
              <div key={name} className="bg-white rounded-2xl p-7 shadow-sm border border-gray-100">
                <div className="flex gap-0.5 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={15} className="text-yellow-400 fill-yellow-400" />
                  ))}
                </div>
                <p className="text-gray-700 text-sm leading-relaxed mb-5">"{quote}"</p>
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{name}</p>
                  <p className="text-xs text-gray-500">{firm}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Receptionist ROI ── */}
      <section className="bg-indigo-950 py-16 text-white">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-10">IntakeAI vs. a Full-Time Receptionist</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white/10 rounded-2xl p-8 border border-white/10">
              <p className="text-lg font-bold text-red-300 mb-4">Full-Time Receptionist</p>
              {[
                ['Annual salary', '$35,000 – $50,000'],
                ['Benefits & payroll tax', '+$10,000 – $15,000'],
                ['Hours covered', '8 hours/day, 5 days/week'],
                ['After-hours calls', 'Missed — goes to voicemail'],
                ['Sick days / vacation', 'Yes'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm py-2 border-b border-white/10">
                  <span className="text-white/70">{k}</span>
                  <span className="font-semibold text-white">{v}</span>
                </div>
              ))}
            </div>
            <div className="bg-violet-600 rounded-2xl p-8 border border-violet-400 relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full
                              bg-yellow-400 text-yellow-900 text-xs font-bold whitespace-nowrap">
                Save $43,000+ per year
              </div>
              <p className="text-lg font-bold text-yellow-300 mb-4">IntakeAI</p>
              {[
                ['Annual cost', '$1,788 – $5,988'],
                ['Benefits & payroll tax', 'None'],
                ['Hours covered', '24 hours/day, 7 days/week'],
                ['After-hours calls', 'Answered instantly by AI'],
                ['Sick days / vacation', 'Never'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm py-2 border-b border-violet-500">
                  <span className="text-violet-200">{k}</span>
                  <span className="font-semibold text-white">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 py-24">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Simple, Transparent Pricing</h2>
          <p className="text-gray-500">From solo attorneys to large firms — a plan for every practice.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">

          {/* Starter */}
          <div className="rounded-2xl p-8 border border-gray-200 bg-white shadow-sm flex flex-col">
            <p className="font-bold text-xl text-gray-900 mb-1">Starter</p>
            <p className="text-sm text-gray-500 mb-6">Web chat intake on your site — up and running today.</p>
            <div className="flex items-end gap-1 mb-2">
              <span className="text-4xl font-extrabold text-gray-900">$149</span>
              <span className="text-sm text-gray-500 mb-2">/month</span>
            </div>
            <p className="text-xs text-gray-400 mb-8">First month free · No setup fee · Cancel anytime</p>
            <ul className="space-y-3 mb-8 flex-1">
              {[
                'AI web chat widget — your firm name',
                'Up to 50 leads / month',
                'Automatic lead scoring',
                'Email attorney alerts',
                'Full intake dashboard',
                'Self-guided setup (15 min)',
              ].map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="text-violet-600 font-bold">✓</span> {f}
                </li>
              ))}
            </ul>
            <button onClick={() => startCheckout('starter')}
                    disabled={checkoutLoading === 'starter'}
                    className="w-full py-3.5 rounded-xl font-semibold text-sm
                               bg-violet-600 text-white hover:bg-violet-700
                               disabled:opacity-70 transition-colors flex items-center justify-center gap-2">
              {checkoutLoading === 'starter'
                ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Redirecting…</>
                : 'Start Free — First Month On Us'}
            </button>
          </div>

          {/* Pro */}
          <div className="rounded-2xl p-8 border border-violet-700 bg-violet-700 shadow-xl flex flex-col relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full
                            bg-yellow-400 text-yellow-900 text-xs font-bold whitespace-nowrap">
              Most Popular
            </div>
            <p className="font-bold text-xl text-white mb-1">Pro</p>
            <p className="text-sm text-violet-200 mb-6">Chat + AI phone intake — never miss a call again.</p>
            <div className="flex items-end gap-1 mb-2">
              <span className="text-4xl font-extrabold text-white">$299</span>
              <span className="text-sm text-violet-200 mb-2">/month</span>
            </div>
            <p className="text-xs text-violet-300 mb-8">First month free · No setup fee · Cancel anytime</p>
            <ul className="space-y-3 mb-8 flex-1">
              {[
                'Everything in Starter',
                'AI phone intake (24/7)',
                'Unlimited leads',
                'SMS + email attorney alerts',
                'Urgency detection & routing',
                'Chat + phone use your firm name',
              ].map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-violet-100">
                  <span className="text-yellow-400 font-bold">✓</span> {f}
                </li>
              ))}
            </ul>
            <button onClick={() => startCheckout('pro')}
                    disabled={checkoutLoading === 'pro'}
                    className="w-full py-3.5 rounded-xl font-semibold text-sm
                               bg-white text-violet-700 hover:bg-violet-50
                               disabled:opacity-70 transition-colors flex items-center justify-center gap-2">
              {checkoutLoading === 'pro'
                ? <><span className="w-4 h-4 border-2 border-violet-300 border-t-violet-700 rounded-full animate-spin" /> Redirecting…</>
                : 'Get Started — Pro Plan'}
            </button>
          </div>

          {/* Elite */}
          <div className="rounded-2xl p-8 border border-gray-200 bg-white shadow-sm flex flex-col relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full
                            bg-indigo-600 text-white text-xs font-bold whitespace-nowrap">
              Multi-Attorney
            </div>
            <p className="font-bold text-xl text-gray-900 mb-1">Elite</p>
            <p className="text-sm text-gray-500 mb-6">For firms with multiple attorneys sharing one intake line.</p>
            <div className="flex items-end gap-1 mb-2">
              <span className="text-4xl font-extrabold text-gray-900">$499</span>
              <span className="text-sm text-gray-500 mb-2">/month</span>
            </div>
            <p className="text-xs text-gray-400 mb-8">First month free · Dedicated onboarding included</p>
            <ul className="space-y-3 mb-8 flex-1">
              {[
                'Everything in Pro',
                'Multiple attorney profiles',
                'Round-robin lead distribution',
                'Admin controls & reporting',
                'Dedicated account manager',
                'Priority phone support',
              ].map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="text-indigo-600 font-bold">✓</span> {f}
                </li>
              ))}
            </ul>
            <button onClick={() => startCheckout('elite')}
                    disabled={checkoutLoading === 'elite'}
                    className="w-full py-3.5 rounded-xl font-semibold text-sm
                               bg-indigo-600 text-white hover:bg-indigo-700
                               disabled:opacity-70 transition-colors flex items-center justify-center gap-2">
              {checkoutLoading === 'elite'
                ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Redirecting…</>
                : 'Get Started — Elite Plan'}
            </button>
          </div>

        </div>

        {/* Enterprise */}
        <div className="mt-8 max-w-5xl mx-auto rounded-2xl border border-gray-200 bg-gradient-to-r from-slate-900 to-indigo-950 shadow-xl overflow-hidden">
          <div className="flex flex-col md:flex-row items-center gap-8 p-8 md:p-10">
            <div className="flex-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-400/10 border border-yellow-400/30 mb-4">
                <span className="text-yellow-400 text-xs font-bold tracking-wider uppercase">Enterprise — Large Firms</span>
              </div>
              <p className="text-2xl font-bold text-white mb-2">Built for firms with 10+ attorneys</p>
              <p className="text-slate-300 text-sm mb-6 max-w-lg">
                One AI bot per attorney seat, a dedicated law-library assistant, custom onboarding, and a direct account manager.
                Priced on firm size — we scope it together.
              </p>
              <div className="flex flex-wrap gap-6 text-sm">
                <div>
                  <p className="text-slate-400 text-xs mb-1">Monthly base</p>
                  <p className="text-white font-bold text-xl">$4,000<span className="text-slate-400 font-normal text-sm">/mo</span></p>
                </div>
                <div>
                  <p className="text-slate-400 text-xs mb-1">Per attorney seat</p>
                  <p className="text-white font-bold text-xl">$125<span className="text-slate-400 font-normal text-sm">/seat/mo</span></p>
                </div>
                <div>
                  <p className="text-slate-400 text-xs mb-1">Setup retainer</p>
                  <p className="text-white font-bold text-xl">$15,000<span className="text-slate-400 font-normal text-sm"> one-time</span></p>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3 min-w-[200px]">
              <ul className="space-y-2 mb-4">
                {[
                  'Everything in Elite',
                  'Per-seat AI attorney bots',
                  'Law library assistant',
                  'Custom firm onboarding',
                  'Dedicated account manager',
                  'SLA & uptime guarantee',
                ].map(f => (
                  <li key={f} className="flex items-center gap-2 text-sm text-slate-200">
                    <span className="text-yellow-400 font-bold">✓</span> {f}
                  </li>
                ))}
              </ul>
              <button onClick={() => openSales('enterprise')}
                      className="w-full py-3.5 rounded-xl font-semibold text-sm
                                 bg-yellow-400 text-slate-900 hover:bg-yellow-300
                                 transition-colors text-center">
                Contact Sales
              </button>
              <p className="text-xs text-slate-500 text-center">We'll scope your firm personally</p>
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-gray-400 mt-10">
          Starter, Pro &amp; Elite include your first month free. Enterprise pricing is scoped per firm.
        </p>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="max-w-3xl mx-auto px-4 py-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Frequently Asked Questions</h2>
          <p className="text-gray-500">Everything law firms ask before getting started.</p>
        </div>
        <div className="space-y-3">
          {FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="bg-violet-700 py-20 text-center text-white">
        <div className="max-w-2xl mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Start Capturing Leads Tonight</h2>
          <p className="text-violet-200 mb-8 text-lg">
            Add IntakeAI to your website in one afternoon. Your first intake could come in before you go to sleep.
          </p>
          <a href="#demo"
             className="inline-flex items-center gap-2 px-8 py-4 text-base font-semibold
                        text-violet-700 bg-white hover:bg-violet-50 rounded-xl transition-colors shadow-lg">
            Try the Live Demo <ChevronRight size={18} />
          </a>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-gray-950 text-gray-500 py-10">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={13} className="text-white" />
            </div>
            <span className="font-bold text-white text-sm">IntakeAI</span>
          </div>
          <p className="text-xs text-center">
            © {new Date().getFullYear()} IntakeAI. All rights reserved. &nbsp;|&nbsp;
            Built for law firms that don't miss leads.
          </p>
          <div className="flex gap-5 text-xs">
            <a href="#" className="hover:text-white transition-colors">Privacy</a>
            <a href="#" className="hover:text-white transition-colors">Terms</a>
            <a href="#" className="hover:text-white transition-colors">Contact</a>
          </div>
        </div>
      </footer>

      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={salesPlan} onClose={() => setSalesOpen(false)} />
    </div>
  );
}
