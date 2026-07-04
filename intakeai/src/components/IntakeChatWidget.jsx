import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Loader2, Scale } from 'lucide-react';
import { intakeAPI } from '../api.js';

/* ─── Spanish keyword detection for typed text ─────────────────────────────── */
const ES_WORDS = /\b(hola|buenos|buenas|necesito|ayuda|abogado|abogada|mi nombre|me llamo|tengo|quiero|por favor|gracias|cómo|como|cuándo|cuando|dónde|donde|qué|que|español|espanol|habla|hablar|accidente|lesión|lesion|divorcio|custodia|demanda|compensación|compensacion|trabajo|empleador|criminal|arresto|visa|inmigraci[oó]n|accidente|soy|nosotros|usted|ustedes|también|tambien|todavía|todavia|estoy|está|esta|son|tiene|tienes|puede|puedo|quiero|decir|hacer|ahora|aquí|aqui|así|asi|sí|si|no)\b/i;

function detectSpanishText(text) {
  return ES_WORDS.test(text || '');
}

/* ─── CSS keyframes injected once ─────────────────────────────────────────── */
const GLOBAL_CSS = `
  @keyframes bot-float {
    0%,100% { transform: translate(0,0); }
    20%      { transform: translate(-14px,-10px); }
    40%      { transform: translate(10px,-22px); }
    60%      { transform: translate(-10px,8px); }
    80%      { transform: translate(16px,-8px); }
  }
  @keyframes pulse-ring {
    0%   { transform: scale(1);   opacity: .6; }
    100% { transform: scale(1.75); opacity: 0; }
  }
  @keyframes bubble-slide {
    from { opacity:0; transform: translateY(10px) scale(.94); }
    to   { opacity:1; transform: translateY(0)    scale(1);   }
  }
  @keyframes msg-in-bot {
    from { opacity:0; transform: translateX(-12px); }
    to   { opacity:1; transform: translateX(0); }
  }
  @keyframes msg-in-user {
    from { opacity:0; transform: translateX(12px); }
    to   { opacity:1; transform: translateX(0); }
  }
  .iw-msg-bot  { animation: msg-in-bot  .25s ease-out forwards; }
  .iw-msg-user { animation: msg-in-user .25s ease-out forwards; }
`;

/* ─── Typing dots ──────────────────────────────────────────────────────────── */
function TypingDots() {
  return (
    <div style={{ display:'flex', alignItems:'flex-end', gap:16 }}>
      {/* Avatar */}
      <div style={{
        width:32, height:32, borderRadius:'50%', flexShrink:0,
        background:'linear-gradient(135deg,#7c3aed,#5b21b6)',
        display:'flex', alignItems:'center', justifyContent:'center',
      }}>
        <Scale size={13} color="white" />
      </div>
      <div style={{
        display:'flex', gap:5, alignItems:'center',
        background:'white', borderRadius:'18px 18px 18px 4px',
        padding:'10px 16px',
        boxShadow:'0 1px 4px rgba(0,0,0,.08)',
        border:'1px solid #f3f4f6',
      }}>
        {[0,150,300].map(d => (
          <span key={d} style={{
            width:7, height:7, borderRadius:'50%', background:'#9ca3af',
            display:'block', animation:'bounce 1s ease-in-out infinite',
            animationDelay:`${d}ms`,
          }} />
        ))}
      </div>
    </div>
  );
}

