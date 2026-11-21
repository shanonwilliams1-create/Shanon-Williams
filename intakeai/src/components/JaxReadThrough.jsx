// The Jax agreement, one part at a time: Shanon's note first, then each part.
// "Next" waits long enough to read the part at a slow pace, or until "Read it
// to me" has read it out loud. Each part needs the "I read or listened to this
// part" tick. At the end the person agrees, and onDone gets the record the
// server checks (how long each part was open, read aloud or not, ticked).
import { useEffect, useRef, useState } from 'react';
import TEXT from '../data/jaxConsentText.json';

const words = (paras) => paras.join(' ').split(/\s+/).filter(Boolean).length;
const paceSeconds = (paras) => Math.min(TEXT.maxWaitSeconds || 45, Math.max(4, Math.round((words(paras) / TEXT.readingWordsPerMinute) * 60)));

export function consentParts(kind) {
  return [
    { id: TEXT.note.id, title: TEXT.note.title, label: TEXT.note.label, body: TEXT.note.body },
    ...TEXT.sections.map((sec) => ({ id: sec.id, title: sec.title, body: Array.isArray(sec.body) ? sec.body : sec.body[kind] })),
  ];
}

export default function JaxReadThrough({ kind = 'member', onDone, colors }) {
  const c = { panel: '#0B1730', line: '#1E3A5F', text: '#F1F5F9', muted: '#94A3B8', accent: '#00C2FF', green: '#22C55E', ...colors };
  const parts = consentParts(kind);
  const [i, setI] = useState(0);
  const [log, setLog] = useState(() => parts.map((p) => ({ id: p.id, seconds: 0, listened: false, ticked: false })));
  const [now, setNow] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const opened = useRef(Date.now());
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const done = i >= parts.length;
  const part = parts[i];

  useEffect(() => { opened.current = Date.now(); setNow(0); const t = setInterval(() => setNow((Date.now() - opened.current) / 1000), 500); return () => clearInterval(t); }, [i]);
  useEffect(() => () => { if (canSpeak) window.speechSynthesis.cancel(); }, [canSpeak]);

  const update = (patch) => setLog((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const readAloud = () => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance([part.title, part.label, ...part.body].filter(Boolean).join('. '));
    u.rate = 0.9;
    u.onend = () => { setSpeaking(false); update({ listened: true }); };
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };
  const stopReading = () => { if (canSpeak) window.speechSynthesis.cancel(); setSpeaking(false); };
  const wait = done ? 0 : Math.max(0, Math.ceil(paceSeconds(part.body) - now));
  const cur = log[i];
  const canNext = !done && cur.ticked && (wait === 0 || cur.listened);
  const next = () => {
    if (!canNext) return;
    stopReading();
    update({ seconds: Math.round(cur.seconds + now) });
    setI(i + 1);
  };
  const back = () => { if (i === 0) return; stopReading(); update({ seconds: Math.round(cur?.seconds || 0) + (done ? 0 : Math.round(now)) }); setI(i - 1); };

  const box = { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 14, padding: 18, marginBottom: 14 };
  const btn = (bg, off) => ({ width: '100%', background: off ? '#334155' : bg, color: off ? c.muted : '#04210F', border: 'none', borderRadius: 12, padding: 16, fontSize: 19, fontWeight: 800, cursor: off ? 'default' : 'pointer', marginTop: 10 });
  const check = { display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 18, lineHeight: 1.45, margin: '14px 0 4px', cursor: 'pointer', color: c.text };

  if (done) {
    return (
      <div>
        <div style={box}>
          <b style={{ fontSize: 20, color: c.text }}>Last step</b>
          <label style={check}><input type="checkbox" style={{ width: 26, height: 26, flexShrink: 0 }} checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> {TEXT.agree}</label>
        </div>
        <button style={btn(c.green, !agreed)} disabled={!agreed} onClick={() => onDone({ version: TEXT.version, agreed: true, agreedAt: Date.now(), sections: log })}>I agree</button>
        <button style={btn('#94A3B8', false)} onClick={back}>Back</button>
      </div>
    );
  }
  return (
    <div>
      <p style={{ color: c.muted, fontSize: 15, margin: '0 0 8px' }}>Part {i + 1} of {parts.length}</p>
      <div style={box}>
        <h2 style={{ fontSize: 23, margin: '0 0 6px', color: c.text }}>{part.title}</h2>
        {part.label && <p style={{ fontStyle: 'italic', color: c.muted, fontSize: 16, margin: '0 0 10px' }}>{part.label}</p>}
        {part.body.map((t, k) => <p key={k} style={{ fontSize: 18, lineHeight: 1.55, color: c.text, margin: '0 0 12px' }}>{t}</p>)}
        {canSpeak && (speaking
          ? <button style={btn(c.accent, false)} onClick={stopReading}>■ Stop reading</button>
          : <button style={btn(c.accent, false)} onClick={readAloud}>🔊 Read it to me</button>)}
        <label style={check}><input type="checkbox" style={{ width: 26, height: 26, flexShrink: 0 }} checked={cur.ticked} onChange={(e) => update({ ticked: e.target.checked })} /> I read or listened to this part.</label>
      </div>
      <button style={btn(c.green, !canNext)} disabled={!canNext} onClick={next}>
        {!cur.ticked ? 'Tick the box to go on' : wait > 0 && !cur.listened ? `Next (in ${wait} s)` : 'Next'}
      </button>
      {i > 0 && <button style={btn('#94A3B8', false)} onClick={back}>Back</button>}
    </div>
  );
}
