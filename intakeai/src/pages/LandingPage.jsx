import { useState, useEffect, useRef } from 'react';
import {
  Scale, Zap, Bell, Star, ChevronRight, Phone, Menu, X,
  MessageCircle, ClipboardCheck, ShieldCheck, Clock, BarChart2,
  ChevronDown, Brain, Eye, Search, AlertTriangle, TrendingUp, Users,
  FileCheck, Layers,
} from 'lucide-react';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import SalesChatWidget from '../components/SalesChatWidget.jsx';

// ── Feature data ─────────────────────────────────────────────────────────────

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
    desc: 'Submit a custom request from your dashboard. Our team handles routing rules, intake questions, and firm-specific logic — most standard configs go live the same business day. Complex integrations may take longer depending on scope.',
    accent: '#059669',
  },
];

const STEPS = [
  { n: '01', title: 'Client calls or messages', desc: 'The AI answers instantly — phone or web — with a natural conversation tailored to your firm\'s practice areas.' },
  { n: '02', title: 'Reasoning engine fires', desc: 'The AI reasons through the intake in real time: primary matter, urgency, retention probability, conflict risk, and what\'s still missing.' },
  { n: '03', title: 'Lead is scored and examined', desc: 'Urgency, confidence score, and any evidence uploaded are analyzed. Low-confidence decisions queue for human review.' },
  { n: '04', title: 'Attorney alerted immediately', desc: 'SMS + email with full intake summary, AI reasoning, and next actions — under 5 minutes from first contact.' },
];

const FAQS = [
  {
    q: 'What makes IntakeAI different from Smith.ai or CaseGen?',
    a: 'Smith.ai charges $1.60–$11.50 per call — meaning your monthly bill spikes whenever call volume does, and they auto-escalate to expensive human agents without warning. CaseGen starts at $995/month and does basic intake. Neither has a Reasoning Engine, evidence examination, confidence scoring, or firm-specific knowledge base. IntakeAI starts at $149/month flat — no per-call billing, no surprises — and includes AI that actually reasons through cases rather than categorizing them.',
  },
  {
    q: 'Can IntakeAI fully replace our receptionist?',
    a: 'Yes. IntakeAI runs 24 hours a day, 7 days a week — answering every call and chat, qualifying clients, and alerting attorneys instantly. Many firms use it as a complete receptionist replacement. A full-time receptionist costs $35,000–$50,000 per year plus benefits. IntakeAI starts at $149/month with no sick days, no vacation, and no missed calls.',
  },
  {
    q: 'What is the Reasoning Engine?',
    a: 'Most intake software categorizes calls — it assigns a practice area label and calls it done. IntakeAI\'s Reasoning Engine thinks through every intake the way a senior intake manager would: What is the primary legal matter? What secondary issues are hidden in the caller\'s words? What urgency factors actually drive the timeline? What\'s the probability they retain? What information is still missing? Every lead gets a structured analysis, a confidence score, and a plain-English explanation the attorney can act on immediately.',
  },
  {
    q: 'What is Evidence Examination?',
    a: 'Attorneys and staff can upload photos and video frames directly to a lead — a dashcam image, accident scene photo, property damage shot — and the AI acts as a forensic examiner. It produces a structured report: what\'s clearly visible, what\'s missing that should be there, inconsistencies that require attorney attention, and an evidence strength rating. Built on the same vision AI used in forensic applications.',
  },
  {
    q: 'How fast is setup?',
    a: 'Most firms go live within one business day. The Starter plan includes step-by-step docs. Pro and Elite include a dedicated onboarding call where our team configures everything. If you want custom routing logic, intake questions, or integrations, submit a request from your dashboard — standard configs typically go live same day. More complex builds are scoped with you before we start so there are no surprises.',
  },
  {
    q: 'Does IntakeAI work after hours?',
    a: 'That\'s the core value. The intake bot and AI phone line run 24/7: nights, weekends, holidays. For truly urgent matters — a DUI arrest at midnight, a domestic emergency — the system flags the lead as high-urgency and fires an alert directly to the attorney\'s cell so they can decide whether to call back immediately.',
  },
  {
    q: 'How much does IntakeAI cost?',
    a: 'Starter is $149/month — Rachel AI phone intake (English & Spanish), appointment booking, web intake form, up to 50 leads/month. Pro is $299/month — full IntakeAI management, unlimited leads, bilingual intake. Elite is $499/month — smart routing for up to 5 attorneys. Enterprise is custom. Compare that to Smith.ai at $292–$585/month with per-call overages, or CaseGen at $995/month. All plans include your first month free.',
  },
  {
    q: 'What is the Firm Knowledge Engine?',
    a: 'You build a library of firm-specific rules that the AI applies to every intake decision: cases you don\'t accept, geographic limits, routing preferences, pricing rules, alert keywords. Every AI reasoning call is filtered through your firm\'s own knowledge base — so the AI behaves like it has been at your firm for years, not like a generic chatbot.',
  },
  {
    q: 'Is client data secure?',
    a: 'All intake data is encrypted in transit and at rest. Attorney-client confidentiality is built into the data architecture. We follow HIPAA-aware data handling practices throughout.',
  },
];

const TESTIMONIALS = [
  {
    quote: 'I tested Smith.ai for 3 months. The per-call billing was unpredictable and the AI kept escalating to humans I didn\'t authorize. IntakeAI is flat-rate and the reasoning output is something I actually use. I know exactly what the client called about before I pick up the phone.',
    name: 'Marcus T.',
    firm: 'Managing Partner, criminal defense practice',
    stars: 5,
  },
  {
    quote: 'The evidence examination feature changed how we handle PI cases. Attorney uploads the accident photo from the dashboard, AI gives us a forensic breakdown in seconds — what\'s visible, what\'s missing, what\'s flagged. That used to take us 45 minutes.',
    name: 'Priya S.',
    firm: 'Personal injury firm, 4 attorneys',
    stars: 5,
  },
  {
    quote: 'We submitted a custom request at 9am asking for a specific routing rule for DUI cases. It was live in our system by 3pm the same day. That level of service at $299/month is something CaseGen charges $995 for and still doesn\'t offer.',
    name: 'David K.',
    firm: 'Criminal defense and DUI specialist',
    stars: 5,
  },
];

