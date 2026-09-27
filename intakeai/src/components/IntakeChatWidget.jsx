import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Loader2, Scale } from 'lucide-react';
import { intakeAPI } from '../api.js';

const ES_WORDS = /\b(hola|buenos|buenas|necesito|ayuda|abogado|abogada|mi nombre|me llamo|tengo|quiero|por favor|gracias|cómo|como|cuándo|cuando|dónde|donde|qué|que|español|espanol|habla|hablar|accidente|lesión|lesion|divorcio|custodia|demanda|compensación|compensacion|trabajo|empleador|criminal|arresto|visa|inmigraci[oó]n|soy|nosotros|usted|ustedes|también|tambien|todavía|todavia|estoy|está|esta|son|tiene|tienes|puede|puedo|decir|hacer|ahora|aquí|aqui|así|asi|sí|si|no)\b/i;
function detectSpanishText(t) { return ES_WORDS.test(t || ''); }

/* ── Colors — LOCKED, do not change ────────────────────────────────────────── */
const C = {
  brand:   '#7c3aed',
  bubble:  '#f3f4f6',
  border:  '#e5e7eb',
  msgBg:   '#fff',
  inputBg: '#fafafa',
};

const GLOBAL_CSS = `
  @keyframes la-hover {
    0%,100% { transform:translate(0,0); }
    25%      { transform:translate(-10px,-14px); }
    50%      { transform:translate(8px,-20px); }
    75%      { transform:translate(-8px,6px); }
  }
  @keyframes la-open {
    from { opacity:0; transform:translateY(8px) scale(.97); }
    to   { opacity:1; transform:translateY(0) scale(1); }
  }
  @keyframes la-msg-in   { from { opacity:0; transform:translateX(-8px); } to { opacity:1; transform:none; } }
  @keyframes la-msg-out  { from { opacity:0; transform:translateX(8px);  } to { opacity:1; transform:none; } }
  @keyframes la-dot { 0%,80%,100% { transform:translateY(0); } 40% { transform:translateY(-6px); } }
  @keyframes la-ring { 0% { box-shadow:0 0 0 0 rgba(124,58,237,.4); } 70% { box-shadow:0 0 0 10px rgba(124,58,237,0); } 100% { box-shadow:0 0 0 0 rgba(124,58,237,0); } }
  .iw-bot  { animation: la-msg-in  .22s ease-out forwards; }
  .iw-user { animation: la-msg-out .22s ease-out forwards; }
  @media (max-width: 480px) {
    .iw-panel-inner { border-radius: 16px 16px 0 0 !important; }
  }
  @keyframes la-spin { to { transform: rotate(360deg); } }
  #legal-assist-max { pointer-events: none; }
  #legal-assist-max > * { pointer-events: all; }
`;

/* ── Owner avatar — photo or fallback icon ──────────────────────────────────── */
function Avatar({ src, name = '', size = 38 }) {
  const initials = name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (src) {
    return (
      <img src={src} alt={name || 'Attorney'}
        style={{ width:size, height:size, borderRadius:'50%', objectFit:'cover', flexShrink:0, border:'2px solid rgba(255,255,255,.35)' }} />
    );
  }
  return (
    <div style={{
      width:size, height:size, borderRadius:'50%', flexShrink:0,
      background:'rgba(255,255,255,.2)', border:'2px solid rgba(255,255,255,.3)',
      display:'flex', alignItems:'center', justifyContent:'center',
      fontSize: initials ? Math.round(size * .36) : 0, fontWeight:700, color:'#fff',
    }}>
      {initials || <Scale size={Math.round(size * .42)} color="#fff" />}
    </div>
  );
}

/* ── Typing indicator ───────────────────────────────────────────────────────── */
function TypingDots() {
  return (
    <div style={{ display:'flex', gap:5, padding:'10px 15px', background:C.bubble, borderRadius:'16px 16px 16px 4px', width:'fit-content' }}>
      {[0,160,320].map(d => (
        <span key={d} style={{ width:6, height:6, borderRadius:'50%', background:'#9ca3af', display:'block', animation:`la-dot 1.2s ease-in-out ${d}ms infinite` }} />
      ))}
    </div>
  );
}

/* ── Message bubble ─────────────────────────────────────────────────────────── */
function Bubble({ role, text }) {
  const isBot = role === 'bot';
  return (
    <div className={isBot ? 'iw-bot' : 'iw-user'}
         style={{ display:'flex', justifyContent: isBot ? 'flex-start' : 'flex-end' }}>
      <div style={{
        maxWidth:'78%', padding:'10px 14px', fontSize:13.5, lineHeight:1.6,
        whiteSpace:'pre-line', wordBreak:'break-word',
        borderRadius: isBot ? '16px 16px 16px 4px' : '16px 16px 4px 16px',
        background: isBot ? C.bubble : C.brand,
        color: isBot ? '#1f2937' : '#fff',
      }}>
        {text}
      </div>
    </div>
  );
}

