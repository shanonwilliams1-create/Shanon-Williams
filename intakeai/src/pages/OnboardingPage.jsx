import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Scale, ChevronRight, ChevronLeft, Copy, Check, ChevronDown, ChevronUp, Calendar, Plus, Trash2, Lock } from 'lucide-react';

const PRACTICES = [
  'Personal Injury', 'Criminal Defense', 'DUI / DWI', 'Family Law',
  'Immigration', "Workers' Compensation", 'Bankruptcy', 'Employment Law',
  'Medical Malpractice', 'Estate Planning', 'Real Estate Law', 'Civil Litigation',
];

const ROLES = [
  { value: 'managing_partner', label: 'Managing Partner', badge: '#92400e', bg: '#fffbeb', desc: 'Dashboard access only — not in lead rotation' },
  { value: 'partner',          label: 'Partner',          badge: '#b45309', bg: '#fef3c7', desc: 'Notified on urgent leads only (score 80+)' },
  { value: 'senior_associate', label: 'Senior Associate', badge: '#1d4ed8', bg: '#eff6ff', desc: 'Full lead rotation and all alerts' },
  { value: 'associate',        label: 'Associate',        badge: '#15803d', bg: '#f0fdf4', desc: 'Full lead rotation and all alerts' },
  { value: 'of_counsel',       label: 'Of Counsel',       badge: '#6d28d9', bg: '#f5f3ff', desc: 'Full lead rotation and all alerts' },
  { value: 'paralegal',        label: 'Paralegal',        badge: '#0e7490', bg: '#ecfeff', desc: 'Lead alerts and intake support' },
];

const TIMEZONES = [
  { value: 'America/New_York',    label: 'Eastern (ET)' },
  { value: 'America/Chicago',     label: 'Central (CT)' },
  { value: 'America/Denver',      label: 'Mountain (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific (PT)' },
  { value: 'America/Phoenix',     label: 'Arizona (no DST)' },
  { value: 'America/Anchorage',   label: 'Alaska (AKT)' },
  { value: 'Pacific/Honolulu',    label: 'Hawaii (HST)' },
];

// ── Which plans get each step ─────────────────────────────────────────────────
// starter: 2 steps — Firm Info + Your Account (no phone step, 1 attorney only)
// all others: 3 steps — Firm Info + Attorneys + Phone
const isStarter = (plan) => plan === 'starter';

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
      {hint && <p className="text-xs text-gray-400 mb-2">{hint}</p>}
      {children}
    </div>
  );
}

function Input({ value, onChange, placeholder, type = 'text', required }) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900
                 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
    />
  );
}

function CopyBox({ value }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };
  return (
    <div className="flex items-center gap-2 bg-gray-900 rounded-lg p-3">
      <code className="flex-1 text-green-400 text-xs break-all font-mono">{value}</code>
      <button onClick={copy}
        className="flex-shrink-0 flex items-center gap-1 px-3 py-1.5 bg-gray-700 hover:bg-gray-600
                   text-white text-xs rounded-md transition-colors">
        {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
      </button>
    </div>
  );
}

// ── Step 1: Firm Info (shared by all plans) ───────────────────────────────────
function StepFirmInfo({ data, update, togglePractice, plan }) {
  const starter = isStarter(plan);
  const count = parseInt(data.attorneyCount) || 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Tell us about your firm</h2>
        <p className="text-sm text-gray-500 mt-1">This personalizes your Brantvale account.</p>
      </div>

      {starter && (
        <div className="flex items-start gap-3 bg-violet-50 border border-violet-200 rounded-xl p-4">
          <span className="text-violet-500 text-lg flex-shrink-0">📋</span>
          <div>
            <p className="text-sm font-semibold text-violet-800">Starter Plan — Self-Serve</p>
            <p className="text-sm text-violet-700 mt-0.5">
              You'll manage your own intake through the dashboard. We'll give you an embeddable lead form to put on your website — new submissions land directly in your dashboard and trigger an email alert.
            </p>
          </div>
        </div>
      )}

      <Field label="Firm Name" hint="As it should appear to clients">
        <Input value={data.firmName} onChange={v => update('firmName', v)} placeholder="Smith & Associates Law" required />
      </Field>

      <Field label="Firm Website" hint="Optional — we'll reference it in your embed code">
        <Input value={data.website} onChange={v => update('website', v)} placeholder="https://smithlaw.com" />
      </Field>

      {!starter && (
        <Field label="How many attorneys are at your firm?">
          <Input type="number" value={data.attorneyCount} onChange={v => update('attorneyCount', v)} placeholder="e.g. 2" />
        </Field>
      )}

      {!starter && count >= 6 && (
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <span className="text-amber-500 text-lg flex-shrink-0">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">You qualify for the Enterprise plan</p>
            <p className="text-sm text-amber-700 mt-0.5">
              With {count}+ attorneys, Enterprise gives you per-seat AI bots, smart routing, returning client recognition, and a dedicated account manager. Pricing is custom — our team will reach out.
            </p>
          </div>
        </div>
      )}

      {!starter && count >= 2 && count <= 5 && (
        <div className="flex items-start gap-3 bg-indigo-50 border border-indigo-200 rounded-xl p-4">
          <span className="text-indigo-500 text-lg flex-shrink-0">ℹ️</span>
          <div>
            <p className="text-sm font-semibold text-indigo-800">Elite plan recommended</p>
            <p className="text-sm text-indigo-700 mt-0.5">
              With {count} attorneys, Elite ($499/mo) routes calls by practice area and case load, and recognizes returning clients automatically.
            </p>
          </div>
        </div>
      )}

      <Field label="Practice Areas" hint="Select all that apply">
        <div className="grid grid-cols-2 gap-2 mt-1">
          {PRACTICES.map(p => (
            <label key={p}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer text-sm transition-colors
                ${data.practiceAreas.includes(p)
                  ? 'border-violet-400 bg-violet-50 text-violet-700 font-medium'
                  : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
              <input type="checkbox" className="sr-only"
                checked={data.practiceAreas.includes(p)}
                onChange={() => togglePractice(p)} />
              {data.practiceAreas.includes(p) ? <Check size={13} className="text-violet-600 flex-shrink-0" /> : <span className="w-3.5" />}
              {p}
            </label>
          ))}
        </div>
      </Field>
    </div>
  );
}

