import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LETTER from '../data/whyHealth.json';

// "Why we ask for your health information": Shanon's note, the same words as in
// the apps (synced from jax-app/consent/why-health-data.md). Can be read aloud.
const c = { bg: '#050D1F', panel: '#0B1730', line: '#1E3A5F', text: '#F1F5F9', muted: '#94A3B8', accent: '#00C2FF' };
const s = {
  page: { minHeight: '100vh', background: c.bg, color: c.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", padding: '28px 16px 60px' },
  wrap: { maxWidth: 680, margin: '0 auto' },
  card: { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 16, padding: '22px 22px 10px' },
  p: { fontSize: 18, lineHeight: 1.65, margin: '0 0 14px', color: c.text },
  btn: { background: c.accent, color: '#04210F', border: 'none', borderRadius: 12, padding: '12px 18px', fontSize: 17, fontWeight: 800, cursor: 'pointer', margin: '0 0 18px' },
  back: { background: 'transparent', color: c.accent, border: 'none', fontSize: 16, cursor: 'pointer', padding: 0, margin: '0 0 16px' },
};

export default function JaxWhyHealthPage() {
  const navigate = useNavigate();
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => { document.title = 'Why we ask for your health information — Brantvale Jax'; return () => { if (canSpeak) window.speechSynthesis.cancel(); }; }, [canSpeak]);
  const read = () => {
    if (!canSpeak) return;
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const u = new SpeechSynthesisUtterance(LETTER.map(b => b.text).join('. '));
    u.rate = 0.9; u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false);
    setSpeaking(true); window.speechSynthesis.speak(u);
  };
  return (
    <div style={s.page}><div style={s.wrap}>
      <button style={s.back} onClick={() => navigate('/jax')}>← Back to Jax</button>
      {canSpeak && <div><button style={s.btn} onClick={read}>{speaking ? '■ Stop reading' : '🔊 Read it to me'}</button></div>}
      <div style={s.card}>
        {LETTER.map((b, i) => b.t === 'title' ? <h1 key={i} style={{ fontSize: 30, margin: '0 0 12px' }}>{b.text}</h1>
          : b.t === 'h' ? <h2 key={i} style={{ fontSize: 22, margin: '22px 0 10px' }}>{b.text}</h2>
          : b.t === 'note' ? <p key={i} style={{ ...s.p, color: c.muted, fontStyle: 'italic', fontSize: 16 }}>{b.text}</p>
          : b.t === 'li' ? <p key={i} style={{ ...s.p, paddingLeft: 18 }}>• {b.text}</p>
          : <p key={i} style={s.p}>{b.text}</p>)}
      </div>
    </div></div>
  );
}
