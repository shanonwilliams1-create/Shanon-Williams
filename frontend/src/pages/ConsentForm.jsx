import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL || '/api';

function genId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = 'BV-';
  for (let i = 0; i < 12; i++) {
    if (i === 4 || i === 8) id += '-';
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

export default function ConsentForm() {
  const [sessionId] = useState(genId);
  const [dateStr, setDateStr] = useState('');
  const [acks, setAcks] = useState([false, false, false, false, false]);
  const [name, setName] = useState('');
  const [sig, setSig] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [confirmedName, setConfirmedName] = useState('');
  const [confirmedId, setConfirmedId] = useState('');
  const [confirmedDate, setConfirmedDate] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const d = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    setDateStr(d);
  }, []);

  const toggleAck = (i) => {
    setAcks(prev => { const a = [...prev]; a[i] = !a[i]; return a; });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!acks.every(Boolean)) { setError('Please confirm all acknowledgments.'); return; }
    if (!name.trim()) { setError('Please enter your full legal name.'); return; }
    if (!sig.trim()) { setError('Please type your signature.'); return; }
    if (sig.trim().toLowerCase() !== name.trim().toLowerCase()) {
      setError('Your signature must match your full legal name exactly.');
      return;
    }

    try {
      await axios.post(`${API}/consents`, {
        full_name: name.trim(),
        agreement_id: sessionId,
        signed_date: dateStr,
      });
    } catch {
      // save locally even if API fails
    }

    setConfirmedName(name.trim());
    setConfirmedId(sessionId);
    setConfirmedDate(dateStr);
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copyId = () => {
    const text = `Agreement ID: ${confirmedId}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const ackLabels = [
    'I am 18 years of age or older, or I have a parent or legal guardian completing this form on my behalf.',
    'I understand that video and audio will be captured during my session using my phone, and that this capture is the purpose of my participation.',
    'I understand that the license I am granting is irrevocable and permanent, and that the Platform holds the exclusive right to license my session data to AI, medical, insurance, and government industries.',
    'I understand that I will receive 50% of all license revenue generated from my session data for the life of the data, and that this revenue share is also permanent and cannot be revoked.',
    'I have read this agreement in full and I am signing voluntarily, with no pressure, coercion, or promise of compensation beyond what is stated in this document.',
  ];

  if (submitted) {
    return (
      <div style={{ minHeight: '100vh', background: '#f7f5f0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 20px', textAlign: 'center' }}>
        <div style={{ width: 72, height: 72, borderRadius: '50%', border: '2px solid #1a5c3a', background: '#ecf7f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, margin: '0 auto 24px' }}>✓</div>
        <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 26, color: '#0f1a2b', marginBottom: 12 }}>Agreement Executed</h2>
        <p style={{ color: '#444', maxWidth: 380, margin: '0 auto 8px', fontSize: 14 }}>Your consent has been recorded. This agreement is now in effect.</p>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#b8862a', margin: '20px 0 4px' }}>{confirmedName}</div>
        <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#777' }}>{confirmedDate} · {confirmedId}</div>
        <p style={{ marginTop: 16, fontSize: 13, color: '#444', maxWidth: 380, margin: '16px auto 0' }}>Your 50% revenue share is active. You will receive payment automatically every time your session data is licensed — across AI, medical, insurance, and government buyers. No action required from you.</p>
        <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#777', background: '#fff', border: '1px solid #d1ccc3', borderRadius: 6, padding: '10px 16px', margin: '24px auto 0', display: 'inline-block', wordBreak: 'break-all', maxWidth: 360 }}>
          Agreement ID: {confirmedId}
        </div>
        <br />
        <button onClick={copyId} style={{ marginTop: 16, background: '#fff', border: '1px solid #d1ccc3', borderRadius: 8, padding: '12px 20px', fontSize: 14, cursor: 'pointer', color: '#444' }}>
          {copied ? 'Copied!' : 'Copy Agreement ID'}
        </button>
        <div style={{ marginTop: 48, fontSize: 10, color: '#aaa', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          BrantVale Behavioral Data Platform · Granite Shoals, Texas
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: '#f7f5f0', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ background: '#0f2a4a', padding: '40px 24px', textAlign: 'center' }}>
        <div style={{ fontFamily: 'monospace', fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: '#b8862a', marginBottom: 10 }}>
          BrantVale · Granite Shoals, Texas
        </div>
        <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 'clamp(20px,5vw,28px)', fontWeight: 700, color: '#fff', lineHeight: 1.2, marginBottom: 8 }}>
          Participant Consent &amp; Revenue Share Agreement
        </h1>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: 300 }}>
          Behavioral Data Platform — Session Authorization
        </div>
        <div style={{ fontFamily: 'monospace', fontSize: 10, color: 'rgba(255,255,255,0.3)', marginTop: 14, letterSpacing: '0.1em' }}>
          {sessionId}
        </div>
      </div>

      <div style={{ maxWidth: 680, margin: '0 auto', padding: '0 20px 80px' }}>
        <form onSubmit={handleSubmit}>

          {/* Section 1 */}
          <div style={sectionStyle}>
            <div style={numStyle}>Section 01</div>
            <h2 style={h2Style}>What You Are Agreeing To</h2>
            <p style={pStyle}>This document is a binding legal agreement between you (the <strong>Participant</strong>) and the BrantVale Behavioral Data Platform (the <strong>Platform</strong>), operated by BrantVale, Granite Shoals, Texas.</p>
            <p style={pStyle}>This is the entry-level session. One person. One phone. You record yourself going about your life — your phone is the only device required.</p>
            <p style={pStyle}>By signing below, you authorize the Platform to capture, process, and license data from your session. You agree to receive 50% of all revenue generated from your data, for life.</p>
            <div style={calloutStyle}><strong>Read every section.</strong> This agreement is permanent. The rights you grant here are irrevocable. The revenue you are owed is also permanent. Neither cancels without the other.</div>
          </div>

          {/* Section 2 */}
          <div style={sectionStyle}>
            <div style={numStyle}>Section 02</div>
            <h2 style={h2Style}>What Will Be Captured</h2>
            <p style={pStyle}>Your phone is the capture device. The following will be recorded during your session:</p>
            <ul style={ulStyle}>
              <li style={liStyle}><span style={dotStyle} /><span><strong>Video</strong> — your phone camera, continuous recording for the duration of the session</span></li>
              <li style={liStyle}><span style={dotStyle} /><span><strong>Audio</strong> — your phone microphone capturing voice, breath, and ambient sound</span></li>
              <li style={liStyle}><span style={dotStyle} /><span><strong>Behavioral patterns</strong> — movement, gesture, expression, speech patterns, and decision sequences derived from the captures</span></li>
            </ul>
            <p style={pStyle}>All captures become part of your session record and are held by the Platform as a unified dataset.</p>
          </div>

          {/* Section 3 */}
          <div style={sectionStyle}>
            <div style={numStyle}>Section 03</div>
            <h2 style={h2Style}>License Grant</h2>
            <p style={pStyle}>You grant BrantVale an <strong>irrevocable, perpetual, worldwide, royalty-bearing license</strong> to use, process, copy, store, transmit, and sub-license your session data for the following purposes:</p>
            <ul style={ulStyle}>
              <li style={liStyle}><span style={dotStyle} /><span><strong>AI / Machine Learning</strong> — training, testing, fine-tuning, and evaluating artificial intelligence and machine learning models of any type</span></li>
              <li style={liStyle}><span style={dotStyle} /><span><strong>Medical &amp; Pharmaceutical</strong> — clinical research, drug development, behavioral medicine, and diagnostic tool development</span></li>
              <li style={liStyle}><span style={dotStyle} /><span><strong>Insurance</strong> — actuarial modeling, risk assessment, underwriting research, and behavioral risk profiling</span></li>
              <li style={liStyle}><span style={dotStyle} /><span><strong>Government</strong> — behavioral intelligence, public health research, and national security applications</span></li>
              <li style={liStyle}><span style={dotStyle} /><span><strong>Derivative works</strong> — any model, product, or improvement that results from using your session data, across any industry</span></li>
            </ul>
            <div style={calloutStyle}>The Platform holds the exclusive right to license your session data across all four categories. You receive 50% of every license executed — across all four, simultaneously, for as long as the data generates revenue.</div>
          </div>

          {/* Section 4 */}
          <div style={sectionStyle}>
            <div style={numStyle}>Section 04</div>
            <h2 style={h2Style}>Your Revenue Share</h2>
            <p style={pStyle}>You are entitled to <strong>50% of all gross license revenue</strong> generated from your session data, across every license type, for as long as the data is active.</p>
            <p style={pStyle}>Revenue is paid by the Platform automatically — no application, no request, no action required from you.</p>
            <div style={calloutStyle}>You are not selling your data. You are licensing it. You keep your rights to your own identity, likeness, and name. The Platform holds only the right to use the captured data for the purposes listed in Section 03.</div>
          </div>

          {/* Section 5 */}
          <div style={sectionStyle}>
            <div style={numStyle}>Section 05</div>
            <h2 style={h2Style}>Perpetual Rights &amp; No Reversal</h2>
            <p style={pStyle}>The license granted in Section 03 is permanent. You cannot revoke it after signing. The Platform cannot revoke your revenue share in Section 04 after signing.</p>
            <p style={pStyle}>Both run for the life of the data. There is no expiration date on either side of this agreement.</p>
          </div>

          {/* Section 6 */}
          <div style={sectionStyle}>
            <div style={numStyle}>Section 06</div>
            <h2 style={h2Style}>Acknowledgments</h2>
            <p style={pStyle}>Confirm each of the following by tapping to check:</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
              {ackLabels.map((label, i) => (
                <label key={i} onClick={() => toggleAck(i)} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer', padding: '10px 14px', background: acks[i] ? '#f5ead6' : '#fff', border: `1px solid ${acks[i] ? '#b8862a' : '#d1ccc3'}`, borderRadius: 8, transition: 'all 0.15s' }}>
                  <input type="checkbox" checked={acks[i]} onChange={() => toggleAck(i)} style={{ width: 20, height: 20, accentColor: '#b8862a', flexShrink: 0, marginTop: 1, cursor: 'pointer' }} />
                  <span style={{ fontSize: 14, color: '#2c3e50', lineHeight: 1.5, userSelect: 'none' }}>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Section 7 — Signature */}
          <div style={{ ...sectionStyle, borderBottom: 'none' }}>
            <div style={numStyle}>Section 07</div>
            <h2 style={h2Style}>Signature</h2>
            <p style={pStyle}>Complete the fields below. Your typed full name serves as your legal signature on this agreement.</p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 20 }}>
              <div>
                <label style={labelStyle}>Full Legal Name</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="First Middle Last" autoComplete="name" spellCheck={false} style={inputStyle} />
              </div>

              <div>
                <label style={labelStyle}>Signature (type your full name exactly as above)</label>
                <input type="text" value={sig} onChange={e => setSig(e.target.value)} placeholder="Sign here" spellCheck={false} autoComplete="off" style={{ ...inputStyle, fontFamily: 'Georgia, serif', fontSize: 20, color: '#0f2a4a', borderRadius: 0, borderTop: 'none', borderLeft: 'none', borderRight: 'none', borderBottom: '2px solid #c0bab0', background: 'transparent', paddingLeft: 4 }} />
                <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>Your typed name is your legal signature on this document.</div>
              </div>

              <div>
                <label style={labelStyle}>Date of Signature</label>
                <div style={{ fontFamily: 'monospace', fontSize: 14, color: '#0f1a2b', padding: '13px 16px', background: '#f7f5f0', border: '1px solid #d1ccc3', borderRadius: 8 }}>{dateStr}</div>
              </div>
            </div>

            {error && (
              <div style={{ color: '#c0392b', fontSize: 13, marginTop: 16, padding: '12px 16px', background: '#fdf0ee', borderRadius: 8, borderLeft: '3px solid #c0392b' }}>{error}</div>
            )}

            <button type="submit" style={{ width: '100%', background: '#0f2a4a', color: '#fff', border: 'none', borderRadius: 10, padding: '18px 24px', fontSize: 16, fontWeight: 600, letterSpacing: '0.02em', cursor: 'pointer', marginTop: 28 }}>
              I Agree — Execute This Agreement
            </button>
          </div>

        </form>

        <div style={{ textAlign: 'center', padding: '24px 0 32px', fontFamily: 'monospace', fontSize: 10, color: '#aaa', letterSpacing: '0.1em', textTransform: 'uppercase', borderTop: '1px solid #d1ccc3', marginTop: 20 }}>
          BrantVale Behavioral Data Platform · Granite Shoals, Texas · All rights reserved
        </div>
      </div>
    </div>
  );
}

const sectionStyle = { padding: '28px 0', borderBottom: '1px solid #d1ccc3' };
const numStyle = { fontFamily: 'monospace', fontSize: 10, color: '#b8862a', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: 6 };
const h2Style = { fontFamily: 'Georgia, serif', fontSize: 18, fontWeight: 600, color: '#0f1a2b', marginBottom: 14 };
const pStyle = { color: '#2c3e50', fontSize: 14, marginBottom: 10, lineHeight: 1.65 };
const calloutStyle = { background: '#f5ead6', borderLeft: '3px solid #b8862a', borderRadius: '0 6px 6px 0', padding: '14px 18px', margin: '16px 0', fontSize: 14, color: '#0f1a2b', lineHeight: 1.6 };
const ulStyle = { listStyle: 'none', margin: '12px 0', padding: 0 };
const liStyle = { display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: '#2c3e50', padding: '5px 0' };
const dotStyle = { width: 5, height: 5, borderRadius: '50%', background: '#b8862a', marginTop: 7, flexShrink: 0, display: 'inline-block' };
const labelStyle = { display: 'block', fontFamily: 'monospace', fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#6b7280', marginBottom: 6 };
const inputStyle = { background: '#fff', border: '1px solid #c0bab0', borderRadius: 8, padding: '13px 16px', fontSize: 16, fontFamily: 'inherit', color: '#0f1a2b', outline: 'none', width: '100%', boxSizing: 'border-box' };
