import { Star, ChevronLeft, ChevronRight } from 'lucide-react';
import PageNav from '../components/PageNav.jsx';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import useSEO from '../hooks/useSEO.js';

import RecoveryCallout from '../components/RecoveryCallout.jsx';
const TESTIMONIALS = [
  {
    quote: 'I tested Smith.ai for 3 months. The per-call billing was unpredictable and the AI kept escalating to humans I didn\'t authorize. Brantvale is flat-rate and the reasoning output is something I actually use.',
    name: 'Marcus T.',
    firm: 'Managing Partner, criminal defense',
    stars: 5,
  },
  {
    quote: 'The evidence examination feature changed how we handle PI cases. Attorney uploads the accident photo from the dashboard, AI gives us a forensic breakdown in seconds. That used to take us 45 minutes.',
    name: 'Priya S.',
    firm: 'Personal injury firm, 4 attorneys',
    stars: 5,
  },
  {
    quote: 'We submitted a custom request at 9am for a specific DUI routing rule. It was live in our system by 3pm the same day. That level of service at $299/month is something CaseGen charges $995 for.',
    name: 'David K.',
    firm: 'Criminal defense and DUI specialist',
    stars: 5,
  },
];

export default function DemoPage() {
  useSEO({
    title: '24/7 AI Receptionist Demo for Attorneys | Brantvale',
    description: "Try Alex, Brantvale's AI intake assistant, live. See how a 24/7 receptionist for attorneys captures and qualifies new clients.",
    path: '/demo',
  });

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans flex flex-col">
      <PageNav current="/demo" />

      <main className="flex-1 flex flex-col justify-center max-w-7xl mx-auto w-full px-5 py-8 md:py-10">
        <div className="text-center mb-8">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3">Try it now — no signup</p>
          <h1 className="text-3xl md:text-4xl font-black text-white mb-2">Meet Alex — Your Firm's Intake Assistant.</h1>
          <p className="text-gray-400 text-sm">This is what your clients see. Alex collects their information — name, case type, urgency, contact. The attorney gets the rest.</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 items-start justify-center mb-8">
          {/* Chat widget */}
          <div className="w-full max-w-sm mx-auto lg:mx-0 flex-shrink-0">
            <IntakeChatWidget inline />
          </div>

          {/* What it does */}
          <div className="flex flex-col gap-4 max-w-sm mx-auto lg:mx-0 pt-1">
            <h2 className="text-lg font-black text-white mb-1">What a 24/7 Receptionist for Attorneys Handles</h2>
            {[
              { icon: '⚡', title: 'Reasoning fires instantly',  body: 'Try "I got arrested last night" or "my spouse served me papers." Watch it reason — not just label.' },
              { icon: '📲', title: 'Attorney alert fires',       body: 'In production, your attorney gets SMS + email with full reasoning in under 5 minutes.' },
              { icon: '🌙', title: 'Works at 2am',              body: 'This bot answers calls and chats on nights, weekends, and holidays. No voicemail.' },
              { icon: '🇪🇸', title: 'Fully bilingual',          body: 'English and Spanish. Same AI, same reasoning, same quality — no separate config.' },
            ].map(({ icon, title, body }) => (
              <div key={title} className="flex gap-3 items-start">
                <div className="text-xl flex-shrink-0 mt-0.5">{icon}</div>
                <div>
                  <p className="font-bold text-white text-sm mb-0.5">{title}</p>
                  <p className="text-xs text-gray-400 leading-relaxed">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Testimonials */}
        <div className="grid md:grid-cols-3 gap-4">
          {TESTIMONIALS.map(({ quote, name, firm, stars }) => (
            <div key={name} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <div className="flex gap-0.5 mb-3">
                {[...Array(stars)].map((_, i) => (
                  <Star key={i} size={11} className="text-yellow-400 fill-yellow-400" />
                ))}
              </div>
              <p className="text-gray-300 text-xs leading-relaxed mb-4">"{quote}"</p>
              <div>
                <p className="font-bold text-white text-xs">{name}</p>
                <p className="text-xs text-gray-500 mt-0.5">{firm}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-3 justify-center mt-6">
          <a href="/stats" className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
            <ChevronLeft size={15} /> The Numbers
          </a>
          <a href="/pricing" className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
            See Pricing <ChevronRight size={15} />
          </a>
        </div>
      </main>

      <RecoveryCallout />


      <footer className="border-t border-white/5 py-4 mb-16 md:mb-0 flex-shrink-0">
        <div className="max-w-7xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="/specialty-sourcing" className="hover:text-white">Recovery Services</a>
            <a href="tel:+15126768893" className="hover:text-white">(512) 676-8893</a>
            <a href="tel:+18445265845" className="hover:text-white">(844) 526-5845</a>
            <a href="/contact" className="hover:text-white">hello@brantvale.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
