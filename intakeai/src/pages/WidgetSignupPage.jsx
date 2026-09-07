import React, { useState, useEffect, useRef } from 'react';

const PRIMARY = '#7c3aed';

const BUSINESS_TYPES = [
  { value: 'law',         label: 'Law Firm',             subject: 'legal matter' },
  { value: 'medical',     label: 'Medical / Dental',     subject: 'appointment request' },
  { value: 'realestate',  label: 'Real Estate',          subject: 'property inquiry' },
  { value: 'contractor',  label: 'Contractor / Trades',  subject: 'project request' },
  { value: 'insurance',   label: 'Insurance Agency',     subject: 'insurance inquiry' },
  { value: 'financial',   label: 'Financial Services',   subject: 'financial inquiry' },
  { value: 'other',       label: 'Other Business',       subject: 'inquiry' },
];

const TIMEZONES = [
  { value: 'America/New_York',    label: 'Eastern (ET)' },
  { value: 'America/Chicago',     label: 'Central (CT)' },
  { value: 'America/Denver',      label: 'Mountain (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific (PT)' },
  { value: 'America/Phoenix',     label: 'Arizona (no DST)' },
  { value: 'America/Anchorage',   label: 'Alaska (AKT)' },
  { value: 'Pacific/Honolulu',    label: 'Hawaii (HT)' },
];

