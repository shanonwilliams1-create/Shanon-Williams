import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const INDUSTRIES = [
  { id: 'law', icon: '⚖️', name: 'Law Firms', headline: 'Automate Client Intake and Case Workflows', services: ['AI Phone Answering', 'Client Intake', 'Appointment Scheduling', 'Document Collection', 'CRM Updates', 'Reminder Texts', 'Lead Follow-Up', 'Billing Reminders'] },
  { id: 'medical', icon: '🏥', name: 'Medical Offices', headline: 'Reduce Front Desk Work', services: ['Appointment Scheduling', 'Patient Reminders', 'Insurance Intake', 'Missed-Call Follow-Up', 'Prescription Refill Requests', 'Patient Forms', 'Billing Reminders'] },
  { id: 'dental', icon: '🦷', name: 'Dental Offices', headline: 'Fill Your Schedule Automatically', services: ['Appointment Booking', 'Recall Reminders', 'Missed Appointment Follow-Up', 'Insurance Verification', 'Review Requests'] },
  { id: 'contractors', icon: '🔨', name: 'Contractors', headline: 'Stop Losing Leads', services: ['Lead Capture', 'Estimate Requests', 'Appointment Scheduling', 'Quote Follow-Up', 'Invoice Reminders', 'Customer Updates'] },
  { id: 'electricians', icon: '⚡', name: 'Electricians', headline: 'Never Miss an Emergency Call', services: ['Emergency Dispatch', 'Scheduling', 'Quote Automation', 'Payment Reminders', 'Review Requests'] },
  { id: 'plumbers', icon: '🔧', name: 'Plumbers', headline: 'Answer Every Call, Win Every Job', services: ['Emergency Calls', 'Estimate Requests', 'Appointment Reminders', 'Customer Follow-Up'] },
  { id: 'hvac', icon: '❄️', name: 'HVAC', headline: 'Keep Customers Coming Back Every Season', services: ['Maintenance Reminders', 'Seasonal Campaigns', 'Scheduling', 'Invoice Automation', 'Membership Renewals'] },
  { id: 'roofing', icon: '🏠', name: 'Roofing', headline: 'Capture Every Storm Lead', services: ['Storm Lead Capture', 'Inspection Scheduling', 'Estimate Follow-Up', 'Insurance Claim Reminders'] },
  { id: 'realestate', icon: '🏡', name: 'Real Estate', headline: 'Never Miss Another Buyer or Seller', services: ['Lead Qualification', 'Showing Appointments', 'Automated Follow-Up', 'SMS Campaigns', 'Document Reminders'] },
  { id: 'insurance', icon: '🛡️', name: 'Insurance', headline: 'Retain More Clients, Write More Policies', services: ['Quote Requests', 'Renewal Reminders', 'Claims Updates', 'New Policy Onboarding'] },
  { id: 'financial', icon: '💼', name: 'Financial Advisors', headline: 'Spend More Time Advising, Less Time Scheduling', services: ['Appointment Scheduling', 'Client Reminders', 'Document Collection', 'Annual Review Scheduling'] },
  { id: 'restaurants', icon: '🍽️', name: 'Restaurants', headline: 'Fill Tables and Build Loyalty Automatically', services: ['Reservations', 'Catering Requests', 'Review Requests', 'Loyalty Messages', 'Online Ordering Support'] },
  { id: 'autorepair', icon: '🚗', name: 'Auto Repair', headline: 'Keep Bays Full and Customers Coming Back', services: ['Appointment Scheduling', 'Estimate Approval', 'Vehicle Status Updates', 'Maintenance Reminders'] },
  { id: 'beauty', icon: '💅', name: 'Beauty & Spas', headline: 'Fill Your Book Without Lifting a Finger', services: ['Appointment Booking', 'Cancellation Filling', 'Membership Reminders', 'Birthday Promotions'] },
  { id: 'fitness', icon: '💪', name: 'Fitness Centers', headline: 'Grow Membership on Autopilot', services: ['Membership Follow-Up', 'Class Scheduling', 'Payment Reminders', 'Trial Member Nurturing'] },
  { id: 'property', icon: '🏢', name: 'Property Management', headline: 'Manage More Units With Less Work', services: ['Maintenance Requests', 'Tenant Communication', 'Rent Reminders', 'Vendor Coordination'] },
  { id: 'homeservices', icon: '🧹', name: 'Home Services', headline: 'Book More Jobs, Chase Less Paper', services: ['Scheduling', 'Route Planning', 'Estimates', 'Follow-Up', 'Payment Reminders'] },
  { id: 'retail', icon: '🛍️', name: 'Retail Stores', headline: 'Sell More With Less Staff Time', services: ['Customer Support', 'Inventory Alerts', 'Order Updates', 'Loyalty Campaigns'] },
  { id: 'manufacturing', icon: '🏭', name: 'Manufacturing', headline: 'Automate the Back Office', services: ['Production Notifications', 'Vendor Communication', 'Inventory Tracking', 'Purchase Order Workflows'] },
  { id: 'funeral', icon: '🕊️', name: 'Funeral Homes', headline: 'Support Families With Care and Precision', services: ['Arrangement Scheduling', 'Family Document Collection', 'Payment Reminders', 'Memorial Information'] },
  { id: 'nonprofits', icon: '❤️', name: 'Nonprofits', headline: 'Do More Good With Less Overhead', services: ['Volunteer Scheduling', 'Donation Follow-Up', 'Event Registration', 'Email Campaigns'] },
];

