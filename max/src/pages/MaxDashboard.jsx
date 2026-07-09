import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

// ── Deepgram voice helper ─────────────────────────────────────────────────────
async function startDeepgramVoice(onTranscript, onState) {
  try {
    const r = await fetch('/api/deepgram/token', { credentials: 'include' });
    if (!r.ok) throw new Error('token');
    const { token } = await r.json();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const params = new URLSearchParams({
      model: 'nova-2', language: 'en-US', smart_format: 'true',
      punctuate: 'true', interim_results: 'false', endpointing: '600',
    });
    const ws = new WebSocket(`wss://api.deepgram.com/v1/listen?${params}`, ['token', token]);
    let rec = null;
    ws.onopen = () => {
      onState('listening');
      rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg' });
      rec.ondataavailable = e => { if (e.data.size > 0 && ws.readyState === 1) ws.send(e.data); };
      rec.start(250);
    };
    ws.onmessage = e => {
      try {
        const d = JSON.parse(e.data);
        const t = d?.channel?.alternatives?.[0]?.transcript;
        if (t && d.is_final) onTranscript(t);
      } catch {}
    };
    ws.onerror = () => onState('idle');
    ws.onclose = () => { stream.getTracks().forEach(t => t.stop()); onState('idle'); };
    return () => { rec?.stop(); ws.close(); stream.getTracks().forEach(t => t.stop()); };
  } catch {
    onState('idle');
    return () => {};
  }
}

// ── Spin component ────────────────────────────────────────────────────────────
const Spin = ({ size = 16 }) => (
  <span style={{
    display: 'inline-block', width: size, height: size, borderRadius: '50%',
    border: `2px solid rgba(255,255,255,0.3)`, borderTopColor: '#fff',
    animation: 'spin 0.7s linear infinite',
  }} />
);