function CopyBox({ value, label }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };
  return (
    <div style={{ border: `1.5px solid #e5e7eb`, borderRadius: 10, overflow: 'hidden', marginTop: 8 }}>
      {label && <div style={{ padding: '6px 14px', background: '#f9fafb', fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: '0.05em', textTransform: 'uppercase', borderBottom: '1px solid #e5e7eb' }}>{label}</div>}
      <div style={{ display: 'flex', alignItems: 'stretch' }}>
        <pre style={{ flex: 1, margin: 0, padding: '12px 14px', fontSize: 12, fontFamily: 'monospace', color: '#374151', background: '#fff', overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{value}</pre>
        <button
          onClick={copy}
          style={{ padding: '0 18px', background: copied ? '#16a34a' : PRIMARY, color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13, flexShrink: 0, transition: 'background .2s' }}
        >
          {copied ? 'âœ“ Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

// â”€â”€ Success screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function SuccessScreen({ token, setupUrl: initialSetupUrl, activating, activateError }) {
  const APP = window.location.origin;
  const embedCode = `<iframe\n  src="${APP}/intake-form?token=${token}"\n  width="100%"\n  height="520"\n  frameborder="0"\n  style="border:0;border-radius:12px"\n></iframe>`;
  const previewUrl = `${APP}/intake-form?token=${token}`;
  const setupUrl = initialSetupUrl || `${APP}/attorney/login`;

  return (
    <div style={{ minHeight: '100vh', background: '#f9fafb', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      <div style={{ background: '#fff', borderRadius: 20, boxShadow: '0 8px 40px rgba(0,0,0,.10)', padding: '40px 36px', maxWidth: 600, width: '100%' }}>
        {/* Activation status */}
        {activating && (
          <div style={{ marginBottom: 20, padding: '12px 16px', background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid #7c3aed', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <span style={{ fontSize: '.83rem', color: '#5b21b6', fontWeight: 600 }}>Confirming your paymentâ€¦</span>
          </div>
        )}
        {activateError && (
          <div style={{ marginBottom: 20, padding: '12px 16px', background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 10, fontSize: '.83rem', color: '#92400e' }}>
            {activateError}
          </div>
        )}
        {/* Check */}
        <div style={{ width: 64, height: 64, background: '#dcfce7', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: 28 }}>âœ“</div>
        <h1 style={{ textAlign: 'center', fontSize: '1.4rem', fontWeight: 800, color: '#111827', margin: '0 0 8px' }}>Your widget is ready!</h1>
        <p style={{ textAlign: 'center', color: '#6b7280', fontSize: '.9rem', margin: '0 0 32px' }}>
          Copy the code below and paste it anywhere on your website.
        </p>

        {/* Embed code */}
        <CopyBox value={embedCode} label="Your embed code" />

        {/* Preview link */}
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <a href={previewUrl} target="_blank" rel="noreferrer" style={{ color: PRIMARY, fontWeight: 600, fontSize: '.85rem' }}>
            â†— Preview your form
          </a>
        </div>

        {/* Instructions */}
        <div style={{ marginTop: 28, padding: 20, background: '#f9fafb', borderRadius: 12, border: '1px solid #e5e7eb' }}>
          <p style={{ fontWeight: 700, fontSize: '.875rem', color: '#374151', margin: '0 0 10px' }}>How to add it to your site</p>
          <ol style={{ paddingLeft: 18, margin: 0, color: '#6b7280', fontSize: '.85rem', lineHeight: 1.7 }}>
            <li>Copy the code above.</li>
            <li>Open your website editor (WordPress, Wix, Squarespace, etc.).</li>
            <li>Add an <strong>HTML / Embed block</strong> where you want the form.</li>
            <li>Paste the code and save. Done.</li>
          </ol>
        </div>

        {/* Dashboard */}
        <div style={{ marginTop: 20, padding: 20, background: `${PRIMARY}08`, borderRadius: 12, border: `1.5px solid ${PRIMARY}22`, textAlign: 'center' }}>
          <p style={{ margin: '0 0 6px', fontWeight: 700, fontSize: '.875rem', color: PRIMARY }}>Set up your dashboard</p>
          <p style={{ margin: '0 0 14px', color: '#6b7280', fontSize: '.82rem' }}>
            You'll receive leads, manage appointments, and see all your submissions here.
          </p>
          <a
            href={setupUrl}
            style={{ display: 'inline-block', background: PRIMARY, color: '#fff', padding: '10px 24px', borderRadius: 10, textDecoration: 'none', fontWeight: 700, fontSize: '.875rem' }}
          >
            Create My Password â†’
          </a>
        </div>

        <p style={{ textAlign: 'center', color: '#9ca3af', fontSize: '.75rem', marginTop: 20 }}>
          Powered by <a href="https://www.brantvale.com" style={{ color: PRIMARY, textDecoration: 'none', fontWeight: 600 }}>Brantvale</a>
          {' Â· '}$19.99/month after your first billing cycle
        </p>
      </div>
    </div>
  );
}

// â”€â”€ Main signup form â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function WidgetSignupPage() {
  const params = new URLSearchParams(window.location.search);
  const checkoutReturn = params.get('checkout') === 'success';
  const tokenInUrl     = params.get('token');

  const [successToken, setSuccessToken] = useState(checkoutReturn && tokenInUrl ? tokenInUrl : null);
  const [setupUrl, setSetupUrl]         = useState('');
  const [activating, setActivating]     = useState(false);
  const [activateError, setActivateError] = useState('');

  const fireWidgetActivate = async (clientToken, attempt = 1) => {
    setActivating(true);
    setActivateError('');
    try {
      const res = await fetch('/api/widget-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_token: clientToken }),
      });
      if (res.status === 402) {
        if (attempt < 5) {
          setTimeout(() => fireWidgetActivate(clientToken, attempt + 1), attempt * 2000);
        } else {
          setActivateError('Payment verification is taking longer than expected. Your widget is ready â€” check your email shortly or contact sales@brantvale.com.');
          setActivating(false);
        }
      } else {
        setActivating(false);
      }
    } catch {
      setActivating(false);
    }
  };

  // Restore setup_url from sessionStorage on checkout return, then activate account
  useEffect(() => {
    if (checkoutReturn && tokenInUrl) {
      const saved = sessionStorage.getItem('widget_signup_return');
      if (saved) {
        try {
          const s = JSON.parse(saved);
          sessionStorage.removeItem('widget_signup_return');
          if (s.setup_url) setSetupUrl(s.setup_url);
        } catch (_) {}
      }
      fireWidgetActivate(tokenInUrl);
      setSuccessToken(tokenInUrl);
    }
  }, []);

  if (successToken) {
    return <SuccessScreen token={successToken} setupUrl={setupUrl} activating={activating} activateError={activateError} />;
  }

  return <SignupForm setSuccessToken={setSuccessToken} setSetupUrl={setSetupUrl} />;
}

function SignupForm({ setSuccessToken, setSetupUrl }) {
  const [step, setStep] = useState(1); // 1 = business info, 2 = contact, 3 = options
  const [form, setForm] = useState({
    businessName: '', website: '', businessType: 'other', formSubject: 'inquiry',
    contactName: '', email: '', phone: '',
    timezone: 'America/New_York', businessOpen: '09:00', businessClose: '17:00',
    calendarEnabled: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [showHours, setShowHours] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleTypeChange = (type) => {
    const match = BUSINESS_TYPES.find(b => b.value === type);
    set('businessType', type);
    if (match) set('formSubject', match.subject);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const r = await fetch('/api/widget-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Something went wrong');

      if (data.checkout_url) {
        sessionStorage.setItem('widget_signup_return', JSON.stringify({
          client_token: data.client_token,
          setup_url:    data.setup_url,
        }));
        window.location.href = data.checkout_url;
      } else {
        // Square not configured â€” show success directly
        setSetupUrl(data.setup_url || '');
        setSuccessToken(data.client_token);
      }
    } catch (ex) {
      setError(ex.message || 'Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%', padding: '10px 14px', border: '1.5px solid #e5e7eb', borderRadius: 8,
    fontSize: '.875rem', color: '#111827', outline: 'none', boxSizing: 'border-box',
    fontFamily: 'inherit',
  };
  const labelStyle = { display: 'block', fontSize: '.8rem', fontWeight: 700, color: '#374151', marginBottom: 4, marginTop: 14 };
  const sectionStyle = { marginBottom: 8 };

  return (
    <div style={{ minHeight: '100vh', background: '#f9fafb', fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", padding: '32px 16px' }}>
      <div style={{ maxWidth: 540, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 38, height: 38, background: PRIMARY, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: '#fff', fontSize: 18 }}>âš¡</span>
            </div>
            <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#111827' }}>Brantvale</span>
          </div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#111827', margin: '0 0 8px' }}>
            Get your lead capture widget
          </h1>
          <p style={{ color: '#6b7280', fontSize: '.9rem', margin: 0 }}>
            Fill out the form below â€” your widget is ready in minutes.
          </p>
        </div>

        {/* Pricing strip */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginBottom: 24 }}>
          {[
            { icon: 'âš¡', text: '$99 one-time setup' },
            { icon: 'ðŸ“…', text: '$19.99/month after' },
            { icon: 'âœ“', text: 'Cancel anytime' },
          ].map(({ icon, text }) => (
            <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '.78rem', color: '#6b7280', fontWeight: 600 }}>
              <span>{icon}</span><span>{text}</span>
            </div>
          ))}
        </div>

        {/* Card */}
        <div style={{ background: '#fff', borderRadius: 20, boxShadow: '0 4px 24px rgba(0,0,0,.08)', padding: '32px 28px' }}>
          <form onSubmit={handleSubmit}>

            {/* â”€â”€ Section 1: Your Business â”€â”€ */}
            <p style={{ fontWeight: 800, fontSize: '.8rem', color: PRIMARY, textTransform: 'uppercase', letterSpacing: '.06em', margin: '0 0 4px' }}>Your Business</p>

            <div style={sectionStyle}>
              <label style={labelStyle}>Business name *</label>
              <input style={inputStyle} required value={form.businessName} onChange={e => set('businessName', e.target.value)} placeholder="Acme Law Group" />
            </div>

            <div style={sectionStyle}>
              <label style={labelStyle}>Type of business</label>
              <select style={inputStyle} value={form.businessType} onChange={e => handleTypeChange(e.target.value)}>
                {BUSINESS_TYPES.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
              </select>
            </div>

            <div style={sectionStyle}>
              <label style={labelStyle}>Website URL</label>
              <input style={inputStyle} type="url" value={form.website} onChange={e => set('website', e.target.value)} placeholder="https://yourbusiness.com" />
            </div>

            <div style={sectionStyle}>
              <label style={labelStyle}>What should the form ask about?</label>
              <input style={inputStyle} value={form.formSubject} onChange={e => set('formSubject', e.target.value)} placeholder="e.g. legal matter, project, appointment" />
              <p style={{ fontSize: '.75rem', color: '#9ca3af', margin: '4px 0 0' }}>This appears as "Tell us about your ___"</p>
            </div>

            {/* â”€â”€ Section 2: Your Contact Info â”€â”€ */}
            <div style={{ borderTop: '1px solid #f3f4f6', margin: '20px 0 4px' }}></div>
            <p style={{ fontWeight: 800, fontSize: '.8rem', color: PRIMARY, textTransform: 'uppercase', letterSpacing: '.06em', margin: '0 0 4px' }}>Your Contact Info</p>
            <p style={{ fontSize: '.78rem', color: '#9ca3af', margin: '0 0 2px' }}>Where we send lead alerts when someone fills out your form.</p>

            <div style={sectionStyle}>
              <label style={labelStyle}>Your name *</label>
              <input style={inputStyle} required value={form.contactName} onChange={e => set('contactName', e.target.value)} placeholder="Jane Smith" autocomplete="name" />
            </div>

            <div style={sectionStyle}>
              <label style={labelStyle}>Email address *</label>
              <input style={inputStyle} type="email" required value={form.email} onChange={e => set('email', e.target.value)} placeholder="jane@yourbusiness.com" autocomplete="email" />
            </div>

            <div style={sectionStyle}>
              <label style={labelStyle}>Mobile number <span style={{ color: '#9ca3af', fontWeight: 400 }}>(for SMS alerts)</span></label>
              <input style={inputStyle} type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+1 (555) 000-0000" autocomplete="tel" />
            </div>

            {/* â”€â”€ Section 3: Widget Options â”€â”€ */}
            <div style={{ borderTop: '1px solid #f3f4f6', margin: '20px 0 4px' }}></div>
            <p style={{ fontWeight: 800, fontSize: '.8rem', color: PRIMARY, textTransform: 'uppercase', letterSpacing: '.06em', margin: '0 0 12px' }}>Widget Options</p>

            {/* Calendar toggle */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px', border: '1.5px solid #e5e7eb', borderRadius: 10, cursor: 'pointer', marginBottom: 12 }}
              onClick={() => set('calendarEnabled', !form.calendarEnabled)}>
              <div style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${form.calendarEnabled ? PRIMARY : '#d1d5db'}`, background: form.calendarEnabled ? PRIMARY : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, transition: 'all .15s' }}>
                {form.calendarEnabled && <span style={{ color: '#fff', fontSize: 12, lineHeight: 1 }}>âœ“</span>}
              </div>
              <div>
                <p style={{ margin: '0 0 2px', fontWeight: 700, fontSize: '.875rem', color: '#111827' }}>ðŸ“… Include appointment scheduling</p>
                <p style={{ margin: 0, fontSize: '.78rem', color: '#6b7280' }}>Clients can book a consultation time directly from your form (optional for them).</p>
              </div>
            </div>

            {/* Business hours accordion */}
            <button type="button"
              style={{ width: '100%', background: '#f9fafb', border: '1.5px solid #e5e7eb', borderRadius: 10, padding: '10px 14px', textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: 'inherit', fontSize: '.85rem', fontWeight: 600, color: '#374151' }}
              onClick={() => setShowHours(h => !h)}>
              <span>â° Set business hours for scheduling</span>
              <span style={{ fontSize: '.7rem', color: '#9ca3af', transform: showHours ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>â–¼</span>
            </button>

            {showHours && (
              <div style={{ border: '1.5px solid #e5e7eb', borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 16, marginBottom: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                  <div>
                    <label style={labelStyle}>Opens</label>
                    <input type="time" style={inputStyle} value={form.businessOpen} onChange={e => set('businessOpen', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>Closes</label>
                    <input type="time" style={inputStyle} value={form.businessClose} onChange={e => set('businessClose', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Timezone</label>
                  <select style={inputStyle} value={form.timezone} onChange={e => set('timezone', e.target.value)}>
                    {TIMEZONES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
              </div>
            )}

            {/* Error */}
            {error && <p style={{ color: '#dc2626', fontSize: '.82rem', marginTop: 12, padding: '10px 14px', background: '#fef2f2', borderRadius: 8 }}>{error}</p>}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              style={{ width: '100%', marginTop: 20, padding: '13px', background: loading ? '#a78bfa' : PRIMARY, color: '#fff', fontWeight: 800, fontSize: '.95rem', border: 'none', borderRadius: 12, cursor: loading ? 'not-allowed' : 'pointer', transition: 'opacity .15s', fontFamily: 'inherit' }}
            >
              {loading ? 'Creating your widgetâ€¦' : 'Create My Widget â€” $99 â†’'}
            </button>
            <p style={{ textAlign: 'center', fontSize: '.75rem', color: '#9ca3af', margin: '8px 0 0' }}>
              Secure checkout via Square Â· $19.99/month after Â· cancel anytime
            </p>
          </form>
        </div>

        {/* Trust signals */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginTop: 20, flexWrap: 'wrap' }}>
          {['ðŸ”’ Secure checkout', 'ðŸ“§ Instant lead alerts', 'ðŸ“‹ Works on any site', 'âš¡ Live in minutes'].map(t => (
            <span key={t} style={{ fontSize: '.75rem', color: '#9ca3af' }}>{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
