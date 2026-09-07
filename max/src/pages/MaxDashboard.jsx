import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

// ── Web Speech voice — stays on, safe restart with failure cap ───────────────
// Restarts after each utterance (800ms gap) so the mic stays active.
// Stops after 8 consecutive silent sessions to prevent browser hangs.
function startWebSpeech(onTranscript, onState) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { onState('idle'); return () => {}; }

  let active = true;
  let restartTimer = null;
  let failCount = 0;

  function launch() {
    if (!active) return;
    const rec = new SR();
    rec.lang = 'en-US';
    rec.continuous = false;
    rec.interimResults = false;
    let gotResult = false;

    rec.onresult = e => {
      if (!active) return;
      gotResult = true;
      failCount = 0;
      const t = (e.results[0]?.[0]?.transcript || '').trim();
      if (t) onTranscript(t);
    };

    rec.onerror = e => {
      if (!active) return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        active = false; onState('idle');
      }
      // onend fires next and handles restart
    };

    rec.onend = () => {
      if (!active) { onState('idle'); return; }
      if (!gotResult) failCount++;
      if (failCount >= 8) {
        // 8 silent sessions in a row — something is wrong, stop safely
        active = false; onState('idle'); return;
      }
      restartTimer = setTimeout(launch, 800);
    };

    try { rec.start(); } catch { active = false; onState('idle'); }
  }

  launch();
  onState('listening');

  return () => {
    active = false;
    clearTimeout(restartTimer);
    onState('idle');
  };
}

// ── Deepgram voice helper (falls back to Web Speech if key not set) ───────────
// onFeatures(avg) is optional — called with [rms, zcr, pitch] after each final transcript
async function startDeepgramVoice(onTranscript, onState, onFeatures) {
  try {
    const r = await fetch('/api/deepgram/token', { credentials: 'include' });
    if (!r.ok) {
      // No Deepgram key — use browser's built-in speech recognition
      return startWebSpeech(onTranscript, onState);
    }
    const { token } = await r.json();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    // Web Audio feature extraction
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    const src = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    src.connect(analyser);
    const bufLen = analyser.fftSize;
    const buf = new Float32Array(bufLen);
    let featureBuf = [];

    const extractFeatures = () => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < bufLen; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / bufLen);
      let zcr = 0;
      for (let i = 1; i < bufLen; i++) if ((buf[i] >= 0) !== (buf[i - 1] >= 0)) zcr++;
      const zcrN = zcr / bufLen;
      const sr = audioCtx.sampleRate;
      const minLag = Math.floor(sr / 400), maxLag = Math.floor(sr / 80);
      let maxC = 0, pitch = 0;
      for (let lag = minLag; lag < Math.min(maxLag, bufLen - 1); lag++) {
        let c = 0;
        for (let i = 0; i < bufLen - lag; i++) c += buf[i] * buf[i + lag];
        if (c > maxC) { maxC = c; pitch = sr / lag; }
      }
      return [rms, zcrN, pitch / 500];
    };

    const featInterval = setInterval(() => {
      const f = extractFeatures();
      if (f[0] > 0.01) { featureBuf.push(f); if (featureBuf.length > 40) featureBuf.shift(); }
    }, 100);

    const params = new URLSearchParams({
      model: 'nova-2', language: 'en-US', smart_format: 'true',
      punctuate: 'true', interim_results: 'false', endpointing: '600',
    });
    const ws = new WebSocket(`wss://api.deepgram.com/v1/listen?${params}`, ['token', token]);
    let mediaRec = null;
    ws.onopen = () => {
      onState('listening');
      mediaRec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg' });
      mediaRec.ondataavailable = e => { if (e.data.size > 0 && ws.readyState === 1) ws.send(e.data); };
      mediaRec.start(250);
    };
    ws.onmessage = e => {
      try {
        const d = JSON.parse(e.data);
        const t = d?.channel?.alternatives?.[0]?.transcript;
        if (t && d.is_final) {
          if (onFeatures && featureBuf.length >= 5) {
            const avg = featureBuf.reduce((a, f) => [a[0] + f[0], a[1] + f[1], a[2] + f[2]], [0, 0, 0])
              .map(v => v / featureBuf.length);
            onFeatures(avg);
          }
          featureBuf = [];
          onTranscript(t);
        }
      } catch {}
    };
    ws.onerror = () => { return startWebSpeech(onTranscript, onState); };
    ws.onclose = () => {
      clearInterval(featInterval);
      audioCtx.close().catch(() => {});
      stream.getTracks().forEach(t => t.stop());
      onState('idle');
    };
    return () => {
      clearInterval(featInterval);
      audioCtx.close().catch(() => {});
      mediaRec?.stop();
      ws.close();
      stream.getTracks().forEach(t => t.stop());
    };
  } catch {
    // Final fallback — try Web Speech before giving up
    return startWebSpeech(onTranscript, onState);
  }
}

// ── Global error toast ────────────────────────────────────────────────────────
let _maxToast = null;
export function maxToast(msg) { _maxToast?.(msg); }

// Wraps fetch — on non-ok response toasts the error automatically
async function apiFetch(url, opts = {}) {
  try {
    const r = await fetch(url, { credentials: 'include', ...opts });
    if (!r.ok) {
      let msg = `${url} → ${r.status}`;
      try { const d = await r.clone().json(); msg = d.error || d.message || msg; } catch {}
      maxToast(msg);
      return null;
    }
    return r;
  } catch (e) {
    maxToast(`Network error: ${e.message}`);
    return null;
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
  const nav = useNavigate();
  const audioRef = useRef(null);
  const speakText = (text) => {
    if (!text) return;
    setLastSpokenText(text);
    setMaxSpeaking(true);
    const ss = window.speechSynthesis;
    ss.cancel();
    // Chrome bug: resume if paused, then give a tick before speaking
    if (ss.paused) ss.resume();
    setTimeout(() => {
      const utt = new SpeechSynthesisUtterance(text);
      utt.rate = 0.9;
      utt.pitch = 1;
      utt.volume = 1;
      utt.onend = () => {
        setMaxSpeaking(false);
        if (wasListeningRef.current) startVoiceRef.current?.();
      };
      utt.onerror = () => setMaxSpeaking(false);
      ss.speak(utt);
    }, 50);
    // Pause mic while Max speaks
    wasListeningRef.current = listening;
    if (listening) {
      clearTimeout(submitTimerRef.current);
      stopVoiceRef.current?.();
      stopVoiceRef.current = null;
      setListening(false);
    }
  };

  // Router
  const [routerInput, setRouterInput]   = useState('');
  const [routerLoading, setRouterLoading] = useState(false);
  const [routerResult, setRouterResult]   = useState(null);
  const [routerError, setRouterError]     = useState('');

  // General ask
  const [askQ, setAskQ]         = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askResult, setAskResult]   = useState('');
  const [askError, setAskError]     = useState('');
  const [askOpen, setAskOpen]     = useState(false);
  const [askDisplay, setAskDisplay]   = useState('');
  const [lastSpokenText, setLastSpokenText] = useState('');
  const [audioSrc, setAudioSrc]   = useState('');
  const [maxSpeaking, setMaxSpeaking] = useState(false);
  const [ttsError, setTtsError]       = useState('');
  const audioBlobRef              = useRef('');

  // Business builder
  const [bizResult, setBizResult]     = useState(null);
  const [bizLoading, setBizLoading]   = useState(false);
  const [bizError, setBizError]       = useState('');
  const [awaitingBizAnswer, setAwaitingBizAnswer] = useState(false);
  const awaitingBizAnswerRef = useRef(false);
  const [bizQIndex, setBizQIndex]     = useState(0);

  // Step 1 content writer
  const [step1Content, setStep1Content]   = useState(null);
  const [step1Loading, setStep1Loading]   = useState(false);
  const [step1Error, setStep1Error]       = useState('');
  const [copiedField, setCopiedField]     = useState('');

  // Write assistant
  const [writeOpen, setWriteOpen]     = useState(false);
  const [writeType, setWriteType]     = useState('email');
  const [writeTone, setWriteTone]     = useState('professional');
  const [writeSubject, setWriteSubject] = useState('');
  const [writeBody, setWriteBody]     = useState('');
  const [writeLoading, setWriteLoading] = useState(false);
  const [writeResult, setWriteResult]   = useState('');
  const [writeError, setWriteError]     = useState('');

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
  const [micPrompt, setMicPrompt]     = useState(false);
  const submitTimerRef                = useRef(null);
  const handleRouteRef                = useRef(null);
  const abortRef                      = useRef(null);
  const routeGenRef                   = useRef(0);
  const [micError, setMicError]       = useState('');
  const stopVoiceRef    = useRef(null);
  const audioCtxRef     = useRef(null);
  const wasListeningRef = useRef(false);
  const startVoiceRef   = useRef(null);
  const audioEndedRef   = useRef(null);
  const bufSrcRef       = useRef(null);
  const bizResultRef    = useRef(null);

  // Voice speaker recognition
  const [speakerName, setSpeakerName]   = useState(null);    // identified name or null
  const [askingName, setAskingName]     = useState(false);   // prompt for name
  const [nameInput, setNameInput]       = useState('');
  const [enrolling, setEnrolling]       = useState(false);
  const [voiceFeatures, setVoiceFeatures] = useState([]);    // collected feature vectors
  const [utteranceCount, setUtteranceCount] = useState(0);
  const [voiceProfiles, setVoiceProfiles] = useState([]);
  const [showProfiles, setShowProfiles] = useState(false);
  const pendingIdentifyRef = useRef(false);

  const fetchMemories = useCallback(async () => {
    const r = await fetch('/api/teacher/memories', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setMemories(d.memories || []); }
  }, []);

  const fetchNotes = useCallback(async () => {
    const r = await fetch('/api/teacher/notes', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setNotes(d.notes || []); }
  }, []);

  const deleteMemory = async id => {
    await fetch(`/api/teacher/memory/${id}`, { method: 'DELETE', credentials: 'include' }).catch(e => { maxToast('Memory delete: ' + (e.message || 'failed')); });
    setMemories(m => m.filter(x => x.id !== id));
  };

  const deleteNote = async id => {
    await fetch(`/api/teacher/notes/${id}`, { method: 'DELETE', credentials: 'include' }).catch(e => { maxToast('Note delete: ' + (e.message || 'failed')); });
    setNotes(n => n.filter(x => x.id !== id));
  };

  const saveNote = async () => {
    if (!newNote.trim()) return;
    setNoteSaving(true);
    const r = await fetch('/api/teacher/notes', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note_text: newNote }),
    }).catch(() => null);
    if (r?.ok) {
      setNewNote('');
      fetchNotes();
    }
    setNoteSaving(false);
  };

  const fetchVoiceProfiles = useCallback(async () => {
    const r = await fetch('/api/voice/profiles', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setVoiceProfiles(d.profiles || []); }
  }, []);

  const identifyVoice = async (features) => {
    if (pendingIdentifyRef.current || speakerName) return;
    pendingIdentifyRef.current = true;
    try {
      const r = await fetch('/api/voice/identify', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ features }),
      });
      const d = await r.json();
      if (d.identified) {
        setSpeakerName(d.person_name);
        setAskResult(`Welcome back, ${d.person_name}! How can I help you today?`);
        setAskOpen(true);
      } else {
        // After 2+ utterances and still unknown, ask for name
        setAskingName(true);
      }
    } catch (e) { maxToast('Voice ID: ' + (e.message || 'failed')); } finally { pendingIdentifyRef.current = false; }
  };

  const handleVoiceFeatures = (features) => {
    setVoiceFeatures(prev => {
      const next = [...prev, features];
      if (next.length >= 5 && !pendingIdentifyRef.current && !speakerName) {
        const avg = next.reduce((a, f) => [a[0] + f[0], a[1] + f[1], a[2] + f[2]], [0, 0, 0])
          .map(v => v / next.length);
        identifyVoice(avg);
      }
      return next.slice(-30);
    });
  };

  const enrollSpeaker = async () => {
    if (!nameInput.trim()) return;
    setEnrolling(true);
    try {
      const avg = voiceFeatures.length
        ? voiceFeatures.reduce((a, f) => [a[0] + f[0], a[1] + f[1], a[2] + f[2]], [0, 0, 0])
            .map(v => v / voiceFeatures.length)
        : [0, 0, 0];
      const r = await fetch('/api/voice/enroll', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ person_name: nameInput.trim(), features: avg }),
      });
      if (r.ok) {
        setSpeakerName(nameInput.trim());
        setAskingName(false);
        setNameInput('');
        setAskResult(`Nice to meet you, ${nameInput.trim()}! I'll remember your voice from now on. How can I help you?`);
        setAskOpen(true);
        fetchVoiceProfiles();
      }
    } catch (e) { maxToast('Voice enroll: ' + (e.message || 'failed')); } finally { setEnrolling(false); }
  };

  const deleteVoiceProfile = async (id) => {
    await fetch(`/api/voice/profile/${id}`, { method: 'DELETE', credentials: 'include' }).catch(e => { maxToast('Voice profile delete: ' + (e.message || 'failed')); });
    setVoiceProfiles(p => p.filter(x => x.id !== id));
    setShowProfiles(false);
  };

  const isBizIntent = (q) =>
    /(build|start|create|launch|make|set\s*up|open|run)\s+(me\s+)?(a|an|my)?\s*(business|company|venture|side\s*hustle|startup|biz|shop|store|service|brand)/i.test(q)
    || /\bbuild\s+a\s+business\b/i.test(q)
    || /\bstart\s+a\s+business\b/i.test(q)
    || /\bmake\s+money\s+online\b/i.test(q)
    || /\bmy\s+own\s+business\b/i.test(q)
    || /\bstart\s+something\b/i.test(q);

  const handleRoute = async () => {
    if (!routerInput.trim()) return;
    // Unlock AudioContext (safe — catches any browser restriction)
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume().catch(() => {});
    } catch {}
    // Cancel any in-progress request so new voice always gets through
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const gen = ++routeGenRef.current;
    const question = routerInput.trim();
    setRouterLoading(true);
    setRouterInput('');
    setAskQ(question);
    setAskOpen(true);
    setAskResult(''); setAskDisplay(''); setAskError(''); setRouterError(''); setRouterResult(null);
    setAskLoading(true);

    // If we're mid-Q&A, route this answer to /api/teacher/ask (not isBizIntent)
    if (awaitingBizAnswer) {
      setBizLoading(true);
      const timer = setTimeout(() => ctrl.abort(), 180000);
      try {
        const ar = await fetch('/api/teacher/ask', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        const ad = await ar.json();
        if (routeGenRef.current !== gen) return;
        if (!ar.ok) {
          const errMsg = ad.error || 'Max hit an error. Try again.';
          setBizError(errMsg);
          setAwaitingBizAnswer(false); awaitingBizAnswerRef.current = false;
          speakText(errMsg);
        } else if (ad.awaitingAnswer) {
          // Next question in the Q&A sequence
          setBizQIndex(ad.questionIndex);
          setAskDisplay(ad.display || ad.spoken || '');
          setAskResult(ad.spoken || '');
          speakText(ad.spoken || '');
        } else {
          // All questions answered — build result returned
          setAwaitingBizAnswer(false); awaitingBizAnswerRef.current = false;
          setBizQIndex(0);
          setBizResult(ad);
          const spoken = ad.spoken || ad.summary || `Your business plan is ready! ${ad.businessName ? `It's called ${ad.businessName}.` : ''} Check the details below.`;
          setAskDisplay('');
          setAskResult(spoken);
          if (spoken) speakText(spoken);
        }
      } catch (e) {
        clearTimeout(timer);
        if (routeGenRef.current !== gen) return;
        const msg = e.name === 'AbortError' ? "That took too long — Max ran out of time. Try asking again." : 'Connection error — check your internet and try again.';
        setBizError(msg);
        setAwaitingBizAnswer(false); awaitingBizAnswerRef.current = false;
        speakText(msg);
      }
      setBizLoading(false);
      setAskLoading(false);
      setRouterLoading(false);
      return;
    }

    if (isBizIntent(question)) {
      setBizResult(null); setBizError(''); setBizLoading(true);
      const timer = setTimeout(() => ctrl.abort(), 30000);
      try {
        const ar = await fetch('/api/teacher/build-business', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idea: question }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        const ad = await ar.json();
        if (routeGenRef.current !== gen) return;
        if (!ar.ok) {
          const errMsg = ad.error || 'Max hit an error. Try again.';
          setBizError(errMsg);
          speakText(errMsg);
        } else if (ad.awaitingAnswer) {
          // First question of Q&A — display it, speak it, wait for answer
          setAwaitingBizAnswer(true); awaitingBizAnswerRef.current = true;
          setBizQIndex(ad.questionIndex || 0);
          setAskDisplay(ad.display || ad.spoken || '');
          setAskResult(ad.spoken || '');
          speakText(ad.spoken || '');
        } else {
          setBizResult(ad);
          const spoken = ad.spoken || `Your business is ready! It's called ${ad.businessName}. Check below for your full plan and step-by-step setup guide.`;
          setAskResult(spoken);
          speakText(spoken);
        }
      } catch (e) {
        clearTimeout(timer);
        if (routeGenRef.current !== gen) return;
        if (e.name === 'AbortError') {
          const msg = "That took too long — Max ran out of time. Try asking again.";
          setBizError(msg);
          speakText(msg);
        } else {
          const msg = 'Connection error — check your internet and try again.';
          setBizError(msg);
          speakText(msg);
        }
      }
      setBizLoading(false);
      setAskLoading(false);
      setRouterLoading(false);
      return;
    }

    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const ar = await fetch('/api/teacher/ask', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const ad = await ar.json();
      if (routeGenRef.current !== gen) return; // newer request took over
      if (!ar.ok) { setAskError(ad.error || 'Max is unavailable right now. Please try again.'); }
      else {
        const spoken = ad.spoken || ad.answer || ad.response || '';
        const display = ad.display || '';
        setAskResult(spoken || display);
        setAskDisplay(display && display !== spoken ? display : '');
        speakText(spoken || display);
      }
    } catch (e) {
      clearTimeout(timer);
      if (routeGenRef.current !== gen) return; // aborted by newer request
      if (e.name !== 'AbortError') { setAskError('Connection error — check your internet and try again.'); }
    }
    setAskLoading(false);
    setRouterLoading(false);
  };
  handleRouteRef.current = handleRoute;
  audioEndedRef.current = () => {
    setMaxSpeaking(false);
    if (wasListeningRef.current) startVoiceRef.current?.();
  };

  const handleAsk = async () => {
    if (!askQ.trim() || askLoading) return;
    setAskLoading(true); setAskResult(''); setAskError('');
    try {
      const r = await fetch('/api/teacher/ask', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: askQ }),
      });
      const d = await r.json();
      if (!r.ok) { setAskError(d.error || 'Max is unavailable right now. Please try again.'); }
      else {
        const answer = d.spoken || d.display || d.answer || d.response || '';
        setAskResult(answer);
        speakText(answer);
      }
    } catch (e) { setAskError('Connection error — check your internet and try again.'); }
    setAskLoading(false);
  };

  const handleWrite = async () => {
    if (!writeSubject.trim() || writeLoading) return;
    setWriteLoading(true); setWriteResult(''); setWriteError('');
    try {
      const r = await fetch('/api/teacher/write', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'write', type: writeType, topic: writeSubject }),
      });
      const d = await r.json();
      if (!r.ok) { setWriteError(d.error || 'Max is unavailable right now. Please try again.'); }
      else {
        const out = [];
        if (d.subject) out.push(`Subject: ${d.subject}\n`);
        out.push(d.body || d.text || d.result || '');
        if (d.tip) out.push(`\n💡 Tip: ${d.tip}`);
        setWriteResult(out.join('\n'));
      }
    } catch (e) { setWriteError('Connection error — check your internet and try again.'); }
    setWriteLoading(false);
  };

  const startVoice = async () => {
    setListening(true);
    setMicError('');
    try {
      stopVoiceRef.current = await startDeepgramVoice(
        t => {
          setRouterInput(prev => prev ? prev + ' ' + t : t);
          setUtteranceCount(c => c + 1);
          // Auto-submit 2 seconds after you stop speaking
          clearTimeout(submitTimerRef.current);
          // During Q&A, voice fills the box but never auto-submits — user presses Send Answer
          if (!awaitingBizAnswerRef.current) {
            submitTimerRef.current = setTimeout(() => {
              handleRouteRef.current?.();
            }, 2000);
          }
        },
        s => { if (s === 'idle') setListening(false); },
        handleVoiceFeatures
      );
      if (!stopVoiceRef.current || stopVoiceRef.current.toString() === '() => {}') {
        setListening(false);
        maxToast('Mic unavailable — try again or check browser mic permissions.');
      }
    } catch (e) {
      setListening(false);
      maxToast('Mic error: ' + (e.message || 'unknown'));
    }
  };

  startVoiceRef.current = startVoice;

  const toggleVoice = async () => {
    // Unlock AudioContext on user tap so audio can auto-play later
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume();
    if (listening) {
      clearTimeout(submitTimerRef.current);
      stopVoiceRef.current?.();
      stopVoiceRef.current = null;
      setListening(false);
      return;
    }
    startVoice();
  };

  // Unlock AudioContext on ANY user interaction — typing, clicking, touching
  useEffect(() => {
    const unlock = () => {
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }
      } catch {}
    };
    document.addEventListener('keydown', unlock);
    document.addEventListener('click', unlock);
    document.addEventListener('touchstart', unlock);
    return () => {
      document.removeEventListener('keydown', unlock);
      document.removeEventListener('click', unlock);
      document.removeEventListener('touchstart', unlock);
    };
  }, []);

  useEffect(() => {
    fetch('/api/attorney/me', { credentials: 'include' })
      .then(r => { if (!r.ok) nav('/login'); else { fetchMemories(); fetchNotes(); fetchVoiceProfiles(); } })
      .catch(() => nav('/login'));
  }, [fetchMemories, fetchNotes, fetchVoiceProfiles, nav]);

  const stopMax = () => {
    window.speechSynthesis?.cancel();
    abortRef.current?.abort();
    setMaxSpeaking(false);
    setAskLoading(false);
    setRouterLoading(false);
    wasListeningRef.current = false;
  };

  // Escape key stops Max
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') stopMax(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Auto-scroll to business result when it appears
  useEffect(() => {
    if (bizResult) {
      setTimeout(() => bizResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    }
  }, [bizResult]);

  const buildStep1Content = async () => {
    if (!bizResult?.steps?.[0]) return;
    setStep1Content(null); setStep1Error(''); setStep1Loading(true);
    try {
      const r = await fetch('/api/teacher/write-step1', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: bizResult.businessName,
          businessType: bizResult.businessType,
          tagline: bizResult.tagline,
          step: bizResult.steps[0],
        }),
      });
      const d = await r.json();
      if (!r.ok) { setStep1Error(d.error || 'Max hit an error. Try again.'); }
      else {
        setStep1Content(d);
        speakText(d.spoken || 'I wrote everything for you. Find each field and paste what I wrote.');
      }
    } catch { setStep1Error('Connection error. Try again.'); }
    setStep1Loading(false);
  };

  const copyField = (label, content) => {
    navigator.clipboard.writeText(content).then(() => {
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 2000);
    });
  };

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

      {/* ── Voice Speaker Banner ── */}
      {speakerName && (
        <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 14, padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 22 }}>👋</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#15803d' }}>Welcome back, {speakerName}!</div>
              <div style={{ fontSize: 11, color: '#16a34a' }}>Max recognized your voice</div>
            </div>
          </div>
          <button onClick={() => setShowProfiles(v => !v)} style={{ background: 'none', border: 'none', fontSize: 11, color: '#16a34a', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}>
            Manage voices
          </button>
        </div>
      )}

      {/* Ask for name if unknown voice */}
      {askingName && !speakerName && (
        <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 14, padding: '14px 16px' }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#1d4ed8', marginBottom: 8 }}>🎤 Who's there?</div>
          <p style={{ margin: '0 0 10px', fontSize: 12, color: '#1e40af' }}>I don't recognize your voice yet. Tell me your name and I'll remember you!</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={nameInput} onChange={e => setNameInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && enrollSpeaker()}
              placeholder="Your name…"
              style={{ flex: 1, padding: '8px 12px', border: '1px solid #93c5fd', borderRadius: 10, fontSize: 13, outline: 'none' }}
            />
            <button onClick={enrollSpeaker} disabled={enrolling || !nameInput.trim()} style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: 10, padding: '8px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: enrolling ? 0.6 : 1 }}>
              {enrolling ? '⏳' : 'Remember me'}
            </button>
            <button onClick={() => setAskingName(false)} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#93c5fd' }}>✕</button>
          </div>
        </div>
      )}

      {/* Voice profiles manager */}
      {showProfiles && (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>🎤 Recognized Voices</div>
            <button onClick={() => setShowProfiles(false)} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#9ca3af' }}>✕</button>
          </div>
          {voiceProfiles.length === 0 ? (
            <div style={{ fontSize: 12, color: '#9ca3af', textAlign: 'center', padding: 12 }}>No voices enrolled yet</div>
          ) : voiceProfiles.map(p => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{p.person_name}</div>
                <div style={{ fontSize: 11, color: '#9ca3af' }}>{p.sample_count} voice samples · last seen {new Date(p.last_seen).toLocaleDateString()}</div>
              </div>
              <button onClick={() => deleteVoiceProfile(p.id)} style={{ background: '#fef2f2', border: 'none', borderRadius: 8, padding: '4px 10px', fontSize: 12, color: '#b91c1c', cursor: 'pointer' }}>Remove</button>
            </div>
          ))}
          <button onClick={() => { setAskingName(true); setShowProfiles(false); }} style={{ marginTop: 12, background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 10, padding: '8px 14px', fontSize: 12, color: '#1d4ed8', fontWeight: 600, cursor: 'pointer', width: '100%' }}>
            + Enroll new voice
          </button>
        </div>
      )}

      {/* ── Legal Disclaimer ── */}
      <div style={{
        background: '#fefce8', border: '2px solid #fbbf24', borderRadius: 14,
        padding: '14px 16px',
      }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span style={{ fontSize: 20, flexShrink: 0 }}>⚖️</span>
          <div>
            <div style={{ fontWeight: 800, fontSize: 13, color: '#92400e', marginBottom: 4 }}>
              FOR LICENSED ATTORNEYS ONLY — INFORMATIONAL PURPOSES ONLY
            </div>
            <p style={{ margin: 0, fontSize: 12, color: '#78350f', lineHeight: 1.6 }}>
              Max is an AI assistant designed exclusively for use by licensed attorneys.
              Nothing Max says constitutes legal advice, creates an attorney-client relationship,
              or should be relied upon as a substitute for the independent professional judgment
              of a licensed attorney. All responses are for <strong>informational and training
              purposes only</strong>. Do not share Max's output directly with clients as legal advice.
              Always review, verify, and apply your own professional judgment before acting on
              anything Max provides.
            </p>
          </div>
        </div>
      </div>

      {/* Smart Router */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: '#111' }}>🤖 Just tell Max what you need</div>

        {/* Q&A progress banner — shown while Max is asking intake questions */}
        {awaitingBizAnswer && (
          <div style={{ background: '#eff6ff', border: '2px solid #3b82f6', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 800, fontSize: 13, color: '#1d4ed8' }}>
                📋 Business Builder — Question {bizQIndex + 1} of 7
              </span>
              <button onClick={() => { setAwaitingBizAnswer(false); awaitingBizAnswerRef.current = false; setBizQIndex(0); }} style={{
                fontSize: 11, color: '#6b7280', background: 'none', border: '1px solid #d1d5db',
                borderRadius: 8, padding: '2px 8px', cursor: 'pointer',
              }}>✕ Cancel</button>
            </div>
            <div style={{ background: '#fff', borderRadius: 10, padding: '12px 14px', fontSize: 14, color: '#1e3a5f', fontWeight: 600, lineHeight: 1.5 }}>
              {askResult || '…'}
            </div>
            <div style={{ fontSize: 12, color: '#3b82f6', fontWeight: 600 }}>
              {maxSpeaking ? '🔊 Max is speaking — wait for him to finish, then answer below' : '🎤 Your turn — speak or type your answer below, then press Send'}
            </div>
            {/* Progress dots */}
            <div style={{ display: 'flex', gap: 6 }}>
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: i < bizQIndex ? '#3b82f6' : i === bizQIndex ? '#1d4ed8' : '#bfdbfe',
                  border: i === bizQIndex ? '2px solid #1d4ed8' : 'none',
                }} />
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={routerInput} onChange={e => setRouterInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRoute()}
            placeholder={awaitingBizAnswer ? '👉 Type your answer here, then press Send Answer…' : 'e.g. "write me an email" or "quiz me on math"'}
            style={{
              flex: 1, padding: '10px 14px',
              border: awaitingBizAnswer ? '2px solid #3b82f6' : '1px solid #d1d5db',
              borderRadius: 12, fontSize: 14, outline: 'none',
              background: awaitingBizAnswer ? '#eff6ff' : '#f9fafb',
            }}
          />
          <button onClick={toggleVoice} style={{
            width: 42, height: 42, borderRadius: 12, border: 'none', flexShrink: 0,
            background: listening ? '#ef4444' : '#ede9fe', color: listening ? '#fff' : '#7c3aed',
            fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{listening ? '⏹' : '🎤'}</button>
        </div>

        {/* Chips — hidden during Q&A */}
        {!awaitingBizAnswer && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {QUICK.map(s => (
              <button key={s} onClick={() => setRouterInput(s)} style={{
                fontSize: 12, padding: '4px 10px', borderRadius: 20,
                border: '1px solid #ddd6fe', background: '#f5f3ff', color: '#7c3aed',
                fontWeight: 500,
              }}>{s}</button>
            ))}
          </div>
        )}

        <button onClick={handleRoute} disabled={!routerInput.trim() || routerLoading} style={{
          background: awaitingBizAnswer ? '#1d4ed8' : '#7c3aed', color: '#fff', border: 'none', borderRadius: 12,
          padding: '12px 0', fontWeight: 700, fontSize: 14, opacity: (!routerInput.trim() || routerLoading) ? 0.5 : 1,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}>
          {routerLoading ? <><Spin /> Max is thinking…</> : awaitingBizAnswer ? '📤 Send Answer' : "🤖 Ask Max — He'll Take It From Here"}
        </button>

        {routerError && (
          <div style={{ display: 'flex', gap: 10, background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 12, padding: 12 }}>
            <span style={{ fontSize: 20, flexShrink: 0 }}>⚠️</span>
            <p style={{ fontSize: 13, color: '#b91c1c', margin: 0 }}>{routerError}</p>
          </div>
        )}
      </div>

      {/* Max's answer */}
      {(askResult || askError || askLoading) && (
        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#111', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            🤖 Max says
            {maxSpeaking && (
              <span style={{ fontSize: 12, fontWeight: 600, color: '#7c3aed', background: '#ede9fe', borderRadius: 20, padding: '2px 10px' }}>
                🔊 Speaking…
              </span>
            )}
            {(maxSpeaking || askLoading) && (
              <button onClick={stopMax} style={{
                marginLeft: 'auto', background: '#ef4444', color: '#fff', border: 'none',
                borderRadius: 8, padding: '3px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
              }}>⏹ Stop</button>
            )}
          </div>
          {askLoading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#7c3aed', fontSize: 14 }}>
              <Spin size={14} /> Thinking…
            </div>
          )}
          {askError && (
            <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 12, padding: 14, fontSize: 13, color: '#b91c1c' }}>
              ⚠️ {askError}
            </div>
          )}
          {askResult && (
            <>
              {/* Spoken answer — what Max said aloud */}
              <div style={{
                background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 12,
                padding: 14, fontSize: 14, color: '#166534', whiteSpace: 'pre-wrap', lineHeight: 1.6,
              }}>
                <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 700, marginBottom: 6, letterSpacing: 0.5 }}>🔊 MAX SAID</div>
                {askResult}
              </div>

              {/* Display answer — structured detail, steps, warnings */}
              {askDisplay && (
                <div style={{
                  background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12,
                  padding: 14, fontSize: 13, color: '#1e293b', whiteSpace: 'pre-wrap', lineHeight: 1.75,
                }}>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, marginBottom: 6, letterSpacing: 0.5 }}>📋 DETAILS &amp; STEPS</div>
                  {askDisplay}
                </div>
              )}

              {ttsError && (
                <div style={{ fontSize: 12, color: '#6b7280', background: '#f9fafb', borderRadius: 8, padding: '6px 10px' }}>
                  ℹ️ {ttsError}
                </div>
              )}
              {audioSrc && (
                <audio ref={audioRef} key={audioSrc} src={audioSrc} controls autoPlay
                  onEnded={() => audioEndedRef.current?.()}
                  style={{ width: '100%', borderRadius: 8 }} />
              )}
              <button onClick={() => speakText(lastSpokenText || askResult)} style={{
                alignSelf: 'flex-start', background: '#7c3aed', color: '#fff', border: 'none',
                borderRadius: 8, padding: '9px 18px', fontWeight: 700, fontSize: 14,
                display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
              }}>🔊 Hear Max Again</button>
            </>
          )}
        </div>
      )}

      {/* Business Builder Result */}
      {(bizLoading || bizResult || bizError) && (
        <div ref={bizResultRef} style={{ background: '#fff', borderRadius: 16, border: '2px solid #7c3aed', padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontWeight: 800, fontSize: 16, color: '#4c1d95', display: 'flex', alignItems: 'center', gap: 8 }}>
            {bizResult ? '🏗️ Max Built This For You' : '🔍 Max Is Researching the Market…'}
          </div>

          {bizLoading && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#7c3aed', fontSize: 14 }}>
                <Spin size={16} /> Searching websites &amp; social media for market gaps…
              </div>
              <div style={{ fontSize: 12, color: '#9ca3af', lineHeight: 1.6 }}>
                Max is looking at what's trending on TikTok, Instagram, and YouTube, what services people are searching for but can't find, and what niches have demand with low competition. This takes ~45 seconds.
              </div>
            </div>
          )}

          {bizError && (
            <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 12, padding: 14, fontSize: 13, color: '#b91c1c' }}>
              ⚠️ {bizError}
            </div>
          )}

          {bizResult && (
            <>
              {/* Fallback: plain text display when structured fields are unavailable */}
              {!bizResult.businessName && bizResult.display && (
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12, padding: '16px 18px', fontSize: 14, color: '#1e293b', whiteSpace: 'pre-wrap', lineHeight: 1.75 }}>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, marginBottom: 8, letterSpacing: 0.5 }}>📋 YOUR BUSINESS PLAN</div>
                  {bizResult.display}
                </div>
              )}

              {/* What Max found */}
              {bizResult.marketResearch && (
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12, padding: '14px 16px' }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                    🌐 What Max Found Online
                  </div>
                  <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.7 }}>{bizResult.marketResearch}</div>
                  {bizResult.searchedTopics?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      {bizResult.searchedTopics.map((t, i) => (
                        <span key={i} style={{ fontSize: 11, color: '#6b7280', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 20, padding: '2px 8px' }}>🔎 {t}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Candidate comparison */}
              {bizResult.candidates?.length > 0 && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 10 }}>⚖️ Max Evaluated {bizResult.candidates.length} Options</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {bizResult.candidates.map((c, i) => {
                      const isWinner = i === (bizResult.winnerIndex ?? 0);
                      const score = Math.round(((c.demand || 5) + (10 - (c.competition || 5)) + (c.income || 5)) / 3);
                      return (
                        <div key={i} style={{
                          border: isWinner ? '2px solid #7c3aed' : '1px solid #e5e7eb',
                          borderRadius: 12, padding: '12px 14px',
                          background: isWinner ? '#faf5ff' : '#f9fafb',
                          position: 'relative',
                        }}>
                          {isWinner && (
                            <div style={{
                              position: 'absolute', top: -10, right: 12,
                              background: '#7c3aed', color: '#fff', borderRadius: 20,
                              padding: '2px 10px', fontSize: 11, fontWeight: 700,
                            }}>✓ Max's Pick</div>
                          )}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13, color: isWinner ? '#4c1d95' : '#111' }}>{c.name}</div>
                              <div style={{ fontSize: 11, color: '#6b7280', marginTop: 1 }}>{c.type}</div>
                            </div>
                            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                              <div style={{ textAlign: 'center', background: '#dbeafe', borderRadius: 6, padding: '3px 7px' }}>
                                <div style={{ fontSize: 14, fontWeight: 800, color: '#1e40af' }}>{c.demand}</div>
                                <div style={{ fontSize: 9, color: '#3b82f6' }}>demand</div>
                              </div>
                              <div style={{ textAlign: 'center', background: c.competition <= 4 ? '#dcfce7' : '#fee2e2', borderRadius: 6, padding: '3px 7px' }}>
                                <div style={{ fontSize: 14, fontWeight: 800, color: c.competition <= 4 ? '#166534' : '#b91c1c' }}>{c.competition}</div>
                                <div style={{ fontSize: 9, color: c.competition <= 4 ? '#16a34a' : '#dc2626' }}>competition</div>
                              </div>
                              <div style={{ textAlign: 'center', background: '#fef3c7', borderRadius: 6, padding: '3px 7px' }}>
                                <div style={{ fontSize: 14, fontWeight: 800, color: '#92400e' }}>{c.income}</div>
                                <div style={{ fontSize: 9, color: '#b45309' }}>income</div>
                              </div>
                            </div>
                          </div>
                          {c.gap && (
                            <div style={{ fontSize: 12, color: '#374151', marginTop: 8, lineHeight: 1.5, fontStyle: 'italic' }}>
                              💡 Gap: {c.gap}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {bizResult.winnerReason && (
                    <div style={{ background: '#ede9fe', border: '1px solid #c4b5fd', borderRadius: 10, padding: '10px 12px', marginTop: 8, fontSize: 12, color: '#4c1d95', lineHeight: 1.6 }}>
                      🏆 <strong>Why Max picked this one:</strong> {bizResult.winnerReason}
                    </div>
                  )}
                </div>
              )}

              {/* Winner header */}
              <div style={{ background: 'linear-gradient(135deg, #4c1d95, #7c3aed)', borderRadius: 14, padding: '18px 20px', color: '#fff' }}>
                <div style={{ fontSize: 11, color: '#a78bfa', fontWeight: 700, letterSpacing: 1, marginBottom: 6 }}>MAX BUILT THIS FOR YOU</div>
                <div style={{ fontWeight: 900, fontSize: 22, marginBottom: 4 }}>{bizResult.businessName}</div>
                <div style={{ fontSize: 13, color: '#c4b5fd', marginBottom: 8 }}>{bizResult.businessType}</div>
                {bizResult.tagline && <div style={{ fontSize: 14, fontStyle: 'italic', color: '#e9d5ff', marginBottom: 12 }}>"{bizResult.tagline}"</div>}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {bizResult.estimatedIncome && (
                    <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700 }}>💰 {bizResult.estimatedIncome}</div>
                  )}
                  {bizResult.startupCost && (
                    <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700 }}>🚀 {bizResult.startupCost}</div>
                  )}
                </div>
              </div>

              {/* Why this */}
              {bizResult.whyThisBusiness && (
                <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 12, padding: '12px 14px', fontSize: 13, color: '#166534', lineHeight: 1.7 }}>
                  ✅ {bizResult.whyThisBusiness}
                </div>
              )}

              {/* Website live */}
              {bizResult.websiteUrl && (
                <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 12, padding: '14px 16px' }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#1e40af', marginBottom: 4 }}>🌐 Your Website Is Live Right Now</div>
                  <div style={{ fontSize: 12, color: '#3b82f6', marginBottom: 10 }}>{window.location.origin}{bizResult.websiteUrl}</div>
                  <a href={bizResult.websiteUrl} target="_blank" rel="noreferrer" style={{
                    display: 'inline-block', background: '#1d4ed8', color: '#fff',
                    borderRadius: 8, padding: '8px 16px', fontSize: 12, fontWeight: 700, textDecoration: 'none',
                  }}>Open Your Website →</a>
                </div>
              )}

              {/* Start Here + Max writes it */}
              {bizResult.steps?.[0] && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {bizResult.steps[0].url && (
                    <a href={bizResult.steps[0].url} target="_blank" rel="noreferrer" style={{
                      display: 'block', textAlign: 'center', background: '#16a34a', color: '#fff',
                      borderRadius: 14, padding: '16px 0', fontWeight: 800, fontSize: 16,
                      textDecoration: 'none', letterSpacing: 0.3,
                    }}>
                      🚀 Open {bizResult.steps[0].title}
                    </a>
                  )}
                  <button onClick={buildStep1Content} disabled={step1Loading} style={{
                    background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 14,
                    padding: '16px 0', fontWeight: 800, fontSize: 16, cursor: step1Loading ? 'not-allowed' : 'pointer',
                    opacity: step1Loading ? 0.7 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  }}>
                    {step1Loading ? <><Spin size={16} /> Max is writing everything…</> : '✍️ Max, write it all for me'}
                  </button>

                  {step1Error && (
                    <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10, padding: 12, fontSize: 13, color: '#b91c1c' }}>
                      ⚠️ {step1Error}
                    </div>
                  )}

                  {step1Content && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#111' }}>
                        📋 Everything you need for {step1Content.platformName} — just copy and paste
                      </div>
                      {step1Content.fields?.map((f, i) => (
                        <div key={i} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12, padding: '12px 14px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{f.label}</div>
                              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{f.where}</div>
                            </div>
                            <button onClick={() => copyField(f.label, f.content)} style={{
                              background: copiedField === f.label ? '#16a34a' : '#ede9fe',
                              color: copiedField === f.label ? '#fff' : '#7c3aed',
                              border: 'none', borderRadius: 8, padding: '6px 14px',
                              fontWeight: 700, fontSize: 12, cursor: 'pointer', flexShrink: 0,
                            }}>
                              {copiedField === f.label ? '✓ Copied!' : 'Copy'}
                            </button>
                          </div>
                          <div style={{
                            background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8,
                            padding: '10px 12px', fontSize: 13, color: '#1e293b',
                            whiteSpace: 'pre-wrap', lineHeight: 1.65,
                          }}>
                            {f.content}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Steps */}
              {bizResult.steps?.length > 0 && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#111', marginBottom: 10 }}>📋 Your 10-Step Launch Plan</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {bizResult.steps.map((s, i) => (
                      <div key={i} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10, padding: '10px 12px', display: 'flex', gap: 10 }}>
                        <div style={{ background: '#7c3aed', color: '#fff', borderRadius: 6, width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 12, flexShrink: 0 }}>{s.step || i + 1}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#111' }}>{s.title}</div>
                          <div style={{ fontSize: 12, color: '#374151', marginTop: 3, lineHeight: 1.55 }}>{s.action}</div>
                          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                            {s.timeframe && <span style={{ fontSize: 11, color: '#6b7280', background: '#f3f4f6', borderRadius: 4, padding: '2px 6px' }}>⏱ {s.timeframe}</span>}
                            {s.cost && s.cost !== '$0' && <span style={{ fontSize: 11, color: '#059669', background: '#ecfdf5', borderRadius: 4, padding: '2px 6px' }}>{s.cost}</span>}
                            {s.url && s.url !== '#' && (
                              <a href={s.url} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#2563eb', textDecoration: 'none' }}>→ {s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</a>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tools */}
              {bizResult.tools?.length > 0 && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#111', marginBottom: 8 }}>🛠 Tools You'll Use</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {bizResult.tools.map((t, i) => (
                      <a key={i} href={t.url} target="_blank" rel="noreferrer" style={{
                        background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 8,
                        padding: '8px 12px', textDecoration: 'none', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 120,
                      }}>
                        <div style={{ fontWeight: 700, fontSize: 12, color: '#4c1d95' }}>{t.name}</div>
                        <div style={{ fontSize: 11, color: '#6b7280' }}>{t.purpose}</div>
                        {t.cost && <div style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>{t.cost}</div>}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* First clients */}
              {bizResult.firstClients && (
                <div style={{ background: '#fefce8', border: '1px solid #fbbf24', borderRadius: 12, padding: '14px 16px', fontSize: 13, color: '#78350f', lineHeight: 1.7 }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>🎯 How to Get Your First 3 Clients in 2 Weeks</div>
                  {bizResult.firstClients}
                </div>
              )}

              <button onClick={() => speakText(bizResult.spoken || `Your business ${bizResult.businessName} is built and ready to launch!`)} style={{
                alignSelf: 'flex-start', background: '#7c3aed', color: '#fff', border: 'none',
                borderRadius: 8, padding: '10px 20px', fontWeight: 700, fontSize: 13,
                display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
              }}>🔊 Hear Max Explain It</button>
            </>
          )}
        </div>
      )}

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
            {writeError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 12, padding: 14, fontSize: 13, color: '#b91c1c' }}>
                ⚠️ {writeError}
              </div>
            )}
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
                <p style={{ fontSize: 13, color: '#374151', margin: 0, flex: 1 }}>{m.memory || m.content}</p>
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
                <p style={{ fontSize: 13, color: '#374151', margin: 0, flex: 1, whiteSpace: 'pre-wrap' }}>{n.note_text || n.content}</p>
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
// paid: true  →  permission required + trial tracked automatically
const LAW_FIRM_PACK = [
  { name: 'Google Business Profile', url: 'https://business.google.com',                      task: 'create a new Google Business Profile for my law firm' },
  { name: 'Yelp for Business',        url: 'https://biz.yelp.com/signup',                      task: 'sign up for a Yelp for Business account for my law firm' },
  { name: 'Avvo',                     url: 'https://www.avvo.com/lawyers/signup',               task: 'create a free attorney profile on Avvo', paid: true, trial_days: 30, monthly_cost: '$100–200/mo', note: 'Free profile available; premium placement requires billing info' },
  { name: 'FindLaw',                  url: 'https://lawyers.findlaw.com/signup',                task: 'create an attorney listing on FindLaw',  paid: true, trial_days: 30, monthly_cost: '$50+/mo',     note: 'Lead generation plans require a credit card' },
  { name: 'Justia',                   url: 'https://www.justia.com/lawyers/claim-profile',      task: 'claim or create a lawyer profile on Justia' },
  { name: 'Super Lawyers',            url: 'https://www.superlawyers.com/attorney/registration', task: 'register an attorney profile on Super Lawyers', paid: true, trial_days: 14, monthly_cost: '$60+/mo', note: 'Premium badge requires a subscription after the trial' },
  { name: 'LinkedIn',                 url: 'https://www.linkedin.com/signup',                   task: 'create a LinkedIn account for my law firm' },
  { name: 'Facebook Business',        url: 'https://www.facebook.com/pages/create',             task: 'create a Facebook Business page for my law firm' },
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
function VaultTab({ onBadgeChange }) {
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
  // After a browse succeeds → offer trial tracking
  const [browseTrialOpen, setBrowseTrialOpen] = useState(false);
  const [browseTrialDays, setBrowseTrialDays] = useState('');
  const [browseTrialCost, setBrowseTrialCost] = useState('');
  const [browseTrialSaving, setBrowseTrialSaving] = useState(false);

  // Law firm pack
  const [packQueue, setPackQueue]     = useState([]);   // items queued to run
  const [packStatus, setPackStatus]   = useState({});   // name → 'pending'|'running'|'done'|'error'
  const [packRunning, setPackRunning] = useState(false);
  // Permission gate for paid sites
  const [permModal, setPermModal]     = useState(null);  // { items: [...paid items], onConfirm }

  // Trial tracker
  const [trials, setTrials]           = useState([]);
  const [trialAction, setTrialAction] = useState({}); // id → 'keeping'|'cancelling'

  const load = async () => {
    setLoading(true);
    try {
      const [cr, tr] = await Promise.all([
        fetch('/api/vault',   { credentials: 'include' }),
        fetch('/api/trials',  { credentials: 'include' }),
      ]);
      if (cr.ok) { const d = await cr.json(); setCreds(d.credentials || []); }
      if (tr.ok) {
        const d = await tr.json();
        const active = (d.trials || []).filter(t => t.status === 'active' || t.status === 'expiring');
        setTrials(d.trials || []);
        const expiring = (d.trials || []).filter(t => t.status === 'active' && t.days_left !== null && t.days_left <= 7).length;
        onBadgeChange?.(expiring);
      }
    } catch (e) { maxToast('Vault: ' + (e.message || 'failed to load')); } finally { setLoading(false); }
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
    } catch (e) { maxToast('Vault: ' + (e.message || 'failed to save')); } finally { setAddSaving(false); }
  };

  const deleteCred = async id => {
    try {
      await fetch(`/api/vault/${id}`, { method: 'DELETE', credentials: 'include' });
      setCreds(c => c.filter(x => x.id !== id));
      setDeleteConfirm(null);
    } catch (e) { maxToast('Vault: ' + (e.message || 'failed to delete')); }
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

  // Create a trial record after a successful paid sign-up
  const createTrial = async (item, credentialId) => {
    await fetch('/api/trials', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_name: item.name,
        site_url: item.url,
        credential_id: credentialId || null,
        monthly_cost: item.monthly_cost || null,
        trial_days: item.trial_days || null,
      }),
    }).catch(e => { maxToast('Trial: ' + (e.message || 'failed')); });
  };

  // Run law firm pack items one by one
  const runPack = async (selected, permittedPaid = new Set()) => {
    if (!selected.length) return;
    setPackRunning(true);
    const statusInit = {};
    selected.forEach(s => { statusInit[s.name] = 'pending'; });
    setPackStatus(statusInit);

    for (const item of selected) {
      if (item.paid && !permittedPaid.has(item.name)) {
        setPackStatus(v => ({ ...v, [item.name]: 'skipped' }));
        continue;
      }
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
          if (item.paid) createTrial(item, d.credential_id || null);
        }
        setPackStatus(v => ({ ...v, [item.name]: d.ok ? 'done' : 'error' }));
      } catch { setPackStatus(v => ({ ...v, [item.name]: 'error' })); }
    }
    load();
    setPackRunning(false);
  };

  // Start pack — check for paid sites first
  const startPack = () => {
    const selected = LAW_FIRM_PACK.filter(i => packQueue.includes(i.name));
    const paidItems = selected.filter(i => i.paid);
    if (paidItems.length) {
      setPermModal({
        items: paidItems,
        onConfirm: (approved) => {
          setPermModal(null);
          const permitted = new Set(approved.map(i => i.name));
          runPack(selected, permitted);
        },
        onCancel: () => {
          setPermModal(null);
          runPack(selected, new Set()); // run free sites only
        },
      });
    } else {
      runPack(selected, new Set());
    }
  };

  // Trial keep / cancel
  const keepTrial = async (id) => {
    setTrialAction(v => ({ ...v, [id]: 'keeping' }));
    await fetch(`/api/trials/${id}/keep`, { method: 'POST', credentials: 'include' }).catch(e => { maxToast('Keep trial: ' + (e.message || 'failed')); });
    load();
    setTrialAction(v => { const n = { ...v }; delete n[id]; return n; });
  };

  const cancelTrial = async (id) => {
    setTrialAction(v => ({ ...v, [id]: 'cancelling' }));
    await fetch(`/api/trials/${id}/cancel`, { method: 'POST', credentials: 'include' }).catch(e => { maxToast('Cancel trial: ' + (e.message || 'failed')); });
    load();
    setTrialAction(v => { const n = { ...v }; delete n[id]; return n; });
  };

  const saveBrowseTrial = async () => {
    if (!browseResult?.site_name) return;
    setBrowseTrialSaving(true);
    await fetch('/api/trials', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_name: browseResult.site_name,
        site_url: browseUrl,
        credential_id: browseResult.credential_id || null,
        monthly_cost: browseTrialCost || null,
        trial_days: browseTrialDays ? parseInt(browseTrialDays, 10) : null,
      }),
    }).catch(e => { maxToast('Save trial: ' + (e.message || 'failed')); });
    setBrowseTrialOpen(false); setBrowseTrialDays(''); setBrowseTrialCost('');
    setBrowseTrialSaving(false);
    load();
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

  // Active trials (show all that aren't kept/cancelled)
  const activeTrials = trials.filter(t => t.status === 'active' || t.status === 'expiring');

  return (
    <div style={{ paddingTop: 20 }}>

      {/* ── Permission modal for paid sites ── */}
      {permModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 200,
          background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
        }}>
          <div style={{ background: '#fff', borderRadius: 18, padding: 24, maxWidth: 400, width: '100%', boxShadow: '0 24px 80px rgba(0,0,0,0.4)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800 }}>💳 Paid Sites — Permission Required</h3>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: '#374151' }}>
              These sites may charge money. Max found {permModal.items.length} in your selection.
              Grant permission for each one you're OK with, or skip them.
            </p>
            {permModal.items.map(item => (
              <div key={item.name} style={{
                borderRadius: 10, padding: '10px 14px', marginBottom: 8,
                background: '#fffbeb', border: '1px solid #fde68a',
              }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{item.name}</div>
                <div style={{ fontSize: 12, color: '#92400e', marginBottom: 2 }}>{item.note}</div>
                <div style={{ fontSize: 12, color: '#6b7280' }}>
                  {item.trial_days && <span>{item.trial_days}-day free trial · </span>}
                  {item.monthly_cost && <span>then {item.monthly_cost}</span>}
                </div>
              </div>
            ))}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
              <button
                onClick={() => permModal.onConfirm(permModal.items)}
                style={{ ...S.btn('#d97706'), width: '100%', padding: '11px 0', fontSize: 14 }}>
                ✅ Yes — Max can sign up for all of these
              </button>
              <button
                onClick={permModal.onCancel}
                style={{ ...S.btn('#6b7280'), width: '100%', padding: '11px 0', fontSize: 14 }}>
                Skip paid sites — free ones only
              </button>
              <button
                onClick={() => setPermModal(null)}
                style={{ background: 'none', border: 'none', color: '#9ca3af', fontSize: 13, cursor: 'pointer', padding: '4px 0' }}>
                Cancel everything
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Active trial tracker ── */}
      {activeTrials.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: '#111', display: 'flex', alignItems: 'center', gap: 8 }}>
            ⏰ Free Trials
            {activeTrials.filter(t => t.days_left !== null && t.days_left <= 7).length > 0 && (
              <span style={{ background: '#f59e0b', color: '#fff', borderRadius: 20, padding: '1px 9px', fontSize: 11, fontWeight: 800 }}>
                {activeTrials.filter(t => t.days_left !== null && t.days_left <= 7).length} expiring soon
              </span>
            )}
          </h3>
          {activeTrials.map(t => {
            const urgent = t.days_left !== null && t.days_left <= 7;
            const acting = trialAction[t.id];
            return (
              <div key={t.id} style={{
                ...S.card,
                border: `2px solid ${urgent ? '#f59e0b' : '#e5e7eb'}`,
                background: urgent ? '#fffbeb' : '#fff',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{t.site_name}</div>
                    {t.monthly_cost && (
                      <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                        {t.monthly_cost} after trial
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    {t.days_left !== null ? (
                      <div style={{ fontWeight: 800, fontSize: 15, color: urgent ? '#d97706' : '#374151' }}>
                        {t.days_left <= 0 ? 'Today!' : `${t.days_left}d left`}
                      </div>
                    ) : t.trial_end ? (
                      <div style={{ fontSize: 12, color: '#6b7280' }}>
                        Ends {new Date(t.trial_end).toLocaleDateString()}
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: '#9ca3af' }}>No end date</div>
                    )}
                  </div>
                </div>
                {urgent && (
                  <p style={{ margin: '0 0 8px', fontSize: 12, color: '#92400e', fontWeight: 600 }}>
                    Do you want to keep this subscription or cancel it?
                  </p>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => keepTrial(t.id)}
                    disabled={!!acting}
                    style={{ ...S.btn('#16a34a'), flex: 1, fontSize: 12, padding: '7px 0', opacity: acting ? 0.6 : 1 }}>
                    {acting === 'keeping' ? 'Saving…' : '✅ Keep it'}
                  </button>
                  <button
                    onClick={() => cancelTrial(t.id)}
                    disabled={!!acting}
                    style={{ ...S.btn('#dc2626'), flex: 1, fontSize: 12, padding: '7px 0', opacity: acting ? 0.6 : 1 }}>
                    {acting === 'cancelling' ? 'Removing…' : '❌ Cancel & remove'}
                  </button>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 10, color: '#9ca3af' }}>
                  Started {new Date(t.trial_start).toLocaleDateString()}
                </p>
              </div>
            );
          })}
        </div>
      )}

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
                  <span style={{ fontSize: 11, color: item.paid ? '#d97706' : '#6b7280' }}>
                    {item.paid ? '💳 trial' : ''}
                  </span>
                  <span style={{ fontSize: 12 }}>
                    {st === 'running' ? '⏳' : st === 'done' ? '✅' : st === 'error' ? '❌' : st === 'skipped' ? '⏭️' : st === 'pending' ? '⌛' : ''}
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
              onClick={startPack}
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
            <div style={{ marginTop: 12 }}>
              <div style={{ padding: '10px 14px', borderRadius: 10, fontSize: 13,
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
              {/* Trial tracking offer — shown after any successful sign-up */}
              {browseResult.credentials_saved && !browseTrialOpen && (
                <button onClick={() => setBrowseTrialOpen(true)}
                  style={{ marginTop: 8, fontSize: 12, color: '#d97706', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '6px 12px', fontWeight: 600, cursor: 'pointer' }}>
                  💳 Is this a free trial? Track it →
                </button>
              )}
              {browseTrialOpen && (
                <div style={{ marginTop: 8, padding: '12px 14px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10 }}>
                  <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, color: '#92400e' }}>
                    Max will remind you before the trial ends and ask if you want to keep it or cancel.
                  </p>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <div style={{ flex: 1 }}>
                      <label style={S.label}>Trial length (days)</label>
                      <input style={S.input} type="number" placeholder="30" value={browseTrialDays} onChange={e => setBrowseTrialDays(e.target.value)} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={S.label}>Monthly cost after trial</label>
                      <input style={S.input} placeholder="$49/mo" value={browseTrialCost} onChange={e => setBrowseTrialCost(e.target.value)} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={saveBrowseTrial} disabled={browseTrialSaving}
                      style={{ ...S.btn('#d97706'), flex: 1, fontSize: 12, opacity: browseTrialSaving ? 0.6 : 1 }}>
                      {browseTrialSaving ? 'Saving…' : '⏰ Track this trial'}
                    </button>
                    <button onClick={() => setBrowseTrialOpen(false)}
                      style={{ ...S.btn('#6b7280'), padding: '9px 14px', fontSize: 12 }}>
                      Skip
                    </button>
                  </div>
                </div>
              )}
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

// Platform metadata
const PLATFORMS = [
  {
    id: 'facebook', label: 'Facebook', emoji: '📘', color: '#1877F2',
    fields: [
      { key: 'page_id',    label: 'Page ID',          placeholder: '123456789012345' },
      { key: 'page_token', label: 'Page Access Token', placeholder: 'EAABwzLixnjYBAB...', secret: true },
    ],
    help: 'Get these from Meta for Developers → Your App → Tools → Graph API Explorer → select your Page.',
  },
  {
    id: 'instagram', label: 'Instagram', emoji: '📸', color: '#E1306C',
    fields: [
      { key: 'ig_user_id', label: 'Instagram Business ID', placeholder: '17841234567890' },
      { key: 'page_token', label: 'Page Access Token',     placeholder: 'EAABwzLixnjYBAB...', secret: true },
    ],
    help: 'Instagram uses the same token as your Facebook Page. You need an Instagram Business account connected to your Facebook Page.',
  },
  {
    id: 'twitter', label: 'X / Twitter', emoji: '🐦', color: '#000',
    fields: [
      { key: 'consumer_key',        label: 'API Key',               placeholder: 'aBcDeFgH...' },
      { key: 'consumer_secret',     label: 'API Secret',            placeholder: 'xYzWwww...', secret: true },
      { key: 'access_token',        label: 'Access Token',          placeholder: '1234567-aBcD...' },
      { key: 'access_token_secret', label: 'Access Token Secret',   placeholder: 'qRsTuVwX...', secret: true },
    ],
    help: 'Get all 4 keys from developer.x.com → Your App → Keys and tokens.',
  },
  {
    id: 'linkedin', label: 'LinkedIn', emoji: '💼', color: '#0A66C2',
    fields: [
      { key: 'access_token', label: 'Access Token',  placeholder: 'AQVy...', secret: true },
      { key: 'author_urn',   label: 'Author URN',    placeholder: 'urn:li:organization:12345 or urn:li:person:xxxx' },
    ],
    help: 'Get an access token from LinkedIn Developers → Auth → OAuth 2.0 tools. Your URN is your LinkedIn profile/company ID.',
  },
  {
    id: 'tiktok', label: 'TikTok', emoji: '🎵', color: '#010101',
    fields: [
      { key: 'access_token', label: 'Access Token', placeholder: 'act.xxxxxyyyyyyy...', secret: true },
    ],
    help: 'Get an access token from developers.tiktok.com → Your App → Manage → Auth.',
  },
];

// ── TutorTab — all grades, phonics, foreign language learning ────────────────
const GRADE_LEVELS = [
  { id: 'K-2',    label: 'K–2',     emoji: '🐣', desc: 'Ages 5–8' },
  { id: '3-5',    label: '3–5',     emoji: '🌟', desc: 'Ages 8–11' },
  { id: '6-8',    label: '6–8',     emoji: '📚', desc: 'Ages 11–14' },
  { id: '9-12',   label: '9–12',    emoji: '🎓', desc: 'Ages 14–18' },
  { id: 'College',label: 'College', emoji: '🏛️', desc: 'University' },
  { id: 'Adult',  label: 'Adult',   emoji: '👤', desc: 'Lifelong learner' },
];

const SUBJECTS = [
  { id: 'math',       label: 'Math',        emoji: '🔢' },
  { id: 'reading',    label: 'Reading',     emoji: '📖' },
  { id: 'science',    label: 'Science',     emoji: '🔬' },
  { id: 'history',    label: 'History',     emoji: '🌍' },
  { id: 'english',    label: 'English',     emoji: '✍️' },
  { id: 'programming',label: 'Coding',      emoji: '💻' },
  { id: 'biology',    label: 'Biology',     emoji: '🧬' },
  { id: 'chemistry',  label: 'Chemistry',   emoji: '⚗️' },
  { id: 'physics',    label: 'Physics',     emoji: '⚡' },
  { id: 'algebra',    label: 'Algebra',     emoji: '📐' },
  { id: 'geometry',   label: 'Geometry',    emoji: '📏' },
  { id: 'calculus',   label: 'Calculus',    emoji: '∫' },
  { id: 'statistics', label: 'Stats',       emoji: '📊' },
  { id: 'test_prep',  label: 'Test Prep',   emoji: '📝' },
  { id: 'art',        label: 'Art/Music',   emoji: '🎨' },
  { id: 'general',    label: 'General',     emoji: '🤖' },
];

const LANGUAGES = [
  'Spanish','French','German','Italian','Portuguese','Mandarin Chinese',
  'Japanese','Korean','Arabic','Russian','Hindi','Vietnamese','Tagalog',
  'Greek','Latin','Turkish','Polish','Dutch','Hebrew','Swahili',
];

const BREAK_ALERTS = [
  { minutes: 25, color: '#fbbf24', bg: '#fefce8', msg: "You've been studying for 25 minutes — nice work! 🌟 A short 5-minute break helps your brain lock in what you learned." },
  { minutes: 45, color: '#f97316', bg: '#fff7ed', msg: "45 minutes of focused learning! 🧠 Your brain needs a break now to move things into long-term memory." },
  { minutes: 60, color: '#ef4444', bg: '#fef2f2', msg: "1 hour straight! ⏰ Take a real break — walk around, drink some water. You've earned it and your brain will thank you." },
];

function TutorTab() {
  // Mode: tutor | phonics | language
  const [mode, setMode]           = useState('tutor');
  const [grade, setGrade]         = useState('6-8');
  const [subject, setSubject]     = useState('math');
  const [setupDone, setSetupDone] = useState(false);

  // Tutor chat
  const [messages, setMessages]   = useState([]);
  const [input, setInput]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [quizMode, setQuizMode]   = useState(false);
  const [currentQuiz, setCurrentQuiz] = useState(null);
  const [quizAnswer, setQuizAnswer] = useState('');
  const [quizResult, setQuizResult] = useState(null);
  const [checkingAnswer, setCheckingAnswer] = useState(false);

  // Phonics
  const [phonicsWord, setPhonicWord] = useState('');
  const [phonicsLang, setPhonicLang] = useState('English');
  const [phonicsResult, setPhonicResult] = useState(null);
  const [phonicsLoading, setPhonicLoading] = useState(false);

  // Language learning
  const [targetLang, setTargetLang]   = useState('Spanish');
  const [langMode, setLangMode]       = useState('vocab');
  const [langLevel, setLangLevel]     = useState('beginner');
  const [langInput, setLangInput]     = useState('');
  const [langHistory, setLangHistory] = useState([]);
  const [langResult, setLangResult]   = useState(null);
  const [langLoading, setLangLoading] = useState(false);

  // Study timer
  const [sessionStart, setSessionStart] = useState(null);
  const [elapsedMin, setElapsedMin]     = useState(0);
  const [onBreak, setOnBreak]           = useState(false);
  const [breakLeft, setBreakLeft]       = useState(0);
  const [alertDismissed, setAlertDismissed] = useState({});
  const breakTimerRef = useRef(null);
  const sessionTimerRef = useRef(null);

  const chatEndRef = useRef(null);

  // Study timer tick
  useEffect(() => {
    if (!sessionStart || onBreak) return;
    sessionTimerRef.current = setInterval(() => {
      setElapsedMin(Math.floor((Date.now() - sessionStart) / 60000));
    }, 10000);
    return () => clearInterval(sessionTimerRef.current);
  }, [sessionStart, onBreak]);

  // Scroll chat to bottom
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const startBreak = () => {
    setOnBreak(true);
    setBreakLeft(5 * 60);
    clearInterval(sessionTimerRef.current);
    breakTimerRef.current = setInterval(() => {
      setBreakLeft(prev => {
        if (prev <= 1) {
          clearInterval(breakTimerRef.current);
          setOnBreak(false);
          setSessionStart(Date.now());
          setElapsedMin(0);
          setAlertDismissed({});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const activeAlert = !onBreak && BREAK_ALERTS.slice().reverse().find(a => elapsedMin >= a.minutes && !alertDismissed[a.minutes]);

  const S = {
    card: { background: '#fff', borderRadius: 14, padding: '14px 16px', border: '1px solid #e5e7eb', marginBottom: 10 },
    btn: (c = '#7c3aed') => ({ background: c, color: '#fff', border: 'none', borderRadius: 10, padding: '9px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }),
    input: { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none', boxSizing: 'border-box' },
    label: { fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 4 },
    pill: (sel) => ({
      padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: 'pointer',
      border: `2px solid ${sel ? '#7c3aed' : '#e5e7eb'}`,
      background: sel ? '#ede9fe' : '#fff',
      color: sel ? '#5b21b6' : '#6b7280',
    }),
  };

  // ── Setup screen ──────────────────────────────────────────────────────────
  if (!setupDone) return (
    <div style={{ paddingTop: 20 }}>
      <div style={{ background: 'linear-gradient(135deg, #7c3aed, #1d4ed8)', borderRadius: 20, padding: 20, color: '#fff', marginBottom: 16 }}>
        <div style={{ fontSize: 40, marginBottom: 6 }}>🎒</div>
        <div style={{ fontWeight: 800, fontSize: 20 }}>Max Tutor</div>
        <div style={{ fontSize: 13, color: '#c4b5fd', marginTop: 2 }}>
          Any subject · Any grade · Any language · Never gets tired of explaining
        </div>
      </div>

      {/* Mode selector */}
      <div style={{ ...S.card }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>What do you want to do?</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { id: 'tutor',    emoji: '📚', label: 'Tutor Me', desc: 'Ask anything — Max explains, quizzes, and coaches' },
            { id: 'phonics',  emoji: '🔤', label: 'Phonics',  desc: 'Learn to read & pronounce words in any language' },
            { id: 'language', emoji: '🌐', label: 'Learn a Language', desc: 'Vocab, phrases, pronunciation, conversation practice' },
          ].map(m => (
            <button key={m.id} onClick={() => setMode(m.id)} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              border: `2px solid ${mode === m.id ? '#7c3aed' : '#e5e7eb'}`,
              background: mode === m.id ? '#faf5ff' : '#fff',
              borderRadius: 12, padding: '12px 14px', cursor: 'pointer', textAlign: 'left',
            }}>
              <span style={{ fontSize: 28 }}>{m.emoji}</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#111' }}>{m.label}</div>
                <div style={{ fontSize: 11, color: '#6b7280' }}>{m.desc}</div>
              </div>
              {mode === m.id && <span style={{ marginLeft: 'auto', color: '#7c3aed', fontSize: 18 }}>✓</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Grade selector (for tutor + phonics) */}
      {mode !== 'language' && (
        <div style={S.card}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Grade / Level</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
            {GRADE_LEVELS.map(g => (
              <button key={g.id} onClick={() => setGrade(g.id)} style={{
                border: `2px solid ${grade === g.id ? '#7c3aed' : '#e5e7eb'}`,
                background: grade === g.id ? '#ede9fe' : '#fff',
                borderRadius: 10, padding: '10px 6px', cursor: 'pointer', textAlign: 'center',
              }}>
                <div style={{ fontSize: 22 }}>{g.emoji}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: grade === g.id ? '#5b21b6' : '#111' }}>{g.label}</div>
                <div style={{ fontSize: 10, color: '#9ca3af' }}>{g.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subject (tutor mode) */}
      {mode === 'tutor' && (
        <div style={S.card}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Subject</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {SUBJECTS.map(s => (
              <button key={s.id} onClick={() => setSubject(s.id)} style={{
                ...S.pill(subject === s.id), display: 'flex', alignItems: 'center', gap: 4,
              }}>
                {s.emoji} {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Language selector */}
      {mode === 'language' && (
        <div style={S.card}>
          <label style={S.label}>Which language do you want to learn?</label>
          <select style={{ ...S.input, marginBottom: 10 }} value={targetLang} onChange={e => setTargetLang(e.target.value)}>
            {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <label style={S.label}>Your level</label>
          <div style={{ display: 'flex', gap: 6 }}>
            {['beginner','intermediate','advanced'].map(lv => (
              <button key={lv} onClick={() => setLangLevel(lv)} style={{ ...S.pill(langLevel === lv), flex: 1, textTransform: 'capitalize' }}>{lv}</button>
            ))}
          </div>
        </div>
      )}

      <button onClick={() => setSetupDone(true)} style={{ ...S.btn(), width: '100%', padding: '13px 0', fontSize: 15 }}>
        🚀 Start Learning
      </button>
    </div>
  );

  // ── Break screen ──────────────────────────────────────────────────────────
  if (onBreak) return (
    <div style={{ paddingTop: 60, textAlign: 'center' }}>
      <div style={{ fontSize: 64, marginBottom: 12 }}>☕</div>
      <h2 style={{ margin: '0 0 8px', fontWeight: 800, fontSize: 22 }}>Break Time!</h2>
      <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 20 }}>
        Your brain is processing what you learned.<br />Relax — come back refreshed.
      </p>
      <div style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 100, height: 100, borderRadius: '50%',
        background: 'linear-gradient(135deg, #7c3aed, #1d4ed8)',
        color: '#fff', fontSize: 24, fontWeight: 800, marginBottom: 20,
      }}>
        {Math.floor(breakLeft / 60)}:{String(breakLeft % 60).padStart(2, '0')}
      </div>
      <p style={{ color: '#9ca3af', fontSize: 12 }}>Timer will auto-resume</p>
      <button onClick={() => { clearInterval(breakTimerRef.current); setOnBreak(false); setSessionStart(Date.now()); setElapsedMin(0); setAlertDismissed({}); }} style={{ ...S.btn(), marginTop: 12 }}>
        I'm Ready — Back to Learning
      </button>
    </div>
  );

  // ── Phonics mode ──────────────────────────────────────────────────────────
  if (mode === 'phonics') {
    const runPhonics = async () => {
      if (!phonicsWord.trim()) return;
      setPhonicLoading(true); setPhonicResult(null);
      try {
        const r = await fetch('/api/tutor/phonics', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ word: phonicsWord, language: phonicsLang, grade_level: grade }),
        });
        const d = await r.json();
        if (r.ok) setPhonicResult(d);
        else alert(d.error);
      } catch (e) { maxToast('Phonics: ' + (e.message || 'failed')); } finally { setPhonicLoading(false); }
    };

    return (
      <div style={{ paddingTop: 20 }}>
        <button onClick={() => setSetupDone(false)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, color: '#7c3aed', cursor: 'pointer', marginBottom: 12 }}>← Change settings</button>
        <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700 }}>🔤 Phonics</h2>
        <p style={{ margin: '0 0 14px', fontSize: 12, color: '#6b7280' }}>Type any word — Max breaks it down sound by sound.</p>

        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <div style={{ flex: 1 }}>
            <label style={S.label}>Language</label>
            <select style={S.input} value={phonicsLang} onChange={e => setPhonicLang(e.target.value)}>
              <option value="English">English</option>
              {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <input style={{ ...S.input, flex: 1, fontSize: 18 }} value={phonicsWord} onChange={e => setPhonicWord(e.target.value)}
            placeholder="Type a word…" onKeyDown={e => e.key === 'Enter' && runPhonics()} disabled={phonicsLoading} />
          <button onClick={runPhonics} disabled={phonicsLoading || !phonicsWord.trim()} style={{ ...S.btn(), opacity: phonicsLoading || !phonicsWord.trim() ? 0.4 : 1 }}>
            {phonicsLoading ? '⏳' : '🔍'}
          </button>
        </div>

        {phonicsResult && (
          <div style={S.card}>
            {/* Word header */}
            <div style={{ textAlign: 'center', marginBottom: 14 }}>
              <div style={{ fontSize: 36, fontWeight: 800, color: '#5b21b6' }}>{phonicsResult.word}</div>
              {phonicsResult.native_script && <div style={{ fontSize: 28, color: '#7c3aed', marginTop: 4 }}>{phonicsResult.native_script}</div>}
              {phonicsResult.romanization && <div style={{ fontSize: 14, color: '#6b7280', fontStyle: 'italic' }}>{phonicsResult.romanization}</div>}
              <div style={{ fontSize: 13, color: '#9ca3af', fontFamily: 'monospace' }}>{phonicsResult.ipa}</div>
            </div>

            {/* Syllables */}
            <div style={{ marginBottom: 12 }}>
              <div style={S.label}>Syllables ({phonicsResult.syllable_count})</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(phonicsResult.syllables || []).map((syl, i) => (
                  <span key={i} style={{ background: i % 2 === 0 ? '#ede9fe' : '#dbeafe', color: i % 2 === 0 ? '#5b21b6' : '#1d4ed8', borderRadius: 8, padding: '4px 10px', fontWeight: 700, fontSize: 16 }}>{syl}</span>
                ))}
              </div>
            </div>

            {/* Sound by sound */}
            {phonicsResult.sound_by_sound?.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={S.label}>Sound by Sound</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {phonicsResult.sound_by_sound.map((s, i) => (
                    <div key={i} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10, padding: '6px 10px', textAlign: 'center', minWidth: 52 }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: '#111' }}>{s.letter}</div>
                      <div style={{ fontSize: 11, color: '#5b21b6', fontWeight: 600 }}>{s.sound}</div>
                      <div style={{ fontSize: 9, color: '#9ca3af' }}>{s.example}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pronunciation tip */}
            <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 10, padding: '10px 12px', marginBottom: 10 }}>
              <div style={S.label}>How to say it</div>
              <p style={{ margin: 0, fontSize: 13, color: '#15803d', lineHeight: 1.6 }}>{phonicsResult.pronunciation_tip}</p>
            </div>

            {/* Definition & example */}
            {phonicsResult.definition && (
              <div style={{ marginBottom: 8 }}>
                <div style={S.label}>What it means</div>
                <p style={{ margin: '0 0 4px', fontSize: 13, color: '#374151' }}>{phonicsResult.definition}</p>
                {phonicsResult.sentence && <p style={{ margin: 0, fontSize: 12, color: '#6b7280', fontStyle: 'italic' }}>"{phonicsResult.sentence}"</p>}
              </div>
            )}

            {/* Rhymes + word family */}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
              {phonicsResult.rhymes_with?.length > 0 && (
                <div>
                  <div style={S.label}>Rhymes with</div>
                  <div style={{ fontSize: 12, color: '#374151' }}>{phonicsResult.rhymes_with.join(', ')}</div>
                </div>
              )}
              {phonicsResult.word_family?.length > 0 && (
                <div>
                  <div style={S.label}>Word family</div>
                  <div style={{ fontSize: 12, color: '#374151' }}>{phonicsResult.word_family.join(', ')}</div>
                </div>
              )}
            </div>

            {phonicsResult.fun_fact && (
              <div style={{ background: '#fefce8', border: '1px solid #fde047', borderRadius: 10, padding: '8px 12px', fontSize: 12, color: '#713f12' }}>
                💡 {phonicsResult.fun_fact}
              </div>
            )}

            <button onClick={() => { setPhonicWord(''); setPhonicResult(null); }} style={{ ...S.btn('#6b7280'), width: '100%', marginTop: 12 }}>Try another word</button>
          </div>
        )}
      </div>
    );
  }

  // ── Language Learning mode ─────────────────────────────────────────────────
  if (mode === 'language') {
    const runLanguage = async () => {
      setLangLoading(true); setLangResult(null);
      try {
        const body = { target_language: targetLang, mode: langMode, level: langLevel, input: langInput };
        if (langMode === 'conversation') {
          body.history = langHistory;
        }
        const r = await fetch('/api/tutor/language', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const d = await r.json();
        if (r.ok) {
          setLangResult(d);
          if (langMode === 'conversation') {
            setLangHistory(prev => [...prev, { role: 'user', content: langInput }, { role: 'assistant', content: d.response_translation || '' }]);
          }
        } else alert(d.error);
      } catch (e) { maxToast('Language: ' + (e.message || 'failed')); } finally { setLangLoading(false); }
    };

    return (
      <div style={{ paddingTop: 20 }}>
        <button onClick={() => setSetupDone(false)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, color: '#7c3aed', cursor: 'pointer', marginBottom: 12 }}>← Change language</button>

        <div style={{ background: 'linear-gradient(135deg, #1d4ed8, #7c3aed)', borderRadius: 16, padding: '14px 16px', color: '#fff', marginBottom: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>🌐 Learning {targetLang}</div>
          <div style={{ fontSize: 12, color: '#bfdbfe', marginTop: 2 }}>Level: {langLevel} · Change in setup</div>
        </div>

        {/* Mode tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 14, overflowX: 'auto' }}>
          {[
            { id: 'vocab',        label: '📝 Vocab' },
            { id: 'phrases',      label: '💬 Phrases' },
            { id: 'pronunciation',label: '🔊 Sounds' },
            { id: 'conversation', label: '🗣️ Chat' },
          ].map(m => (
            <button key={m.id} onClick={() => { setLangMode(m.id); setLangResult(null); setLangInput(''); }} style={{ ...S.pill(langMode === m.id), whiteSpace: 'nowrap' }}>{m.label}</button>
          ))}
        </div>

        {/* Input */}
        <div style={{ ...S.card }}>
          <label style={S.label}>
            {langMode === 'vocab' ? 'Topic for vocabulary (e.g. "food", "travel", "family")' :
             langMode === 'phrases' ? 'Situation (e.g. "at a restaurant", "asking directions")' :
             langMode === 'pronunciation' ? 'Sounds to focus on (e.g. "vowels", "r sounds", leave blank for basics")' :
             `Say something in ${targetLang} (or English to start)`}
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input style={{ ...S.input, flex: 1 }} value={langInput} onChange={e => setLangInput(e.target.value)}
              placeholder={langMode === 'conversation' ? `Type in ${targetLang} or English…` : 'Topic or phrase…'}
              onKeyDown={e => e.key === 'Enter' && runLanguage()} disabled={langLoading} />
            <button onClick={runLanguage} disabled={langLoading} style={{ ...S.btn(), opacity: langLoading ? 0.5 : 1 }}>
              {langLoading ? '⏳' : '→'}
            </button>
          </div>
          {langMode === 'conversation' && langHistory.length > 0 && (
            <button onClick={() => { setLangHistory([]); setLangResult(null); }} style={{ marginTop: 6, background: 'none', border: 'none', fontSize: 11, color: '#9ca3af', cursor: 'pointer' }}>Reset conversation</button>
          )}
        </div>

        {/* Results */}
        {langResult && (
          <div style={S.card}>
            {/* Vocab mode */}
            {langMode === 'vocab' && langResult.words?.map((w, i) => (
              <div key={i} style={{ borderBottom: i < langResult.words.length - 1 ? '1px solid #f3f4f6' : 'none', paddingBottom: 12, marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={{ fontSize: 18, fontWeight: 800, color: '#5b21b6' }}>{w.translation}</span>
                    {w.romanization && <span style={{ fontSize: 12, color: '#9ca3af', marginLeft: 6, fontStyle: 'italic' }}>{w.romanization}</span>}
                    <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#7c3aed' }}>{w.ipa}</div>
                  </div>
                  <span style={{ fontSize: 14, color: '#6b7280', fontWeight: 600 }}>{w.native}</span>
                </div>
                <div style={{ fontSize: 12, color: '#374151', marginTop: 4, fontStyle: 'italic' }}>{w.example_translation}</div>
                <div style={{ fontSize: 11, color: '#9ca3af' }}>{w.example_native}</div>
                {w.memory_tip && <div style={{ fontSize: 11, color: '#059669', marginTop: 4 }}>💡 {w.memory_tip}</div>}
              </div>
            ))}
            {langMode === 'vocab' && langResult.quick_tip && (
              <div style={{ background: '#faf5ff', borderRadius: 10, padding: '8px 12px', fontSize: 12, color: '#5b21b6', marginTop: 4 }}>⚡ {langResult.quick_tip}</div>
            )}

            {/* Phrases mode */}
            {langMode === 'phrases' && langResult.phrases?.map((p, i) => (
              <div key={i} style={{ borderBottom: i < langResult.phrases.length - 1 ? '1px solid #f3f4f6' : 'none', paddingBottom: 12, marginBottom: 12 }}>
                <div style={{ fontSize: 17, fontWeight: 800, color: '#5b21b6' }}>{p.translation}</div>
                {p.romanization && <div style={{ fontSize: 12, color: '#9ca3af', fontStyle: 'italic' }}>{p.romanization}</div>}
                <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#7c3aed' }}>{p.ipa}</div>
                <div style={{ fontSize: 13, color: '#374151', marginTop: 4 }}>"{p.meaning}"</div>
                <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>📍 {p.when_to_use}</div>
                {p.pronunciation_tip && <div style={{ fontSize: 11, color: '#059669', marginTop: 2 }}>🔊 {p.pronunciation_tip}</div>}
              </div>
            ))}
            {langMode === 'phrases' && langResult.cultural_note && (
              <div style={{ background: '#fef9c3', borderRadius: 10, padding: '8px 12px', fontSize: 12, color: '#713f12', marginTop: 4 }}>🌍 {langResult.cultural_note}</div>
            )}

            {/* Pronunciation mode */}
            {langMode === 'pronunciation' && (
              <>
                {langResult.overview && <p style={{ fontSize: 13, color: '#374151', marginBottom: 12, lineHeight: 1.6 }}>{langResult.overview}</p>}
                {langResult.sounds?.map((s, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, borderBottom: i < langResult.sounds.length - 1 ? '1px solid #f3f4f6' : 'none', paddingBottom: 10, marginBottom: 10 }}>
                    <div style={{ background: '#ede9fe', borderRadius: 10, width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800, color: '#5b21b6', flexShrink: 0 }}>{s.symbol}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#7c3aed' }}>{s.ipa}</div>
                      <div style={{ fontSize: 12, color: '#374151', marginTop: 2 }}>{s.description}</div>
                      <div style={{ fontSize: 11, color: '#6b7280', marginTop: 1 }}>≈ English "{s.english_approximate}" · e.g. <em>{s.example_word}</em></div>
                      {s.common_mistake && <div style={{ fontSize: 11, color: '#b91c1c', marginTop: 1 }}>⚠️ {s.common_mistake}</div>}
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* Conversation mode */}
            {langMode === 'conversation' && (
              <>
                <div style={{ background: '#ede9fe', borderRadius: 12, padding: '10px 14px', marginBottom: 10 }}>
                  <div style={{ fontSize: 17, fontWeight: 800, color: '#5b21b6' }}>{langResult.response_translation}</div>
                  {langResult.response_romanization && <div style={{ fontSize: 12, color: '#9ca3af', fontStyle: 'italic' }}>{langResult.response_romanization}</div>}
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>"{langResult.response_english}"</div>
                </div>
                {langResult.what_they_said_means && <div style={{ fontSize: 12, color: '#374151', marginBottom: 6 }}>✅ You said: "{langResult.what_they_said_means}"</div>}
                {langResult.grammar_note && <div style={{ fontSize: 12, color: '#059669', marginBottom: 8 }}>📖 {langResult.grammar_note}</div>}
                {langResult.next_prompt && (
                  <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 10, padding: '8px 12px' }}>
                    <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700, marginBottom: 2 }}>Try saying:</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#166534' }}>{langResult.next_prompt}</div>
                    <div style={{ fontSize: 11, color: '#6b7280' }}>({langResult.next_prompt_english})</div>
                    <button onClick={() => setLangInput(langResult.next_prompt)} style={{ ...S.btn('#15803d'), padding: '5px 12px', fontSize: 11, marginTop: 6 }}>Use this as my next line</button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── Tutor chat mode ───────────────────────────────────────────────────────
  const subjectMeta = SUBJECTS.find(s => s.id === subject);
  const gradeMeta   = GRADE_LEVELS.find(g => g.id === grade);

  const askTutor = async (text, rephrase = false) => {
    if (!text?.trim()) return;
    const userMsg = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    if (!sessionStart) setSessionStart(Date.now());
    try {
      const r = await fetch('/api/tutor/lesson', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          subject,
          grade_level: grade,
          rephrase,
          history: messages.slice(-8).map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const d = await r.json();
      if (r.ok) {
        setMessages(prev => [...prev, { role: 'assistant', content: d.explanation, example: d.example, check: d.check, encouragement: d.encouragement, tip: d.tip }]);
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: d.error || 'Something went wrong', error: true }]);
      }
    } catch (e) {
      setMessages(prev => [...prev, { role: 'assistant', content: e.message, error: true }]);
    } finally { setLoading(false); }
  };

  const runQuiz = async () => {
    setQuizMode(true); setCurrentQuiz(null); setQuizAnswer(''); setQuizResult(null);
    setLoading(true);
    try {
      const r = await fetch('/api/teacher/study-question', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, grade, topic: '' }),
      });
      const d = await r.json();
      if (r.ok) setCurrentQuiz(d);
    } catch (e) { maxToast('Quiz: ' + (e.message || 'failed')); } finally { setLoading(false); }
  };

  const checkAnswer = async () => {
    if (!currentQuiz || !quizAnswer.trim()) return;
    setCheckingAnswer(true); setQuizResult(null);
    try {
      const r = await fetch('/api/teacher/study-check', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: currentQuiz.question, correct_answer: currentQuiz.correct_answer, student_answer: quizAnswer }),
      });
      const d = await r.json();
      if (r.ok) setQuizResult(d);
    } catch (e) { maxToast('Check answer: ' + (e.message || 'failed')); } finally { setCheckingAnswer(false); }
  };

  return (
    <div style={{ paddingTop: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 20 }}>{subjectMeta?.emoji}</span>
            <span style={{ fontWeight: 800, fontSize: 16 }}>{subjectMeta?.label}</span>
            <span style={{ fontSize: 11, color: '#9ca3af', background: '#f3f4f6', borderRadius: 6, padding: '2px 6px' }}>{gradeMeta?.emoji} {grade}</span>
          </div>
          {sessionStart && !onBreak && (
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
              ⏱ Studying {elapsedMin}m
            </div>
          )}
        </div>
        <button onClick={() => setSetupDone(false)} style={{ background: 'none', border: '1px solid #e5e7eb', borderRadius: 8, padding: '5px 10px', fontSize: 11, cursor: 'pointer', color: '#6b7280' }}>
          ⚙️ Change
        </button>
      </div>

      {/* Break alert */}
      {activeAlert && (
        <div style={{ background: activeAlert.bg, border: `2px solid ${activeAlert.color}`, borderRadius: 14, padding: '12px 14px', marginBottom: 10 }}>
          <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.5, marginBottom: 8 }}>{activeAlert.msg}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={startBreak} style={{ ...S.btn(activeAlert.color), padding: '7px 14px', fontSize: 12 }}>☕ Take a 5-min Break</button>
            <button onClick={() => setAlertDismissed(prev => ({ ...prev, [activeAlert.minutes]: true }))} style={{ ...S.btn('#6b7280'), padding: '7px 12px', fontSize: 12 }}>Keep Going</button>
          </div>
        </div>
      )}

      {/* Quiz mode */}
      {quizMode && (
        <div style={{ ...S.card, border: '2px solid #7c3aed', background: '#faf5ff', marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: '#5b21b6' }}>📝 Quiz Question</div>
            <button onClick={() => { setQuizMode(false); setCurrentQuiz(null); setQuizResult(null); }} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: 18 }}>✕</button>
          </div>
          {!currentQuiz && loading && <div style={{ color: '#9ca3af', fontSize: 13 }}>⏳ Generating question…</div>}
          {currentQuiz && (
            <>
              <p style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 600, color: '#111', lineHeight: 1.5 }}>{currentQuiz.question}</p>
              {quizResult ? (
                <div style={{ background: quizResult.correct ? '#f0fdf4' : '#fef2f2', border: `1px solid ${quizResult.correct ? '#86efac' : '#fecaca'}`, borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ fontWeight: 800, color: quizResult.correct ? '#15803d' : '#b91c1c', marginBottom: 4 }}>{quizResult.correct ? '✅ Correct!' : '❌ Not quite'}</div>
                  <p style={{ margin: '0 0 6px', fontSize: 13, color: '#374151' }}>{quizResult.feedback}</p>
                  {quizResult.explanation && <p style={{ margin: 0, fontSize: 12, color: '#6b7280' }}>{quizResult.explanation}</p>}
                  <button onClick={runQuiz} style={{ ...S.btn(), marginTop: 10 }}>Next Question</button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input style={{ ...S.input, flex: 1 }} value={quizAnswer} onChange={e => setQuizAnswer(e.target.value)}
                      placeholder="Your answer…" onKeyDown={e => e.key === 'Enter' && checkAnswer()} disabled={checkingAnswer} />
                    <button onClick={checkAnswer} disabled={checkingAnswer || !quizAnswer.trim()} style={{ ...S.btn(), opacity: checkingAnswer ? 0.6 : 1 }}>Check</button>
                  </div>
                  {currentQuiz.hint && (
                    <details style={{ marginTop: 8 }}>
                      <summary style={{ fontSize: 11, color: '#7c3aed', cursor: 'pointer', fontWeight: 600 }}>💡 Show hint</summary>
                      <p style={{ margin: '4px 0 0', fontSize: 12, color: '#374151' }}>{currentQuiz.hint}</p>
                    </details>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Chat messages */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
        {messages.length === 0 && (
          <div style={{ ...S.card, textAlign: 'center', padding: 24, color: '#9ca3af' }}>
            <div style={{ fontSize: 36, marginBottom: 8 }}>{subjectMeta?.emoji || '📚'}</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Ask Max anything about {subjectMeta?.label}</div>
            <div style={{ fontSize: 12 }}>Type a question, or tap "Quiz Me" to practice</div>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} style={{
            alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
            maxWidth: '88%',
          }}>
            {msg.role === 'user' ? (
              <div style={{ background: '#7c3aed', color: '#fff', borderRadius: '18px 18px 4px 18px', padding: '10px 14px', fontSize: 14, lineHeight: 1.5 }}>
                {msg.content}
              </div>
            ) : (
              <div style={{ background: msg.error ? '#fef2f2' : '#fff', border: `1px solid ${msg.error ? '#fecaca' : '#e5e7eb'}`, borderRadius: '4px 18px 18px 18px', padding: '12px 14px' }}>
                {msg.encouragement && <div style={{ fontSize: 12, color: '#059669', fontWeight: 700, marginBottom: 6 }}>{msg.encouragement}</div>}
                <p style={{ margin: '0 0 8px', fontSize: 14, color: '#111', lineHeight: 1.6 }}>{msg.content}</p>
                {msg.example && (
                  <div style={{ background: '#faf5ff', borderRadius: 8, padding: '8px 10px', marginBottom: 6, fontSize: 13, color: '#374151' }}>
                    <strong>Example:</strong> {msg.example}
                  </div>
                )}
                {msg.tip && (
                  <div style={{ fontSize: 12, color: '#d97706', marginBottom: 6 }}>💡 {msg.tip}</div>
                )}
                {msg.check && (
                  <div style={{ background: '#f0fdf4', borderRadius: 8, padding: '7px 10px', fontSize: 12, color: '#15803d', fontWeight: 600 }}>
                    {msg.check}
                  </div>
                )}
                {i === messages.length - 1 && msg.role === 'assistant' && !msg.error && (
                  <button onClick={() => askTutor(messages[messages.length - 2]?.content, true)}
                    style={{ marginTop: 8, background: 'none', border: '1px solid #d1d5db', borderRadius: 8, padding: '4px 10px', fontSize: 11, color: '#6b7280', cursor: 'pointer' }}>
                    🔄 Explain it differently
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && !quizMode && (
          <div style={{ alignSelf: 'flex-start', background: '#f3f4f6', borderRadius: '4px 18px 18px 18px', padding: '10px 14px', fontSize: 13, color: '#9ca3af' }}>
            Max is thinking…
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input bar */}
      <div style={{ position: 'sticky', bottom: 0, background: '#f9fafb', paddingTop: 8 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <input style={{ ...S.input, flex: 1 }} value={input} onChange={e => setInput(e.target.value)}
            placeholder={`Ask Max about ${subjectMeta?.label || 'anything'}…`}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && askTutor(input)}
            disabled={loading} />
          <button onClick={() => askTutor(input)} disabled={loading || !input.trim()} style={{ ...S.btn(), opacity: loading || !input.trim() ? 0.4 : 1 }}>→</button>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={runQuiz} disabled={loading} style={{ ...S.btn('#059669'), flex: 1, fontSize: 12, padding: '7px 0', opacity: loading ? 0.5 : 1 }}>
            📝 Quiz Me
          </button>
          {sessionStart && (
            <button onClick={startBreak} style={{ ...S.btn('#6b7280'), padding: '7px 12px', fontSize: 12 }}>☕ Break</button>
          )}
          <button onClick={() => { setMessages([]); setSessionStart(null); setElapsedMin(0); setAlertDismissed({}); }} style={{ ...S.btn('#6b7280'), padding: '7px 12px', fontSize: 12 }}>🔄</button>
        </div>
      </div>
    </div>
  );
}

// ── EmailTab — multi-inbox send & read ───────────────────────────────────────
const EMAIL_PROVIDERS = [
  { id: 'gmail',   label: 'Gmail',   emoji: '📧', hint: 'Use an App Password (Google Account → Security → App Passwords)' },
  { id: 'outlook', label: 'Outlook', emoji: '📨', hint: 'Use your Microsoft account password or App Password' },
  { id: 'yahoo',   label: 'Yahoo',   emoji: '📬', hint: 'Use an App Password (Yahoo Security → Generate App Password)' },
  { id: 'icloud',  label: 'iCloud',  emoji: '☁️', hint: 'Use an App-Specific Password (appleid.apple.com)' },
  { id: 'custom',  label: 'Custom',  emoji: '⚙️', hint: 'Enter your IMAP/SMTP server settings manually' },
];

const ACCT_COLORS = ['#7c3aed','#0ea5e9','#16a34a','#dc2626','#d97706','#db2777'];

const EMAIL_STYLES = {
  card:  { background: '#fff', borderRadius: 14, padding: '14px 16px', border: '1px solid #e5e7eb', marginBottom: 10 },
  btn:   (c = '#7c3aed') => ({ background: c, color: '#fff', border: 'none', borderRadius: 10, padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }),
  input: { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none', boxSizing: 'border-box' },
  label: { fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 4 },
};

function EmailConnectModal({ onClose, provider, onProviderChange, formName, setFormName, formEmail, setFormEmail, formPass, setFormPass, showPass, setShowPass, connecting, connectErr, onConnect }) {
  const S = EMAIL_STYLES;
  const providerMeta = EMAIL_PROVIDERS.find(p => p.id === provider);
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: '20px 20px 0 0', width: '100%', maxWidth: 520, padding: 24, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontWeight: 800, fontSize: 17 }}>Connect Email Inbox</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#6b7280' }}>✕</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 6, marginBottom: 16 }}>
          {EMAIL_PROVIDERS.map(p => (
            <button key={p.id} onClick={() => onProviderChange(p.id)} style={{
              border: `2px solid ${provider === p.id ? '#7c3aed' : '#e5e7eb'}`,
              background: provider === p.id ? '#ede9fe' : '#fff',
              borderRadius: 10, padding: '8px 4px', cursor: 'pointer', textAlign: 'center',
            }}>
              <div style={{ fontSize: 20 }}>{p.emoji}</div>
              <div style={{ fontSize: 10, fontWeight: 700, color: provider === p.id ? '#5b21b6' : '#374151', marginTop: 2 }}>{p.label}</div>
            </button>
          ))}
        </div>
        {providerMeta?.hint && (
          <div style={{ background: '#fef9c3', border: '1px solid #fde047', borderRadius: 10, padding: '8px 12px', fontSize: 11, color: '#713f12', marginBottom: 14 }}>
            💡 {providerMeta.hint}
          </div>
        )}
        <form onSubmit={onConnect} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div><label style={S.label}>Your Name (shown in sent emails)</label>
            <input style={S.input} placeholder="Jane Smith" value={formName} onChange={e => setFormName(e.target.value)} /></div>
          <div><label style={S.label}>Email Address</label>
            <input style={S.input} type="email" required placeholder="you@gmail.com" value={formEmail} onChange={e => setFormEmail(e.target.value)} /></div>
          <div><label style={S.label}>Password / App Password</label>
            <div style={{ position: 'relative' }}>
              <input style={{ ...S.input, paddingRight: 40 }} type={showPass ? 'text' : 'password'} required placeholder="••••••••••••" value={formPass} onChange={e => setFormPass(e.target.value)} />
              <button type="button" onClick={() => setShowPass(v => !v)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', fontSize: 16, cursor: 'pointer' }}>{showPass ? '🙈' : '👁️'}</button>
            </div>
          </div>
          {connectErr && <div style={{ color: '#b91c1c', fontSize: 12, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px' }}>{connectErr}</div>}
          <button type="submit" disabled={connecting} style={{ ...S.btn(), opacity: connecting ? 0.6 : 1, marginTop: 4 }}>
            {connecting ? '⏳ Connecting…' : '🔗 Connect & Test'}
          </button>
        </form>
      </div>
    </div>
  );
}

function EmailComposeArea({ compose, setCompose, accounts, fromEmail, setFromEmail, aiDraft, drafting, send, sending, sendResult, compact }) {
  const S = EMAIL_STYLES;
  if (!compose) return null;
  return (
    <div style={{ ...S.card, border: '2px solid #7c3aed', background: '#faf5ff', marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: '#5b21b6' }}>✉️ {compose.replyUid ? 'Reply' : 'New Email'}</div>
        <button onClick={aiDraft} disabled={drafting} style={{ ...S.btn('#059669'), padding: '5px 12px', fontSize: 11, opacity: drafting ? 0.6 : 1 }}>
          {drafting ? '⏳…' : '🤖 Max Draft'}
        </button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {accounts.length > 1 && (
          <div>
            <label style={S.label}>From</label>
            <select style={{ ...S.input, appearance: 'auto' }} value={fromEmail} onChange={e => setFromEmail(e.target.value)}>
              {accounts.map(a => (
                <option key={a.email} value={a.email}>{a.display_name ? `${a.display_name} <${a.email}>` : a.email}</option>
              ))}
            </select>
          </div>
        )}
        <div><label style={S.label}>To</label>
          <input style={S.input} value={compose.to} onChange={e => setCompose(p => ({ ...p, to: e.target.value }))} placeholder="recipient@email.com" /></div>
        <div><label style={S.label}>Subject</label>
          <input style={S.input} value={compose.subject} onChange={e => setCompose(p => ({ ...p, subject: e.target.value }))} placeholder="Subject" /></div>
        <div><label style={S.label}>Body</label>
          <textarea style={{ ...S.input, minHeight: compact ? 120 : 160, resize: 'vertical' }} value={compose.body} onChange={e => setCompose(p => ({ ...p, body: e.target.value }))} placeholder="Write your email here, or tap 🤖 Max Draft…" /></div>
        {sendResult && <div style={{ fontSize: 12, fontWeight: 700, color: sendResult.startsWith('✅') ? '#16a34a' : '#b91c1c' }}>{sendResult}</div>}
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={send} disabled={sending} style={{ ...S.btn(), flex: 1, opacity: sending ? 0.6 : 1 }}>{sending ? '⏳ Sending…' : '🚀 Send'}</button>
          <button onClick={() => setCompose(null)} style={{ ...S.btn('#6b7280'), padding: '9px 14px' }}>✕</button>
        </div>
      </div>
    </div>
  );
}

function EmailTab() {
  const [accounts, setAccounts]     = useState(null);   // null=loading, []=none
  const [activeAcct, setActiveAcct] = useState('all');  // 'all' or email string
  const [inbox, setInbox]           = useState([]);
  const [unread, setUnread]         = useState(0);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Connect form
  const [connectOpen, setConnectOpen] = useState(false);
  const [provider, setProvider]       = useState('gmail');
  const [formEmail, setFormEmail]     = useState('');
  const [formPass, setFormPass]       = useState('');
  const [formName, setFormName]       = useState('');
  const [showPass, setShowPass]       = useState(false);
  const [connecting, setConnecting]   = useState(false);
  const [connectErr, setConnectErr]   = useState('');

  // Reading a message
  const [openMsg, setOpenMsg]       = useState(null);
  const [msgLoading, setMsgLoading] = useState(false);

  // Compose / reply
  const [compose, setCompose]       = useState(null);
  const [fromEmail, setFromEmail]   = useState('');
  const [sending, setSending]       = useState(false);
  const [sendResult, setSendResult] = useState('');

  // AI draft
  const [drafting, setDrafting]     = useState(false);

  const S = EMAIL_STYLES;

  const acctColor = email => {
    if (!accounts) return ACCT_COLORS[0];
    const idx = accounts.findIndex(a => a.email === email);
    return ACCT_COLORS[idx % ACCT_COLORS.length] || ACCT_COLORS[0];
  };

  const load = async (quiet = false, acct = activeAcct) => {
    if (!quiet) setLoading(true); else setRefreshing(true);
    try {
      const ar = await fetch('/api/email/accounts', { credentials: 'include' });
      const ad = await ar.json();
      const acctList = ad.accounts || [];
      setAccounts(acctList);
      if (!acctList.length) { setLoading(false); setRefreshing(false); return; }
      if (fromEmail === '' && acctList.length) setFromEmail(acctList[0].email);

      const param = acct === 'all' ? 'all' : acct;
      const ir = await fetch(`/api/email/inbox?account=${encodeURIComponent(param)}`, { credentials: 'include' });
      if (ir.ok) {
        const id = await ir.json();
        setInbox(id.messages || []);
        setUnread(id.total_unseen || 0);
      }
    } catch (e) { maxToast('Email: ' + (e.message || 'failed to load')); } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { load(); }, []);

  const switchAccount = async acct => {
    setActiveAcct(acct);
    setInbox([]);
    await load(true, acct);
  };

  const connect = async e => {
    e.preventDefault();
    setConnecting(true); setConnectErr('');
    try {
      const r = await fetch('/api/email/connect', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formEmail, password: formPass, display_name: formName, provider }),
      });
      const d = await r.json();
      if (r.ok) {
        setConnectOpen(false);
        setFormEmail(''); setFormPass(''); setFormName('');
        load();
      } else setConnectErr(d.error || 'Connection failed');
    } catch (err) { setConnectErr(err.message); } finally { setConnecting(false); }
  };

  const disconnect = async email => {
    if (!confirm(`Disconnect ${email}?`)) return;
    try {
      await fetch('/api/email/account', {
        method: 'DELETE', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      load();
    } catch (e) { maxToast('Email disconnect: ' + (e.message || 'failed')); }
  };

  const openMessage = async msg => {
    setMsgLoading(true); setOpenMsg(null);
    try {
      const acctParam = msg.account_email ? `?account=${encodeURIComponent(msg.account_email)}` : '';
      const r = await fetch(`/api/email/message/${msg.uid}${acctParam}`, { credentials: 'include' });
      if (r.ok) {
        const d = await r.json();
        setOpenMsg({ ...d, account_email: msg.account_email });
        setInbox(prev => prev.map(m => (m.uid === msg.uid && m.account_email === msg.account_email) ? { ...m, seen: true } : m));
        setUnread(prev => Math.max(0, prev - (msg.seen ? 0 : 1)));
      }
    } catch (e) { maxToast('Email: ' + (e.message || 'failed to open')); } finally { setMsgLoading(false); }
  };

  const startReply = () => {
    if (!openMsg) return;
    setFromEmail(openMsg.account_email || (accounts?.[0]?.email ?? ''));
    setCompose({
      to: openMsg.from?.address || '',
      subject: openMsg.subject?.startsWith('Re:') ? openMsg.subject : `Re: ${openMsg.subject}`,
      body: `\n\n---\nOn ${new Date(openMsg.date).toLocaleString()}, ${openMsg.from?.name || openMsg.from?.address} wrote:\n${openMsg.text || ''}`,
      replyUid: openMsg.uid,
    });
  };

  const startCompose = () => {
    if (accounts?.length) setFromEmail(accounts[0].email);
    setCompose({ to: '', subject: '', body: '' });
  };

  const aiDraft = async () => {
    setDrafting(true);
    try {
      const r = await fetch('/api/email/ai-draft', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          openMsg
            ? { mode: 'reply', original_subject: openMsg.subject, original_from: openMsg.from?.address, original_body: openMsg.text, instruction: 'Write a professional reply', from_email: fromEmail }
            : { mode: 'compose', instruction: compose?.subject || 'Write a professional email', from_email: fromEmail }
        ),
      });
      const d = await r.json();
      if (r.ok) {
        if (!compose) setCompose({ to: openMsg?.from?.address || '', subject: d.subject, body: d.body });
        else setCompose(prev => ({ ...prev, body: d.body }));
      }
    } catch (e) { maxToast('Email draft: ' + (e.message || 'failed')); } finally { setDrafting(false); }
  };

  const send = async () => {
    if (!compose?.to || !compose?.subject) return;
    setSending(true); setSendResult('');
    try {
      const r = await fetch('/api/email/send', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: compose.to, subject: compose.subject, body: compose.body, from_email: fromEmail }),
      });
      const d = await r.json();
      if (r.ok) { setSendResult('✅ Sent!'); setTimeout(() => { setCompose(null); setSendResult(''); }, 1500); }
      else setSendResult(d.error || 'Send failed');
    } catch (err) { setSendResult(err.message); } finally { setSending(false); }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 60, color: '#9ca3af' }}>Loading…</div>;

  const connectProps = {
    onClose: () => setConnectOpen(false), provider, onProviderChange: setProvider,
    formName, setFormName, formEmail, setFormEmail, formPass, setFormPass,
    showPass, setShowPass, connecting, connectErr, onConnect: connect,
  };
  const composeProps = { compose, setCompose, accounts: accounts || [], fromEmail, setFromEmail, aiDraft, drafting, send, sending, sendResult };

  // ── No accounts at all ──
  if (!accounts || accounts.length === 0) return (
    <div style={{ paddingTop: 20 }}>
      <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700 }}>📬 Email</h2>
      <p style={{ margin: '0 0 20px', fontSize: 12, color: '#6b7280' }}>Connect all your inboxes — Max reads, drafts, and sends from any of them.</p>
      <div style={{ ...S.card, textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>No email connected</div>
        <p style={{ fontSize: 12, color: '#6b7280', marginBottom: 20 }}>Connect Gmail, Outlook, Yahoo, iCloud, or any IMAP account.</p>
        <button onClick={() => setConnectOpen(true)} style={S.btn()}>+ Connect Inbox</button>
      </div>
      {connectOpen && <EmailConnectModal {...connectProps} />}
    </div>
  );

  // ── Message open ──
  if (openMsg) return (
    <div style={{ paddingTop: 20 }}>
      <button onClick={() => setOpenMsg(null)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, color: '#7c3aed', cursor: 'pointer', marginBottom: 12 }}>← Back to Inbox</button>
      <div style={S.card}>
        {openMsg.account_email && (
          <div style={{ fontSize: 10, fontWeight: 700, color: acctColor(openMsg.account_email), marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            ● {openMsg.account_email}
          </div>
        )}
        <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 800, lineHeight: 1.4 }}>{openMsg.subject}</h3>
        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 8 }}>
          From: <strong>{openMsg.from?.name || openMsg.from?.address}</strong> &lt;{openMsg.from?.address}&gt;<br />
          {new Date(openMsg.date).toLocaleString()}
        </div>
        <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: 12, fontSize: 13, lineHeight: 1.7, color: '#1f2937', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {openMsg.text || '(no text content)'}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <button onClick={startReply} style={S.btn()}>↩ Reply</button>
        <button onClick={aiDraft} disabled={drafting} style={{ ...S.btn('#059669'), opacity: drafting ? 0.6 : 1 }}>
          {drafting ? '⏳ Drafting…' : '🤖 Max Draft Reply'}
        </button>
      </div>
      <EmailComposeArea {...composeProps} />
    </div>
  );

  // ── Inbox ──
  return (
    <div style={{ paddingTop: 20 }}>
      {/* Header row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: '0 0 2px', fontSize: 18, fontWeight: 700 }}>
            📬 Inbox
            {unread > 0 && <span style={{ marginLeft: 8, background: '#ef4444', color: '#fff', borderRadius: 20, padding: '1px 9px', fontSize: 12, fontWeight: 800 }}>{unread}</span>}
          </h2>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={startCompose} style={{ ...S.btn(), padding: '8px 14px', fontSize: 12 }}>✏️ Compose</button>
          <button onClick={() => load(true)} disabled={refreshing} style={{ ...S.btn('#6b7280'), padding: '8px 12px', fontSize: 12, opacity: refreshing ? 0.5 : 1 }}>🔄</button>
          <button onClick={() => setConnectOpen(true)} style={{ ...S.btn('#059669'), padding: '8px 12px', fontSize: 12 }}>+ Add</button>
        </div>
      </div>

      {/* Account selector tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 14, overflowX: 'auto', paddingBottom: 2 }}>
        <button onClick={() => switchAccount('all')} style={{
          flexShrink: 0, padding: '5px 14px', borderRadius: 20, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer',
          background: activeAcct === 'all' ? '#7c3aed' : '#f3f4f6', color: activeAcct === 'all' ? '#fff' : '#374151',
        }}>All inboxes</button>
        {accounts.map((a, i) => (
          <button key={a.email} onClick={() => switchAccount(a.email)} style={{
            flexShrink: 0, padding: '5px 14px', borderRadius: 20, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer',
            background: activeAcct === a.email ? ACCT_COLORS[i % ACCT_COLORS.length] : '#f3f4f6',
            color: activeAcct === a.email ? '#fff' : '#374151',
          }}>
            {a.display_name || a.email.split('@')[0]}
          </button>
        ))}
      </div>

      {/* Compose drawer */}
      {compose && !openMsg && <EmailComposeArea {...composeProps} compact />}

      {msgLoading && <div style={{ textAlign: 'center', padding: 20, color: '#9ca3af', fontSize: 13 }}>⏳ Loading message…</div>}

      {inbox.length === 0 ? (
        <div style={{ ...S.card, textAlign: 'center', padding: 32, color: '#9ca3af' }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>📭</div>
          <div>No messages</div>
        </div>
      ) : (
        inbox.map((msg, i) => (
          <div key={`${msg.account_email}-${msg.uid}-${i}`} onClick={() => openMessage(msg)} style={{
            ...S.card, cursor: 'pointer', padding: '12px 14px',
            borderLeft: msg.seen ? '1px solid #e5e7eb' : `4px solid ${acctColor(msg.account_email || '')}`,
            background: msg.seen ? '#fff' : '#faf5ff',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {activeAcct === 'all' && msg.account_email && (
                  <div style={{ fontSize: 9, fontWeight: 700, color: acctColor(msg.account_email), textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 }}>
                    ● {msg.account_email}
                  </div>
                )}
                <div style={{ fontSize: 13, fontWeight: msg.seen ? 500 : 800, color: '#111', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {msg.from?.name || msg.from?.address || 'Unknown'}
                </div>
                <div style={{ fontSize: 12, color: msg.seen ? '#6b7280' : '#111', fontWeight: msg.seen ? 400 : 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {msg.subject}
                </div>
              </div>
              <div style={{ fontSize: 10, color: '#9ca3af', flexShrink: 0 }}>
                {new Date(msg.date).toLocaleDateString()}
              </div>
            </div>
          </div>
        ))
      )}

      {/* Account management */}
      <div style={{ marginTop: 20, borderTop: '1px solid #f3f4f6', paddingTop: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>Connected Inboxes</div>
        {accounts.map((a, i) => (
          <div key={a.email} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f3f4f6' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: ACCT_COLORS[i % ACCT_COLORS.length], flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{a.display_name || a.email}</div>
                {a.display_name && <div style={{ fontSize: 11, color: '#9ca3af' }}>{a.email}</div>}
              </div>
            </div>
            <button onClick={() => disconnect(a.email)} style={{ background: 'none', border: 'none', fontSize: 11, color: '#9ca3af', cursor: 'pointer', textDecoration: 'underline' }}>Disconnect</button>
          </div>
        ))}
      </div>

      {connectOpen && <EmailConnectModal {...connectProps} />}
    </div>
  );
}

// ── BannerTab — scrolling social media comment banner GIF ────────────────────
function BannerTab() {
  const [message, setMessage]       = useState('Tap to connect with me!');
  const [emoji, setEmoji]           = useState('🔥');
  const [bgColor, setBgColor]       = useState('#1e1b4b');
  const [textColor, setTextColor]   = useState('#ffffff');
  const [accentColor, setAccentColor] = useState('#7c3aed');
  const [fontSize, setFontSize]     = useState(32);
  const [speed, setSpeed]           = useState('normal');
  const [generating, setGenerating] = useState(false);
  const [gifUrl, setGifUrl]         = useState(null);
  const [bannerId, setBannerId]     = useState(null);
  const [banners, setBanners]       = useState([]);
  const [err, setErr]               = useState('');

  const EMOJI_OPTS = ['🔥','⚡','✨','💎','🚀','👑','💼','🤝','📲','🎯','🌟','💬',''];
  const BG_PRESETS = [
    { label: 'Deep Purple', bg: '#1e1b4b', text: '#ffffff', accent: '#7c3aed' },
    { label: 'Midnight',    bg: '#0f172a', text: '#ffffff', accent: '#38bdf8' },
    { label: 'Forest',      bg: '#052e16', text: '#ffffff', accent: '#22c55e' },
    { label: 'Rose Gold',   bg: '#1c0a0a', text: '#fff7ed', accent: '#f43f5e' },
    { label: 'Gold Black',  bg: '#111827', text: '#fbbf24', accent: '#f59e0b' },
    { label: 'White Clean', bg: '#f8fafc', text: '#1e293b', accent: '#6366f1' },
  ];

  const loadBanners = async () => {
    try {
      const r = await fetch('/api/banner/mine', { credentials: 'include' });
      if (r.ok) { const d = await r.json(); setBanners(d.banners || []); }
    } catch (e) { maxToast('Banners: ' + (e.message || 'failed to load')); }
  };

  useState(() => { loadBanners(); }, []);

  const generate = async () => {
    if (!message.trim()) return;
    setErr(''); setGenerating(true); setGifUrl(null);
    try {
      const r = await fetch('/api/banner/generate', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, emoji, bg_color: bgColor, text_color: textColor, accent_color: accentColor, font_size: fontSize, speed }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Generation failed'); return; }
      setGifUrl(d.gif_url); setBannerId(d.id);
      await loadBanners();
    } catch (e) { setErr(e.message); }
    finally { setGenerating(false); }
  };

  const deleteBanner = async (id) => {
    try {
      await fetch(`/api/banner/${id}`, { method: 'DELETE', credentials: 'include' });
      setBanners(b => b.filter(x => x.id !== id));
      if (id === bannerId) { setGifUrl(null); setBannerId(null); }
    } catch (e) { maxToast('Delete banner: ' + (e.message || 'failed')); }
  };

  const applyPreset = (p) => { setBgColor(p.bg); setTextColor(p.text); setAccentColor(p.accent); };

  return (
    <div style={{ paddingTop: 16 }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#1e1b4b', margin: 0 }}>Social Banner GIF</h2>
        <p style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
          A looping scrolling GIF — drop it in comments to catch every eye.
        </p>
      </div>

      {err && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 14px', fontSize: 13, color: '#b91c1c', marginBottom: 14 }}>{err}</div>
      )}

      {/* Message input */}
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 5 }}>Message Text</label>
        <input
          value={message} onChange={e => setMessage(e.target.value)} maxLength={80}
          placeholder="Tap to connect with me!"
          style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14 }}
        />
        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 3 }}>{message.length}/80 characters</div>
      </div>

      {/* Emoji prefix */}
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>Emoji Prefix</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {EMOJI_OPTS.map(e => (
            <button key={e || 'none'} onClick={() => setEmoji(e)}
              style={{ padding: '6px 10px', borderRadius: 8, border: `2px solid ${emoji === e ? '#7c3aed' : '#e5e7eb'}`,
                background: emoji === e ? '#f5f3ff' : '#fff', fontSize: e ? 20 : 13, cursor: 'pointer',
                color: e ? 'inherit' : '#9ca3af', fontWeight: e ? 'normal' : 600 }}>
              {e || 'None'}
            </button>
          ))}
        </div>
      </div>

      {/* Color presets */}
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>Color Theme</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
          {BG_PRESETS.map(p => (
            <button key={p.label} onClick={() => applyPreset(p)}
              style={{ padding: '8px 6px', borderRadius: 10,
                border: `2px solid ${bgColor === p.bg ? '#7c3aed' : '#e5e7eb'}`,
                background: p.bg, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: p.text }}>{p.label}</span>
              <div style={{ width: 16, height: 6, borderRadius: 3, background: p.accent }} />
            </button>
          ))}
        </div>
      </div>

      {/* Font size + speed */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        <div>
          <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 5 }}>Text Size: {fontSize}px</label>
          <input type="range" min={20} max={52} step={2} value={fontSize} onChange={e => setFontSize(Number(e.target.value))}
            style={{ width: '100%' }} />
        </div>
        <div>
          <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 5 }}>Scroll Speed</label>
          <select value={speed} onChange={e => setSpeed(e.target.value)}
            style={{ width: '100%', padding: '8px 10px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }}>
            <option value="slow">Slow</option>
            <option value="normal">Normal</option>
            <option value="fast">Fast</option>
          </select>
        </div>
      </div>

      {/* Preview of text */}
      <div style={{ marginBottom: 16, borderRadius: 12, overflow: 'hidden', border: '1px solid #e5e7eb' }}>
        <div style={{
          background: bgColor, height: 60, display: 'flex', alignItems: 'center',
          padding: '0 16px', overflow: 'hidden', whiteSpace: 'nowrap',
        }}>
          <span style={{ fontSize: Math.min(fontSize, 32), fontWeight: 800, color: textColor, letterSpacing: '-0.3px' }}>
            {emoji && emoji + ' '}{message || 'Your message here...'}
            <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: accentColor, margin: '0 24px', verticalAlign: 'middle' }} />
            {emoji && emoji + ' '}{message || 'Your message here...'}
          </span>
        </div>
      </div>

      <button onClick={generate} disabled={generating || !message.trim()}
        style={{ width: '100%', background: generating ? '#8b5cf6' : '#7c3aed', color: '#fff',
          border: 'none', borderRadius: 12, padding: '14px 0', fontSize: 15, fontWeight: 800,
          opacity: generating ? 0.75 : 1, cursor: generating ? 'not-allowed' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {generating ? '⏳ Generating GIF…' : '🎬 Generate Banner GIF'}
      </button>
      {generating && (
        <p style={{ fontSize: 12, color: '#9ca3af', textAlign: 'center', marginTop: 8 }}>
          Rendering frames and encoding… takes ~20 seconds.
        </p>
      )}

      {/* GIF Preview */}
      {gifUrl && (
        <div style={{ marginTop: 20, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 10 }}>Your Banner GIF</div>
          <img src={gifUrl} alt="Banner GIF" style={{ width: '100%', borderRadius: 8, display: 'block' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <a href={gifUrl} download={`banner_${bannerId}.gif`}
              style={{ flex: 1, background: '#7c3aed', color: '#fff', borderRadius: 10, padding: '10px 0',
                fontSize: 13, fontWeight: 700, textAlign: 'center', textDecoration: 'none' }}>
              ⬇ Download GIF
            </a>
            <button onClick={() => { navigator.clipboard?.writeText(window.location.origin + gifUrl); }}
              style={{ flex: 1, background: '#f3f4f6', border: 'none', borderRadius: 10, padding: '10px 0',
                fontSize: 13, fontWeight: 700, cursor: 'pointer', color: '#374151' }}>
              📋 Copy Link
            </button>
          </div>
          <p style={{ fontSize: 11, color: '#9ca3af', marginTop: 8, lineHeight: 1.5 }}>
            Post this GIF as a comment on social media — it loops forever to grab attention.
          </p>
        </div>
      )}

      {/* Past banners */}
      {banners.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 10 }}>Past Banners</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {banners.map(b => (
              <div key={b.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: '10px 12px',
                display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src={`/api/banner/${b.id}/gif`} alt="" style={{ height: 36, borderRadius: 4, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#1e1b4b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.message}</div>
                  <div style={{ fontSize: 11, color: '#9ca3af' }}>{new Date(b.created_at).toLocaleDateString()}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <a href={`/api/banner/${b.id}/gif`} download={`banner_${b.id}.gif`}
                    style={{ padding: '5px 8px', background: '#f3f4f6', borderRadius: 7, fontSize: 12, textDecoration: 'none', color: '#374151' }}>
                    ⬇
                  </a>
                  <button onClick={() => deleteBanner(b.id)}
                    style={{ padding: '5px 8px', background: '#fef2f2', border: 'none', borderRadius: 7, fontSize: 12, cursor: 'pointer', color: '#b91c1c' }}>
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── SocialTab — post everywhere at once ──────────────────────────────────────
function SocialTab({ onBadgeChange }) {
  const [connected, setConnected]     = useState([]);   // [{platform, connected_at}]
  const [posts, setPosts]             = useState([]);
  const [queue, setQueue]             = useState([]);   // pending_review posts
  const [loading, setLoading]         = useState(true);
  const [connectOpen, setConnectOpen] = useState(null); // platform id
  const [tokenForm, setTokenForm]     = useState({});
  const [saving, setSaving]           = useState(false);
  const [disconnecting, setDisconnecting] = useState(null);

  // Post composer
  const [postText, setPostText]       = useState('');
  const [imageUrl, setImageUrl]       = useState('');
  const [targets, setTargets]         = useState([]);   // selected platforms
  const [posting, setPosting]         = useState(false);
  const [postResult, setPostResult]   = useState(null);

  // AI draft
  const [draftTopic, setDraftTopic]   = useState('');
  const [drafting, setDrafting]       = useState(false);

  // Video maker
  const [videoMode, setVideoMode]     = useState('faceless'); // 'faceless' | 'people'
  const [videoTopic, setVideoTopic]   = useState('');
  const [videoBrand, setVideoBrand]   = useState('');
  const [makingVideo, setMakingVideo] = useState(false);
  const [videoPreview, setVideoPreview] = useState(null);
  const [videoProgress, setVideoProgress] = useState('');
  const [clipFiles, setClipFiles]     = useState([]);   // File[] staged for upload
  const [uploadedClips, setUploadedClips] = useState(null); // { job_id, job_dir, clips }
  const [uploadingClips, setUploadingClips] = useState(false);

  // Queue actions
  const [approvingId, setApprovingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [approveResult, setApproveResult] = useState({}); // id → summary

  const load = async () => {
    setLoading(true);
    try {
      const [tokR, postR, queueR] = await Promise.all([
        fetch('/api/social/tokens', { credentials: 'include' }),
        fetch('/api/social/posts',  { credentials: 'include' }),
        fetch('/api/social/queue',  { credentials: 'include' }),
      ]);
      if (tokR.ok)   { const d = await tokR.json();   setConnected(d.platforms || []); }
      if (postR.ok)  { const d = await postR.json();  setPosts(d.posts || []); }
      if (queueR.ok) { const d = await queueR.json(); const q = d.queue || []; setQueue(q); onBadgeChange?.(q.length); }
    } catch (e) { maxToast('Social: ' + (e.message || 'failed to load')); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  // Auto-select all connected platforms when list changes
  useEffect(() => { setTargets(connected.map(c => c.platform)); }, [connected]);

  const connectedIds = new Set(connected.map(c => c.platform));

  const saveTokens = async e => {
    e.preventDefault();
    if (!connectOpen) return;
    setSaving(true);
    try {
      const r = await fetch('/api/social/tokens', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: connectOpen, tokens: tokenForm }),
      });
      if (r.ok) { setConnectOpen(null); setTokenForm({}); load(); }
    } catch (e) { maxToast('Connect: ' + (e.message || 'failed')); } finally { setSaving(false); }
  };

  const disconnect = async platform => {
    setDisconnecting(platform);
    try {
      await fetch(`/api/social/tokens/${platform}`, { method: 'DELETE', credentials: 'include' });
      load();
    } catch (e) { maxToast('Disconnect: ' + (e.message || 'failed')); } finally { setDisconnecting(null); }
  };

  const draft = async () => {
    if (!draftTopic.trim()) return;
    setDrafting(true);
    try {
      const r = await fetch('/api/social/draft', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: draftTopic }),
      });
      const d = await r.json();
      if (r.ok && d.draft) setPostText(d.draft);
    } catch (e) { maxToast('Draft: ' + (e.message || 'failed')); } finally { setDrafting(false); }
  };

  const uploadClips = async (files) => {
    if (!files.length) return;
    setUploadingClips(true);
    try {
      const fd = new FormData();
      files.forEach(f => fd.append('clips', f));
      const r = await fetch('/api/social/upload-clips', { method: 'POST', credentials: 'include', body: fd });
      const d = await r.json();
      if (r.ok) setUploadedClips(d);
      else alert(d.error || 'Clip upload failed');
    } catch (e) { alert(e.message); } finally { setUploadingClips(false); }
  };

  const makeVideo = async () => {
    if (!videoTopic.trim()) return;
    setMakingVideo(true);
    setVideoPreview(null);
    setVideoProgress('Writing script with Max…');
    try {
      const hasPeopleClips = videoMode === 'people' && uploadedClips?.clips?.length;
      setVideoProgress(hasPeopleClips ? 'Assembling your clips…' : 'Generating AI images & building video…');
      const body = {
        topic: videoTopic,
        brand: videoBrand.trim() || 'Brantvale',
        mode: videoMode,
        ...(hasPeopleClips ? {
          clip_paths: uploadedClips.clips,
          job_dir: uploadedClips.job_dir,
        } : {}),
      };
      const r = await fetch('/api/social/make-video', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (r.ok) { setVideoPreview(d); setVideoProgress(''); }
      else { setVideoProgress(''); alert(d.error || 'Video generation failed — check that ffmpeg is installed.'); }
    } catch (e) { setVideoProgress(''); alert(e.message); } finally { setMakingVideo(false); }
  };

  const queueVideoPost = async () => {
    if (!videoPreview) return;
    setPosting(true);
    setPostResult(null);
    try {
      const r = await fetch('/api/social/post', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: videoPreview.caption,
          video_path: videoPreview.video_path,
          platforms: targets.length ? targets : connected.map(c => c.platform),
        }),
      });
      const d = await r.json();
      setPostResult(d);
      if (d.ok) { setVideoPreview(null); setVideoTopic(''); setVideoBrand(''); setClipFiles([]); setUploadedClips(null); load(); }
    } catch (e) { setPostResult({ error: e.message }); } finally { setPosting(false); }
  };

  const approve = async (id) => {
    setApprovingId(id);
    try {
      const r = await fetch(`/api/social/approve/${id}`, { method: 'POST', credentials: 'include' });
      const d = await r.json();
      setApproveResult(prev => ({ ...prev, [id]: d }));
      load();
    } catch (e) { maxToast('Approve: ' + (e.message || 'failed')); } finally { setApprovingId(null); }
  };

  const rejectPost = async (id) => {
    setRejectingId(id);
    try {
      await fetch(`/api/social/reject/${id}`, { method: 'POST', credentials: 'include' });
      load();
    } catch (e) { maxToast('Reject: ' + (e.message || 'failed')); } finally { setRejectingId(null); }
  };

  const post = async () => {
    if (!postText.trim() || !targets.length) return;
    setPosting(true);
    setPostResult(null);
    try {
      const r = await fetch('/api/social/post', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: postText, image_url: imageUrl || undefined, platforms: targets }),
      });
      const d = await r.json();
      setPostResult(d);
      if (d.ok) { setPostText(''); setImageUrl(''); setDraftTopic(''); load(); }
    } catch (e) { setPostResult({ error: e.message }); } finally { setPosting(false); }
  };

  const S = {
    card: { background: '#fff', borderRadius: 14, padding: '14px 16px', border: '1px solid #e5e7eb', marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' },
    label: { fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 },
    input: { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none' },
    btn: (color = '#7c3aed') => ({ background: color, color: '#fff', border: 'none', borderRadius: 10, padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }),
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 60, color: '#9ca3af' }}>Loading…</div>;

  const activePlatform = PLATFORMS.find(p => p.id === connectOpen);

  return (
    <div style={{ paddingTop: 20 }}>
      <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700 }}>📣 Social Media</h2>
      <p style={{ margin: '0 0 16px', fontSize: 12, color: '#6b7280' }}>
        Write once — Max posts to every platform at the same time.
      </p>

      {/* ── Pending approval queue ── */}
      {queue.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: '#111', display: 'flex', alignItems: 'center', gap: 8 }}>
            🔔 Waiting for Your Approval
            <span style={{ background: '#ef4444', color: '#fff', borderRadius: 20, padding: '1px 9px', fontSize: 12, fontWeight: 800 }}>{queue.length}</span>
          </h3>
          {queue.map(item => {
            const pList = Array.isArray(item.platforms) ? item.platforms : JSON.parse(item.platforms || '[]');
            const result = approveResult[item.id];
            return (
              <div key={item.id} style={{ ...S.card, border: '2px solid #fbbf24', background: '#fffbeb' }}>
                {/* Video preview */}
                {item.video_path && (
                  <video
                    src={`/api/social/video/${item.video_path.split('/').slice(-2).join('/')}`}
                    controls
                    playsInline
                    style={{ width: '100%', borderRadius: 10, marginBottom: 10, maxHeight: 320, background: '#000' }}
                  />
                )}

                {/* Post text */}
                <p style={{ margin: '0 0 8px', fontSize: 13, color: '#111', lineHeight: 1.5 }}>{item.text}</p>

                {/* Platforms */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
                  {pList.map(pl => {
                    const meta = PLATFORMS.find(x => x.id === pl);
                    return (
                      <span key={pl} style={{
                        fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600,
                        background: `${meta?.color || '#7c3aed'}20`, color: meta?.color || '#7c3aed',
                      }}>
                        {meta?.emoji} {pl}
                      </span>
                    );
                  })}
                </div>

                {/* Approve result */}
                {result && (
                  <div style={{ marginBottom: 8 }}>
                    {(result.summary || []).map(s => (
                      <div key={s.platform} style={{
                        display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px',
                        borderRadius: 7, marginBottom: 3, fontSize: 11,
                        background: s.ok ? '#f0fdf4' : '#fef2f2', color: s.ok ? '#065f46' : '#b91c1c',
                      }}>
                        <span>{s.ok ? '✅' : '❌'}</span>
                        <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{s.platform}</span>
                        {s.error && <span style={{ opacity: 0.7 }}>— {s.error}</span>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Action buttons */}
                {!result && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => approve(item.id)}
                      disabled={approvingId === item.id}
                      style={{ ...S.btn('#16a34a'), flex: 1, opacity: approvingId === item.id ? 0.6 : 1 }}>
                      {approvingId === item.id ? 'Posting…' : '✅ Post it'}
                    </button>
                    <button
                      onClick={() => rejectPost(item.id)}
                      disabled={rejectingId === item.id}
                      style={{ ...S.btn('#6b7280'), flex: 1, opacity: rejectingId === item.id ? 0.6 : 1 }}>
                      {rejectingId === item.id ? 'Removing…' : '❌ Skip'}
                    </button>
                  </div>
                )}

                <p style={{ margin: '6px 0 0', fontSize: 10, color: '#9ca3af' }}>{new Date(item.created_at).toLocaleString()}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Make a video ── */}
      {connected.length > 0 && (
        <div style={{ ...S.card, border: '2px solid #7c3aed', background: '#faf5ff', marginBottom: 20 }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: '#5b21b6' }}>🎬 Make a Video</h3>
          <p style={{ margin: '0 0 10px', fontSize: 11, color: '#7c3aed' }}>
            Max writes the script, builds the video, and queues it for your approval.
          </p>

          {/* Mode toggle */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {[
              { id: 'faceless', label: '🚫👤 Faceless', desc: 'AI images only — no people' },
              { id: 'people',   label: '👥 With People', desc: 'Upload clips or AI with people' },
            ].map(m => (
              <button key={m.id} onClick={() => { setVideoMode(m.id); setClipFiles([]); setUploadedClips(null); }}
                style={{
                  flex: 1, padding: '8px 10px', borderRadius: 10, fontSize: 12, fontWeight: 700,
                  border: `2px solid ${videoMode === m.id ? '#7c3aed' : '#e5e7eb'}`,
                  background: videoMode === m.id ? '#ede9fe' : '#fff',
                  color: videoMode === m.id ? '#5b21b6' : '#6b7280', cursor: 'pointer',
                }}>
                {m.label}
                <div style={{ fontSize: 10, fontWeight: 400, marginTop: 2, color: videoMode === m.id ? '#7c3aed' : '#9ca3af' }}>{m.desc}</div>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>
              <label style={S.label}>What's the video about?</label>
              <input
                style={S.input}
                placeholder="e.g. 'Brantvale helps law firms get more clients with AI intake'"
                value={videoTopic}
                onChange={e => setVideoTopic(e.target.value)}
                disabled={makingVideo}
              />
            </div>
            <div>
              <label style={S.label}>Brand / Firm name</label>
              <input
                style={S.input}
                placeholder="Brantvale  (leave blank to use Brantvale)"
                value={videoBrand}
                onChange={e => setVideoBrand(e.target.value)}
                disabled={makingVideo}
              />
            </div>

            {/* People mode — clip upload */}
            {videoMode === 'people' && (
              <div>
                <label style={S.label}>Upload clips (optional — or Max uses AI-generated people)</label>
                <div style={{
                  border: '2px dashed #c4b5fd', borderRadius: 10, padding: 14,
                  background: '#f5f3ff', textAlign: 'center',
                }}>
                  <input
                    type="file" accept="video/*" multiple id="clip-upload"
                    style={{ display: 'none' }}
                    onChange={e => {
                      const files = Array.from(e.target.files || []);
                      setClipFiles(files);
                      setUploadedClips(null);
                      if (files.length) uploadClips(files);
                    }}
                    disabled={uploadingClips || makingVideo}
                  />
                  <label htmlFor="clip-upload" style={{ cursor: 'pointer', display: 'block' }}>
                    <div style={{ fontSize: 28, marginBottom: 4 }}>📹</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#5b21b6' }}>
                      {uploadingClips ? 'Uploading…' : 'Tap to select video clips'}
                    </div>
                    <div style={{ fontSize: 10, color: '#7c3aed', marginTop: 2 }}>
                      Add clips of your team, clients, or anyone — just not yourself!
                    </div>
                  </label>
                </div>
                {clipFiles.length > 0 && (
                  <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {clipFiles.map((f, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        background: uploadedClips ? '#f0fdf4' : '#fafafa',
                        border: `1px solid ${uploadedClips ? '#86efac' : '#e5e7eb'}`,
                        borderRadius: 8, padding: '5px 10px', fontSize: 11,
                      }}>
                        <span>{uploadedClips ? '✅' : '⏳'}</span>
                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                        <span style={{ color: '#9ca3af' }}>{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                      </div>
                    ))}
                    {uploadedClips && (
                      <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600, paddingLeft: 4 }}>
                        ✅ {uploadedClips.clips.length} clip{uploadedClips.clips.length > 1 ? 's' : ''} ready — Max will assemble them
                      </div>
                    )}
                  </div>
                )}
                {clipFiles.length === 0 && (
                  <p style={{ margin: '6px 0 0', fontSize: 10, color: '#9ca3af', textAlign: 'center' }}>
                    No clips? No problem — Max will generate professional AI visuals with people instead.
                  </p>
                )}
              </div>
            )}

            {makingVideo && (
              <div style={{
                padding: '10px 14px', background: '#ede9fe', borderRadius: 10,
                fontSize: 12, color: '#5b21b6', fontWeight: 600,
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span>
                {videoProgress || 'Generating…  (this takes ~30–60 seconds)'}
              </div>
            )}

            {!makingVideo && (
              <button
                onClick={makeVideo}
                disabled={!videoTopic.trim() || uploadingClips}
                style={{ ...S.btn('#7c3aed'), opacity: (!videoTopic.trim() || uploadingClips) ? 0.4 : 1 }}>
                🎬 {videoMode === 'faceless' ? 'Make Faceless Video' : 'Make Video'}
              </button>
            )}
          </div>

          {/* Video preview after generation */}
          {videoPreview && !makingVideo && (
            <div style={{ marginTop: 14 }}>
              <video
                src={videoPreview.video_url}
                controls
                playsInline
                autoPlay
                muted
                style={{ width: '100%', borderRadius: 10, background: '#000', maxHeight: 340 }}
              />
              <h4 style={{ margin: '10px 0 4px', fontSize: 13, fontWeight: 700 }}>{videoPreview.title}</h4>
              <p style={{ margin: '0 0 10px', fontSize: 12, color: '#374151', lineHeight: 1.5 }}>{videoPreview.caption}</p>

              {/* Platform selector */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {connected.map(c => {
                  const meta = PLATFORMS.find(p => p.id === c.platform);
                  const sel = targets.includes(c.platform);
                  return (
                    <button key={c.platform}
                      onClick={() => setTargets(t => sel ? t.filter(x => x !== c.platform) : [...t, c.platform])}
                      style={{
                        padding: '4px 11px', borderRadius: 20, fontSize: 11, fontWeight: 600, cursor: 'pointer',
                        border: `2px solid ${sel ? meta?.color || '#7c3aed' : '#e5e7eb'}`,
                        background: sel ? `${meta?.color || '#7c3aed'}15` : '#fff',
                        color: sel ? (meta?.color || '#7c3aed') : '#9ca3af',
                      }}>
                      {meta?.emoji} {meta?.label}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={queueVideoPost}
                  disabled={posting || !(targets.length || connected.length)}
                  style={{ ...S.btn('#7c3aed'), flex: 1, opacity: posting ? 0.6 : 1 }}>
                  {posting ? '⏳ Queuing…' : '🚀 Queue for Approval'}
                </button>
                <button
                  onClick={() => setVideoPreview(null)}
                  style={{ ...S.btn('#6b7280'), padding: '9px 14px' }}>
                  ✕
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Platform connection grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginBottom: 20 }}>
        {PLATFORMS.map(p => {
          const isOn = connectedIds.has(p.id);
          return (
            <div key={p.id} style={{
              borderRadius: 12, padding: '12px 14px', border: `2px solid ${isOn ? p.color : '#e5e7eb'}`,
              background: isOn ? `${p.color}10` : '#fff', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', gap: 4,
            }}
              onClick={() => isOn ? null : setConnectOpen(p.id)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 20 }}>{p.emoji}</span>
                {isOn
                  ? <span style={{ fontSize: 10, background: p.color, color: '#fff', borderRadius: 6, padding: '1px 6px', fontWeight: 700 }}>ON</span>
                  : <span style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600 }}>+ Connect</span>
                }
              </div>
              <span style={{ fontSize: 12, fontWeight: 600, color: isOn ? p.color : '#374151' }}>{p.label}</span>
              {isOn && (
                <button onClick={e => { e.stopPropagation(); disconnect(p.id); }}
                  style={{ fontSize: 10, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}>
                  {disconnecting === p.id ? 'Disconnecting…' : 'Disconnect'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Connect platform modal */}
      {connectOpen && activePlatform && (
        <div style={{ ...S.card, border: `2px solid ${activePlatform.color}`, marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
              {activePlatform.emoji} Connect {activePlatform.label}
            </h3>
            <button onClick={() => { setConnectOpen(null); setTokenForm({}); }}
              style={{ background: 'none', border: 'none', color: '#9ca3af', fontSize: 18, cursor: 'pointer' }}>✕</button>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>{activePlatform.help}</p>
          <form onSubmit={saveTokens} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activePlatform.fields.map(f => (
              <div key={f.key}>
                <label style={S.label}>{f.label}</label>
                <input
                  style={S.input}
                  type={f.secret ? 'password' : 'text'}
                  placeholder={f.placeholder}
                  required
                  value={tokenForm[f.key] || ''}
                  onChange={e => setTokenForm(v => ({ ...v, [f.key]: e.target.value }))}
                />
              </div>
            ))}
            <button type="submit" disabled={saving}
              style={{ ...S.btn(activePlatform.color), opacity: saving ? 0.6 : 1 }}>
              {saving ? 'Saving…' : `Connect ${activePlatform.label}`}
            </button>
          </form>
        </div>
      )}

      {/* Post composer — only show when at least one platform is connected */}
      {connected.length > 0 ? (
        <div style={S.card}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700 }}>✍️ Write a Post</h3>

          {/* AI draft helper */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input style={{ ...S.input, flex: 1 }}
              placeholder="Topic — e.g. 'we won a big case' or 'free consultation this week'"
              value={draftTopic} onChange={e => setDraftTopic(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && draft()}
            />
            <button onClick={draft} disabled={drafting || !draftTopic.trim()}
              style={{ ...S.btn(), padding: '9px 14px', fontSize: 12, whiteSpace: 'nowrap', opacity: (!draftTopic.trim() || drafting) ? 0.5 : 1 }}>
              {drafting ? '⏳' : '✨ Max writes it'}
            </button>
          </div>

          <textarea
            rows={4}
            style={{ ...S.input, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
            placeholder="Your post text — or let Max write it above…"
            value={postText}
            onChange={e => setPostText(e.target.value)}
          />

          <input style={{ ...S.input, marginTop: 8 }}
            placeholder="Image URL (optional — required for Instagram)"
            value={imageUrl} onChange={e => setImageUrl(e.target.value)}
          />

          {/* Platform selector */}
          <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {connected.map(c => {
              const meta = PLATFORMS.find(p => p.id === c.platform);
              const sel = targets.includes(c.platform);
              return (
                <button key={c.platform}
                  onClick={() => setTargets(t => sel ? t.filter(x => x !== c.platform) : [...t, c.platform])}
                  style={{
                    padding: '5px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    border: `2px solid ${sel ? meta?.color || '#7c3aed' : '#e5e7eb'}`,
                    background: sel ? `${meta?.color || '#7c3aed'}15` : '#fff',
                    color: sel ? (meta?.color || '#7c3aed') : '#9ca3af',
                  }}>
                  {meta?.emoji} {meta?.label}
                </button>
              );
            })}
          </div>

          <button onClick={post} disabled={posting || !postText.trim() || !targets.length}
            style={{
              ...S.btn(), marginTop: 12, width: '100%',
              opacity: (posting || !postText.trim() || !targets.length) ? 0.5 : 1,
            }}>
            {posting ? '⏳ Posting…' : `🚀 Post to ${targets.length} Platform${targets.length !== 1 ? 's' : ''}`}
          </button>

          {postResult && (
            <div style={{
              marginTop: 10, padding: '10px 14px', borderRadius: 10, fontSize: 13,
              background: postResult.ok ? '#f0fdf4' : '#fef2f2',
              color: postResult.ok ? '#065f46' : '#b91c1c',
              border: `1px solid ${postResult.ok ? '#bbf7d0' : '#fecaca'}`,
            }}>
              {postResult.message || postResult.error || (postResult.ok ? 'Queued for review.' : 'Something went wrong.')}
            </div>
          )}
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '32px 16px', color: '#9ca3af' }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>📣</div>
          <p style={{ margin: 0, fontSize: 14 }}>Connect a platform above to start posting.</p>
        </div>
      )}

      {/* Recent posts */}
      {posts.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: '#374151' }}>Recent Posts</h3>
          {posts.slice(0, 5).map(p => (
            <div key={p.id} style={{ ...S.card, padding: '10px 14px' }}>
              <p style={{ margin: '0 0 6px', fontSize: 13, color: '#111' }}>{p.text.length > 100 ? p.text.slice(0, 100) + '…' : p.text}</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(p.results || []).map(r => (
                  <span key={r.platform} style={{
                    fontSize: 10, padding: '2px 7px', borderRadius: 10, fontWeight: 600,
                    background: r.ok ? '#dcfce7' : '#fee2e2',
                    color: r.ok ? '#166534' : '#991b1b',
                  }}>
                    {PLATFORMS.find(x => x.id === r.platform)?.emoji} {r.platform} {r.ok ? '✓' : '✗'}
                  </span>
                ))}
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 10, color: '#9ca3af' }}>{new Date(p.created_at).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Connectors catalog ───────────────────────────────────────────────────────
const CONNECTOR_CATALOG = [
  { id: 'github',   name: 'GitHub',          emoji: '🐙', color: '#24292e',
    desc: 'Review PRs, triage issues, generate release notes',
    fields: [
      { key: 'token', label: 'Personal Access Token', secret: true, placeholder: 'ghp_...' },
      { key: 'repo',  label: 'Repository (owner/repo)', placeholder: 'acme/my-app' },
    ],
    help: 'github.com/settings/tokens → generate token with repo + pull_requests + issues scope',
  },
  { id: 'slack',    name: 'Slack',           emoji: '💬', color: '#4A154B',
    desc: 'Post messages, daily digests, and alerts to a Slack channel',
    fields: [{ key: 'webhook_url', label: 'Incoming Webhook URL', secret: true, placeholder: 'https://hooks.slack.com/services/...' }],
    help: 'api.slack.com/apps → create app → Incoming Webhooks → Add New Webhook to Workspace',
  },
  { id: 'notion',   name: 'Notion',          emoji: '📝', color: '#333',
    desc: 'Log cases, notes, and data to a Notion database',
    fields: [
      { key: 'api_key',    label: 'Integration Token', secret: true, placeholder: 'secret_...' },
      { key: 'database_id',label: 'Database ID', placeholder: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' },
    ],
    help: 'notion.so/my-integrations → create integration, then share your database with it',
  },
  { id: 'gmail',    name: 'Gmail',           emoji: '📧', color: '#EA4335',
    desc: 'Send automated emails and follow-ups',
    fields: [
      { key: 'email',        label: 'Gmail address', placeholder: 'you@gmail.com' },
      { key: 'app_password', label: 'App Password', secret: true, placeholder: 'xxxx xxxx xxxx xxxx' },
    ],
    help: 'Enable 2-Step Verification → myaccount.google.com/apppasswords → create App Password',
  },
  { id: 'zapier',   name: 'Zapier',          emoji: '⚡', color: '#FF4A00',
    desc: 'Trigger any Zapier automation from Max',
    fields: [{ key: 'webhook_url', label: 'Webhook URL', placeholder: 'https://hooks.zapier.com/hooks/catch/...' }],
    help: 'zapier.com → New Zap → Trigger: Webhooks by Zapier → Catch Hook → copy URL',
  },
  { id: 'airtable', name: 'Airtable',        emoji: '📊', color: '#18BFFF',
    desc: 'Log leads, cases, and contacts to a spreadsheet',
    fields: [
      { key: 'api_key',    label: 'Personal Access Token', secret: true, placeholder: 'pat...' },
      { key: 'base_id',    label: 'Base ID', placeholder: 'appXXXXXXXXXXXXXX' },
      { key: 'table_name', label: 'Table Name', placeholder: 'Leads' },
    ],
    help: 'airtable.com/create/tokens → create token with data.records:write scope',
  },
  { id: 'calendar', name: 'Google Calendar', emoji: '📅', color: '#1976D2',
    desc: 'Create appointments and deadline reminders automatically',
    fields: [{ key: 'calendar_id', label: 'Calendar ID', placeholder: 'primary or email@gmail.com' }],
    help: 'Google Calendar settings → Integrate calendar → Calendar ID',
  },
];

const AUTOMATION_TEMPLATES = [
  { id: 'github_pr_review',    emoji: '🔍', name: 'Claude reviews PRs',       desc: 'When a PR is opened, Claude posts a code review comment', trigger_service: 'github', trigger_event: 'pull_request_opened', action_service: 'github', action_type: 'post_pr_review',     requires: ['github'],           configFields: [] },
  { id: 'github_issue_triage', emoji: '🏷️', name: 'Claude triages issues',    desc: 'When an issue is created, Claude analyzes it and suggests next steps', trigger_service: 'github', trigger_event: 'issues_opened', action_service: 'github', action_type: 'post_issue_comment', requires: ['github'],           configFields: [] },
  { id: 'github_release_notes',emoji: '📦', name: 'Auto release notes',       desc: 'When a tag is pushed, Claude writes release notes from commits', trigger_service: 'github', trigger_event: 'tag_pushed', action_service: 'github', action_type: 'create_release',    requires: ['github'],           configFields: [] },
  { id: 'slack_alert',         emoji: '🔔', name: 'Slack alert on event',     desc: 'Post a Slack message when a GitHub event happens', trigger_service: 'github', trigger_event: 'pull_request_opened', action_service: 'slack', action_type: 'post_slack_message', requires: ['github', 'slack'],  configFields: [{ key: 'message_template', label: 'Message', placeholder: 'New PR opened on GitHub' }] },
  { id: 'zapier_on_issue',     emoji: '⚡', name: 'Zapier on new issue',      desc: 'Trigger a Zapier automation when a GitHub issue is opened', trigger_service: 'github', trigger_event: 'issues_opened', action_service: 'zapier', action_type: 'zapier_trigger',     requires: ['github', 'zapier'], configFields: [] },
];

// ── ConnectorsTab ─────────────────────────────────────────────────────────────
function ConnectorsTab() {
  const [connected, setConnected]   = useState([]);
  const [automations, setAutomations] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [connectOpen, setConnectOpen] = useState(null); // connector id
  const [tokenForm, setTokenForm]   = useState({});
  const [saving, setSaving]         = useState(false);
  const [disconnecting, setDisconnecting] = useState(null);
  const [addAutoOpen, setAddAutoOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [autoConfig, setAutoConfig] = useState({});
  const [savingAuto, setSavingAuto] = useState(false);
  const [deletingAuto, setDeletingAuto] = useState(null);
  const [runningAuto, setRunningAuto] = useState(null);
  const [runResult, setRunResult]   = useState({});
  const [webhookUrl, setWebhookUrl] = useState('');
  const [togglingAuto, setTogglingAuto] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [cr, ar] = await Promise.all([
        fetch('/api/connectors', { credentials: 'include' }),
        fetch('/api/automations', { credentials: 'include' }),
      ]);
      if (cr.ok) { const d = await cr.json(); setConnected(d.connectors || []); }
      if (ar.ok) { const d = await ar.json(); setAutomations(d.automations || []); }
    } catch (e) { maxToast('Connectors: ' + (e.message || 'failed to load')); } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    fetch('/api/connectors/github/webhook-url', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.url) setWebhookUrl(d.url); })
      .catch(e => { maxToast('Webhook URL: ' + (e.message || 'failed')); });
  }, []);

  const connectedIds = new Set(connected.map(c => c.service));

  const saveConnector = async e => {
    e.preventDefault();
    if (!connectOpen) return;
    setSaving(true);
    try {
      const r = await fetch('/api/connectors', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service: connectOpen, config: tokenForm }),
      });
      if (r.ok) { setConnectOpen(null); setTokenForm({}); load(); }
    } catch (e) { maxToast('Save connector: ' + (e.message || 'failed')); } finally { setSaving(false); }
  };

  const disconnect = async service => {
    setDisconnecting(service);
    try {
      await fetch(`/api/connectors/${service}`, { method: 'DELETE', credentials: 'include' });
      load();
    } catch (e) { maxToast('Disconnect: ' + (e.message || 'failed')); } finally { setDisconnecting(null); }
  };

  const saveAutomation = async () => {
    if (!selectedTemplate) return;
    setSavingAuto(true);
    try {
      const tmpl = AUTOMATION_TEMPLATES.find(t => t.id === selectedTemplate);
      const r = await fetch('/api/automations', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: tmpl.name,
          template_id: tmpl.id,
          trigger_service: tmpl.trigger_service,
          trigger_event: tmpl.trigger_event,
          action_service: tmpl.action_service,
          action_type: tmpl.action_type,
          config: autoConfig,
        }),
      });
      if (r.ok) { setAddAutoOpen(false); setSelectedTemplate(null); setAutoConfig({}); load(); }
    } catch (e) { maxToast('Save automation: ' + (e.message || 'failed')); } finally { setSavingAuto(false); }
  };

  const deleteAuto = async id => {
    setDeletingAuto(id);
    try {
      await fetch(`/api/automations/${id}`, { method: 'DELETE', credentials: 'include' });
      load();
    } catch (e) { maxToast('Delete automation: ' + (e.message || 'failed')); } finally { setDeletingAuto(null); }
  };

  const toggleAuto = async (id, enabled) => {
    setTogglingAuto(id);
    try {
      await fetch(`/api/automations/${id}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      load();
    } catch (e) { maxToast('Toggle automation: ' + (e.message || 'failed')); } finally { setTogglingAuto(null); }
  };

  const runAuto = async id => {
    setRunningAuto(id);
    setRunResult(v => ({ ...v, [id]: null }));
    try {
      const r = await fetch(`/api/automations/${id}/run`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: {} }),
      });
      const d = await r.json();
      setRunResult(v => ({ ...v, [id]: d }));
    } catch (e) { setRunResult(v => ({ ...v, [id]: { error: e.message } })); } finally { setRunningAuto(null); }
  };

  const S = {
    card: { background: '#fff', borderRadius: 14, padding: '14px 16px', border: '1px solid #e5e7eb', marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' },
    label: { fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 4 },
    input: { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 14, outline: 'none', boxSizing: 'border-box' },
    btn: (color = '#7c3aed') => ({ background: color, color: '#fff', border: 'none', borderRadius: 10, padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }),
  };

  const activeCatalog = connectOpen ? CONNECTOR_CATALOG.find(c => c.id === connectOpen) : null;
  const availableTemplates = AUTOMATION_TEMPLATES.filter(t => t.requires.every(r => connectedIds.has(r)));

  if (loading) return <div style={{ textAlign: 'center', padding: 60, color: '#9ca3af' }}>Loading…</div>;

  return (
    <div style={{ paddingTop: 20 }}>
      <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700 }}>🔌 Connectors</h2>
      <p style={{ margin: '0 0 16px', fontSize: 12, color: '#6b7280' }}>
        Link apps together — Max acts as the brain in the middle.
      </p>

      {/* Service grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px,1fr))', gap: 8, marginBottom: 20 }}>
        {CONNECTOR_CATALOG.map(c => {
          const isOn = connectedIds.has(c.id);
          return (
            <div key={c.id} onClick={() => isOn ? null : setConnectOpen(c.id)}
              style={{ borderRadius: 12, padding: '12px 14px', cursor: isOn ? 'default' : 'pointer',
                border: `2px solid ${isOn ? c.color : '#e5e7eb'}`, background: isOn ? `${c.color}12` : '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 22 }}>{c.emoji}</span>
                {isOn
                  ? <span style={{ fontSize: 10, background: c.color, color: '#fff', borderRadius: 6, padding: '1px 6px', fontWeight: 700 }}>ON</span>
                  : <span style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600 }}>+ Connect</span>}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: isOn ? c.color : '#374151' }}>{c.name}</div>
              {isOn && (
                <button onClick={e => { e.stopPropagation(); disconnect(c.id); }}
                  style={{ fontSize: 10, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginTop: 4 }}>
                  {disconnecting === c.id ? 'Removing…' : 'Disconnect'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Connect modal */}
      {connectOpen && activeCatalog && (
        <div style={{ ...S.card, border: `2px solid ${activeCatalog.color}`, marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{activeCatalog.emoji} Connect {activeCatalog.name}</h3>
            <button onClick={() => { setConnectOpen(null); setTokenForm({}); }} style={{ background: 'none', border: 'none', fontSize: 18, color: '#9ca3af', cursor: 'pointer' }}>✕</button>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>{activeCatalog.help}</p>
          <form onSubmit={saveConnector} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activeCatalog.fields.map(f => (
              <div key={f.key}>
                <label style={S.label}>{f.label}</label>
                <input style={S.input} type={f.secret ? 'password' : 'text'} placeholder={f.placeholder} required
                  value={tokenForm[f.key] || ''} onChange={e => setTokenForm(v => ({ ...v, [f.key]: e.target.value }))} />
              </div>
            ))}
            <button type="submit" disabled={saving} style={{ ...S.btn(activeCatalog.color), opacity: saving ? 0.6 : 1 }}>
              {saving ? 'Saving…' : `Connect ${activeCatalog.name}`}
            </button>
          </form>
          {/* GitHub webhook URL */}
          {connectOpen === 'github' && webhookUrl && (
            <div style={{ marginTop: 12, padding: '10px 12px', background: '#f3f4f6', borderRadius: 10, fontSize: 11, color: '#374151' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>📡 Your GitHub Webhook URL</div>
              <div style={{ wordBreak: 'break-all', fontFamily: 'monospace', fontSize: 10, color: '#6b7280', marginBottom: 6 }}>{webhookUrl}</div>
              <div style={{ color: '#6b7280' }}>Add this in your GitHub repo → Settings → Webhooks → Add webhook (Content type: application/json)</div>
            </div>
          )}
        </div>
      )}

      {/* Automations section */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>⚡ Automations</h3>
          {connectedIds.size > 0 && (
            <button onClick={() => setAddAutoOpen(v => !v)} style={{ ...S.btn(), padding: '6px 12px', fontSize: 12 }}>
              + Add
            </button>
          )}
        </div>

        {/* Add automation panel */}
        {addAutoOpen && (
          <div style={{ ...S.card, border: '2px solid #7c3aed', background: '#faf5ff', marginBottom: 12 }}>
            <h4 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>Choose an automation</h4>
            {availableTemplates.length === 0 ? (
              <p style={{ fontSize: 13, color: '#6b7280', margin: 0 }}>
                Connect more services above to unlock automation templates.<br />
                For example: connect GitHub to get PR reviews and issue triage.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                {availableTemplates.map(t => (
                  <label key={t.id} style={{
                    display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px',
                    borderRadius: 10, cursor: 'pointer',
                    border: `2px solid ${selectedTemplate === t.id ? '#7c3aed' : '#e5e7eb'}`,
                    background: selectedTemplate === t.id ? '#f5f3ff' : '#fff',
                  }}>
                    <input type="radio" name="template" value={t.id} checked={selectedTemplate === t.id}
                      onChange={() => { setSelectedTemplate(t.id); setAutoConfig({}); }} style={{ marginTop: 2 }} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{t.emoji} {t.name}</div>
                      <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{t.desc}</div>
                      <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                        {t.trigger_service} → {t.action_service}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
            {/* Extra config fields for the selected template */}
            {selectedTemplate && (() => {
              const tmpl = AUTOMATION_TEMPLATES.find(t => t.id === selectedTemplate);
              const needsRepo = ['github'].includes(tmpl?.trigger_service) && !tokenForm.repo;
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {tmpl?.configFields?.map(f => (
                    <div key={f.key}>
                      <label style={S.label}>{f.label}</label>
                      <input style={S.input} placeholder={f.placeholder}
                        value={autoConfig[f.key] || ''} onChange={e => setAutoConfig(v => ({ ...v, [f.key]: e.target.value }))} />
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={saveAutomation} disabled={savingAuto || !selectedTemplate}
                      style={{ ...S.btn(), flex: 1, opacity: (!selectedTemplate || savingAuto) ? 0.5 : 1 }}>
                      {savingAuto ? 'Saving…' : 'Add Automation'}
                    </button>
                    <button onClick={() => { setAddAutoOpen(false); setSelectedTemplate(null); setAutoConfig({}); }}
                      style={{ ...S.btn('#6b7280'), padding: '9px 14px' }}>Cancel</button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Active automations list */}
        {automations.length === 0 ? (
          connectedIds.size === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 0', color: '#9ca3af', fontSize: 13 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🔌</div>
              Connect a service above to start building automations.
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '28px 0', color: '#9ca3af', fontSize: 13 }}>
              No automations yet. Click <strong>+ Add</strong> to create one.
            </div>
          )
        ) : (
          automations.map(a => {
            const result = runResult[a.id];
            return (
              <div key={a.id} style={{ ...S.card, opacity: a.enabled ? 1 : 0.6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      {AUTOMATION_TEMPLATES.find(t => t.id === a.template_id)?.emoji || '⚡'} {a.name}
                    </div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                      {a.trigger_service} → {a.action_service} · {a.run_count} run{a.run_count !== 1 ? 's' : ''}
                    </div>
                    {a.last_run_at && (
                      <div style={{ fontSize: 11, color: a.last_run_status === 'error' ? '#dc2626' : '#16a34a', marginTop: 2 }}>
                        {a.last_run_status === 'error' ? '❌' : '✅'} {a.last_run_note?.slice(0, 80) || a.last_run_status} · {new Date(a.last_run_at).toLocaleString()}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 8 }}>
                    <button onClick={() => toggleAuto(a.id, !a.enabled)} disabled={togglingAuto === a.id}
                      style={{ fontSize: 11, padding: '4px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 700,
                        background: a.enabled ? '#dcfce7' : '#f3f4f6', color: a.enabled ? '#166534' : '#6b7280' }}>
                      {a.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button onClick={() => runAuto(a.id)} disabled={runningAuto === a.id}
                      style={{ fontSize: 11, padding: '4px 10px', borderRadius: 8, border: 'none', cursor: 'pointer',
                        background: '#ede9fe', color: '#5b21b6', fontWeight: 700 }}>
                      {runningAuto === a.id ? '⏳' : '▶ Run'}
                    </button>
                    <button onClick={() => deleteAuto(a.id)} disabled={deletingAuto === a.id}
                      style={{ fontSize: 11, padding: '4px 10px', borderRadius: 8, border: 'none', cursor: 'pointer',
                        background: '#fee2e2', color: '#991b1b', fontWeight: 700 }}>
                      {deletingAuto === a.id ? '…' : '✕'}
                    </button>
                  </div>
                </div>
                {result && (
                  <div style={{ marginTop: 8, padding: '6px 10px', borderRadius: 8, fontSize: 12,
                    background: result.ok ? '#f0fdf4' : '#fef2f2', color: result.ok ? '#065f46' : '#b91c1c' }}>
                    {result.ok ? `✅ ${result.note}` : `❌ ${result.error}`}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* GitHub webhook setup callout when GitHub is connected */}
      {connectedIds.has('github') && webhookUrl && (
        <div style={{ ...S.card, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>📡 GitHub Webhook Setup</div>
          <p style={{ margin: '0 0 8px', fontSize: 12, color: '#374151' }}>
            Add this URL as a webhook in each GitHub repo you want Max to watch.
            Go to the repo → Settings → Webhooks → Add webhook.
          </p>
          <div style={{ fontFamily: 'monospace', fontSize: 11, background: '#fff', padding: '6px 10px', borderRadius: 8,
            border: '1px solid #d1fae5', wordBreak: 'break-all', color: '#065f46', marginBottom: 8 }}>
            {webhookUrl}
          </div>
          <button onClick={() => navigator.clipboard.writeText(webhookUrl).catch(()=>{})}
            style={{ ...S.btn('#16a34a'), fontSize: 12, padding: '6px 14px' }}>
            Copy URL
          </button>
        </div>
      )}
    </div>
  );
}

// ── DiagnosticsTab ────────────────────────────────────────────────────────────
function DiagnosticsTab() {
  const [running, setRunning]     = useState(false);
  const [result, setResult]       = useState(null);
  const [error, setError]         = useState(null);
  const [fixing, setFixing]       = useState({});
  const [fixDone, setFixDone]     = useState({});

  const collectDeviceInfo = async () => {
    const info = {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      online: navigator.onLine,
      cookiesEnabled: navigator.cookieEnabled,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory,
      screen: {
        width: screen.width, height: screen.height,
        colorDepth: screen.colorDepth, pixelRatio: window.devicePixelRatio,
        orientation: screen.orientation?.type,
      },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      connection: navigator.connection ? {
        effectiveType: navigator.connection.effectiveType,
        downlink: navigator.connection.downlink,
        rtt: navigator.connection.rtt,
        saveData: navigator.connection.saveData,
      } : null,
      memory: (typeof performance !== 'undefined' && performance.memory) ? {
        usedJSHeapMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
        totalJSHeapMB: Math.round(performance.memory.totalJSHeapSize / 1048576),
        limitMB: Math.round(performance.memory.jsHeapSizeLimit / 1048576),
      } : null,
      loadTimeMs: (typeof performance !== 'undefined' && performance.timing)
        ? performance.timing.loadEventEnd - performance.timing.navigationStart : null,
      capabilities: {
        serviceWorker: 'serviceWorker' in navigator,
        webGL: !!document.createElement('canvas').getContext('webgl'),
        webGL2: !!document.createElement('canvas').getContext('webgl2'),
        notifications: 'Notification' in window,
        notificationPermission: window.Notification?.permission,
        geolocation: 'geolocation' in navigator,
        bluetooth: 'bluetooth' in navigator,
        usb: 'usb' in navigator,
        indexedDB: 'indexedDB' in window,
        pwa: window.matchMedia('(display-mode: standalone)').matches,
        touchScreen: 'ontouchstart' in window,
      },
      pwa: {
        installed: window.matchMedia('(display-mode: standalone)').matches,
        serviceWorkerActive: false,
      },
    };

    // Battery
    try {
      const bat = await navigator.getBattery?.();
      if (bat) info.battery = { level: Math.round(bat.level * 100), charging: bat.charging, chargingTime: bat.chargingTime };
    } catch {}

    // Storage
    try {
      const est = await navigator.storage?.estimate();
      if (est) info.storage = { usedMB: Math.round(est.usage / 1048576), quotaMB: Math.round(est.quota / 1048576), usedPercent: Math.round((est.usage / est.quota) * 100) };
    } catch {}

    // Service worker
    try {
      const regs = await navigator.serviceWorker?.getRegistrations();
      info.pwa.serviceWorkerActive = (regs?.length || 0) > 0;
      info.pwa.swCount = regs?.length || 0;
    } catch {}

    // GPU info via WebGL
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      if (gl) {
        const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbgInfo) {
          info.gpu = { renderer: gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL), vendor: gl.getParameter(dbgInfo.UNMASKED_VENDOR_WEBGL) };
        }
      }
    } catch {}

    return info;
  };

  const runDiagnostics = async () => {
    setRunning(true);
    setResult(null);
    setError(null);
    setFixDone({});
    try {
      const device_info = await collectDeviceInfo();
      const r = await fetch('/api/diagnostics/analyze', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_info }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Analysis failed');
      setResult(d);
    } catch (e) { setError(e.message); } finally { setRunning(false); }
  };

  const applyBrowserFix = async (fixId, label) => {
    setFixing(v => ({ ...v, [fixId]: true }));
    try {
      switch (fixId) {
        case 'clear_cache':
          localStorage.clear();
          sessionStorage.clear();
          break;
        case 'clear_sw':
          const regs = await navigator.serviceWorker?.getRegistrations() || [];
          await Promise.all(regs.map(r => r.unregister()));
          const keys = await caches?.keys() || [];
          await Promise.all(keys.map(k => caches.delete(k)));
          break;
        case 'reload':
          window.location.reload(true);
          return;
        case 'request_notifications':
          await Notification.requestPermission();
          break;
        case 'request_camera':
          await navigator.mediaDevices?.getUserMedia({ video: true });
          break;
        default:
          break;
      }
      setFixDone(v => ({ ...v, [fixId]: true }));
    } catch (e) { alert(`Could not apply fix: ${e.message}`); }
    setFixing(v => ({ ...v, [fixId]: false }));
  };

  const severityColor = s => s === 'critical' ? '#dc2626' : s === 'warning' ? '#d97706' : '#2563eb';
  const severityBg    = s => s === 'critical' ? '#fef2f2' : s === 'warning' ? '#fffbeb' : '#eff6ff';
  const severityBorder= s => s === 'critical' ? '#fecaca' : s === 'warning' ? '#fde68a' : '#bfdbfe';
  const scoreColor    = n => n >= 80 ? '#16a34a' : n >= 60 ? '#d97706' : '#dc2626';

  return (
    <div style={{ paddingTop: 20 }}>
      <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700 }}>🔬 Diagnose Device</h2>
      <p style={{ margin: '0 0 20px', fontSize: 12, color: '#6b7280' }}>
        Max scans your current device, finds problems, and fixes what it can right here.
      </p>

      <button onClick={runDiagnostics} disabled={running} style={{
        width: '100%', padding: '14px 0', borderRadius: 14, border: 'none',
        background: running ? '#8b5cf6' : '#7c3aed', color: '#fff',
        fontSize: 16, fontWeight: 800, cursor: running ? 'default' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        opacity: running ? 0.8 : 1, marginBottom: 20,
      }}>
        {running ? (
          <>
            <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span>
            Scanning device…
          </>
        ) : result ? '🔄 Scan Again' : '🔬 Scan This Device'}
      </button>

      {error && (
        <div style={{ padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, color: '#b91c1c', fontSize: 13, marginBottom: 16 }}>
          ❌ {error}
        </div>
      )}

      {result && (
        <div>
          {/* Health score card */}
          <div style={{
            background: '#fff', borderRadius: 16, padding: '20px 20px', marginBottom: 16,
            border: '1px solid #e5e7eb', boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
            display: 'flex', alignItems: 'center', gap: 20,
          }}>
            <div style={{ textAlign: 'center', minWidth: 72 }}>
              <div style={{ fontSize: 40, fontWeight: 900, color: scoreColor(result.health_score), lineHeight: 1 }}>
                {result.health_score}
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: scoreColor(result.health_score), marginTop: 2 }}>
                {result.health_label}
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{result.device_type}</div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>{result.os} · {result.browser}</div>
              <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.5 }}>{result.summary}</div>
            </div>
          </div>

          {/* Strengths */}
          {result.strengths?.length > 0 && (
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: '12px 16px', marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#166534', marginBottom: 6 }}>✅ Looking good</div>
              {result.strengths.map((s, i) => (
                <div key={i} style={{ fontSize: 12, color: '#166534', marginBottom: 3 }}>• {s}</div>
              ))}
            </div>
          )}

          {/* Issues */}
          {result.issues?.length > 0 && (
            <div>
              <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700 }}>
                {result.issues.length === 0 ? 'No issues found' : `${result.issues.length} issue${result.issues.length !== 1 ? 's' : ''} found`}
              </h3>
              {result.issues.map((issue, i) => (
                <div key={i} style={{
                  background: severityBg(issue.severity),
                  border: `1px solid ${severityBorder(issue.severity)}`,
                  borderRadius: 12, padding: '12px 14px', marginBottom: 10,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 6,
                      background: severityColor(issue.severity), color: '#fff', textTransform: 'uppercase' }}>
                      {issue.severity}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: 14, color: '#111' }}>{issue.title}</span>
                  </div>
                  <p style={{ margin: '0 0 6px', fontSize: 13, color: '#374151', lineHeight: 1.5 }}>{issue.description}</p>
                  <div style={{ fontSize: 12, color: '#6b7280', marginBottom: issue.browser_fix ? 8 : 0 }}>
                    💡 {issue.fix}
                  </div>
                  {issue.browser_fix && !fixDone[issue.browser_fix] && (
                    <button
                      onClick={() => applyBrowserFix(issue.browser_fix, issue.title)}
                      disabled={fixing[issue.browser_fix]}
                      style={{
                        marginTop: 4, fontSize: 12, fontWeight: 700, padding: '6px 14px', borderRadius: 8,
                        border: 'none', cursor: 'pointer',
                        background: severityColor(issue.severity), color: '#fff',
                        opacity: fixing[issue.browser_fix] ? 0.6 : 1,
                      }}>
                      {fixing[issue.browser_fix] ? 'Fixing…' : '🔧 Fix it now'}
                    </button>
                  )}
                  {fixDone[issue.browser_fix] && (
                    <div style={{ marginTop: 4, fontSize: 12, color: '#16a34a', fontWeight: 600 }}>✅ Fixed!</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {result.issues?.length === 0 && (
            <div style={{ textAlign: 'center', padding: '28px 0', color: '#16a34a', fontSize: 14, fontWeight: 700 }}>
              🎉 No issues found — device looks healthy!
            </div>
          )}
        </div>
      )}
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
    } catch (e) { maxToast('Fleet: ' + (e.message || 'failed to load')); } finally { setLoading(false); }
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
    }).catch(e => { maxToast('Config: ' + (e.message || 'failed')); });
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

// ── TradeTab — MAX AI Trading ─────────────────────────────────────────────────
function TradeTab() {
  const RISK_LEVELS = ['conservative', 'moderate', 'aggressive'];
  const STRATEGIES  = [
    { id: 'balanced',     label: 'Balanced',     desc: 'Mix of growth & stability' },
    { id: 'growth',       label: 'Growth',        desc: 'High-growth tech stocks' },
    { id: 'conservative', label: 'Conservative',  desc: 'Blue chips & ETFs only' },
    { id: 'dividend',     label: 'Dividend',      desc: 'Income-generating holdings' },
  ];

  const [cfg, setCfg]             = useState({ alpaca_key: '', alpaca_secret: '', alpaca_paper: true, budget: 1000, risk_level: 'moderate', strategy: 'balanced', active: false });
  const [hasKeys, setHasKeys]     = useState(false);
  const [savingCfg, setSavingCfg] = useState(false);
  const [cfgMsg, setCfgMsg]       = useState('');
  const [portfolio, setPortfolio] = useState(null);
  const [history, setHistory]     = useState([]);
  const [section, setSection]     = useState('overview'); // 'overview' | 'analyze' | 'config'

  // Analyze state
  const [symbol, setSymbol]       = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis]   = useState(null);
  const [executing, setExecuting] = useState(false);
  const [execResult, setExecResult] = useState(null);

  const load = async () => {
    try {
      const [cfgR, portR, histR] = await Promise.all([
        fetch('/api/trade/config',    { credentials: 'include' }),
        fetch('/api/trade/portfolio', { credentials: 'include' }),
        fetch('/api/trade/history',   { credentials: 'include' }),
      ]);
      if (cfgR.ok)  { const d = await cfgR.json();  setCfg(c => ({ ...c, ...d.config, alpaca_key: '', alpaca_secret: '' })); setHasKeys(!!d.config?.has_keys); }
      if (portR.ok) { const d = await portR.json();  setPortfolio(d); }
      if (histR.ok) { const d = await histR.json();  setHistory(d.trades || []); }
    } catch (e) { maxToast('Trade: ' + (e.message || 'failed to load')); }
  };

  useState(() => { load(); }, []);

  const saveCfg = async () => {
    setSavingCfg(true); setCfgMsg('');
    try {
      const r = await fetch('/api/trade/config', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      const d = await r.json();
      setCfgMsg(r.ok ? 'Settings saved!' : d.error || 'Save failed');
      if (r.ok) { setHasKeys(true); await load(); }
    } catch { setCfgMsg('Network error'); }
    setSavingCfg(false);
    setTimeout(() => setCfgMsg(''), 3000);
  };

  const runAnalysis = async (exec = false) => {
    if (!symbol.trim()) return;
    if (exec) { setExecuting(true); } else { setAnalyzing(true); setAnalysis(null); }
    try {
      const r = await fetch('/api/trade/analyze', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol: symbol.trim().toUpperCase(), execute: exec }),
      });
      const d = await r.json();
      if (r.ok) {
        setAnalysis(d.analysis);
        if (exec && d.order) { setExecResult(d.order); await load(); }
      } else { setAnalysis({ rationale: d.error || 'Analysis failed' }); }
    } catch (e) { setAnalysis({ rationale: e.message }); }
    setAnalyzing(false); setExecuting(false);
  };

  const recColor = r => r === 'buy' ? '#16a34a' : r === 'sell' ? '#dc2626' : '#9ca3af';
  const pnlColor = v => parseFloat(v) >= 0 ? '#16a34a' : '#dc2626';
  const fmtMoney = v => v != null ? '$' + parseFloat(v).toFixed(2) : '—';

  const account = portfolio?.account;
  const positions = portfolio?.positions || [];

  const navBtn = (id, label) => (
    <button key={id} onClick={() => setSection(id)}
      style={{ padding: '8px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
        background: section === id ? '#7c3aed' : '#f3f4f6', color: section === id ? '#fff' : '#374151' }}>
      {label}
    </button>
  );

  return (
    <div style={{ paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Hero */}
      <div style={{ background: 'linear-gradient(135deg,#0f172a,#1e1b4b)', borderRadius: 16, padding: '20px 22px', color: '#fff' }}>
        <div style={{ fontSize: 28, marginBottom: 6 }}>📈</div>
        <div style={{ fontWeight: 800, fontSize: 18 }}>MAX Trader</div>
        <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
          Give MAX your Alpaca account and let AI analyze markets, pick positions, and execute trades for you.
        </div>
        {!hasKeys && (
          <button onClick={() => setSection('config')}
            style={{ marginTop: 12, background: '#7c3aed', border: 'none', color: '#fff', borderRadius: 8, padding: '8px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            Connect Alpaca →
          </button>
        )}
        {cfg.alpaca_paper && hasKeys && (
          <div style={{ marginTop: 10, fontSize: 11, color: '#f59e0b', fontWeight: 600, background: 'rgba(245,158,11,0.15)', borderRadius: 6, padding: '4px 10px', display: 'inline-block' }}>
            📋 PAPER TRADING — practice mode, no real money
          </div>
        )}
      </div>

      {/* Nav */}
      <div style={{ display: 'flex', gap: 8 }}>
        {navBtn('overview', '📊 Portfolio')}
        {navBtn('analyze',  '🤖 Analyze')}
        {navBtn('config',   '⚙️ Settings')}
      </div>

      {/* ── Overview ── */}
      {section === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {portfolio?.no_keys ? (
            <div style={{ background: '#fff', borderRadius: 14, padding: 20, textAlign: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
              <div style={{ fontSize: 40, marginBottom: 8 }}>🔑</div>
              <div style={{ fontWeight: 700, color: '#374151', marginBottom: 4 }}>No Alpaca Keys Set</div>
              <div style={{ fontSize: 13, color: '#9ca3af' }}>Connect your Alpaca account in Settings to see live portfolio data.</div>
            </div>
          ) : account ? (
            <>
              {/* Account summary */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { label: 'Portfolio Value', value: fmtMoney(account.portfolio_value) },
                  { label: 'Buying Power',    value: fmtMoney(account.buying_power) },
                  { label: 'Cash',            value: fmtMoney(account.cash) },
                  { label: 'Today\'s P&L',   value: fmtMoney(account.equity - account.last_equity), colored: true },
                ].map(({ label, value, colored }) => (
                  <div key={label} style={{ background: '#fff', borderRadius: 12, padding: '14px 16px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
                    <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
                    <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4, color: colored ? pnlColor(account.equity - account.last_equity) : '#111' }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Positions */}
              {positions.length > 0 && (
                <div style={{ background: '#fff', borderRadius: 14, padding: '16px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Open Positions</div>
                  {positions.map(p => (
                    <div key={p.symbol} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f3f4f6' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{p.symbol}</div>
                        <div style={{ fontSize: 12, color: '#9ca3af' }}>{p.qty} shares @ {fmtMoney(p.avg_entry_price)}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{fmtMoney(p.market_value)}</div>
                        <div style={{ fontSize: 12, color: pnlColor(p.unrealized_pl), fontWeight: 600 }}>
                          {parseFloat(p.unrealized_pl) >= 0 ? '+' : ''}{fmtMoney(p.unrealized_pl)} ({parseFloat(p.unrealized_plpc * 100).toFixed(2)}%)
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {positions.length === 0 && (
                <div style={{ background: '#fff', borderRadius: 12, padding: 16, textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
                  No open positions yet. Use Analyze to find trades.
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 20, color: '#9ca3af', fontSize: 13 }}>Loading portfolio…</div>
          )}

          {/* Trade history */}
          {history.length > 0 && (
            <div style={{ background: '#fff', borderRadius: 14, padding: '16px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Recent Trades</div>
              {history.slice(0, 10).map(t => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6', fontSize: 13 }}>
                  <div>
                    <span style={{ fontWeight: 700 }}>{t.symbol}</span>
                    <span style={{ marginLeft: 8, color: recColor(t.side), fontWeight: 600, textTransform: 'uppercase', fontSize: 11 }}>{t.side}</span>
                    <span style={{ marginLeft: 6, color: '#9ca3af' }}>×{t.qty}</span>
                  </div>
                  <div style={{ color: '#9ca3af' }}>{new Date(t.executed_at).toLocaleDateString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Analyze ── */}
      {section === 'analyze' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: 18, boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>AI Market Analysis</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())} placeholder="AAPL, TSLA, SPY…"
                style={{ flex: 1, padding: '10px 14px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 15, fontWeight: 700, letterSpacing: 1 }}
                onKeyDown={e => e.key === 'Enter' && runAnalysis(false)}
              />
              <button onClick={() => runAnalysis(false)} disabled={analyzing || !symbol.trim()}
                style={{ padding: '10px 18px', background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, cursor: 'pointer', opacity: analyzing ? 0.7 : 1 }}>
                {analyzing ? '…' : 'Analyze'}
              </button>
            </div>
            <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 8 }}>Enter any stock or ETF ticker. MAX will analyze and give a buy/sell/hold recommendation.</p>
          </div>

          {analysis && (
            <div style={{ background: '#fff', borderRadius: 14, padding: 18, boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
              {analysis.recommendation && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                    <div style={{ background: recColor(analysis.recommendation), color: '#fff', borderRadius: 10, padding: '8px 18px', fontWeight: 900, fontSize: 18, textTransform: 'uppercase', letterSpacing: 1 }}>
                      {analysis.recommendation}
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 22 }}>{symbol}</div>
                      <div style={{ fontSize: 12, color: '#9ca3af' }}>Confidence: {analysis.confidence}%</div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                    <div style={{ background: '#f9fafb', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600 }}>Suggested Qty</div>
                      <div style={{ fontWeight: 800, fontSize: 18 }}>{analysis.qty || '—'} shares</div>
                    </div>
                    <div style={{ background: '#f9fafb', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600 }}>Price Target</div>
                      <div style={{ fontWeight: 800, fontSize: 18 }}>{fmtMoney(analysis.price_target)}</div>
                    </div>
                    <div style={{ background: '#f9fafb', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600 }}>Stop Loss</div>
                      <div style={{ fontWeight: 800, fontSize: 18, color: '#dc2626' }}>{fmtMoney(analysis.stop_loss)}</div>
                    </div>
                    <div style={{ background: '#f9fafb', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600 }}>Mode</div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: cfg.alpaca_paper ? '#d97706' : '#16a34a' }}>{cfg.alpaca_paper ? 'Paper' : 'Live'}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.6, marginBottom: 10 }}>{analysis.rationale}</div>
                  {analysis.risk_note && (
                    <div style={{ fontSize: 12, color: '#d97706', background: '#fffbeb', borderRadius: 8, padding: '8px 12px', marginBottom: 14 }}>
                      ⚠️ {analysis.risk_note}
                    </div>
                  )}
                  {hasKeys && analysis.recommendation !== 'hold' && (
                    <button onClick={() => runAnalysis(true)} disabled={executing}
                      style={{ width: '100%', background: executing ? '#9ca3af' : recColor(analysis.recommendation), color: '#fff', border: 'none', borderRadius: 10, padding: '13px 0', fontWeight: 800, fontSize: 15, cursor: 'pointer', opacity: executing ? 0.7 : 1 }}>
                      {executing ? 'Placing Order…' : `✅ Execute ${analysis.recommendation?.toUpperCase()} ${analysis.qty} shares of ${symbol}`}
                    </button>
                  )}
                  {execResult && (
                    <div style={{ marginTop: 10, background: execResult.error ? '#fef2f2' : '#f0fdf4', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: execResult.error ? '#b91c1c' : '#16a34a', fontWeight: 600 }}>
                      {execResult.error ? '❌ ' + execResult.error : '✅ Order submitted — ID: ' + execResult.id}
                    </div>
                  )}
                </>
              )}
              {!analysis.recommendation && analysis.rationale && (
                <div style={{ fontSize: 13, color: '#374151' }}>{analysis.rationale}</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Config ── */}
      {section === 'config' && (
        <div style={{ background: '#fff', borderRadius: 14, padding: 18, boxShadow: '0 1px 4px rgba(0,0,0,0.07)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Alpaca Connection</div>

          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: 12, fontSize: 12, color: '#166534', lineHeight: 1.6 }}>
            <strong>Get free Alpaca keys:</strong> Sign up at <strong>alpaca.markets</strong> → go to API Keys → create a key. Use <strong>Paper Trading</strong> to practice risk-free with fake money first.
          </div>

          {[['alpaca_key', 'Alpaca API Key ID', 'PK...'], ['alpaca_secret', 'Alpaca API Secret', '••••••']].map(([k, label, ph]) => (
            <div key={k}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>{label}</label>
              <input type="password" value={cfg[k] || ''} onChange={e => setCfg(c => ({ ...c, [k]: e.target.value }))} placeholder={hasKeys && !cfg[k] ? '(saved — enter new to change)' : ph}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
            </div>
          ))}

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input type="checkbox" id="paper" checked={!!cfg.alpaca_paper} onChange={e => setCfg(c => ({ ...c, alpaca_paper: e.target.checked }))} style={{ width: 18, height: 18 }} />
            <label htmlFor="paper" style={{ fontSize: 14, color: '#374151', fontWeight: 600 }}>Paper Trading (recommended for getting started)</label>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Trading Budget ($)</label>
            <input type="number" min={100} max={100000} value={cfg.budget || 1000} onChange={e => setCfg(c => ({ ...c, budget: e.target.value }))}
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Risk Level</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {RISK_LEVELS.map(r => (
                <button key={r} onClick={() => setCfg(c => ({ ...c, risk_level: r }))}
                  style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: `2px solid ${cfg.risk_level === r ? '#7c3aed' : '#e5e7eb'}`,
                    background: cfg.risk_level === r ? '#f5f3ff' : '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer', textTransform: 'capitalize', color: cfg.risk_level === r ? '#7c3aed' : '#374151' }}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Strategy</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {STRATEGIES.map(s => (
                <button key={s.id} onClick={() => setCfg(c => ({ ...c, strategy: s.id }))}
                  style={{ padding: '10px 8px', borderRadius: 10, border: `2px solid ${cfg.strategy === s.id ? '#7c3aed' : '#e5e7eb'}`,
                    background: cfg.strategy === s.id ? '#f5f3ff' : '#fff', cursor: 'pointer', textAlign: 'left' }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: cfg.strategy === s.id ? '#7c3aed' : '#111' }}>{s.label}</div>
                  <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{s.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div style={{ fontSize: 11, color: '#ef4444', background: '#fef2f2', borderRadius: 8, padding: '10px 12px', lineHeight: 1.5 }}>
            ⚠️ <strong>Risk disclaimer:</strong> AI trading involves risk. Markets can go up or down. Only allocate money you can afford to lose. Paper trading first is strongly recommended.
          </div>

          {cfgMsg && <div style={{ fontSize: 13, fontWeight: 600, color: cfgMsg.includes('saved') ? '#16a34a' : '#dc2626' }}>{cfgMsg}</div>}

          <button onClick={saveCfg} disabled={savingCfg}
            style={{ background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 12, padding: '13px 0', fontSize: 15, fontWeight: 800, cursor: 'pointer', opacity: savingCfg ? 0.7 : 1 }}>
            {savingCfg ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Wishlist Tab ──────────────────────────────────────────────────────────────
const WISH_PRIORITIES = ['need','want','nice'];
const WISH_PRIORITY_LABELS = { need:'🔴 Need', want:'🟡 Want', nice:'🟢 Nice to Have' };

function WishlistTab() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name:'', description:'', price_est:'', priority:'want', url:'' });
  const [adding, setAdding] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [sugLoading, setSugLoading] = useState(null);

  useEffect(() => { loadItems(); }, []);

  async function loadItems() {
    try {
      const r = await fetch('/api/wishlist'); const d = await r.json();
      if (Array.isArray(d)) setItems(d);
    } catch (e) { maxToast('Wishlist: ' + (e.message || 'failed to load')); }
  }

  async function addItem() {
    if (!form.name.trim()) return;
    setAdding(true);
    try {
      await fetch('/api/wishlist', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(form) });
      setForm({ name:'', description:'', price_est:'', priority:'want', url:'' });
      await loadItems();
    } catch (e) { maxToast('Wishlist: ' + (e.message || 'failed to add')); }
    setAdding(false);
  }

  async function toggleBought(id, bought) {
    try {
      await fetch(`/api/wishlist/${id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ bought: !bought }) });
      loadItems();
    } catch (e) { maxToast('Wishlist: ' + (e.message || 'failed')); }
  }

  async function remove(id) {
    try {
      await fetch(`/api/wishlist/${id}`, { method:'DELETE' }); loadItems();
    } catch (e) { maxToast('Wishlist: ' + (e.message || 'failed to remove')); }
  }

  async function suggest(item) {
    setSugLoading(item.id); setSuggestion(null);
    try {
      const r = await fetch(`/api/wishlist/${item.id}/suggest`, { method:'POST' });
      const d = await r.json();
      setSuggestion({ id: item.id, text: d.suggestion || d.error });
    } catch (e) { maxToast('Wishlist suggest: ' + (e.message || 'failed')); }
    setSugLoading(null);
  }

  const inp = { width:'100%', padding:'0.6rem 0.8rem', borderRadius:'0.65rem', border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#fff', fontSize:'0.85rem', outline:'none', boxSizing:'border-box' };

  const active = items.filter(i => !i.bought);
  const bought = items.filter(i => i.bought);

  return (
    <div style={{ maxWidth:520, margin:'0 auto', padding:'2rem 1.25rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'1.5rem' }}>
        <div style={{ fontSize:'2.5rem', marginBottom:'0.35rem' }}>🎁</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.4rem,5vw,1.9rem)', margin:'0 0 0.3rem', background:'linear-gradient(90deg,#f472b6,#a78bfa)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Wish List</h1>
        <p style={{ color:'#64748b', fontSize:'0.82rem', margin:0 }}>Tell MAX what you want — it'll help you find it cheaper.</p>
      </div>

      {/* Add form */}
      <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.09)', borderRadius:'1.25rem', padding:'1.1rem', marginBottom:'1.25rem', display:'flex', flexDirection:'column', gap:'0.65rem' }}>
        <input style={inp} placeholder="Item name" value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))} />
        <input style={inp} placeholder="Notes (optional)" value={form.description} onChange={e => setForm(f=>({...f,description:e.target.value}))} />
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.5rem' }}>
          <input style={inp} placeholder="Budget $" type="number" value={form.price_est} onChange={e => setForm(f=>({...f,price_est:e.target.value}))} />
          <select style={{ ...inp, appearance:'none' }} value={form.priority} onChange={e => setForm(f=>({...f,priority:e.target.value}))}>
            {WISH_PRIORITIES.map(p => <option key={p} value={p}>{WISH_PRIORITY_LABELS[p]}</option>)}
          </select>
        </div>
        <button onClick={addItem} disabled={adding || !form.name.trim()} style={{ padding:'0.7rem', borderRadius:'0.85rem', border:'none', background:'linear-gradient(135deg,#f472b6,#a78bfa)', color:'#fff', fontWeight:900, fontSize:'0.9rem', cursor:'pointer' }}>
          {adding ? 'Adding…' : '+ Add to List'}
        </button>
      </div>

      {/* Active items */}
      {active.map(item => (
        <div key={item.id} style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1rem', padding:'0.9rem', marginBottom:'0.6rem' }}>
          <div style={{ display:'flex', alignItems:'flex-start', gap:'0.75rem' }}>
            <button onClick={() => toggleBought(item.id, item.bought)} style={{ width:22, height:22, borderRadius:6, border:'2px solid rgba(255,255,255,0.2)', background:'transparent', cursor:'pointer', flexShrink:0, marginTop:2 }} />
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:700, color:'#f1f5f9', fontSize:'0.92rem' }}>{item.name}</div>
              {item.description && <div style={{ fontSize:'0.78rem', color:'#64748b', marginTop:2 }}>{item.description}</div>}
              <div style={{ display:'flex', gap:'0.5rem', marginTop:'0.4rem', flexWrap:'wrap' }}>
                <span style={{ fontSize:'0.7rem', fontWeight:700, padding:'0.15rem 0.5rem', borderRadius:999, background:'rgba(255,255,255,0.07)', color:'#94a3b8' }}>{WISH_PRIORITY_LABELS[item.priority]}</span>
                {item.price_est && <span style={{ fontSize:'0.7rem', color:'#10b981', fontWeight:700 }}>${parseFloat(item.price_est).toFixed(0)} budget</span>}
              </div>
            </div>
            <div style={{ display:'flex', gap:'0.35rem', flexShrink:0 }}>
              <button onClick={() => suggest(item)} disabled={sugLoading === item.id} style={{ padding:'0.3rem 0.55rem', borderRadius:'0.5rem', border:'1px solid rgba(167,139,250,0.3)', background:'rgba(167,139,250,0.1)', color:'#a78bfa', fontSize:'0.7rem', fontWeight:700, cursor:'pointer' }}>
                {sugLoading === item.id ? '…' : '💡'}
              </button>
              <button onClick={() => remove(item.id)} style={{ padding:'0.3rem 0.5rem', borderRadius:'0.5rem', border:'none', background:'rgba(239,68,68,0.1)', color:'#f87171', fontSize:'0.7rem', cursor:'pointer' }}>✕</button>
            </div>
          </div>
          {suggestion?.id === item.id && (
            <div style={{ marginTop:'0.75rem', background:'rgba(167,139,250,0.08)', border:'1px solid rgba(167,139,250,0.2)', borderRadius:'0.75rem', padding:'0.75rem', fontSize:'0.8rem', color:'#cbd5e1', lineHeight:1.6, whiteSpace:'pre-wrap' }}>
              {suggestion.text}
            </div>
          )}
        </div>
      ))}

      {bought.length > 0 && (
        <div style={{ marginTop:'1.25rem' }}>
          <p style={{ fontSize:'0.68rem', fontWeight:800, color:'#374151', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:'0.5rem' }}>Got It ✓</p>
          {bought.map(item => (
            <div key={item.id} style={{ display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.5rem 0', borderBottom:'1px solid rgba(255,255,255,0.04)', opacity:0.45 }}>
              <button onClick={() => toggleBought(item.id, item.bought)} style={{ width:18, height:18, borderRadius:4, border:'none', background:'#10b981', cursor:'pointer', flexShrink:0 }}>✓</button>
              <span style={{ flex:1, color:'#64748b', fontSize:'0.85rem', textDecoration:'line-through' }}>{item.name}</span>
              <button onClick={() => remove(item.id)} style={{ padding:'0.2rem 0.4rem', borderRadius:'0.4rem', border:'none', background:'transparent', color:'#475569', fontSize:'0.7rem', cursor:'pointer' }}>✕</button>
            </div>
          ))}
        </div>
      )}

      {items.length === 0 && (
        <div style={{ textAlign:'center', color:'#374151', fontSize:'0.85rem', padding:'3rem 0' }}>Your wish list is empty — add something!</div>
      )}
    </div>
  );
}

// ── Interview Prep Tab ────────────────────────────────────────────────────────
function InterviewTab() {
  const [view, setView] = useState('prep'); // prep | mock
  const [form, setForm] = useState({ job_title:'', company:'', job_description:'', background:'' });
  const [prep, setPrep] = useState('');
  const [loading, setLoading] = useState(false);
  const [mockQ, setMockQ] = useState('');
  const [mockA, setMockA] = useState('');
  const [feedback, setFeedback] = useState('');
  const [fbLoading, setFbLoading] = useState(false);

  const SAMPLE_QUESTIONS = [
    'Tell me about yourself.',
    'Why do you want to work here?',
    'What\'s your greatest weakness?',
    'Where do you see yourself in 5 years?',
    'Tell me about a challenge you overcame.',
    'Why are you leaving your current job?',
    'What\'s your expected salary?',
    'Why should we hire you?',
  ];

  async function generatePrep() {
    if (!form.job_title.trim()) { alert('Enter the job title first.'); return; }
    setLoading(true); setPrep('');
    try {
      const r = await fetch('/api/interview/prep', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(form) });
      const d = await r.json();
      setPrep(d.prep || d.error || 'Something went wrong.');
    } catch { setPrep('Could not connect. Try again.'); }
    setLoading(false);
  }

  async function getFeedback() {
    if (!mockQ.trim() || !mockA.trim()) { alert('Enter a question and your answer.'); return; }
    setFbLoading(true); setFeedback('');
    try {
      const r = await fetch('/api/interview/mock', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ job_title: form.job_title, question: mockQ, answer: mockA }) });
      const d = await r.json();
      setFeedback(d.feedback || d.error || 'Something went wrong.');
    } catch { setFeedback('Could not connect.'); }
    setFbLoading(false);
  }

  const inp = { width:'100%', padding:'0.65rem 0.85rem', borderRadius:'0.7rem', border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#fff', fontSize:'0.86rem', outline:'none', boxSizing:'border-box' };
  const lbl = { fontSize:'0.66rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', display:'block', marginBottom:'0.3rem' };

  return (
    <div style={{ maxWidth:560, margin:'0 auto', padding:'2rem 1.25rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'1.5rem' }}>
        <div style={{ fontSize:'2.5rem', marginBottom:'0.35rem' }}>💼</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.4rem,5vw,1.9rem)', margin:'0 0 0.3rem', background:'linear-gradient(90deg,#38bdf8,#818cf8)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Interview Prep</h1>
        <p style={{ color:'#64748b', fontSize:'0.82rem', margin:0 }}>Get ready. MAX coaches you like a pro.</p>
      </div>

      {/* Sub-tabs */}
      <div style={{ display:'flex', gap:'0.5rem', marginBottom:'1.25rem' }}>
        {[['prep','📋 Prep Guide'],['mock','🎤 Mock Interview']].map(([id,label]) => (
          <button key={id} onClick={() => setView(id)} style={{ flex:1, padding:'0.6rem', borderRadius:'0.75rem', border:'none', background: view===id ? 'linear-gradient(135deg,#38bdf8,#818cf8)' : 'rgba(255,255,255,0.06)', color: view===id ? '#fff' : '#64748b', fontWeight:800, fontSize:'0.82rem', cursor:'pointer' }}>
            {label}
          </button>
        ))}
      </div>

      {view === 'prep' && (
        <div style={{ display:'flex', flexDirection:'column', gap:'0.85rem' }}>
          <div>
            <label style={lbl}>Job Title *</label>
            <input style={inp} placeholder="Software Engineer, Sales Manager…" value={form.job_title} onChange={e => setForm(f=>({...f,job_title:e.target.value}))} />
          </div>
          <div>
            <label style={lbl}>Company</label>
            <input style={inp} placeholder="Google, local startup, non-profit…" value={form.company} onChange={e => setForm(f=>({...f,company:e.target.value}))} />
          </div>
          <div>
            <label style={lbl}>Job Description (paste it)</label>
            <textarea style={{ ...inp, resize:'none', height:90, lineHeight:1.5 }} placeholder="Paste the job posting here for tailored prep…" value={form.job_description} onChange={e => setForm(f=>({...f,job_description:e.target.value}))} />
          </div>
          <div>
            <label style={lbl}>Your Background (optional)</label>
            <textarea style={{ ...inp, resize:'none', height:70, lineHeight:1.5 }} placeholder="Years of experience, key skills, past roles…" value={form.background} onChange={e => setForm(f=>({...f,background:e.target.value}))} />
          </div>
          <button onClick={generatePrep} disabled={loading} style={{ padding:'0.9rem', borderRadius:'1rem', border:'none', background: loading ? '#1e1e30' : 'linear-gradient(135deg,#38bdf8,#818cf8)', color: loading ? '#475569' : '#fff', fontWeight:900, fontSize:'0.95rem', cursor: loading ? 'default' : 'pointer' }}>
            {loading ? '⏳ MAX is prepping you…' : '🚀 Generate Prep Guide'}
          </button>
          {prep && (
            <div style={{ background:'rgba(56,189,248,0.07)', border:'1px solid rgba(56,189,248,0.2)', borderRadius:'1.25rem', padding:'1.25rem', fontSize:'0.83rem', color:'#cbd5e1', lineHeight:1.75, whiteSpace:'pre-wrap' }}>
              {prep}
            </div>
          )}
        </div>
      )}

      {view === 'mock' && (
        <div style={{ display:'flex', flexDirection:'column', gap:'0.85rem' }}>
          <p style={{ color:'#64748b', fontSize:'0.82rem', margin:0 }}>Pick a question or write your own, answer it, and MAX grades you.</p>
          <div>
            <label style={lbl}>Question</label>
            <select style={{ ...inp, appearance:'none', marginBottom:'0.4rem' }} onChange={e => { if (e.target.value) setMockQ(e.target.value); }}>
              <option value="">— Pick a common question —</option>
              {SAMPLE_QUESTIONS.map(q => <option key={q} value={q}>{q}</option>)}
            </select>
            <input style={inp} placeholder="Or type your own question" value={mockQ} onChange={e => setMockQ(e.target.value)} />
          </div>
          <div>
            <label style={lbl}>Your Answer</label>
            <textarea style={{ ...inp, resize:'none', height:100, lineHeight:1.5 }} placeholder="Answer as if you're in the interview…" value={mockA} onChange={e => setMockA(e.target.value)} />
          </div>
          <button onClick={getFeedback} disabled={fbLoading} style={{ padding:'0.85rem', borderRadius:'1rem', border:'none', background: fbLoading ? '#1e1e30' : 'linear-gradient(135deg,#818cf8,#f472b6)', color: fbLoading ? '#475569' : '#fff', fontWeight:900, fontSize:'0.9rem', cursor: fbLoading ? 'default' : 'pointer' }}>
            {fbLoading ? '⏳ Grading…' : '🎯 Get Feedback'}
          </button>
          {feedback && (
            <div style={{ background:'rgba(129,140,248,0.08)', border:'1px solid rgba(129,140,248,0.2)', borderRadius:'1.25rem', padding:'1.25rem', fontSize:'0.83rem', color:'#cbd5e1', lineHeight:1.75, whiteSpace:'pre-wrap' }}>
              {feedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Accounting Tab ────────────────────────────────────────────────────────────
const ACCT_CATS = {
  income:  ['Salary','Freelance','Business','Investment','Rental','Gift','Other Income'],
  expense: ['Housing','Food','Transport','Utilities','Healthcare','Entertainment','Shopping','Education','Savings','Debt','Other'],
};

function AccountingTab() {
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState([]);
  const [view, setView] = useState('dashboard'); // dashboard | add | history
  const [form, setForm] = useState({ type:'expense', amount:'', category:'Food', description:'', entry_date:'' });
  const [saving, setSaving] = useState(false);
  const [currentMonth] = useState(() => new Date().toISOString().slice(0,7));

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const [eRes, sRes] = await Promise.all([
        fetch(`/api/accounting/entries?month=${currentMonth}`).then(r=>r.json()),
        fetch('/api/accounting/summary').then(r=>r.json()),
      ]);
      if (Array.isArray(eRes)) setEntries(eRes);
      if (Array.isArray(sRes)) setSummary(sRes);
    } catch (e) { maxToast('Accounting: ' + (e.message || 'failed to load')); }
  }

  async function addEntry() {
    if (!form.amount || !form.category) return;
    setSaving(true);
    try {
      await fetch('/api/accounting/entries', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(form) });
      setForm(f => ({ ...f, amount:'', description:'' }));
      await loadData(); setView('dashboard');
    } catch (e) { maxToast('Accounting: ' + (e.message || 'failed to save')); }
    setSaving(false);
  }

  async function removeEntry(id) {
    try {
      await fetch(`/api/accounting/entries/${id}`, { method:'DELETE' }); loadData();
    } catch (e) { maxToast('Accounting: ' + (e.message || 'failed to delete')); }
  }

  const thisMonth = summary[0] || { income:0, expenses:0 };
  const balance = parseFloat(thisMonth.income||0) - parseFloat(thisMonth.expenses||0);

  const inp = { width:'100%', padding:'0.65rem 0.85rem', borderRadius:'0.7rem', border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#fff', fontSize:'0.86rem', outline:'none', boxSizing:'border-box' };
  const lbl = { fontSize:'0.66rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', display:'block', marginBottom:'0.3rem' };

  return (
    <div style={{ maxWidth:520, margin:'0 auto', padding:'2rem 1.25rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'1.25rem' }}>
        <div style={{ fontSize:'2.5rem', marginBottom:'0.35rem' }}>📊</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.4rem,5vw,1.9rem)', margin:'0 0 0.3rem', background:'linear-gradient(90deg,#10b981,#38bdf8)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Accounting</h1>
      </div>

      {/* Sub-tabs */}
      <div style={{ display:'flex', gap:'0.4rem', marginBottom:'1.25rem' }}>
        {[['dashboard','📊'],['add','➕'],['history','📋']].map(([id,icon]) => (
          <button key={id} onClick={() => setView(id)} style={{ flex:1, padding:'0.55rem', borderRadius:'0.7rem', border:'none', background: view===id ? 'linear-gradient(135deg,#10b981,#38bdf8)' : 'rgba(255,255,255,0.06)', color: view===id ? '#fff' : '#64748b', fontWeight:800, fontSize:'0.9rem', cursor:'pointer' }}>
            {icon}
          </button>
        ))}
      </div>

      {view === 'dashboard' && (
        <div style={{ display:'flex', flexDirection:'column', gap:'0.85rem' }}>
          {/* Balance cards */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'0.5rem' }}>
            {[
              { label:'Income', value: parseFloat(thisMonth.income||0), color:'#10b981' },
              { label:'Expenses', value: parseFloat(thisMonth.expenses||0), color:'#f87171' },
              { label:'Balance', value: balance, color: balance >= 0 ? '#10b981' : '#f87171' },
            ].map(c => (
              <div key={c.label} style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1rem', padding:'0.85rem 0.5rem', textAlign:'center' }}>
                <div style={{ fontSize:'0.65rem', color:'#64748b', fontWeight:800, textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:'0.3rem' }}>{c.label}</div>
                <div style={{ fontSize:'1rem', fontWeight:900, color:c.color, fontVariantNumeric:'tabular-nums' }}>${Math.abs(c.value).toFixed(0)}</div>
              </div>
            ))}
          </div>

          {/* Monthly history */}
          {summary.length > 0 && (
            <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1rem', padding:'0.9rem' }}>
              <p style={{ fontSize:'0.68rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', margin:'0 0 0.65rem' }}>Monthly History</p>
              {summary.map(m => {
                const bal = parseFloat(m.income||0) - parseFloat(m.expenses||0);
                return (
                  <div key={m.month} style={{ display:'flex', alignItems:'center', gap:'0.5rem', padding:'0.4rem 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                    <span style={{ fontSize:'0.8rem', color:'#94a3b8', minWidth:60, fontVariantNumeric:'tabular-nums' }}>{m.month}</span>
                    <span style={{ fontSize:'0.78rem', color:'#10b981', fontVariantNumeric:'tabular-nums', flex:1 }}>+${parseFloat(m.income||0).toFixed(0)}</span>
                    <span style={{ fontSize:'0.78rem', color:'#f87171', fontVariantNumeric:'tabular-nums', flex:1 }}>-${parseFloat(m.expenses||0).toFixed(0)}</span>
                    <span style={{ fontSize:'0.78rem', fontWeight:700, color: bal>=0 ? '#10b981' : '#f87171', fontVariantNumeric:'tabular-nums' }}>{bal>=0?'+':''}{bal.toFixed(0)}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* This month entries */}
          {entries.slice(0,8).map(e => (
            <div key={e.id} style={{ display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.55rem 0.75rem', background:'rgba(255,255,255,0.03)', borderRadius:'0.75rem' }}>
              <span style={{ fontSize:'1rem' }}>{e.type === 'income' ? '💚' : '🔴'}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:'0.83rem', color:'#f1f5f9', fontWeight:600 }}>{e.category}{e.description ? ` — ${e.description}` : ''}</div>
                <div style={{ fontSize:'0.72rem', color:'#475569' }}>{e.entry_date}</div>
              </div>
              <span style={{ fontWeight:800, color: e.type==='income' ? '#10b981' : '#f87171', fontVariantNumeric:'tabular-nums', fontSize:'0.88rem' }}>
                {e.type==='income'?'+':'-'}${parseFloat(e.amount).toFixed(2)}
              </span>
              <button onClick={() => removeEntry(e.id)} style={{ background:'none', border:'none', color:'#374151', cursor:'pointer', fontSize:'0.75rem' }}>✕</button>
            </div>
          ))}
          {entries.length === 0 && <p style={{ textAlign:'center', color:'#374151', fontSize:'0.85rem', padding:'2rem 0' }}>No entries this month yet.</p>}
        </div>
      )}

      {view === 'add' && (
        <div style={{ display:'flex', flexDirection:'column', gap:'0.85rem' }}>
          <div style={{ display:'flex', gap:'0.5rem' }}>
            {['expense','income'].map(t => (
              <button key={t} onClick={() => { setForm(f=>({...f, type:t, category: ACCT_CATS[t][0]})); }}
                style={{ flex:1, padding:'0.6rem', borderRadius:'0.75rem', border:'none', background: form.type===t ? (t==='income'?'#10b981':'#ef4444') : 'rgba(255,255,255,0.06)', color:'#fff', fontWeight:800, fontSize:'0.85rem', cursor:'pointer' }}>
                {t === 'income' ? '💚 Income' : '🔴 Expense'}
              </button>
            ))}
          </div>
          <div>
            <label style={lbl}>Amount</label>
            <input style={inp} type="number" placeholder="0.00" value={form.amount} onChange={e => setForm(f=>({...f,amount:e.target.value}))} />
          </div>
          <div>
            <label style={lbl}>Category</label>
            <select style={{ ...inp, appearance:'none' }} value={form.category} onChange={e => setForm(f=>({...f,category:e.target.value}))}>
              {ACCT_CATS[form.type].map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Description (optional)</label>
            <input style={inp} placeholder="Grocery run, rent, etc." value={form.description} onChange={e => setForm(f=>({...f,description:e.target.value}))} />
          </div>
          <div>
            <label style={lbl}>Date</label>
            <input style={inp} type="date" value={form.entry_date || new Date().toISOString().slice(0,10)} onChange={e => setForm(f=>({...f,entry_date:e.target.value}))} />
          </div>
          <button onClick={addEntry} disabled={saving || !form.amount} style={{ padding:'0.85rem', borderRadius:'1rem', border:'none', background: saving ? '#1e1e30' : 'linear-gradient(135deg,#10b981,#38bdf8)', color: saving ? '#475569' : '#fff', fontWeight:900, fontSize:'0.92rem', cursor: saving ? 'default' : 'pointer' }}>
            {saving ? 'Saving…' : 'Save Entry'}
          </button>
        </div>
      )}

      {view === 'history' && (
        <div>
          {entries.length === 0 && <p style={{ textAlign:'center', color:'#374151', fontSize:'0.85rem', padding:'2rem 0' }}>No entries this month.</p>}
          {entries.map(e => (
            <div key={e.id} style={{ display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.6rem 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
              <span style={{ fontSize:'0.9rem' }}>{e.type==='income'?'💚':'🔴'}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:'0.83rem', color:'#f1f5f9', fontWeight:600 }}>{e.category}{e.description ? ` — ${e.description}` : ''}</div>
                <div style={{ fontSize:'0.7rem', color:'#475569' }}>{e.entry_date}</div>
              </div>
              <span style={{ fontWeight:800, color: e.type==='income'?'#10b981':'#f87171', fontVariantNumeric:'tabular-nums', fontSize:'0.85rem' }}>
                {e.type==='income'?'+':'-'}${parseFloat(e.amount).toFixed(2)}
              </span>
              <button onClick={() => removeEntry(e.id)} style={{ background:'none', border:'none', color:'#374151', cursor:'pointer' }}>✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Grocery Tab ───────────────────────────────────────────────────────────────
const GROCERY_CATS = ['Produce','Dairy','Meat','Bakery','Frozen','Beverages','Snacks','Household','Personal Care','Other'];

function GroceryTab() {
  const [items, setItems] = useState([]);
  const [view, setView] = useState('list'); // list | store | coupons
  const [newItem, setNewItem] = useState('');
  const [newQty, setNewQty] = useState('');
  const [newCat, setNewCat] = useState('Other');
  const [storeName, setStoreName] = useState('');
  const [coupons, setCoupons] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  useEffect(() => { loadItems(); }, []);

  async function loadItems() {
    try {
      const r = await fetch('/api/grocery'); const d = await r.json();
      if (Array.isArray(d)) setItems(d);
    } catch (e) { maxToast('Grocery: ' + (e.message || 'failed to load')); }
  }

  async function addItem() {
    if (!newItem.trim()) return;
    try {
      await fetch('/api/grocery', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ name: newItem.trim(), quantity: newQty || null, category: newCat }) });
      setNewItem(''); setNewQty('');
      loadItems();
    } catch (e) { maxToast('Grocery: ' + (e.message || 'failed to add')); }
  }

  async function toggle(id, checked) {
    try {
      await fetch(`/api/grocery/${id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ checked: !checked }) });
      loadItems();
    } catch (e) { maxToast('Grocery: ' + (e.message || 'failed')); }
  }

  async function remove(id) {
    try {
      await fetch(`/api/grocery/${id}`, { method:'DELETE' }); loadItems();
    } catch (e) { maxToast('Grocery: ' + (e.message || 'failed to remove')); }
  }

  async function uncheckAll() {
    try {
      await fetch('/api/grocery/uncheck-all', { method:'POST' }); loadItems();
    } catch (e) { maxToast('Grocery: ' + (e.message || 'failed')); }
  }

  async function fetchCoupons() {
    if (!storeName.trim()) { alert('Enter the store name first.'); return; }
    setCouponLoading(true); setCoupons('');
    try {
      const unchecked = items.filter(i => !i.checked).map(i => i.name);
      const r = await fetch('/api/grocery/coupons', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ store: storeName, items: unchecked }) });
      const d = await r.json();
      setCoupons(d.coupons || d.error || 'No deals found.');
      setView('coupons');
    } catch (e) { maxToast('Grocery coupons: ' + (e.message || 'failed')); }
    setCouponLoading(false);
  }

  const grouped = GROCERY_CATS.reduce((acc, cat) => {
    const catItems = items.filter(i => i.category === cat && !i.checked);
    if (catItems.length) acc[cat] = catItems;
    return acc;
  }, {});
  const checked = items.filter(i => i.checked);
  const total = items.length;
  const doneCount = checked.length;

  const inp = { padding:'0.6rem 0.8rem', borderRadius:'0.65rem', border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#fff', fontSize:'0.85rem', outline:'none', boxSizing:'border-box' };

  return (
    <div style={{ maxWidth:520, margin:'0 auto', padding:'2rem 1.25rem 6rem' }}>
      <div style={{ textAlign:'center', marginBottom:'1.25rem' }}>
        <div style={{ fontSize:'2.5rem', marginBottom:'0.35rem' }}>🛒</div>
        <h1 style={{ fontWeight:900, fontSize:'clamp(1.4rem,5vw,1.9rem)', margin:'0 0 0.3rem', background:'linear-gradient(90deg,#fbbf24,#10b981)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Grocery</h1>
        {total > 0 && <p style={{ color:'#64748b', fontSize:'0.8rem', margin:0 }}>{doneCount}/{total} done</p>}
      </div>

      {/* Sub-tabs */}
      <div style={{ display:'flex', gap:'0.4rem', marginBottom:'1.1rem' }}>
        {[['list','🛒 List'],['store','🏪 At Store']].map(([id,label]) => (
          <button key={id} onClick={() => setView(id)} style={{ flex:1, padding:'0.55rem', borderRadius:'0.7rem', border:'none', background: view===id||( view==='coupons'&&id==='store') ? 'linear-gradient(135deg,#fbbf24,#10b981)' : 'rgba(255,255,255,0.06)', color: view===id||( view==='coupons'&&id==='store') ? '#000' : '#64748b', fontWeight:800, fontSize:'0.82rem', cursor:'pointer' }}>
            {label}
          </button>
        ))}
      </div>

      {/* Add item row */}
      {view === 'list' && (
        <div style={{ display:'flex', gap:'0.4rem', marginBottom:'1rem', flexWrap:'wrap' }}>
          <input style={{ ...inp, flex:2, minWidth:120 }} placeholder="Item name" value={newItem} onChange={e => setNewItem(e.target.value)} onKeyDown={e => e.key==='Enter' && addItem()} />
          <input style={{ ...inp, width:60 }} placeholder="Qty" value={newQty} onChange={e => setNewQty(e.target.value)} />
          <select style={{ ...inp, appearance:'none', flex:1, minWidth:90 }} value={newCat} onChange={e => setNewCat(e.target.value)}>
            {GROCERY_CATS.map(c => <option key={c}>{c}</option>)}
          </select>
          <button onClick={addItem} style={{ padding:'0.6rem 1rem', borderRadius:'0.65rem', border:'none', background:'#fbbf24', color:'#000', fontWeight:900, fontSize:'0.85rem', cursor:'pointer', flexShrink:0 }}>+</button>
        </div>
      )}

      {/* Grocery list grouped by category */}
      {view === 'list' && (
        <div>
          {Object.entries(grouped).map(([cat, catItems]) => (
            <div key={cat} style={{ marginBottom:'1rem' }}>
              <p style={{ fontSize:'0.65rem', fontWeight:800, color:'#475569', textTransform:'uppercase', letterSpacing:'0.08em', margin:'0 0 0.4rem' }}>{cat}</p>
              {catItems.map(item => (
                <div key={item.id} style={{ display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.55rem 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                  <button onClick={() => toggle(item.id, item.checked)} style={{ width:20, height:20, borderRadius:5, border:'2px solid rgba(255,255,255,0.2)', background:'transparent', cursor:'pointer', flexShrink:0 }} />
                  <span style={{ flex:1, fontSize:'0.88rem', color:'#e2e8f0' }}>{item.name}{item.quantity ? ` (${item.quantity})` : ''}</span>
                  <button onClick={() => remove(item.id)} style={{ background:'none', border:'none', color:'#374151', cursor:'pointer', fontSize:'0.75rem' }}>✕</button>
                </div>
              ))}
            </div>
          ))}

          {checked.length > 0 && (
            <div style={{ marginTop:'0.75rem' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'0.4rem' }}>
                <p style={{ fontSize:'0.65rem', fontWeight:800, color:'#374151', textTransform:'uppercase', letterSpacing:'0.08em', margin:0 }}>In Cart ✓</p>
                <button onClick={uncheckAll} style={{ fontSize:'0.7rem', color:'#475569', background:'none', border:'none', cursor:'pointer', textDecoration:'underline' }}>Uncheck all</button>
              </div>
              {checked.map(item => (
                <div key={item.id} style={{ display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.45rem 0', opacity:0.45 }}>
                  <button onClick={() => toggle(item.id, item.checked)} style={{ width:20, height:20, borderRadius:5, border:'none', background:'#10b981', cursor:'pointer', flexShrink:0, color:'#fff', fontSize:'0.7rem', fontWeight:900 }}>✓</button>
                  <span style={{ flex:1, fontSize:'0.85rem', color:'#64748b', textDecoration:'line-through' }}>{item.name}</span>
                  <button onClick={() => remove(item.id)} style={{ background:'none', border:'none', color:'#374151', cursor:'pointer', fontSize:'0.75rem' }}>✕</button>
                </div>
              ))}
            </div>
          )}

          {items.length === 0 && <p style={{ textAlign:'center', color:'#374151', fontSize:'0.85rem', padding:'2.5rem 0' }}>List is empty — add your first item.</p>}
        </div>
      )}

      {(view === 'store' || view === 'coupons') && (
        <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
          <div style={{ background:'rgba(251,191,36,0.08)', border:'1px solid rgba(251,191,36,0.25)', borderRadius:'1.1rem', padding:'1rem' }}>
            <p style={{ fontSize:'0.7rem', fontWeight:800, color:'#92400e', textTransform:'uppercase', letterSpacing:'0.08em', margin:'0 0 0.5rem' }}>What store are you at?</p>
            <div style={{ display:'flex', gap:'0.5rem' }}>
              <input style={{ ...inp, flex:1 }} placeholder="Walmart, Target, Kroger…" value={storeName} onChange={e => setStoreName(e.target.value)} />
              <button onClick={fetchCoupons} disabled={couponLoading} style={{ padding:'0.6rem 1rem', borderRadius:'0.7rem', border:'none', background: couponLoading ? '#1e1e30' : '#fbbf24', color: couponLoading ? '#475569' : '#000', fontWeight:900, fontSize:'0.82rem', cursor: couponLoading ? 'default' : 'pointer', flexShrink:0 }}>
                {couponLoading ? '⏳' : '🏷️ Coupons'}
              </button>
            </div>
          </div>

          {/* Remaining items in store mode */}
          <div>
            <p style={{ fontSize:'0.68rem', fontWeight:800, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.08em', margin:'0 0 0.5rem' }}>Still need ({items.filter(i=>!i.checked).length})</p>
            {items.filter(i=>!i.checked).map(item => (
              <div key={item.id} style={{ display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.55rem 0.75rem', background:'rgba(255,255,255,0.03)', borderRadius:'0.75rem', marginBottom:'0.35rem' }}>
                <button onClick={() => toggle(item.id, item.checked)} style={{ width:22, height:22, borderRadius:6, border:'2px solid rgba(251,191,36,0.4)', background:'transparent', cursor:'pointer', flexShrink:0 }} />
                <span style={{ flex:1, fontSize:'0.88rem', color:'#e2e8f0' }}>{item.name}{item.quantity ? ` · ${item.quantity}` : ''}</span>
                <span style={{ fontSize:'0.7rem', color:'#475569' }}>{item.category}</span>
              </div>
            ))}
            {items.filter(i=>i.checked).length > 0 && (
              <p style={{ fontSize:'0.78rem', color:'#10b981', marginTop:'0.5rem', textAlign:'center' }}>✓ {items.filter(i=>i.checked).length} item{items.filter(i=>i.checked).length!==1?'s':''} in cart</p>
            )}
          </div>

          {coupons && (
            <div style={{ background:'rgba(16,185,129,0.08)', border:'1px solid rgba(16,185,129,0.25)', borderRadius:'1.1rem', padding:'1.1rem', fontSize:'0.82rem', color:'#cbd5e1', lineHeight:1.7, whiteSpace:'pre-wrap' }}>
              <p style={{ fontSize:'0.68rem', fontWeight:800, color:'#10b981', textTransform:'uppercase', letterSpacing:'0.08em', margin:'0 0 0.6rem' }}>🏷️ Deals at {storeName}</p>
              {coupons}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Food Tab ──────────────────────────────────────────────────────────────────
function FoodTab() {
  const [view, setView] = useState('order'); // order | setup
  const [creds, setCreds] = useState({ delivery_address: '', ue_email: '', ue_pass: '' });
  const [configured, setConfigured] = useState(false);
  const [restaurant, setRestaurant] = useState('');
  const [itemsText, setItemsText] = useState('');
  const [status, setStatus] = useState(null); // null | loading | result
  const [result, setResult] = useState(null);
  const [savingCreds, setSavingCreds] = useState(false);

  useEffect(() => {
    fetch('/api/food/creds').then(r => r.json()).then(d => {
      if (d.configured) {
        setConfigured(true);
        setCreds(c => ({ ...c, delivery_address: d.delivery_address || '', ue_email: d.ue_email || '' }));
      }
    }).catch(e => { maxToast('Food settings: ' + (e.message || 'failed')); });
  }, []);

  async function saveCreds() {
    setSavingCreds(true);
    try {
      await fetch('/api/food/creds', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delivery_address: creds.delivery_address, ue_email: creds.ue_email, ue_pass: creds.ue_pass || undefined }),
      });
      setConfigured(true);
      setView('order');
    } catch (e) { alert('Could not save settings.'); }
    setSavingCreds(false);
  }

  async function placeOrder() {
    const items = itemsText.split('\n').map(s => s.trim()).filter(Boolean);
    if (!restaurant.trim() || !items.length) { alert('Enter restaurant and at least one item.'); return; }
    setStatus('loading'); setResult(null);
    try {
      const r = await fetch('/api/food/order', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurant: restaurant.trim(), items }),
      });
      const d = await r.json();
      setResult(d); setStatus('done');
    } catch (e) {
      setResult({ error: e.message }); setStatus('done');
    }
  }

  const inp = { width: '100%', padding: '0.7rem 0.9rem', borderRadius: '0.75rem', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#fff', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box' };
  const lbl = { fontSize: '0.68rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: '0.35rem' };

  if (view === 'setup') {
    return (
      <div style={{ maxWidth: 520, margin: '0 auto', padding: '2rem 1.25rem 6rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.75rem' }}>
          <button onClick={() => setView('order')} style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8', borderRadius: '0.6rem', padding: '0.4rem 0.8rem', cursor: 'pointer', fontSize: '0.82rem' }}>← Back</button>
          <h2 style={{ fontWeight: 900, color: '#fff', fontSize: '1.1rem', margin: 0 }}>Uber Eats Setup</h2>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={lbl}>Delivery Address</label>
            <input style={inp} value={creds.delivery_address} onChange={e => setCreds(c => ({ ...c, delivery_address: e.target.value }))} placeholder="123 Main St, City, State ZIP" />
          </div>
          <div>
            <label style={lbl}>Uber Eats Email</label>
            <input style={inp} type="email" value={creds.ue_email} onChange={e => setCreds(c => ({ ...c, ue_email: e.target.value }))} placeholder="you@email.com" />
          </div>
          <div>
            <label style={lbl}>Uber Eats Password</label>
            <input style={inp} type="password" value={creds.ue_pass} onChange={e => setCreds(c => ({ ...c, ue_pass: e.target.value }))} placeholder="Leave blank to keep existing" />
          </div>
          <p style={{ fontSize: '0.74rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
            🔒 Your password is encrypted with AES-256 before storage. MAX uses it only to log into Uber Eats on your behalf.
          </p>
          <button onClick={saveCreds} disabled={savingCreds} style={{ padding: '0.85rem', borderRadius: '0.85rem', border: 'none', background: savingCreds ? '#1e1e30' : 'linear-gradient(135deg,#7c3aed,#ec4899)', color: savingCreds ? '#475569' : '#fff', fontWeight: 900, fontSize: '0.95rem', cursor: savingCreds ? 'default' : 'pointer' }}>
            {savingCreds ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 520, margin: '0 auto', padding: '2rem 1.25rem 6rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
        <div style={{ fontSize: '3rem', marginBottom: '0.4rem' }}>🍔</div>
        <h1 style={{ fontWeight: 900, fontSize: 'clamp(1.5rem,5vw,2rem)', marginBottom: '0.35rem', background: 'linear-gradient(90deg,#f59e0b,#ef4444)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Order Food</h1>
        <p style={{ color: '#64748b', fontSize: '0.85rem' }}>Tell MAX what you want — it logs in and orders it.</p>
      </div>

      {!configured && (
        <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '1rem', padding: '1rem', marginBottom: '1.25rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ fontSize: '1.25rem' }}>⚠️</span>
          <div style={{ flex: 1, fontSize: '0.82rem', color: '#fcd34d' }}>Save your Uber Eats login first so MAX can order for you.</div>
          <button onClick={() => setView('setup')} style={{ padding: '0.4rem 0.85rem', borderRadius: '0.6rem', background: '#f59e0b', border: 'none', color: '#000', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer', flexShrink: 0 }}>Setup</button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '1.25rem', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={lbl}>Restaurant</label>
            <input style={inp} value={restaurant} onChange={e => setRestaurant(e.target.value)} placeholder="McDonald's, Chipotle, Pizza Hut…" />
          </div>
          <div>
            <label style={lbl}>Items — one per line</label>
            <textarea value={itemsText} onChange={e => setItemsText(e.target.value)} placeholder={"Big Mac\nMedium fries\nLarge Coke"} style={{ ...inp, resize: 'none', height: 100, lineHeight: 1.6 }} />
          </div>
        </div>

        <button onClick={placeOrder} disabled={status === 'loading' || !configured}
          style={{ padding: '1rem', borderRadius: '1rem', border: 'none', background: status === 'loading' ? '#1e1e30' : 'linear-gradient(135deg,#f59e0b,#ef4444)', color: status === 'loading' ? '#475569' : '#fff', fontWeight: 900, fontSize: '1rem', cursor: (status === 'loading' || !configured) ? 'default' : 'pointer' }}>
          {status === 'loading' ? '⏳ MAX is ordering…' : '🛵 Order Now'}
        </button>

        {status === 'loading' && (
          <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '1rem', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {['Logging into Uber Eats…','Searching for restaurant…','Finding your items…','Adding to cart…'].map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#94a3b8', fontSize: '0.83rem' }}>
                <span style={{ animation: 'spin 1.2s linear infinite', display: 'inline-block', fontSize: '0.9rem' }}>⏳</span> {s}
              </div>
            ))}
          </div>
        )}

        {status === 'done' && result && (
          <div style={{ background: result.status === 'placed' ? 'rgba(16,185,129,0.1)' : result.error ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)', border: `1px solid ${result.status === 'placed' ? 'rgba(16,185,129,0.3)' : result.error ? 'rgba(239,68,68,0.3)' : 'rgba(245,158,11,0.3)'}`, borderRadius: '1.25rem', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ fontSize: '1.75rem', textAlign: 'center' }}>{result.status === 'placed' ? '✅' : result.error ? '❌' : '🛒'}</div>
            <p style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '0.92rem', margin: 0, textAlign: 'center' }}>
              {result.error || result.message}
            </p>
            {result.added?.length > 0 && (
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                <span style={{ color: '#10b981', fontWeight: 700 }}>Added: </span>{result.added.join(', ')}
              </div>
            )}
            {result.missed?.length > 0 && (
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                <span style={{ color: '#f87171', fontWeight: 700 }}>Not found: </span>{result.missed.join(', ')}
              </div>
            )}
            {result.restaurant_url && (
              <a href={result.restaurant_url} target="_blank" rel="noreferrer"
                style={{ display: 'block', textAlign: 'center', padding: '0.6rem', background: 'rgba(255,255,255,0.07)', borderRadius: '0.75rem', color: '#a78bfa', fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}>
                Open in Uber Eats →
              </a>
            )}
            <button onClick={() => { setStatus(null); setResult(null); }} style={{ padding: '0.6rem', borderRadius: '0.75rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8', fontSize: '0.82rem', cursor: 'pointer', fontWeight: 700 }}>
              New Order
            </button>
          </div>
        )}

        <button onClick={() => setView('setup')} style={{ background: 'transparent', border: 'none', color: '#475569', fontSize: '0.78rem', cursor: 'pointer', padding: '0.25rem', textDecoration: 'underline' }}>
          ⚙️ {configured ? 'Update Uber Eats settings' : 'Add Uber Eats login'}
        </button>
      </div>
    </div>
  );
}

// ── Explain Tab (Universal Complexity Translator) ─────────────────────────────
function ExplainTab() {
  const [mode, setMode] = useState('paste'); // 'paste' | 'question'
  const [content, setContent] = useState('');
  const [question, setQuestion] = useState('');
  const [level, setLevel] = useState('adult');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const LEVELS = [
    { id: 'kid',     label: '🧒 Kid',     sub: '5th grade' },
    { id: 'teen',    label: '🎒 Teen',    sub: '8th grade' },
    { id: 'adult',   label: '👤 Adult',   sub: 'Plain English' },
    { id: 'college', label: '🎓 College', sub: 'Nuanced' },
    { id: 'expert',  label: '🔬 Expert',  sub: 'Technical' },
  ];

  async function run() {
    setLoading(true); setResult(null);
    try {
      const r = await fetch('/api/explain', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: mode === 'paste' ? content : undefined, question: mode === 'question' ? question : undefined, level }),
      });
      setResult(await r.json());
    } catch { setResult({ error: 'Failed. Try again.' }); }
    setLoading(false);
  }

  const inp = { width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '0.7rem', padding: '0.7rem 0.9rem', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' };

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.2rem', fontWeight: 800 }}>🔎 Explain It</h2>
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>Paste anything confusing. MAX explains it at your level — and says when it's unsure.</p>
      </div>

      {!result && (
        <>
          {/* Mode toggle */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
            {[['paste','📋 Paste text'],['question','❓ Ask a question']].map(([id, lbl]) => (
              <button key={id} onClick={() => setMode(id)} style={{ flex: 1, background: mode === id ? '#1e1b4b' : '#f1f5f9', color: mode === id ? '#fff' : '#475569', border: 'none', borderRadius: '0.6rem', padding: '0.5rem', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}>{lbl}</button>
            ))}
          </div>

          {mode === 'paste'
            ? <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Paste a legal clause, medical report, tax form, code, contract, article — anything confusing…" style={{ ...inp, minHeight: 130, resize: 'vertical', marginBottom: '0.75rem' }} />
            : <input value={question} onChange={e => setQuestion(e.target.value)} onKeyDown={e => e.key === 'Enter' && run()} placeholder="What do you want explained? e.g. What is a variable rate mortgage?" style={{ ...inp, marginBottom: '0.75rem' }} />
          }

          {/* Level selector */}
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>Explain it like I'm…</div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
            {LEVELS.map(l => (
              <button key={l.id} onClick={() => setLevel(l.id)} style={{ background: level === l.id ? '#1e1b4b' : '#f1f5f9', color: level === l.id ? '#fff' : '#475569', border: '1.5px solid', borderColor: level === l.id ? '#1e1b4b' : '#e2e8f0', borderRadius: '0.6rem', padding: '0.4rem 0.7rem', cursor: 'pointer', textAlign: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: '0.82rem' }}>{l.label}</div>
                <div style={{ fontSize: '0.65rem', opacity: 0.7 }}>{l.sub}</div>
              </button>
            ))}
          </div>

          <button onClick={run} disabled={loading || (!content.trim() && !question.trim())} style={{ width: '100%', background: 'linear-gradient(135deg, #1e1b4b, #7c3aed)', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
            {loading ? 'Translating…' : '🔎 Explain This →'}
          </button>
        </>
      )}

      {loading && <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}><div style={{ fontSize: '2rem', animation: 'pulse 1.5s infinite', marginBottom: '0.5rem' }}>🧠</div><p style={{ margin: 0, fontWeight: 700 }}>Reading carefully…</p></div>}

      {result && !result.error && (
        <div>
          {/* Confidence + uncertainty banner */}
          {(result.uncertain_parts?.length > 0 || result.confidence < 80) && (
            <div style={{ background: '#fff7ed', border: '1.5px solid #fde68a', borderRadius: '1rem', padding: '0.85rem 1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#92400e', marginBottom: '0.35rem' }}>🤔 MAX isn't fully certain about these parts</div>
              {result.uncertain_parts?.map((u, i) => <div key={i} style={{ fontSize: '0.8rem', color: '#78350f', marginBottom: '0.2rem', lineHeight: 1.45 }}>• {u}</div>)}
              <div style={{ fontSize: '0.72rem', color: '#92400e', marginTop: '0.4rem', fontWeight: 600 }}>Confidence: {result.confidence}% — verify anything critical before acting on it.</div>
            </div>
          )}

          {/* Summary */}
          <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e1b4b)', borderRadius: '1rem', padding: '1rem 1.1rem', marginBottom: '0.75rem', color: '#fff' }}>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.3rem' }}>The Short Version</div>
            <div style={{ fontSize: '0.9rem', lineHeight: 1.55 }}>{result.summary}</div>
          </div>

          {/* Full explanation */}
          <div style={{ background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: '1rem', padding: '1rem 1.1rem', marginBottom: '0.75rem' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.5rem' }}>Full Explanation</div>
            <div style={{ fontSize: '0.87rem', color: '#1e293b', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{result.explanation}</div>
          </div>

          {/* Key terms */}
          {result.key_terms?.length > 0 && (
            <div style={{ background: '#f0f9ff', border: '1.5px solid #bae6fd', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.5rem' }}>Key Terms</div>
              {result.key_terms.map((t, i) => (
                <div key={i} style={{ marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.82rem', color: '#0c4a6e' }}>{t.term}: </span>
                  <span style={{ fontSize: '0.82rem', color: '#334155' }}>{t.means}</span>
                </div>
              ))}
            </div>
          )}

          {/* Watch out + How to verify */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.75rem' }}>
            {result.watch_out_for?.length > 0 && (
              <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: '1rem', padding: '0.85rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#dc2626', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>⚠️ Watch Out</div>
                {result.watch_out_for.map((w, i) => <div key={i} style={{ fontSize: '0.77rem', color: '#991b1b', lineHeight: 1.4, marginBottom: '0.2rem' }}>• {w}</div>)}
              </div>
            )}
            {result.how_to_verify?.length > 0 && (
              <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '1rem', padding: '0.85rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>✅ Verify With</div>
                {result.how_to_verify.map((v, i) => <div key={i} style={{ fontSize: '0.77rem', color: '#166534', lineHeight: 1.4, marginBottom: '0.2rem' }}>• {v}</div>)}
              </div>
            )}
          </div>

          <button onClick={() => setResult(null)} style={{ width: '100%', background: '#f1f5f9', border: 'none', borderRadius: '0.7rem', padding: '0.65rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', color: '#374151' }}>← Explain Something Else</button>
        </div>
      )}
      {result?.error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.9rem', padding: '0.9rem', color: '#dc2626', fontSize: '0.85rem' }}>{result.error} <button onClick={() => setResult(null)} style={{ border: 'none', background: 'none', color: '#dc2626', cursor: 'pointer', fontWeight: 700 }}>Try again</button></div>}
    </div>
  );
}

// ── Negotiate Tab ──────────────────────────────────────────────────────────────
function NegotiateTab() {
  const [form, setForm] = useState({ situation: '', your_goal: '', their_position: '', context: '' });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const EXAMPLES = [
    { situation: 'Salary negotiation for a new job offer', your_goal: '15% above their initial offer', their_position: 'They gave me an offer 10% below what I was expecting' },
    { situation: 'Negotiating the price of a used car at a dealership', your_goal: 'Get $3,000 off the sticker price', their_position: 'The salesperson said the price is "firm"' },
    { situation: 'Asking my landlord to fix issues before renewing my lease', your_goal: 'Get repairs done and keep rent the same', their_position: 'They want to raise rent 8%' },
  ];

  async function run() {
    setLoading(true); setResult(null);
    try {
      const r = await fetch('/api/negotiate', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setResult(await r.json());
    } catch { setResult({ error: 'Failed. Try again.' }); }
    setLoading(false);
  }

  const inp = (key, placeholder, multiline) => ({
    value: form[key], onChange: e => setForm(f => ({ ...f, [key]: e.target.value })), placeholder,
    style: { width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.65rem 0.8rem', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', resize: multiline ? 'vertical' : 'none', ...(multiline ? { minHeight: 70 } : {}) },
  });

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.2rem', fontWeight: 800 }}>🤝 Negotiate</h2>
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>Salary, car, contract, rent — MAX builds your full strategy.</p>
      </div>

      {!result && (
        <>
          <div style={{ background: '#fff', borderRadius: '1rem', padding: '1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', marginBottom: '0.75rem' }}>
            <div style={{ display: 'grid', gap: '0.6rem' }}>
              <div><div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.25rem' }}>What are you negotiating?</div><textarea {...inp('situation', 'e.g. Salary negotiation for a software engineering job at a startup', true)} /></div>
              <div><div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.25rem' }}>Your goal</div><input {...inp('your_goal', 'e.g. Get $10k more than their initial offer')} /></div>
              <div><div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.25rem' }}>What you know about their position (optional)</div><input {...inp('their_position', 'e.g. They said the budget is tight but really want to hire me')} /></div>
              <div><div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.25rem' }}>Any other context (optional)</div><input {...inp('context', 'e.g. I have a competing offer from another company')} /></div>
            </div>
            <button onClick={run} disabled={loading || !form.situation.trim()} style={{ width: '100%', marginTop: '0.75rem', background: 'linear-gradient(135deg, #14532d, #16a34a)', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
              {loading ? 'Building strategy…' : '🤝 Build My Strategy →'}
            </button>
          </div>

          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>Quick starts</div>
          {EXAMPLES.map((ex, i) => (
            <button key={i} onClick={() => setForm(f => ({ ...f, ...ex }))} style={{ display: 'block', width: '100%', textAlign: 'left', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.7rem', padding: '0.6rem 0.85rem', marginBottom: '0.4rem', cursor: 'pointer', fontSize: '0.82rem', color: '#334155' }}>
              🤝 {ex.situation}
            </button>
          ))}
        </>
      )}

      {loading && <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}><div style={{ fontSize: '2rem', animation: 'pulse 1.5s infinite', marginBottom: '0.5rem' }}>⚖️</div><p style={{ margin: 0, fontWeight: 700 }}>Reading the room…</p></div>}

      {result && !result.error && (
        <div>
          {/* Power read */}
          <div style={{ background: 'linear-gradient(135deg, #14532d, #16a34a)', borderRadius: '1rem', padding: '1rem 1.1rem', marginBottom: '0.75rem', color: '#fff' }}>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.6)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.3rem' }}>Power Read</div>
            <div style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>{result.power_read}</div>
            {result.hidden_leverage && <div style={{ marginTop: '0.5rem', background: 'rgba(255,255,255,0.15)', borderRadius: '0.6rem', padding: '0.5rem 0.7rem', fontSize: '0.78rem' }}>💡 {result.hidden_leverage}</div>}
          </div>

          {/* Moves */}
          {[
            { label: '🎯 Your Opening Move', value: result.opening_move, bg: '#fff', border: '#e2e8f0' },
            { label: '↩️ Their Likely Response', value: result.their_likely_response, bg: '#fef9c3', border: '#fde047', italic: true },
            { label: '✅ Your Counter', value: result.your_counter, bg: '#f0fdf4', border: '#86efac' },
            { label: '🚶 Walk Away When…', value: result.walk_away_point, bg: '#fef2f2', border: '#fca5a5' },
          ].map((s, i) => s.value && (
            <div key={i} style={{ background: s.bg, border: `1.5px solid ${s.border}`, borderRadius: '0.9rem', padding: '0.85rem 1rem', marginBottom: '0.55rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.35rem' }}>{s.label}</div>
              <div style={{ fontSize: '0.85rem', color: '#1e293b', lineHeight: 1.5, fontStyle: s.italic ? 'italic' : 'normal' }}>{s.value}</div>
            </div>
          ))}

          {/* Phrases */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.75rem' }}>
            {result.use_these_phrases?.length > 0 && (
              <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '1rem', padding: '0.85rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>✅ Use These</div>
                {result.use_these_phrases.map((p, i) => <div key={i} style={{ fontSize: '0.77rem', color: '#166534', lineHeight: 1.4, marginBottom: '0.25rem', fontStyle: 'italic' }}>"{p}"</div>)}
              </div>
            )}
            {result.never_say?.length > 0 && (
              <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: '1rem', padding: '0.85rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#dc2626', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>🚫 Never Say</div>
                {result.never_say.map((p, i) => <div key={i} style={{ fontSize: '0.77rem', color: '#991b1b', lineHeight: 1.4, marginBottom: '0.25rem' }}>• {p}</div>)}
              </div>
            )}
          </div>

          {/* Red lines */}
          {result.red_lines?.length > 0 && (
            <div style={{ background: '#fff7ed', border: '1.5px solid #fed7aa', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#c2410c', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>🛑 Red Lines — Don't Agree To These</div>
              {result.red_lines.map((r, i) => <div key={i} style={{ fontSize: '0.8rem', color: '#9a3412', lineHeight: 1.45, marginBottom: '0.2rem' }}>• {r}</div>)}
            </div>
          )}

          <button onClick={() => setResult(null)} style={{ width: '100%', background: '#f1f5f9', border: 'none', borderRadius: '0.7rem', padding: '0.65rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', color: '#374151' }}>← New Negotiation</button>
        </div>
      )}
      {result?.error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.9rem', padding: '0.9rem', color: '#dc2626', fontSize: '0.85rem' }}>{result.error}</div>}
    </div>
  );
}

// ── What If Tab (Decision Time Machine) ───────────────────────────────────────
function WhatIfTab() {
  const [form, setForm] = useState({ decision: '', current_situation: '', context: '' });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [openPeriod, setOpenPeriod] = useState('1_month');

  async function run() {
    setLoading(true); setResult(null);
    try {
      const r = await fetch('/api/whatif', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setResult(await r.json());
    } catch { setResult({ error: 'Failed. Try again.' }); }
    setLoading(false);
  }

  const PERIODS = [
    { id: '1_week', label: '1 Week' },
    { id: '1_month', label: '1 Month' },
    { id: '6_months', label: '6 Months' },
    { id: '1_year', label: '1 Year' },
  ];
  const SCENARIO_COLORS = { best: '#16a34a', likely: '#2563eb', worst: '#dc2626' };
  const SCENARIO_BG = { best: '#f0fdf4', likely: '#eff6ff', worst: '#fef2f2' };
  const SCENARIO_LABELS = { best: '🚀 Best Case', likely: '📊 Most Likely', worst: '⚠️ Worst Case' };

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.2rem', fontWeight: 800 }}>⏳ What If</h2>
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>Describe a decision. MAX projects what happens over time — before you commit.</p>
      </div>

      {!result && (
        <div style={{ background: '#fff', borderRadius: '1rem', padding: '1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)' }}>
          <div style={{ display: 'grid', gap: '0.6rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.25rem' }}>What decision are you considering?</div>
              <textarea value={form.decision} onChange={e => setForm(f => ({ ...f, decision: e.target.value }))} placeholder="e.g. Quit my job and start a freelance business&#10;e.g. Take out a $30k loan to buy equipment&#10;e.g. Move to a new city for a relationship" style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.65rem 0.8rem', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', resize: 'vertical', minHeight: 90 }} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.25rem' }}>Your current situation (optional)</div>
              <input value={form.current_situation} onChange={e => setForm(f => ({ ...f, current_situation: e.target.value }))} placeholder="e.g. Married, two kids, $15k savings, currently making $75k/yr" style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.65rem 0.8rem', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.25rem' }}>Additional context (optional)</div>
              <input value={form.context} onChange={e => setForm(f => ({ ...f, context: e.target.value }))} placeholder="e.g. I already have 3 potential clients lined up" style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.65rem 0.8rem', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
          </div>
          <button onClick={run} disabled={loading || !form.decision.trim()} style={{ width: '100%', marginTop: '0.75rem', background: 'linear-gradient(135deg, #1e1b4b, #4f46e5)', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
            {loading ? 'Projecting futures…' : '⏳ Project Outcomes →'}
          </button>
        </div>
      )}

      {loading && <div style={{ textAlign: 'center', padding: '2rem 1rem', marginTop: '0.75rem', color: '#64748b' }}><div style={{ fontSize: '2rem', animation: 'spin 2s linear infinite', marginBottom: '0.5rem' }}>⏳</div><p style={{ margin: 0, fontWeight: 700 }}>Running your futures…</p><p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem' }}>Best case, likely, and worst case.</p></div>}

      {result && !result.error && (
        <div>
          {/* Decision + tradeoff */}
          <div style={{ background: 'linear-gradient(135deg, #1e1b4b, #312e81)', borderRadius: '1rem', padding: '1rem 1.2rem', marginBottom: '0.75rem', color: '#fff' }}>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.25rem' }}>The Decision</div>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: '0.5rem' }}>{result.decision_summary}</div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.2rem' }}>The Real Tradeoff</div>
            <div style={{ fontSize: '0.83rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>{result.the_real_tradeoff}</div>
          </div>

          {/* Timeline nav */}
          <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.6rem' }}>
            {PERIODS.map(p => (
              <button key={p.id} onClick={() => setOpenPeriod(p.id)} style={{ flex: 1, background: openPeriod === p.id ? '#1e1b4b' : '#f1f5f9', color: openPeriod === p.id ? '#fff' : '#475569', border: 'none', borderRadius: '0.6rem', padding: '0.45rem 0.3rem', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}>{p.label}</button>
            ))}
          </div>

          {/* Scenario cards */}
          {result.timeline?.[openPeriod] && (
            <div style={{ display: 'grid', gap: '0.5rem', marginBottom: '0.75rem' }}>
              {['best','likely','worst'].map(s => (
                <div key={s} style={{ background: SCENARIO_BG[s], border: `1.5px solid`, borderColor: `${SCENARIO_COLORS[s]}40`, borderLeft: `4px solid ${SCENARIO_COLORS[s]}`, borderRadius: '0.9rem', padding: '0.8rem 1rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: SCENARIO_COLORS[s], textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.3rem' }}>{SCENARIO_LABELS[s]}</div>
                  <div style={{ fontSize: '0.85rem', color: '#1e293b', lineHeight: 1.5 }}>{result.timeline[openPeriod][s]}</div>
                </div>
              ))}
            </div>
          )}

          {/* Pivotal variable */}
          {result.pivotal_variable && (
            <div style={{ background: '#faf5ff', border: '1.5px solid #e9d5ff', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.6rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.3rem' }}>🎯 The Variable That Changes Everything</div>
              <div style={{ fontSize: '0.85rem', color: '#4c1d95', lineHeight: 1.5 }}>{result.pivotal_variable}</div>
            </div>
          )}

          {/* What if you wait */}
          {result.what_if_you_wait && (
            <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.6rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.3rem' }}>⏸ If You Wait 30 Days…</div>
              <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.5 }}>{result.what_if_you_wait}</div>
            </div>
          )}

          {/* MAX recommendation */}
          {result.max_recommendation && (
            <div style={{ background: '#0f172a', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.75rem', color: '#fff' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.3rem' }}>MAX's Call</div>
              <div style={{ fontSize: '0.88rem', lineHeight: 1.55, color: 'rgba(255,255,255,0.9)' }}>{result.max_recommendation}</div>
            </div>
          )}

          {/* Irreversible elements */}
          {result.irreversible_elements?.length > 0 && (
            <div style={{ background: '#fff7ed', border: '1.5px solid #fed7aa', borderRadius: '1rem', padding: '0.85rem 1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#c2410c', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>🔒 Can't Undo</div>
              {result.irreversible_elements.map((e, i) => <div key={i} style={{ fontSize: '0.8rem', color: '#9a3412', lineHeight: 1.4, marginBottom: '0.2rem' }}>• {e}</div>)}
            </div>
          )}

          <button onClick={() => { setResult(null); setForm({ decision: '', current_situation: '', context: '' }); }} style={{ width: '100%', background: '#f1f5f9', border: 'none', borderRadius: '0.7rem', padding: '0.65rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', color: '#374151' }}>← Try Another Decision</button>
        </div>
      )}
      {result?.error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.9rem', padding: '0.9rem', color: '#dc2626', fontSize: '0.85rem', marginTop: '0.75rem' }}>{result.error}</div>}
    </div>
  );
}

// ── Invent Tab (Invention Engine) ─────────────────────────────────────────────
function InventTab() {
  const [mode, setMode] = useState('problem'); // 'problem' | 'combine'
  const [problem, setProblem] = useState('');
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [context, setContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [expanded, setExpanded] = useState(null);

  const FEASIBILITY_CONFIG = {
    high:            { label: 'High',            color: '#16a34a', bg: '#f0fdf4' },
    medium:          { label: 'Medium',          color: '#d97706', bg: '#fff7ed' },
    low:             { label: 'Low',             color: '#dc2626', bg: '#fef2f2' },
    very_speculative:{ label: 'Very Speculative', color: '#7c3aed', bg: '#faf5ff' },
  };

  async function run() {
    setLoading(true); setResult(null); setExpanded(null);
    try {
      const r = await fetch('/api/invent', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problem: mode === 'problem' ? problem : undefined, field_a: mode === 'combine' ? fieldA : undefined, field_b: mode === 'combine' ? fieldB : undefined, context }),
      });
      const d = await r.json();
      setResult(d);
      setExpanded(0);
    } catch { setResult({ error: 'Failed. Try again.' }); }
    setLoading(false);
  }

  const EXAMPLES_PROBLEM = [
    'People forget to take their medication consistently',
    'Small restaurants waste a lot of food every night',
    'Remote workers feel isolated and disconnected from their team',
  ];
  const EXAMPLES_COMBINE = [
    ['Beekeeping', 'Technology'],
    ['Sleep science', 'Interior design'],
    ['Ancient philosophy', 'App development'],
  ];

  const inp = { border: '1.5px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.65rem 0.8rem', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', width: '100%' };

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.2rem', fontWeight: 800 }}>⚗️ Invent</h2>
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>MAX combines ideas across fields to generate novel concepts — and labels what's proven vs. speculative.</p>
      </div>

      {!result && (
        <>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
            {[['problem','🔧 Solve a problem'],['combine','⚡ Combine fields']].map(([id, lbl]) => (
              <button key={id} onClick={() => setMode(id)} style={{ flex: 1, background: mode === id ? '#1e1b4b' : '#f1f5f9', color: mode === id ? '#fff' : '#475569', border: 'none', borderRadius: '0.6rem', padding: '0.5rem', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}>{lbl}</button>
            ))}
          </div>

          <div style={{ background: '#fff', borderRadius: '1rem', padding: '1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', marginBottom: '0.75rem' }}>
            {mode === 'problem' ? (
              <textarea value={problem} onChange={e => setProblem(e.target.value)} placeholder="Describe the problem you want to solve…&#10;&#10;e.g. People forget to take medication&#10;e.g. Small restaurants waste too much food&#10;e.g. Kids struggle to stay focused while studying" style={{ ...inp, minHeight: 100, resize: 'vertical', marginBottom: '0.5rem' }} />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <div><div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', marginBottom: '0.2rem' }}>Field A</div><input value={fieldA} onChange={e => setFieldA(e.target.value)} placeholder="e.g. Drones" style={inp} /></div>
                <div><div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', marginBottom: '0.2rem' }}>Field B</div><input value={fieldB} onChange={e => setFieldB(e.target.value)} placeholder="e.g. Mental health" style={inp} /></div>
              </div>
            )}
            <input value={context} onChange={e => setContext(e.target.value)} placeholder="Context (optional) — industry, constraints, target market…" style={{ ...inp, marginBottom: '0.75rem' }} />
            <button onClick={run} disabled={loading || (mode === 'problem' ? !problem.trim() : !fieldA.trim())} style={{ width: '100%', background: 'linear-gradient(135deg, #1e1b4b, #7c3aed)', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
              {loading ? 'Inventing…' : '⚗️ Generate Ideas →'}
            </button>
          </div>

          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>Try combining…</div>
          {EXAMPLES_COMBINE.map(([a, b], i) => (
            <button key={i} onClick={() => { setMode('combine'); setFieldA(a); setFieldB(b); }} style={{ display: 'block', width: '100%', textAlign: 'left', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.7rem', padding: '0.55rem 0.85rem', marginBottom: '0.35rem', cursor: 'pointer', fontSize: '0.82rem', color: '#334155' }}>
              ⚡ {a} + {b}
            </button>
          ))}
        </>
      )}

      {loading && <div style={{ textAlign: 'center', padding: '2rem', marginTop: '0.75rem' }}><div style={{ fontSize: '2.5rem', animation: 'spin 2s linear infinite', marginBottom: '0.5rem' }}>⚗️</div><p style={{ margin: 0, fontWeight: 700, color: '#1e293b' }}>Combining ideas across fields…</p><p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#64748b' }}>MAX is thinking across disciplines.</p></div>}

      {result && !result.error && (
        <div>
          {/* Unexpected connection */}
          {result.unexpected_connection && (
            <div style={{ background: 'linear-gradient(135deg, #1e1b4b, #7c3aed)', borderRadius: '1rem', padding: '1rem 1.1rem', marginBottom: '0.75rem', color: '#fff' }}>
              <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.3rem' }}>⚡ Unexpected Connection</div>
              <div style={{ fontSize: '0.88rem', lineHeight: 1.55 }}>{result.unexpected_connection}</div>
            </div>
          )}

          {/* Invention cards */}
          {(result.inventions || []).map((inv, i) => {
            const fc = FEASIBILITY_CONFIG[inv.feasibility] || FEASIBILITY_CONFIG.medium;
            const isOpen = expanded === i;
            return (
              <div key={i} style={{ background: '#fff', borderRadius: '1rem', marginBottom: '0.65rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', overflow: 'hidden' }}>
                <div onClick={() => setExpanded(isOpen ? null : i)} style={{ padding: '1rem 1.1rem', cursor: 'pointer' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#1e293b' }}>{inv.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.15rem', fontStyle: 'italic' }}>{inv.tagline}</div>
                    </div>
                    <div style={{ background: fc.bg, color: fc.color, border: `1.5px solid ${fc.color}30`, borderRadius: '2rem', padding: '0.2rem 0.6rem', fontSize: '0.7rem', fontWeight: 700, flexShrink: 0 }}>{fc.label}</div>
                  </div>
                </div>
                {isOpen && (
                  <div style={{ borderTop: '1px solid #f1f5f9', padding: '0.85rem 1.1rem' }}>
                    <div style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-wrap', marginBottom: '0.75rem' }}>{inv.concept}</div>
                    {[
                      { label: '🔗 Inspired By', val: inv.inspired_by },
                      { label: '🏪 Closest Existing', val: inv.what_exists_already },
                      { label: '✨ What\'s New', val: inv.what_is_new },
                      { label: '🎯 Feasibility', val: inv.feasibility_reason },
                      { label: '👣 First Step', val: inv.first_step, highlight: true },
                    ].filter(s => s.val).map((s, j) => (
                      <div key={j} style={{ marginBottom: '0.5rem', background: s.highlight ? '#f0fdf4' : '#f8fafc', borderRadius: '0.6rem', padding: '0.55rem 0.7rem' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#475569', marginBottom: '0.15rem' }}>{s.label}</div>
                        <div style={{ fontSize: '0.81rem', color: '#1e293b', lineHeight: 1.45 }}>{s.val}</div>
                      </div>
                    ))}
                    <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontStyle: 'italic', marginTop: '0.25rem' }}>Labels in the concept: [FACT] = proven · [POSSIBLE] = feasible but unbuilt · [SPECULATIVE] = unproven · [NEEDS RESEARCH] = MAX uncertain</div>
                  </div>
                )}
              </div>
            );
          })}

          <button onClick={() => { setResult(null); setProblem(''); setFieldA(''); setFieldB(''); setContext(''); }} style={{ width: '100%', background: '#f1f5f9', border: 'none', borderRadius: '0.7rem', padding: '0.65rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', color: '#374151' }}>← Invent Something Else</button>
        </div>
      )}
      {result?.error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.9rem', padding: '0.9rem', color: '#dc2626', fontSize: '0.85rem', marginTop: '0.75rem' }}>{result.error}</div>}
    </div>
  );
}

// ── Life Dashboard Tab ────────────────────────────────────────────────────────
function LifeTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actLog, setActLog] = useState([]);
  const [showLog, setShowLog] = useState(false);
  const [clearingLog, setClearingLog] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch('/api/life-dashboard', { credentials: 'include' });
      const d = await r.json();
      setData(d);
      setActLog(d.recent_activity || []);
    } catch (e) { maxToast('Life dashboard: ' + (e.message || 'failed to load')); }
    setLoading(false);
  }

  async function clearLog() {
    setClearingLog(true);
    try {
      await fetch('/api/activity', { method: 'DELETE', credentials: 'include' });
      setActLog([]);
    } catch (e) { maxToast('Activity log: ' + (e.message || 'failed to clear')); }
    setClearingLog(false);
  }

  const PRIORITY_COLORS = { high: '#dc2626', medium: '#d97706', low: '#64748b' };
  const PRIORITY_BG     = { high: '#fef2f2', medium: '#fff7ed', low: '#f8fafc' };
  const PRIORITY_BORDER = { high: '#fca5a5', medium: '#fed7aa', low: '#e2e8f0' };
  const CAT_ICONS = {
    projects: '🗂', money: '💰', health: '🏃', learning: '📚',
    personal: '🧘', home: '🏠', family: '👨‍👩‍👧', urgent: '🚨', general: '•',
  };

  if (loading) return (
    <div style={{ paddingTop: '3rem', textAlign: 'center' }}>
      <div style={{ fontSize: '2.5rem', animation: 'pulse 1.5s infinite', marginBottom: '0.75rem' }}>🌐</div>
      <p style={{ fontWeight: 700, color: '#1e293b', margin: 0 }}>MAX is mapping your life…</p>
      <p style={{ color: '#94a3b8', fontSize: '0.78rem', margin: '0.25rem 0 0' }}>Pulling together everything it knows about you.</p>
    </div>
  );

  if (!data) return (
    <div style={{ paddingTop: '2rem', textAlign: 'center', color: '#94a3b8' }}>
      <p>Could not load dashboard. <button onClick={load} style={{ border: 'none', background: 'none', color: '#7c3aed', cursor: 'pointer', fontWeight: 700 }}>Try again</button></p>
    </div>
  );

  const { greeting, attention_items = [], wins = [], quiet_zones = [], max_insight, stats = {} } = data;

  return (
    <div style={{ paddingTop: '1rem' }}>

      {/* Hero greeting */}
      <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e1b4b, #312e81)', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', marginBottom: '1.1rem', color: '#fff', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, background: 'rgba(124,58,237,0.2)', borderRadius: '50%' }} />
        <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.3rem' }}>
          {new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' })}
        </div>
        <div style={{ fontSize: '1.35rem', fontWeight: 900, lineHeight: 1.2, position: 'relative' }}>{greeting}</div>

        {/* Stat pills */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
          {[
            { label: `${stats.active_projects} projects`, icon: '🗂' },
            { label: `${stats.open_tasks} tasks`, icon: '✅' },
            stats.net !== 0 && { label: `$${Math.abs(stats.net).toFixed(0)} ${stats.net >= 0 ? 'ahead' : 'over'}`, icon: stats.net >= 0 ? '📈' : '📉' },
            stats.grocery_items > 0 && { label: `${stats.grocery_items} grocery`, icon: '🛒' },
            stats.memory_facts > 0 && { label: `${stats.memory_facts} memories`, icon: '🧠' },
          ].filter(Boolean).map((s, i) => (
            <div key={i} style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '2rem', padding: '0.2rem 0.6rem', fontSize: '0.72rem', fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>
              {s.icon} {s.label}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
          <button onClick={load} style={{ background: 'rgba(255,255,255,0.12)', border: 'none', borderRadius: '0.5rem', padding: '0.3rem 0.65rem', fontSize: '0.72rem', fontWeight: 600, color: 'rgba(255,255,255,0.7)', cursor: 'pointer' }}>🔄 Refresh</button>
        </div>
      </div>

      {/* MAX Insight */}
      {max_insight && (
        <div style={{ background: '#faf5ff', border: '1.5px solid #e9d5ff', borderRadius: '1rem', padding: '0.85rem 1rem', marginBottom: '1rem' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.3rem' }}>💡 MAX Noticed</div>
          <div style={{ fontSize: '0.85rem', color: '#4c1d95', lineHeight: 1.55 }}>{max_insight}</div>
        </div>
      )}

      {/* Attention Items */}
      {attention_items.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>What Needs Your Attention</div>
          {attention_items.map((item, i) => (
            <div key={item.id || i} style={{
              background: PRIORITY_BG[item.priority] || '#f8fafc',
              border: `1.5px solid ${PRIORITY_BORDER[item.priority] || '#e2e8f0'}`,
              borderLeft: `4px solid ${PRIORITY_COLORS[item.priority] || '#94a3b8'}`,
              borderRadius: '0.9rem', padding: '0.9rem 1rem', marginBottom: '0.55rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.25rem' }}>
                    <span style={{ fontSize: '1rem' }}>{CAT_ICONS[item.category] || '•'}</span>
                    <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#1e293b' }}>{item.title}</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.45, marginBottom: '0.35rem' }}>{item.why}</div>
                  {item.action && (
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: PRIORITY_COLORS[item.priority] || '#64748b' }}>→ {item.action}</div>
                  )}
                </div>
                {item.confidence && (
                  <div style={{ flexShrink: 0, textAlign: 'center', minWidth: 38 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 900, color: item.confidence >= 80 ? '#16a34a' : item.confidence >= 60 ? '#d97706' : '#94a3b8' }}>{item.confidence}%</div>
                    <div style={{ fontSize: '0.6rem', color: '#94a3b8', fontWeight: 600 }}>sure</div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Wins + Quiet Zones */}
      {(wins.length > 0 || quiet_zones.length > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: wins.length && quiet_zones.length ? '1fr 1fr' : '1fr', gap: '0.6rem', marginBottom: '1rem' }}>
          {wins.length > 0 && (
            <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '1rem', padding: '0.85rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>🏆 Going Well</div>
              {wins.map((w, i) => <div key={i} style={{ fontSize: '0.78rem', color: '#166534', lineHeight: 1.4, marginBottom: '0.2rem' }}>• {w}</div>)}
            </div>
          )}
          {quiet_zones.length > 0 && (
            <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '1rem', padding: '0.85rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>✅ Handled</div>
              {quiet_zones.map((q, i) => <div key={i} style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.4, marginBottom: '0.2rem' }}>• {q}</div>)}
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {attention_items.length === 0 && (
        <div style={{ background: '#f8fafc', border: '1.5px dashed #e2e8f0', borderRadius: '1rem', padding: '1.5rem', textAlign: 'center', marginBottom: '1rem' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🌱</div>
          <p style={{ margin: 0, fontWeight: 700, color: '#1e293b' }}>Nothing urgent right now</p>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>Add memories, projects, or notes and MAX will start surfacing what matters.</p>
        </div>
      )}

      {/* Activity Log */}
      <div style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <button onClick={() => setShowLog(s => !s)} style={{ background: 'none', border: 'none', fontWeight: 800, fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', cursor: 'pointer' }}>
            📋 Activity Log {showLog ? '▲' : '▼'}
          </button>
          {showLog && actLog.length > 0 && (
            <button onClick={clearLog} disabled={clearingLog} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}>{clearingLog ? 'Clearing…' : 'Clear log'}</button>
          )}
        </div>

        {showLog && (
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.9rem', overflow: 'hidden' }}>
            {actLog.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem' }}>No activity recorded yet.</div>
            ) : (
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                {actLog.map((a, i) => (
                  <div key={i} style={{ display: 'flex', gap: '0.6rem', padding: '0.55rem 0.9rem', borderBottom: i < actLog.length - 1 ? '1px solid #f1f5f9' : 'none', alignItems: 'flex-start' }}>
                    <span style={{ fontSize: '0.7rem', color: '#94a3b8', flexShrink: 0, paddingTop: '0.1rem', minWidth: 60, fontVariantNumeric: 'tabular-nums' }}>
                      {new Date(a.created_at).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                    </span>
                    <div>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>{a.action}</span>
                      {a.detail && <span style={{ fontSize: '0.78rem', color: '#64748b', marginLeft: '0.35rem' }}>{a.detail}</span>}
                      <span style={{ fontSize: '0.68rem', color: '#94a3b8', marginLeft: '0.35rem', textTransform: 'uppercase' }}>{a.category}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Idea Tab ──────────────────────────────────────────────────────────────────
function IdeaTab() {
  const [idea, setIdea] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [followupAnswers, setFollowupAnswers] = useState({});
  const [followupMode, setFollowupMode] = useState(false);
  const [deepLoading, setDeepLoading] = useState(false);
  const resultRef = React.useRef(null);

  const VERDICT_CONFIG = {
    go:    { label: 'Go For It',   color: '#16a34a', bg: 'linear-gradient(135deg, #14532d, #16a34a)', icon: '🚀' },
    maybe: { label: 'Think Twice', color: '#d97706', bg: 'linear-gradient(135deg, #78350f, #d97706)', icon: '🤔' },
    pass:  { label: 'Hard Pass',   color: '#dc2626', bg: 'linear-gradient(135deg, #7f1d1d, #dc2626)', icon: '🛑' },
  };

  async function evaluate(isDeepDive = false) {
    if (!idea.trim()) return;
    isDeepDive ? setDeepLoading(true) : setLoading(true);
    setResult(null);
    try {
      const r = await fetch('/api/idea/evaluate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea,
          followup_answers: isDeepDive ? followupAnswers : undefined,
        }),
      });
      const d = await r.json();
      setResult(d);
      setFollowupMode(false);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch {
      setResult({ error: 'Something went wrong. Try again.' });
    }
    isDeepDive ? setDeepLoading(false) : setLoading(false);
  }

  function reset() {
    setIdea(''); setResult(null); setFollowupAnswers({}); setFollowupMode(false);
  }

  const vc = result ? (VERDICT_CONFIG[result.verdict] || VERDICT_CONFIG.maybe) : null;

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.2rem', fontWeight: 800 }}>💡 Idea Advisor</h2>
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>MAX gives you the honest truth — not hype.</p>
      </div>

      {/* Input */}
      {!result && (
        <div style={{ background: '#fff', borderRadius: '1rem', padding: '1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', marginBottom: '1rem' }}>
          <textarea
            value={idea}
            onChange={e => setIdea(e.target.value)}
            placeholder="Describe your idea…&#10;&#10;e.g. I want to start a food truck that sells gourmet grilled cheese sandwiches downtown&#10;e.g. I'm thinking about quitting my job to sell digital templates online&#10;e.g. Building an app that connects dog owners with local dog walkers"
            style={{ width: '100%', border: 'none', outline: 'none', resize: 'none', fontSize: '0.92rem', lineHeight: 1.65, color: '#1e293b', background: 'transparent', fontFamily: 'inherit', minHeight: 130, boxSizing: 'border-box' }}
          />
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem', marginTop: '0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>MAX will be direct. No cheerleading.</span>
            <button
              onClick={() => evaluate(false)}
              disabled={!idea.trim() || loading}
              style={{ background: idea.trim() ? 'linear-gradient(135deg, #1e1b4b, #7c3aed)' : '#e2e8f0', color: idea.trim() ? '#fff' : '#94a3b8', border: 'none', borderRadius: '0.7rem', padding: '0.6rem 1.3rem', fontWeight: 800, fontSize: '0.9rem', cursor: idea.trim() ? 'pointer' : 'default' }}
            >
              {loading ? 'Thinking…' : 'Evaluate →'}
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '1rem', padding: '2rem', textAlign: 'center', color: '#64748b' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem', animation: 'pulse 1.5s infinite' }}>🧠</div>
          <p style={{ margin: 0, fontWeight: 700, color: '#1e293b' }}>MAX is thinking honestly…</p>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem' }}>No sugarcoating.</p>
        </div>
      )}

      {/* Results */}
      {result && !result.error && (
        <div ref={resultRef}>
          {/* Verdict hero */}
          <div style={{ background: vc.bg, borderRadius: '1.25rem', padding: '1.25rem 1.5rem', marginBottom: '1rem', color: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '1.6rem' }}>{vc.icon}</span>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.65)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>MAX's Verdict</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 900 }}>{vc.label}</div>
              </div>
              <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
                <div style={{ fontSize: '2.2rem', fontWeight: 900, lineHeight: 1 }}>{result.score}<span style={{ fontSize: '1rem', opacity: 0.7 }}>/10</span></div>
              </div>
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'rgba(255,255,255,0.92)', lineHeight: 1.4, marginBottom: '0.35rem' }}>{result.verdict_headline}</div>
            {result.score_reason && <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.7)' }}>{result.score_reason}</div>}
          </div>

          {/* MAX's Take */}
          {result.max_take && (
            <div style={{ background: '#1e1b4b', borderRadius: '1rem', padding: '1rem 1.1rem', marginBottom: '0.75rem', color: '#fff' }}>
              <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.4rem' }}>MAX's Take</div>
              <div style={{ fontSize: '0.88rem', lineHeight: 1.65, color: 'rgba(255,255,255,0.9)' }}>{result.max_take}</div>
            </div>
          )}

          {/* The Real Question */}
          {result.the_real_question && (
            <div style={{ background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '1rem', padding: '0.9rem 1.1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#92400e', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.35rem' }}>The Real Question</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', lineHeight: 1.5 }}>"{result.the_real_question}"</div>
            </div>
          )}

          {/* Pros and Cons side by side */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.75rem' }}>
            {/* Pros */}
            <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '1rem', padding: '0.9rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#15803d', marginBottom: '0.5rem' }}>✅ Pros</div>
              {(result.pros || []).map((p, i) => (
                <div key={i} style={{ fontSize: '0.78rem', color: '#166534', lineHeight: 1.45, marginBottom: '0.35rem', paddingLeft: '0.6rem', borderLeft: '2px solid #86efac' }}>{p}</div>
              ))}
            </div>
            {/* Cons */}
            <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: '1rem', padding: '0.9rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#dc2626', marginBottom: '0.5rem' }}>❌ Cons</div>
              {(result.cons || []).map((c, i) => (
                <div key={i} style={{ fontSize: '0.78rem', color: '#991b1b', lineHeight: 1.45, marginBottom: '0.35rem', paddingLeft: '0.6rem', borderLeft: '2px solid #fca5a5' }}>{c}</div>
              ))}
            </div>
          </div>

          {/* Risks */}
          {(result.risks || []).length > 0 && (
            <div style={{ background: '#fff7ed', border: '1.5px solid #fed7aa', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#c2410c', marginBottom: '0.5rem' }}>⚠️ Risks to Know</div>
              {result.risks.map((r, i) => (
                <div key={i} style={{ fontSize: '0.8rem', color: '#9a3412', lineHeight: 1.5, marginBottom: '0.3rem' }}>• {r}</div>
              ))}
            </div>
          )}

          {/* Follow-up questions */}
          {(result.follow_up_questions || []).length > 0 && !followupMode && (
            <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1e293b', marginBottom: '0.4rem' }}>🤔 MAX wants to know more</div>
              {result.follow_up_questions.map((q, i) => (
                <div key={i} style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '0.25rem' }}>• {q}</div>
              ))}
              <button
                onClick={() => setFollowupMode(true)}
                style={{ background: '#1e1b4b', color: '#fff', border: 'none', borderRadius: '0.6rem', padding: '0.45rem 0.9rem', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', marginTop: '0.6rem' }}
              >
                Answer &amp; get deeper analysis →
              </button>
            </div>
          )}

          {/* Follow-up answer form */}
          {followupMode && (result.follow_up_questions || []).length > 0 && (
            <div style={{ background: '#f8fafc', border: '1.5px solid #c7d2fe', borderRadius: '1rem', padding: '1rem', marginBottom: '0.75rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.75rem' }}>Answer MAX's questions for a deeper read:</div>
              {result.follow_up_questions.map((q, i) => (
                <div key={i} style={{ marginBottom: '0.75rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>{q}</div>
                  <input
                    value={followupAnswers[q] || ''}
                    onChange={e => setFollowupAnswers(a => ({ ...a, [q]: e.target.value }))}
                    placeholder="Your answer…"
                    style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.55rem 0.75rem', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
              ))}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  onClick={() => evaluate(true)}
                  disabled={deepLoading}
                  style={{ background: 'linear-gradient(135deg, #1e1b4b, #7c3aed)', color: '#fff', border: 'none', borderRadius: '0.6rem', padding: '0.6rem 1.1rem', fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer' }}
                >
                  {deepLoading ? 'Re-evaluating…' : '🔍 Go deeper'}
                </button>
                <button onClick={() => setFollowupMode(false)} style={{ background: '#e2e8f0', border: 'none', borderRadius: '0.6rem', padding: '0.6rem 0.9rem', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', color: '#374151' }}>Cancel</button>
              </div>
            </div>
          )}

          {/* Actions */}
          <button onClick={reset} style={{ background: 'linear-gradient(135deg, #1e1b4b, #7c3aed)', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem 1.2rem', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer', width: '100%' }}>
            💡 Evaluate Another Idea
          </button>
        </div>
      )}

      {result?.error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '1rem', padding: '1rem', color: '#dc2626', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
          {result.error}
          <button onClick={reset} style={{ display: 'block', marginTop: '0.5rem', background: 'none', border: 'none', color: '#dc2626', textDecoration: 'underline', cursor: 'pointer', fontSize: '0.82rem' }}>Try again</button>
        </div>
      )}
    </div>
  );
}

// ── Mission Tab (Autonomous Agent) ────────────────────────────────────────────
function MissionTab() {
  const [phase, setPhase] = useState('input'); // input | clarifying | running | needs_approval | complete | error
  const [goal, setGoal] = useState('');
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [log, setLog] = useState([]);
  const [needsApproval, setNeedsApproval] = useState([]);
  const [summary, setSummary] = useState('');
  const [planSummary, setPlanSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [approved, setApproved] = useState([]);
  const logRef = React.useRef(null);

  // Example missions the user can tap
  const EXAMPLES = [
    'Write a business plan for my plumbing company',
    'Plan my kitchen renovation project',
    'Help me prepare for a job interview at a tech company',
    'Research the best CRM tools for small contractors',
    'Create a social media strategy for my landscaping business',
    'Draft a professional email to follow up with a client who hasn\'t paid',
    'Build a weekly budget plan for a family of 4',
    'Research electric vehicles under $40,000',
  ];

  async function runAgent(currentPhase = 'start', currentAnswers = {}) {
    setLoading(true);
    if (currentPhase === 'start') setPhase('running');
    try {
      const r = await fetch('/api/agent/run', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal,
          answers: currentAnswers,
          approved,
          phase: currentPhase,
        }),
      });
      const d = await r.json();
      if (d.phase === 'clarify') {
        setQuestions(d.questions || []);
        setAnswers({});
        setPhase('clarifying');
      } else if (d.phase === 'complete' || d.phase === 'needs_approval') {
        setLog(d.log || []);
        setNeedsApproval(d.needs_approval || []);
        setSummary(d.summary || '');
        setPlanSummary(d.plan_summary || '');
        setPhase(d.phase);
        setTimeout(() => logRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      } else if (d.phase === 'error') {
        setSummary(d.error || 'Something went wrong.');
        setPhase('error');
      }
    } catch {
      setSummary('Connection error. Please try again.');
      setPhase('error');
    }
    setLoading(false);
  }

  function handleApprove(stepId) {
    const next = [...approved, stepId];
    setApproved(next);
    const remaining = needsApproval.filter(s => !next.includes(s.id));
    setNeedsApproval(remaining);
    if (remaining.length === 0) {
      // re-run with all approved
      runAgent('start', answers);
    }
  }

  function reset() {
    setPhase('input'); setGoal(''); setQuestions([]); setAnswers({});
    setLog([]); setNeedsApproval([]); setSummary(''); setPlanSummary(''); setApproved([]);
  }

  const TOOL_ICONS = {
    research: '🔍', draft: '✍️', analyze: '🧠', save_note: '📝',
    save_memory: '🧠', create_project: '🗂', email_draft: '📬',
    web_action: '🌐', human: '👤',
  };
  const STATUS_ICON = { done: '✅', error: '❌', pending_approval: '⏳', human_required: '👤' };
  const STATUS_COLOR = { done: '#22c55e', error: '#ef4444', pending_approval: '#f59e0b', human_required: '#94a3b8' };

  return (
    <div style={{ paddingTop: '1rem' }}>
      {/* Header */}
      <div style={{ marginBottom: '1.25rem' }}>
        <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.25rem', fontWeight: 800 }}>🚀 Mission Mode</h2>
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>Give MAX a goal. It plans, executes, and reports back.</p>
      </div>

      {/* ── INPUT PHASE ── */}
      {phase === 'input' && (
        <div>
          <div style={{ background: '#fff', borderRadius: '1rem', padding: '1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', marginBottom: '1rem' }}>
            <textarea
              value={goal}
              onChange={e => setGoal(e.target.value)}
              placeholder="Tell MAX what you want to accomplish…&#10;&#10;e.g. Build a website for my plumbing company&#10;e.g. Plan my kitchen renovation&#10;e.g. Draft a follow-up email to a client who hasn't paid"
              style={{ width: '100%', border: 'none', outline: 'none', resize: 'none', fontSize: '0.95rem', lineHeight: 1.6, color: '#1e293b', background: 'transparent', fontFamily: 'inherit', minHeight: 100, boxSizing: 'border-box' }}
            />
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>MAX will ask only what it needs, then get to work.</span>
              <button
                onClick={() => runAgent('start')}
                disabled={!goal.trim() || loading}
                style={{ background: goal.trim() ? 'linear-gradient(135deg, #7c3aed, #4f46e5)' : '#e2e8f0', color: goal.trim() ? '#fff' : '#94a3b8', border: 'none', borderRadius: '0.7rem', padding: '0.6rem 1.2rem', fontWeight: 800, fontSize: '0.9rem', cursor: goal.trim() ? 'pointer' : 'default', transition: 'all 0.2s' }}
              >
                Launch →
              </button>
            </div>
          </div>

          {/* Example missions */}
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.5rem' }}>Try asking MAX to…</div>
          <div style={{ display: 'grid', gap: '0.4rem' }}>
            {EXAMPLES.map((ex, i) => (
              <button key={i} onClick={() => setGoal(ex)} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.7rem', padding: '0.55rem 0.85rem', textAlign: 'left', fontSize: '0.82rem', color: '#334155', cursor: 'pointer', transition: 'background 0.15s' }}>
                {ex}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── RUNNING PHASE ── */}
      {phase === 'running' && (
        <div style={{ background: 'linear-gradient(135deg, #1e1b4b, #4c1d95)', borderRadius: '1.25rem', padding: '2rem', textAlign: 'center', color: '#fff' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem', animation: 'spin 2s linear infinite' }}>⚙️</div>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '1.05rem' }}>MAX is working on it…</p>
          <p style={{ margin: '0.4rem 0 0', fontSize: '0.82rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.5, maxWidth: 280, marginLeft: 'auto', marginRight: 'auto' }}>{goal}</p>
        </div>
      )}

      {/* ── CLARIFYING PHASE ── */}
      {phase === 'clarifying' && (
        <div>
          <div style={{ background: 'linear-gradient(135deg, #0c4a6e, #0ea5e9)', borderRadius: '1rem', padding: '1rem 1.2rem', marginBottom: '1rem', color: '#fff' }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.25rem' }}>MAX has a couple of quick questions</div>
            <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.8)' }}>{goal}</div>
          </div>
          <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem' }}>
            {questions.map((q, i) => (
              <div key={i} style={{ background: '#fff', borderRadius: '0.9rem', padding: '0.9rem 1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)' }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1e293b', marginBottom: '0.5rem' }}>{q}</div>
                <input
                  value={answers[q] || ''}
                  onChange={e => setAnswers(a => ({ ...a, [q]: e.target.value }))}
                  placeholder="Your answer…"
                  style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.55rem 0.75rem', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => { setPhase('running'); runAgent('clarify', answers); }}
              disabled={loading || questions.some(q => !answers[q]?.trim())}
              style={{ flex: 1, background: 'linear-gradient(135deg, #7c3aed, #4f46e5)', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}
            >
              {loading ? 'Working…' : 'Let MAX proceed →'}
            </button>
            <button onClick={reset} style={{ background: '#e2e8f0', border: 'none', borderRadius: '0.7rem', padding: '0.7rem 1rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', color: '#374151' }}>Cancel</button>
          </div>
        </div>
      )}

      {/* ── RESULTS (complete or needs_approval) ── */}
      {(phase === 'complete' || phase === 'needs_approval') && (
        <div ref={logRef}>
          {/* Status bar */}
          <div style={{ background: phase === 'complete' ? 'linear-gradient(135deg, #14532d, #16a34a)' : 'linear-gradient(135deg, #78350f, #f59e0b)', borderRadius: '1rem', padding: '1rem 1.2rem', marginBottom: '1rem', color: '#fff' }}>
            <div style={{ fontWeight: 800, fontSize: '0.95rem', marginBottom: '0.15rem' }}>
              {phase === 'complete' ? '✅ Mission Complete' : '⏳ Waiting on Your Approval'}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>{summary}</div>
          </div>

          {/* Goal recap */}
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Goal</div>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b', marginBottom: '1rem', padding: '0.5rem 0.75rem', background: '#f8fafc', borderRadius: '0.6rem' }}>{goal}</div>

          {/* Approval items */}
          {needsApproval.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Needs Your Go-Ahead</div>
              {needsApproval.map(step => (
                <div key={step.id} style={{ background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.6rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#1e293b' }}>{TOOL_ICONS[step.tool] || '•'} {step.title}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>{step.description}</div>
                      {step.params?.content && (
                        <div style={{ marginTop: '0.5rem', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '0.6rem', padding: '0.6rem 0.75rem', fontSize: '0.78rem', color: '#334155', whiteSpace: 'pre-wrap', lineHeight: 1.5, maxHeight: 120, overflow: 'auto' }}>{step.params.content}</div>
                      )}
                    </div>
                    <button onClick={() => handleApprove(step.id)} style={{ background: '#16a34a', color: '#fff', border: 'none', borderRadius: '0.6rem', padding: '0.5rem 0.9rem', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', flexShrink: 0 }}>Approve</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Execution log */}
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>What MAX Did</div>
          {log.map((step, i) => (
            <details key={i} style={{ background: '#fff', borderRadius: '0.9rem', marginBottom: '0.5rem', boxShadow: '0 1px 6px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
              <summary style={{ padding: '0.85rem 1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem', listStyle: 'none', userSelect: 'none' }}>
                <span style={{ fontSize: '1rem' }}>{STATUS_ICON[step.status] || '•'}</span>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#1e293b', flex: 1 }}>
                  {TOOL_ICONS[step.tool] || '•'} {step.title}
                </span>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: STATUS_COLOR[step.status] || '#94a3b8', background: `${STATUS_COLOR[step.status]}18` || '#f1f5f9', padding: '0.15rem 0.5rem', borderRadius: '2rem' }}>
                  {step.status === 'done' ? 'Done' : step.status === 'pending_approval' ? 'Pending' : step.status === 'human_required' ? 'Your action' : 'Error'}
                </span>
              </summary>
              <div style={{ borderTop: '1px solid #f1f5f9', padding: '0.75rem 1rem' }}>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: step.result ? '0.5rem' : 0 }}>{step.description}</div>
                {step.result && (
                  <div style={{ fontSize: '0.82rem', color: '#1e293b', lineHeight: 1.65, whiteSpace: 'pre-wrap', background: '#f8fafc', borderRadius: '0.6rem', padding: '0.65rem 0.8rem' }}>
                    {step.result}
                  </div>
                )}
              </div>
            </details>
          ))}

          <button onClick={reset} style={{ background: 'linear-gradient(135deg, #7c3aed, #4f46e5)', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem 1.2rem', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer', width: '100%', marginTop: '0.5rem' }}>
            🚀 New Mission
          </button>
        </div>
      )}

      {/* ── ERROR ── */}
      {phase === 'error' && (
        <div>
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '1rem', padding: '1rem', color: '#dc2626', marginBottom: '1rem' }}>{summary}</div>
          <button onClick={reset} style={{ background: '#e2e8f0', border: 'none', borderRadius: '0.7rem', padding: '0.65rem 1.2rem', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', color: '#374151' }}>← Try Again</button>
        </div>
      )}
    </div>
  );
}

// ── Memory Tab ────────────────────────────────────────────────────────────────
function MemoryTab() {
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState('general');
  const [freeText, setFreeText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState('list'); // 'list' | 'add' | 'extract'
  const [filter, setFilter] = useState('all');

  const CATS = ['general','personal','work','health','preferences','goals','people','places'];

  useEffect(() => { loadMemories(); }, []);

  async function loadMemories() {
    setLoading(true);
    try {
      const r = await fetch('/api/memory', { credentials: 'include' });
      const d = await r.json();
      setMemories(d.memories || []);
    } catch (e) { maxToast('Memory: ' + (e.message || 'failed to load')); }
    setLoading(false);
  }

  async function saveMemory() {
    if (!key.trim() || !value.trim()) return;
    setSaving(true);
    try {
      await fetch('/api/memory', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: key.trim(), value: value.trim(), category }),
      });
      setKey(''); setValue(''); setCategory('general');
      setView('list');
      await loadMemories();
    } catch (e) { maxToast('Memory: ' + (e.message || 'failed to save')); }
    setSaving(false);
  }

  async function deleteMemory(id) {
    try {
      await fetch(`/api/memory/${id}`, { method: 'DELETE', credentials: 'include' });
      setMemories(m => m.filter(x => x.id !== id));
    } catch (e) { maxToast('Memory: ' + (e.message || 'failed to delete')); }
  }

  async function extractFromText() {
    if (!freeText.trim()) return;
    setExtracting(true);
    try {
      const r = await fetch('/api/memory/extract', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: freeText }),
      });
      const d = await r.json();
      setFreeText('');
      setView('list');
      await loadMemories();
      if (d.saved) alert(`MAX remembered ${d.saved} new ${d.saved === 1 ? 'fact' : 'facts'} about you.`);
    } catch (e) { maxToast('Memory extract: ' + (e.message || 'failed')); }
    setExtracting(false);
  }

  const displayed = filter === 'all' ? memories : memories.filter(m => m.category === filter);

  const card = { background: '#fff', borderRadius: '1rem', padding: '1rem', marginBottom: '0.75rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' };
  const btn = (bg, c='#fff') => ({ background: bg, color: c, border: 'none', borderRadius: '0.6rem', padding: '0.55rem 1.1rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' });
  const inp = { width: '100%', borderRadius: '0.6rem', border: '1.5px solid #e2e8f0', padding: '0.6rem 0.8rem', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' };

  return (
    <div style={{ paddingTop: '1rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>🧠 Memory</h2>
          <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>{memories.length} facts stored</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setView('extract')} style={btn('#7c3aed')}>✨ Tell MAX</button>
          <button onClick={() => setView(view === 'add' ? 'list' : 'add')} style={btn(view === 'add' ? '#64748b' : '#0ea5e9')}>{view === 'add' ? 'Cancel' : '+ Add'}</button>
        </div>
      </div>

      {/* Extract free text */}
      {view === 'extract' && (
        <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '1rem', padding: '1rem', marginBottom: '1rem' }}>
          <p style={{ margin: '0 0 0.5rem', fontWeight: 700, fontSize: '0.9rem' }}>Tell MAX about yourself — anything at all</p>
          <p style={{ margin: '0 0 0.75rem', fontSize: '0.78rem', color: '#475569' }}>MAX will extract and remember the key facts automatically.</p>
          <textarea
            value={freeText}
            onChange={e => setFreeText(e.target.value)}
            placeholder="e.g. I'm a 34-year-old plumber in Denver. I have two dogs named Rex and Luna. I prefer morning appointments and I'm allergic to shellfish..."
            style={{ ...inp, height: 100, resize: 'vertical', fontFamily: 'inherit' }}
          />
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button onClick={extractFromText} disabled={extracting || !freeText.trim()} style={btn('#16a34a')}>{extracting ? 'Extracting…' : '✨ Extract & Remember'}</button>
            <button onClick={() => { setView('list'); setFreeText(''); }} style={btn('#e2e8f0', '#374151')}>Cancel</button>
          </div>
        </div>
      )}

      {/* Add form */}
      {view === 'add' && (
        <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '1rem', padding: '1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <input value={key} onChange={e => setKey(e.target.value)} placeholder="Fact name (e.g. Favorite color)" style={inp} />
            <input value={value} onChange={e => setValue(e.target.value)} placeholder="Value (e.g. Deep blue)" style={inp} />
            <select value={category} onChange={e => setCategory(e.target.value)} style={inp}>
              {CATS.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>)}
            </select>
          </div>
          <button onClick={saveMemory} disabled={saving || !key.trim() || !value.trim()} style={{ ...btn('#0ea5e9'), marginTop: '0.75rem', width: '100%' }}>{saving ? 'Saving…' : 'Save Memory'}</button>
        </div>
      )}

      {/* Filter chips */}
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
        {['all', ...CATS].map(c => (
          <button key={c} onClick={() => setFilter(c)} style={{ background: filter === c ? '#7c3aed' : '#e2e8f0', color: filter === c ? '#fff' : '#374151', border: 'none', borderRadius: '2rem', padding: '0.25rem 0.7rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>
            {c === 'all' ? `All (${memories.length})` : c}
          </button>
        ))}
      </div>

      {/* Memory list */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>Loading memories…</div>
      ) : displayed.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🧠</div>
          <p style={{ margin: 0, fontWeight: 600 }}>No memories yet</p>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem' }}>Click "Tell MAX" to let MAX learn about you automatically.</p>
        </div>
      ) : (
        displayed.map(m => (
          <div key={m.id} style={card}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1e293b' }}>{m.key}</div>
              <div style={{ fontSize: '0.9rem', color: '#334155', marginTop: '0.15rem', wordBreak: 'break-word' }}>{m.value}</div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.25rem' }}>{m.category}</div>
            </div>
            <button onClick={() => deleteMemory(m.id)} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '1.1rem', cursor: 'pointer', padding: '0.2rem', flexShrink: 0 }}>🗑</button>
          </div>
        ))
      )}
    </div>
  );
}

// ── Projects Tab ───────────────────────────────────────────────────────────────
function ProjectsTab() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => { loadProjects(); }, []);

  async function loadProjects() {
    setLoading(true);
    try {
      const r = await fetch('/api/projects', { credentials: 'include' });
      const d = await r.json();
      setProjects(d.projects || []);
    } catch (e) { maxToast('Projects: ' + (e.message || 'failed to load')); }
    setLoading(false);
  }

  async function createProject() {
    if (!title.trim()) return;
    setCreating(true);
    try {
      const r = await fetch('/api/projects', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), description: desc.trim() }),
      });
      const d = await r.json();
      setTitle(''); setDesc(''); setShowForm(false);
      setProjects(p => [d.project, ...p]);
      setExpanded(d.project.id);
    } catch (e) { maxToast('Projects: ' + (e.message || 'failed to create')); }
    setCreating(false);
  }

  async function toggleTask(projectId, taskId, done) {
    try {
      await fetch(`/api/projects/${projectId}/tasks/${taskId}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done }),
      });
      setProjects(ps => ps.map(p => {
        if (p.id !== projectId) return p;
        return { ...p, tasks: p.tasks.map(t => t.id === taskId ? { ...t, done } : t) };
      }));
    } catch (e) { maxToast('Projects: ' + (e.message || 'failed')); }
  }

  async function deleteProject(id) {
    try {
      await fetch(`/api/projects/${id}`, { method: 'DELETE', credentials: 'include' });
      setProjects(p => p.filter(x => x.id !== id));
      if (expanded === id) setExpanded(null);
    } catch (e) { maxToast('Projects: ' + (e.message || 'failed to delete')); }
  }

  async function updateStatus(id, status) {
    try {
      await fetch(`/api/projects/${id}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setProjects(ps => ps.map(p => p.id === id ? { ...p, status } : p));
    } catch (e) { maxToast('Projects: ' + (e.message || 'failed')); }
  }

  const STATUS_COLORS = { active: '#0ea5e9', paused: '#f59e0b', done: '#22c55e' };
  const inp = { width: '100%', borderRadius: '0.6rem', border: '1.5px solid #e2e8f0', padding: '0.6rem 0.8rem', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' };
  const btn = (bg, c='#fff') => ({ background: bg, color: c, border: 'none', borderRadius: '0.6rem', padding: '0.55rem 1.1rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' });

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>🗂 Projects</h2>
          <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>MAX breaks goals into tasks</p>
        </div>
        <button onClick={() => setShowForm(f => !f)} style={btn(showForm ? '#64748b' : '#7c3aed')}>{showForm ? 'Cancel' : '+ New'}</button>
      </div>

      {showForm && (
        <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '1rem', padding: '1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Project goal (e.g. Launch my new service)" style={inp} />
            <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="More context (optional) — what's the outcome you want?" style={{ ...inp, height: 80, resize: 'vertical', fontFamily: 'inherit' }} />
          </div>
          <button onClick={createProject} disabled={creating || !title.trim()} style={{ ...btn('#7c3aed'), marginTop: '0.75rem', width: '100%' }}>
            {creating ? '⏳ MAX is planning…' : '✨ Create Project'}
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>Loading projects…</div>
      ) : projects.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🗂</div>
          <p style={{ margin: 0, fontWeight: 600 }}>No projects yet</p>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem' }}>Tell MAX your goal and it will break it into tasks.</p>
        </div>
      ) : (
        projects.map(p => {
          const total = (p.tasks || []).length;
          const done = (p.tasks || []).filter(t => t.done).length;
          const pct = total ? Math.round((done / total) * 100) : 0;
          const isOpen = expanded === p.id;
          return (
            <div key={p.id} style={{ background: '#fff', borderRadius: '1rem', padding: '1rem', marginBottom: '0.75rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)' }}>
              {/* Project header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => setExpanded(isOpen ? null : p.id)}>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#1e293b' }}>{p.title}</div>
                  {p.description && <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem' }}>{p.description}</div>}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <span style={{ background: STATUS_COLORS[p.status] || '#94a3b8', color: '#fff', borderRadius: '2rem', padding: '0.15rem 0.5rem', fontSize: '0.7rem', fontWeight: 700 }}>{p.status}</span>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{done}/{total} tasks · {pct}%</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                  <select value={p.status} onChange={e => updateStatus(p.id, e.target.value)} style={{ border: '1px solid #e2e8f0', borderRadius: '0.4rem', padding: '0.2rem 0.3rem', fontSize: '0.72rem', cursor: 'pointer' }}>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="done">Done</option>
                  </select>
                  <button onClick={() => deleteProject(p.id)} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '1rem', cursor: 'pointer' }}>🗑</button>
                </div>
              </div>

              {/* Progress bar */}
              {total > 0 && (
                <div style={{ height: 4, background: '#e2e8f0', borderRadius: 2, marginTop: '0.5rem', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: '#7c3aed', borderRadius: 2, transition: 'width 0.3s' }} />
                </div>
              )}

              {/* Tasks */}
              {isOpen && (p.tasks || []).length > 0 && (
                <div style={{ marginTop: '0.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                  {p.tasks.map(t => (
                    <label key={t.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={!!t.done}
                        onChange={e => toggleTask(p.id, t.id, e.target.checked)}
                        style={{ marginTop: '0.15rem', flexShrink: 0, accentColor: '#7c3aed', width: 16, height: 16 }}
                      />
                      <span style={{ fontSize: '0.85rem', color: t.done ? '#94a3b8' : '#1e293b', textDecoration: t.done ? 'line-through' : 'none', lineHeight: 1.4 }}>{t.title}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* AI breakdown */}
              {isOpen && p.ai_breakdown && (
                <div style={{ marginTop: '0.75rem', background: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '0.75rem', padding: '0.75rem', fontSize: '0.8rem', color: '#4c1d95', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                  <strong>MAX's Plan:</strong>{'\n'}{p.ai_breakdown}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

// ── Notes Tab ─────────────────────────────────────────────────────────────────
function NotesTab() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [view, setView] = useState('list'); // 'list' | 'new' | 'edit'
  const [current, setCurrent] = useState(null); // note being edited
  const [form, setForm] = useState({ title: '', body: '', tags: '' });
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(null); // action name

  useEffect(() => { loadNotes(); }, []);

  async function loadNotes(q = '') {
    setLoading(true);
    try {
      const r = await fetch(`/api/notes${q ? `?q=${encodeURIComponent(q)}` : ''}`, { credentials: 'include' });
      const d = await r.json();
      setNotes(d.notes || []);
    } catch (e) { maxToast('Notes: ' + (e.message || 'failed to load')); }
    setLoading(false);
  }

  function openNew() { setForm({ title: '', body: '', tags: '' }); setCurrent(null); setView('new'); }
  function openEdit(n) { setForm({ title: n.title, body: n.body, tags: (n.tags || []).join(', ') }); setCurrent(n); setView('edit'); }

  async function saveNote() {
    if (!form.title.trim() && !form.body.trim()) return;
    setSaving(true);
    try {
      const tags = form.tags.split(',').map(t => t.trim()).filter(Boolean);
      const payload = { title: form.title.trim(), body: form.body.trim(), tags };
      if (current) {
        await fetch(`/api/notes/${current.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      } else {
        await fetch('/api/notes', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      }
      setView('list'); setCurrent(null);
      await loadNotes(query);
    } catch (e) { maxToast('Notes: ' + (e.message || 'failed to save')); }
    setSaving(false);
  }

  async function deleteNote(id) {
    try {
      await fetch(`/api/notes/${id}`, { method: 'DELETE', credentials: 'include' });
      setNotes(n => n.filter(x => x.id !== id));
    } catch (e) { maxToast('Notes: ' + (e.message || 'failed to delete')); }
  }

  async function runAI(noteId, action) {
    setAiLoading(action);
    try {
      const r = await fetch(`/api/notes/${noteId}/ai`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const d = await r.json();
      if (d.result) {
        setForm(f => ({ ...f, body: d.result }));
        if (current) setCurrent(c => ({ ...c, body: d.result }));
        if (action === 'rewrite' || action === 'expand' || action === 'summarize') {
          await fetch(`/api/notes/${noteId}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: d.result }) });
          await loadNotes(query);
        }
      }
    } catch (e) { maxToast('Notes AI: ' + (e.message || 'failed')); }
    setAiLoading(null);
  }

  const inp = { width: '100%', borderRadius: '0.6rem', border: '1.5px solid #e2e8f0', padding: '0.6rem 0.8rem', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' };
  const aiBtn = (action, label, color) => (
    <button
      key={action}
      onClick={() => runAI(current?.id, action)}
      disabled={!!aiLoading || !current}
      style={{ background: aiLoading === action ? '#94a3b8' : color, color: '#fff', border: 'none', borderRadius: '0.5rem', padding: '0.3rem 0.65rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
    >
      {aiLoading === action ? '…' : label}
    </button>
  );

  return (
    <div style={{ paddingTop: '1rem' }}>
      {view === 'list' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>📝 Notes</h2>
            <button onClick={openNew} style={{ background: '#0ea5e9', color: '#fff', border: 'none', borderRadius: '0.6rem', padding: '0.55rem 1.1rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}>+ New Note</button>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && loadNotes(query)}
              placeholder="Search notes…"
              style={{ ...inp, width: 'auto', flex: 1 }}
            />
            <button onClick={() => loadNotes(query)} style={{ background: '#e2e8f0', border: 'none', borderRadius: '0.6rem', padding: '0.6rem 0.9rem', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}>🔍</button>
            {query && <button onClick={() => { setQuery(''); loadNotes(''); }} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '0.85rem' }}>✕</button>}
          </div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>Loading notes…</div>
          ) : notes.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📝</div>
              <p style={{ margin: 0, fontWeight: 600 }}>{query ? 'No notes match' : 'No notes yet'}</p>
            </div>
          ) : (
            notes.map(n => (
              <div key={n.id} style={{ background: '#fff', borderRadius: '1rem', padding: '0.9rem 1rem', marginBottom: '0.65rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', cursor: 'pointer' }} onClick={() => openEdit(n)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b', flex: 1 }}>{n.title || '(untitled)'}</div>
                  <button onClick={e => { e.stopPropagation(); deleteNote(n.id); }} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '1rem', cursor: 'pointer', padding: '0 0 0 0.5rem', flexShrink: 0 }}>🗑</button>
                </div>
                {n.body && <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{n.body}</div>}
                {(n.tags || []).length > 0 && (
                  <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                    {n.tags.map(t => <span key={t} style={{ background: '#ede9fe', color: '#7c3aed', borderRadius: '2rem', padding: '0.1rem 0.45rem', fontSize: '0.68rem', fontWeight: 600 }}>#{t}</span>)}
                  </div>
                )}
              </div>
            ))
          )}
        </>
      )}

      {(view === 'new' || view === 'edit') && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>{view === 'new' ? 'New Note' : 'Edit Note'}</h2>
            <button onClick={() => { setView('list'); setCurrent(null); }} style={{ background: '#e2e8f0', border: 'none', borderRadius: '0.6rem', padding: '0.45rem 0.8rem', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', color: '#374151' }}>← Back</button>
          </div>

          {/* AI Actions (only for existing notes) */}
          {current && (
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.75rem', padding: '0.6rem', background: '#faf5ff', borderRadius: '0.75rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#7c3aed', alignSelf: 'center' }}>✨ MAX:</span>
              {aiBtn('summarize', 'Summarize', '#7c3aed')}
              {aiBtn('expand', 'Expand', '#0ea5e9')}
              {aiBtn('action_items', 'Action Items', '#f59e0b')}
              {aiBtn('rewrite', 'Rewrite', '#16a34a')}
            </div>
          )}

          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Title" style={inp} />
            <textarea
              value={form.body}
              onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
              placeholder="Write anything… ideas, meeting notes, reminders, plans."
              style={{ ...inp, height: 220, resize: 'vertical' }}
            />
            <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="Tags (comma-separated, e.g. work, ideas, urgent)" style={inp} />
          </div>
          <button onClick={saveNote} disabled={saving} style={{ background: '#0ea5e9', color: '#fff', border: 'none', borderRadius: '0.6rem', padding: '0.65rem 1.2rem', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', width: '100%', marginTop: '0.75rem' }}>
            {saving ? 'Saving…' : 'Save Note'}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Research Tab ───────────────────────────────────────────────────────────────
function ResearchTab() {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('max_research_history') || '[]'); } catch { return []; }
  });

  async function runResearch() {
    if (!topic.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const r = await fetch('/api/research', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim() }),
      });
      const d = await r.json();
      setResult(d);
      const entry = { topic: topic.trim(), summary: d.summary || '', ts: Date.now() };
      const updated = [entry, ...history].slice(0, 10);
      setHistory(updated);
      localStorage.setItem('max_research_history', JSON.stringify(updated));
    } catch (e) {
      setResult({ error: 'Research failed. Check your connection and try again.' });
    }
    setLoading(false);
  }

  const SECTION_ICONS = { Summary: '📋', 'Key Facts': '📌', Analysis: '🔍', 'Action Items': '✅', Sources: '🔗' };

  function parseSection(text) {
    if (!text) return null;
    const lines = text.split('\n');
    const sections = [];
    let cur = null;
    for (const line of lines) {
      const heading = line.match(/^#+\s*(.+)/) || line.match(/^\*\*(.+)\*\*/);
      if (heading) {
        if (cur) sections.push(cur);
        cur = { title: heading[1].replace(/\*\*/g, ''), lines: [] };
      } else if (cur && line.trim()) {
        cur.lines.push(line);
      } else if (!cur && line.trim()) {
        cur = { title: 'Summary', lines: [line] };
      }
    }
    if (cur) sections.push(cur);
    return sections.length > 0 ? sections : null;
  }

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.2rem', fontWeight: 800 }}>🔍 Research</h2>
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>MAX searches the web and synthesizes a briefing for you.</p>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <input
          value={topic}
          onChange={e => setTopic(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !loading && runResearch()}
          placeholder="What do you want to know? (e.g. best HVAC systems 2025, how to write a business proposal)"
          style={{ flex: 1, borderRadius: '0.7rem', border: '1.5px solid #e2e8f0', padding: '0.7rem 0.9rem', fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit' }}
        />
        <button onClick={runResearch} disabled={loading || !topic.trim()} style={{ background: loading ? '#94a3b8' : '#7c3aed', color: '#fff', border: 'none', borderRadius: '0.7rem', padding: '0.7rem 1.1rem', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>
          {loading ? '⏳' : '🔍 Go'}
        </button>
      </div>

      {loading && (
        <div style={{ background: '#faf5ff', border: '1.5px solid #e9d5ff', borderRadius: '1rem', padding: '1.5rem', textAlign: 'center', color: '#7c3aed' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem', animation: 'pulse 1.5s infinite' }}>🔍</div>
          <p style={{ margin: 0, fontWeight: 700 }}>MAX is researching…</p>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#6d28d9' }}>Searching the web, reading sources, building your briefing.</p>
        </div>
      )}

      {result && !result.error && (
        <div style={{ background: '#fff', borderRadius: '1rem', boxShadow: '0 1px 8px rgba(0,0,0,0.08)', overflow: 'hidden', marginBottom: '1rem' }}>
          <div style={{ background: 'linear-gradient(135deg, #7c3aed, #4f46e5)', padding: '1rem 1.2rem' }}>
            <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.25rem' }}>RESEARCH BRIEFING</div>
            <div style={{ color: '#fff', fontWeight: 800, fontSize: '1rem' }}>{topic}</div>
          </div>
          {result.briefing ? (() => {
            const sections = parseSection(result.briefing);
            if (!sections) return <div style={{ padding: '1rem', fontSize: '0.9rem', color: '#334155', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{result.briefing}</div>;
            return sections.map((s, i) => (
              <div key={i} style={{ padding: '0.9rem 1.1rem', borderBottom: i < sections.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#1e293b', marginBottom: '0.4rem' }}>
                  {SECTION_ICONS[s.title] || '•'} {s.title}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>{s.lines.join('\n')}</div>
              </div>
            ));
          })() : (
            result.summary && <div style={{ padding: '1rem', fontSize: '0.9rem', color: '#334155', lineHeight: 1.6 }}>{result.summary}</div>
          )}
        </div>
      )}

      {result?.error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '1rem', padding: '1rem', color: '#dc2626', fontSize: '0.85rem' }}>
          {result.error}
        </div>
      )}

      {/* History */}
      {history.length > 0 && !result && (
        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recent Searches</div>
          {history.map((h, i) => (
            <button key={i} onClick={() => { setTopic(h.topic); }} style={{ display: 'block', width: '100%', textAlign: 'left', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.7rem', padding: '0.6rem 0.8rem', marginBottom: '0.4rem', cursor: 'pointer', fontSize: '0.85rem', color: '#334155' }}>
              🔍 {h.topic}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Daily Brief Tab ────────────────────────────────────────────────────────────
function DailyBriefTab() {
  const [brief, setBrief] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastFetched, setLastFetched] = useState(null);

  useEffect(() => { fetchBrief(); }, []);

  async function fetchBrief() {
    setLoading(true);
    setBrief(null);
    try {
      const r = await fetch('/api/daily-brief', { credentials: 'include' });
      const d = await r.json();
      setBrief(d);
      setLastFetched(new Date());
    } catch {
      setBrief({ error: 'Could not load briefing.' });
    }
    setLoading(false);
  }

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  const parseBriefing = (text) => {
    if (!text) return null;
    const sections = [];
    const lines = text.split('\n');
    let cur = null;
    for (const line of lines) {
      const h = line.match(/^#{1,3}\s+(.+)/) || line.match(/^\*\*(.+?)\*\*\s*$/);
      if (h) {
        if (cur) sections.push(cur);
        cur = { title: h[1].replace(/\*\*/g, '').trim(), lines: [] };
      } else if (line.trim()) {
        if (!cur) cur = { title: null, lines: [] };
        cur.lines.push(line.replace(/^\s*[-•]\s*/, '').trim());
      }
    }
    if (cur) sections.push(cur);
    return sections;
  };

  const SECTION_STYLES = {
    default: { border: '#e2e8f0', icon: '📋' },
    'Today\'s Focus': { border: '#7c3aed', icon: '🎯' },
    'Active Projects': { border: '#0ea5e9', icon: '🗂' },
    'Watch List': { border: '#f59e0b', icon: '👀' },
    'Grocery Reminder': { border: '#22c55e', icon: '🛒' },
    'Money': { border: '#ef4444', icon: '💰' },
    'Your Day': { border: '#06b6d4', icon: '☀️' },
  };

  return (
    <div style={{ paddingTop: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>☀️ Daily Brief</h2>
          <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
            {lastFetched ? `Updated ${lastFetched.toLocaleTimeString()}` : 'Personalized morning summary'}
          </p>
        </div>
        <button onClick={fetchBrief} disabled={loading} style={{ background: loading ? '#94a3b8' : '#f59e0b', color: '#fff', border: 'none', borderRadius: '0.6rem', padding: '0.55rem 1rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}>
          {loading ? '⏳' : '🔄 Refresh'}
        </button>
      </div>

      {loading && (
        <div style={{ background: 'linear-gradient(135deg, #1e1b4b, #4c1d95)', borderRadius: '1.25rem', padding: '2rem', textAlign: 'center', color: '#fff' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem', animation: 'pulse 1.5s infinite' }}>☀️</div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1.1rem' }}>{getGreeting()}…</p>
          <p style={{ margin: '0.4rem 0 0', fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)' }}>MAX is preparing your day.</p>
        </div>
      )}

      {brief && !brief.error && (
        <div>
          {/* Hero greeting */}
          <div style={{ background: 'linear-gradient(135deg, #1e1b4b, #4c1d95)', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', marginBottom: '1rem', color: '#fff' }}>
            <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', fontWeight: 600, marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{getGreeting()}, {brief.name || 'there'} 👋</div>
            {brief.summary && <p style={{ margin: '0.5rem 0 0', fontSize: '0.88rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>{brief.summary}</p>}
          </div>

          {/* Parsed sections */}
          {brief.briefing && (() => {
            const sections = parseBriefing(brief.briefing);
            if (!sections || sections.length === 0) {
              return <div style={{ background: '#fff', borderRadius: '1rem', padding: '1rem', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', fontSize: '0.88rem', color: '#334155', whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>{brief.briefing}</div>;
            }
            return sections.filter(s => s.lines.length > 0).map((s, i) => {
              const style = SECTION_STYLES[s.title] || SECTION_STYLES.default;
              return (
                <div key={i} style={{ background: '#fff', borderRadius: '1rem', padding: '1rem 1.1rem', marginBottom: '0.65rem', boxShadow: '0 1px 6px rgba(0,0,0,0.06)', borderLeft: `4px solid ${style.border}` }}>
                  {s.title && (
                    <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#1e293b', marginBottom: '0.4rem' }}>
                      {style.icon} {s.title}
                    </div>
                  )}
                  {s.lines.map((l, j) => (
                    <div key={j} style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.6, marginBottom: j < s.lines.length - 1 ? '0.25rem' : 0 }}>
                      {l.startsWith('-') || l.startsWith('•') ? l : `• ${l}`}
                    </div>
                  ))}
                </div>
              );
            });
          })()}
        </div>
      )}

      {brief?.error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '1rem', padding: '1rem', color: '#dc2626', fontSize: '0.85rem' }}>
          {brief.error}
        </div>
      )}

      {!loading && !brief && (
        <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>☀️</div>
          <p style={{ margin: 0, fontWeight: 600 }}>Your daily briefing is ready</p>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem' }}>MAX will summarize your day — projects, watchlist, reminders, and more.</p>
        </div>
      )}
    </div>
  );
}

// ── Card Tab ──────────────────────────────────────────────────────────────────
function CardTab() {
  const TEMPLATES = [
    { id: 'gradient',  label: 'Professional', desc: 'Accent bar, gradient',         bg: '#1e1b4b', acc: '#7c3aed' },
    { id: 'bold',      label: 'Bold',         desc: 'Big initials / logo left',     bg: '#1a1a2e', acc: '#e11d48' },
    { id: 'minimal',   label: 'Minimal',      desc: 'White card, clean lines',      bg: '#f0f0f0', acc: '#0ea5e9' },
    { id: 'executive', label: 'Executive',    desc: 'Dark & gold, serif type',      bg: '#0c0c0c', acc: '#c9a84c' },
    { id: 'neon',      label: 'Tech / Neon',  desc: 'Terminal aesthetic, glow',     bg: '#030712', acc: '#22d3ee' },
    { id: 'split',     label: 'Split',        desc: 'Diagonal cut, logo panel',     bg: '#1e1b4b', acc: '#7c3aed' },
  ];

  const ACCENTS = [
    { label: 'Purple', accent: '#7c3aed', accentL: '#a78bfa', bg1: '#1e1b4b', bg2: '#2d1b69' },
    { label: 'Blue',   accent: '#2563eb', accentL: '#60a5fa', bg1: '#0f172a', bg2: '#1e3a5f' },
    { label: 'Green',  accent: '#16a34a', accentL: '#4ade80', bg1: '#052e16', bg2: '#14532d' },
    { label: 'Crimson',accent: '#dc2626', accentL: '#f87171', bg1: '#1c0a0a', bg2: '#450a0a' },
    { label: 'Gold',   accent: '#d97706', accentL: '#fbbf24', bg1: '#1c1100', bg2: '#44280a' },
    { label: 'Rose',   accent: '#db2777', accentL: '#f472b6', bg1: '#1a0010', bg2: '#500724' },
    { label: 'Cyan',   accent: '#0891b2', accentL: '#22d3ee', bg1: '#0c1a2e', bg2: '#0c2340' },
    { label: 'Slate',  accent: '#475569', accentL: '#94a3b8', bg1: '#0f172a', bg2: '#1e293b' },
  ];

  const [card, setCard] = useState({
    name: '', title: '', firm: '', description: '', phone: '', email: '', website: '',
    accent_color: '#7c3aed', accent_light: '#a78bfa',
    bg_color: '#1e1b4b', bg_color2: '#2d1b69',
    template: '',
  });
  const [attyToken, setAttyToken]   = useState('');
  const [gifUrl, setGifUrl]         = useState(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving]         = useState(false);
  const [msg, setMsg]               = useState('');
  const [gifTs, setGifTs]           = useState(Date.now());
  const [logoPreview, setLogoPreview] = useState(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const logoInputRef = useRef(null);

  // Lead scorer state
  const [scoreUrl, setScoreUrl]   = useState('');
  const [scoring, setScoring]     = useState(false);
  const [scoreResult, setScoreResult] = useState(null);
  const [shareUrl, setShareUrl]   = useState('');

  useEffect(() => {
    fetch('/api/attorney/me', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.attorney_token) { setAttyToken(d.attorney_token); setShareUrl(window.location.origin + '/c/' + d.attorney_token); } })
      .catch(e => { maxToast('Card: ' + (e.message || 'failed to load')); });
    fetch('/api/teacher/my-card', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.card) {
          setCard(c => ({ ...c, ...d.card }));
          if (d.card.logo_b64) setLogoPreview(d.card.logo_b64);
        }
      }).catch(e => { maxToast('Card: ' + (e.message || 'failed to load')); });
  }, []);

  // Try loading existing GIF once we have the token
  useEffect(() => {
    if (!attyToken) return;
    const url = `/api/card/gif/${attyToken}?t=${Date.now()}`;
    const img = new Image();
    img.onload = () => setGifUrl(url);
    img.onerror = () => {};
    img.src = url;
  }, [attyToken]);

  const field = (key, label, placeholder, type = 'text') => (
    <div>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#6b7280', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</label>
      <input
        type={type} value={card[key] || ''} placeholder={placeholder}
        onChange={e => setCard(c => ({ ...c, [key]: e.target.value }))}
        style={{ width: '100%', padding: '9px 12px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none' }}
      />
    </div>
  );

  const saveCard = async () => {
    setSaving(true); setMsg('');
    const r = await fetch('/api/teacher/my-card', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ card }),
    }).catch(() => null);
    setSaving(false);
    setMsg(r?.ok ? 'Saved!' : 'Save failed');
    setTimeout(() => setMsg(''), 2000);
  };

  const generateGif = async () => {
    setGenerating(true); setMsg('Building your card — hang tight…');
    const payload = { ...card };
    if (logoPreview) payload.logo_b64 = logoPreview;
    const r = await fetch('/api/card/generate-gif', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => null);
    setGenerating(false);
    if (r?.ok) {
      const d = await r.json();
      const ts = Date.now(); setGifTs(ts);
      setGifUrl(d.gif_url.split('?')[0] + '?t=' + ts);
      setMsg('Your card is ready!');
    } else {
      const d = await r?.json().catch(() => ({}));
      setMsg('Generation failed — ' + (d.error || 'try again'));
    }
    setTimeout(() => setMsg(''), 5000);
  };

  const uploadLogo = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    const fd = new FormData(); fd.append('logo', file);
    const r = await fetch('/api/card/upload-logo', { method: 'POST', credentials: 'include', body: fd }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setLogoPreview(d.logo_b64); setCard(c => ({ ...c, logo_b64: d.logo_b64 })); }
    setLogoUploading(false);
  };

  const removeLogo = async () => {
    await fetch('/api/card/logo', { method: 'DELETE', credentials: 'include' }).catch(() => {});
    setLogoPreview(null); setCard(c => { const n = { ...c }; delete n.logo_b64; return n; });
  };

  const copyShare = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl).then(() => { setMsg('Share link copied!'); setTimeout(() => setMsg(''), 2500); });
  };

  const runScore = async () => {
    if (!scoreUrl.trim()) return;
    setScoring(true); setScoreResult(null);
    const r = await fetch('/api/lead/score-url', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: scoreUrl.trim() }),
    }).catch(() => null);
    setScoring(false);
    if (r?.ok) setScoreResult(await r.json());
    else setScoreResult({ error: 'Could not analyze — check the URL and try again' });
  };

  const RATING_COLOR = { hot: '#dc2626', warm: '#d97706', cold: '#6b7280' };
  const RATING_BG    = { hot: '#fff1f1', warm: '#fffbeb', cold: '#f9fafb' };
  const RATING_EMOJI = { hot: '🔥', warm: '🟡', cold: '🧊' };

  return (
    <div style={{ maxWidth: 580, margin: '0 auto', padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg,#0c0c1a,#1e1b4b)', borderRadius: 16, padding: '20px 22px', color: '#fff' }}>
        <div style={{ fontSize: 26, marginBottom: 6 }}>🪪</div>
        <div style={{ fontWeight: 800, fontSize: 18 }}>Animated Business Card</div>
        <div style={{ fontSize: 13, color: '#c4b5fd', marginTop: 4 }}>
          A GIF that plays automatically in email, iMessage, and WhatsApp. Tap it → save to contacts.
        </div>
        {shareUrl && (
          <button onClick={copyShare} style={{ marginTop: 12, background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: '#c4b5fd', borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 600 }}>
            Copy share link
          </button>
        )}
      </div>

      {/* Card info */}
      <div style={{ background: '#fff', borderRadius: 14, padding: '18px 16px', boxShadow: '0 1px 4px rgba(0,0,0,0.07)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: '#111' }}>Your Info</div>
        {field('name',    'Full Name',     'Jane Smith')}
        {field('title',   'Title / Role',  'CEO · Contractor · Attorney')}
        {field('firm',    'Business Name', 'Smith & Associates')}
        <div>
          <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#6b7280', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Tagline / Description</label>
          <textarea
            value={card.description || ''} maxLength={120}
            placeholder="Licensed in TX · 15 years experience · Free consultations"
            onChange={e => setCard(c => ({ ...c, description: e.target.value }))}
            style={{ width: '100%', padding: '9px 12px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 13, outline: 'none', resize: 'none', height: 60, lineHeight: 1.5 }}
          />
          <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{(card.description||'').length}/120</div>
        </div>
        {field('phone',   'Phone',         '(555) 123-4567', 'tel')}
        {field('email',   'Email',         'jane@example.com', 'email')}
        {field('website', 'Website',       'example.com')}
      </div>

      {/* Logo upload */}
      <div style={{ background: '#fff', borderRadius: 14, padding: '16px', boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 10 }}>Logo (optional)</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {logoPreview ? (
            <img src={logoPreview} alt="logo" style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 10, border: '1px solid #e5e7eb' }} />
          ) : (
            <div style={{ width: 56, height: 56, background: '#f3f4f6', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: '#9ca3af' }}>🖼</div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input ref={logoInputRef} type="file" accept="image/*" onChange={uploadLogo} style={{ display: 'none' }} />
            <button onClick={() => logoInputRef.current?.click()} disabled={logoUploading}
              style={{ padding: '7px 16px', background: '#f3f4f6', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, color: '#374151' }}>
              {logoUploading ? 'Uploading…' : logoPreview ? 'Change logo' : 'Upload logo'}
            </button>
            {logoPreview && (
              <button onClick={removeLogo} style={{ padding: '5px 14px', background: 'none', border: '1px solid #fee2e2', borderRadius: 8, fontSize: 12, fontWeight: 600, color: '#dc2626' }}>Remove</button>
            )}
          </div>
        </div>
        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 8 }}>PNG, JPG, SVG — max 2 MB. Replaces the initials block on Bold & Split templates.</div>
      </div>

      {/* Template picker */}
      <div style={{ background: '#fff', borderRadius: 14, padding: '18px 16px', boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 4 }}>Card Style</div>
        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 12 }}>Leave blank to let Max choose based on your profession.</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {TEMPLATES.map(t => (
            <button key={t.id} onClick={() => setCard(c => ({ ...c, template: c.template === t.id ? '' : t.id }))}
              style={{
                padding: '10px 12px', borderRadius: 10, border: '2px solid',
                borderColor: card.template === t.id ? '#7c3aed' : '#e5e7eb',
                background: card.template === t.id ? '#faf5ff' : '#f9fafb',
                textAlign: 'left', display: 'flex', alignItems: 'center', gap: 10,
              }}>
              <div style={{ width: 28, height: 18, borderRadius: 4, background: t.bg, flexShrink: 0, border: `3px solid ${t.acc}` }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: card.template === t.id ? '#7c3aed' : '#111' }}>{t.label}</div>
                <div style={{ fontSize: 10, color: '#9ca3af' }}>{t.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Accent color */}
      <div style={{ background: '#fff', borderRadius: 14, padding: '16px', boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 10 }}>Accent Color</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {ACCENTS.map(p => (
            <button key={p.label} onClick={() => setCard(c => ({ ...c, accent_color: p.accent, accent_light: p.accentL, bg_color: p.bg1, bg_color2: p.bg2 }))}
              title={p.label}
              style={{
                width: 32, height: 32, borderRadius: '50%', border: '3px solid',
                borderColor: card.accent_color === p.accent ? '#111' : 'transparent',
                background: p.accent, outline: 'none',
              }}
            />
          ))}
        </div>
      </div>

      {/* GIF Preview */}
      {gifUrl && (
        <div style={{ background: '#fff', borderRadius: 14, padding: '16px', boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 10 }}>Your Card</div>
          <img key={gifTs} src={gifUrl} alt="card" onError={() => setGifUrl(null)}
            style={{ width: '100%', maxWidth: 400, borderRadius: 10, boxShadow: '0 4px 20px rgba(0,0,0,0.12)', display: 'block' }} />
          <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href={gifUrl.split('?')[0]} download="my-card.gif"
              style={{ background: '#7c3aed', color: '#fff', borderRadius: 10, padding: '8px 18px', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>
              Download GIF
            </a>
            {shareUrl && (
              <a href={shareUrl} target="_blank" rel="noreferrer"
                style={{ background: '#f3f4f6', color: '#374151', borderRadius: 10, padding: '8px 18px', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>
                Preview share page
              </a>
            )}
          </div>
        </div>
      )}

      {/* Generate / Save buttons */}
      <div style={{ display: 'flex', gap: 10 }}>
        <button onClick={saveCard} disabled={saving}
          style={{ flex: 1, padding: '12px 0', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: 10, fontWeight: 700, fontSize: 14 }}>
          {saving ? 'Saving…' : 'Save Info'}
        </button>
        <button onClick={generateGif} disabled={generating}
          style={{ flex: 2, padding: '12px 0', background: generating ? '#8b5cf6' : '#7c3aed', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, fontSize: 14, opacity: generating ? 0.8 : 1 }}>
          {generating ? '✨ Building…' : gifUrl ? '🔄 Regenerate' : '✨ Generate My Card'}
        </button>
      </div>

      {msg && (
        <div style={{ background: msg.includes('fail') || msg.includes('error') ? '#fff1f2' : '#f0fdf4', border: `1px solid ${msg.includes('fail') || msg.includes('error') ? '#fecdd3' : '#86efac'}`, borderRadius: 10, padding: '10px 14px', fontSize: 13, color: msg.includes('fail') || msg.includes('error') ? '#be123c' : '#166534', textAlign: 'center' }}>
          {msg}
        </div>
      )}

      {/* ── Lead Scorer ──────────────────────────────────────────────────────── */}
      <div style={{ background: '#fff', borderRadius: 14, padding: '18px 16px', boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 4 }}>Lead Scorer</div>
        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 12 }}>Paste a website or social profile — Max rates them hot, warm, or cold.</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={scoreUrl} onChange={e => setScoreUrl(e.target.value)}
            placeholder="website.com or @handle"
            onKeyDown={e => e.key === 'Enter' && runScore()}
            style={{ flex: 1, padding: '9px 12px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none' }}
          />
          <button onClick={runScore} disabled={scoring || !scoreUrl.trim()}
            style={{ padding: '9px 16px', background: scoring ? '#e5e7eb' : '#111', color: scoring ? '#9ca3af' : '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700 }}>
            {scoring ? '…' : 'Score'}
          </button>
        </div>

        {scoreResult && !scoreResult.error && (
          <div style={{ marginTop: 14, background: RATING_BG[scoreResult.rating] || '#f9fafb', borderRadius: 10, padding: '14px', border: `1px solid ${RATING_COLOR[scoreResult.rating] || '#e5e7eb'}20` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span style={{ fontSize: 22 }}>{RATING_EMOJI[scoreResult.rating] || '•'}</span>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16, color: RATING_COLOR[scoreResult.rating] || '#111', textTransform: 'capitalize' }}>
                  {scoreResult.rating} Lead
                </div>
                <div style={{ fontSize: 11, color: '#6b7280' }}>{scoreResult.business_type} · Score {scoreResult.score}/100</div>
              </div>
            </div>
            <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.6, marginBottom: 8 }}>{scoreResult.summary}</div>
            {scoreResult.signals?.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {scoreResult.signals.map((s, i) => (
                  <span key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 20, padding: '3px 10px', fontSize: 11, color: '#374151' }}>{s}</span>
                ))}
              </div>
            )}
            {scoreResult.approach && (
              <div style={{ fontSize: 12, color: '#7c3aed', fontStyle: 'italic', borderTop: '1px solid #e5e7eb', paddingTop: 8 }}>
                Approach: {scoreResult.approach}
              </div>
            )}
          </div>
        )}
        {scoreResult?.error && (
          <div style={{ marginTop: 10, fontSize: 13, color: '#dc2626', background: '#fff1f2', borderRadius: 8, padding: '10px 12px' }}>{scoreResult.error}</div>
        )}
      </div>

      {/* How it works */}
      <div style={{ background: '#faf5ff', borderRadius: 14, padding: '16px', fontSize: 13, color: '#4c1d95', lineHeight: 1.8 }}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>How sharing works</div>
        <div>1. Fill in your info, upload a logo, pick a style</div>
        <div>2. Hit <strong>Generate</strong> — about 15 seconds</div>
        <div>3. Attach the GIF to your email signature — it plays on open</div>
        <div>4. Recipient taps the GIF → lands on your share page → hits Save to Contacts</div>
        <div style={{ marginTop: 8, color: '#7c3aed' }}>Max attaches it to messages he sends on your behalf automatically.</div>
      </div>
    </div>
  );
}

// ── Wallet Tab (hidden — "Memo Pad" disguise) ─────────────────────────────────
function WalletTab() {
  const [cards, setCards]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [revealed, setRevealed]   = useState({});
  const [showAdd, setShowAdd]     = useState(false);
  const [deleting, setDeleting]   = useState(null);
  const [form, setForm]           = useState({ display_name: '', title: '', business: '', phone: '', email: '', website: '', notes: '' });
  const [saving, setSaving]       = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetch('/api/wallet/cards', { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setCards(d.cards || []); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const reveal = async id => {
    if (revealed[id]) { setRevealed(r => { const n = { ...r }; delete n[id]; return n; }); return; }
    const r = await fetch(`/api/wallet/reveal/${id}`, { credentials: 'include' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setRevealed(rv => ({ ...rv, [id]: d })); }
  };

  const del = async id => {
    setDeleting(id);
    await fetch(`/api/wallet/${id}`, { method: 'DELETE', credentials: 'include' }).catch(() => {});
    setCards(c => c.filter(x => x.id !== id)); setDeleting(null);
  };

  const saveCard = async () => {
    if (!form.display_name.trim()) return;
    setSaving(true);
    const r = await fetch('/api/wallet/save', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, source: 'manual' }),
    }).catch(() => null);
    if (r?.ok) { setShowAdd(false); setForm({ display_name: '', title: '', business: '', phone: '', email: '', website: '', notes: '' }); load(); }
    setSaving(false);
  };

  return (
    <div style={{ maxWidth: 580, margin: '0 auto', padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* Disguised header — looks like a plain notes app */}
      <div style={{ background: '#f5f5f0', borderRadius: 14, padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16, color: '#1a1a1a', letterSpacing: '-0.3px' }}>Memo Pad</div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 1 }}>{cards.length} memo{cards.length !== 1 ? 's' : ''}</div>
        </div>
        <button onClick={() => setShowAdd(v => !v)} style={{ background: '#1a1a1a', color: '#fff', border: 'none', borderRadius: 10, padding: '8px 14px', fontSize: 13, fontWeight: 700 }}>
          {showAdd ? 'Cancel' : '+ Add'}
        </button>
      </div>

      {/* Add form */}
      {showAdd && (
        <div style={{ background: '#fffef5', borderRadius: 14, padding: '16px', border: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            ['display_name', 'Name *', 'Full name'],
            ['title',        'Title',  'Job title'],
            ['business',     'Business', 'Company name'],
            ['phone',        'Phone',  '(555) 000-0000'],
            ['email',        'Email',  'email@example.com'],
            ['website',      'Website', 'website.com'],
            ['notes',        'Notes',  'Where you met, context…'],
          ].map(([k, l, p]) => (
            <div key={k}>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 3 }}>{l}</div>
              <input value={form[k] || ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} placeholder={p}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 13, outline: 'none', background: '#fff' }} />
            </div>
          ))}
          <button onClick={saveCard} disabled={saving || !form.display_name.trim()}
            style={{ marginTop: 4, padding: '10px', background: '#1a1a1a', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, fontSize: 14 }}>
            {saving ? 'Saving…' : 'Save Memo'}
          </button>
        </div>
      )}

      {/* Card list */}
      {loading ? (
        <div style={{ textAlign: 'center', color: '#9ca3af', padding: 32 }}>Loading…</div>
      ) : cards.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#9ca3af', padding: 32, fontSize: 13 }}>
          No memos yet — add a contact or save a received card.
        </div>
      ) : cards.map(c => (
        <div key={c.id} style={{ background: '#fffef5', borderRadius: 14, padding: '14px 16px', border: '1px solid #e9e8e0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: '#1a1a1a' }}>{c.display_name}</div>
              {c.title    && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 1 }}>{c.title}</div>}
              {c.business && <div style={{ fontSize: 12, color: '#6b7280' }}>{c.business}</div>}
            </div>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              {(c.has_phone || c.has_email) && (
                <button onClick={() => reveal(c.id)}
                  style={{ fontSize: 11, fontWeight: 700, color: '#1a1a1a', background: revealed[c.id] ? '#f3f4f6' : '#e5e7eb', border: 'none', borderRadius: 8, padding: '5px 10px' }}>
                  {revealed[c.id] ? 'Hide' : 'Reveal'}
                </button>
              )}
              <button onClick={() => del(c.id)} disabled={deleting === c.id}
                style={{ fontSize: 11, color: '#dc2626', background: 'none', border: 'none', padding: '5px 6px', fontWeight: 700 }}>
                ✕
              </button>
            </div>
          </div>

          {revealed[c.id] && (
            <div style={{ marginTop: 10, background: '#f9f9f5', borderRadius: 8, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {revealed[c.id].phone && <a href={`tel:${revealed[c.id].phone}`} style={{ fontSize: 13, color: '#374151', textDecoration: 'none' }}>📞 {revealed[c.id].phone}</a>}
              {revealed[c.id].email && <a href={`mailto:${revealed[c.id].email}`} style={{ fontSize: 13, color: '#374151', textDecoration: 'none' }}>✉ {revealed[c.id].email}</a>}
            </div>
          )}

          {!revealed[c.id] && (c.has_phone || c.has_email) && (
            <div style={{ marginTop: 8, fontSize: 12, color: '#bbb', letterSpacing: 3 }}>••••••••••••</div>
          )}

          {c.website && <div style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>🌐 {c.website}</div>}

          <div style={{ marginTop: 8, fontSize: 10, color: '#bbb' }}>
            {c.source} · {new Date(c.saved_at).toLocaleDateString()}
          </div>
        </div>
      ))}
    </div>
  );
}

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
// ── BusinessTab — AI-Operated Business Dashboard ─────────────────────────────
// ── Connector definitions — all 32 categories ────────────────────────────────
const CONNECTORS = [
  { id:'openai',       cat:1,  req:true,  icon:'🧠', name:'AI Brain',              rec:'OpenAI',         desc:'AI model & agent system',
    fields:[{k:'api_key',l:'API Key',p:'sk-...',t:'password'}] },
  { id:'n8n',          cat:2,  req:true,  icon:'⚡', name:'Automation',            rec:'n8n / Zapier',   desc:'Connects all business tools',
    fields:[{k:'webhook_url',l:'Webhook URL',p:'https://...',t:'url'}] },
  { id:'cloudflare_domain', cat:3, req:true, icon:'🌐', name:'Domain',            rec:'Cloudflare',     desc:'yourbusiness.com',
    fields:[{k:'domain',l:'Domain Name',p:'yourbusiness.com',t:'text'},{k:'api_token',l:'API Token',p:'...',t:'password'}] },
  { id:'cloudflare_dns', cat:4, req:true, icon:'🔒', name:'DNS & Security',       rec:'Cloudflare',     desc:'DNS, SSL, DDoS protection',
    fields:[{k:'zone_id',l:'Zone ID',p:'...',t:'text'},{k:'api_token',l:'API Token',p:'...',t:'password'}] },
  { id:'webflow',      cat:5,  req:true,  icon:'🖥️', name:'Website Builder',       rec:'Webflow',        desc:'Homepage, sales pages, checkout',
    fields:[{k:'api_token',l:'API Token',p:'...',t:'password'},{k:'site_id',l:'Site ID',p:'...',t:'text'}] },
  { id:'railway',      cat:6,  req:true,  icon:'🚂', name:'Hosting',               rec:'Railway / Render',desc:'Website server & deployments',
    fields:[{k:'api_key',l:'API Key',p:'...',t:'password'},{k:'project_id',l:'Project ID',p:'...',t:'text'}] },
  { id:'google_workspace', cat:7, req:true, icon:'📧', name:'Business Email',     rec:'Google Workspace',desc:'support@yourbusiness.com',
    fields:[{k:'service_account',l:'Service Account JSON',p:'{...}',t:'text'},{k:'domain',l:'Domain',p:'yourbusiness.com',t:'text'}] },
  { id:'sendgrid',     cat:8,  req:true,  icon:'✉️', name:'Transactional Email',   rec:'SendGrid',       desc:'Order confirmations, receipts, alerts',
    fields:[{k:'api_key',l:'API Key',p:'SG.xxx',t:'password'},{k:'from_email',l:'From Email',p:'noreply@yourbusiness.com',t:'text'}] },
  { id:'hubspot',      cat:9,  req:true,  icon:'👥', name:'CRM',                   rec:'HubSpot',        desc:'Customer records, leads, history',
    fields:[{k:'api_key',l:'API Key',p:'pat-na1-...',t:'password'},{k:'portal_id',l:'Portal ID',p:'...',t:'text'}] },
  { id:'supabase',     cat:10, req:true,  icon:'🗄️', name:'Database',              rec:'Supabase',       desc:'Orders, products, tasks, logs',
    fields:[{k:'url',l:'Project URL',p:'https://xxx.supabase.co',t:'url'},{k:'service_key',l:'Service Key',p:'eyJ...',t:'password'}] },
  { id:'google_drive', cat:11, req:true,  icon:'📁', name:'File Storage',          rec:'Google Drive',   desc:'Contracts, reports, product files',
    fields:[{k:'service_account',l:'Service Account JSON',p:'{...}',t:'text'},{k:'folder_id',l:'Business Folder ID',p:'...',t:'text'}] },
  { id:'square',       cat:12, req:true,  icon:'💳', name:'Payment Processor',     rec:'Square',         desc:'Cards, subscriptions, refunds',
    fields:[{k:'access_token',l:'Access Token',p:'EAAAl...',t:'password'},{k:'location_id',l:'Location ID',p:'...',t:'text'},{k:'webhook_signature_key',l:'Webhook Signature Key',p:'...',t:'password'}] },
  { id:'bank',         cat:13, req:true,  icon:'🏦', name:'Business Bank',         rec:'Any bank',       desc:'Checking, tax savings, reserve',
    fields:[{k:'bank_name',l:'Bank Name',p:'Chase Business',t:'text'},{k:'account_last4',l:'Account Last 4',p:'1234',t:'text'}] },
  { id:'quickbooks',   cat:14, req:true,  icon:'📊', name:'Accounting',            rec:'QuickBooks / Wave',desc:'Revenue, expenses, P&L',
    fields:[{k:'client_id',l:'Client ID',p:'...',t:'text'},{k:'client_secret',l:'Client Secret',p:'...',t:'password'},{k:'refresh_token',l:'Refresh Token',p:'...',t:'password'}] },
  { id:'avalara',      cat:15, req:false, icon:'🧾', name:'Sales Tax',             rec:'Avalara / TaxJar',desc:'Tax calculation & collection',
    fields:[{k:'api_key',l:'API Key',p:'...',t:'password'},{k:'account_id',l:'Account ID',p:'...',t:'text'}] },
  { id:'typeform',     cat:16, req:true,  icon:'📋', name:'Forms & Intake',        rec:'Typeform / Tally',desc:'Lead capture, orders, surveys',
    fields:[{k:'api_key',l:'API Key',p:'tfp_...',t:'password'},{k:'workspace_id',l:'Workspace ID',p:'...',t:'text'}] },
  { id:'docusign',     cat:17, req:false, icon:'✍️', name:'E-Signatures',          rec:'DocuSign / PandaDoc',desc:'Service agreements, contracts',
    fields:[{k:'api_key',l:'API Key',p:'...',t:'password'},{k:'account_id',l:'Account ID',p:'...',t:'text'}] },
  { id:'calendly',     cat:18, req:false, icon:'📅', name:'Scheduling',            rec:'Calendly',       desc:'Booking, reminders, meeting links',
    fields:[{k:'api_key',l:'API Key',p:'eyJ...',t:'password'},{k:'event_type_url',l:'Event Type URL',p:'https://calendly.com/...',t:'url'}] },
  { id:'twilio',       cat:19, req:false, icon:'📞', name:'Phone & Texting',       rec:'Twilio',         desc:'Business number, SMS, voice AI',
    fields:[{k:'account_sid',l:'Account SID',p:'AC...',t:'text'},{k:'auth_token',l:'Auth Token',p:'...',t:'password'},{k:'from_number',l:'From Number',p:'+1...',t:'text'}] },
  { id:'zendesk',      cat:20, req:false, icon:'🎫', name:'Customer Support',      rec:'Zendesk / Help Scout',desc:'Tickets, priority, escalation',
    fields:[{k:'subdomain',l:'Subdomain',p:'yourbiz',t:'text'},{k:'api_token',l:'API Token',p:'...',t:'password'},{k:'email',l:'Agent Email',p:'...',t:'text'}] },
  { id:'notion',       cat:21, req:true,  icon:'📖', name:'Knowledge Base',        rec:'Notion',         desc:'Policies, procedures, brand voice',
    fields:[{k:'api_key',l:'API Key',p:'secret_...',t:'password'},{k:'database_id',l:'Database ID',p:'...',t:'text'}] },
  { id:'mailchimp',    cat:22, req:false, icon:'📣', name:'Marketing Email',       rec:'Mailchimp / ConvertKit',desc:'Newsletters, sequences, campaigns',
    fields:[{k:'api_key',l:'API Key',p:'...',t:'password'},{k:'list_id',l:'Audience ID',p:'...',t:'text'}] },
  { id:'buffer',       cat:23, req:false, icon:'📱', name:'Social Scheduling',     rec:'Buffer / Later', desc:'Drafts, calendars, engagement',
    fields:[{k:'access_token',l:'Access Token',p:'...',t:'password'}] },
  { id:'canva',        cat:24, req:false, icon:'🎨', name:'Design & Video',        rec:'Canva / Adobe Express',desc:'Graphics, ads, social content',
    fields:[{k:'api_token',l:'API Token',p:'...',t:'password'}] },
  { id:'semrush',      cat:25, req:false, icon:'🔍', name:'SEO & Keywords',        rec:'Semrush / Google Search Console',desc:'Rankings, content gaps, competitors',
    fields:[{k:'api_key',l:'API Key',p:'...',t:'password'}] },
  { id:'ga4',          cat:26, req:true,  icon:'📈', name:'Analytics',             rec:'Google Analytics 4',desc:'Visitors, conversions, revenue by source',
    fields:[{k:'measurement_id',l:'Measurement ID',p:'G-XXXXXX',t:'text'},{k:'api_secret',l:'API Secret',p:'...',t:'password'}] },
  { id:'sentry',       cat:27, req:true,  icon:'🚨', name:'Error Monitoring',      rec:'Sentry / UptimeRobot',desc:'Downtime, errors, failed automations',
    fields:[{k:'dsn',l:'DSN',p:'https://xxx@oyyy.ingest.sentry.io/zzz',t:'url'},{k:'uptime_api_key',l:'UptimeRobot Key',p:'...',t:'password'}] },
  { id:'onepassword',  cat:28, req:true,  icon:'🔑', name:'Password Manager',      rec:'1Password / Bitwarden',desc:'Unique passwords, 2FA, access levels',
    fields:[{k:'service_account_token',l:'Service Account Token',p:'ops_...',t:'password'}] },
  { id:'termly',       cat:29, req:true,  icon:'⚖️', name:'Privacy & Compliance',  rec:'Termly / iubenda',desc:'Privacy policy, cookies, data requests',
    fields:[{k:'api_key',l:'API Key',p:'...',t:'password'},{k:'website_id',l:'Website ID',p:'...',t:'text'}] },
  { id:'backblaze',    cat:30, req:true,  icon:'💾', name:'Backup & Recovery',     rec:'Backblaze B2 / S3',desc:'Website, DB, contracts, AI instructions',
    fields:[{k:'key_id',l:'Key ID',p:'...',t:'text'},{k:'application_key',l:'Application Key',p:'...',t:'password'},{k:'bucket_name',l:'Bucket Name',p:'...',t:'text'}] },
  { id:'clickup',      cat:31, req:true,  icon:'✅', name:'Task Management',       rec:'ClickUp / Notion',desc:'Work tracking, deadlines, recurring ops',
    fields:[{k:'api_key',l:'API Key',p:'pk_...',t:'password'},{k:'workspace_id',l:'Workspace ID',p:'...',t:'text'}] },
  { id:'dashboard',    cat:32, req:true,  icon:'👁️', name:'Owner Dashboard',       rec:'Custom (this app)',desc:'Approvals, reports, AI controls',
    fields:[{k:'note',l:'Note',p:'Built into Max — no external key needed',t:'text'}] },
];

function BusinessTab({ attorney }) {
  const [dash, setDash]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [section, setSection]     = useState('overview');
  const [prospects, setProspects] = useState([]);
  const [outreach, setOutreach]   = useState([]);
  const [revenue, setRevenue]     = useState([]);
  const [content, setContent]     = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [tickets, setTickets]     = useState([]);
  const [weeklyReport, setWeeklyReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [improvement, setImprovement] = useState(null);
  const [runningAgent, setRunningAgent] = useState(false);
  const [generating, setGenerating]    = useState('');
  const [msg, setMsg]             = useState('');
  // connectors state
  const [connectedServices, setConnectedServices] = useState({});
  const [expandedConn, setExpandedConn]           = useState(null);
  const [connFields, setConnFields]               = useState({});
  const [connSaving, setConnSaving]               = useState(null);

  const apiFetch = (path, opts) => fetch(path, { credentials: 'include', ...opts });

  const loadDash = async () => {
    setLoading(true);
    const r = await apiFetch('/api/biz/dashboard').catch(() => null);
    if (r?.ok) setDash(await r.json());
    setLoading(false);
  };

  const loadConnectors = async () => {
    const r = await apiFetch('/api/connectors').catch(() => null);
    if (r?.ok) {
      const d = await r.json();
      const map = {};
      (d.connectors || []).forEach(c => { map[c.service] = c.connected_at; });
      setConnectedServices(map);
    }
  };

  const saveConnector = async (id) => {
    setConnSaving(id);
    const def = CONNECTORS.find(c => c.id === id);
    const config = {};
    (def?.fields || []).forEach(f => { config[f.k] = connFields[id]?.[f.k] || ''; });
    const r = await apiFetch('/api/connectors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service: id, config }),
    }).catch(() => null);
    if (r?.ok) { setMsg(`${def?.name} connected.`); await loadConnectors(); setExpandedConn(null); }
    else setMsg('Could not save — check your credentials and try again.');
    setConnSaving(null);
  };

  const disconnectConnector = async (id) => {
    const def = CONNECTORS.find(c => c.id === id);
    const r = await apiFetch(`/api/connectors/${id}`, { method: 'DELETE' }).catch(() => null);
    if (r?.ok) { setMsg(`${def?.name} disconnected.`); await loadConnectors(); }
  };

  const loadSection = async (s) => {
    setSection(s);
    if (s === 'connectors') {
      await loadConnectors();
      return;
    }
    if (s === 'prospects') {
      const r = await apiFetch('/api/biz/prospects').catch(() => null);
      if (r?.ok) setProspects(await r.json());
    } else if (s === 'outreach') {
      const r = await apiFetch('/api/biz/outreach').catch(() => null);
      if (r?.ok) setOutreach(await r.json());
    } else if (s === 'revenue') {
      const r = await apiFetch('/api/biz/revenue').catch(() => null);
      if (r?.ok) setRevenue(await r.json());
    } else if (s === 'content') {
      const r = await apiFetch('/api/biz/content').catch(() => null);
      if (r?.ok) setContent(await r.json());
    } else if (s === 'approvals') {
      const r = await apiFetch('/api/biz/approvals').catch(() => null);
      if (r?.ok) setApprovals(await r.json());
    } else if (s === 'support') {
      const r = await apiFetch('/api/biz/support').catch(() => null);
      if (r?.ok) setTickets(await r.json());
    } else if (s === 'weekly') {
      const r = await apiFetch('/api/biz/weekly-report').catch(() => null);
      if (r?.ok) setWeeklyReport(await r.json());
    } else if (s === 'monthly') {
      const r = await apiFetch('/api/biz/monthly-report').catch(() => null);
      if (r?.ok) setMonthlyReport(await r.json());
    } else if (s === 'improve') {
      const r = await apiFetch('/api/biz/improve', { method: 'POST' }).catch(() => null);
      if (r?.ok) setImprovement(await r.json());
    }
  };

  useEffect(() => { loadDash(); loadConnectors(); }, []);

  const runAgent = async () => {
    setRunningAgent(true); setMsg('');
    const r = await apiFetch('/api/biz/daily-run', { method: 'POST' }).catch(() => null);
    if (r?.ok) { setMsg('Daily run complete.'); await loadDash(); }
    else setMsg('Error running daily agent.');
    setRunningAgent(false);
  };

  const generateProspects = async () => {
    setGenerating('prospects');
    const r = await apiFetch('/api/biz/prospects/generate', { method: 'POST' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setMsg(`Added ${d.added} prospects.`); await loadSection('prospects'); }
    else setMsg('Could not generate prospects — set up your business first.');
    setGenerating('');
  };

  const generateContent = async () => {
    setGenerating('content');
    const r = await apiFetch('/api/biz/content/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'social', platform: 'LinkedIn', count: 5 }),
    }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setMsg(`Created ${d.generated} posts.`); await loadSection('content'); }
    else setMsg('Could not generate content.');
    setGenerating('');
  };

  const draftOutreach = async (prospect_id) => {
    setGenerating('outreach_' + prospect_id);
    const r = await apiFetch('/api/biz/outreach/draft', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prospect_id }),
    }).catch(() => null);
    if (r?.ok) { setMsg('Email drafted.'); await loadSection('outreach'); setSection('outreach'); }
    else setMsg('Could not draft email.');
    setGenerating('');
  };

  const sendOutreach = async (id) => {
    const r = await apiFetch(`/api/biz/outreach/${id}/send`, { method: 'POST' }).catch(() => null);
    if (r?.ok) { setMsg('Email sent.'); await loadSection('outreach'); }
    else setMsg('Send failed — check email config.');
  };

  const approve = async (id) => {
    await apiFetch(`/api/biz/approvals/${id}/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    await loadSection('approvals'); await loadDash();
  };
  const reject = async (id) => {
    await apiFetch(`/api/biz/approvals/${id}/reject`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    await loadSection('approvals'); await loadDash();
  };

  const resolveTicket = async (id) => {
    await apiFetch(`/api/biz/support/${id}/resolve`, { method: 'PATCH' });
    await loadSection('support');
  };

  const card = (children, extra = {}) => (
    <div style={{ background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', ...extra }}>
      {children}
    </div>
  );

  const badge = (label, color = '#6b7280') => (
    <span style={{ background: color + '20', color, borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 700 }}>{label}</span>
  );

  const sections = [
    { id: 'overview', label: 'Overview' },
    { id: 'connectors', label: 'Connectors' },
    { id: 'prospects', label: 'Prospects' },
    { id: 'outreach', label: 'Outreach' },
    { id: 'revenue', label: 'Revenue' },
    { id: 'content', label: 'Content' },
    { id: 'support', label: 'Support' },
    { id: 'approvals', label: 'Approvals' },
    { id: 'weekly', label: 'Weekly' },
    { id: 'monthly', label: 'Monthly' },
    { id: 'improve', label: 'Improve' },
  ];

  const statusColors = { new: '#6b7280', contacted: '#3b82f6', replied: '#8b5cf6', demo_scheduled: '#f59e0b', trial: '#f97316', customer: '#10b981', lost: '#ef4444' };

  return (
    <div style={{ paddingTop: 16, paddingBottom: 32 }}>
      {/* Header */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 800, fontSize: 20, color: '#111' }}>Business Operations</div>
        <div style={{ fontSize: 13, color: '#6b7280', marginTop: 2 }}>
          {dash?.business?.business_name || 'No business set up yet'} · Max runs this daily
        </div>
      </div>

      {/* Section nav */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 16, paddingBottom: 4, scrollbarWidth: 'none' }}>
        {sections.map(s => {
          const missingRequired = s.id === 'connectors'
            ? CONNECTORS.filter(c => c.req && !connectedServices[c.id]).length
            : 0;
          return (
            <button key={s.id} onClick={() => loadSection(s.id)} style={{
              padding: '6px 12px', borderRadius: 20, border: 'none', fontSize: 12, fontWeight: 600,
              background: section === s.id ? '#111' : '#f3f4f6', color: section === s.id ? '#fff' : '#374151',
              cursor: 'pointer', whiteSpace: 'nowrap', position: 'relative',
            }}>
              {s.label}
              {s.id === 'approvals' && dash?.pendingApprovals > 0 && (
                <span style={{ position: 'absolute', top: -4, right: -4, background: '#ef4444', color: '#fff', borderRadius: '50%', width: 16, height: 16, fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {dash.pendingApprovals}
                </span>
              )}
              {s.id === 'connectors' && missingRequired > 0 && (
                <span style={{ position: 'absolute', top: -4, right: -4, background: '#f59e0b', color: '#fff', borderRadius: '50%', width: 16, height: 16, fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {missingRequired}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {msg && <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 13, color: '#15803d' }}>{msg}</div>}

      {/* ── OVERVIEW ── */}
      {section === 'overview' && (
        <>
          {loading ? <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af' }}>Loading...</div> : (
            <>
              {/* Run daily agent button */}
              <button onClick={runAgent} disabled={runningAgent} style={{
                width: '100%', padding: '12px 16px', borderRadius: 10, border: 'none', marginBottom: 12,
                background: runningAgent ? '#e5e7eb' : '#111', color: runningAgent ? '#9ca3af' : '#fff',
                fontWeight: 700, fontSize: 14, cursor: runningAgent ? 'not-allowed' : 'pointer',
              }}>
                {runningAgent ? 'Running daily checklist...' : 'Run Daily Checklist Now'}
              </button>

              {/* Financial summary */}
              {card(<>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Financials (30 days)</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[
                    ['Revenue', `$${(dash?.financials?.revenue30 || 0).toLocaleString()}`],
                    ['Expenses', `$${(dash?.financials?.expenses30 || 0).toLocaleString()}`],
                    ['Profit', `$${(dash?.financials?.profit30 || 0).toLocaleString()}`],
                    ['MRR', `$${(dash?.financials?.mrr || 0).toLocaleString()}`],
                    ['Tax Reserve', `$${(dash?.financials?.taxReserve || 0).toLocaleString()}`],
                    ['Safe to Withdraw', `$${(dash?.financials?.safeToWithdraw || 0).toLocaleString()}`],
                  ].map(([label, val]) => (
                    <div key={label} style={{ background: '#f9fafb', borderRadius: 8, padding: '10px 12px' }}>
                      <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600 }}>{label}</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: '#111', marginTop: 2 }}>{val}</div>
                    </div>
                  ))}
                </div>
              </>)}

              {/* Pipeline summary */}
              {card(<>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Pipeline</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {Object.entries(dash?.prospects || {}).map(([status, count]) => (
                    <div key={status} style={{ background: (statusColors[status] || '#6b7280') + '15', borderRadius: 8, padding: '8px 12px', textAlign: 'center' }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: statusColors[status] || '#111' }}>{count}</div>
                      <div style={{ fontSize: 11, color: '#6b7280', textTransform: 'capitalize' }}>{status.replace('_', ' ')}</div>
                    </div>
                  ))}
                  <div style={{ background: '#10b981' + '15', borderRadius: 8, padding: '8px 12px', textAlign: 'center' }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#10b981' }}>{dash?.activeCustomers || 0}</div>
                    <div style={{ fontSize: 11, color: '#6b7280' }}>Active Customers</div>
                  </div>
                </div>
              </>)}

              {/* Status chips */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                {dash?.pendingApprovals > 0 && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px', flex: 1, minWidth: 140 }}>
                    <div style={{ fontWeight: 700, color: '#dc2626', fontSize: 13 }}>⚠ {dash.pendingApprovals} Need Your Approval</div>
                    <button onClick={() => loadSection('approvals')} style={{ marginTop: 4, fontSize: 12, color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 600 }}>Review now →</button>
                  </div>
                )}
                {dash?.openTickets > 0 && (
                  <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, padding: '8px 12px', flex: 1, minWidth: 140 }}>
                    <div style={{ fontWeight: 700, color: '#c2410c', fontSize: 13 }}>🎫 {dash.openTickets} Open Tickets</div>
                    <button onClick={() => loadSection('support')} style={{ marginTop: 4, fontSize: 12, color: '#c2410c', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 600 }}>Handle →</button>
                  </div>
                )}
                {dash?.scheduledContent > 0 && (
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '8px 12px', flex: 1, minWidth: 140 }}>
                    <div style={{ fontWeight: 700, color: '#15803d', fontSize: 13 }}>📅 {dash.scheduledContent} Posts Scheduled</div>
                  </div>
                )}
              </div>

              {/* Latest daily report */}
              {dash?.latestReport && card(<>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Latest Daily Report</div>
                <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 8 }}>{new Date(dash.latestReport.created_at).toLocaleDateString()}</div>
                <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.6 }}>{dash.latestReport.report_text}</div>
              </>)}
            </>
          )}
        </>
      )}

      {/* ── CONNECTORS ── */}
      {section === 'connectors' && (() => {
        const connected = Object.keys(connectedServices).length;
        const required  = CONNECTORS.filter(c => c.req);
        const connectedReq = required.filter(c => connectedServices[c.id]).length;
        return (
          <>
            {/* Progress bar */}
            {card(<>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                <div style={{ fontWeight:700, fontSize:14 }}>Service Connectors</div>
                <div style={{ fontSize:12, color:'#6b7280' }}>{connected} / {CONNECTORS.length} connected</div>
              </div>
              <div style={{ background:'#f3f4f6', borderRadius:99, height:8, overflow:'hidden', marginBottom:6 }}>
                <div style={{ height:'100%', width:`${Math.round(connected/CONNECTORS.length*100)}%`, background:'#10b981', borderRadius:99, transition:'width 0.4s' }} />
              </div>
              <div style={{ fontSize:12, color:'#6b7280' }}>
                Required: {connectedReq}/{required.length} · These unlock Max's ability to operate your business automatically.
              </div>
            </>)}

            {/* Min-stack notice */}
            {connectedReq < required.length && (
              <div style={{ background:'#fefce8', border:'1px solid #fde68a', borderRadius:10, padding:'10px 14px', marginBottom:12, fontSize:13, color:'#92400e' }}>
                <strong>Minimum stack:</strong> Connect all {required.length} required services before Max can fully operate your business. Start with Stripe, SendGrid, and your CRM.
              </div>
            )}

            {/* Category groups */}
            {['Required', 'Optional'].map(group => {
              const isReq = group === 'Required';
              const list  = CONNECTORS.filter(c => c.req === isReq);
              return (
                <div key={group} style={{ marginBottom:16 }}>
                  <div style={{ fontSize:11, fontWeight:700, color:'#9ca3af', textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>{group}</div>
                  {list.map(conn => {
                    const isConn    = !!connectedServices[conn.id];
                    const isExpanded = expandedConn === conn.id;
                    const fields    = connFields[conn.id] || {};
                    return (
                      <div key={conn.id} style={{ background:'#fff', borderRadius:12, marginBottom:8, boxShadow:'0 1px 4px rgba(0,0,0,0.06)', overflow:'hidden' }}>
                        {/* Header row */}
                        <div
                          onClick={() => setExpandedConn(isExpanded ? null : conn.id)}
                          style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 14px', cursor:'pointer' }}
                        >
                          <div style={{ fontSize:20, flexShrink:0 }}>{conn.icon}</div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                              <span style={{ fontWeight:700, fontSize:13, color:'#111' }}>{conn.name}</span>
                              <span style={{ fontSize:10, color:'#9ca3af' }}>#{conn.cat}</span>
                            </div>
                            <div style={{ fontSize:11, color:'#6b7280', marginTop:1 }}>{conn.rec} · {conn.desc}</div>
                          </div>
                          <div style={{ flexShrink:0, display:'flex', alignItems:'center', gap:6 }}>
                            {isConn
                              ? <span style={{ background:'#dcfce7', color:'#15803d', borderRadius:99, padding:'3px 8px', fontSize:11, fontWeight:700 }}>✓ Connected</span>
                              : <span style={{ background:'#f3f4f6', color:'#6b7280', borderRadius:99, padding:'3px 8px', fontSize:11, fontWeight:600 }}>Not set</span>
                            }
                            <span style={{ color:'#9ca3af', fontSize:12 }}>{isExpanded ? '▲' : '▼'}</span>
                          </div>
                        </div>

                        {/* Expanded form */}
                        {isExpanded && (
                          <div style={{ borderTop:'1px solid #f3f4f6', padding:'12px 14px', background:'#fafafa' }}>
                            {conn.fields.map(f => (
                              <div key={f.k} style={{ marginBottom:10 }}>
                                <label style={{ display:'block', fontSize:11, fontWeight:700, color:'#374151', marginBottom:4 }}>{f.l}</label>
                                <input
                                  type={f.t === 'password' ? 'password' : 'text'}
                                  placeholder={f.p}
                                  value={fields[f.k] || ''}
                                  onChange={e => setConnFields(prev => ({
                                    ...prev, [conn.id]: { ...(prev[conn.id]||{}), [f.k]: e.target.value }
                                  }))}
                                  style={{ width:'100%', padding:'8px 10px', borderRadius:8, border:'1px solid #d1d5db', fontSize:12, boxSizing:'border-box', fontFamily:'monospace' }}
                                />
                              </div>
                            ))}
                            <div style={{ display:'flex', gap:8, marginTop:4 }}>
                              <button
                                onClick={() => saveConnector(conn.id)}
                                disabled={connSaving === conn.id}
                                style={{ flex:1, padding:'8px', borderRadius:8, border:'none', background:'#111', color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer' }}
                              >
                                {connSaving === conn.id ? 'Saving...' : (isConn ? 'Update' : 'Connect')}
                              </button>
                              {isConn && (
                                <button
                                  onClick={() => disconnectConnector(conn.id)}
                                  style={{ padding:'8px 12px', borderRadius:8, border:'none', background:'#fef2f2', color:'#dc2626', fontWeight:700, fontSize:13, cursor:'pointer' }}
                                >
                                  Disconnect
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </>
        );
      })()}

      {/* ── PROSPECTS ── */}
      {section === 'prospects' && (
        <>
          <button onClick={generateProspects} disabled={!!generating} style={{
            width: '100%', padding: '10px 16px', borderRadius: 10, border: 'none', marginBottom: 12,
            background: generating === 'prospects' ? '#e5e7eb' : '#7c3aed', color: generating === 'prospects' ? '#9ca3af' : '#fff',
            fontWeight: 700, fontSize: 13, cursor: generating ? 'not-allowed' : 'pointer',
          }}>
            {generating === 'prospects' ? 'Finding prospects...' : 'Max: Find 10 New Prospects'}
          </button>
          {prospects.length === 0 && <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af', fontSize: 13 }}>No prospects yet. Click above to let Max find them.</div>}
          {prospects.map(p => card(
            <div key={p.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#111' }}>{p.business_name}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>{p.contact_name} · {p.industry} · {p.location}</div>
                </div>
                {badge(p.status?.replace('_', ' ') || 'new', statusColors[p.status] || '#6b7280')}
              </div>
              {p.problem_noticed && <div style={{ fontSize: 12, color: '#374151', marginBottom: 8, background: '#f9fafb', borderRadius: 6, padding: '6px 10px' }}>Problem: {p.problem_noticed}</div>}
              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={() => draftOutreach(p.id)} disabled={!!generating} style={{
                  flex: 1, padding: '7px 10px', borderRadius: 8, border: 'none', background: '#eff6ff', color: '#2563eb',
                  fontWeight: 600, fontSize: 12, cursor: 'pointer',
                }}>
                  {generating === 'outreach_' + p.id ? 'Writing...' : 'Draft Email'}
                </button>
                {p.email && <div style={{ fontSize: 11, color: '#9ca3af', alignSelf: 'center' }}>{p.email}</div>}
              </div>
            </div>
          ))}
        </>
      )}

      {/* ── OUTREACH ── */}
      {section === 'outreach' && (
        <>
          {outreach.length === 0 && <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af', fontSize: 13 }}>No outreach messages yet. Go to Prospects and click Draft Email.</div>}
          {outreach.map(o => card(
            <div key={o.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{o.business_name || 'Prospect'}</div>
                {badge(o.status, o.status === 'sent' ? '#10b981' : o.status === 'replied' ? '#7c3aed' : '#6b7280')}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>{o.subject}</div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 10, lineHeight: 1.5 }}>{o.message}</div>
              {o.status === 'draft' && (
                <button onClick={() => sendOutreach(o.id)} style={{
                  padding: '7px 14px', borderRadius: 8, border: 'none', background: '#111', color: '#fff',
                  fontWeight: 600, fontSize: 12, cursor: 'pointer',
                }}>Send Email</button>
              )}
            </div>
          ))}
        </>
      )}

      {/* ── REVENUE ── */}
      {section === 'revenue' && (
        <>
          {revenue.length === 0 && <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af', fontSize: 13 }}>No revenue recorded yet.</div>}
          {revenue.map(r => card(
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#111' }}>{r.business_name || 'Revenue'}</div>
                <div style={{ fontSize: 11, color: '#9ca3af' }}>{r.description} · {new Date(r.date).toLocaleDateString()}</div>
              </div>
              <div style={{ fontWeight: 800, fontSize: 16, color: r.type === 'refund' ? '#ef4444' : '#10b981' }}>
                {r.type === 'refund' ? '-' : '+'}${parseFloat(r.amount).toLocaleString()}
              </div>
            </div>
          ))}
        </>
      )}

      {/* ── CONTENT ── */}
      {section === 'content' && (
        <>
          <button onClick={generateContent} disabled={!!generating} style={{
            width: '100%', padding: '10px 16px', borderRadius: 10, border: 'none', marginBottom: 12,
            background: generating === 'content' ? '#e5e7eb' : '#0ea5e9', color: generating === 'content' ? '#9ca3af' : '#fff',
            fontWeight: 700, fontSize: 13, cursor: generating ? 'not-allowed' : 'pointer',
          }}>
            {generating === 'content' ? 'Creating content...' : 'Max: Generate 5 LinkedIn Posts'}
          </button>
          {content.length === 0 && <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af', fontSize: 13 }}>No content yet. Click above to let Max create posts.</div>}
          {content.map(c => card(
            <div key={c.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ fontWeight: 600, fontSize: 12, color: '#374151' }}>{c.platform} · {c.type}</div>
                {badge(c.status, c.status === 'published' ? '#10b981' : c.status === 'scheduled' ? '#3b82f6' : '#6b7280')}
              </div>
              {c.title && <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{c.title}</div>}
              <div style={{ fontSize: 12, color: '#6b7280', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{c.content}</div>
              {c.scheduled_at && <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 6 }}>Scheduled: {new Date(c.scheduled_at).toLocaleDateString()}</div>}
            </div>
          ))}
        </>
      )}

      {/* ── SUPPORT ── */}
      {section === 'support' && (
        <>
          {tickets.length === 0 && <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af', fontSize: 13 }}>No support tickets.</div>}
          {tickets.map(t => card(
            <div key={t.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{t.customer_name || 'Customer'}: {t.subject}</div>
                {badge(t.priority, t.priority === 'urgent' ? '#ef4444' : t.priority === 'high' ? '#f59e0b' : '#6b7280')}
              </div>
              <div style={{ fontSize: 12, color: '#374151', marginBottom: 8 }}>{t.message}</div>
              {t.ai_response && (
                <div style={{ background: '#f0fdf4', borderRadius: 6, padding: '8px 10px', marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#15803d', marginBottom: 4 }}>Max's Response</div>
                  <div style={{ fontSize: 12, color: '#374151' }}>{t.ai_response}</div>
                </div>
              )}
              {t.escalated_to_owner && <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 700, marginBottom: 6 }}>⚠ Escalated to you</div>}
              {t.status === 'open' || t.status === 'escalated' ? (
                <button onClick={() => resolveTicket(t.id)} style={{ padding: '6px 12px', borderRadius: 8, border: 'none', background: '#10b981', color: '#fff', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>Mark Resolved</button>
              ) : badge('Resolved', '#10b981')}
            </div>
          ))}
        </>
      )}

      {/* ── APPROVALS ── */}
      {section === 'approvals' && (
        <>
          {approvals.length === 0 && <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af', fontSize: 13 }}>No pending approvals. Max has everything handled.</div>}
          {approvals.map(a => card(
            <div key={a.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{a.title}</div>
                {a.amount && <div style={{ fontWeight: 800, color: '#111' }}>${parseFloat(a.amount).toLocaleString()}</div>}
              </div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 10 }}>{a.description}</div>
              <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 10 }}>{new Date(a.created_at).toLocaleString()}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => approve(a.id)} style={{ flex: 1, padding: '8px', borderRadius: 8, border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Approve</button>
                <button onClick={() => reject(a.id)} style={{ flex: 1, padding: '8px', borderRadius: 8, border: 'none', background: '#ef4444', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Reject</button>
              </div>
            </div>
          ))}
        </>
      )}

      {/* ── WEEKLY ── */}
      {section === 'weekly' && (
        weeklyReport ? card(<>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Weekly Report</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            {[
              ['Revenue', `$${(weeklyReport.financials?.revenue30||0).toLocaleString()}`],
              ['Profit', `$${(weeklyReport.financials?.profit30||0).toLocaleString()}`],
              ['MRR', `$${(weeklyReport.financials?.mrr||0).toLocaleString()}`],
              ['Conversion', `${weeklyReport.conversion_rate}%`],
            ].map(([l,v]) => (
              <div key={l} style={{ background: '#f9fafb', borderRadius: 8, padding: '8px 12px' }}>
                <div style={{ fontSize: 11, color: '#9ca3af' }}>{l}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#111' }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.7 }}>{weeklyReport.report}</div>
        </>) : <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af' }}>Loading weekly report...</div>
      )}

      {/* ── MONTHLY ── */}
      {section === 'monthly' && (
        monthlyReport ? card(<>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Monthly Report</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            {[
              ['Revenue', `$${(monthlyReport.financials?.revenue30||0).toLocaleString()}`],
              ['Profit', `$${(monthlyReport.financials?.profit30||0).toLocaleString()}`],
              ['Tax Reserve', `$${(monthlyReport.financials?.taxReserve||0).toLocaleString()}`],
              ['Withdraw', `$${(monthlyReport.financials?.safeToWithdraw||0).toLocaleString()}`],
            ].map(([l,v]) => (
              <div key={l} style={{ background: '#f9fafb', borderRadius: 8, padding: '8px 12px' }}>
                <div style={{ fontSize: 11, color: '#9ca3af' }}>{l}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#111' }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.7 }}>{monthlyReport.report}</div>
        </>) : <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af' }}>Loading monthly report...</div>
      )}

      {/* ── IMPROVE ── */}
      {section === 'improve' && (
        improvement ? card(<>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Max's Improvement Pick</div>
            {badge(improvement.priority || 'high', improvement.priority === 'critical' ? '#dc2626' : improvement.priority === 'high' ? '#f59e0b' : '#6b7280')}
          </div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', marginBottom: 4 }}>WEAK POINT</div>
            <div style={{ fontSize: 13, color: '#374151' }}>{improvement.weak_point}</div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', marginBottom: 4 }}>IMPACT</div>
            <div style={{ fontSize: 13, color: '#374151' }}>{improvement.impact}</div>
          </div>
          <div style={{ background: '#f0fdf4', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#15803d', marginBottom: 4 }}>THE FIX</div>
            <div style={{ fontSize: 13, color: '#374151' }}>{improvement.fix}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', marginBottom: 4 }}>HOW TO MEASURE SUCCESS</div>
            <div style={{ fontSize: 13, color: '#374151' }}>{improvement.how_to_test}</div>
          </div>
        </>) : <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af' }}>Analyzing your business...</div>
      )}
    </div>
  );
}

export default function MaxDashboard() {
  const nav = useNavigate();
  const tabBarRef = useRef(null);
  const [attorney, setAttorney]   = useState(null);
  const [toasts, setToasts]       = useState([]);

  useEffect(() => {
    _maxToast = (msg) => {
      const id = Date.now() + Math.random();
      setToasts(t => [...t, { id, msg }]);
      setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 8000);
    };
    return () => { _maxToast = null; };
  }, []);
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

    // Pre-load badge counts so they show before opening the tabs
    fetch('/api/social/queue', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setSocialBadge((d.queue || []).length); })
      .catch(() => {});
    fetch('/api/trials', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setVaultBadge((d.trials || []).filter(t => t.status === 'active' && t.days_left !== null && t.days_left <= 7).length); })
      .catch(() => {});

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

  const [socialBadge, setSocialBadge] = useState(0);
  const [vaultBadge, setVaultBadge]   = useState(0);
  const [walletUnlocked, setWalletUnlocked] = useState(false);
  const walletTaps = useRef(0);
  const walletTimer = useRef(null);

  const handleLogoTap = () => {
    walletTaps.current += 1;
    clearTimeout(walletTimer.current);
    if (walletTaps.current >= 5) {
      walletTaps.current = 0;
      setWalletUnlocked(v => !v);
      if (!walletUnlocked) setTab('wallet');
    } else {
      walletTimer.current = setTimeout(() => { walletTaps.current = 0; }, 1800);
    }
  };

  // ── Global mic (available on all tabs) ─────────────────────────────────────
  const [listening, setListening]   = useState(false);
  const [micError, setMicError]     = useState('');
  const [micPrompt, setMicPrompt]   = useState(false);
  const stopVoiceRef                = useRef(null);

  const startVoice = async () => {
    setListening(true);
    setMicError('');
    try {
      stopVoiceRef.current = await startDeepgramVoice(
        t => { /* transcript goes to active tab via global input if needed */ },
        s => { if (s === 'idle') setListening(false); },
      );
      if (!stopVoiceRef.current || stopVoiceRef.current.toString() === '() => {}') {
        setListening(false);
        maxToast('Mic unavailable — check DEEPGRAM_API_KEY in Railway.');
      }
    } catch (e) {
      setListening(false);
      maxToast('Mic error: ' + (e.message || 'unknown'));
    }
  };

  const toggleVoice = async () => {
    if (listening) {
      stopVoiceRef.current?.();
      stopVoiceRef.current = null;
      setListening(false);
      return;
    }
    startVoice();
  };

  const TABS = [
    { id: 'teacher',     icon: '👨‍🏫', label: 'Max'       },
    { id: 'business',    icon: '💼', label: 'Business'  },
    { id: 'life',        icon: '🌐', label: 'Life'      },
    { id: 'mission',     icon: '🚀', label: 'Mission'   },
    { id: 'idea',        icon: '💡', label: 'Ideas'     },
    { id: 'explain',     icon: '🔎', label: 'Explain'   },
    { id: 'negotiate',   icon: '🤝', label: 'Negotiate' },
    { id: 'whatif',      icon: '⏳', label: 'What If'   },
    { id: 'invent',      icon: '⚗️', label: 'Invent'    },
    { id: 'brief',       icon: '☀️', label: 'Brief'     },
    { id: 'memory',      icon: '🧠', label: 'Memory'    },
    { id: 'projects',    icon: '🗂', label: 'Projects'  },
    { id: 'notes',       icon: '📝', label: 'Notes'     },
    { id: 'research',    icon: '🔍', label: 'Research'  },
    { id: 'briefing',    icon: '📋', label: 'Briefing'  },
    { id: 'tutor',       icon: '🎒', label: 'Tutor'     },
    { id: 'email',       icon: '📬', label: 'Email'     },
    { id: 'social',      icon: '📣', label: 'Social'    },
    { id: 'banner',      icon: '📢', label: 'Banner'    },
    { id: 'trade',       icon: '📈', label: 'Trade'     },
    { id: 'food',        icon: '🍔', label: 'Food'      },
    { id: 'wishlist',    icon: '🎁', label: 'Wish List' },
    { id: 'interview',   icon: '💼', label: 'Interview' },
    { id: 'accounting',  icon: '📊', label: 'Money'     },
    { id: 'grocery',     icon: '🛒', label: 'Grocery'   },
    { id: 'card',        icon: '🪪', label: 'Card'      },
    { id: 'vault',       icon: '🔑', label: 'Vault'     },
    { id: 'connectors',  icon: '🔌', label: 'Connect'   },
    { id: 'diagnostics', icon: '🔬', label: 'Diagnose'  },
    { id: 'fleet',       icon: '🤖', label: 'Fleet'     },
    ...(walletUnlocked ? [{ id: 'wallet', icon: '🗒️', label: 'Memo Pad' }] : []),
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
        div::-webkit-scrollbar { display: none; }
      `}</style>

      {/* Top bar */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: '#fff', borderBottom: '1px solid #e5e7eb',
        padding: '10px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 24, cursor: 'default', userSelect: 'none' }} onClick={handleLogoTap}>🤖</span>
          <span style={{ fontWeight: 800, fontSize: 17, color: '#111' }}>Max</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {!installed && pwaPrompt && (
            <button onClick={install} style={{
              background: '#7c3aed', color: '#fff', border: 'none',
              borderRadius: 10, padding: '6px 14px', fontSize: 12, fontWeight: 600,
            }}>Install</button>
          )}
          <button onClick={toggleVoice} title={listening ? 'Stop listening' : 'Talk to Max'} style={{
            width: 36, height: 36, borderRadius: 10, border: 'none', flexShrink: 0,
            background: listening ? '#ef4444' : '#ede9fe', color: listening ? '#fff' : '#7c3aed',
            fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}>{listening ? '⏹' : '🎤'}</button>
          <button onClick={logout} style={{
            background: 'none', border: 'none', color: '#9ca3af', fontSize: 12, fontWeight: 500,
          }}>Sign out</button>
        </div>
      </div>

      {/* Mic error banner */}
      {micError && (
        <div style={{ background: '#fef2f2', borderBottom: '1px solid #fecaca', padding: '8px 16px', fontSize: 12, color: '#b91c1c', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>🎤 {micError}</span>
          <button onClick={() => setMicError('')} style={{ background: 'none', border: 'none', color: '#b91c1c', cursor: 'pointer', fontSize: 16 }}>✕</button>
        </div>
      )}

      {/* Tab bar — arrows + horizontally scrollable strip */}
      <div style={{
        background: '#fff', borderBottom: '1px solid #e5e7eb',
        display: 'flex', alignItems: 'center', gap: 4, padding: '6px 8px',
        position: 'sticky', top: 53, zIndex: 40,
      }}>
        {/* Left arrow */}
        <button
          onClick={() => tabBarRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
          style={{
            flexShrink: 0, width: 30, height: 30, borderRadius: 8,
            border: '1px solid #e5e7eb', background: '#f9fafb', color: '#374151',
            fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}
        >‹</button>

        {/* Scrollable strip */}
        <div ref={tabBarRef} style={{
          flex: 1, overflowX: 'auto', WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none', msOverflowStyle: 'none',
        }}>
          <div style={{
            display: 'flex', background: '#f3f4f6', borderRadius: 12, padding: 4, gap: 2,
            minWidth: 'max-content',
          }}>
            {TABS.map(t => (
              <button key={t.id} onClick={() => {
                setTab(t.id);
                // Scroll the active tab into view
                setTimeout(() => {
                  const bar = tabBarRef.current;
                  if (!bar) return;
                  const btn = bar.querySelector(`[data-tabid="${t.id}"]`);
                  if (btn) btn.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
                }, 50);
              }} data-tabid={t.id} style={{
                padding: '7px 13px', borderRadius: 10, border: 'none', fontWeight: 600, fontSize: 12,
                background: tab === t.id ? '#fff' : 'transparent',
                color: tab === t.id ? '#111' : '#9ca3af',
                boxShadow: tab === t.id ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                transition: 'all 0.15s', whiteSpace: 'nowrap',
                display: 'flex', alignItems: 'center', gap: 4, position: 'relative',
                cursor: 'pointer',
              }}>
                <span>{t.icon}</span>
                <span>{t.label}</span>
                {t.id === 'social' && socialBadge > 0 && (
                  <span style={{
                    position: 'absolute', top: 2, right: 2,
                    background: '#ef4444', color: '#fff',
                    borderRadius: '50%', width: 16, height: 16,
                    fontSize: 10, fontWeight: 800,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    lineHeight: 1,
                  }}>{socialBadge > 9 ? '9+' : socialBadge}</span>
                )}
                {t.id === 'vault' && vaultBadge > 0 && (
                  <span style={{
                    position: 'absolute', top: 2, right: 2,
                    background: '#f59e0b', color: '#fff',
                    borderRadius: '50%', width: 16, height: 16,
                    fontSize: 10, fontWeight: 800,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    lineHeight: 1,
                  }}>{vaultBadge > 9 ? '9+' : vaultBadge}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Right arrow */}
        <button
          onClick={() => tabBarRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
          style={{
            flexShrink: 0, width: 30, height: 30, borderRadius: 8,
            border: '1px solid #e5e7eb', background: '#f9fafb', color: '#374151',
            fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}
        >›</button>
      </div>

      {/* Page content */}
      <div style={{ padding: '0 16px', maxWidth: 720, margin: '0 auto' }}>
        {tab === 'teacher'   && <TeacherTab  attorney={attorney} />}
        {tab === 'business'  && <BusinessTab attorney={attorney} />}
        {tab === 'life'      && <LifeTab />}
        {tab === 'mission'   && <MissionTab />}
        {tab === 'idea'      && <IdeaTab />}
        {tab === 'explain'   && <ExplainTab />}
        {tab === 'negotiate' && <NegotiateTab />}
        {tab === 'whatif'    && <WhatIfTab />}
        {tab === 'invent'    && <InventTab />}
        {tab === 'brief'     && <DailyBriefTab />}
        {tab === 'memory'    && <MemoryTab />}
        {tab === 'projects' && <ProjectsTab />}
        {tab === 'notes'    && <NotesTab />}
        {tab === 'research' && <ResearchTab />}
        {tab === 'briefing' && <BriefingTab attorney={attorney} />}
        {tab === 'tutor'       && <TutorTab />}
        {tab === 'email'       && <EmailTab />}
        {tab === 'social'      && <SocialTab onBadgeChange={setSocialBadge} />}
        {tab === 'banner'      && <BannerTab />}
        {tab === 'trade'       && <TradeTab />}
        {tab === 'food'        && <FoodTab />}
        {tab === 'wishlist'    && <WishlistTab />}
        {tab === 'interview'   && <InterviewTab />}
        {tab === 'accounting'  && <AccountingTab />}
        {tab === 'grocery'     && <GroceryTab />}
        {tab === 'card'        && <CardTab />}
        {tab === 'wallet'      && <WalletTab />}
        {tab === 'vault'       && <VaultTab onBadgeChange={setVaultBadge} />}
        {tab === 'connectors'  && <ConnectorsTab />}
        {tab === 'diagnostics' && <DiagnosticsTab />}
        {tab === 'fleet'       && <FleetTab />}
      </div>

      {/* Bottom safe area on mobile */}
      <div style={{ height: 32 }} />

      {/* Global error toasts */}
      {toasts.length > 0 && (
        <div style={{ position: 'fixed', bottom: 16, left: 12, right: 12, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'none' }}>
          {toasts.map(t => (
            <div key={t.id} style={{ background: '#1f2937', color: '#fff', borderRadius: 12, padding: '12px 14px', fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, boxShadow: '0 4px 20px rgba(0,0,0,0.3)', pointerEvents: 'all', borderLeft: '4px solid #ef4444' }}>
              <span>❌ {t.msg}</span>
              <button onClick={() => setToasts(p => p.filter(x => x.id !== t.id))} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: 16, flexShrink: 0, lineHeight: 1 }}>✕</button>
            </div>
          ))}
        </div>
      )}

      {/* Mic permission dialog */}
      {micPrompt && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ background: '#fff', borderRadius: 20, padding: 28, maxWidth: 340, width: '100%', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🎤</div>
            <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 8 }}>Can I use your microphone?</div>
            <p style={{ fontSize: 14, color: '#6b7280', lineHeight: 1.6, margin: '0 0 24px' }}>
              I'd like to listen so you can talk to me instead of typing. Your browser will ask you to confirm — just click <strong>Allow</strong>.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setMicPrompt(false)} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: '1px solid #e5e7eb', background: '#f9fafb', color: '#374151', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>
                Not now
              </button>
              <button onClick={() => { setMicPrompt(false); startVoice(); }} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: 'none', background: '#7c3aed', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                Allow
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
