import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Loader2, Scale } from 'lucide-react';
import { intakeAPI } from '../api.js';

const BOT_BUBBLE  = 'max-w-[85%] px-4 py-3 rounded-2xl rounded-tl-sm text-sm leading-relaxed bg-white text-gray-800 shadow-sm border border-gray-100';
const USER_BUBBLE = 'max-w-[85%] px-4 py-3 rounded-2xl rounded-tr-sm text-sm leading-relaxed bg-violet-600 text-white ml-auto';

const FLOAT_KEYFRAMES = `
  @keyframes bot-float {
    0%,100% { transform: translate(0px, 0px); }
    15%  { transform: translate(-14px, -10px); }
    30%  { transform: translate(10px, -20px); }
    50%  { transform: translate(-10px, 8px); }
    70%  { transform: translate(16px, -8px); }
    85%  { transform: translate(-6px, 14px); }
  }
  @keyframes bubble-in {
    0%   { opacity: 0; transform: scale(0.85) translateY(6px); }
    100% { opacity: 1; transform: scale(1) translateY(0); }
  }
`;

function TypingDots() {
  return (
    <div className="flex gap-1.5 items-center px-4 py-3 bg-white rounded-2xl rounded-tl-sm w-fit shadow-sm border border-gray-100">
      {[0, 150, 300].map((d) => (
        <span key={d} className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"
              style={{ animationDelay: `${d}ms` }} />
      ))}
    </div>
  );
}

