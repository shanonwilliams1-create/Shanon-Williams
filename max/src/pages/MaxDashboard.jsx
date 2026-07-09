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

// Law firm accounts Max can set up automatically
const LAW_FIRM_PACK = [
  { name: 'Google Business Profile', url: 'https://business.google.com', task: 'create a new Google Business Profile for my law firm' },
  { name: 'Yelp for Business',        url: 'https://biz.yelp.com/signup', task: 'sign up for a Yelp for Business account for my law firm' },
  { name: 'Avvo',                     url: 'https://www.avvo.com/lawyers/signup', task: 'create a free attorney profile on Avvo' },
  { name: 'FindLaw',                  url: 'https://lawyers.findlaw.com/signup', task: 'create a free attorney listing on FindLaw' },
  { name: 'Justia',                   url: 'https://www.justia.com/lawyers/claim-profile', task: 'claim or create a lawyer profile on Justia' },
  { name: 'Super Lawyers',            url: 'https://www.superlawyers.com/attorney/registration', task: 'register an attorney profile on Super Lawyers' },
  { name: 'LinkedIn',                 url: 'https://www.linkedin.com/signup', task: 'create a LinkedIn account for my law firm' },
  { name: 'Facebook Business',        url: 'https://www.facebook.com/pages/create', task: 'create a Facebook Business page for my law firm' },
];

// Push a credential into the browser's built-in password manager (→ iCloud Keychain on iPhone Safari)
async function pushToKeychain(siteUrl, username, password, siteName) {
  if (!window.PasswordCredential) return false;
  try {
    const cred = new window.PasswordCredential({ id: username, password, name: siteName });
    await navigator.credentials.store(cred);
    return true;
  } catch { return false; }
}

