import { useState } from 'react';
import IntakeChatWidget from '../components/IntakeChatWidget.jsx';
import SalesChatWidget from '../components/SalesChatWidget.jsx';

const INDUSTRIES = [
  { id: 'law',          icon: 'âš–ï¸', name: 'Law Firms',           headline: 'Automate Client Intake and Case Workflows',         services: ['AI Phone Answering', 'Client Intake', 'Appointment Scheduling', 'Document Collection', 'CRM Updates', 'Reminder Texts', 'Lead Follow-Up', 'Billing Reminders'] },
  { id: 'medical',      icon: 'ðŸ¥', name: 'Medical Offices',      headline: 'Reduce Front Desk Work',                             services: ['Appointment Scheduling', 'Patient Reminders', 'Insurance Intake', 'Missed-Call Follow-Up', 'Prescription Refill Requests', 'Patient Forms', 'Billing Reminders'] },
  { id: 'dental',       icon: 'ðŸ¦·', name: 'Dental Offices',       headline: 'Fill Your Schedule Automatically',                   services: ['Appointment Booking', 'Recall Reminders', 'Missed Appointment Follow-Up', 'Insurance Verification', 'Review Requests'] },
  { id: 'contractors',  icon: 'ðŸ”¨', name: 'Contractors',          headline: 'Stop Losing Leads',                                  services: ['Lead Capture', 'Estimate Requests', 'Appointment Scheduling', 'Quote Follow-Up', 'Invoice Reminders', 'Customer Updates'] },
  { id: 'electricians', icon: 'âš¡', name: 'Electricians',         headline: 'Never Miss an Emergency Call',                       services: ['Emergency Dispatch', 'Scheduling', 'Quote Automation', 'Payment Reminders', 'Review Requests'] },
  { id: 'plumbers',     icon: 'ðŸ”§', name: 'Plumbers',             headline: 'Answer Every Call, Win Every Job',                   services: ['Emergency Calls', 'Estimate Requests', 'Appointment Reminders', 'Customer Follow-Up'] },
  { id: 'hvac',         icon: 'â„ï¸', name: 'HVAC',                 headline: 'Keep Customers Coming Back Every Season',            services: ['Maintenance Reminders', 'Seasonal Campaigns', 'Scheduling', 'Invoice Automation', 'Membership Renewals'] },
  { id: 'roofing',      icon: 'ðŸ ', name: 'Roofing',              headline: 'Capture Every Storm Lead',                           services: ['Storm Lead Capture', 'Inspection Scheduling', 'Estimate Follow-Up', 'Insurance Claim Reminders'] },
  { id: 'realestate',   icon: 'ðŸ¡', name: 'Real Estate',          headline: 'Never Miss Another Buyer or Seller',                 services: ['Lead Qualification', 'Showing Appointments', 'Automated Follow-Up', 'SMS Campaigns', 'Document Reminders'] },
  { id: 'insurance',    icon: 'ðŸ›¡ï¸', name: 'Insurance',            headline: 'Retain More Clients, Write More Policies',           services: ['Quote Requests', 'Renewal Reminders', 'Claims Updates', 'New Policy Onboarding'] },
  { id: 'financial',    icon: 'ðŸ’¼', name: 'Financial Advisors',   headline: 'Spend More Time Advising, Less Time Scheduling',     services: ['Appointment Scheduling', 'Client Reminders', 'Document Collection', 'Annual Review Scheduling'] },
  { id: 'restaurants',  icon: 'ðŸ½ï¸', name: 'Restaurants',          headline: 'Fill Tables and Build Loyalty Automatically',        services: ['Reservations', 'Catering Requests', 'Review Requests', 'Loyalty Messages', 'Online Ordering Support'] },
  { id: 'autorepair',   icon: 'ðŸš—', name: 'Auto Repair',          headline: 'Keep Bays Full and Customers Coming Back',           services: ['Appointment Scheduling', 'Estimate Approval', 'Vehicle Status Updates', 'Maintenance Reminders'] },
  { id: 'beauty',       icon: 'ðŸ’…', name: 'Beauty & Spas',        headline: 'Fill Your Book Without Lifting a Finger',            services: ['Appointment Booking', 'Cancellation Filling', 'Membership Reminders', 'Birthday Promotions'] },
  { id: 'fitness',      icon: 'ðŸ’ª', name: 'Fitness Centers',      headline: 'Grow Membership on Autopilot',                       services: ['Membership Follow-Up', 'Class Scheduling', 'Payment Reminders', 'Trial Member Nurturing'] },
  { id: 'property',     icon: 'ðŸ¢', name: 'Property Management',  headline: 'Manage More Units With Less Work',                   services: ['Maintenance Requests', 'Tenant Communication', 'Rent Reminders', 'Vendor Coordination'] },
  { id: 'homeservices', icon: 'ðŸ§¹', name: 'Home Services',        headline: 'Book More Jobs, Chase Less Paper',                   services: ['Scheduling', 'Route Planning', 'Estimates', 'Follow-Up', 'Payment Reminders'] },
  { id: 'retail',       icon: 'ðŸ›ï¸', name: 'Retail Stores',        headline: 'Sell More With Less Staff Time',                     services: ['Customer Support', 'Inventory Alerts', 'Order Updates', 'Loyalty Campaigns'] },
  { id: 'manufacturing',icon: 'ðŸ­', name: 'Manufacturing',        headline: 'Automate the Back Office',                           services: ['Production Notifications', 'Vendor Communication', 'Inventory Tracking', 'Purchase Order Workflows'] },
  { id: 'funeral',      icon: 'ðŸ•Šï¸', name: 'Funeral Homes',        headline: 'Support Families With Care and Precision',           services: ['Arrangement Scheduling', 'Family Document Collection', 'Payment Reminders', 'Memorial Information'] },
  { id: 'nonprofits',   icon: 'â¤ï¸', name: 'Nonprofits',           headline: 'Do More Good With Less Overhead',                    services: ['Volunteer Scheduling', 'Donation Follow-Up', 'Event Registration', 'Email Campaigns'] },
];

