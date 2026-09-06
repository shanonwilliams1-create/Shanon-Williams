import { useState, useEffect } from 'react';
import { Calendar, Clock, CheckCircle, Phone, Mail, ChevronLeft, ChevronRight } from 'lucide-react';

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function SchedulePage() {
  const [slots, setSlots]         = useState([]);
  const [selectedDate, setDate]   = useState(null);
  const [selectedSlot, setSlot]   = useState(null);
  const [form, setForm]           = useState({ name: '', email: '', phone: '', plan: '', notes: '' });
  const [submitting, setSubmit]   = useState(false);
  const [done, setDone]           = useState(null); // { displayDate, displayTime }
  const [error, setError]         = useState('');
  const [weekOffset, setWeekOffset] = useState(0);

  useEffect(() => {
    fetch('/api/schedule/slots')
      .then(r => r.json())
      .then(d => setSlots(d.slots || []))
      .catch(() => {});
  }, []);

  // Group slots by date
  const byDate = {};
  slots.forEach(s => {
    if (!byDate[s.date]) byDate[s.date] = [];
    byDate[s.date].push(s);
  });

  // Build 5-day week view from today + weekOffset
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() + weekOffset * 5);

  const weekDays = [];
  let pushed = 0;
  let cursor = new Date(weekStart);
  while (pushed < 5) {
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) {
      const iso = cursor.toISOString().split('T')[0];
      weekDays.push({ iso, date: new Date(cursor), hasSlots: !!byDate[iso] });
      pushed++;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  const timeSlotsForDay = selectedDate ? (byDate[selectedDate] || []) : [];

  const canSubmit = selectedSlot && form.name.trim() && form.email.trim();

  async function book(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmit(true);
    setError('');
    try {
      const r = await fetch('/api/schedule/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, slot: selectedSlot.key }),
      });
      const data = await r.json();
      if (!r.ok) { setError(data.error || 'Booking failed â€” please try again.'); return; }
      setDone({ displayDate: data.displayDate, displayTime: data.displayTime });
    } catch {
      setError('Something went wrong. Please try again or call (512) 676-8893.');
    } finally {
      setSubmit(false);
    }
  }

  if (done) {
    return (
      <div style={{ minHeight: '100vh', background: '#f5f3ff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <div style={{ maxWidth: 480, width: '100%', background: '#fff', borderRadius: 14, border: '1px solid #ede9fe', padding: '48px 40px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <CheckCircle size={28} color="#7c3aed" />
          </div>
          <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 26, color: '#1e1338', fontWeight: 400, marginBottom: 10 }}>You're booked.</h1>
          <p style={{ fontSize: 15, color: '#6b5b9a', lineHeight: 1.6, marginBottom: 6 }}>
            Your Max installation is scheduled for
          </p>
          <p style={{ fontSize: 18, color: '#7c3aed', fontWeight: 700, marginBottom: 24 }}>
            {done.displayDate} at {done.displayTime}
          </p>
          <p style={{ fontSize: 13, color: '#9ca3af', lineHeight: 1.6, marginBottom: 28 }}>
            Check your email for a confirmation. We'll send a join link before your session. The setup takes about 30â€“45 minutes â€” just screen sharing, no IT required.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href="tel:+15126768893" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#7c3aed', textDecoration: 'none' }}>
              <Phone size={14} /> (512) 676-8893
            </a>
            <a href="mailto:sales@brantvale.com" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#7c3aed', textDecoration: 'none' }}>
              <Mail size={14} /> sales@brantvale.com
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f3ff' }}>
      {/* Header */}
      <div style={{ background: '#1e1338', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'baseline', gap: 0 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#e9d5ff', fontWeight: 300 }}>intake</span>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#7c3aed', fontWeight: 700 }}>AI</span>
        </a>
        <span style={{ fontSize: 12, color: '#a78bfa', fontFamily: 'monospace', letterSpacing: 1 }}>MAX INSTALLATION</span>
      </div>

      <div style={{ maxWidth: 860, margin: '0 auto', padding: '40px 16px' }}>

        <div style={{ marginBottom: 36, textAlign: 'center' }}>
          <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 30, color: '#1e1338', fontWeight: 400, marginBottom: 10 }}>
            Schedule your remote installation
          </h1>
          <p style={{ fontSize: 15, color: '#6b5b9a', lineHeight: 1.6, maxWidth: 480, margin: '0 auto' }}>
            Pick a time and we'll set up Max on your system remotely. Takes 30â€“45 minutes. No IT experience required.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>

          {/* LEFT: Calendar + time slots */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Week navigator */}
            <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #ede9fe', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid #f3f0ff' }}>
                <button onClick={() => { setWeekOffset(o => Math.max(0, o - 1)); setDate(null); setSlot(null); }}
                  disabled={weekOffset === 0}
                  style={{ background: 'none', border: 'none', cursor: weekOffset === 0 ? 'default' : 'pointer', opacity: weekOffset === 0 ? 0.3 : 1, padding: 4, borderRadius: 6 }}>
                  <ChevronLeft size={18} color="#7c3aed" />
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={14} color="#7c3aed" />
                  <span style={{ fontSize: 13, color: '#1e1338', fontWeight: 600 }}>
                    {weekDays.length > 0 && `${MONTHS[weekDays[0].date.getMonth()]} ${weekDays[0].date.getFullYear()}`}
                  </span>
                </div>
                <button onClick={() => { setWeekOffset(o => o + 1); setDate(null); setSlot(null); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, borderRadius: 6 }}>
                  <ChevronRight size={18} color="#7c3aed" />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', padding: '14px 12px', gap: 6 }}>
                {weekDays.map(({ iso, date, hasSlots }) => {
                  const isSelected = selectedDate === iso;
                  const isAvail = hasSlots;
                  return (
                    <button key={iso}
                      onClick={() => { if (isAvail) { setDate(iso); setSlot(null); } }}
                      disabled={!isAvail}
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                        padding: '10px 4px', borderRadius: 8, cursor: isAvail ? 'pointer' : 'default',
                        border: isSelected ? '2px solid #7c3aed' : '2px solid transparent',
                        background: isSelected ? '#ede9fe' : isAvail ? '#faf9ff' : 'transparent',
                        opacity: isAvail ? 1 : 0.35,
                        transition: 'all .12s',
                      }}>
                      <span style={{ fontSize: 10, color: isSelected ? '#7c3aed' : '#9ca3af', letterSpacing: 0.5, textTransform: 'uppercase', fontWeight: 600 }}>
                        {DAYS[date.getDay()]}
                      </span>
                      <span style={{ fontSize: 18, fontWeight: 700, color: isSelected ? '#7c3aed' : isAvail ? '#1e1338' : '#c4b5fd' }}>
                        {date.getDate()}
                      </span>
                      {isAvail && (
                        <span style={{ width: 5, height: 5, borderRadius: '50%', background: isSelected ? '#7c3aed' : '#a78bfa' }} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time slots */}
            {selectedDate && (
              <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #ede9fe', padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <Clock size={14} color="#7c3aed" />
                  <span style={{ fontSize: 12, color: '#6b5b9a', fontWeight: 600, letterSpacing: 0.3 }}>
                    {MONTHS[new Date(selectedDate + 'T12:00:00').getMonth()]} {new Date(selectedDate + 'T12:00:00').getDate()} â€” Select a time
                  </span>
                  <span style={{ fontSize: 11, color: '#9ca3af', marginLeft: 'auto' }}>CST</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {timeSlotsForDay.map(s => {
                    const isSel = selectedSlot?.key === s.key;
                    return (
                      <button key={s.key} onClick={() => setSlot(s)}
                        style={{
                          padding: '10px 12px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                          border: isSel ? '2px solid #7c3aed' : '1px solid #ede9fe',
                          background: isSel ? '#ede9fe' : '#faf9ff',
                          color: isSel ? '#7c3aed' : '#374151',
                          transition: 'all .1s',
                        }}>
                        {s.display}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!selectedDate && (
              <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #ede9fe', padding: '24px 16px', textAlign: 'center' }}>
                <Calendar size={24} color="#ddd6fe" style={{ margin: '0 auto 8px' }} />
                <p style={{ fontSize: 13, color: '#9ca3af' }}>Select a day to see available times</p>
              </div>
            )}
          </div>

          {/* RIGHT: Form */}
          <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #ede9fe', padding: '24px 22px' }}>
            {selectedSlot && (
              <div style={{ background: '#ede9fe', borderRadius: 8, padding: '10px 14px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle size={15} color="#7c3aed" />
                <span style={{ fontSize: 12, color: '#7c3aed', fontWeight: 600 }}>
                  {MONTHS[new Date(selectedSlot.date + 'T12:00:00').getMonth()]} {new Date(selectedSlot.date + 'T12:00:00').getDate()} at {selectedSlot.display} CST
                </span>
              </div>
            )}

            <form onSubmit={book} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, color: '#6b5b9a', fontWeight: 600, letterSpacing: 0.5, marginBottom: 5, textTransform: 'uppercase' }}>
                  Your name *
                </label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Jane Smith"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 7, border: '1.5px solid #ede9fe', fontSize: 14, color: '#1e1338', outline: 'none', background: '#faf9ff' }}
                  onFocus={e => e.target.style.borderColor = '#7c3aed'}
                  onBlur={e => e.target.style.borderColor = '#ede9fe'}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, color: '#6b5b9a', fontWeight: 600, letterSpacing: 0.5, marginBottom: 5, textTransform: 'uppercase' }}>
                  Email address *
                </label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="jane@smithlaw.com"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 7, border: '1.5px solid #ede9fe', fontSize: 14, color: '#1e1338', outline: 'none', background: '#faf9ff' }}
                  onFocus={e => e.target.style.borderColor = '#7c3aed'}
                  onBlur={e => e.target.style.borderColor = '#ede9fe'}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, color: '#6b5b9a', fontWeight: 600, letterSpacing: 0.5, marginBottom: 5, textTransform: 'uppercase' }}>
                  Phone number
                </label>
                <input type="tel" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="(512) 555-1234"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 7, border: '1.5px solid #ede9fe', fontSize: 14, color: '#1e1338', outline: 'none', background: '#faf9ff' }}
                  onFocus={e => e.target.style.borderColor = '#7c3aed'}
                  onBlur={e => e.target.style.borderColor = '#ede9fe'}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, color: '#6b5b9a', fontWeight: 600, letterSpacing: 0.5, marginBottom: 5, textTransform: 'uppercase' }}>
                  Plan
                </label>
                <select value={form.plan} onChange={e => setForm(f => ({ ...f, plan: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 7, border: '1.5px solid #ede9fe', fontSize: 14, color: form.plan ? '#1e1338' : '#9ca3af', outline: 'none', background: '#faf9ff', appearance: 'none' }}>
                  <option value="">Select a plan</option>
                  <option value="starter">Starter (Free)</option>
                  <option value="pro">Pro â€” $199/mo</option>
                  <option value="elite">Elite â€” $499/mo</option>
                  <option value="enterprise">Enterprise</option>
                  <option value="not_sure">Not sure yet</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, color: '#6b5b9a', fontWeight: 600, letterSpacing: 0.5, marginBottom: 5, textTransform: 'uppercase' }}>
                  Anything we should know?
                </label>
                <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  placeholder="Number of attorneys, existing phone system, special requirementsâ€¦"
                  rows={3}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 7, border: '1.5px solid #ede9fe', fontSize: 14, color: '#1e1338', outline: 'none', background: '#faf9ff', resize: 'vertical' }}
                  onFocus={e => e.target.style.borderColor = '#7c3aed'}
                  onBlur={e => e.target.style.borderColor = '#ede9fe'}
                />
              </div>

              {error && (
                <p style={{ fontSize: 12, color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '8px 12px', margin: 0 }}>
                  {error}
                </p>
              )}

              <button type="submit" disabled={!canSubmit || submitting}
                style={{
                  padding: '12px', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: canSubmit ? 'pointer' : 'default',
                  background: canSubmit ? '#7c3aed' : '#ede9fe', color: canSubmit ? '#fff' : '#a78bfa',
                  border: 'none', transition: 'all .15s', marginTop: 4,
                }}>
                {submitting ? 'Bookingâ€¦' : !selectedSlot ? 'Select a time to continue' : 'Confirm Installation'}
              </button>

              <p style={{ fontSize: 11, color: '#9ca3af', textAlign: 'center', margin: 0 }}>
                We'll send a confirmation email with a screen-share link.
              </p>
            </form>
          </div>
        </div>

        {/* Footer contact */}
        <div style={{ marginTop: 32, textAlign: 'center', display: 'flex', gap: 20, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a href="tel:+15126768893" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#7c3aed', textDecoration: 'none' }}>
            <Phone size={14} /> (512) 676-8893
          </a>
          <a href="tel:+18445265845" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#7c3aed', textDecoration: 'none' }}>
            <Phone size={14} /> (844) 526-5845
          </a>
          <a href="mailto:sales@brantvale.com" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#7c3aed', textDecoration: 'none' }}>
            <Mail size={14} /> sales@brantvale.com
          </a>
        </div>

      </div>
    </div>
  );
}