// ── VaultTab — credential vault + browser automation ─────────────────────────
function VaultTab() {
  const [creds, setCreds]           = useState([]);
  const [loading, setLoading]       = useState(false);
  const [showPw, setShowPw]         = useState({});
  const [copied, setCopied]         = useState({});
  const [keychainSaved, setKeychainSaved] = useState({});
  const [addOpen, setAddOpen]       = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [packOpen, setPackOpen]     = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Add form
  const [addSite, setAddSite]   = useState('');
  const [addUrl, setAddUrl]     = useState('');
  const [addUser, setAddUser]   = useState('');
  const [addPw, setAddPw]       = useState('');
  const [addNotes, setAddNotes] = useState('');
  const [addSaving, setAddSaving] = useState(false);

  // Browse
  const [browseUrl, setBrowseUrl]   = useState('');
  const [browseTask, setBrowseTask] = useState('sign me up for an account');
  const [browseBusy, setBrowseBusy] = useState(false);
  const [browseResult, setBrowseResult] = useState(null);

  // Law firm pack
  const [packQueue, setPackQueue]     = useState([]);   // items queued to run
  const [packStatus, setPackStatus]   = useState({});   // name → 'pending'|'running'|'done'|'error'
  const [packRunning, setPackRunning] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/vault', { credentials: 'include' });
      const d = await r.json();
      if (r.ok) setCreds(d.credentials || []);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const copyText = (id, text) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(v => ({ ...v, [id]: true }));
    setTimeout(() => setCopied(v => ({ ...v, [id]: false })), 1500);
  };

  const saveToPhone = async (c) => {
    const ok = await pushToKeychain(c.site_url || `https://${c.site_name}`, c.username, c.password, c.site_name);
    if (ok) {
      setKeychainSaved(v => ({ ...v, [c.id]: true }));
    } else {
      // Keychain API unavailable — copy both so user can add manually
      navigator.clipboard.writeText(`${c.username}\t${c.password}`).catch(() => {});
      alert(`Copied username + password for ${c.site_name}.\n\nIn Safari: open Settings → Passwords → + to add manually.`);
    }
  };

  const addCred = async e => {
    e.preventDefault();
    if (!addSite || !addUser || !addPw) return;
    setAddSaving(true);
    try {
      const r = await fetch('/api/vault', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ site_name: addSite, site_url: addUrl, username: addUser, password: addPw, notes: addNotes }),
      });
      if (r.ok) {
        setAddOpen(false);
        setAddSite(''); setAddUrl(''); setAddUser(''); setAddPw(''); setAddNotes('');
        load();
        // Offer to save to iPhone right away
        pushToKeychain(addUrl || `https://${addSite}`, addUser, addPw, addSite).catch(() => {});
      }
    } catch { /* ignore */ } finally { setAddSaving(false); }
  };

  const deleteCred = async id => {
    try {
      await fetch(`/api/vault/${id}`, { method: 'DELETE', credentials: 'include' });
      setCreds(c => c.filter(x => x.id !== id));
      setDeleteConfirm(null);
    } catch { /* ignore */ }
  };

  const browse = async e => {
    e.preventDefault();
    if (!browseUrl) return;
    setBrowseBusy(true);
    setBrowseResult(null);
    try {
      const r = await fetch('/api/teacher/browse', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: browseUrl, task: browseTask }),
      });
      const d = await r.json();
      setBrowseResult(d);
      if (d.credentials_saved) {
        load();
        // Auto-push to keychain
        pushToKeychain(browseUrl, d.username || '', d.plan?.generated_password || '', d.site_name || '').catch(() => {});
      }
    } catch (e) { setBrowseResult({ error: e.message }); } finally { setBrowseBusy(false); }
  };

  // Run law firm pack items one by one
  const runPack = async (selected) => {
    if (!selected.length) return;
    setPackRunning(true);
    const statusInit = {};
    selected.forEach(s => { statusInit[s.name] = 'pending'; });
    setPackStatus(statusInit);

    for (const item of selected) {
      setPackStatus(v => ({ ...v, [item.name]: 'running' }));
      try {
        const r = await fetch('/api/teacher/browse', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: item.url, task: item.task }),
        });
        const d = await r.json();
        if (d.credentials_saved) {
          pushToKeychain(item.url, d.username || '', d.plan?.generated_password || '', item.name).catch(() => {});
        }
        setPackStatus(v => ({ ...v, [item.name]: d.ok ? 'done' : 'error' }));
      } catch { setPackStatus(v => ({ ...v, [item.name]: 'error' })); }
    }
    load();
    setPackRunning(false);
  };

  const S = {
    card: {
      background: '#fff', borderRadius: 14, padding: '14px 16px',
      border: '1px solid #e5e7eb', marginBottom: 10,
      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    },
    label: { fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 },
    input: {
      width: '100%', padding: '9px 12px', border: '1px solid #d1d5db',
      borderRadius: 10, fontSize: 14, outline: 'none',
    },
    btn: (color = '#7c3aed') => ({
      background: color, color: '#fff', border: 'none', borderRadius: 10,
      padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
    }),
  };

  const hasKeychain = typeof window !== 'undefined' && !!window.PasswordCredential;

  return (
    <div style={{ paddingTop: 20 }}>
      {/* Header row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>🔑 Vault</h2>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: '#6b7280' }}>
            {creds.length} saved login{creds.length !== 1 ? 's' : ''} — encrypted end-to-end
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button onClick={() => { setPackOpen(v => !v); setBrowseOpen(false); setAddOpen(false); }}
            style={{ ...S.btn('#0f766e'), padding: '7px 12px', fontSize: 11 }}>
            🏛️ Firm Setup
          </button>
          <button onClick={() => { setBrowseOpen(v => !v); setPackOpen(false); setAddOpen(false); }}
            style={{ ...S.btn('#059669'), padding: '7px 12px', fontSize: 11 }}>
            🌐 Auto Sign-Up
          </button>
          <button onClick={() => { setAddOpen(v => !v); setPackOpen(false); setBrowseOpen(false); }}
            style={{ ...S.btn(), padding: '7px 12px', fontSize: 11 }}>
            + Add
          </button>
        </div>
      </div>

      {/* Law firm starter pack */}
      {packOpen && (
        <div style={{ ...S.card, border: '1px solid #99f6e4', background: '#f0fdfa', marginBottom: 16 }}>
          <p style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: '#134e4a' }}>
            🏛️ Law Firm Starter Pack
          </p>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#115e59' }}>
            Max signs your firm up for all these accounts automatically. Credentials saved to Vault + pushed to your iPhone.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
            {LAW_FIRM_PACK.map(item => {
              const st = packStatus[item.name];
              const checked = packQueue.includes(item.name);
              return (
                <label key={item.name} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
                  borderRadius: 8, background: '#fff', border: '1px solid #d1fae5',
                  cursor: packRunning ? 'default' : 'pointer',
                }}>
                  <input type="checkbox" checked={checked} disabled={packRunning}
                    onChange={() => setPackQueue(q => checked ? q.filter(n => n !== item.name) : [...q, item.name])}
                  />
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{item.name}</span>
                  <span style={{ fontSize: 12 }}>
                    {st === 'running' ? '⏳' : st === 'done' ? '✅' : st === 'error' ? '❌' : st === 'pending' ? '⌛' : ''}
                  </span>
                </label>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setPackQueue(LAW_FIRM_PACK.map(i => i.name))} disabled={packRunning}
              style={{ ...S.btn('#0f766e'), fontSize: 12, padding: '7px 14px', flex: 1 }}>
              Select All
            </button>
            <button
              onClick={() => runPack(LAW_FIRM_PACK.filter(i => packQueue.includes(i.name)))}
              disabled={packRunning || !packQueue.length}
              style={{ ...S.btn('#059669'), fontSize: 12, padding: '7px 14px', flex: 2, opacity: (!packQueue.length || packRunning) ? 0.5 : 1 }}>
              {packRunning ? '⏳ Max is working…' : `🚀 Set Up ${packQueue.length} Account${packQueue.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </div>
      )}

      {/* Single site browser automation */}
      {browseOpen && (
        <div style={{ ...S.card, border: '1px solid #d1fae5', background: '#f0fdf4', marginBottom: 16 }}>
          <p style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 600, color: '#065f46' }}>
            🤖 Max opens the website, fills the form, saves your login automatically.
          </p>
          <form onSubmit={browse} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={S.label}>Website URL</label>
              <input style={S.input} placeholder="e.g. yelp.com or https://example.com/signup"
                value={browseUrl} onChange={e => setBrowseUrl(e.target.value)} required />
            </div>
            <div>
              <label style={S.label}>Task for Max</label>
              <input style={S.input} placeholder="sign me up for an account"
                value={browseTask} onChange={e => setBrowseTask(e.target.value)} />
            </div>
            <button type="submit" disabled={browseBusy} style={{ ...S.btn('#059669'), opacity: browseBusy ? 0.6 : 1 }}>
              {browseBusy ? '⏳ Max is working…' : '🚀 Go — Max handles it'}
            </button>
          </form>
          {browseResult && (
            <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 10, fontSize: 13,
              background: browseResult.error ? '#fef2f2' : '#ecfdf5',
              color: browseResult.error ? '#b91c1c' : '#065f46',
              border: `1px solid ${browseResult.error ? '#fecaca' : '#a7f3d0'}`,
            }}>
              {browseResult.error
                ? `❌ ${browseResult.error}${browseResult.hint ? ' — ' + browseResult.hint : ''}`
                : browseResult.credentials_saved
                  ? `✅ Signed up on ${browseResult.site_name} — login saved to Vault${hasKeychain ? ' + iPhone' : ''}!`
                  : `ℹ️ ${browseResult.message || 'Done'}`
              }
            </div>
          )}
        </div>
      )}

      {/* Add credential form */}
      {addOpen && (
        <div style={{ ...S.card, border: '1px solid #ddd6fe', background: '#faf5ff', marginBottom: 16 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>Add Login Manually</h3>
          <form onSubmit={addCred} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={S.label}>Site Name *</label>
                <input style={S.input} placeholder="Yelp" value={addSite} onChange={e => setAddSite(e.target.value)} required />
              </div>
              <div>
                <label style={S.label}>URL</label>
                <input style={S.input} placeholder="https://yelp.com" value={addUrl} onChange={e => setAddUrl(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={S.label}>Username / Email *</label>
                <input style={S.input} placeholder="you@email.com" value={addUser} onChange={e => setAddUser(e.target.value)} required />
              </div>
              <div>
                <label style={S.label}>Password *</label>
                <input style={S.input} type="password" placeholder="••••••••" value={addPw} onChange={e => setAddPw(e.target.value)} required />
              </div>
            </div>
            <div>
              <label style={S.label}>Notes</label>
              <input style={S.input} placeholder="optional notes" value={addNotes} onChange={e => setAddNotes(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" disabled={addSaving} style={{ ...S.btn(), flex: 1, opacity: addSaving ? 0.6 : 1 }}>
                {addSaving ? 'Saving…' : 'Save to Vault'}
              </button>
              <button type="button" onClick={() => setAddOpen(false)} style={{ ...S.btn('#6b7280'), flex: 1 }}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Credential list */}
      {loading && <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af' }}>Loading vault…</div>}
      {!loading && creds.length === 0 && (
        <div style={{ textAlign: 'center', padding: 48, color: '#9ca3af' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔐</div>
          <p style={{ margin: 0, fontSize: 14 }}>Vault is empty.</p>
          <p style={{ margin: '6px 0 0', fontSize: 13 }}>
            Tap <strong>Firm Setup</strong> and Max signs your firm up for all the key accounts — no typing required.
          </p>
        </div>
      )}
      {creds.map(c => (
        <div key={c.id} style={S.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 16 }}>🔑</span>
                <strong style={{ fontSize: 15 }}>{c.site_name}</strong>
                {c.site_url && (
                  <a href={c.site_url} target="_blank" rel="noreferrer"
                    style={{ fontSize: 11, color: '#7c3aed', textDecoration: 'none' }}>↗ open</a>
                )}
              </div>

              {/* Username */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span style={{ ...S.label, minWidth: 68 }}>Username</span>
                <span style={{ fontSize: 13, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {c.username}
                </span>
                <button onClick={() => copyText(`u-${c.id}`, c.username)} style={{
                  background: 'none', border: '1px solid #e5e7eb', borderRadius: 6,
                  padding: '2px 8px', fontSize: 11, cursor: 'pointer',
                  color: copied[`u-${c.id}`] ? '#059669' : '#6b7280',
                }}>
                  {copied[`u-${c.id}`] ? '✓' : 'Copy'}
                </button>
              </div>

              {/* Password */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ ...S.label, minWidth: 68 }}>Password</span>
                <span style={{ fontSize: 13, flex: 1, fontFamily: 'monospace', letterSpacing: showPw[c.id] ? 0 : 2 }}>
                  {showPw[c.id] ? c.password : '••••••••'}
                </span>
                <button onClick={() => setShowPw(v => ({ ...v, [c.id]: !v[c.id] }))} style={{
                  background: 'none', border: '1px solid #e5e7eb', borderRadius: 6,
                  padding: '2px 8px', fontSize: 11, color: '#6b7280', cursor: 'pointer',
                }}>
                  {showPw[c.id] ? 'Hide' : 'Show'}
                </button>
                <button onClick={() => copyText(`p-${c.id}`, c.password)} style={{
                  background: 'none', border: '1px solid #e5e7eb', borderRadius: 6,
                  padding: '2px 8px', fontSize: 11, cursor: 'pointer',
                  color: copied[`p-${c.id}`] ? '#059669' : '#6b7280',
                }}>
                  {copied[`p-${c.id}`] ? '✓' : 'Copy'}
                </button>
              </div>

              {/* Save to iPhone button */}
              <div style={{ marginTop: 8 }}>
                {keychainSaved[c.id] ? (
                  <span style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>✅ Saved to iPhone passwords</span>
                ) : (
                  <button onClick={() => saveToPhone(c)} style={{
                    background: 'none', border: '1px solid #d1d5db', borderRadius: 8,
                    padding: '4px 10px', fontSize: 11, color: '#374151', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                  }}>
                    📱 Save to iPhone
                  </button>
                )}
              </div>

              {c.notes && (
                <p style={{ margin: '6px 0 0', fontSize: 12, color: '#9ca3af' }}>{c.notes}</p>
              )}
            </div>

            {/* Delete */}
            <div style={{ marginLeft: 8, flexShrink: 0 }}>
              {deleteConfirm === c.id ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <button onClick={() => deleteCred(c.id)} style={{ ...S.btn('#dc2626'), padding: '4px 10px', fontSize: 11 }}>
                    Delete
                  </button>
                  <button onClick={() => setDeleteConfirm(null)} style={{ ...S.btn('#6b7280'), padding: '4px 10px', fontSize: 11 }}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button onClick={() => setDeleteConfirm(c.id)} style={{
                  background: 'none', border: 'none', color: '#d1d5db', fontSize: 18, cursor: 'pointer', padding: 4,
                }}>✕</button>
              )}
            </div>
          </div>
        </div>
      ))}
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
    { id: 'vault',    icon: '🔑', label: 'Vault'    },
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
        {tab === 'vault'    && <VaultTab />}
        {tab === 'fleet'    && <FleetTab />}
      </div>

      {/* Bottom safe area on mobile */}
      <div style={{ height: 32 }} />
    </div>
  );
}