// ── TeacherTab ────────────────────────────────────────────────────────────────
function TeacherTab({ attorney }) {
  const audioRef = useRef(null);

  // Router
  const [routerInput, setRouterInput]   = useState('');
  const [routerLoading, setRouterLoading] = useState(false);
  const [routerResult, setRouterResult]   = useState(null);

  // General ask
  const [askQ, setAskQ]         = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askResult, setAskResult]   = useState('');
  const [askOpen, setAskOpen]     = useState(false);

  // Write assistant
  const [writeOpen, setWriteOpen]     = useState(false);
  const [writeType, setWriteType]     = useState('email');
  const [writeTone, setWriteTone]     = useState('professional');
  const [writeSubject, setWriteSubject] = useState('');
  const [writeBody, setWriteBody]     = useState('');
  const [writeLoading, setWriteLoading] = useState(false);
  const [writeResult, setWriteResult]   = useState('');

  // Memories
  const [memories, setMemories]         = useState([]);
  const [memoriesOpen, setMemoriesOpen] = useState(false);

  // Voice notes
  const [notes, setNotes]             = useState([]);
  const [notesOpen, setNotesOpen]     = useState(false);
  const [newNote, setNewNote]         = useState('');
  const [noteSaving, setNoteSaving]   = useState(false);

  // Voice mic state
  const [listening, setListening]     = useState(false);
  const stopVoiceRef = useRef(null);

  const fetchMemories = useCallback(async () => {
    const r = await fetch('/api/teacher/memories', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setMemories(d.memories || []); }
  }, []);

  const fetchNotes = useCallback(async () => {
    const r = await fetch('/api/teacher/notes', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setNotes(d.notes || []); }
  }, []);

  const deleteMemory = async id => {
    await fetch(`/api/teacher/memory/${id}`, { method: 'DELETE', credentials: 'include' }).catch(() => {});
    setMemories(m => m.filter(x => x.id !== id));
  };

  const deleteNote = async id => {
    await fetch(`/api/teacher/notes/${id}`, { method: 'DELETE', credentials: 'include' }).catch(() => {});
    setNotes(n => n.filter(x => x.id !== id));
  };

  const saveNote = async () => {
    if (!newNote.trim()) return;
    setNoteSaving(true);
    const r = await fetch('/api/teacher/notes', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newNote }),
    }).catch(() => null);
    if (r?.ok) {
      setNewNote('');
      fetchNotes();
    }
    setNoteSaving(false);
  };

  const handleRoute = async () => {
    if (!routerInput.trim() || routerLoading) return;
    setRouterLoading(true); setRouterResult(null); setAskResult('');
    try {
      const r = await fetch('/api/teacher/route', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: routerInput }),
      });
      if (r.ok) {
        const d = await r.json();
        setRouterResult(d);
        // Route to sub-sections
        if (d.action === 'ask' || !d.action) {
          setAskQ(d.params?.question || routerInput);
          setAskOpen(true);
        } else if (d.action === 'write') {
          setWriteSubject(d.params?.subject || routerInput);
          setWriteOpen(true);
        }
      }
    } catch {}
    setRouterLoading(false);
  };

  const handleAsk = async () => {
    if (!askQ.trim() || askLoading) return;
    setAskLoading(true); setAskResult('');
    try {
      const r = await fetch('/api/teacher/ask', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: askQ }),
      });
      if (r.ok) { const d = await r.json(); setAskResult(d.answer || d.response || ''); }
    } catch {}
    setAskLoading(false);
  };

  const handleWrite = async () => {
    if (!writeSubject.trim() || writeLoading) return;
    setWriteLoading(true); setWriteResult('');
    try {
      const r = await fetch('/api/teacher/write', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: writeType, tone: writeTone, subject: writeSubject, body: writeBody }),
      });
      if (r.ok) { const d = await r.json(); setWriteResult(d.text || d.body || d.result || ''); }
    } catch {}
    setWriteLoading(false);
  };

  const toggleVoice = async () => {
    if (listening) {
      stopVoiceRef.current?.();
      stopVoiceRef.current = null;
      setListening(false);
      return;
    }
    setListening(true);
    stopVoiceRef.current = await startDeepgramVoice(
      t => { setRouterInput(prev => prev ? prev + ' ' + t : t); },
      s => { if (s === 'idle') setListening(false); }
    );
  };

  useEffect(() => {
    fetchMemories();
    fetchNotes();
  }, [fetchMemories, fetchNotes]);

  const QUICK = [
    'Write me an email', 'Quiz me on math', 'How do I get more clients?',
    'Fix my writing', 'Calculate my fee', 'Help me start a business',
  ];

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #7c3aed, #4c1d95)',
        borderRadius: 20, padding: 20, color: '#fff',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 16,
            background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 32, flexShrink: 0,
          }}>👨‍🏫</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Max Teacher</div>
            <div style={{ fontSize: 13, color: '#c4b5fd', marginTop: 2 }}>
              Tell Max anything — he'll pick the right tool
            </div>
          </div>
        </div>
      </div>

      {/* Smart Router */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: '#111' }}>🤖 Just tell Max what you need</div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={routerInput} onChange={e => setRouterInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRoute()}
            placeholder='e.g. "write me an email" or "quiz me on math"'
            style={{
              flex: 1, padding: '10px 14px', border: '1px solid #d1d5db',
              borderRadius: 12, fontSize: 14, outline: 'none', background: '#f9fafb',
            }}
          />
          <button onClick={toggleVoice} style={{
            width: 42, height: 42, borderRadius: 12, border: 'none', flexShrink: 0,
            background: listening ? '#ef4444' : '#ede9fe', color: listening ? '#fff' : '#7c3aed',
            fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{listening ? '⏹' : '🎤'}</button>
        </div>

        {/* Chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {QUICK.map(s => (
            <button key={s} onClick={() => setRouterInput(s)} style={{
              fontSize: 12, padding: '4px 10px', borderRadius: 20,
              border: '1px solid #ddd6fe', background: '#f5f3ff', color: '#7c3aed',
              fontWeight: 500,
            }}>{s}</button>
          ))}
        </div>

        <button onClick={handleRoute} disabled={!routerInput.trim() || routerLoading} style={{
          background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 12,
          padding: '12px 0', fontWeight: 700, fontSize: 14, opacity: (!routerInput.trim() || routerLoading) ? 0.5 : 1,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}>
          {routerLoading ? <><Spin /> Max is thinking…</> : "🤖 Ask Max — He'll Take It From Here"}
        </button>

        {routerResult && !routerResult.error && (
          <div style={{ display: 'flex', gap: 10, background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 12, padding: 12 }}>
            <span style={{ fontSize: 20, flexShrink: 0 }}>👨‍🏫</span>
            <p style={{ fontSize: 13, color: '#5b21b6', margin: 0 }}>{routerResult.spoken || routerResult.message}</p>
          </div>
        )}
      </div>

      {/* Ask Max (direct Q&A) */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <button onClick={() => setAskOpen(v => !v)} style={{
          width: '100%', padding: '14px 18px', background: 'none', border: 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          fontWeight: 700, fontSize: 14, color: '#111',
        }}>
          <span>💬 Ask Max anything</span>
          <span style={{ color: '#9ca3af', fontSize: 18 }}>{askOpen ? '▲' : '▼'}</span>
        </button>
        {askOpen && (
          <div style={{ padding: '0 18px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <textarea
              value={askQ} onChange={e => setAskQ(e.target.value)}
              placeholder="Ask Max any question…"
              rows={3}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #d1d5db',
                borderRadius: 12, fontSize: 14, resize: 'vertical', outline: 'none',
              }}
            />
            <button onClick={handleAsk} disabled={!askQ.trim() || askLoading} style={{
              background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 10,
              padding: '10px 0', fontWeight: 600, fontSize: 14,
              opacity: (!askQ.trim() || askLoading) ? 0.5 : 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              {askLoading ? <><Spin /> Thinking…</> : 'Ask Max'}
            </button>
            {askResult && (
              <div style={{
                background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 12,
                padding: 14, fontSize: 14, color: '#166534', whiteSpace: 'pre-wrap', lineHeight: 1.6,
              }}>{askResult}</div>
            )}
          </div>
        )}
      </div>

      {/* Write assistant */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <button onClick={() => setWriteOpen(v => !v)} style={{
          width: '100%', padding: '14px 18px', background: 'none', border: 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          fontWeight: 700, fontSize: 14, color: '#111',
        }}>
          <span>✍️ Write something</span>
          <span style={{ color: '#9ca3af', fontSize: 18 }}>{writeOpen ? '▲' : '▼'}</span>
        </button>
        {writeOpen && (
          <div style={{ padding: '0 18px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <select value={writeType} onChange={e => setWriteType(e.target.value)} style={{
                flex: 1, padding: '8px 10px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 13,
              }}>
                <option value="email">Email</option>
                <option value="letter">Letter</option>
                <option value="text">Text message</option>
                <option value="post">Social post</option>
                <option value="bio">Bio</option>
                <option value="other">Other</option>
              </select>
              <select value={writeTone} onChange={e => setWriteTone(e.target.value)} style={{
                flex: 1, padding: '8px 10px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 13,
              }}>
                <option value="professional">Professional</option>
                <option value="friendly">Friendly</option>
                <option value="formal">Formal</option>
                <option value="casual">Casual</option>
              </select>
            </div>
            <input
              value={writeSubject} onChange={e => setWriteSubject(e.target.value)}
              placeholder="What should Max write about?"
              style={{
                padding: '10px 12px', border: '1px solid #d1d5db',
                borderRadius: 12, fontSize: 14, outline: 'none',
              }}
            />
            <textarea
              value={writeBody} onChange={e => setWriteBody(e.target.value)}
              placeholder="Any extra details or context (optional)"
              rows={2}
              style={{
                padding: '10px 12px', border: '1px solid #d1d5db',
                borderRadius: 12, fontSize: 14, resize: 'vertical', outline: 'none',
              }}
            />
            <button onClick={handleWrite} disabled={!writeSubject.trim() || writeLoading} style={{
              background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 10,
              padding: '10px 0', fontWeight: 600, fontSize: 14,
              opacity: (!writeSubject.trim() || writeLoading) ? 0.5 : 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              {writeLoading ? <><Spin /> Writing…</> : 'Write it'}
            </button>
            {writeResult && (
              <div style={{ position: 'relative' }}>
                <div style={{
                  background: '#fafafa', border: '1px solid #e5e7eb', borderRadius: 12,
                  padding: 14, fontSize: 14, color: '#111', whiteSpace: 'pre-wrap', lineHeight: 1.7,
                }}>{writeResult}</div>
                <button onClick={() => navigator.clipboard.writeText(writeResult)} style={{
                  position: 'absolute', top: 8, right: 8, background: '#7c3aed', color: '#fff',
                  border: 'none', borderRadius: 8, padding: '4px 10px', fontSize: 11, fontWeight: 600,
                }}>Copy</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Memories */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <button onClick={() => { setMemoriesOpen(v => !v); fetchMemories(); }} style={{
          width: '100%', padding: '14px 18px', background: 'none', border: 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          fontWeight: 700, fontSize: 14, color: '#111',
        }}>
          <span>🧠 Max's memories ({memories.length})</span>
          <span style={{ color: '#9ca3af', fontSize: 18 }}>{memoriesOpen ? '▲' : '▼'}</span>
        </button>
        {memoriesOpen && (
          <div style={{ padding: '0 18px 18px' }}>
            {memories.length === 0 ? (
              <p style={{ fontSize: 13, color: '#9ca3af', textAlign: 'center', padding: '12px 0' }}>
                No memories yet — Max will remember things about you as you use him.
              </p>
            ) : memories.map(m => (
              <div key={m.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
                padding: '10px 0', borderBottom: '1px solid #f3f4f6',
              }}>
                <p style={{ fontSize: 13, color: '#374151', margin: 0, flex: 1 }}>{m.content}</p>
                <button onClick={() => deleteMemory(m.id)} style={{
                  border: 'none', background: 'none', color: '#d1d5db', fontSize: 16,
                  flexShrink: 0, marginLeft: 8, padding: '2px 4px',
                }}>✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Voice notes */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <button onClick={() => { setNotesOpen(v => !v); fetchNotes(); }} style={{
          width: '100%', padding: '14px 18px', background: 'none', border: 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          fontWeight: 700, fontSize: 14, color: '#111',
        }}>
          <span>📝 Notes ({notes.length})</span>
          <span style={{ color: '#9ca3af', fontSize: 18 }}>{notesOpen ? '▲' : '▼'}</span>
        </button>
        {notesOpen && (
          <div style={{ padding: '0 18px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={newNote} onChange={e => setNewNote(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveNote()}
                placeholder="Add a note…"
                style={{
                  flex: 1, padding: '9px 12px', border: '1px solid #d1d5db',
                  borderRadius: 10, fontSize: 13, outline: 'none',
                }}
              />
              <button onClick={saveNote} disabled={noteSaving || !newNote.trim()} style={{
                background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 10,
                padding: '9px 16px', fontWeight: 600, fontSize: 13,
                opacity: (noteSaving || !newNote.trim()) ? 0.5 : 1,
              }}>Save</button>
            </div>
            {notes.map(n => (
              <div key={n.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
                background: '#fafafa', border: '1px solid #f3f4f6',
                borderRadius: 10, padding: '10px 12px',
              }}>
                <p style={{ fontSize: 13, color: '#374151', margin: 0, flex: 1, whiteSpace: 'pre-wrap' }}>{n.content}</p>
                <button onClick={() => deleteNote(n.id)} style={{
                  border: 'none', background: 'none', color: '#d1d5db', fontSize: 16,
                  flexShrink: 0, marginLeft: 8,
                }}>✕</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── FleetTab ──────────────────────────────────────────────────────────────────
function FleetTab() {
  const [bots, setBots]         = useState([]);
  const [loading, setLoading]   = useState(false);
  const [patch, setPatch]       = useState({});   // clientId → json string
  const [saving, setSaving]     = useState({});
  const [roamData, setRoamData] = useState({});   // clientId → { roamUrl, qrUrl }
  const [roamOpen, setRoamOpen] = useState(null);
  const [copied, setCopied]     = useState({});

  const fetchFleet = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/fleet', { credentials: 'include' });
      if (r.ok) { const d = await r.json(); setBots(d.bots || d || []); }
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchFleet(); }, [fetchFleet]);

  const saveConfig = async (clientId) => {
    const raw = patch[clientId];
    let cfg;
    try { cfg = JSON.parse(raw); } catch { alert('Invalid JSON'); return; }
    setSaving(s => ({ ...s, [clientId]: true }));
    await fetch(`/api/fleet/config/${clientId}`, {
      method: 'PATCH', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg),
    }).catch(() => {});
    setSaving(s => ({ ...s, [clientId]: false }));
    setPatch(p => { const n = { ...p }; delete n[clientId]; return n; });
    fetchFleet();
  };

  const generateRoam = async (clientId) => {
    const r = await fetch(`/api/fleet/roam-link/${clientId}`, { credentials: 'include' }).catch(() => null);
    if (r?.ok) {
      const d = await r.json();
      setRoamData(rd => ({ ...rd, [clientId]: d }));
      setRoamOpen(clientId);
    }
  };

  const copyUrl = (clientId, url) => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(c => ({ ...c, [clientId]: true }));
    setTimeout(() => setCopied(c => ({ ...c, [clientId]: false })), 2000);
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 18, color: '#111' }}>🤖 Bot Fleet</div>
          <div style={{ fontSize: 13, color: '#6b7280', marginTop: 2 }}>Every $250 install phones home here. Click to reprogram remotely.</div>
        </div>
        <button onClick={fetchFleet} style={{
          background: '#f3f4f6', border: 'none', borderRadius: 10, padding: '7px 14px', fontSize: 13, color: '#374151',
        }}>↻ Refresh</button>
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af', fontSize: 14 }}>Loading fleet…</div>
      )}

      {!loading && bots.length === 0 && (
        <div style={{
          textAlign: 'center', padding: 40, background: '#fff', borderRadius: 16,
          border: '1px solid #e5e7eb',
        }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🤖</div>
          <p style={{ fontWeight: 600, color: '#374151', margin: 0 }}>No bots yet</p>
          <p style={{ fontSize: 13, color: '#9ca3af', marginTop: 6 }}>Each $250 install shows up here on first load.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {bots.map(bot => {
          const editing = patch[bot.clientId] !== undefined;
          const rd = roamData[bot.clientId];
          return (
            <div key={bot.clientId} style={{
              background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb',
              overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            }}>
              {/* Bot header */}
              <div style={{ padding: '14px 16px', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                  background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
                }}>
                  {bot.config?.avatarUrl ? <img src={bot.config.avatarUrl} alt="" style={{ width: '100%', height: '100%', borderRadius: 12, objectFit: 'cover' }} /> : '🤖'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {bot.config?.ownerName || bot.name || bot.clientId}
                  </div>
                  <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>ID: {bot.clientId}</div>
                </div>
                <span style={{
                  fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
                  background: bot.active ? '#dcfce7' : '#f3f4f6',
                  color: bot.active ? '#15803d' : '#9ca3af',
                }}>{bot.active ? 'Active' : 'Inactive'}</span>
              </div>

              {/* Actions */}
              <div style={{ padding: '12px 16px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => generateRoam(bot.clientId)} style={{
                  background: '#ede9fe', color: '#7c3aed', border: 'none', borderRadius: 10,
                  padding: '7px 14px', fontSize: 12, fontWeight: 600,
                }}>🔗 Roam Link</button>
                <button onClick={() => setPatch(p => ({
                  ...p,
                  [bot.clientId]: p[bot.clientId] !== undefined
                    ? undefined
                    : JSON.stringify(bot.config || {}, null, 2),
                }))} style={{
                  background: editing ? '#fef3c7' : '#f3f4f6', color: editing ? '#92400e' : '#374151',
                  border: 'none', borderRadius: 10, padding: '7px 14px', fontSize: 12, fontWeight: 600,
                }}>{editing ? 'Cancel edit' : '⚙️ Reprogram'}</button>
              </div>

              {/* Roam panel */}
              {roamOpen === bot.clientId && rd && (
                <div style={{ margin: '0 16px 14px', background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 12, padding: 14 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: '#5b21b6', margin: '0 0 8px' }}>Roam link — send to any device</p>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input readOnly value={rd.roamUrl || rd.url || ''} style={{
                      flex: 1, padding: '7px 10px', border: '1px solid #ddd6fe', borderRadius: 8,
                      fontSize: 12, background: '#fff', outline: 'none', color: '#374151',
                    }} />
                    <button onClick={() => copyUrl(bot.clientId, rd.roamUrl || rd.url || '')} style={{
                      background: copied[bot.clientId] ? '#059669' : '#7c3aed', color: '#fff',
                      border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 600, flexShrink: 0,
                    }}>{copied[bot.clientId] ? '✓ Copied' : 'Copy'}</button>
                  </div>
                  {rd.qrUrl && <img src={rd.qrUrl} alt="QR code" style={{ width: 100, height: 100, marginTop: 10, borderRadius: 8 }} />}
                </div>
              )}

              {/* Config editor */}
              {editing && (
                <div style={{ margin: '0 16px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <textarea
                    value={patch[bot.clientId]} onChange={e => setPatch(p => ({ ...p, [bot.clientId]: e.target.value }))}
                    rows={8}
                    style={{
                      width: '100%', padding: '10px 12px', border: '1px solid #d1d5db',
                      borderRadius: 12, fontSize: 12, fontFamily: 'monospace', resize: 'vertical', outline: 'none',
                    }}
                  />
                  <button onClick={() => saveConfig(bot.clientId)} disabled={saving[bot.clientId]} style={{
                    background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 10,
                    padding: '9px 0', fontWeight: 600, fontSize: 13,
                    opacity: saving[bot.clientId] ? 0.6 : 1,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  }}>
                    {saving[bot.clientId] ? <><Spin />Saving…</> : 'Save config ($35 reprogram)'}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── BriefingTab ───────────────────────────────────────────────────────────────
function BriefingTab({ attorney }) {
  const [stats, setStats]           = useState(null);
  const [briefing, setBriefing]     = useState(null);
  const [briefingLoading, setBriefingLoading] = useState(false);

  const fetchStats = useCallback(async () => {
    const r = await fetch('/api/stats', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setStats(d); }
  }, []);

  const fetchBriefing = useCallback(async () => {
    setBriefingLoading(true);
    const r = await fetch('/api/teacher/morning-briefing', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setBriefing(d); }
    setBriefingLoading(false);
  }, []);

  useEffect(() => { fetchStats(); fetchBriefing(); }, [fetchStats, fetchBriefing]);

  const STAT_CARDS = stats ? [
    { label: 'New leads', value: stats.new_count ?? '—', color: '#7c3aed' },
    { label: 'My leads', value: stats.my_claimed ?? '—', color: '#2563eb' },
    { label: 'This week', value: stats.this_week ?? '—', color: '#059669' },
    { label: 'My week', value: stats.my_week ?? '—', color: '#ea580c' },
  ] : [];

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Greeting */}
      <div style={{
        background: 'linear-gradient(135deg, #1e1b4b, #4c1d95)',
        borderRadius: 20, padding: 20, color: '#fff',
      }}>
        <div style={{ fontSize: 22, fontWeight: 800 }}>
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {attorney?.name?.split(' ')[0] || 'there'} 👋
        </div>
        <div style={{ fontSize: 14, color: '#c4b5fd', marginTop: 4 }}>
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
      </div>

      {/* Stat cards */}
      {STAT_CARDS.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {STAT_CARDS.map(c => (
            <div key={c.label} style={{
              background: '#fff', borderRadius: 14, border: '1px solid #e5e7eb', padding: '14px 16px',
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5 }}>{c.label}</div>
              <div style={{ fontSize: 30, fontWeight: 800, color: c.color, marginTop: 4 }}>{c.value}</div>
            </div>
          ))}
        </div>
      )}
      {!stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {[1,2,3,4].map(i => (
            <div key={i} style={{
              background: '#f3f4f6', borderRadius: 14, height: 82,
              animation: 'pulse 1.5s ease-in-out infinite',
            }} />
          ))}
        </div>
      )}

      {/* Morning briefing */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15, color: '#111' }}>
            🌅 Morning Briefing
          </div>
          <button onClick={fetchBriefing} disabled={briefingLoading} style={{
            background: 'none', border: 'none', fontSize: 12, color: '#9ca3af', cursor: 'pointer',
          }}>{briefingLoading ? '…' : '↻ Refresh'}</button>
        </div>

        {briefingLoading && !briefing && (
          <div style={{ fontSize: 13, color: '#9ca3af', textAlign: 'center', padding: '16px 0' }}>
            Loading your briefing…
          </div>
        )}

        {briefing && (() => {
          const urgent = (briefing.tasks_overdue || [])
            .concat(briefing.sol_urgent || [])
            .concat(briefing.hot_alerts || []);
          const today  = briefing.tasks_today || [];
          const uncontacted = briefing.uncontacted || [];
          const totalItems = urgent.length + today.length + uncontacted.length;

          if (totalItems === 0) return (
            <div style={{ fontSize: 13, color: '#059669', fontWeight: 500 }}>
              ✅ You're all caught up — no overdue tasks, no urgent deadlines, no uncontacted leads.
            </div>
          );

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {urgent.length > 0 && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#b91c1c', marginBottom: 8 }}>🔴 Urgent ({urgent.length})</div>
                  {urgent.map((item, i) => (
                    <div key={i} style={{ fontSize: 13, color: '#7f1d1d', padding: '4px 0', borderBottom: i < urgent.length - 1 ? '1px solid #fee2e2' : 'none' }}>
                      {item.title || item.name || item.note || JSON.stringify(item)}
                    </div>
                  ))}
                </div>
              )}
              {today.length > 0 && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#92400e', marginBottom: 8 }}>📋 Today ({today.length})</div>
                  {today.map((item, i) => (
                    <div key={i} style={{ fontSize: 13, color: '#78350f', padding: '4px 0', borderBottom: i < today.length - 1 ? '1px solid #fde68a' : 'none' }}>
                      {item.title || item.name || item.note || JSON.stringify(item)}
                    </div>
                  ))}
                </div>
              )}
              {uncontacted.length > 0 && (
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 12, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#1d4ed8', marginBottom: 8 }}>👤 Uncontacted leads ({uncontacted.length})</div>
                  {uncontacted.slice(0, 5).map((item, i) => (
                    <div key={i} style={{ fontSize: 13, color: '#1e40af', padding: '4px 0', borderBottom: i < Math.min(uncontacted.length, 5) - 1 ? '1px solid #bfdbfe' : 'none' }}>
                      {item.name || item.client_name || JSON.stringify(item)}
                    </div>
                  ))}
                  {uncontacted.length > 5 && <div style={{ fontSize: 12, color: '#93c5fd', marginTop: 4 }}>+{uncontacted.length - 5} more</div>}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}

// ── MaxDashboard (root) ───────────────────────────────────────────────────────
export default function MaxDashboard() {
  const nav = useNavigate();
  const [attorney, setAttorney]   = useState(null);
  const [pwaPrompt, setPwaPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [tab, setTab]             = useState(
    () => new URLSearchParams(window.location.search).get('tab') || 'teacher'
  );

  useEffect(() => {
    fetch('/api/attorney/me', { credentials: 'include' })
      .then(r => { if (r.status === 401) { nav('/login'); return null; } return r.json(); })
      .then(d => { if (d) setAttorney(d); })
      .catch(() => nav('/login'));

    const handler = e => { e.preventDefault(); setPwaPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => setInstalled(true));
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, [nav]);

  const install = async () => {
    if (!pwaPrompt) return;
    pwaPrompt.prompt();
    const { outcome } = await pwaPrompt.userChoice;
    if (outcome === 'accepted') { setPwaPrompt(null); setInstalled(true); }
  };

  const logout = async () => {
    await fetch('/api/attorney/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    nav('/login');
  };

  const TABS = [
    { id: 'teacher',  icon: '👨‍🏫', label: 'Max'      },
    { id: 'briefing', icon: '📋', label: 'Briefing' },
    { id: 'fleet',    icon: '🤖', label: 'Fleet'    },
  ];

  if (!attorney) return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #1e1b4b, #4c1d95)',
    }}>
      <div style={{ fontSize: 40, animation: 'spin 1s linear infinite' }}>🤖</div>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: '#f9fafb' }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1}50%{opacity:0.5} }
      `}</style>

      {/* Top bar */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: '#fff', borderBottom: '1px solid #e5e7eb',
        padding: '10px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 24 }}>🤖</span>
          <span style={{ fontWeight: 800, fontSize: 17, color: '#111' }}>Max</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {!installed && pwaPrompt && (
            <button onClick={install} style={{
              background: '#7c3aed', color: '#fff', border: 'none',
              borderRadius: 10, padding: '6px 14px', fontSize: 12, fontWeight: 600,
            }}>Install</button>
          )}
          <button onClick={logout} style={{
            background: 'none', border: 'none', color: '#9ca3af', fontSize: 12, fontWeight: 500,
          }}>Sign out</button>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{
        background: '#fff', borderBottom: '1px solid #e5e7eb',
        display: 'flex', justifyContent: 'center',
        padding: '6px 16px',
      }}>
        <div style={{
          display: 'flex', background: '#f3f4f6', borderRadius: 12, padding: 4, gap: 2,
        }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: '8px 20px', borderRadius: 10, border: 'none', fontWeight: 600, fontSize: 13,
              background: tab === t.id ? '#fff' : 'transparent',
              color: tab === t.id ? '#111' : '#9ca3af',
              boxShadow: tab === t.id ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
              transition: 'all 0.15s',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Page content */}
      <div style={{ padding: '0 16px', maxWidth: 720, margin: '0 auto' }}>
        {tab === 'teacher'  && <TeacherTab  attorney={attorney} />}
        {tab === 'briefing' && <BriefingTab attorney={attorney} />}
        {tab === 'fleet'    && <FleetTab />}
      </div>

      {/* Bottom safe area on mobile */}
      <div style={{ height: 32 }} />
    </div>
  );
}