function ChatPanel({ onClose, inline = false, managed = false }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput]       = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [typing, setTyping]     = useState(false);
  const [done, setDone]         = useState(false);
  const bottomRef               = useRef(null);
  const inputRef                = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, typing]);
  useEffect(() => { if (!done) inputRef.current?.focus(); }, [done]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setTyping(true);
    intakeAPI.startSession()
      .then(({ data }) => {
        if (cancelled) return;
        setSessionId(data.session_id);
        setTimeout(() => {
          if (cancelled) return;
          setTyping(false);
          setMessages([{ role: 'bot', text: data.message, id: 1 }]);
          setLoading(false);
        }, 700);
      })
      .catch(() => {
        if (cancelled) return;
        setTyping(false);
        setMessages([{ role: 'bot', text: 'Something went wrong. Please try again later.', id: 1 }]);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const addMsg = (role, text) =>
    setMessages((p) => [...p, { role, text, id: Date.now() + Math.random() }]);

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
      }, 500);
    } catch {
      setTyping(false);
      addMsg('bot', 'Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  // managed=true means the parent div handles positioning; we just fill the space
  const panelClass = inline
    ? 'w-full flex flex-col rounded-2xl shadow-xl overflow-hidden border border-violet-200 bg-white'
    : managed
      ? 'w-full flex flex-col rounded-2xl shadow-2xl overflow-hidden border border-gray-200 bg-white'
      : 'fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96 flex flex-col rounded-2xl shadow-2xl overflow-hidden border border-gray-200 bg-white';

  return (
    <div className={panelClass} style={{ maxHeight: inline ? 480 : '78vh' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 bg-violet-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
            <Scale size={17} className="text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-none">Legal Intake</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <p className="text-xs text-violet-200">Online — typically replies instantly</p>
            </div>
          </div>
        </div>
        {!inline && onClose && (
          <button onClick={onClose} className="text-white/60 hover:text-white p-1 rounded-lg transition-colors">
            <X size={18} />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50" style={{ minHeight: 180 }}>
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={m.role === 'bot' ? BOT_BUBBLE : USER_BUBBLE} style={{ whiteSpace: 'pre-line' }}>
              {m.text}
            </div>
          </div>
        ))}
        {typing && <div className="flex justify-start"><TypingDots /></div>}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {done ? (
        <div className="px-4 py-4 bg-white border-t border-gray-100 text-center">
          <p className="text-sm font-medium text-gray-700">
            ✅ We received your information — an attorney will be in touch shortly.
          </p>
        </div>
      ) : (
        <div className="flex items-end gap-2 px-3 py-3 bg-white border-t border-gray-100">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            disabled={loading || !sessionId}
            placeholder="Type your reply…"
            rows={1}
            className="flex-1 resize-none bg-gray-100 text-gray-900 text-sm placeholder-gray-400
                       rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-violet-500
                       disabled:opacity-50"
            style={{ maxHeight: 100 }}
          />
          <button onClick={send}
                  disabled={!input.trim() || loading || !sessionId}
                  className="w-9 h-9 flex items-center justify-center rounded-xl bg-violet-600
                             hover:bg-violet-500 disabled:opacity-40 transition-colors flex-shrink-0">
            {loading
              ? <Loader2 size={16} className="text-white animate-spin" />
              : <Send size={15} className="text-white" />}
          </button>
        </div>
      )}
    </div>
  );
}

const FOLLOW_MS   = 15000;  // follow cursor for 15 seconds
const BTN_W       = 188;    // approx button width px
const BTN_H       = 56;     // approx button height px
const CURSOR_OFFSET_X = 18; // how far right of cursor
const CURSOR_OFFSET_Y = 18; // how far below cursor

export default function IntakeChatWidget({ inline = false }) {
  const [open, setOpen]         = useState(false);
  const [started, setStarted]   = useState(false);
  const [phase, setPhase]       = useState('follow');   // 'follow' | 'float'
  const [btnPos, setBtnPos]     = useState(null);       // { x, y } — null during float phase
  const [openedAt, setOpenedAt] = useState(null);       // btnPos snapshot when chat opened
  const [showBubble, setShowBubble] = useState(false);

  const followingRef = useRef(true);
  const curPosRef    = useRef({ x: 0, y: 0 });   // current lerped position
  const tgtPosRef    = useRef({ x: 0, y: 0 });   // mouse target
  const rafRef       = useRef(null);
  const openRef      = useRef(false);

  if (inline) return <ChatPanel inline />;

  useEffect(() => { openRef.current = open; }, [open]);

  useEffect(() => {
    const W = window.innerWidth, H = window.innerHeight;
    const initX = W - BTN_W - 24;
    const initY = H - BTN_H - 24;
    tgtPosRef.current = { x: initX, y: initY };
    curPosRef.current = { x: initX, y: initY };
    setBtnPos({ x: initX, y: initY });

    // Show proactive bubble after 1.2 s
    const bubbleTimer = setTimeout(() => setShowBubble(true), 1200);

    // After FOLLOW_MS: stop following cursor, switch to float animation
    const followTimer = setTimeout(() => {
      followingRef.current = false;
      setPhase('float');
      setBtnPos(null);
    }, FOLLOW_MS);

    const onMouseMove = (e) => {
      if (!followingRef.current || openRef.current) return;
      const cW = window.innerWidth, cH = window.innerHeight;
      tgtPosRef.current = {
        x: Math.min(Math.max(e.clientX + CURSOR_OFFSET_X, 8), cW - BTN_W - 8),
        y: Math.min(Math.max(e.clientY + CURSOR_OFFSET_Y, 8), cH - BTN_H - 8),
      };
    };

    // Smooth lerp animation loop
    const lerp = 0.1;
    const animate = () => {
      if (followingRef.current && !openRef.current) {
        const c = curPosRef.current;
        const t = tgtPosRef.current;
        const nx = c.x + (t.x - c.x) * lerp;
        const ny = c.y + (t.y - c.y) * lerp;
        curPosRef.current = { x: nx, y: ny };
        setBtnPos({ x: Math.round(nx), y: Math.round(ny) });
      }
      rafRef.current = requestAnimationFrame(animate);
    };

    document.addEventListener('mousemove', onMouseMove, { passive: true });
    rafRef.current = requestAnimationFrame(animate);

    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      cancelAnimationFrame(rafRef.current);
      clearTimeout(bubbleTimer);
      clearTimeout(followTimer);
    };
  }, []);

  const handleOpen = () => {
    setOpenedAt(btnPos ? { ...btnPos } : null);
    setOpen(true);
    setStarted(true);
    setShowBubble(false);
  };

  const handleClose = () => setOpen(false);

  // During follow phase: position with left/top
  // During float phase or when open: use CSS bottom/right
  const isFollowing = phase === 'follow' && btnPos && !open;

  const buttonStyle = isFollowing
    ? { position: 'fixed', left: btnPos.x, top: btnPos.y, zIndex: 50 }
    : { position: 'fixed', bottom: 20, right: 28, zIndex: 50,
        animation: phase === 'float' && !open ? 'bot-float 9s ease-in-out infinite' : 'none' };

  // Speech bubble position — hovers above and slightly left of button
  const bubbleStyle = (() => {
    if (isFollowing && btnPos) {
      return {
        position: 'fixed',
        left: Math.max(8, btnPos.x - 60),
        top: Math.max(8, btnPos.y - 92),
        zIndex: 51,
        animation: 'bubble-in 0.3s ease-out forwards',
      };
    }
    // Float phase: above bottom-right button
    return { position: 'fixed', bottom: 90, right: 24, zIndex: 51, animation: 'bubble-in 0.3s ease-out forwards' };
  })();

  // Chat panel position — anchored above the button where it was clicked
  const panelStyle = (() => {
    if (!open || !openedAt) return null; // null → ChatPanel uses its own fixed positioning
    const W = window.innerWidth;
    const PW = Math.min(384, W - 32);
    const left = Math.max(8, Math.min(openedAt.x + BTN_W / 2 - PW / 2, W - PW - 8));
    const bottom = Math.max(8, window.innerHeight - openedAt.y + 8);
    return { position: 'fixed', left, bottom, width: PW, maxHeight: '78vh', zIndex: 50 };
  })();

  return (
    <>
      <style>{FLOAT_KEYFRAMES}</style>

      {/* Chat panel */}
      {open && (
        panelStyle
          ? <div style={panelStyle}><ChatPanel onClose={handleClose} managed /></div>
          : <ChatPanel onClose={handleClose} />
      )}

      {/* Proactive speech bubble */}
      {showBubble && !open && (
        <div style={bubbleStyle}>
          <div className="relative bg-white rounded-2xl rounded-br-sm shadow-xl border border-violet-200 px-4 py-3"
               style={{ maxWidth: 230, minWidth: 190 }}>
            <p className="text-sm text-gray-800 font-medium leading-snug">
              👋 Have a legal question? I can help — takes under 2 minutes.
            </p>
            {/* Tail pointing down-right toward button */}
            <span style={{
              position: 'absolute', bottom: -8, right: 20,
              width: 16, height: 16, background: 'white',
              borderRight: '1px solid #ddd6fe', borderBottom: '1px solid #ddd6fe',
              transform: 'rotate(45deg)', display: 'block',
            }} />
          </div>
        </div>
      )}

      {/* Trigger button */}
      <button
        onClick={open ? handleClose : handleOpen}
        style={buttonStyle}
        className="flex items-center gap-2.5 px-5 py-3.5 rounded-full bg-violet-600 hover:bg-violet-500
                   shadow-lg hover:shadow-violet-300 transition-colors relative"
        aria-label="Chat with us"
      >
        {open
          ? <X size={20} className="text-white" />
          : <>
              <MessageCircle size={20} className="text-white" />
              <span className="text-sm font-semibold text-white">Free Case Review</span>
              {!started && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white" />
              )}
            </>
        }
      </button>
    </>
  );
}
