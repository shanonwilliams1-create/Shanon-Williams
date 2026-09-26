import { useState } from 'react';
import PageNav, { PagePrevNext } from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import SalesChatWidget from '../components/SalesChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';
import { SERVICES, WHERE, SourcingForm } from './SpecialtySourcingPage.jsx';

const PRACTICE_AREAS = [
  { id: 'personal-injury',  icon: '🚑', name: 'Personal Injury',  headline: 'Never miss a client call after an accident' },
  { id: 'criminal-defense', icon: '⚖️', name: 'Criminal Defense', headline: 'After-hours calls answered the moment a client needs you' },
  { id: 'family-law',       icon: '👨‍👩‍👧', name: 'Family Law',       headline: 'Divorce, custody, and support intake, day or night' },
  { id: 'immigration',      icon: '🌎', name: 'Immigration',      headline: 'Bilingual AI intake, English or Spanish' },
  { id: 'real-estate',      icon: '🏠', name: 'Real Estate',      headline: 'Closings, disputes, and title issues never go to voicemail' },
  { id: 'employment',       icon: '💼', name: 'Employment Law',   headline: 'Workers and employers get a real answer, 24/7' },
  { id: 'bankruptcy',       icon: '📉', name: 'Bankruptcy',       headline: 'Every call during a financial crisis gets captured' },
];

const INTEGRATIONS = ['Twilio', 'Gmail', 'Outlook', 'Google Calendar', 'QuickBooks', 'Stripe', 'Zapier', 'Make', '+ Thousands More'];

