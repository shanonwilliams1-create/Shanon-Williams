import { useState, useEffect } from 'react';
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
    title: '24 / 7 Intake — AI Web Bot & Phone',
    desc: 'An AI bot lives on your website and has real conversations with potential clients — asking the right questions, qualifying cases, and capturing contact info. A separate AI phone line handles calls the same way. Both run 24/7 with no human needed.',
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
    a: 'Yes — that\'s the core value. The intake chat and AI phone line run 24/7: nights, weekends, holidays. Clients who need an attorney don\'t wait for business hours, and now you don\'t have to either. For truly urgent matters — a DUI arrest at midnight, a domestic situation — Max flags the lead as high-urgency and fires a red-alert SMS directly to the attorney\'s cell so they can decide whether to call back immediately. You set your own threshold; most things queue for morning, but nothing that can\'t wait gets dropped.',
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
    a: 'Starter is $149/month — includes Rachel AI phone intake (English & Spanish), appointment booking, an intake form for your website, and up to 50 leads/month. Your firm manages the system; IntakeAI support is available by phone and programming changes are billed at our hourly rate. Pro is $299/month — adds full IntakeAI management, unlimited leads, and bilingual intake. Elite is $499/month — adds smart routing for up to 5 attorneys. Enterprise pricing is custom — contact us for a quote. All self-serve plans include a free first month.',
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
  const [plans, setPlans] = useState([]);

  useEffect(() => {
    fetch('/api/plans').then(r => r.json()).then(setPlans).catch(() => {});
  }, []);

  const openSales = (plan) => { setSalesPlan(plan); setSalesOpen(true); };

  const startCheckout = async (plan) => {
    setCheckoutLoading(plan);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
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
            <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
               className="hidden sm:flex items-center gap-1.5 px-4 py-2 text-sm font-medium
                          text-violet-700 border border-violet-200 rounded-lg hover:bg-violet-50 transition-colors cursor-pointer">
              See Demo
            </button>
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
            <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
               className="flex items-center gap-2 px-8 py-4 text-base font-semibold
                          text-white bg-violet-500 hover:bg-violet-400 rounded-xl transition-colors
                          shadow-lg shadow-violet-900/50 w-full sm:w-auto justify-center cursor-pointer">
              Try the Live Demo <ChevronRight size={18} />
            </button>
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

      {/* ── Forgotten Callers ── */}
      <section className="bg-gray-950 py-20 text-white border-t border-white/5">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold tracking-widest text-red-400 uppercase mb-4">What happens to callers who don't get answered</p>
            <h2 className="text-2xl md:text-3xl font-bold mb-4">Thousands of clients are forgotten every day.</h2>
            <p className="text-gray-400 max-w-2xl mx-auto leading-relaxed">
              A caller who can't reach your firm doesn't wait. They move on — and most never come back.
              Here's the data law firms don't want to see.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12">
            {[
              { stat: '85%', label: "of callers who can't reach a firm won't try again", note: 'They call the next attorney instead' },
              { stat: '27%', label: 'of law firm calls go unanswered on any given day', note: 'Source: Clio Legal Trends Report' },
              { stat: '35%', label: 'of all legal inquiries — phone and web — never get any response', note: 'Ghost leads with zero follow-up' },
              { stat: '$150K+', label: 'estimated annual revenue lost per firm from missed calls', note: 'Based on avg. case value × missed volume' },
            ].map(({ stat, label, note }) => (
              <div key={stat} className="bg-red-950/40 border border-red-800/30 rounded-2xl p-6 text-center">
                <p className="text-3xl font-extrabold text-red-400 mb-2">{stat}</p>
                <p className="text-sm text-gray-300 leading-snug mb-2">{label}</p>
                <p className="text-xs text-gray-500 italic">{note}</p>
              </div>
            ))}
          </div>
          {/* The caller journey when nobody answers */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
            <p className="text-sm font-semibold text-gray-300 text-center mb-7 uppercase tracking-wide">What a forgotten caller does next</p>
            <div className="flex flex-wrap justify-center gap-0">
              {[
                { icon: '📱', step: 'Calls your firm', sub: 'after seeing your Google ad' },
                { icon: '🔇', step: 'Gets voicemail', sub: 'or no answer at all' },
                { icon: '❌', step: 'Doesn\'t leave a message', sub: '62% hang up immediately' },
                { icon: '🔍', step: 'Goes back to Google', sub: 'and calls your competitor' },
                { icon: '🤝', step: 'Hires someone else', sub: 'usually within 30 minutes' },
              ].map(({ icon, step, sub }, i) => (
                <div key={step} className="flex items-center">
                  <div className="text-center px-4 py-2 w-32">
                    <div className="text-2xl mb-2">{icon}</div>
                    <p className="text-xs font-semibold text-white">{step}</p>
                    <p className="text-xs text-gray-500 mt-1">{sub}</p>
                  </div>
                  {i < 4 && <div className="text-gray-600 text-lg flex-shrink-0">→</div>}
                </div>
              ))}
            </div>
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

      {/* ── IntakeAI Impact ── */}
      <section className="bg-violet-950 py-24 text-white">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-14">
            <p className="text-xs font-semibold tracking-widest text-violet-300 uppercase mb-4">Real results, by the numbers</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4">What IntakeAI Does for Your Firm</h2>
            <p className="text-violet-300 max-w-2xl mx-auto">
              Firms that switch to automated AI intake don't just stop missing calls — they fundamentally change how many cases they win.
            </p>
          </div>

          {/* Before / After comparison */}
          <div className="grid md:grid-cols-2 gap-6 mb-14">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
              <p className="text-base font-bold text-red-300 mb-6 flex items-center gap-2">
                <span className="text-xl">😓</span> Without IntakeAI
              </p>
              <div className="space-y-4">
                {[
                  ['Call answer rate', '~73% (1 in 4 missed)'],
                  ['After-hours coverage', 'Voicemail or nothing'],
                  ['Response time', '8+ hours average callback'],
                  ['Leads lost to no follow-up', '35% of all inquiries'],
                  ['Annual missed revenue', '$150,000+'],
                  ['Weekend / holiday intake', 'None'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between text-sm border-b border-white/10 pb-3">
                    <span className="text-gray-400">{k}</span>
                    <span className="font-semibold text-red-300">{v}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-violet-700/60 border border-violet-400/40 rounded-2xl p-8 relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full
                              bg-yellow-400 text-yellow-900 text-xs font-bold whitespace-nowrap">
                The IntakeAI difference
              </div>
              <p className="text-base font-bold text-yellow-300 mb-6 flex items-center gap-2">
                <span className="text-xl">🚀</span> With IntakeAI
              </p>
              <div className="space-y-4">
                {[
                  ['Call answer rate', '100% — every call answered'],
                  ['After-hours coverage', '24 / 7 including holidays'],
                  ['Response time', 'Under 5 minutes to attorney'],
                  ['Leads lost to no follow-up', 'Near zero — all logged'],
                  ['Annual savings vs. receptionist', '$43,000+'],
                  ['Weekend / holiday intake', 'Full AI intake, no gap'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between text-sm border-b border-violet-500/50 pb-3">
                    <span className="text-violet-200">{k}</span>
                    <span className="font-semibold text-yellow-300">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Impact stat cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { stat: '47%', label: 'more leads converted by firms using automated intake vs. manual tracking', icon: '📈' },
              { stat: '21×', label: 'more likely to close a case when the client is contacted within 5 minutes', icon: '⚡' },
              { stat: '0', label: 'missed calls — every inbound call and chat is captured and logged', icon: '📞' },
              { stat: '30 days', label: 'typical time for firms to see measurable intake volume increase after setup', icon: '📅' },
            ].map(({ stat, label, icon }) => (
              <div key={stat} className="bg-white/5 border border-violet-400/20 rounded-2xl p-6 text-center">
                <div className="text-2xl mb-3">{icon}</div>
                <p className="text-3xl font-extrabold text-violet-200 mb-2">{stat}</p>
                <p className="text-xs text-violet-300 leading-snug">{label}</p>
              </div>
            ))}
          </div>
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

        {/* Standard tiers (non-enterprise) */}
        {(() => {
          const standard = plans.filter(p => p.badge_style !== 'dark');
          const cols = standard.length <= 3 ? standard.length : 3;
          return (
            <div className={`grid gap-6 max-w-5xl mx-auto`}
                 style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {standard.map(plan => {
                const hl = plan.highlight;
                return (
                  <div key={plan.key}
                       className={`rounded-2xl p-8 flex flex-col relative shadow-sm
                         ${hl ? 'border-violet-700 bg-violet-700 shadow-xl' : 'border border-gray-200 bg-white'}`}>
                    {plan.badge && (
                      <div className={`absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-bold whitespace-nowrap
                        ${plan.badge_style === 'yellow'
                          ? 'bg-yellow-400 text-yellow-900'
                          : plan.badge_style === 'gray'
                          ? 'bg-gray-100 text-gray-700 border border-gray-300'
                          : 'bg-indigo-600 text-white'}`}>
                        {plan.badge}
                      </div>
                    )}
                    <p className={`font-bold text-xl mb-1 ${hl ? 'text-white' : 'text-gray-900'}`}>{plan.name}</p>
                    <p className={`text-sm mb-6 ${hl ? 'text-violet-200' : 'text-gray-500'}`}>{plan.tagline}</p>
                    <div className="flex items-end gap-1 mb-2">
                      <span className={`text-4xl font-extrabold ${hl ? 'text-white' : 'text-gray-900'}`}>
                        ${plan.price?.toLocaleString()}
                      </span>
                      <span className={`text-sm mb-2 ${hl ? 'text-violet-200' : 'text-gray-500'}`}>/{plan.interval}</span>
                    </div>
                    {plan.retainer ? (
                      <p className={`text-xs mb-8 ${hl ? 'text-violet-300' : 'text-gray-400'}`}>
                        ${plan.retainer.toLocaleString()} one-time retainer · {plan.trial_days > 0 ? 'First month free · ' : ''}Cancel anytime
                      </p>
                    ) : (
                      <p className={`text-xs mb-8 ${hl ? 'text-violet-300' : 'text-gray-400'}`}>
                        {plan.trial_days > 0 ? 'First month free · ' : ''}No retainer · Cancel anytime
                      </p>
                    )}
                    <ul className="space-y-3 mb-8 flex-1">
                      {plan.features?.map(f => (
                        <li key={f} className={`flex items-center gap-2 text-sm ${hl ? 'text-violet-100' : 'text-gray-600'}`}>
                          <span className={`font-bold ${hl ? 'text-yellow-400' : 'text-violet-600'}`}>✓</span> {f}
                        </li>
                      ))}
                    </ul>

                    {plan.responsibility_notice && (
                      <div className="mb-6 rounded-xl bg-amber-50 border border-amber-200 p-4">
                        <p className="text-xs font-bold text-amber-800 uppercase tracking-wide mb-2">Self-Serve — Important to Know</p>
                        <ul className="space-y-1.5">
                          {plan.responsibility_notice.map((line, i) => (
                            <li key={i} className="text-xs text-amber-800 leading-snug flex gap-2">
                              <span className="mt-0.5 flex-shrink-0">•</span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="text-xs text-amber-700 mt-2 font-medium">
                          Need full management? <a href="/onboarding?plan=pro" className="underline font-semibold">Upgrade to Pro →</a>
                        </p>
                      </div>
                    )}

                    <button
                      onClick={() => plan.contact_sales ? openSales(plan.key) : startCheckout(plan.key)}
                      disabled={checkoutLoading === plan.key}
                      className={`w-full py-3.5 rounded-xl font-semibold text-sm disabled:opacity-70
                        transition-colors flex items-center justify-center gap-2
                        ${hl
                          ? 'bg-white text-violet-700 hover:bg-violet-50'
                          : 'bg-violet-600 text-white hover:bg-violet-700'}`}>
                      {checkoutLoading === plan.key
                        ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Redirecting…</>
                        : plan.cta}
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Enterprise / dark tiers — wide card layout */}
        {plans.filter(p => p.badge_style === 'dark').map(plan => (
          <div key={plan.key} className="mt-8 max-w-5xl mx-auto rounded-2xl border border-gray-200 bg-gradient-to-r from-slate-900 to-indigo-950 shadow-xl overflow-hidden">
            <div className="flex flex-col md:flex-row items-center gap-8 p-8 md:p-10">
              <div className="flex-1">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-400/10 border border-yellow-400/30 mb-4">
                  <span className="text-yellow-400 text-xs font-bold tracking-wider uppercase">{plan.badge} — {plan.name}</span>
                </div>
                <p className="text-2xl font-bold text-white mb-2">{plan.tagline}</p>
                {plan.description && (
                  <p className="text-slate-300 text-sm leading-relaxed mb-2">{plan.description}</p>
                )}
                {plan.price ? (
                  <div className="flex flex-wrap gap-6 text-sm mt-4">
                    <div>
                      <p className="text-slate-400 text-xs mb-1">Monthly base</p>
                      <p className="text-white font-bold text-xl">${plan.price?.toLocaleString()}<span className="text-slate-400 font-normal text-sm">/mo</span></p>
                    </div>
                    {plan.seat_price && (
                      <div>
                        <p className="text-slate-400 text-xs mb-1">Per attorney seat</p>
                        <p className="text-white font-bold text-xl">${plan.seat_price}<span className="text-slate-400 font-normal text-sm">/seat/mo</span></p>
                      </div>
                    )}
                    {plan.retainer && (
                      <div>
                        <p className="text-slate-400 text-xs mb-1">Setup retainer</p>
                        <p className="text-white font-bold text-xl">${plan.retainer?.toLocaleString()}<span className="text-slate-400 font-normal text-sm"> one-time</span></p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-yellow-400/10 border border-yellow-400/30">
                      <span className="text-yellow-300 font-bold text-sm">Enterprise</span>
                      <span className="text-slate-300 text-sm">— Custom Pricing</span>
                    </div>
                    <p className="text-slate-400 text-xs mt-2">Pricing is tailored to your firm's size and needs. Contact us for a quote.</p>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-3 min-w-[200px]">
                <ul className="space-y-2 mb-4">
                  {plan.features?.map(f => (
                    <li key={f} className="flex items-center gap-2 text-sm text-slate-200">
                      <span className="text-yellow-400 font-bold">✓</span> {f}
                    </li>
                  ))}
                </ul>
                {plan.features_footer && (
                  <p className="text-xs text-slate-400 mb-3 leading-snug">{plan.features_footer}</p>
                )}
                <button onClick={() => openSales(plan.key)}
                        className="w-full py-3.5 rounded-xl font-semibold text-sm bg-yellow-400 text-slate-900 hover:bg-yellow-300 transition-colors">
                  {plan.cta}
                </button>
                {plan.sales_email && (
                  <p className="text-xs text-slate-400 text-center mt-2">
                    Contact us at: <a href={`mailto:${plan.sales_email}`} className="text-yellow-400 hover:text-yellow-300">{plan.sales_email}</a>
                  </p>
                )}
              </div>
            </div>
            {plan.storage_notice && (
              <div className="border-t border-white/10 px-8 md:px-10 py-5 bg-white/5">
                <p className="text-xs font-bold text-yellow-400/80 uppercase tracking-wide mb-2">Storage &amp; Data — Enterprise Terms</p>
                <ul className="space-y-1.5">
                  {plan.storage_notice.map((line, i) => (
                    <li key={i} className="text-xs text-slate-400 leading-snug flex gap-2">
                      <span className="mt-0.5 flex-shrink-0 text-yellow-400/60">•</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}

        <p className="text-center text-sm text-gray-400 mt-10">
          Self-serve plans include your first month free. Enterprise pricing is scoped per firm.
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
          <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
             className="inline-flex items-center gap-2 px-8 py-4 text-base font-semibold
                        text-violet-700 bg-white hover:bg-violet-50 rounded-xl transition-colors shadow-lg cursor-pointer">
            Try the Live Demo <ChevronRight size={18} />
          </button>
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
          <div className="flex gap-5 text-xs items-center flex-wrap justify-center">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@myintakeai.com" className="hover:text-white transition-colors">hello@myintakeai.com</a>
            <a href="/privacy" className="hover:text-white transition-colors">Privacy</a>
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
          </div>
        </div>
      </footer>

      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={salesPlan} onClose={() => setSalesOpen(false)} />
    </div>
  );
}