// ── Calendar guide ────────────────────────────────────────────────────────────
const CALENDAR_GUIDES = [
  { name: 'Google Calendar', steps: ['Open Google Calendar on desktop', 'Hover your calendar name → click ⋮ → Settings', 'Scroll to "Integrate calendar"', 'Copy the "Secret address in iCal format" (.ics link)'] },
  { name: 'Outlook / Microsoft 365', steps: ['Go to outlook.com → Settings → Calendar → Shared calendars', 'Publish a calendar → Can view all details', 'Click Publish → copy the ICS link'] },
  { name: 'Apple iCloud', steps: ['Open Calendar → hover calendar → share icon', 'Check "Public Calendar" → copy the link', 'Change webcal:// to https://'] },
  { name: 'Calendly', steps: ['Log in → avatar → Profile → Calendar Sync', 'Copy your personal iCal feed URL (.ics)'] },
];

function CalendarGuide() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(null);
  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-700 font-medium">
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        How to find your calendar URL
      </button>
      {open && (
        <div className="mt-3 border border-gray-200 rounded-xl overflow-hidden">
          {CALENDAR_GUIDES.map((g, i) => (
            <div key={g.name} className={i > 0 ? 'border-t border-gray-100' : ''}>
              <button type="button" onClick={() => setActive(active === i ? null : i)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 text-left">
                {g.name}
                {active === i ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
              </button>
              {active === i && (
                <ol className="px-4 pb-4 space-y-1">
                  {g.steps.map((s, j) => (
                    <li key={j} className="flex gap-2 text-xs text-gray-600">
                      <span className="flex-shrink-0 w-4 h-4 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center font-bold text-[10px]">{j + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Attorney card ─────────────────────────────────────────────────────────────
function AttorneyCard({ atty, index, onChange, onRemove, canRemove, showRole = true }) {
  const [showCal, setShowCal] = useState(false);
  const role = ROLES.find(r => r.value === atty.role) || ROLES[3];

  return (
    <div className="border border-gray-200 rounded-xl p-4 space-y-3 bg-gray-50">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">
          {index === 0 ? 'Primary Contact' : `Attorney ${index + 1}`}
        </span>
        {canRemove && (
          <button type="button" onClick={onRemove}
            className="p-1 text-gray-400 hover:text-red-500 transition-colors">
            <Trash2 size={14} />
          </button>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name</label>
          <Input value={atty.name} onChange={v => onChange('name', v)} placeholder="Jane Smith" />
        </div>
        {showRole && (
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Role</label>
            <select value={atty.role} onChange={e => onChange('role', e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900
                         focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 bg-white">
              {ROLES.map(r => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {showRole && (
        <div className="flex items-center gap-2">
          <span className="text-xs px-2 py-0.5 rounded-full font-medium"
            style={{ background: role.bg, color: role.badge }}>
            {role.label}
          </span>
          <span className="text-xs text-gray-400">{role.desc}</span>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Email</label>
          <Input type="email" value={atty.email} onChange={v => onChange('email', v)}
            placeholder="jane@smithlaw.com" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Mobile (lead alerts)</label>
          <Input type="tel" value={atty.phone} onChange={v => onChange('phone', v)}
            placeholder="+1 555 000 0000" />
        </div>
      </div>

      {showRole && (
        <div className="rounded-lg border border-violet-100 bg-white p-3 space-y-2">
          <label className="flex items-start gap-2 text-xs text-gray-700 cursor-pointer">
            <input type="checkbox" checked={!!atty.liveTransfer}
              onChange={e => onChange('liveTransfer', e.target.checked)}
              className="mt-0.5 accent-violet-600" />
            <span>
              <span className="font-semibold text-gray-900">Accept live transfers from Rachel</span>
              <span className="ml-1 text-[10px] font-semibold text-violet-700 bg-violet-50 border border-violet-100 rounded px-1.5 py-0.5">Receptionist add-on</span>
              {' '}— during business hours, Rachel offers callers a transfer straight to this person when their calendar shows they're in the office.
            </span>
          </label>
          {atty.liveTransfer && (
            <div className="space-y-2">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Transfer number <span className="font-normal text-gray-400">(if different from mobile)</span>
                </label>
                <Input type="tel" value={atty.transferPhone || ''} onChange={v => onChange('transferPhone', v)}
                  placeholder="Direct line or cell" />
              </div>
              {!atty.calendarUrl && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-md px-2 py-1.5">
                  Connect this person&rsquo;s calendar below so Rachel can tell when they&rsquo;re in court or out of the office. Without it, she only checks their status and out-of-office dates.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div>
        <button type="button" onClick={() => setShowCal(s => !s)}
          className="flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-700 font-medium">
          <Calendar size={12} />
          {atty.calendarUrl ? 'Calendar connected ✓' : 'Connect calendar (optional)'}
          {showCal ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
        </button>
        {showCal && (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-gray-400">
              Paste an iCal URL — Brantvale reads your calendar live to check availability and set status automatically.
            </p>
            <Input value={atty.calendarUrl} onChange={v => onChange('calendarUrl', v)}
              placeholder="https://calendar.google.com/calendar/ical/.../basic.ics" />
            <CalendarGuide />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Step 2a: Starter account (1 attorney, no role picker) ────────────────────
function StepStarterAccount({ data, updateAttorney }) {
  const atty = data.attorneys[0];
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Your account</h2>
        <p className="text-sm text-gray-500 mt-1">
          You'll receive lead alerts here. Dashboard login will be sent to your email.
        </p>
      </div>

      <div className="space-y-4">
        <Field label="Your Full Name">
          <Input value={atty.name} onChange={v => updateAttorney(0, 'name', v)} placeholder="Jane Smith" required />
        </Field>
        <Field label="Email Address" hint="Lead alerts + dashboard link sent here">
          <Input type="email" value={atty.email} onChange={v => updateAttorney(0, 'email', v)}
            placeholder="jane@smithlaw.com" required />
        </Field>
        <Field label="Mobile Number" hint="Optional — receive SMS alerts for new leads">
          <Input type="tel" value={atty.phone} onChange={v => updateAttorney(0, 'phone', v)}
            placeholder="+1 555 000 0000" />
        </Field>
      </div>

      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm text-gray-600 space-y-1">
        <p className="font-semibold text-gray-700">What happens next:</p>
        <p>✓ We create your dashboard and send a login link to your email.</p>
        <p>✓ You get an embeddable lead form to copy onto your website.</p>
        <p>✓ Every new submission sends you an email (and optional SMS) alert.</p>
        <p>✓ You manage all leads directly from your dashboard.</p>
      </div>
    </div>
  );
}

// ── Step 2b: Multi-attorney alerts (Pro / Elite / Enterprise) ─────────────────
function StepAlerts({ data, updateAttorney, addAttorney, removeAttorney, plan }) {
  const maxSeats = plan === 'pro' ? 1 : plan === 'elite' ? 5 : null;
  const atLimit  = maxSeats !== null && data.attorneys.length >= maxSeats;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Your attorneys</h2>
        <p className="text-sm text-gray-500 mt-1">
          Add everyone who needs dashboard access and lead alerts. Each person gets a personal welcome email with a password setup link.
        </p>
        {maxSeats && (
          <p className="text-xs text-violet-600 font-semibold mt-2">
            {plan.charAt(0).toUpperCase() + plan.slice(1)} plan: up to {maxSeats} attorney seat{maxSeats > 1 ? 's' : ''}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {data.attorneys.map((atty, i) => (
          <AttorneyCard
            key={i}
            atty={atty}
            index={i}
            onChange={(field, val) => updateAttorney(i, field, val)}
            onRemove={() => removeAttorney(i)}
            canRemove={data.attorneys.length > 1}
            showRole={true}
          />
        ))}
      </div>

      {!atLimit && (
        <button type="button" onClick={addAttorney}
          className="flex items-center gap-2 text-sm text-violet-600 hover:text-violet-700 font-semibold
                     border border-violet-200 hover:border-violet-400 rounded-lg px-4 py-2.5 w-full
                     justify-center transition-colors bg-violet-50 hover:bg-violet-100">
          <Plus size={15} />
          Add another attorney
        </button>
      )}

      {atLimit && (
        <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <span>⚠️</span>
          <span>Seat limit reached for {plan} plan ({maxSeats} max). <a href="/onboarding?plan=elite" className="underline">Upgrade to Elite</a> for more seats.</span>
        </div>
      )}

      <p className="text-xs text-gray-400 text-center">
        You can add or remove attorneys later from the dashboard.
      </p>
    </div>
  );
}

// ── Step 3: Phone setup — Starter (simplified) ───────────────────────────────
function StepStarterPhone({ data, update }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Phone — Rachel</h2>
        <p className="text-sm text-gray-500 mt-1">
          Rachel answers every missed or after-hours call for you, collects the caller's name, case details, and contact info — then alerts you instantly.
        </p>
      </div>

      <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 space-y-1.5">
        <p className="text-sm font-semibold text-violet-800">How Rachel works on Starter</p>
        <p className="text-sm text-violet-700">• <strong>You're available during hours</strong> — call rings your phone directly</p>
        <p className="text-sm text-violet-700">• <strong>You're busy or after hours</strong> — Rachel answers in English or Spanish, does full intake, and books appointments</p>
        <p className="text-sm text-violet-700">• Every lead is emailed and texted to you the moment the call ends</p>
      </div>

      <Field label="Your timezone" hint="Used to know when business hours start and end.">
        <select value={data.timezone} onChange={e => update('timezone', e.target.value)}
          className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900
                     focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100">
          {TIMEZONES.map(tz => (
            <option key={tz.value} value={tz.value}>{tz.label}</option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Office opens">
          <input type="time" value={data.businessOpen}
            onChange={e => update('businessOpen', e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm
                       focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100" />
        </Field>
        <Field label="Office closes">
          <input type="time" value={data.businessClose}
            onChange={e => update('businessClose', e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm
                       focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100" />
        </Field>
      </div>

      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm text-gray-500">
        You'll get the Twilio webhook URL on the next screen. Setup takes about 5 minutes.
      </div>
    </div>
  );
}

// ── Step 3: Phone setup (Pro / Elite / Enterprise only) ───────────────────────
function StepPhone({ data, update }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Phone intake setup</h2>
        <p className="text-sm text-gray-500 mt-1">
          Give Brantvale a phone number to answer. Rachel handles every call 24/7 — in English or Spanish.
        </p>
      </div>

      <Field label="Your Office / Forward-To Number" hint="Business-hours calls ring here (leave blank for AI-only)">
        <Input type="tel" value={data.forwardNumber} onChange={v => update('forwardNumber', v)}
          placeholder="+1 555 000 0000" />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Business Hours Open">
          <input type="time" value={data.businessOpen}
            onChange={e => update('businessOpen', e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm
                       focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100" />
        </Field>
        <Field label="Business Hours Close">
          <input type="time" value={data.businessClose}
            onChange={e => update('businessClose', e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm
                       focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100" />
        </Field>
      </div>

      <Field label="Timezone">
        <select value={data.timezone} onChange={e => update('timezone', e.target.value)}
          className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900
                     focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100">
          {TIMEZONES.map(tz => (
            <option key={tz.value} value={tz.value}>{tz.label}</option>
          ))}
        </select>
      </Field>

      <Field label="Rachel's Voice">
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: 'Polly.Joanna', label: 'Female', desc: 'Professional American woman', icon: '👩' },
            { value: 'Polly.Matthew', label: 'Male',   desc: 'Professional American man',   icon: '👨' },
          ].map(opt => (
            <label key={opt.value}
              className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors
                ${data.voice === opt.value ? 'border-violet-500 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}>
              <input type="radio" name="voice" value={opt.value}
                checked={data.voice === opt.value}
                onChange={() => update('voice', opt.value)}
                className="sr-only" />
              <span className="text-2xl">{opt.icon}</span>
              <div>
                <p className={`text-sm font-bold ${data.voice === opt.value ? 'text-violet-700' : 'text-gray-800'}`}>{opt.label}</p>
                <p className="text-xs text-gray-500">{opt.desc}</p>
              </div>
              {data.voice === opt.value && <Check size={14} className="text-violet-600 ml-auto flex-shrink-0" />}
            </label>
          ))}
        </div>
      </Field>

      <Field label="Call Answering Mode">
        <div className="space-y-2">
          {[
            { value: 'afterhours', label: 'After hours only',              desc: 'AI answers when your office is closed. Calls during hours ring your number.' },
            { value: 'always',     label: 'Always on (full receptionist)', desc: 'AI answers every call 24/7 — replaces your receptionist completely.' },
          ].map(opt => (
            <label key={opt.value}
              className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors
                ${data.callMode === opt.value ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}>
              <input type="radio" name="callMode" value={opt.value}
                checked={data.callMode === opt.value}
                onChange={() => update('callMode', opt.value)}
                className="mt-0.5" />
              <div>
                <p className={`text-sm font-semibold ${data.callMode === opt.value ? 'text-violet-700' : 'text-gray-800'}`}>{opt.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
              </div>
            </label>
          ))}
        </div>
      </Field>

      <Field label="Appointment Booking" hint="Add-on — lets Rachel and Alex offer real open times and book a specific slot on the call, instead of just taking a message for a callback.">
        <label
          className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors
            ${data.apptBookingEnabled ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}>
          <input type="checkbox" checked={data.apptBookingEnabled}
            onChange={e => update('apptBookingEnabled', e.target.checked)}
            className="mt-0.5" />
          <div>
            <p className={`text-sm font-semibold ${data.apptBookingEnabled ? 'text-violet-700' : 'text-gray-800'}`}>Enable AI appointment booking</p>
            <p className="text-xs text-gray-500 mt-0.5">
              Uses each attorney's connected calendar when available (see "Connect calendar" above), otherwise offers a standard weekly slot pattern. Can be turned on later from the dashboard.
            </p>
          </div>
        </label>
      </Field>
    </div>
  );
}

// ── Done screen — Starter ─────────────────────────────────────────────────────
function DoneScreenStarter({ data, token, formUrl, webhookUrl }) {
  const iframeCode = `<iframe\n  src="${formUrl}"\n  width="100%"\n  height="560"\n  frameborder="0"\n  style="border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.08)"\n  title="Contact ${data.firmName || 'Our Firm'}">\n</iframe>`;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
            <Scale size={16} className="text-white" />
          </div>
          <span className="font-bold text-gray-900">Brantvale</span>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <Check size={32} className="text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">You're all set, {data.firmName || 'there'}!</h1>
          <p className="text-gray-500 mt-2">Your Brantvale Starter account is active. Here's everything you need.</p>
        </div>

        <div className="space-y-5">
          {/* Dashboard login */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h3 className="font-semibold text-gray-900 mb-1">Dashboard login sent</h3>
            <p className="text-sm text-gray-500">
              We emailed a login link to <strong>{data.attorneys[0]?.email}</strong>. Check your inbox — it includes your password setup link and full account details.
            </p>
          </div>

          {/* Embed code */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h3 className="font-semibold text-gray-900 mb-1">Your lead capture form</h3>
            <p className="text-sm text-gray-500 mb-3">
              Copy this iframe embed and paste it into any page on your website. When someone fills it out, you'll get an email (and SMS if you added your number) instantly.
            </p>
            <CopyBox value={iframeCode} />
            <p className="text-xs text-gray-400 mt-3">
              You can also link directly to your form: <span className="font-mono text-violet-600 break-all">{formUrl}</span>
            </p>
          </div>

          {/* Rachel phone webhook */}
          {webhookUrl && (
            <div className="bg-white border border-gray-200 rounded-xl p-6">
              <h3 className="font-semibold text-gray-900 mb-1">Rachel — your phone webhook URL</h3>
              <p className="text-sm text-gray-500 mb-3">
                Point any Twilio number at this URL and Rachel answers every missed or after-hours call, takes intake, and alerts you.
              </p>
              <CopyBox value={webhookUrl} />
              <div className="mt-4 space-y-1.5 text-sm text-gray-500">
                <p className="font-semibold text-gray-700">Twilio setup — 3 steps:</p>
                <p>1. Sign up at <strong>twilio.com</strong> and buy a local phone number.</p>
                <p>2. Go to <strong>Phone Numbers → Active Numbers</strong> → click your number.</p>
                <p>3. Under <strong>Voice Configuration</strong>, paste the URL above (POST method) and save.</p>
              </div>
              <p className="text-xs text-gray-400 mt-3">
                Hours: <strong>{data.businessOpen}–{data.businessClose}</strong>
                {' · '}{TIMEZONES.find(t => t.value === data.timezone)?.label}
              </p>
            </div>
          )}

          {/* What you get */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h3 className="font-semibold text-gray-900 mb-3">Your Lead Capture Widget includes</h3>
            <div className="space-y-2 text-sm text-gray-600">
              <p>✓ Lead capture form — embed on any website</p>
              <p>✓ Optional appointment scheduling built in</p>
              <p>✓ Instant email + SMS alert on every submission</p>
              <p>✓ Full lead management dashboard</p>
              <p>✓ <strong>$99 setup paid</strong> — $19.99/month billed monthly, cancel anytime</p>
            </div>
          </div>

          {/* Upgrade CTA */}
          <div className="bg-violet-50 border border-violet-200 rounded-xl p-5 text-center">
            <p className="text-sm font-semibold text-violet-800 mb-1">Ready for more?</p>
            <p className="text-sm text-violet-700 mb-3">
              Upgrade to <strong>Pro</strong> to get Rachel — our AI receptionist — managing your intake 24/7 by phone and chat, fully handled by Brantvale — no extra setup on your end.
            </p>
            <a href="/onboarding?plan=pro"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-violet-600 hover:bg-violet-700
                         text-white text-sm font-semibold rounded-lg transition-colors">
              Upgrade to Pro <ChevronRight size={15} />
            </a>
          </div>

          <div className="text-center">
            <a href="/" className="text-sm text-violet-600 hover:text-violet-700 font-medium">
              ← Back to Brantvale
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Done screen — Pro / Elite / Enterprise ────────────────────────────────────
function DoneScreenManaged({ plan, data, webhookUrl, statusPageUrl, provisionedNumber, activating, activateError }) {
  const planLabel = { pro: 'Pro', elite: 'Elite', enterprise: 'Enterprise' }[plan] || plan;
  const isEnterprise = plan === 'enterprise';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
            <Scale size={16} className="text-white" />
          </div>
          <span className="font-bold text-gray-900">Brantvale</span>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <Check size={32} className="text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">You're all set, {data.firmName || 'there'}!</h1>
          <p className="text-gray-500 mt-2">Your Brantvale {planLabel} account is active.</p>
        </div>

        <div className="space-y-5">
          {/* Payment verification status */}
          {activating && !activateError && (
            <div className="flex items-center gap-3 bg-violet-50 border border-violet-200 rounded-xl p-4">
              <div className="w-4 h-4 border-2 border-violet-400 border-t-transparent rounded-full animate-spin flex-shrink-0" />
              <p className="text-sm text-violet-800 font-medium">Confirming your payment with Square…</p>
            </div>
          )}
          {activateError && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-sm text-amber-800">{activateError}</p>
            </div>
          )}

          {/* Confirmation email */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h3 className="font-semibold text-gray-900 mb-1">Confirmation sent</h3>
            <p className="text-sm text-gray-500">
              We've emailed your full setup details to <strong>{data.attorneys[0]?.email}</strong>. Check that inbox — it includes password setup links for all attorneys.
            </p>
          </div>

          {/* ── Provisioned phone number — shown if auto-provisioning succeeded ── */}
          {provisionedNumber && !isEnterprise && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-6">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                  <Check size={13} className="text-white" />
                </div>
                <h3 className="font-semibold text-green-900">Your dedicated Brantvale phone number is ready</h3>
              </div>
              <p className="text-sm text-green-800 mb-3">
                This number is already configured. Rachel will answer every call according to your hours and settings.
              </p>
              <CopyBox value={provisionedNumber} />
              <div className="mt-4 space-y-1.5 text-sm text-green-800">
                <p className="font-semibold">One step to go live:</p>
                <p>1. Log into your phone carrier or Twilio account.</p>
                <p>2. Set your office number to <strong>forward unanswered calls</strong> to <strong>{provisionedNumber}</strong>.</p>
                <p>3. Done — Rachel takes every overflow call from there.</p>
              </div>
              <p className="text-xs text-green-700 mt-3">
                Mode: <strong>{data.callMode === 'always' ? 'Always-on' : 'After hours only'}</strong>
                {data.forwardNumber && <> · Fall-through to: <strong>{data.forwardNumber}</strong></>}
                {' · '}{TIMEZONES.find(t => t.value === data.timezone)?.label}
                {' · '}{data.businessOpen}–{data.businessClose}
              </p>
            </div>
          )}

          {/* Fallback: team will provision (no auto-provisioned number) */}
          {!provisionedNumber && !isEnterprise && (
            <div className="bg-white border border-gray-200 rounded-xl p-6">
              <h3 className="font-semibold text-gray-900 mb-2">Your dedicated phone number</h3>
              <div className="space-y-1.5 text-sm text-gray-600">
                <p>✓ Our team will provision your dedicated Brantvale phone number and email it to you within <strong>one business day</strong>.</p>
                <p>✓ You'll then forward your office line to that number — Rachel handles every call from there.</p>
                <p>✓ No technical configuration required on your end.</p>
              </div>
            </div>
          )}

          {/* Webhook URL — useful if they have their own Twilio number */}
          {webhookUrl && !isEnterprise && (
            <div className="bg-white border border-gray-200 rounded-xl p-6">
              <h3 className="font-semibold text-gray-900 mb-1">Rachel's Webhook URL</h3>
              <p className="text-sm text-gray-500 mb-3">
                If you have your own Twilio number, point its Voice Webhook here (POST) and Rachel answers those calls too.
              </p>
              <CopyBox value={webhookUrl} />
            </div>
          )}

          {/* Attorney status page */}
          {statusPageUrl && (
            <div className="bg-white border border-gray-200 rounded-xl p-6">
              <h3 className="font-semibold text-gray-900 mb-1">Attorney Status Page</h3>
              <p className="text-sm text-gray-500 mb-3">
                Bookmark this on your phone. Tap it any time to set yourself as Available, With a Client, In Court, or Out of Office. Brantvale reads this live on every inbound call.
              </p>
              <CopyBox value={statusPageUrl} />
              <p className="text-xs text-gray-400 mt-2">
                Open on your phone → tap "Add to Home Screen" for one-tap access.
              </p>
            </div>
          )}

          {/* Enterprise: custom onboarding */}
          {isEnterprise && (
            <div className="bg-white border border-gray-200 rounded-xl p-6">
              <h3 className="font-semibold text-gray-900 mb-3">What happens next</h3>
              <div className="space-y-2 text-sm text-gray-600">
                <p>✓ Confirmation email sent to <strong>{data.attorneys[0]?.email}</strong>.</p>
                <p>✓ A member of our team will reach out within <strong>2 business days</strong> to schedule your custom onboarding call.</p>
                <p>✓ We'll build your intake flow, configure per-seat bots for each attorney, and test end-to-end before go-live.</p>
                <p className="text-xs text-gray-400 mt-2">Questions? <a href="/contact" className="text-violet-600">hello@brantvale.com</a> — we're here.</p>
              </div>
            </div>
          )}

          <div className="text-center">
            <a href="/attorney/login" className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors">
              Go to your dashboard <ChevronRight size={15} />
            </a>
            <p className="text-xs text-gray-400 mt-3">
              Questions? <a href="/contact" className="text-violet-600">hello@brantvale.com</a> · We reply same day.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Step 4: Payment ───────────────────────────────────────────────────────────
const PLAN_DISPLAY = {
  starter: { name: 'Lead Capture Widget', price: '$99 setup', trial: '$19.99/month after setup — cancel anytime' },
  pro:     { name: 'Pro',                 price: '$299/mo', trial: 'First month free — no charge today' },
  elite:   { name: 'Elite',               price: '$499/mo', trial: 'First month free — no charge today' },
};

function StepPayment({ plan }) {
  const planInfo = PLAN_DISPLAY[plan] || { name: plan, price: '', trial: '' };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Payment</h2>
        <p className="text-sm text-gray-500 mt-1">
          Click "Sign up" below and you'll be taken to Square's secure checkout.
        </p>
      </div>

      {/* Plan summary */}
      <div className="bg-violet-50 border border-violet-200 rounded-xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold text-violet-900">Brantvale {planInfo.name}</p>
            {planInfo.trial && (
              <p className="text-sm text-green-700 font-medium mt-0.5">{planInfo.trial}</p>
            )}
          </div>
          <span className="text-lg font-bold text-violet-700">{planInfo.price}</span>
        </div>
      </div>

      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2">
        <p className="text-sm text-gray-700 font-medium">What happens next:</p>
        <ul className="text-sm text-gray-500 space-y-1">
          <li>✓ Your account is created</li>
          <li>✓ You're redirected to Square's secure checkout</li>
          <li>✓ Enter your card — no charge for 30 days</li>
          <li>✓ You're brought back to your dashboard, fully active</li>
        </ul>
      </div>

      <div className="flex items-center gap-2 text-xs text-gray-400">
        <Lock size={12} />
        Payments secured by Square. We never store your card number.
      </div>
    </div>
  );
}

// ── Main onboarding page ──────────────────────────────────────────────────────
export default function OnboardingPage() {
  const [params] = useSearchParams();
  const plan = params.get('plan') || 'starter';
  const starter = isStarter(plan);

  // Step definitions differ by plan
  // Enterprise: 3 steps (no payment — custom billing handled manually)
  // All others: 4 steps — last step is Payment
  const showPayment = plan !== 'enterprise';
  const steps = starter
    ? [{ n: 1, label: 'Firm Info' }, { n: 2, label: 'Your Account' }, { n: 3, label: 'Phone Setup' }, ...(showPayment ? [{ n: 4, label: 'Payment' }] : [])]
    : [{ n: 1, label: 'Firm Info' }, { n: 2, label: 'Attorneys'   }, { n: 3, label: 'Phone'      }, ...(showPayment ? [{ n: 4, label: 'Payment' }] : [])];
  const lastStep = steps[steps.length - 1].n;

  const [step, setStep]       = useState(1);
  const [loading, setLoading] = useState(false);
  const [token, setToken]     = useState(null);
  const [statusPageUrl, setStatusPageUrl]       = useState('');
  const [provisionedNumber, setProvisionedNumber] = useState('');
  const [sqConfig, setSqConfig]   = useState(null);
  const [cardError, setCardError] = useState('');
  const cardRef = useRef(null);

  const [data, setData] = useState({
    firmName:       '',
    website:        '',
    attorneyCount:  '',
    practiceAreas:  [],
    attorneys:      [{ name: '', email: '', phone: '', role: 'associate', calendarUrl: '', liveTransfer: false, transferPhone: '' }],
    voice:          'Polly.Joanna',
    forwardNumber:  '',
    timezone:       'America/Chicago',
    businessOpen:   '09:00',
    businessClose:  '17:00',
    callMode:       'afterhours',
    apptBookingEnabled: false,
  });

  const update = (field, value) => setData(d => ({ ...d, [field]: value }));

  const togglePractice = (p) => setData(d => ({
    ...d,
    practiceAreas: d.practiceAreas.includes(p)
      ? d.practiceAreas.filter(x => x !== p)
      : [...d.practiceAreas, p],
  }));

  const updateAttorney = (i, field, val) => setData(d => {
    const attorneys = [...d.attorneys];
    attorneys[i] = { ...attorneys[i], [field]: val };
    return { ...d, attorneys };
  });

  const maxSeats = plan === 'pro' ? 1 : plan === 'elite' ? 5 : null;

  const addAttorney = () => {
    if (maxSeats !== null && data.attorneys.length >= maxSeats) return;
    setData(d => ({
      ...d,
      attorneys: [...d.attorneys, { name: '', email: '', phone: '', role: 'associate', calendarUrl: '', liveTransfer: false, transferPhone: '' }],
    }));
  };

  const removeAttorney = (i) => setData(d => ({
    ...d,
    attorneys: d.attorneys.filter((_, idx) => idx !== i),
  }));

  const [activating, setActivating] = useState(false);
  const [activateError, setActivateError] = useState('');

  const fireProActivate = async (clientToken, planKey, attempt = 1) => {
    setActivating(true);
    setActivateError('');
    try {
      const res = await fetch('/api/pro-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_token: clientToken, plan: planKey }),
      });
      if (res.status === 402) {
        // Payment still processing — retry up to 4 times with backoff
        if (attempt < 5) {
          setTimeout(() => fireProActivate(clientToken, planKey, attempt + 1), attempt * 2000);
        } else {
          setActivateError('Payment verification is taking longer than expected. Your account will be activated automatically — check your email shortly or contact support.');
          setActivating(false);
        }
      } else {
        setActivating(false);
      }
    } catch {
      setActivating(false);
    }
  };

  // Restore state when returning from Square checkout (checkout=success param)
  useEffect(() => {
    const checkout = params.get('checkout');
    if (checkout === 'success') {
      const saved = sessionStorage.getItem('onboarding_return');
      if (saved) {
        try {
          const s = JSON.parse(saved);
          sessionStorage.removeItem('onboarding_return');
          if (s.token) setToken(s.token);
          if (s.statusPageUrl) setStatusPageUrl(s.statusPageUrl);
          if (s.provisionedNumber) setProvisionedNumber(s.provisionedNumber);
          if (s.data) setData(s.data);
          setStep(lastStep + 1);
          if (s.token && !isStarter(s.plan || plan)) {
            fireProActivate(s.token, s.plan || plan);
          }
        } catch {}
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch Square config when the payment step becomes active
  useEffect(() => {
    if (step === lastStep && showPayment && !sqConfig) {
      fetch('/api/square/config')
        .then(r => r.json())
        .then(d => setSqConfig(d))
        .catch(() => setSqConfig({ enabled: false }));
    }
  }, [step, lastStep, showPayment, sqConfig]);

  const webhookUrl = token
    ? starter
      ? `${window.location.origin}/api/phone/inbound?tz=${encodeURIComponent(data.timezone)}&open=${data.businessOpen}&close=${data.businessClose}&mode=afterhours&token=${token}`
      : `${window.location.origin}/api/phone/inbound?forward=${encodeURIComponent(data.forwardNumber)}&tz=${encodeURIComponent(data.timezone)}&open=${data.businessOpen}&close=${data.businessClose}&mode=${data.callMode}&token=${token}`
    : '';

  const formUrl = token && starter
    ? `${window.location.origin}/intake-form?token=${token}`
    : '';

  const handleSubmit = async () => {
    setLoading(true);
    try {
      // Save the account first (no card token — payment handled by Square hosted checkout)
      const res = await fetch('/api/onboarding/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, ...data }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || 'Something went wrong. Please try again.');
        setLoading(false);
        return;
      }
      const clientToken = json.token || 'ok';
      setToken(clientToken);
      if (json.statusPageUrl) setStatusPageUrl(json.statusPageUrl);
      if (json.provisionedNumber) setProvisionedNumber(json.provisionedNumber);

      // Redirect to Square hosted checkout if payment is required
      if (showPayment && plan !== 'enterprise') {
        const checkoutRes = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan, client_token: clientToken }),
        });
        const checkoutJson = await checkoutRes.json();
        if (checkoutJson.url) {
          sessionStorage.setItem('onboarding_return', JSON.stringify({
            token: clientToken,
            statusPageUrl: json.statusPageUrl || '',
            provisionedNumber: json.provisionedNumber || '',
            plan,
            data,
          }));
          window.location.href = checkoutJson.url;
          return;
        }
        // If checkout URL unavailable, fall through to done screen
      }

      setStep(lastStep + 1); // done screen
    } catch {
      alert('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const canContinue = step === 1 ? data.firmName.trim().length > 0 : true;
  // Payment step: always submittable — card form validates itself; no-Square case also allowed
  const canSubmit   = data.attorneys[0]?.email?.trim().length > 0;

  // Done screens
  if (step > lastStep && token) {
    if (starter) {
      return <DoneScreenStarter data={data} token={token} formUrl={formUrl} webhookUrl={webhookUrl} />;
    }
    return <DoneScreenManaged plan={plan} data={data} webhookUrl={webhookUrl} statusPageUrl={statusPageUrl} provisionedNumber={provisionedNumber} activating={activating} activateError={activateError} />;
  }

  const planBadge = {
    starter:    { label: 'Lead Capture Widget — $99 setup + $19.99/mo', color: 'text-gray-500' },
    pro:        { label: 'Pro — Managed by Brantvale', color: 'text-yellow-600' },
    elite:      { label: 'Elite — Managed by Brantvale', color: 'text-indigo-600' },
    enterprise: { label: 'Enterprise — Managed by Brantvale', color: 'text-violet-700' },
  }[plan] || { label: plan, color: 'text-gray-500' };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
            <Scale size={16} className="text-white" />
          </div>
          <span className="font-bold text-gray-900">Brantvale</span>
          <span className={`ml-auto text-sm font-medium ${planBadge.color}`}>{planBadge.label}</span>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-10">
        {/* Progress bar */}
        <div className="flex items-center mb-10">
          {steps.map(({ n, label }, i) => (
            <div key={n} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors
                  ${step > n ? 'bg-violet-600 text-white' : step === n ? 'bg-violet-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
                  {step > n ? <Check size={14} /> : n}
                </div>
                <span className={`text-xs font-medium ${step >= n ? 'text-violet-600' : 'text-gray-400'}`}>{label}</span>
              </div>
              {i < steps.length - 1 && (
                <div className={`flex-1 h-0.5 mx-2 mb-4 transition-colors ${step > n ? 'bg-violet-600' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
          {/* Step content */}
          {step === 1 && (
            <StepFirmInfo data={data} update={update} togglePractice={togglePractice} plan={plan} />
          )}

          {step === 2 && starter && (
            <StepStarterAccount data={data} updateAttorney={updateAttorney} />
          )}

          {step === 3 && starter && (
            <StepStarterPhone data={data} update={update} />
          )}

          {step === 2 && !starter && (
            <StepAlerts
              data={data}
              updateAttorney={updateAttorney}
              addAttorney={addAttorney}
              removeAttorney={removeAttorney}
              plan={plan}
            />
          )}

          {step === 3 && !starter && (
            <StepPhone data={data} update={update} />
          )}

          {step === 4 && showPayment && (
            <StepPayment plan={plan} />
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
            {step > 1
              ? <button onClick={() => setStep(s => s - 1)}
                  className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 font-medium">
                  <ChevronLeft size={16} /> Back
                </button>
              : <div />
            }

            {step < lastStep
              ? <button onClick={() => setStep(s => s + 1)} disabled={!canContinue}
                  className="flex items-center gap-1.5 px-6 py-2.5 bg-violet-600 hover:bg-violet-700
                             text-white text-sm font-semibold rounded-lg transition-colors
                             disabled:opacity-40 disabled:cursor-not-allowed">
                  Continue <ChevronRight size={16} />
                </button>
              : <button onClick={handleSubmit} disabled={loading || !canSubmit}
                  className="flex items-center gap-1.5 px-6 py-2.5 bg-violet-600 hover:bg-violet-700
                             text-white text-sm font-semibold rounded-lg transition-colors
                             disabled:opacity-40 disabled:cursor-not-allowed">
                  {loading ? 'Setting up…' : 'Complete Setup'} <ChevronRight size={16} />
                </button>
            }
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          Questions? Email us at <a href="/contact" className="text-violet-500">hello@brantvale.com</a>
        </p>
      </div>
    </div>
  );
}
