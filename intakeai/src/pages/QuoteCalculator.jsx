import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Check, ArrowRight, Phone, Mail, Building2, Users, Zap, Shield, Clock, Star, MessageSquare, FileText } from 'lucide-react';

// Custom Enterprise pricing starts at 6 seats (Elite covers 1-5 at $499/mo).
// Base = Elite rate ($499) + each seat over 5 at $150/mo.
// Retainer base = Elite retainer ($1,500) + $250 per seat over 5.
const ELITE_BASE_MONTHLY  = 499;
const ELITE_SEATS         = 5;
const PER_SEAT            = 150;
const ELITE_RETAINER      = 1500;
const PER_SEAT_RET        = 250;
const MIN_SEATS           = 6;

const PRACTICE_AREAS = [
  'Personal Injury', 'Criminal Defense', 'Family Law', 'Immigration',
  'Employment Law', 'Estate Planning', 'Business Law', 'Real Estate',
  'Bankruptcy', 'Civil Litigation', 'DUI / Traffic', 'Medical Malpractice',
];

const BASE_DELIVERABLES = [
  { icon: Phone,        label: 'Rachel AI phone line provisioned & configured' },
  { icon: MessageSquare,label: 'Max AI chat widget deployed on your website' },
  { icon: FileText,     label: 'Firm knowledge base built (practice areas, FAQs, conflict rules)' },
  { icon: Shield,       label: 'Head attorney routing & alert preferences' },
  { icon: Zap,          label: 'AI reasoning engine calibrated to your firm' },
  { icon: Star,         label: 'Admin dashboard + reporting configured' },
  { icon: Clock,        label: 'Staff orientation session (30 min)' },
  { icon: Check,        label: 'QA testing + supervised go-live' },
];

const PER_SEAT_DELIVERABLES = [
  { icon: Users,        label: 'Attorney intake routing profile' },
  { icon: FileText,     label: 'Practice area question set configured' },
  { icon: Phone,        label: 'SMS + email alert preferences' },
  { icon: Clock,        label: 'Availability schedule & voicemail routing' },
  { icon: Shield,       label: 'Conflict check parameters' },
];

function calcMonthly(seats) {
  return ELITE_BASE_MONTHLY + Math.max(0, seats - ELITE_SEATS) * PER_SEAT;
}
function calcRetainer(seats) {
  return ELITE_RETAINER + Math.max(0, seats - ELITE_SEATS) * PER_SEAT_RET;
}
function calcAnnual(seats) {
  return calcMonthly(seats) * 12;
}