/* ── Chat panel ─────────────────────────────────────────────────────────────── */
function ChatPanel({ onClose, inline = false, managed = false, fill = false, lang = 'en', onLangChange, avatarUrl = '', ownerName = '' }) {
  const [messages,  setMessages]  = useState([]);
  const [input,     setInput]     = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [typing,    setTyping]    = useState(false);
  const [done,      setDone]      = useState(false);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);
  const es = lang === 'es';

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages, typing]);
  useEffect(() => { if (!done) inputRef.current?.focus(); }, [done]);

  useEffect(() => {
    let cancelled = false;
    setTyping(true);
    intakeAPI.startSession('chat', lang)
      .then(({ data }) => {
        if (cancelled) return;
        setSessionId(data.session_id);
        setTimeout(() => {
          if (cancelled) return;
          setTyping(false);
          setMessages([{ role:'bot', text:data.message, id:1 }]);
        }, 250);
      })
      .catch(() => {
        if (cancelled) return;
        setTyping(false);
        setMessages([{ role:'bot', text: es ? 'Algo salió mal. Intente de nuevo.' : 'Something went wrong. Please try again.', id:1 }]);
      });
    return () => { cancelled = true; };
  }, []);

  const addMsg = (role, text) =>
    setMessages(p => [...p, { role, text, id: Date.now() + Math.random() }]);

  const onInputChange = (e) => {
    const val = e.target.value;
    setInput(val);
    if (lang === 'en' && onLangChange && messages.length <= 1 && detectSpanishText(val)) onLangChange('es');
  };

  const send = async () => {
    const text = input.trim();
    if (!text || !sessionId || loading || done) return;
    setInput('');
    addMsg('user', text);
    setTyping(true);
    setLoading(true);
    try {
      const { data } = await intakeAPI.sendMessage(sessionId, text);
      setTimeout(() => {
        setTyping(false);
        addMsg('bot', data.message);
        setLoading(false);
        if (data.done) setDone(true);
      }, 150);
    } catch {
      setTyping(false);
      addMsg('bot', es ? 'Algo salió mal. Intente de nuevo.' : 'Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  const displayName = ownerName || 'Alex';

  return (
    <div style={{
      display:'flex', flexDirection:'column', overflow:'hidden',
      borderRadius:20, maxHeight: inline ? 480 : '78vh',
      background:C.msgBg,
      boxShadow:'0 8px 40px rgba(0,0,0,.14)',
      border:`1px solid ${C.border}`,
      ...(managed || inline ? { width:'100%' } : {}),
      // fill: size exactly to the wrapper (mobile, where the wrapper tracks the
      // space left above the on-screen keyboard)
      ...(fill ? { height:'100%', maxHeight:'none' } : {}),
    }}>

      {/* Header — color locked to brand */}
      <div style={{
        background: C.brand,
        padding:'14px 16px',
        display:'flex', alignItems:'center', justifyContent:'space-between',
        flexShrink:0,
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ position:'relative' }}>
            <Avatar src={avatarUrl} name={ownerName} size={40} />
            <span style={{
              position:'absolute', bottom:0, right:0,
              width:10, height:10, borderRadius:'50%',
              background:'#34d399', border:`2px solid ${C.brand}`,
            }} />
          </div>
          <div>
            <p style={{ margin:0, fontSize:14, fontWeight:700, color:'#fff', lineHeight:1.1 }}>
              {displayName}
            </p>
            <p style={{ margin:'3px 0 0', fontSize:11, color:'rgba(255,255,255,.75)' }}>
              👋 {es ? 'En línea · Consulta gratis' : 'Online · Free case review'}
            </p>
          </div>
        </div>

        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
          {onLangChange && (
            <div style={{ display:'flex', borderRadius:6, overflow:'hidden', border:'1px solid rgba(255,255,255,.25)' }}>
              {['en','es'].map(l => (
                <button key={l} onClick={() => onLangChange(l)} style={{
                  padding:'2px 7px', border:'none', cursor:'pointer', fontSize:10, fontWeight:700,
                  background: lang === l ? 'rgba(255,255,255,.9)' : 'transparent',
                  color: lang === l ? C.brand : 'rgba(255,255,255,.65)',
                  transition:'all .12s',
                }}>{l.toUpperCase()}</button>
              ))}
            </div>
          )}
          {!inline && onClose && (
            <button onClick={onClose} style={{
              background:'rgba(255,255,255,.12)', border:'none', borderRadius:8,
              width:28, height:28, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center',
              color:'#fff', transition:'background .12s',
            }}
              onMouseOver={e => e.currentTarget.style.background='rgba(255,255,255,.22)'}
              onMouseOut={e  => e.currentTarget.style.background='rgba(255,255,255,.12)'}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div style={{
        flex:1, overflowY:'auto', padding:'16px 14px',
        display:'flex', flexDirection:'column', gap:10,
        background:C.msgBg, minHeight: fill ? 0 : 160,
      }}>
        {messages.map(m => <Bubble key={m.id} role={m.role} text={m.text} />)}
        {typing && <TypingDots />}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {done ? (
        <div style={{ padding:'14px 16px', borderTop:`1px solid ${C.border}`, textAlign:'center', background:C.msgBg }}>
          <p style={{ margin:0, fontSize:13, fontWeight:600, color:'#059669' }}>
            {es ? '✅ Recibido — un abogado le contactará pronto.' : '✅ Received — an attorney will be in touch shortly.'}
          </p>
        </div>
      ) : (
        <div style={{ padding:'10px 12px', borderTop:`1px solid ${C.border}`, display:'flex', alignItems:'flex-end', gap:8, background:C.msgBg }}>
          <textarea
            ref={inputRef} value={input} onChange={onInputChange} onKeyDown={onKey}
            disabled={loading || !sessionId}
            placeholder={es ? 'Escriba su mensaje…' : 'Type your message…'}
            rows={1}
            style={{
              flex:1, resize:'none', border:`1.5px solid ${C.border}`, borderRadius:12,
              padding:'9px 12px', fontSize: window.innerWidth <= 480 ? 16 : 13.5, color:'#111827',
              background:C.inputBg, outline:'none', maxHeight:90,
              fontFamily:'inherit', lineHeight:1.5, transition:'border-color .12s',
              opacity: (loading || !sessionId) ? .5 : 1,
            }}
            onFocus={e  => e.target.style.borderColor = C.brand}
            onBlur={e   => e.target.style.borderColor = C.border}
          />
          <button onClick={send}
            disabled={!input.trim() || loading || !sessionId}
            style={{
              width:36, height:36, borderRadius:10, border:'none', cursor:'pointer',
              background: C.brand, display:'flex', alignItems:'center', justifyContent:'center',
              flexShrink:0, opacity: (!input.trim() || loading || !sessionId) ? .35 : 1,
              transition:'opacity .12s, transform .1s',
            }}
            onMouseDown={e => e.currentTarget.style.transform='scale(.92)'}
            onMouseUp={e   => e.currentTarget.style.transform='scale(1)'}
          >
            {loading
              ? <Loader2 size={15} color="#fff" style={{ animation:'la-spin 1s linear infinite' }} />
              : <Send size={14} color="#fff" />}
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Constants ──────────────────────────────────────────────────────────────── */
const FOLLOW_MS = 8000;
const BTN_R     = 56;
const MOBILE_QUERY = '(max-width: 640px)';

// Visible area of the screen — on phones this shrinks when the keyboard opens.
function readViewport() {
  const vv = window.visualViewport;
  return vv
    ? { top: vv.offsetTop, height: vv.height }
    : { top: 0, height: window.innerHeight };
}

/* ── Main export ────────────────────────────────────────────────────────────── */
export default function IntakeChatWidget({ inline = false, avatarUrl = '', ownerName = '' }) {
  const [open,       setOpen]      = useState(false);
  const [started,    setStarted]   = useState(false);
  const [following,  setFollowing] = useState(false);
  const [btnPos,     setBtnPos]    = useState(null);
  const [openedAt,   setOpenedAt]  = useState(null);
  const [showBubble, setShowBubble]= useState(false);
  const [lang,       setLang]      = useState(
    () => (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en'
  );

  const followingRef = useRef(false);
  const curRef       = useRef({ x:0, y:0 });
  const tgtRef       = useRef({ x:0, y:0 });
  const rafRef       = useRef(null);
  const openRef      = useRef(false);

  if (inline) return <ChatPanel inline lang={lang} onLangChange={setLang} key={lang} avatarUrl={avatarUrl} ownerName={ownerName} />;

  useEffect(() => { openRef.current = open; }, [open]);

  // Phones: launcher sits mid-screen on the right and the chat opens centered,
  // sized to the visible viewport so the on-screen keyboard never covers the
  // type box.
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  const [viewport, setViewport] = useState(readViewport);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onMq = () => setIsMobile(mq.matches);
    const onVp = () => setViewport(readViewport());
    mq.addEventListener('change', onMq);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', onVp);
    vv?.addEventListener('scroll', onVp);
    window.addEventListener('resize', onVp);
    return () => {
      mq.removeEventListener('change', onMq);
      vv?.removeEventListener('resize', onVp);
      vv?.removeEventListener('scroll', onVp);
      window.removeEventListener('resize', onVp);
    };
  }, []);

  // Allow external callers (e.g. demo buttons) to open the widget via event
  useEffect(() => {
    const handler = () => { setOpen(true); setStarted(true); setShowBubble(false); };
    window.addEventListener('brantvale:open', handler);
    return () => window.removeEventListener('brantvale:open', handler);
  }, []);

  useEffect(() => {
    const W = window.innerWidth, H = window.innerHeight;
    const initX = W - BTN_R - 24, initY = H - BTN_R - 24;
    tgtRef.current = { x:initX, y:initY };
    curRef.current = { x:initX, y:initY };

    const onMove = (e) => {
      if (!followingRef.current || openRef.current) return;
      const cW = window.innerWidth, cH = window.innerHeight;
      tgtRef.current = {
        x: Math.min(Math.max(e.clientX + 18, 8), cW - BTN_R - 8),
        y: Math.min(Math.max(e.clientY + 18, 8), cH - BTN_R - 8),
      };
    };

    const animate = () => {
      if (followingRef.current && !openRef.current) {
        const c = curRef.current, t = tgtRef.current;
        const nx = c.x + (t.x - c.x) * 0.1;
        const ny = c.y + (t.y - c.y) * 0.1;
        curRef.current = { x:nx, y:ny };
        setBtnPos({ x:Math.round(nx), y:Math.round(ny) });
      }
      rafRef.current = requestAnimationFrame(animate);
    };

    document.addEventListener('mousemove', onMove, { passive:true });
    rafRef.current = requestAnimationFrame(animate);

    intakeAPI.visitorCheck().then(({ data }) => {
      // Mouse-follow intro is desktop-only — there's no cursor on a phone.
      if (data.isNew && !window.matchMedia(MOBILE_QUERY).matches) {
        setBtnPos({ x:initX, y:initY });
        followingRef.current = true;
        setFollowing(true);
        setTimeout(() => {
          followingRef.current = false;
          setFollowing(false);
          setBtnPos(null);
        }, FOLLOW_MS);
      }
    }).catch(() => {});

    const bubbleTimer = setTimeout(() => setShowBubble(true), 1600);
    return () => {
      document.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(rafRef.current);
      clearTimeout(bubbleTimer);
    };
  }, []);

  const handleOpen  = () => { setOpenedAt(btnPos ? { ...btnPos } : null); setOpen(true); setStarted(true); setShowBubble(false); };
  const handleClose = () => setOpen(false);

  const isFollowing = following && !!btnPos && !open;
  const buttonStyle = isMobile
    ? { position:'fixed', top:`calc(50% - ${BTN_R / 2}px)`, right:16, zIndex:9999 }
    : isFollowing
      ? { position:'fixed', left:btnPos.x, top:btnPos.y, zIndex:9999 }
      : { position:'fixed', bottom:'calc(24px + env(safe-area-inset-bottom, 0px))', right:24, zIndex:9999, animation: !open ? 'la-hover 9s ease-in-out infinite' : 'none' };

  const bubbleStyle = isMobile
    ? { position:'fixed', bottom:`calc(50% + ${BTN_R / 2 + 14}px)`, right:12, zIndex:9999, animation:'la-open .25s ease-out forwards' }
    : isFollowing && btnPos
      ? { position:'fixed', left:Math.max(8, btnPos.x - 80), top:Math.max(8, btnPos.y - 108), zIndex:9999, animation:'la-open .25s ease-out forwards' }
      : { position:'fixed', bottom:'calc(98px + env(safe-area-inset-bottom, 0px))', right:20, zIndex:9999, animation:'la-open .25s ease-out forwards' };

  // Mobile: centered in whatever part of the screen is visible (above the
  // keyboard when it's open), never taller than that space.
  const mobilePanelStyle = (() => {
    const gap = 12;
    const height = Math.max(260, Math.min(600, Math.round(viewport.height * 0.8), viewport.height - gap * 2));
    const top = viewport.top + Math.max(gap, (viewport.height - height) / 2);
    return { position:'fixed', left:gap, right:gap, top, height, zIndex:9998, animation:'la-open .22s ease-out forwards' };
  })();

  const panelStyle = (() => {
    if (!open) return null;
    // Desktop without a remembered button position: open above the corner button.
    if (!openedAt) return { position:'fixed', bottom:'calc(98px + env(safe-area-inset-bottom, 0px))', right:20, width:Math.min(370, window.innerWidth - 28), zIndex:9998, animation:'la-open .22s ease-out forwards' };
    const W = window.innerWidth;
    const PW = Math.min(370, W - 28);
    const left = Math.max(8, Math.min(openedAt.x + BTN_R / 2 - PW / 2, W - PW - 8));
    const bottom = Math.max(8, window.innerHeight - openedAt.y + 8);
    const maxH = window.innerWidth <= 480 ? '82vh' : '78vh';
    return { position:'fixed', left, bottom, width:PW, maxHeight:maxH, zIndex:9998, animation:'la-open .22s ease-out forwards' };
  })();

  return (
    <div id="legal-assist-max">
      <style>{GLOBAL_CSS}</style>

      {open && isMobile && (
        <>
          {/* Dimmed backdrop — tap outside the chat to close it */}
          <div onClick={handleClose} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.45)', zIndex:9997 }} />
          <div style={mobilePanelStyle}>
            <ChatPanel key={lang} lang={lang} onLangChange={setLang} onClose={handleClose} managed fill avatarUrl={avatarUrl} ownerName={ownerName} />
          </div>
        </>
      )}
      {open && !isMobile && (
        <div style={panelStyle}><ChatPanel key={lang} lang={lang} onLangChange={setLang} onClose={handleClose} managed avatarUrl={avatarUrl} ownerName={ownerName} /></div>
      )}

      {/* Speech bubble */}
      {showBubble && !open && (
        <div style={bubbleStyle}>
          <div style={{
            display:'flex', alignItems:'center', gap:9,
            background:'#fff', borderRadius:16, padding:'10px 13px',
            boxShadow:'0 4px 20px rgba(0,0,0,.12)', border:`1px solid ${C.border}`,
            maxWidth:240, position:'relative',
          }}>
            {avatarUrl && (
              <img src={avatarUrl} alt="" style={{ width:30, height:30, borderRadius:'50%', objectFit:'cover', flexShrink:0 }} />
            )}
            <p style={{ margin:0, fontSize:12.5, color:'#374151', lineHeight:1.5 }}>
              {lang === 'es'
                ? '👋 Hola, soy Alex. ¿En qué le puedo ayudar?'
                : '👋 Hi, I\'m Alex. How can I help you today?'}
            </p>
            <span style={{
              position:'absolute', bottom:-7, right:20,
              width:13, height:13, background:'#fff',
              borderRight:`1px solid ${C.border}`, borderBottom:`1px solid ${C.border}`,
              transform:'rotate(45deg)',
            }} />
          </div>
        </div>
      )}

      {/* Trigger button — face if avatarUrl set, icon otherwise. Hidden on
          phones while open; the chat header's ✕ closes it there. */}
      {!(isMobile && open) && <button
        onClick={open ? handleClose : handleOpen}
        aria-label={open ? 'Close chat' : 'Start free case review'}
        style={{
          ...buttonStyle,
          width:BTN_R, height:BTN_R, borderRadius:'50%',
          border: avatarUrl && !open ? `3px solid ${C.brand}` : 'none',
          cursor:'pointer', overflow:'hidden', padding:0,
          background: C.brand,
          display:'flex', alignItems:'center', justifyContent:'center',
          boxShadow:'0 4px 18px rgba(124,58,237,.4)',
          transition:'transform .15s, box-shadow .15s',
        }}
        onMouseOver={e => { e.currentTarget.style.transform='scale(1.07)'; e.currentTarget.style.boxShadow='0 6px 24px rgba(124,58,237,.52)'; }}
        onMouseOut={e  => { e.currentTarget.style.transform='scale(1)';    e.currentTarget.style.boxShadow='0 4px 18px rgba(124,58,237,.4)'; }}
      >
        {!started && !open && (
          <span style={{ position:'absolute', inset:-4, borderRadius:'50%', animation:'la-ring 2s ease-out infinite', pointerEvents:'none' }} />
        )}

        {open
          ? <X size={21} color="#fff" />
          : avatarUrl
            ? <img src={avatarUrl} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
            : <MessageCircle size={22} color="#fff" />
        }

        {!started && !open && (
          <span style={{ position:'absolute', top:2, right:2, width:12, height:12, borderRadius:'50%', background:'#ef4444', border:'2px solid #fff', zIndex:1 }} />
        )}
      </button>}
    </div>
  );
}