/* ─── Single message bubble ────────────────────────────────────────────────── */
function Bubble({ role, text }) {
  const isBot = role === 'bot';
  return (
    <div className={isBot ? 'iw-msg-bot' : 'iw-msg-user'}
         style={{ display:'flex', alignItems:'flex-end', gap:10, justifyContent: isBot ? 'flex-start' : 'flex-end' }}>
      {isBot && (
        <div style={{
          width:32, height:32, borderRadius:'50%', flexShrink:0,
          background:'linear-gradient(135deg,#7c3aed,#5b21b6)',
          display:'flex', alignItems:'center', justifyContent:'center',
        }}>
          <Scale size={13} color="white" />
        </div>
      )}
      <div style={{
        maxWidth:'74%', padding:'10px 14px', fontSize:14, lineHeight:1.5,
        whiteSpace:'pre-line', wordBreak:'break-word',
        ...(isBot ? {
          background:'white',
          color:'#1f2937',
          borderRadius:'18px 18px 18px 4px',
          boxShadow:'0 1px 4px rgba(0,0,0,.08)',
          border:'1px solid #f3f4f6',
        } : {
          background:'linear-gradient(135deg,#7c3aed,#6d28d9)',
          color:'white',
          borderRadius:'18px 18px 4px 18px',
          boxShadow:'0 2px 8px rgba(109,40,217,.3)',
        }),
      }}>
        {text}
      </div>
    </div>
  );
}

