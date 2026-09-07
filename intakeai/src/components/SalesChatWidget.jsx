import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Send, Loader2, Scale, Copy, Check } from 'lucide-react';
import { salesAPI } from '../api.js';

/* â”€â”€ Spanish keyword detection â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const ES_WORDS = /\b(hola|buenos|buenas|necesito|ayuda|abogado|abogada|mi nombre|me llamo|tengo|quiero|por favor|gracias|cÃ³mo|como|cuÃ¡ndo|cuando|dÃ³nde|donde|quÃ©|que|espaÃ±ol|espanol|habla|hablar|soy|nosotros|usted|ustedes|tambiÃ©n|tambien|estoy|estÃ¡|esta|son|tiene|tienes|puede|puedo|ahora|aquÃ­|aqui|asÃ­|asi|sÃ­|si|no)\b/i;
function detectSpanishText(text) { return ES_WORDS.test(text || ''); }

/* â”€â”€ Bubble helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function BotBubble({ text }) {
  return (
    <div className="flex items-end gap-2">
      <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center"
           style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
        <Scale size={13} color="#fff" />
      </div>
      <div className="max-w-[82%] px-4 py-3 text-sm leading-relaxed text-gray-800 bg-white shadow-sm"
           style={{ borderRadius: '18px 18px 18px 4px', whiteSpace: 'pre-line', border: '1px solid #e5e7eb' }}>
        {text}
      </div>
    </div>
  );
}

function UserBubble({ text }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[82%] px-4 py-3 text-sm leading-relaxed text-white"
           style={{
             borderRadius: '18px 18px 4px 18px',
             background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
             whiteSpace: 'pre-line',
           }}>
        {text}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-end gap-2">
      <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center"
           style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
        <Scale size={13} color="#fff" />
      </div>
      <div className="flex gap-1.5 items-center px-4 py-3 bg-white shadow-sm"
           style={{ borderRadius: '18px 18px 18px 4px', border: '1px solid #e5e7eb' }}>
        {[0, 150, 300].map((d) => (
          <span key={d} className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"
                style={{ animationDelay: `${d}ms` }} />
        ))}
      </div>
    </div>
  );
}

function EmbedCodeBlock({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <div className="mt-3 rounded-xl overflow-hidden border border-gray-700" style={{ background: '#1e1e2e' }}>
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-700">
        <span className="text-xs text-gray-400 font-mono">Paste before &lt;/body&gt;</span>
        <button onClick={copy}
                className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md transition-colors"
                style={{
                  background: copied ? '#22c55e22' : '#ffffff15',
                  color: copied ? '#22c55e' : '#a0aec0',
                }}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="px-3 py-3 text-xs overflow-x-auto" style={{ color: '#a5f3fc', fontFamily: 'monospace' }}>
        {code}
      </pre>
    </div>
  );
}

/* â”€â”€ Main widget â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export default function SalesChatWidget({ open, onClose, plan }) {
  const [messages, setMessages]   = useState([]);
  const [input, setInput]         = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [loading, setLoading]     = useState(false);
  const [typing, setTyping]       = useState(false);
  const [done, setDone]           = useState(false);
  const [embedCode, setEmbedCode] = useState(null);
  const [lang, setLang]           = useState(
    () => (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en'
  );
  const [pos, setPos]             = useState(null); // {x, y} when dragged
  const dragRef                   = useRef(null);   // {startX, startY, origX, origY}
  const bottomRef                 = useRef(null);
  const inputRef                  = useRef(null);
  const es = lang === 'es';

  const onDragStart = useCallback((e) => {
    const touch = e.touches?.[0] || e;
    const rect = e.currentTarget.closest('[data-chat-panel]')?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      startX: touch.clientX, startY: touch.clientY,
      origX: rect.left, origY: rect.top,
    };
    const onMove = (ev) => {
      const t = ev.touches?.[0] || ev;
      if (!dragRef.current) return;
      const dx = t.clientX - dragRef.current.startX;
      const dy = t.clientY - dragRef.current.startY;
      const W = window.innerWidth, H = window.innerHeight;
      setPos({
        x: Math.min(Math.max(dragRef.current.origX + dx, 0), W - 320),
        y: Math.min(Math.max(dragRef.current.origY + dy, 0), H - 200),
      });
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
  }, []);

  const addMsg = (role, text) =>
    setMessages((p) => [...p, { role, text, id: Date.now() + Math.random() }]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, typing]);
  useEffect(() => { if (open && !done) inputRef.current?.focus(); }, [open, done]);

  useEffect(() => {
    if (!open || sessionId) return;
    setTyping(true);
    salesAPI.startSession(plan, lang)
      .then(({ data }) => {
        setSessionId(data.session_id);
        setTimeout(() => { setTyping(false); addMsg('bot', data.message); }, 250);
      })
      .catch((err) => {
        setTyping(false);
        const blocked = !err?.response;
        addMsg('bot', blocked
          ? (es
              ? 'âš ï¸ Parece que un bloqueador de anuncios estÃ¡ bloqueando la conexiÃ³n.\n\nDesactÃ­velo para brantvale.com y actualice la pÃ¡gina, o escrÃ­banos directamente a sales@brantvale.com â€” le responderemos en minutos.'
              : 'âš ï¸ Looks like an ad blocker is preventing the connection.\n\nTry disabling it for brantvale.com and refreshing the page â€” or email us directly at sales@brantvale.com and we\'ll get back to you in minutes.')
          : (es ? 'Algo saliÃ³ mal. Por favor intente de nuevo.' : 'Something went wrong. Please try again later.'));
        setDone(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const send = async () => {
    const text = input.trim();
    if (!text || !sessionId || loading || done) return;
    setInput('');
    addMsg('user', text);
    setTyping(true);
    setLoading(true);
    try {
      const { data } = await salesAPI.sendMessage(sessionId, text);
      setTimeout(() => {
        setTyping(false);
        addMsg('bot', data.message);
        setLoading(false);
        if (data.done) {
          setDone(true);
          if (data.embed_code) setEmbedCode(data.embed_code);
        }
      }, 150);
    } catch (err) {
      setTyping(false);
      const blocked = !err?.response;
      addMsg('bot', blocked
        ? (es
            ? 'âš ï¸ Se perdiÃ³ la conexiÃ³n â€” puede ser un bloqueador de anuncios. Intente desactivarlo para este sitio y actualice, o escrÃ­banos a sales@brantvale.com.'
            : 'âš ï¸ Connection lost â€” this is usually caused by an ad blocker. Try disabling it for this site and refreshing, or email us at sales@brantvale.com.')
        : (es ? 'Algo saliÃ³ mal. Por favor intente de nuevo.' : 'Something went wrong. Please try again.'));
      setLoading(false);
    }
  };

  const onInputChange = (e) => {
    const val = e.target.value;
    setInput(val);
    if (lang === 'en' && messages.length <= 1 && detectSpanishText(val)) {
      setLang('es');
      setMessages([]);
      setSessionId(null);
      setDone(false);
      setEmbedCode(null);
    }
  };

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  const handleClose = () => {
    onClose();
    setMessages([]);
    setSessionId(null);
    setDone(false);
    setEmbedCode(null);
    setInput('');
  };

  if (!open) return null;

  const panelStyle = pos
    ? { position: 'fixed', left: pos.x, top: pos.y, bottom: 'auto', right: 'auto' }
    : {};

  return (
    <div data-chat-panel
         className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96
                    flex flex-col rounded-2xl shadow-2xl overflow-hidden border border-gray-200 bg-white"
         style={{ maxHeight: '80vh', ...panelStyle }}>

      {/* Header â€” drag handle */}
      <div className="flex items-center justify-between px-4 py-3.5"
           style={{ background: 'linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%)', cursor: 'grab' }}
           onMouseDown={onDragStart}
           onTouchStart={onDragStart}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center"
               style={{ background: 'rgba(255,255,255,0.2)' }}>
            <Scale size={17} color="#fff" />
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-none">
              {es ? 'Max â€” Asistente de Ventas' : 'Max â€” Sales Assistant'}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400" style={{ animation: 'pulse 2s infinite' }} />
              <p className="text-xs" style={{ color: 'rgba(255,255,255,0.75)' }}>
                {es ? 'Brantvale Â· En lÃ­nea ahora' : 'Brantvale Â· Online now'}
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* EN | ES toggle */}
          <div style={{ display:'flex', borderRadius:7, overflow:'hidden', border:'1px solid rgba(255,255,255,.3)' }}>
            {['en','es'].map(l => (
              <button key={l} onClick={() => { setLang(l); setMessages([]); setSessionId(null); setDone(false); setEmbedCode(null); }}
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
          <button onClick={handleClose} className="p-1 rounded-lg transition-colors"
                  style={{ color: 'rgba(255,255,255,0.6)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(255,255,255,0.6)'}>
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-2 space-y-3" style={{ background: '#f8f9ff', minHeight: 240 }}>
        {messages.map((m) => (
          <div key={m.id}>
            {m.role === 'bot' ? <BotBubble text={m.text} /> : <UserBubble text={m.text} />}
          </div>
        ))}
        {typing && <TypingDots />}

        {/* Embed code block appears after done message */}
        {done && embedCode && (
          <div className="mt-1">
            <EmbedCodeBlock code={embedCode} />
            <p className="text-xs text-gray-500 mt-2 text-center">
              We also emailed you this code + your login link.
            </p>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input or done footer */}
      {done ? (
        <div className="px-4 py-3 border-t border-gray-100 text-center"
             style={{ background: '#fff' }}>
          <p className="text-xs text-gray-500">
            {es ? 'Â¿Preguntas? Escriba a ' : 'Questions? Email '}
            <span className="text-indigo-600">sales@brantvale.com</span>
          </p>
        </div>
      ) : (
        <div className="flex items-end gap-2 px-3 py-3 bg-white border-t border-gray-100">
          <textarea
            ref={inputRef}
            value={input}
            onChange={onInputChange}
            onKeyDown={onKey}
            disabled={loading || !sessionId}
            placeholder={es ? 'Escriba su respuestaâ€¦' : 'Type your replyâ€¦'}
            rows={1}
            className="flex-1 resize-none text-gray-900 text-sm placeholder-gray-400
                       rounded-xl px-3 py-2.5 focus:outline-none disabled:opacity-50"
            style={{
              maxHeight: 100,
              background: '#f1f0ff',
              border: '1.5px solid transparent',
              outline: 'none',
            }}
            onFocus={(e) => e.target.style.borderColor = '#6366f1'}
            onBlur={(e) => e.target.style.borderColor = 'transparent'}
          />
          <button onClick={send}
                  disabled={!input.trim() || loading || !sessionId}
                  className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 transition-opacity"
                  style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  onMouseEnter={(e) => e.currentTarget.style.opacity = loading ? '0.4' : '0.85'}
                  onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}>
            {loading
              ? <Loader2 size={16} color="#fff" className="animate-spin" />
              : <Send size={15} color="#fff" />}
          </button>
        </div>
      )}
    </div>
  );
}