export default function LandingPage() {
  const [salesOpen, setSalesOpen] = useState(false);
  const [salesPlan, setSalesPlan] = useState(null);

  useSEO({
    title: 'AI Phone Intake for Law Firms | Brantvale',
    description: 'Brantvale answers every call and chat 24/7 for your law firm, qualifies clients, and texts your attorney instantly. Never miss a client call.',
    path: '/',
  });

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      <PageNav current="/" />

      {/* Hero */}
      <section className="relative overflow-hidden px-5 py-20 text-center">
        <div className="absolute inset-0 pointer-events-none"
             style={{ backgroundImage: 'linear-gradient(rgba(6,182,212,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,0.05) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] rounded-full pointer-events-none"
             style={{ background: 'radial-gradient(ellipse, rgba(6,182,212,0.12) 0%, transparent 70%)' }} />
        <div className="relative max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-800/50 text-cyan-400 text-xs font-semibold tracking-wide mb-6">
            ⚡ AI PHONE & CHAT INTAKE FOR LAW FIRMS
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-tight tracking-tight mb-6">
            AI Phone Intake for{' '}
            <span className="text-cyan-400">Law Firms</span>
            {' '}That{' '}
            <span className="text-cyan-400">Never Sleeps</span>
          </h1>
          <p className="text-lg text-gray-400 leading-relaxed max-w-2xl mx-auto mb-10">
            Rachel answers your phone and Alex answers your website chat — 24/7, nights, weekends, and holidays. Every caller gets qualified, every client's information gets captured, and your attorney gets a text the moment a new lead comes in. Built for law firms who are done losing clients to voicemail.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="/demo"
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/30">
              See Rachel & Alex in Action →
            </a>
            <a href="#practice-areas"
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              See Practice Areas
            </a>
          </div>
          <a href="#services"
             className="inline-flex items-center gap-2 mt-8 px-4 py-2 rounded-full bg-gray-900 border border-white/10 hover:border-cyan-700 text-sm text-gray-300 hover:text-white transition-colors">
            <span>🔎</span> Also from Brantvale: <span className="font-semibold text-cyan-400">Rare &amp; discontinued item recovery →</span>
          </a>
        </div>
      </section>

      {/* Stats */}
      <div className="border-t border-b border-white/5 bg-gray-900 flex flex-wrap justify-center">
        {[['24/7','Your Phone Never Goes to Voicemail'],['<5 min','Attorney Alert After a New Lead'],['0','Calls Missed After Hours'],['2','Languages — English & Spanish']].map(([num, label], i, arr) => (
          <div key={label} className={`flex-1 min-w-[140px] text-center py-6 px-4 ${i < arr.length - 1 ? 'border-r border-white/5' : ''}`}>
            <div className="text-2xl font-black text-cyan-400">{num}</div>
            <div className="text-xs text-gray-500 mt-1">{label}</div>
          </div>
        ))}
      </div>

      {/* Pillars */}
      <section className="px-5 py-20">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">What We Do</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-12">Three Questions Every Law Firm Asks</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: '🎯', title: 'Who is this for?', body: "Any law firm that takes client calls — solo practitioners up to multi-attorney firms. If after-hours calls, missed calls, or a generic answering service are costing you clients, Brantvale is built for you." },
              { icon: '⚙️', title: 'What does Brantvale do?', body: 'Rachel answers your phone, Alex answers your website chat. Both qualify the caller, collect their name, case type, and contact info, and text your attorney the moment intake is complete.' },
              { icon: '📈', title: 'What results do you get?', body: "Never miss a client call again — not at 2am, not on a Saturday, not during a holiday. Every lead is captured, qualified, and in your attorney's hands in minutes." },
            ].map(({ icon, title, body }) => (
              <div key={title} className="bg-gray-900 border border-white/5 rounded-2xl p-7 relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-violet-600" />
                <div className="text-3xl mb-4">{icon}</div>
                <h3 className="text-lg font-bold mb-3">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Practice Areas */}
      <section id="practice-areas" className="px-5 py-20 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">Who We Serve</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">AI Intake by Practice Area</h2>
          <p className="text-gray-400 mb-10">Brantvale's AI intake is tuned to how your practice area actually works. See what it captures for yours.</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {PRACTICE_AREAS.map(area => (
              <a key={area.id} href={`/${area.id}`}
                 className="rounded-xl p-5 bg-gray-950 border border-white/5 hover:border-cyan-700 transition-all group">
                <div className="text-2xl mb-2">{area.icon}</div>
                <div className="text-sm font-bold text-white mb-1 group-hover:text-cyan-400 transition-colors">{area.name}</div>
                <div className="text-xs text-gray-500 leading-snug">{area.headline}</div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="px-5 py-20 scroll-mt-16">
        <div className="max-w-6xl mx-auto">
          {/* Specialty Sourcing & Recovery feature panel */}
          <div className="relative rounded-3xl p-px bg-gradient-to-br from-cyan-400 via-cyan-600/40 to-violet-600 mb-14 shadow-2xl shadow-cyan-900/30">
            <div className="relative overflow-hidden rounded-3xl bg-gray-950 px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
              <div className="absolute inset-0 pointer-events-none"
                   style={{ background: 'radial-gradient(ellipse at top right, rgba(6,182,212,0.16) 0%, transparent 60%), radial-gradient(ellipse at bottom left, rgba(124,58,237,0.14) 0%, transparent 55%)' }} />
              <div className="relative grid lg:grid-cols-5 gap-10 items-center">
                <div className="lg:col-span-3 text-center lg:text-left">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-800/50 text-cyan-400 text-xs font-semibold tracking-wide mb-5">
                    🔎 SPECIALTY SOURCING &amp; RECOVERY
                  </div>
                  <h2 className="text-4xl sm:text-5xl font-black tracking-tight leading-tight mb-5">
                    Can&rsquo;t Find It?<br />
                    <span className="text-cyan-400">Let Brantvale Find It.</span>
                  </h2>
                  <p className="text-lg text-gray-300 leading-relaxed mb-8 max-w-2xl mx-auto lg:mx-0">
                    We help locate rare, discontinued, obsolete, and hard-to-find items, including vintage automotive
                    and marine parts, antiques, collectibles, and specialty replacement components.
                  </p>
                  <a href="https://www.brantvale.com/specialty-sourcing"
                     className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-10 py-4 text-lg font-black text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/40">
                    Find My Item →
                  </a>
                </div>

                <div className="lg:col-span-2">
                  <div className="bg-gray-900/80 border border-white/10 rounded-2xl p-7 text-center">
                    <div className="text-6xl font-black text-white leading-none">$25</div>
                    <div className="text-sm font-semibold text-cyan-400 mt-2 mb-6">per successfully located item</div>
                    <ul className="space-y-3 text-left text-sm text-gray-300">
                      <li className="flex gap-3"><span className="text-cyan-400 font-bold">✓</span><span><strong className="text-white">No find, no sourcing fee.</strong> You only pay when we locate it.</span></li>
                      <li className="flex gap-3"><span className="text-cyan-400 font-bold">✓</span><span><strong className="text-white">Buy direct.</strong> You purchase directly from the seller.</span></li>
                      <li className="flex gap-3"><span className="text-cyan-400 font-bold">✓</span><span><strong className="text-white">We search everywhere:</strong> {WHERE.join(', ').toLowerCase()}.</span></li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-14">
            {SERVICES.map(({ icon, title, body }) => (
              <div key={title} className="bg-gray-900 border border-white/5 rounded-2xl p-7 relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-violet-600" />
                <div className="text-3xl mb-4">{icon}</div>
                <h3 className="text-base font-bold mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-5 gap-8 items-start">
            <div className="lg:col-span-2">
              <h3 className="text-2xl font-black mb-3">Start a Search</h3>
              <p className="text-gray-400 leading-relaxed mb-4">
                Tell us what you&rsquo;re looking for: make, model, year, part numbers, title, or anything that helps
                identify it. We&rsquo;ll start searching and reply by email.
              </p>
              <a href="/specialty-sourcing" className="text-sm font-semibold text-cyan-400 hover:text-cyan-300">
                Learn more about recovery services →
              </a>
            </div>
            <div className="lg:col-span-3">
              <SourcingForm />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="px-5 py-20">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">The Process</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">How It Works</h2>
          <p className="text-gray-400 mb-12">From the first ring to your attorney's phone.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { n: '1', title: 'A Client Calls or Chats', body: "Any time — during business hours, after close, weekends, or holidays. Rachel picks up the phone, Alex opens the chat. No voicemail, ever." },
              { n: '2', title: 'Qualified & Captured', body: "Name, callback number, case type, and a brief description get collected — in English or Spanish, tuned to your practice area." },
              { n: '3', title: 'Attorney Alerted', body: "You get a text and email with the caller's details in minutes, not hours. No refreshing a voicemail box the next morning." },
              { n: '4', title: 'You Follow Up', body: "Call, text, or claim the lead straight from the alert. You decide what happens next — Brantvale just makes sure you never miss the chance." },
            ].map(({ n, title, body }) => (
              <div key={n} className="bg-gray-900 border border-white/5 rounded-2xl p-7">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center font-black text-lg text-white mb-5">{n}</div>
                <h3 className="font-bold text-base mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section id="integrations" className="px-5 py-20 bg-gray-900 border-t border-b border-white/5 text-center">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">We Connect With Everything</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">Your Firm's Tools, Already Connected</h2>
          <p className="text-gray-400 max-w-xl mx-auto mb-10">Brantvale runs on the phone number, email, and calendar tools your firm already uses — no switching, no learning curve.</p>
          <div className="flex flex-wrap gap-3 justify-center">
            {INTEGRATIONS.map(name => (
              <div key={name} className="px-4 py-2 bg-gray-950 border border-white/5 rounded-lg text-sm font-semibold text-gray-400">{name}</div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="consultation" className="px-5 py-24 text-center relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center, rgba(6,182,212,0.07) 0%, transparent 70%)' }} />
        <div className="relative max-w-2xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-4">Get Started</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-4">Book Your Free Consultation</h2>
          <p className="text-gray-400 text-lg mb-10">Tell us about your firm and we'll show you exactly how Brantvale would handle your calls and chats. Free, no obligation, no tech knowledge required.</p>
          <a href="/contact?subject=Free%20Consultation"
             className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/30">
            Book My Free Consultation →
          </a>
          <p className="mt-5 text-sm text-gray-600">Or call us: <a href="tel:+15126768893" className="text-gray-400 hover:text-white transition-colors">(512) 676-8893</a></p>
        </div>
        <div className="max-w-6xl mx-auto px-5">
          <PagePrevNext current="/" />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-violet-600 flex items-center justify-center font-black text-white text-xs">AI</div>
            <span className="font-bold text-white">Brantvale</span>
          </div>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-gray-600">
            <a href="/policy" className="hover:text-white transition-colors">Privacy Policy</a>
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
            <a href="/sms-consent" className="hover:text-white transition-colors">SMS Policy</a>
            <a href="/specialty-sourcing" className="hover:text-white transition-colors">Recovery Services</a>
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="tel:+18445265845" className="hover:text-white transition-colors">(844) 526-5845</a>
            <a href="/contact" className="hover:text-white transition-colors">hello@brantvale.com</a>
          </div>
        </div>
        <p className="max-w-6xl mx-auto px-5 mt-4 text-center text-xs text-gray-600">
          Brantvale is a service of D&amp;S Lawn Services.
        </p>
      </footer>

      <div className="md:hidden h-16" />
      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={salesPlan} onClose={() => setSalesOpen(false)} />
    </div>
  );
}