export default function QuoteCalculator() {
  const [seats,       setSeats]       = useState(6);
  const [areas,       setAreas]       = useState([]);
  const [firmName,    setFirmName]    = useState('');
  const [email,       setEmail]       = useState('');
  const [phone,       setPhone]       = useState('');
  const [notes,       setNotes]       = useState('');
  const [sending,     setSending]     = useState(false);
  const [sent,        setSent]        = useState(false);
  const [error,       setError]       = useState('');
  const [showBreakdown, setShowBreakdown] = useState(false);

  const monthly  = calcMonthly(seats);
  const retainer = calcRetainer(seats);
  const annual   = calcAnnual(seats);

  function toggleArea(a) {
    setAreas(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!firmName.trim() || !email.trim()) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seats, areas, firmName, email, phone, notes, monthly, retainer, annual }),
      });
      if (!res.ok) throw new Error('Failed to send');
      setSent(true);
    } catch {
      setError('Something went wrong. Please email sales@brantvale.com directly.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Nav */}
      <nav className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <span className="font-black text-white text-lg tracking-tight">Brantvale</span>
        </a>
        <a href="/#pricing" className="text-sm text-gray-400 hover:text-white transition-colors">â† Back to Pricing</a>
      </nav>

      <div className="max-w-6xl mx-auto px-4 py-12 md:py-20">
        {/* Header */}
        <div className="text-center mb-12">
          <p className="text-xs font-black tracking-widest text-violet-400 uppercase mb-3">Custom Enterprise Quote</p>
          <h1 className="text-3xl md:text-5xl font-black text-white mb-4">
            Build your firm's quote
          </h1>
          <p className="text-gray-400 max-w-xl mx-auto text-lg mb-6">
            For firms with 6 or more attorneys. Configure your seats and see the exact monthly cost, setup retainer, and every deliverable included.
          </p>
          {/* Redirect banner for smaller firms */}
          <div className="inline-flex items-center gap-3 bg-gray-900 border border-gray-700 rounded-xl px-5 py-3 text-sm">
            <span className="text-gray-400">1â€“5 attorneys?</span>
            <a href="/#pricing" className="text-violet-400 font-bold hover:text-violet-300 transition-colors">
              Our Starter, Pro &amp; Elite plans cover you â†’
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

          {/* â”€â”€ LEFT: Configurator â”€â”€ */}
          <div className="space-y-6">

            {/* Seat slider */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <label className="block text-xs font-black tracking-widest text-violet-400 uppercase mb-4">
                Number of Attorney Seats
              </label>
              <div className="flex items-center gap-4 mb-4">
                <button
                  onClick={() => setSeats(s => Math.max(MIN_SEATS, s - 1))}
                  className="w-10 h-10 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-black text-xl flex items-center justify-center transition-colors"
                >âˆ’</button>
                <div className="flex-1 text-center">
                  <span className="text-5xl font-black text-white">{seats}</span>
                  <span className="text-gray-400 ml-2 text-lg">attorney{seats !== 1 ? 's' : ''}</span>
                </div>
                <button
                  onClick={() => setSeats(s => Math.min(25, s + 1))}
                  className="w-10 h-10 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-black text-xl flex items-center justify-center transition-colors"
                >+</button>
              </div>
              <input
                type="range" min={MIN_SEATS} max={25} value={seats}
                onChange={e => setSeats(Number(e.target.value))}
                className="w-full accent-violet-500"
              />
              <div className="flex justify-between text-xs text-gray-600 mt-1">
                <span>6</span><span>25</span>
              </div>

              {/* Live price pills */}
              <div className="grid grid-cols-2 gap-3 mt-6">
                <div className="bg-gray-800 rounded-xl p-4 text-center">
                  <p className="text-xs text-gray-500 mb-1">Monthly</p>
                  <p className="text-2xl font-black text-white">${monthly.toLocaleString()}</p>
                  <p className="text-xs text-gray-500">/month</p>
                </div>
                <div className="bg-violet-900/40 border border-violet-700/40 rounded-xl p-4 text-center">
                  <p className="text-xs text-gray-400 mb-1">Setup Retainer</p>
                  <p className="text-2xl font-black text-violet-300">${retainer.toLocaleString()}</p>
                  <p className="text-xs text-gray-500">one-time</p>
                </div>
              </div>

              <div className="mt-3 bg-gray-800/50 rounded-xl p-3 space-y-1">
                <p className="text-xs text-gray-500 text-center">
                  Elite base $499/mo + {seats - ELITE_SEATS} seat{seats - ELITE_SEATS !== 1 ? 's' : ''} Ã— $150 = <span className="text-white font-bold">${monthly.toLocaleString()}/mo</span>
                </p>
                <p className="text-xs text-gray-600 text-center">
                  Retainer: $1,500 base + {seats - ELITE_SEATS} Ã— $250 = <span className="text-violet-400 font-bold">${retainer.toLocaleString()} one-time</span>
                </p>
              </div>
            </div>

            {/* Practice areas */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <label className="block text-xs font-black tracking-widest text-violet-400 uppercase mb-4">
                Practice Areas <span className="text-gray-600 normal-case font-normal">(select all that apply)</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PRACTICE_AREAS.map(a => (
                  <button
                    key={a}
                    onClick={() => toggleArea(a)}
                    className={`text-left text-xs px-3 py-2 rounded-lg border transition-colors ${
                      areas.includes(a)
                        ? 'bg-violet-600/20 border-violet-500 text-violet-300'
                        : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    {areas.includes(a) && <span className="mr-1">âœ“</span>}{a}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact form */}
            {!sent ? (
              <form onSubmit={handleSubmit} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                <label className="block text-xs font-black tracking-widest text-violet-400 uppercase mb-2">
                  Send This Quote to Me
                </label>
                <div className="grid grid-cols-1 gap-4">
                  <div className="relative">
                    <Building2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input
                      required
                      value={firmName}
                      onChange={e => setFirmName(e.target.value)}
                      placeholder="Firm name"
                      className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 pl-9 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="relative">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input
                      required type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="Email address"
                      className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 pl-9 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="relative">
                    <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="Phone (optional)"
                      className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 pl-9 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <textarea
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Anything specific you need? (optional)"
                    rows={3}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
                  />
                </div>
                {error && <p className="text-red-400 text-xs">{error}</p>}
                <button
                  type="submit" disabled={sending}
                  className="w-full py-4 rounded-xl font-black text-sm bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white flex items-center justify-center gap-2 transition-colors"
                >
                  {sending ? 'Sendingâ€¦' : <>Send My Custom Quote <ArrowRight size={16} /></>}
                </button>
                <p className="text-xs text-gray-600 text-center">No obligation. We'll follow up within one business day.</p>
              </form>
            ) : (
              <div className="bg-green-900/30 border border-green-700/40 rounded-2xl p-8 text-center">
                <div className="text-4xl mb-3">âœ“</div>
                <h3 className="text-lg font-black text-white mb-2">Quote sent to {email}</h3>
                <p className="text-gray-400 text-sm">Our team will follow up within one business day to walk through it with you.</p>
                <p className="text-gray-500 text-xs mt-4">Questions in the meantime? <a href="mailto:sales@brantvale.com" className="text-violet-400 hover:text-violet-300">sales@brantvale.com</a></p>
              </div>
            )}
          </div>

          {/* â”€â”€ RIGHT: What's Included â”€â”€ */}
          <div className="space-y-6 lg:sticky lg:top-8">

            {/* Price summary card */}
            <div className="bg-gradient-to-br from-violet-900/60 to-indigo-900/40 border border-violet-700/40 rounded-2xl p-6">
              <p className="text-xs font-black tracking-widest text-violet-400 uppercase mb-4">Your Quote Summary</p>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-300 text-sm">Monthly subscription</span>
                  <span className="text-white font-black">${monthly.toLocaleString()}/mo</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-300 text-sm">Annual value</span>
                  <span className="text-gray-300 font-bold">${annual.toLocaleString()}/yr</span>
                </div>
                <div className="border-t border-violet-700/30 pt-3 flex justify-between items-center">
                  <span className="text-gray-300 text-sm">Setup retainer (one-time)</span>
                  <span className="text-violet-300 font-black">${retainer.toLocaleString()}</span>
                </div>
                <div className="border-t border-violet-700/30 pt-3">
                  <div className="flex justify-between items-center">
                    <span className="text-white font-bold text-sm">Total first month</span>
                    <span className="text-white font-black text-lg">${(monthly + retainer).toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 text-right">Then ${monthly.toLocaleString()}/mo</p>
                </div>
              </div>

              {seats >= 5 && (
                <div className="mt-4 bg-amber-400/10 border border-amber-400/20 rounded-xl px-4 py-3">
                  <p className="text-xs text-amber-300 font-bold">ðŸ† Multi-attorney firm â€” dedicated account manager included</p>
                </div>
              )}
            </div>

            {/* What the retainer covers */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <button
                onClick={() => setShowBreakdown(!showBreakdown)}
                className="flex items-center justify-between w-full"
              >
                <div>
                  <p className="text-xs font-black tracking-widest text-violet-400 uppercase mb-1">What the Retainer Covers</p>
                  <p className="text-sm text-gray-400">Every deliverable, spelled out</p>
                </div>
                {showBreakdown ? <ChevronUp size={18} className="text-gray-500" /> : <ChevronDown size={18} className="text-gray-500" />}
              </button>

              <div className={`mt-5 space-y-5 ${showBreakdown ? '' : ''}`}>
                {/* Base setup */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs font-black px-2 py-0.5 rounded bg-violet-900/60 text-violet-300 uppercase tracking-wide">Base â€” $1,500</span>
                    <span className="text-xs text-gray-500">full platform setup for up to 5 attorneys</span>
                  </div>
                  <ul className="space-y-2">
                    {BASE_DELIVERABLES.map(({ icon: Icon, label }) => (
                      <li key={label} className="flex items-start gap-2 text-xs text-gray-300">
                        <Icon size={13} className="text-violet-400 mt-0.5 flex-shrink-0" />
                        <span>{label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {seats > ELITE_SEATS && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-xs font-black px-2 py-0.5 rounded bg-indigo-900/60 text-indigo-300 uppercase tracking-wide">Seats over 5 â€” $250 Ã— {seats - ELITE_SEATS}</span>
                      <span className="text-xs text-gray-500">= ${((seats - ELITE_SEATS) * 250).toLocaleString()} additional</span>
                    </div>
                    <ul className="space-y-2">
                      {PER_SEAT_DELIVERABLES.map(({ icon: Icon, label }) => (
                        <li key={label} className="flex items-start gap-2 text-xs text-gray-300">
                          <Icon size={13} className="text-indigo-400 mt-0.5 flex-shrink-0" />
                          <span>{label} <span className="text-gray-600">Ã— {seats - ELITE_SEATS} attorney{seats - ELITE_SEATS > 1 ? 's' : ''}</span></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="border-t border-gray-800 pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">Total retainer</span>
                    <span className="text-sm font-black text-white">${retainer.toLocaleString()} one-time</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">Monthly after go-live</span>
                    <span className="text-sm font-black text-white">${monthly.toLocaleString()}/mo</span>
                  </div>
                  <p className="text-xs text-gray-600 mt-2">
                    Retainer invoiced before setup begins. Monthly billing starts on go-live day.
                  </p>
                </div>
              </div>
            </div>

            {/* Why it's worth it */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <p className="text-xs font-black tracking-widest text-gray-500 uppercase mb-4">The Math</p>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Brantvale ({seats} seat{seats > 1 ? 's' : ''})</span>
                  <span className="text-white font-bold">${monthly}/mo + ${retainer} setup</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Receptionist salary ({seats} FTE)</span>
                  <span className="text-red-400 font-bold">${(seats * 3750).toLocaleString()}/mo + benefits</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Smith.ai equivalent ({seats} attorneys)</span>
                  <span className="text-red-400 font-bold">${(seats * 500).toLocaleString()}+/mo + per-call fees</span>
                </div>
                <div className="border-t border-gray-800 pt-3 flex justify-between text-sm">
                  <span className="text-green-400 font-bold">Monthly savings vs receptionists</span>
                  <span className="text-green-400 font-black">${((seats * 3750) - monthly).toLocaleString()}/mo</span>
                </div>
              </div>
            </div>

            {/* Practice areas summary */}
            {areas.length > 0 && (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                <p className="text-xs font-black tracking-widest text-violet-400 uppercase mb-3">Configured For</p>
                <div className="flex flex-wrap gap-2">
                  {areas.map(a => (
                    <span key={a} className="text-xs px-3 py-1 rounded-full bg-violet-900/40 border border-violet-700/30 text-violet-300">{a}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