const INTEGRATIONS = ['Microsoft 365', 'Google Workspace', 'QuickBooks', 'Square', 'Stripe', 'Salesforce', 'HubSpot', 'GoHighLevel', 'Twilio', 'Gmail', 'Outlook', 'Google Calendar', 'Zapier', 'Make', '+ Thousands More'];

const s = {
  page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { position: 'sticky', top: 0, zIndex: 100, background: 'rgba(5,13,31,0.95)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 20, fontWeight: 800, color: '#00C2FF', letterSpacing: '-0.5px', textDecoration: 'none' },
  navRight: { display: 'flex', gap: 10, alignItems: 'center' },
  navBtn: { background: 'transparent', border: '1px solid #1E3A5F', color: '#94A3B8', borderRadius: 8, padding: '8px 16px', fontWeight: 600, fontSize: 14, cursor: 'pointer' },
  navBtnPrimary: { background: '#00C2FF', border: 'none', color: '#050D1F', borderRadius: 8, padding: '8px 16px', fontWeight: 700, fontSize: 14, cursor: 'pointer' },
  hero: { padding: '80px 24px 70px', maxWidth: 900, margin: '0 auto', textAlign: 'center' },
  badge: { display: 'inline-block', background: 'rgba(0,194,255,0.1)', border: '1px solid rgba(0,194,255,0.3)', color: '#00C2FF', borderRadius: 20, padding: '6px 16px', fontSize: 13, fontWeight: 600, marginBottom: 28, letterSpacing: '0.5px' },
  h1: { fontSize: 'clamp(30px,5vw,58px)', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-1px', marginBottom: 22 },
  heroSub: { fontSize: 'clamp(15px,2vw,19px)', color: '#94A3B8', maxWidth: 660, margin: '0 auto 36px' },
  heroBtns: { display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' },
  btnPrimary: { background: '#00C2FF', color: '#050D1F', border: 'none', borderRadius: 10, padding: '15px 30px', fontWeight: 800, fontSize: 16, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' },
  btnOutline: { background: 'transparent', color: '#F1F5F9', border: '1px solid #1E3A5F', borderRadius: 10, padding: '15px 30px', fontWeight: 600, fontSize: 16, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' },
  stats: { borderTop: '1px solid #1E3A5F', borderBottom: '1px solid #1E3A5F', background: '#0B1629', display: 'flex', flexWrap: 'wrap', justifyContent: 'center' },
  stat: { padding: '28px 40px', textAlign: 'center', borderRight: '1px solid #1E3A5F', flex: 1, minWidth: 150 },
  statNum: { fontSize: 32, fontWeight: 800, color: '#00C2FF' },
  statLabel: { fontSize: 13, color: '#94A3B8', marginTop: 4 },
  section: { padding: '70px 24px' },
  sectionInner: { maxWidth: 1100, margin: '0 auto' },
  sectionTag: { fontSize: 12, fontWeight: 700, letterSpacing: 2, color: '#00C2FF', textTransform: 'uppercase', marginBottom: 12 },
  h2: { fontSize: 'clamp(24px,4vw,40px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.5px', marginBottom: 14 },
  sectionSub: { fontSize: 17, color: '#94A3B8', maxWidth: 600, marginBottom: 48 },
  pillars: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 20 },
  pillar: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 16, padding: 28, position: 'relative', overflow: 'hidden' },
  pillarBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: 'linear-gradient(90deg,#00C2FF,#7C3AED)' },
  pillarIcon: { fontSize: 30, marginBottom: 14 },
  pillarH3: { fontSize: 19, fontWeight: 700, marginBottom: 10 },
  pillarP: { fontSize: 14, color: '#94A3B8', lineHeight: 1.65 },
  industrySection: { background: '#0B1629', borderTop: '1px solid #1E3A5F', borderBottom: '1px solid #1E3A5F' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 12 },
  card: (active) => ({ background: active ? 'rgba(0,194,255,0.06)' : '#0B1629', border: `1px solid ${active ? '#00C2FF' : '#1E3A5F'}`, borderRadius: 12, padding: '18px 14px', cursor: 'pointer', textAlign: 'center', transition: 'border-color 0.2s' }),
  cardIcon: { fontSize: 26, marginBottom: 8 },
  cardName: { fontSize: 12, fontWeight: 700, color: '#F1F5F9' },
  detail: { background: '#111E36', border: '1px solid #1E3A5F', borderRadius: 16, padding: 28, marginTop: 18 },
  detailH3: { fontSize: 21, fontWeight: 800, marginBottom: 6 },
  detailHeadline: { color: '#00C2FF', fontSize: 14, fontWeight: 600, marginBottom: 16 },
  tags: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  tag: { background: 'rgba(0,194,255,0.08)', border: '1px solid rgba(0,194,255,0.2)', color: '#00C2FF', borderRadius: 20, padding: '5px 13px', fontSize: 13 },
  steps: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 20 },
  step: { background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 16, padding: 28 },
  stepNum: { width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#00C2FF,#7C3AED)', color: '#fff', fontWeight: 800, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  stepH3: { fontSize: 17, fontWeight: 700, marginBottom: 8 },
  stepP: { fontSize: 14, color: '#94A3B8' },
  intSection: { background: '#0B1629', borderTop: '1px solid #1E3A5F' },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 32 },
  chip: { background: '#111E36', border: '1px solid #1E3A5F', borderRadius: 8, padding: '8px 15px', fontSize: 13, fontWeight: 600, color: '#94A3B8' },
  ctaSection: { textAlign: 'center', background: 'linear-gradient(135deg,rgba(0,194,255,0.08),rgba(124,58,237,0.08))', borderTop: '1px solid #1E3A5F', borderBottom: '1px solid #1E3A5F' },
  footer: { background: '#050D1F', borderTop: '1px solid #1E3A5F', padding: '24px', textAlign: 'center', fontSize: 13, color: '#64748B' },
};

export default function LandingPage() {
  const navigate = useNavigate();
  const [activeIndustry, setActiveIndustry] = useState(null);

  const toggleIndustry = (id) => {
    setActiveIndustry(prev => prev === id ? null : id);
    if (activeIndustry !== id) {
      setTimeout(() => document.getElementById('industry-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    }
  };

  const active = INDUSTRIES.find(i => i.id === activeIndustry);

  return (
    <div style={s.page}>
      {/* Nav */}
      <nav style={s.nav}>
        <div style={s.logo}>⚡ IntakeAI</div>
        <div style={s.navRight}>
          <button style={s.navBtn} onClick={() => navigate('/auth/login')}>Sign In</button>
          <button style={s.navBtnPrimary} onClick={() => navigate('/auth/signup')}>Get Started</button>
        </div>
      </nav>

      {/* Hero */}
      <div style={s.hero}>
        <div style={s.badge}>AI AUTOMATION FOR EVERY INDUSTRY</div>
        <h1 style={s.h1}>
          We Automate Your Business to{' '}
          <span style={{ color: '#00C2FF' }}>Save Time</span> and{' '}
          <span style={{ color: '#00C2FF' }}>Save Money</span>
        </h1>
        <p style={s.heroSub}>
          We build custom AI automations that answer phones, capture leads, schedule appointments, follow up with customers, automate paperwork, and connect the software you already use.
        </p>
        <div style={s.heroBtns}>
          <button style={s.btnPrimary} onClick={() => navigate('/auth/signup')}>Get a Free Automation Review</button>
          <button style={s.btnOutline} onClick={() => document.getElementById('industries')?.scrollIntoView({ behavior: 'smooth' })}>See All Industries</button>
        </div>
      </div>

      {/* Stats */}
      <div style={s.stats}>
        {[['20+','Industries Served'],['40%','Average Time Saved'],['24/7','Your Business Never Sleeps'],['$0','Cost to Get Started']].map(([num, label], i, arr) => (
          <div key={label} style={{ ...s.stat, borderRight: i < arr.length - 1 ? '1px solid #1E3A5F' : 'none' }}>
            <div style={s.statNum}>{num}</div>
            <div style={s.statLabel}>{label}</div>
          </div>
        ))}
      </div>

      {/* Pillars */}
      <section style={s.section}>
        <div style={s.sectionInner}>
          <div style={s.sectionTag}>What We Do</div>
          <h2 style={s.h2}>Three Questions Every Business Owner Asks</h2>
          <div style={s.pillars}>
            {[
              { icon: '🎯', title: 'Who is this for?', body: 'Any business that takes calls, books appointments, follows up with customers, or drowns in repetitive tasks. Law firms, contractors, medical offices, restaurants, retail — if you\'re doing it manually, we can automate it.' },
              { icon: '⚙️', title: 'What do we automate?', body: 'Phone answering, lead capture, appointment scheduling, customer follow-up, document collection, invoice reminders, CRM updates, review requests — and thousands of custom workflows specific to your business.' },
              { icon: '📈', title: 'What results do you get?', body: 'Fewer missed leads. Less time on the phone. Lower staffing costs. Customers who feel taken care of without you lifting a finger. More revenue from the same amount of work.' },
            ].map(({ icon, title, body }) => (
              <div key={title} style={s.pillar}>
                <div style={s.pillarBar} />
                <div style={s.pillarIcon}>{icon}</div>
                <h3 style={s.pillarH3}>{title}</h3>
                <p style={s.pillarP}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Industries */}
      <section id="industries" style={{ ...s.section, ...s.industrySection }}>
        <div style={s.sectionInner}>
          <div style={s.sectionTag}>Who We Serve</div>
          <h2 style={s.h2}>Pick Your Industry</h2>
          <p style={s.sectionSub}>Click any industry to see exactly what we automate for you.</p>

          <div style={s.grid}>
            {INDUSTRIES.map(ind => (
              <div key={ind.id} style={s.card(activeIndustry === ind.id)} onClick={() => toggleIndustry(ind.id)}>
                <div style={s.cardIcon}>{ind.icon}</div>
                <div style={s.cardName}>{ind.name}</div>
              </div>
            ))}
          </div>

          {active && (
            <div id="industry-detail" style={s.detail}>
              <h3 style={s.detailH3}>{active.icon} {active.name}</h3>
              <div style={s.detailHeadline}>{active.headline}</div>
              <div style={s.tags}>
                {active.services.map(svc => <span key={svc} style={s.tag}>{svc}</span>)}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section style={s.section}>
        <div style={s.sectionInner}>
          <div style={s.sectionTag}>The Process</div>
          <h2 style={s.h2}>How It Works</h2>
          <p style={s.sectionSub}>Four simple steps from conversation to running automation.</p>
          <div style={s.steps}>
            {[
              { n: '1', title: 'Free Consultation', body: 'We talk about your business, what\'s taking too long, and where you\'re losing leads or revenue. No pressure, no sales pitch.' },
              { n: '2', title: 'We Build Your Automation', body: 'We design and build a custom automation system around your exact business — your tools, your workflows, your customers.' },
              { n: '3', title: 'We Install It', body: 'We connect everything and turn it on. You don\'t touch any code or tech. We handle all of it.' },
              { n: '4', title: 'We Monitor and Improve', body: 'We watch it run, fix anything that breaks, and keep making it better. You get results — we do the work.' },
            ].map(({ n, title, body }) => (
              <div key={n} style={s.step}>
                <div style={s.stepNum}>{n}</div>
                <h3 style={s.stepH3}>{title}</h3>
                <p style={s.stepP}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section style={{ ...s.section, ...s.intSection }}>
        <div style={{ ...s.sectionInner, textAlign: 'center' }}>
          <div style={s.sectionTag}>We Connect With Everything</div>
          <h2 style={s.h2}>Your Tools. Your Software. Already Connected.</h2>
          <p style={{ ...s.sectionSub, margin: '0 auto' }}>We integrate with the software you already use — no switching, no learning curve.</p>
          <div style={s.chips}>
            {INTEGRATIONS.map(name => <div key={name} style={s.chip}>{name}</div>)}
          </div>
        </div>
      </section>

      {/* BrantVale World News */}
      <section style={{ ...s.section, background: '#050D1F', borderTop: '1px solid #1E3A5F' }}>
        <div style={s.sectionInner}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 48, alignItems: 'center' }}>
            <div>
              <div style={{ ...s.sectionTag, marginBottom: 12 }}>BrantVale</div>
              <h2 style={{ ...s.h2, marginBottom: 14 }}>The Reading Community That Grows With Your Kids</h2>
              <p style={{ color: '#94A3B8', fontSize: 16, lineHeight: 1.7, marginBottom: 28 }}>
                BrantVale is an online reading community built around children's books — starting with third graders. Eight reading rooms. Weekly Zoom meetings. A newsroom. A place where 8-year-olds become readers for life.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 32 }}>
                {[
                  { icon: '📰', label: 'BrantVale World News', desc: 'Stories, announcements, and author features from the community' },
                  { icon: '🏠', label: 'The BrantVale House', desc: '8 reading rooms — from Young Readers to the Red Letter VIP Club' },
                  { icon: '🎬', label: 'Book Trailers', desc: 'AI-generated video trailers for every book in the series' },
                ].map(({ icon, label, desc }) => (
                  <div key={label} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 22, flexShrink: 0 }}>{icon}</span>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#F1F5F9', marginBottom: 2 }}>{label}</div>
                      <div style={{ fontSize: 13, color: '#64748B' }}>{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
              <button style={s.btnPrimary} onClick={() => navigate('/auth/signup')}>
                Join BrantVale →
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { tag: 'Announcement', title: 'BrantVale Launches Young Readers Initiative for Third Grade Classrooms', date: 'Jan 15, 2026' },
                { tag: 'Author', title: 'Meet the Author: The Story Behind the BrantVale Series', date: 'Feb 3, 2026' },
                { tag: 'News', title: 'Reading Challenge: 847 Books Logged in February', date: 'Mar 1, 2026' },
              ].map(({ tag, title, date }) => (
                <div key={title} style={{ background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 14, padding: '20px 22px', cursor: 'pointer' }} onClick={() => navigate('/auth/signup')}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ background: 'rgba(0,194,255,0.1)', color: '#00C2FF', border: '1px solid rgba(0,194,255,0.2)', borderRadius: 20, padding: '2px 10px', fontSize: 11, fontWeight: 700 }}>
                      {tag}
                    </span>
                    <span style={{ fontSize: 11, color: '#475569' }}>{date}</span>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#F1F5F9', lineHeight: 1.4 }}>{title}</div>
                </div>
              ))}
              <div style={{ textAlign: 'center', marginTop: 4 }}>
                <button style={{ background: 'none', border: 'none', color: '#00C2FF', fontSize: 13, fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/auth/signup')}>
                  Read all stories in BrantVale World News →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section style={{ ...s.section, ...s.ctaSection }}>
        <div style={{ ...s.sectionInner, textAlign: 'center' }}>
          <div style={s.sectionTag}>Get Started</div>
          <h2 style={s.h2}>Book Your Free Automation Consultation</h2>
          <p style={{ color: '#94A3B8', fontSize: 17, marginBottom: 32 }}>
            Tell us about your business. We'll show you exactly what we'd automate and what it would save you. Free, no obligation, no tech knowledge required.
          </p>
          <button style={{ ...s.btnPrimary, fontSize: 17, padding: '18px 38px' }} onClick={() => navigate('/auth/signup')}>
            Book My Free Consultation →
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer style={s.footer}>
        © 2026 IntakeAI · hello@myintakeai.com · (512) 676-8893
      </footer>
    </div>
  );
}