/* ─── Chat panel ───────────────────────────────────────────────────────────── */
function ChatPanel({ onClose, inline = false, managed = false, lang = 'en', onLangChange }) {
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
    setLoading(true);
    setTyping(true);
    intakeAPI.startSession('chat', lang)
      .then(({ data }) => {
        if (cancelled) return;
        setSessionId(data.session_id);
        setTimeout(() => {
          if (cancelled) return;
          setTyping(false);
          setMessages([{ role:'bot', text:data.message, id:1 }]);
          setLoading(false);
        }, 700);
      })
      .catch(() => {
        if (cancelled) return;
        setTyping(false);
        setMessages([{ role:'bot', text: es ? 'Algo salió mal. Por favor intente de nuevo.' : 'Something went wrong. Please try again later.', id:1 }]);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const addMsg = (role, text) =>
    setMessages(p => [...p, { role, text, id: Date.now() + Math.random() }]);

  const onInputChange = (e) => {
    const val = e.target.value;
    setInput(val);
    // Auto-detect Spanish from typed text before first user message
    if (lang === 'en' && onLangChange && messages.length <= 1 && detectSpanishText(val)) {
      onLangChange('es');
    }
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
      }, 600);
    } catch {
      setTyping(false);
      addMsg('bot', es ? 'Algo salió mal. Por favor intente de nuevo.' : 'Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const outerStyle = {
    display:'flex', flexDirection:'column', overflow:'hidden',
    borderRadius: inline ? 20 : 24,
    maxHeight: inline ? 480 : '78vh',
    background:'white',
    boxShadow: inline
      ? '0 4px 24px rgba(109,40,217,.15)'
      : '0 16px 48px rgba(0,0,0,.18), 0 4px 12px rgba(109,40,217,.12)',
    border:'1px solid rgba(109,40,217,.12)',
    ...(managed || inline ? { width:'100%' } : {}),
  };

  return (
    <div style={outerStyle}>
      {/* ── Header ── */}
      <div style={{
        background:'linear-gradient(135deg,#7c3aed 0%,#5b21b6 100%)',
        padding:'16px 18px',
        display:'flex', alignItems:'center', justifyContent:'space-between',
        flexShrink:0,
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          {/* Bot avatar */}
          <div style={{
            width:42, height:42, borderRadius:'50%',
            background:'rgba(255,255,255,.2)',
            display:'flex', alignItems:'center', justifyContent:'center',
            border:'2px solid rgba(255,255,255,.3)',
          }}>
            <Scale size={18} color="white" />
          </div>
          <div>
            <p style={{ margin:0, fontSize:15, fontWeight:700, color:'white', lineHeight:1.2 }}>
              {es ? 'Consulta Legal' : 'Legal Intake'}
            </p>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:3 }}>
              <span style={{
                width:8, height:8, borderRadius:'50%', background:'#34d399',
                boxShadow:'0 0 6px #34d399', flexShrink:0,
              }} />
              <span style={{ fontSize:12, color:'rgba(255,255,255,.8)' }}>
                {es ? 'En línea · Revisión gratuita' : 'Online · Free case review'}
              </span>
            </div>
          </div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
          {/* EN | ES toggle */}
          {onLangChange && (
            <div style={{ display:'flex', borderRadius:8, overflow:'hidden', border:'1px solid rgba(255,255,255,.3)' }}>
              {['en','es'].map(l => (
                <button key={l} onClick={() => onLangChange(l)}
                  style={{
                    padding:'3px 8px', border:'none', cursor:'pointer', fontSize:11, fontWeight:700,
                    background: lang === l ? 'rgba(255,255,255,.9)' : 'transparent',
                    color: lang === l ? '#7c3aed' : 'rgba(255,255,255,.7)',
                    transition:'all .15s',
                  }}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          )}
          {!inline && onClose && (
            <button onClick={onClose} style={{
              background:'rgba(255,255,255,.15)', border:'none', borderRadius:10,
              padding:6, cursor:'pointer', display:'flex', alignItems:'center',
              color:'white', transition:'background .15s',
            }}
              onMouseOver={e => e.currentTarget.style.background='rgba(255,255,255,.25)'}
              onMouseOut={e  => e.currentTarget.style.background='rgba(255,255,255,.15)'}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* ── Messages ── */}
      <div style={{
        flex:1, overflowY:'auto', padding:'20px 16px',
        display:'flex', flexDirection:'column', gap:14,
        background:'#f9fafb',
        minHeight:160,
      }}>
        {messages.map(m => <Bubble key={m.id} role={m.role} text={m.text} />)}
        {typing && <TypingDots />}
        <div ref={bottomRef} />
      </div>

      {/* ── Input ── */}
      {done ? (
        <div style={{
          padding:'16px 20px', background:'white',
          borderTop:'1px solid #f3f4f6', textAlign:'center',
        }}>
          <p style={{ margin:0, fontSize:14, fontWeight:500, color:'#059669' }}>
            {es ? '✅ Recibido — un abogado se comunicará con usted pronto.' : '✅ Received — an attorney will be in touch shortly.'}
          </p>
        </div>
      ) : (
        <div style={{
          padding:'12px 14px', background:'white',
          borderTop:'1px solid #f3f4f6',
          display:'flex', alignItems:'flex-end', gap:10,
        }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={onInputChange}
            onKeyDown={onKey}
            disabled={loading || !sessionId}
            placeholder={es ? 'Escriba su mensaje…' : 'Type your message…'}
            rows={1}
            style={{
              flex:1, resize:'none', border:'1.5px solid #e5e7eb', borderRadius:14,
              padding:'10px 14px', fontSize:14, color:'#111827',
              background:'#f9fafb', outline:'none', maxHeight:100,
              fontFamily:'inherit', lineHeight:1.5,
              transition:'border-color .15s',
              opacity: (loading || !sessionId) ? .5 : 1,
            }}
            onFocus={e  => e.target.style.borderColor='#7c3aed'}
            onBlur={e   => e.target.style.borderColor='#e5e7eb'}
          />
          <button
            onClick={send}
            disabled={!input.trim() || loading || !sessionId}
            style={{
              width:40, height:40, borderRadius:12, border:'none', cursor:'pointer',
              background:'linear-gradient(135deg,#7c3aed,#6d28d9)',
              display:'flex', alignItems:'center', justifyContent:'center',
              flexShrink:0, opacity: (!input.trim() || loading || !sessionId) ? .4 : 1,
              transition:'opacity .15s, transform .1s',
              boxShadow:'0 2px 8px rgba(109,40,217,.35)',
            }}
            onMouseDown={e => e.currentTarget.style.transform='scale(.93)'}
            onMouseUp={e   => e.currentTarget.style.transform='scale(1)'}
          >
            {loading
              ? <Loader2 size={16} color="white" style={{ animation:'spin 1s linear infinite' }} />
              : <Send size={15} color="white" />}
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Constants for cursor tracking ───────────────────────────────────────── */
const FOLLOW_MS = 8000;  // follow cursor for 8s — noticeable but not intrusive
const BTN_R     = 60;    // button diameter px

/* ─── Main export ──────────────────────────────────────────────────────────── */
export default function IntakeChatWidget({ inline = false }) {
  const [open,       setOpen]       = useState(false);
  const [started,    setStarted]    = useState(false);
  const [following,  setFollowing]  = useState(true);
  const [btnPos,     setBtnPos]     = useState(null);
  const [openedAt,   setOpenedAt]   = useState(null);
  const [showBubble, setShowBubble] = useState(false);
  const [lang,        setLang]        = useState(
    () => (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en'
  );

  const followingRef = useRef(false); // stays false until server confirms new IP
  const curRef       = useRef({ x:0, y:0 });
  const tgtRef       = useRef({ x:0, y:0 });
  const rafRef       = useRef(null);
  const openRef      = useRef(false);

  if (inline) return <ChatPanel inline lang={lang} onLangChange={setLang} key={lang} />;

  useEffect(() => { openRef.current = open; }, [open]);

  useEffect(() => {
    const W = window.innerWidth, H = window.innerHeight;
    const initX = W - BTN_R - 28, initY = H - BTN_R - 28;
    tgtRef.current = { x:initX, y:initY };
    curRef.current = { x:initX, y:initY };

    const onMouseMove = (e) => {
      if (!followingRef.current || openRef.current) return;
      const cW = window.innerWidth, cH = window.innerHeight;
      tgtRef.current = {
        x: Math.min(Math.max(e.clientX + 20, 8), cW - BTN_R - 8),
        y: Math.min(Math.max(e.clientY + 20, 8), cH - BTN_R - 8),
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

    document.addEventListener('mousemove', onMouseMove, { passive:true });
    rafRef.current = requestAnimationFrame(animate);

    // Ask server if this IP is new — only follow if it is
    intakeAPI.visitorCheck().then(({ data }) => {
      if (data.isNew) {
        setBtnPos({ x:initX, y:initY });
        followingRef.current = true;
        setFollowing(true);
        setTimeout(() => {
          followingRef.current = false;
          setFollowing(false);
          setBtnPos(null);
        }, FOLLOW_MS);
      }
    }).catch(() => { /* network error — skip follow, just float */ });

    const bubbleTimer = setTimeout(() => setShowBubble(true), 1400);

    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      cancelAnimationFrame(rafRef.current);
      clearTimeout(bubbleTimer);
    };
  }, []);

  const handleOpen = () => {
    setOpenedAt(btnPos ? { ...btnPos } : null);
    setOpen(true);
    setStarted(true);
    setShowBubble(false);
  };
  const handleClose = () => setOpen(false);

  /* Button tracks cursor for 8s, then floats at corner */
  const isFollowing = following && !!btnPos && !open;
  const buttonStyle = isFollowing
    ? { position:'fixed', left:btnPos.x, top:btnPos.y, zIndex:9999 }
    : {
        position:'fixed', bottom:24, right:28, zIndex:9999,
        animation: !open ? 'bot-float 9s ease-in-out infinite' : 'none',
      };

  /* Speech bubble position (above & left of button) */
  const bubbleStyle = (() => {
    if (isFollowing && btnPos) {
      return {
        position:'fixed',
        left: Math.max(8, btnPos.x - 80),
        top:  Math.max(8, btnPos.y - 110),
        zIndex:9999,
        animation:'bubble-slide .3s ease-out forwards',
      };
    }
    return {
      position:'fixed', bottom:100, right:24, zIndex:9999,
      animation:'bubble-slide .3s ease-out forwards',
    };
  })();

  /* Panel position — anchored above button where it was clicked */
  const panelStyle = (() => {
    if (!open || !openedAt) return null;
    const W = window.innerWidth;
    const PW = Math.min(380, W - 32);
    const left = Math.max(8, Math.min(openedAt.x + BTN_R / 2 - PW / 2, W - PW - 8));
    const bottom = Math.max(8, window.innerHeight - openedAt.y + 8);
    return { position:'fixed', left, bottom, width:PW, maxHeight:'78vh', zIndex:9998 };
  })();

  return (
    <>
      <style>{GLOBAL_CSS}</style>

      {/* Chat panel */}
      {open && (
        panelStyle
          ? <div style={panelStyle}><ChatPanel key={lang} lang={lang} onLangChange={setLang} onClose={handleClose} managed /></div>
          : <ChatPanel key={lang} lang={lang} onLangChange={setLang} onClose={handleClose} />
      )}

      {/* Proactive bubble */}
      {showBubble && !open && (
        <div style={bubbleStyle}>
          <div style={{
            display:'flex', alignItems:'flex-start', gap:12,
            background:'white', borderRadius:20,
            padding:'14px 16px',
            boxShadow:'0 8px 32px rgba(109,40,217,.18), 0 2px 8px rgba(0,0,0,.08)',
            border:'1px solid rgba(109,40,217,.15)',
            maxWidth:260, position:'relative',
          }}>
            {/* Avatar */}
            <div style={{
              width:38, height:38, borderRadius:'50%', flexShrink:0,
              background:'linear-gradient(135deg,#7c3aed,#5b21b6)',
              display:'flex', alignItems:'center', justifyContent:'center',
            }}>
              <Scale size={15} color="white" />
            </div>
            <div>
              <p style={{ margin:0, fontSize:12, fontWeight:700, color:'#6d28d9', letterSpacing:.3 }}>
                INTAKE ASSISTANT
              </p>
              <p style={{ margin:'4px 0 0', fontSize:13, color:'#374151', lineHeight:1.45 }}>
                {lang === 'es'
                  ? '¿Tiene una pregunta legal? Puedo conectarle con un abogado en minutos.'
                  : 'Have a legal question? I can help connect you with an attorney in minutes.'}
              </p>
            </div>
            {/* Tail pointing down-right toward button */}
            <span style={{
              position:'absolute', bottom:-8, right:22,
              width:16, height:16, background:'white',
              borderRight:'1px solid rgba(109,40,217,.15)',
              borderBottom:'1px solid rgba(109,40,217,.15)',
              transform:'rotate(45deg)', display:'block',
            }} />
          </div>
        </div>
      )}

      {/* Trigger button — circular */}
      <button
        onClick={open ? handleClose : handleOpen}
        aria-label={open ? 'Close chat' : 'Start free case review'}
        style={{
          ...buttonStyle,
          width:BTN_R, height:BTN_R,
          borderRadius:'50%',
          border:'none', cursor:'pointer',
          background:'linear-gradient(135deg,#7c3aed 0%,#5b21b6 100%)',
          display:'flex', alignItems:'center', justifyContent:'center',
          boxShadow:'0 4px 20px rgba(109,40,217,.45)',
          transition:'transform .15s, box-shadow .15s',
        }}
        onMouseOver={e => {
          e.currentTarget.style.transform = (isFollowing ? '' : '') + 'scale(1.08)';
          e.currentTarget.style.boxShadow = '0 6px 28px rgba(109,40,217,.55)';
        }}
        onMouseOut={e => {
          e.currentTarget.style.transform = 'scale(1)';
          e.currentTarget.style.boxShadow = '0 4px 20px rgba(109,40,217,.45)';
        }}
      >
        {/* Pulse ring — only when not yet started */}
        {!started && !open && (
          <span style={{
            position:'absolute', inset:-6, borderRadius:'50%',
            border:'2px solid rgba(124,58,237,.6)',
            animation:'pulse-ring 2s ease-out infinite',
            pointerEvents:'none',
          }} />
        )}
        {open
          ? <X size={22} color="white" />
          : <MessageCircle size={24} color="white" />
        }
        {/* Notification dot */}
        {!started && !open && (
          <span style={{
            position:'absolute', top:1, right:1,
            width:14, height:14, borderRadius:'50%',
            background:'#ef4444', border:'2.5px solid white',
          }} />
        )}
      </button>
    </>
  );
}