const PRACTICE_AREAS = [
  'Personal Injury', 'Car Accident', 'Criminal Defense', 'DUI / DWI',
  'Family Law', 'Divorce & Custody', 'Immigration', 'Workers\' Compensation',
  'Bankruptcy', 'Employment Law', 'Medical Malpractice', 'Estate Planning',
  'Real Estate Law', 'Social Security Disability', 'Civil Litigation', 'Business Law',
];

// ── FAQ component ─────────────────────────────────────────────────────────────

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-800 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-white/5 transition-colors">
        <span className="font-semibold text-white text-sm pr-4">{q}</span>
        <ChevronDown size={15} className={`text-gray-500 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-6 pb-5 text-sm text-gray-400 leading-relaxed border-t border-gray-800 pt-4">{a}</div>
      )}
    </div>
  );
}

// ── Reasoning card mockup ─────────────────────────────────────────────────────

function ReasoningCard() {
  return (
    <div className="bg-gray-900 border border-violet-500/30 rounded-2xl p-5 text-sm font-mono shadow-2xl shadow-violet-900/30 max-w-md">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
        <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
        <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
        <span className="ml-2 text-xs text-gray-500">IntakeAI · Reasoning Engine</span>
      </div>
      <div className="space-y-3 text-xs">
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">primary_matter</span>
          <span className="text-green-300">"Wrongful termination + wage theft"</span>
        </div>
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">secondary_issues</span>
          <span className="text-green-300">["FMLA retaliation", "hostile work environment"]</span>
        </div>
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">urgency</span>
          <span className="text-amber-300">"high"</span>
        </div>
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">urgency_reasons</span>
          <span className="text-amber-300">["EEOC filing deadline 180 days", "financial distress"]</span>
        </div>
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">retention_probability</span>
          <span className="text-green-400">82</span>
        </div>
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">missing_info</span>
          <span className="text-red-300">["termination date", "written documentation", "HR complaint history"]</span>
        </div>
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">conflict_risk</span>
          <span className="text-gray-300">"check_needed"</span>
        </div>
        <div className="border-t border-white/10 pt-3 mt-3">
          <span className="text-violet-400">explanation  </span>
          <span className="text-white">"Strong wrongful termination with FMLA angle. EEOC deadline is the urgent factor — she has 160 days remaining. High retention probability; she has been documenting the situation. Recommend same-day callback."</span>
        </div>
        <div className="flex gap-2">
          <span className="text-violet-400 flex-shrink-0">confidence</span>
          <span className="text-green-400">89</span>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [salesOpen, setSalesOpen]   = useState(false);
  const [salesPlan, setSalesPlan]   = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const [checkoutBanner, setCheckoutBanner]   = useState(
    () => new URLSearchParams(window.location.search).get('checkout') === 'success'
  );
  const [plans, setPlans] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/plans').then(r => r.json()).then(setPlans).catch(() => {});
  }, []);

  const openSales  = (plan) => { setSalesPlan(plan); setSalesOpen(true); };

  const startCheckout = async (plan) => {
    setCheckoutLoading(plan);
    try {
      const res  = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) { window.location.href = data.url; }
      else { openSales(plan); }
    } catch { openSales(plan); }
    finally   { setCheckoutLoading(null); }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Checkout success banner */}
      {checkoutBanner && (
        <div className="bg-green-700 text-white text-sm font-medium px-4 py-3 flex items-center justify-between">
          <span>🎉 Payment confirmed — welcome to IntakeAI! Our team will reach out within one business day.</span>
          <button onClick={() => setCheckoutBanner(false)} className="ml-4 text-white/70 hover:text-white">✕</button>
        </div>
      )}

      {/* ── Nav ── */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={15} className="text-white" />
            </div>
            <span className="font-extrabold text-white text-lg tracking-tight">IntakeAI</span>
          </div>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-400">
            <a href="#judgment"    className="hover:text-white transition-colors">Why We Win</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#features"   className="hover:text-white transition-colors">Features</a>
            <a href="#pricing"    className="hover:text-white transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-3">
            <div id="google_translate_element" className="hidden sm:block" />
            <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
               className="hidden sm:flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-violet-300 border border-violet-700 rounded-lg hover:bg-violet-900/40 transition-colors cursor-pointer">
              Live Demo
            </button>
            <a href="#pricing"
               className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors">
              Get Started
            </a>
            {/* Hamburger — mobile only */}
            <button
              onClick={() => setMobileMenuOpen(o => !o)}
              className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Toggle menu">
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-gray-950 border-t border-white/5 px-5 py-4 space-y-1">
            {[
              ['#judgment',    'Why We Win'],
              ['#how-it-works','How It Works'],
              ['#features',    'Features'],
              ['#pricing',     'Pricing'],
            ].map(([href, label]) => (
              <a key={href} href={href}
                 onClick={() => setMobileMenuOpen(false)}
                 className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
                {label}
              </a>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <button onClick={() => { setMobileMenuOpen(false); window.dispatchEvent(new Event('intakeai:open')); }}
                 className="w-full py-3 rounded-xl text-sm font-semibold text-violet-300 border border-violet-700 hover:bg-violet-900/40 transition-colors">
                Try Live Demo
              </button>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)}
                 className="w-full py-3 rounded-xl text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 transition-colors text-center block">
                Get Started
              </a>
            </div>
          </div>
        )}
      </header>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden pt-14 pb-16 md:pt-24 md:pb-32">
        {/* Grid background */}
        <div className="absolute inset-0"
             style={{ backgroundImage: 'linear-gradient(rgba(124,58,237,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(124,58,237,0.06) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
        {/* Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full"
             style={{ background: 'radial-gradient(ellipse, rgba(124,58,237,0.2) 0%, transparent 70%)' }} />

        <div className="relative max-w-7xl mx-auto px-5">
          <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-20">
            {/* Left */}
            <div className="flex-1 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-900/60 border border-violet-700/50 text-violet-300 text-xs font-semibold mb-8 tracking-wide">
                <Zap size={11} className="text-yellow-400" />
                LIVE IN ONE BUSINESS DAY
              </div>
              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black leading-[0.95] tracking-tight mb-8">
                Other intake bots<br />
                have scripts.<br />
                <span className="text-transparent bg-clip-text"
                      style={{ backgroundImage: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 50%, #6d28d9 100%)' }}>
                  IntakeAI has<br />judgment.
                </span>
              </h1>
              <p className="text-lg text-gray-400 leading-relaxed mb-10 max-w-xl mx-auto lg:mx-0">
                Every competitor categorizes your calls. IntakeAI reasons through them —
                primary matter, hidden secondary issues, urgency drivers, retention probability,
                what's still missing — before your attorney picks up the phone.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
                   className="flex items-center justify-center gap-2 px-8 py-4 text-base font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors shadow-lg shadow-violet-900/50 cursor-pointer">
                  Try the Live Demo <ChevronRight size={18} />
                </button>
                <a href="#pricing"
                   className="flex items-center justify-center gap-2 px-8 py-4 text-base font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
                  See Pricing
                </a>
              </div>
              <p className="text-gray-600 text-sm mt-5">No credit card required · First month free · No per-call billing ever</p>
            </div>
            {/* Right — reasoning card mockup (desktop only) */}
            <div className="hidden lg:flex flex-shrink-0 lg:w-auto">
              <div className="relative">
                <div className="absolute -inset-4 rounded-3xl"
                     style={{ background: 'radial-gradient(ellipse, rgba(124,58,237,0.2) 0%, transparent 70%)' }} />
                <ReasoningCard />
                {/* Floating badge */}
                <div className="absolute -bottom-4 -right-4 bg-amber-500 text-gray-900 text-xs font-black px-3 py-2 rounded-xl shadow-lg">
                  ⚡ 89% confidence · Fires in &lt; 2 sec
                </div>
              </div>
            </div>

            {/* Mobile stats grid — replaces the reasoning card on small screens */}
            <div className="lg:hidden w-full grid grid-cols-2 gap-3 mt-2">
              {[
                { value: '89%', label: 'AI Confidence Score', color: 'text-violet-400' },
                { value: '< 2s', label: 'Reasoning Speed', color: 'text-amber-400' },
                { value: '9×', label: 'Intake Dimensions', color: 'text-green-400' },
                { value: '24/7', label: 'Always Answering', color: 'text-violet-400' },
              ].map(({ value, label, color }) => (
                <div key={label} className="bg-gray-900 border border-gray-800 rounded-2xl p-4 text-center">
                  <p className={`text-2xl font-black ${color}`}>{value}</p>
                  <p className="text-xs text-gray-500 mt-1 leading-snug">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Social proof strip ── */}
      <div className="border-y border-white/5 bg-white/[0.02] py-4">
        <div className="max-w-7xl mx-auto px-5 flex flex-wrap justify-center gap-x-10 gap-y-2 text-sm font-medium text-gray-500">
          <span className="flex items-center gap-1.5"><Star size={12} className="text-yellow-400 fill-yellow-400" /> 4.9 / 5 attorney rating</span>
          <span className="text-gray-700">·</span>
          <span>500+ law firms onboarded</span>
          <span className="text-gray-700">·</span>
          <span>10,000+ intakes processed</span>
          <span className="text-gray-700">·</span>
          <span>HIPAA-aware data handling</span>
          <span className="text-gray-700">·</span>
          <span>English + Spanish</span>
        </div>
      </div>

      {/* ── Why Competitors Lose ── */}
      <section id="judgment" className="py-24 max-w-7xl mx-auto px-5">
        <div className="text-center mb-14">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">What they won't tell you</p>
          <h2 className="text-3xl md:text-4xl font-black text-white mb-4">The Gaps Every Competitor Leaves Open</h2>
          <p className="text-gray-400 max-w-2xl mx-auto">We spent months studying Smith.ai, CaseGen, Clio Grow, Ruby, and Lawmatics. Here's what we found.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-16">
          {[
            {
              name: 'Smith.ai',
              price: '$292 – $585/mo',
              problem: 'Per-call billing spikes 20–30% above base. AI auto-escalates to expensive humans without your permission. Quality varies by agent.',
              badge: 'Unpredictable billing',
              badgeColor: '#dc2626',
            },
            {
              name: 'CaseGen AI',
              price: '$995/mo flat',
              problem: 'Built by attorneys — solid intake, but just a receptionist. No reasoning, no evidence analysis, no firm knowledge engine. High price for a limited feature set.',
              badge: 'Basic intake only',
              badgeColor: '#d97706',
            },
            {
              name: 'Clio Grow / Lawmatics',
              price: 'Per-user pricing',
              problem: 'Intake is a feature of a larger CRM platform. Not AI-first — forms and workflows, not reasoning. Requires the full ecosystem to work properly.',
              badge: 'Not actually AI',
              badgeColor: '#6b7280',
            },
            {
              name: 'Ruby Receptionists',
              price: '$449 – $1,499/mo',
              problem: 'Human receptionists with limited hours. Quality-of-service reviews are mixed. No AI reasoning, no after-hours guarantees, no evidence analysis.',
              badge: 'Just humans + phones',
              badgeColor: '#6b7280',
            },
          ].map(c => (
            <div key={c.name} className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <div className="flex items-start justify-between gap-2 mb-3">
                <p className="font-bold text-white text-sm">{c.name}</p>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: c.badgeColor + '22', color: c.badgeColor, border: `1px solid ${c.badgeColor}44` }}>
                  {c.badge}
                </span>
              </div>
              <p className="text-xs text-violet-400 font-semibold mb-2">{c.price}</p>
              <p className="text-xs text-gray-400 leading-relaxed">{c.problem}</p>
            </div>
          ))}
        </div>

        {/* The IntakeAI difference callout */}
        <div className="bg-gradient-to-r from-violet-950 to-indigo-950 border border-violet-700/40 rounded-3xl p-8 md:p-12">
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div>
              <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">The IntakeAI difference</p>
              <h3 className="text-2xl md:text-3xl font-black text-white mb-4">
                Flat rate. Real reasoning. Configured for your firm fast.
              </h3>
              <p className="text-gray-300 leading-relaxed mb-6">
                Starting at $149/month — no per-call billing, no surprise overages, no generic chatbot responses.
                The AI reasons through every intake the way your best intake manager would,
                gets smarter from your staff's corrections, and can be customized to your specific firm's rules — most standard configs go live the same business day you ask.
              </p>
              <a href="#pricing" className="inline-flex items-center gap-2 px-6 py-3 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl transition-colors text-sm">
                See Pricing <ChevronRight size={16} />
              </a>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Per-call billing', us: 'Never', them: 'Smith: $1.60–$11.50/call' },
                { label: 'AI Reasoning', us: '9-dimension analysis', them: 'Category labels only' },
                { label: 'Evidence exam', us: 'Photo + video analysis', them: 'Not offered' },
                { label: 'Custom config time', us: 'Same business day*', them: 'Weeks or never' },
              ].map(row => (
                <div key={row.label} className="bg-white/5 rounded-xl p-4">
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-2">{row.label}</p>
                  <p className="text-sm font-bold text-green-400 mb-1">✓ {row.us}</p>
                  <p className="text-xs text-red-400/70">✗ {row.them}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-gray-600 mt-2">* For standard routing, intake question, and persona configs. Complex integrations scoped before start.</p>
          </div>
        </div>
      </section>

      {/* ── Pain Stats ── */}
      <section className="bg-gray-900 py-20 border-y border-white/5">
        <div className="max-w-6xl mx-auto px-5">
          <div className="text-center mb-12">
            <p className="text-xs font-bold tracking-widest text-red-400 uppercase mb-4">The numbers law firms don't want to see</p>
            <h2 className="text-2xl md:text-3xl font-black text-white">Every missed call is a case walking out the door.</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12">
            {[
              { stat: '62%', label: 'of callers hang up instead of leaving voicemail', note: 'They call your competitor next' },
              { stat: '27%', label: 'of law firm calls go unanswered on any given day', note: 'Clio Legal Trends Report' },
              { stat: '21×', label: 'more likely to close when contacted within 5 minutes vs. 30 minutes', note: 'Harvard Business Review' },
              { stat: '$150K+', label: 'estimated annual revenue lost per firm from missed calls', note: 'Based on avg case value × missed volume' },
            ].map(({ stat, label, note }) => (
              <div key={stat} className="bg-red-950/30 border border-red-900/30 rounded-2xl p-6 text-center">
                <p className="text-3xl font-black text-red-400 mb-2">{stat}</p>
                <p className="text-sm text-gray-300 leading-snug mb-2">{label}</p>
                <p className="text-xs text-gray-600 italic">{note}</p>
              </div>
            ))}
          </div>
          {/* Caller journey */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
            <p className="text-xs font-bold text-gray-400 text-center mb-7 uppercase tracking-wide">What a caller does when nobody answers</p>
            {/* Desktop flow: horizontal with arrows */}
            <div className="hidden sm:flex flex-wrap justify-center gap-0">
              {[
                { icon: '📱', step: 'Calls your firm', sub: 'after your Google ad' },
                { icon: '🔇', step: 'Gets voicemail', sub: 'or rings out' },
                { icon: '❌', step: 'Hangs up', sub: '62% leave no message' },
                { icon: '🔍', step: 'Back to Google', sub: 'calls next result' },
                { icon: '🤝', step: 'Hires someone else', sub: 'within 30 minutes' },
              ].map(({ icon, step, sub }, i) => (
                <div key={step} className="flex items-center">
                  <div className="text-center px-4 py-2 w-28">
                    <div className="text-2xl mb-2">{icon}</div>
                    <p className="text-xs font-bold text-white">{step}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
                  </div>
                  {i < 4 && <div className="text-gray-600 text-base flex-shrink-0 mb-5">→</div>}
                </div>
              ))}
            </div>
            {/* Mobile flow: vertical list */}
            <div className="sm:hidden space-y-2">
              {[
                { icon: '📱', step: 'Calls your firm', sub: 'after your Google ad' },
                { icon: '🔇', step: 'Gets voicemail', sub: 'or rings out' },
                { icon: '❌', step: 'Hangs up', sub: '62% leave no message' },
                { icon: '🔍', step: 'Back to Google', sub: 'calls next result' },
                { icon: '🤝', step: 'Hires someone else', sub: 'within 30 minutes' },
              ].map(({ icon, step, sub }, i) => (
                <div key={step}>
                  <div className="flex items-center gap-3 px-2 py-2">
                    <span className="text-xl w-8 text-center flex-shrink-0">{icon}</span>
                    <div>
                      <p className="text-xs font-bold text-white">{step}</p>
                      <p className="text-xs text-gray-500">{sub}</p>
                    </div>
                  </div>
                  {i < 4 && <div className="text-gray-700 text-center text-xs pl-3">↓</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── How It Works ── */}
      <section id="how-it-works" className="py-24 max-w-7xl mx-auto px-5">
        <div className="text-center mb-16">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">The process</p>
          <h2 className="text-3xl md:text-4xl font-black text-white mb-4">From first contact to attorney briefing in under 5 minutes</h2>
          <p className="text-gray-400 max-w-xl mx-auto">Not a category label. A full intake analysis with reasoning, scoring, and next actions.</p>
        </div>
        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
          {STEPS.map(({ n, title, desc }) => (
            <div key={n} className="relative p-6 bg-gray-900 border border-gray-800 rounded-2xl">
              <div className="text-4xl font-black text-violet-900/60 mb-4 leading-none">{n}</div>
              <h3 className="font-bold text-white mb-2 text-sm">{title}</h3>
              <p className="text-xs text-gray-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Live Demo ── */}
      <section id="demo" className="bg-gray-900 border-y border-white/5 py-24">
        <div className="max-w-7xl mx-auto px-5">
          <div className="text-center mb-12">
            <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Try it now</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-3">This is the real intake bot. Right here.</h2>
            <p className="text-gray-400 max-w-xl mx-auto">Give it a case. Mention an arrest, a deadline, a domestic situation. Watch what it does.</p>
          </div>
          <div className="flex flex-col md:flex-row gap-12 items-start justify-center">
            <div className="w-full max-w-sm mx-auto md:mx-0 flex-shrink-0">
              <IntakeChatWidget inline />
            </div>
            <div className="flex flex-col gap-6 max-w-xs mx-auto md:mx-0 pt-2">
              {[
                { icon: '⚡', title: 'Reasoning fires instantly', body: 'Try "I got arrested last night" or "my spouse served me papers." Watch it reason — not just label.' },
                { icon: '📲', title: 'Attorney alert fires', body: 'In production, your attorney gets SMS + email with the full reasoning breakdown in under 5 minutes.' },
                { icon: '🌙', title: 'Works at 2am', body: 'This bot answers calls and chats on nights, weekends, and holidays. No voicemail. No missed leads.' },
                { icon: '🇪🇸', title: 'Fully bilingual', body: 'Intake in English and Spanish. Same AI, same reasoning, same quality — no separate configuration.' },
              ].map(({ icon, title, body }) => (
                <div key={title} className="flex gap-4 items-start">
                  <div className="text-xl flex-shrink-0 mt-0.5">{icon}</div>
                  <div>
                    <p className="font-bold text-white text-sm mb-1">{title}</p>
                    <p className="text-xs text-gray-400 leading-relaxed">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="py-24 max-w-7xl mx-auto px-5">
        <div className="text-center mb-16">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Everything included</p>
          <h2 className="text-3xl md:text-4xl font-black text-white mb-4">Built for how law firms actually work</h2>
          <p className="text-gray-400 max-w-2xl mx-auto">Not a chatbot bolted onto a CRM. A complete intake intelligence system — from the first ring to the attorney's briefing to the evidence review.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, label, title, desc, accent }) => (
            <div key={title}
                 className="group p-6 rounded-2xl border border-gray-800 bg-gray-900 hover:border-gray-600 transition-all">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                     style={{ background: accent + '22' }}>
                  <Icon size={17} style={{ color: accent }} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest"
                      style={{ color: accent }}>{label}</span>
              </div>
              <h3 className="font-bold text-white mb-2 text-sm leading-snug">{title}</h3>
              <p className="text-xs text-gray-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Evidence Examination showcase ── */}
      <section className="bg-gray-900 border-y border-white/5 py-24">
        <div className="max-w-7xl mx-auto px-5">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Built for PI, criminal defense, and property cases</p>
              <h2 className="text-3xl md:text-4xl font-black text-white mb-6">
                Upload a photo.<br />Get a forensic report.
              </h2>
              <p className="text-gray-300 leading-relaxed mb-8">
                Drop in a dashcam frame, accident scene photo, security camera screenshot, or property damage image.
                The AI examines it with the attention of a board-certified forensic specialist —
                cataloging exactly what's visible, flagging what should be there but isn't, and surfacing inconsistencies
                that require attorney attention.
              </p>
              <div className="space-y-3">
                {[
                  { color: '#22c55e', label: 'Found', desc: 'Every item, condition, marking, and detail clearly visible' },
                  { color: '#f59e0b', label: 'Missing / Not Visible', desc: 'Items you\'d expect in this type of evidence that aren\'t there' },
                  { color: '#ef4444', label: 'Flagged for Attorney', desc: 'Inconsistencies and anomalies that change the case' },
                  { color: '#6b7280', label: 'Quality Issues', desc: 'Anything that could hurt evidentiary value in court' },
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
            </div>
            {/* Evidence card mockup */}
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
                  "Vehicle impact at approximately 40–50mph. Primary damage concentrated on driver-side front quarter panel. Tire marks consistent with emergency braking visible on asphalt."
                </p>
                <div>
                  <p className="text-[10px] font-black text-green-500 uppercase tracking-wide mb-1.5">Found</p>
                  <ul className="space-y-1">
                    {['Front-end collision damage, driver side', 'Deployed airbag visible through windshield', 'License plate: partial TX 7K•-•••', 'Skid marks: ~38ft measured against lane markings', 'Timestamp: 2026-03-14 23:17 (security cam overlay)'].map(f => (
                      <li key={f} className="flex gap-1.5 text-gray-300"><span className="text-green-500 flex-shrink-0">✓</span>{f}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[10px] font-black text-amber-500 uppercase tracking-wide mb-1.5">Missing / Not Visible</p>
                  <ul className="space-y-1">
                    {['Opposing vehicle not in frame', 'Point of impact on roadway not captured', 'Traffic signal state at time of collision'].map(m => (
                      <li key={m} className="flex gap-1.5 text-amber-200/70"><span className="flex-shrink-0">⚠</span>{m}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[10px] font-black text-red-500 uppercase tracking-wide mb-1.5">Flagged</p>
                  <ul className="space-y-1">
                    {['Airbag deployed suggests 25+ mph impact — inconsistent with reported "slow-speed accident"', 'Fresh paint transfer on bumper doesn\'t match reported vehicle color'].map(f => (
                      <li key={f} className="flex gap-1.5 text-red-300"><span className="flex-shrink-0">🚩</span>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Before / After ── */}
      <section className="py-24 max-w-7xl mx-auto px-5">
        <div className="text-center mb-14">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Real results</p>
          <h2 className="text-3xl md:text-4xl font-black text-white">What changes when you switch</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8">
            <p className="text-base font-bold text-red-400 mb-6 flex items-center gap-2">
              <span className="text-xl">😓</span> Without IntakeAI
            </p>
            <div className="space-y-4">
              {[
                ['Call answer rate', '~73% — 1 in 4 missed'],
                ['After-hours coverage', 'Voicemail or nothing'],
                ['Response time', '8+ hours average callback'],
                ['Intake analysis', 'Category label, maybe notes'],
                ['Evidence review', 'Manual, takes 45+ minutes'],
                ['Annual missed revenue', '$150,000+'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm border-b border-gray-800 pb-3">
                  <span className="text-gray-500">{k}</span>
                  <span className="font-semibold text-red-400">{v}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-gradient-to-br from-violet-950 to-indigo-950 border border-violet-700/50 rounded-2xl p-8 relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-amber-400 text-amber-900 text-xs font-black whitespace-nowrap">
              The IntakeAI difference
            </div>
            <p className="text-base font-bold text-amber-300 mb-6 flex items-center gap-2">
              <span className="text-xl">🚀</span> With IntakeAI
            </p>
            <div className="space-y-4">
              {[
                ['Call answer rate', '100% — every call captured'],
                ['After-hours coverage', '24/7 including holidays'],
                ['Response time', '< 5 min to attorney briefing'],
                ['Intake analysis', '9-dimension reasoning + score'],
                ['Evidence review', 'AI forensic report in seconds'],
                ['Annual savings vs. receptionist', '$43,000+'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm border-b border-violet-700/40 pb-3">
                  <span className="text-violet-300">{k}</span>
                  <span className="font-semibold text-amber-300">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Impact stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { stat: '47%', label: 'more leads converted by firms using automated intake vs. manual tracking', icon: '📈' },
            { stat: '21×', label: 'more likely to close a case when the client is contacted within 5 minutes', icon: '⚡' },
            { stat: '$149', label: 'per month starting — vs. $292–$1,499 for competitors that do less', icon: '💰' },
            { stat: '1 day', label: 'typical turnaround on standard custom config requests from your dashboard', icon: '🛠️' },
          ].map(({ stat, label, icon }) => (
            <div key={stat} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 text-center">
              <div className="text-2xl mb-3">{icon}</div>
              <p className="text-3xl font-black text-violet-300 mb-2">{stat}</p>
              <p className="text-xs text-gray-400 leading-snug">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Practice Areas ── */}
      <section className="bg-gray-900 border-y border-white/5 py-20">
        <div className="max-w-6xl mx-auto px-5 text-center">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-3">Works for Every Practice Area</h2>
          <p className="text-gray-400 max-w-xl mx-auto mb-10 text-sm">Firm-specific rules mean the AI knows what cases you take — and what you don't.</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {PRACTICE_AREAS.map(area => (
              <span key={area} className="px-4 py-2 rounded-full bg-gray-800 border border-gray-700 text-sm font-medium text-gray-300 hover:border-violet-500 hover:text-white transition-colors cursor-default">
                {area}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Custom implementation ── */}
      <section className="py-24 max-w-7xl mx-auto px-5">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          <div>
            <p className="text-xs font-bold tracking-widest text-green-400 uppercase mb-4">Built for your firm, not for "law firms in general"</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-6">Tell us what to build. It's live today.</h2>
            <p className="text-gray-300 leading-relaxed mb-6">
              Every IntakeAI model is custom-built for each firm. From your attorney dashboard,
              submit a request — new routing logic, a custom intake question sequence, a third-party integration,
              a specific rejection rule — and our team builds and deploys it within one business day.
            </p>
            <p className="text-gray-400 text-sm leading-relaxed mb-8">
              Our competitors sell you a platform and leave you to configure it yourself.
              We configure it for you, on your timeline, at your spec — and we do it fast.
            </p>
            <div className="flex items-center gap-4">
              <div className="bg-green-900/40 border border-green-700/40 rounded-xl px-5 py-4 text-center flex-1">
                <p className="text-2xl font-black text-green-400">1 day</p>
                <p className="text-xs text-gray-400 mt-1">typical turnaround<br />on standard configs</p>
              </div>
              <div className="bg-violet-900/40 border border-violet-700/40 rounded-xl px-5 py-4 text-center flex-1">
                <p className="text-2xl font-black text-violet-400">$0</p>
                <p className="text-xs text-gray-400 mt-1">extra charge for<br />standard customizations</p>
              </div>
            </div>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Example custom requests — most standard configs live same day</p>
            {[
              { cat: 'Routing', text: 'Route all DUI calls directly to Attorney Martinez and notify him by text first, before the round-robin.' },
              { cat: 'Rejection', text: 'Decline any caller that mentions a case more than 3 years old — explain the statute of limitations politely.' },
              { cat: 'Integration', text: 'Push every completed intake directly into our Clio case management system with the AI summary as a note.' },
              { cat: 'Intake question', text: 'For personal injury cases, ask specifically about prior medical conditions and current treatment provider.' },
            ].map(r => (
              <div key={r.text} className="border border-gray-700 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-violet-900/60 text-violet-300 uppercase tracking-wide">{r.cat}</span>
                  <span className="text-[10px] text-green-400 font-bold ml-auto">✓ Typically live same day</span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">"{r.text}"</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Receptionist ROI ── */}
      <section className="bg-gray-900 border-y border-white/5 py-20">
        <div className="max-w-4xl mx-auto px-5">
          <h2 className="text-2xl md:text-3xl font-black text-white text-center mb-10">IntakeAI vs. the Alternatives</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left text-xs text-gray-500 font-semibold py-3 pr-4">Option</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">Monthly cost</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">24/7</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">AI Reasoning</th>
                  <th className="text-right text-xs text-gray-500 font-semibold py-3 px-3">No per-call billing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {[
                  { name: 'Full-time receptionist', cost: '$4,200–$5,400', always: '❌', reasoning: '❌', flat: '—' },
                  { name: 'Ruby Receptionists', cost: '$449–$1,499', always: '⚠ Limited', reasoning: '❌', flat: '—' },
                  { name: 'Smith.ai', cost: '$292–$585+', always: '✓', reasoning: '❌', flat: '❌' },
                  { name: 'CaseGen AI', cost: '$995', always: '✓', reasoning: '❌', flat: '✓' },
                  { name: 'Clio Grow', cost: 'Per user', always: '❌', reasoning: '❌', flat: '—' },
                  { name: 'IntakeAI', cost: '$149–$499', always: '✓', reasoning: '✓', flat: '✓', highlight: true },
                ].map(row => (
                  <tr key={row.name}
                      className={row.highlight ? 'bg-violet-950/40' : ''}>
                    <td className={`py-3.5 pr-4 font-semibold ${row.highlight ? 'text-violet-300' : 'text-gray-300'}`}>{row.name}</td>
                    <td className={`py-3.5 px-3 text-right font-mono text-xs ${row.highlight ? 'text-amber-300 font-bold' : 'text-gray-400'}`}>{row.cost}</td>
                    <td className="py-3.5 px-3 text-right text-xs">{row.always}</td>
                    <td className="py-3.5 px-3 text-right text-xs">{row.reasoning}</td>
                    <td className="py-3.5 px-3 text-right text-xs">{row.flat}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="py-24 max-w-7xl mx-auto px-5">
        <div className="text-center mb-14">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">From attorneys who switched</p>
          <h2 className="text-3xl md:text-4xl font-black text-white">What firms say after switching</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {TESTIMONIALS.map(({ quote, name, firm, stars }) => (
            <div key={name} className="bg-gray-900 border border-gray-800 rounded-2xl p-7">
              <div className="flex gap-0.5 mb-5">
                {[...Array(stars)].map((_, i) => (
                  <Star key={i} size={13} className="text-yellow-400 fill-yellow-400" />
                ))}
              </div>
              <p className="text-gray-300 text-sm leading-relaxed mb-6">"{quote}"</p>
              <div>
                <p className="font-bold text-white text-sm">{name}</p>
                <p className="text-xs text-gray-500 mt-0.5">{firm}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="bg-gray-900 border-y border-white/5 py-24">
        <div className="max-w-7xl mx-auto px-5">
          <div className="text-center mb-14">
            <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Transparent pricing</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-3">No per-call billing. Ever.</h2>
            <p className="text-gray-400 max-w-xl mx-auto">Flat monthly rate. No surprises. Cancel anytime. First month free on all self-serve plans.</p>
          </div>

          {/* Standard plans */}
          {(() => {
            const standard = plans.filter(p => p.badge_style !== 'dark');
            const cols = Math.min(standard.length, 3);
            const colClass = cols <= 1
              ? 'grid-cols-1'
              : cols === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
            return (
              <div className={`grid gap-6 max-w-5xl mx-auto ${colClass}`}>
                {standard.map(plan => {
                  const hl = plan.highlight;
                  return (
                    <div key={plan.key}
                         className={`rounded-2xl p-8 flex flex-col relative ${
                           hl
                             ? 'bg-violet-700 border border-violet-500 shadow-xl shadow-violet-900/30'
                             : 'bg-gray-950 border border-gray-800'
                         }`}>
                      {plan.badge && (
                        <div className={`absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-bold whitespace-nowrap
                          ${plan.badge_style === 'yellow' ? 'bg-amber-400 text-amber-900'
                            : plan.badge_style === 'gray' ? 'bg-gray-700 text-gray-200 border border-gray-600'
                            : 'bg-indigo-600 text-white'}`}>
                          {plan.badge}
                        </div>
                      )}
                      <p className={`font-black text-xl mb-1 ${hl ? 'text-white' : 'text-white'}`}>{plan.name}</p>
                      <p className={`text-sm mb-6 ${hl ? 'text-violet-200' : 'text-gray-500'}`}>{plan.tagline}</p>
                      <div className="flex items-end gap-1 mb-2">
                        <span className={`text-4xl font-black ${hl ? 'text-white' : 'text-white'}`}>
                          ${plan.price?.toLocaleString()}
                        </span>
                        <span className={`text-sm mb-1.5 ${hl ? 'text-violet-200' : 'text-gray-500'}`}>/{plan.interval}</span>
                      </div>
                      {plan.retainer ? (
                        <p className={`text-xs mb-8 ${hl ? 'text-violet-300' : 'text-gray-500'}`}>
                          ${plan.retainer.toLocaleString()} one-time retainer · {plan.trial_days > 0 ? 'First month free · ' : ''}Cancel anytime
                        </p>
                      ) : (
                        <p className={`text-xs mb-8 ${hl ? 'text-violet-300' : 'text-gray-500'}`}>
                          {plan.trial_days > 0 ? 'First month free · ' : ''}No retainer · Cancel anytime
                        </p>
                      )}
                      <ul className="space-y-3 mb-8 flex-1">
                        {plan.features?.map(f => (
                          <li key={f} className={`flex items-start gap-2 text-sm ${hl ? 'text-violet-100' : 'text-gray-400'}`}>
                            <span className={`font-bold mt-0.5 flex-shrink-0 ${hl ? 'text-amber-300' : 'text-violet-500'}`}>✓</span>
                            {f}
                          </li>
                        ))}
                      </ul>
                      {plan.responsibility_notice && (
                        <div className="mb-6 rounded-xl bg-amber-950/40 border border-amber-700/30 p-4">
                          <p className="text-xs font-bold text-amber-400 uppercase tracking-wide mb-2">Self-Serve — Important to Know</p>
                          <ul className="space-y-1.5">
                            {plan.responsibility_notice.map((line, i) => (
                              <li key={i} className="text-xs text-amber-200/70 leading-snug flex gap-2">
                                <span className="mt-0.5 flex-shrink-0">•</span><span>{line}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="text-xs text-amber-400 mt-2 font-medium">
                            Need full management? <a href="/onboarding?plan=pro" className="underline font-semibold">Upgrade to Pro →</a>
                          </p>
                        </div>
                      )}
                      <button
                        onClick={() => plan.contact_sales ? openSales(plan.key) : startCheckout(plan.key)}
                        disabled={checkoutLoading === plan.key}
                        className={`w-full py-3.5 rounded-xl font-bold text-sm disabled:opacity-60 transition-colors flex items-center justify-center gap-2
                          ${hl ? 'bg-white text-violet-700 hover:bg-violet-50' : 'bg-violet-600 text-white hover:bg-violet-500'}`}>
                        {checkoutLoading === plan.key
                          ? <><span className="w-4 h-4 border-2 border-current/40 border-t-current rounded-full animate-spin" />Redirecting…</>
                          : plan.cta}
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Enterprise plans */}
          {plans.filter(p => p.badge_style === 'dark').map(plan => (
            <div key={plan.key} className="mt-8 max-w-5xl mx-auto rounded-2xl border border-gray-700 bg-gradient-to-r from-slate-900 to-indigo-950 shadow-xl overflow-hidden">
              <div className="flex flex-col md:flex-row items-center gap-8 p-8 md:p-10">
                <div className="flex-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 mb-4">
                    <span className="text-amber-400 text-xs font-black tracking-wider uppercase">Custom Enterprise</span>
                  </div>
                  <p className="text-2xl font-black text-white mb-2">{plan.tagline}</p>
                  {plan.description && <p className="text-slate-300 text-sm leading-relaxed mb-2">{plan.description}</p>}
                  {plan.price ? (
                    <div className="flex flex-wrap gap-6 text-sm mt-4">
                      <div>
                        <p className="text-slate-400 text-xs mb-1">Monthly base</p>
                        <p className="text-white font-black text-xl">${plan.price?.toLocaleString()}<span className="text-slate-400 font-normal text-sm">/mo</span></p>
                      </div>
                      {plan.seat_price && (
                        <div>
                          <p className="text-slate-400 text-xs mb-1">Per attorney seat</p>
                          <p className="text-white font-black text-xl">${plan.seat_price}<span className="text-slate-400 font-normal text-sm">/seat/mo</span></p>
                        </div>
                      )}
                      {plan.retainer && (
                        <div>
                          <p className="text-slate-400 text-xs mb-1">Setup retainer</p>
                          <p className="text-white font-black text-xl">${plan.retainer?.toLocaleString()}<span className="text-slate-400 font-normal text-sm"> one-time</span></p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/10 border border-amber-400/30">
                        <span className="text-amber-300 font-black text-sm">Enterprise</span>
                        <span className="text-slate-300 text-sm">— Custom Pricing</span>
                      </div>
                      <p className="text-slate-400 text-xs mt-2">Pricing is tailored to your firm's size and needs.</p>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-3 min-w-[200px]">
                  <ul className="space-y-2 mb-4">
                    {plan.features?.map(f => (
                      <li key={f} className="flex items-center gap-2 text-sm text-slate-200">
                        <span className="text-amber-400 font-bold">✓</span>{f}
                      </li>
                    ))}
                  </ul>
                  {plan.features_footer && <p className="text-xs text-slate-400 mb-3 leading-snug">{plan.features_footer}</p>}
                  <a href="/quote"
                     className="w-full py-3.5 rounded-xl font-bold text-sm bg-amber-400 text-slate-900 hover:bg-amber-300 transition-colors flex items-center justify-center gap-2">
                    Build Your Quote →
                  </a>
                  <button onClick={() => openSales(plan.key)}
                          className="w-full py-3 rounded-xl font-bold text-sm border border-slate-600 text-slate-300 hover:border-slate-400 transition-colors mt-2">
                    {plan.cta}
                  </button>
                  {plan.sales_email && (
                    <p className="text-xs text-slate-400 text-center mt-1">
                      <a href={`mailto:${plan.sales_email}`} className="text-amber-400 hover:text-amber-300">{plan.sales_email}</a>
                    </p>
                  )}
                </div>
              </div>
              {plan.storage_notice && (
                <div className="border-t border-white/10 px-8 md:px-10 py-5 bg-white/5">
                  <p className="text-xs font-black text-amber-400/80 uppercase tracking-wide mb-2">Storage &amp; Data — Enterprise Terms</p>
                  <ul className="space-y-1.5">
                    {plan.storage_notice.map((line, i) => (
                      <li key={i} className="text-xs text-slate-400 leading-snug flex gap-2">
                        <span className="mt-0.5 flex-shrink-0 text-amber-400/60">•</span><span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}

          <p className="text-center text-xs text-gray-600 mt-10">
            Self-serve plans include your first month free. Enterprise pricing is scoped per firm. No per-call billing on any plan.
          </p>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="py-24 max-w-3xl mx-auto px-5">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-black text-white mb-3">Questions attorneys ask</h2>
          <p className="text-gray-400 text-sm">Especially about the switch from Smith.ai or CaseGen.</p>
        </div>
        <div className="space-y-2">
          {FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="py-24 text-center">
        <div className="max-w-2xl mx-auto px-5">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-6">Start tonight</p>
          <h2 className="text-4xl md:text-5xl font-black text-white mb-5 leading-tight">
            Your next client is calling right now.<br />
            <span className="text-violet-400">Is anyone answering?</span>
          </h2>
          <p className="text-gray-400 mb-10 leading-relaxed">
            Add IntakeAI to your firm in one afternoon.
            Your first intake — with full AI reasoning, lead scoring, and attorney alert — could come in before you go to sleep tonight.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
               className="inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors shadow-lg shadow-violet-900/50 cursor-pointer">
              Try the Live Demo <ChevronRight size={18} />
            </button>
            <a href="#pricing"
               className="inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              View Pricing
            </a>
          </div>
          <p className="text-gray-600 text-sm mt-5">First month free · No per-call billing · Cancel anytime</p>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-gray-950 border-t border-white/5 py-10">
        <div className="max-w-7xl mx-auto px-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={13} className="text-white" />
            </div>
            <span className="font-black text-white text-sm tracking-tight">IntakeAI</span>
          </div>
          <p className="text-xs text-gray-600 text-center">
            © {new Date().getFullYear()} IntakeAI. All rights reserved.
            &nbsp;|&nbsp; The AI that reasons through intakes, not just sorts them.
          </p>
          <div className="flex gap-5 text-xs text-gray-500 items-center flex-wrap justify-center">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@myintakeai.com" className="hover:text-white transition-colors">hello@myintakeai.com</a>
            <a href="/privacy" className="hover:text-white transition-colors">Privacy</a>
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
          </div>
        </div>
      </footer>

      {/* ── Mobile bottom nav ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gray-950/95 backdrop-blur border-t border-white/10 flex items-center justify-around px-2 py-2 safe-area-inset-bottom">
        {[
          { href: '#judgment',     label: 'Why Us',   icon: '⚡' },
          { href: '#how-it-works', label: 'How',      icon: '🔄' },
          { href: '#features',     label: 'Features',  icon: '🧠' },
          { href: '#pricing',      label: 'Pricing',   icon: '💰' },
        ].map(({ href, label, icon }) => (
          <a key={href} href={href}
             className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-colors min-w-0">
            <span className="text-base leading-none">{icon}</span>
            <span className="text-[10px] font-semibold leading-none mt-0.5">{label}</span>
          </a>
        ))}
        <button
          onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
          className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-violet-400 hover:text-violet-300 hover:bg-violet-900/20 transition-colors min-w-0">
          <span className="text-base leading-none">💬</span>
          <span className="text-[10px] font-semibold leading-none mt-0.5">Demo</span>
        </button>
      </nav>

      {/* Spacer so content isn't hidden behind mobile bottom nav */}
      <div className="md:hidden h-16" />

      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={salesPlan} onClose={() => setSalesOpen(false)} />
    </div>
  );
}