const INTEGRATIONS = ['Microsoft 365', 'Google Workspace', 'QuickBooks', 'Square', 'Stripe', 'Salesforce', 'HubSpot', 'GoHighLevel', 'Twilio', 'Gmail', 'Outlook', 'Google Calendar', 'Zapier', 'Make', '+ Thousands More'];

export default function LandingPage() {
  const [activeIndustry, setActiveIndustry] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [salesOpen, setSalesOpen] = useState(false);
  const [salesPlan, setSalesPlan] = useState(null);

  const toggleIndustry = (id) => {
    setActiveIndustry(prev => prev === id ? null : id);
    if (activeIndustry !== id) {
      setTimeout(() => document.getElementById('industry-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    }
  };

  const activeData = INDUSTRIES.find(i => i.id === activeIndustry);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Nav */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center font-black text-white text-sm">AI</div>
            <span className="font-extrabold text-white text-lg tracking-tight">Brantvale</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-400">
            <a href="#industries" className="hover:text-white transition-colors">Industries</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#integrations" className="hover:text-white transition-colors">Integrations</a>
            <a href="/pricing" className="hover:text-white transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-3">
            <a href="tel:+15126768893" className="hidden sm:block text-sm text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
            <a href="#consultation" className="px-4 py-2 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors">
              Free Consultation
            </a>
            <button onClick={() => setMobileMenuOpen(o => !o)} className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors">
              <span className="text-lg leading-none">{mobileMenuOpen ? 'âœ•' : 'â˜°'}</span>
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="md:hidden bg-gray-950 border-t border-white/5 px-5 py-4 space-y-1">
            {[['#industries','Industries'],['#how-it-works','How It Works'],['#integrations','Integrations'],['/pricing','Pricing']].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMobileMenuOpen(false)}
                 className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">{label}</a>
            ))}
            <a href="#consultation" onClick={() => setMobileMenuOpen(false)}
               className="block w-full text-center px-4 py-3 rounded-xl text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 transition-colors mt-2">
              Free Consultation
            </a>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-5 py-20 text-center">
        <div className="absolute inset-0 pointer-events-none"
             style={{ backgroundImage: 'linear-gradient(rgba(6,182,212,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,0.05) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] rounded-full pointer-events-none"
             style={{ background: 'radial-gradient(ellipse, rgba(6,182,212,0.12) 0%, transparent 70%)' }} />
        <div className="relative max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-800/50 text-cyan-400 text-xs font-semibold tracking-wide mb-6">
            âš¡ AI AUTOMATION FOR EVERY INDUSTRY
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-tight tracking-tight mb-6">
            We Automate Your Business to{' '}
            <span className="text-cyan-400">Save Time</span>
            {' '}and{' '}
            <span className="text-cyan-400">Save Money</span>
          </h1>
          <p className="text-lg text-gray-400 leading-relaxed max-w-2xl mx-auto mb-10">
            We build custom AI automations that answer phones, capture leads, schedule appointments, follow up with customers, automate paperwork, and connect the software you already use.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="#consultation"
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/30">
              Get a Free Automation Review â†’
            </a>
            <a href="#industries"
               className="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              See All Industries
            </a>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="border-t border-b border-white/5 bg-gray-900 flex flex-wrap justify-center">
        {[['20+','Industries Served'],['40%','Average Time Saved'],['24/7','Your Business Never Sleeps'],['$0','Cost to Get Started']].map(([num, label], i, arr) => (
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
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-12">Three Questions Every Business Owner Asks</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: 'ðŸŽ¯', title: 'Who is this for?', body: "Any business that takes calls, books appointments, follows up with customers, or drowns in repetitive tasks. Law firms, contractors, medical offices, restaurants, retail â€” if you're doing it manually, we can automate it." },
              { icon: 'âš™ï¸', title: 'What do we automate?', body: 'Phone answering, lead capture, appointment scheduling, customer follow-up, document collection, invoice reminders, CRM updates, review requests â€” and thousands of custom workflows specific to your business.' },
              { icon: 'ðŸ“ˆ', title: 'What results do you get?', body: "Fewer missed leads. Less time on the phone. Lower staffing costs. Customers who feel taken care of without you lifting a finger. More revenue from the same amount of work." },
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

      {/* Industries */}
      <section id="industries" className="px-5 py-20 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">Who We Serve</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">Pick Your Industry</h2>
          <p className="text-gray-400 mb-10">Click any industry to see exactly what we automate for you.</p>

          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {INDUSTRIES.map(ind => (
              <button key={ind.id} onClick={() => toggleIndustry(ind.id)}
                className={`rounded-xl p-3 text-center transition-all border ${
                  activeIndustry === ind.id
                    ? 'bg-cyan-950/60 border-cyan-500 text-white'
                    : 'bg-gray-950 border-white/5 text-gray-400 hover:border-cyan-700 hover:text-white'
                }`}>
                <div className="text-2xl mb-1">{ind.icon}</div>
                <div className="text-[11px] font-semibold leading-tight">{ind.name}</div>
              </button>
            ))}
          </div>

          {activeData && (
            <div id="industry-detail" className="mt-6 bg-gray-950 border border-cyan-800/40 rounded-2xl p-7">
              <h3 className="text-xl font-black mb-1">{activeData.icon} {activeData.name}</h3>
              <p className="text-cyan-400 text-sm font-semibold mb-5">{activeData.headline}</p>
              <div className="flex flex-wrap gap-2">
                {activeData.services.map(svc => (
                  <span key={svc} className="px-3 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-800/40 text-cyan-300 text-xs font-medium">{svc}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="px-5 py-20">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-cyan-400 uppercase mb-3">The Process</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">How It Works</h2>
          <p className="text-gray-400 mb-12">Four simple steps from conversation to running automation.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { n: '1', title: 'Free Consultation', body: "We talk about your business, what's taking too long, and where you're losing leads or revenue. No pressure, no sales pitch." },
              { n: '2', title: 'We Build Your Automation', body: "We design and build a custom automation system around your exact business â€” your tools, your workflows, your customers." },
              { n: '3', title: 'We Install It', body: "We connect everything and turn it on. You don't touch any code or tech. We handle all of it." },
              { n: '4', title: 'We Monitor and Improve', body: "We watch it run, fix anything that breaks, and keep making it better. You get results â€” we do the work." },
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
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">Your Tools. Your Software. Already Connected.</h2>
          <p className="text-gray-400 max-w-xl mx-auto mb-10">We integrate with the software you already use â€” no switching, no learning curve.</p>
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
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-4">Book Your Free Automation Consultation</h2>
          <p className="text-gray-400 text-lg mb-10">Tell us about your business. We'll show you exactly what we'd automate and what it would save you. Free, no obligation, no tech knowledge required.</p>
          <a href="mailto:sales@brantvale.com"
             className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors shadow-lg shadow-cyan-900/30">
            Book My Free Consultation â†’
          </a>
          <p className="mt-5 text-sm text-gray-600">Or call us: <a href="tel:+15126768893" className="text-gray-400 hover:text-white transition-colors">(512) 676-8893</a></p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-violet-600 flex items-center justify-center font-black text-white text-xs">AI</div>
            <span className="font-bold text-white">Brantvale</span>
          </div>
          <p className="text-xs text-gray-600">Â© {new Date().getFullYear()} Brantvale. All rights reserved.</p>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-gray-600">
            <a href="/policy" className="hover:text-white transition-colors">Privacy Policy</a>
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
            <a href="/sms-consent" className="hover:text-white transition-colors">SMS Policy</a>
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="tel:+18445265845" className="hover:text-white transition-colors">(844) 526-5845</a>
            <a href="mailto:sales@brantvale.com" className="hover:text-white transition-colors">sales@brantvale.com</a>
          </div>
        </div>
        <p className="max-w-6xl mx-auto px-5 mt-4 text-center text-xs text-gray-600">
          Brantvale is a service of D&amp;S Lawn Services.
        </p>
      </footer>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gray-950/95 backdrop-blur border-t border-white/10 flex items-center justify-around px-2 py-2">
        {[['/', 'ðŸ ', 'Home'], ['#industries', 'ðŸ¢', 'Industries'], ['#how-it-works', 'âš™ï¸', 'How It Works'], ['#consultation', 'ðŸ“ž', 'Contact']].map(([href, icon, label]) => (
          <a key={href} href={href}
             className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-400 hover:text-cyan-400 transition-colors min-w-0">
            <span className="text-base leading-none">{icon}</span>
            <span className="text-[10px] font-semibold leading-none mt-0.5">{label}</span>
          </a>
        ))}
      </nav>

      <IntakeChatWidget />
      <SalesChatWidget open={salesOpen} plan={salesPlan} onClose={() => setSalesOpen(false)} />
    </div>
  );
}
