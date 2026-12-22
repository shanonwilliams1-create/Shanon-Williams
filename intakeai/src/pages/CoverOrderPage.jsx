import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Upload, CheckCircle, AlertCircle, X, FileText, Image, Tag } from 'lucide-react';
import { MONTHLY_CODES, CHECKER_DISCOUNT, DISCOUNT_PER_CODE, MAX_CODES } from '../data/discount-codes.js';

const VIOLET = '#8b5cf6';

const PLATFORMS = [
  { id: 'kdp',      label: 'Amazon KDP',           note: 'Kindle + KDP Print' },
  { id: 'ingram',   label: 'IngramSpark',           note: 'Wide print distribution' },
  { id: 'bn',       label: 'Barnes & Noble Press',  note: 'B&N print + Nook' },
  { id: 'kobo',     label: 'Kobo Writing Life',     note: 'Kobo ereaders' },
  { id: 'lulu',     label: 'Lulu',                  note: 'Print + ebook' },
  { id: 'd2d',      label: 'Draft2Digital',         note: 'Wide ebook distribution' },
  { id: 'apple',    label: 'Apple Books',           note: 'Apple ecosystem' },
  { id: 'acx',      label: 'ACX',                   note: 'Audible audiobook production' },
  { id: 'findaway', label: 'Findaway Voices',       note: 'Wide audio distribution' },
  { id: 'bookbaby', label: 'BookBaby',              note: 'Full-service publishing' },
  { id: 'other',    label: 'Other / Not sure yet',  note: '' },
];

const COVER_TYPES = [
  { id: 'ebook',     label: 'Ebook Cover',                desc: 'Front cover for digital storefronts',           isPrint: false },
  { id: 'paperback', label: 'Paperback Cover',            desc: 'Full wrap — front, spine & back',               isPrint: true  },
  { id: 'hardcover', label: 'Hardcover / Dust Jacket',    desc: 'Hardback wrap with dust jacket flaps',          isPrint: true  },
  { id: 'audiobook', label: 'Audiobook Thumbnail',        desc: 'Square audio cover (3000 × 3000)',              isPrint: false },
  { id: 'boxset',    label: 'Box Set / Series Cover',     desc: 'Bundled series visual',                         isPrint: false },
  { id: 'magnet',    label: 'Reader Magnet / Bonus',      desc: 'Free offer or lead magnet cover',               isPrint: false },
];

const TRIM_SIZES = [
  { id: '5x8',       label: '5" × 8"',       note: 'Most common trade paperback' },
  { id: '5.5x8.5',   label: '5.5" × 8.5"',   note: 'Standard trade' },
  { id: '6x9',       label: '6" × 9"',        note: 'Large trade / non-fiction' },
  { id: '5.06x7.81', label: '5.06" × 7.81"', note: 'Mass market paperback' },
  { id: '8.5x11',    label: '8.5" × 11"',     note: 'Workbooks / textbooks' },
  { id: 'custom',    label: 'Custom size',     note: '' },
];

const GENRES = [
  'Romance', 'Fantasy', 'Thriller & Mystery', 'Science Fiction', 'Horror',
  'Non-Fiction', 'Young Adult', "Children's", 'Christian & Faith', 'LGBTQ+',
  'Self-Help / Personal Development', 'Business & Finance', 'Historical Fiction',
  'Literary Fiction', 'Memoir / Biography', 'Other',
];

const PAPER_TYPES = [
  { id: 'white', label: 'White', note: 'Brighter, more vibrant colors' },
  { id: 'cream', label: 'Cream / Natural', note: 'Warmer, easier on the eyes for long reads' },
];

function FileDropZone({ label, accept, hint, onChange, files, maxFiles = 1, icon: Icon = FileText }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(newFiles) {
    const arr = Array.from(newFiles).slice(0, maxFiles);
    onChange(arr);
  }

  return (
    <div>
      <label className="block text-sm font-semibold text-gray-300 mb-2">{label}</label>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
        className={`relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? 'border-violet-400 bg-violet-950/30'
            : 'border-white/10 hover:border-violet-500/50 bg-gray-800/50'
        }`}
      >
        <Icon className="w-8 h-8 mx-auto mb-2 text-gray-300" />
        <p className="text-sm text-gray-200">
          <span className="font-semibold text-violet-300">Click to upload</span> or drag & drop
        </p>
        {hint && <p className="text-xs text-gray-300 mt-1">{hint}</p>}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={maxFiles > 1}
          className="hidden"
          onChange={e => handleFiles(e.target.files)}
        />
      </div>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-2 text-xs text-gray-200 bg-gray-800 rounded-lg px-3 py-2">
              <Icon className="w-3.5 h-3.5 text-violet-300 shrink-0" />
              <span className="truncate flex-1">{f.name}</span>
              <span className="text-gray-300 shrink-0">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
              <button
                type="button"
                onClick={e => { e.stopPropagation(); onChange(files.filter((_, idx) => idx !== i)); }}
                className="text-gray-300 hover:text-red-400 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Checkbox({ checked, onChange, label, sublabel }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer group">
      <div
        className={`mt-0.5 w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center transition-colors ${
          checked ? 'border-violet-500 bg-violet-600' : 'border-white/20 bg-gray-800 group-hover:border-violet-500/50'
        }`}
        onClick={onChange}
      >
        {checked && <svg viewBox="0 0 12 10" className="w-3 h-2.5 fill-none stroke-white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 5 4 8 11 1"/></svg>}
      </div>
      <div>
        <p className="text-sm text-gray-200 font-medium leading-tight">{label}</p>
        {sublabel && <p className="text-xs text-gray-300 mt-0.5">{sublabel}</p>}
      </div>
    </label>
  );
}

function FormSection({ title, children }) {
  return (
    <div className="bg-gray-900 border border-white/5 rounded-2xl p-6 sm:p-8">
      <h2 className="text-base font-black text-white uppercase tracking-wide mb-6" style={{ color: VIOLET }}>{title}</h2>
      <div className="space-y-5">{children}</div>
    </div>
  );
}

function SectionNote({ noteKey, value, onChange }) {
  return (
    <div className="pt-4 border-t border-white/5">
      <textarea
        className="w-full bg-gray-800/50 border border-white/5 text-gray-300 rounded-xl px-3 py-2.5 text-sm placeholder-gray-600 focus:outline-none focus:border-violet-500/40 focus:ring-1 focus:ring-violet-500/20 resize-none transition-colors"
        rows={2}
        placeholder="Anything to add for this section?"
        value={value}
        onChange={e => onChange(noteKey, e.target.value)}
      />
    </div>
  );
}

function Field({ label, required, children, hint }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-300 mb-1.5">
        {label}{required && <span className="text-violet-300 ml-1">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-gray-300 mt-1">{hint}</p>}
    </div>
  );
}

const inputClass = 'w-full bg-gray-800 border border-white/10 text-gray-100 rounded-xl px-4 py-3 text-sm placeholder-gray-400 focus:outline-none focus:border-violet-500/60 focus:ring-1 focus:ring-violet-500/30 transition-colors';

const PREMADE_ADDONS = [
  { id: 'lettering',  label: 'Text & Title Lettering',           price: 5.99,  desc: 'We add your title, subtitle, and author name to the cover.' },
  { id: 'curation',   label: 'Curation Note — Why This Cover Works', price: 17.99, desc: "A written breakdown of what's selling in your genre and why we picked this cover for your book." },
  { id: 'keywords',   label: 'Keywords & Description Writing',    price: 19.99, desc: 'We read your book and write your back-cover blurb plus real searchable KDP keywords — not AI fluff.' },
];

const FILE_FORMATS = [
  { id: 'ebook',     label: 'Ebook File',     price: 1.99 },
  { id: 'paperback', label: 'Paperback File', price: 2.99 },
  { id: 'hardcover', label: 'Hardcover File', price: 3.59 },
];

const COMPLEXITY_ADDONS = [
  { id: 'complex_bg',   label: 'Complex or Detailed Background', price: 14, desc: 'Fully realized scene — detailed landscape, city, interior, or environment.' },
  { id: 'two_chars',    label: 'Two Characters',                 price: 20, desc: 'Two figures sharing the frame, each reading clearly.' },
  { id: 'group',        label: 'Group Scene — 3 or More',        price: 34, desc: 'Three or more characters in one composition.' },
  { id: 'beast',        label: 'Beast, Creature, or Difficult Subject', price: 26, desc: 'Dragons, demons, non-human anatomy, magical effects.' },
];

// ── Rush service ─────────────────────────────────────────────────────────────
const RUSH_PHONE = '+15126768893';
const RUSH_PHONE_DISPLAY = '(512) 676-8893';
const RUSH_EMAIL = 'hello@brantvale.com';

function RushPanel({ rush, setRush, form }) {
  const [alerted, setAlerted] = useState(false);

  function pushRush() {
    setRush(true);
    if (alerted) return;
    setAlerted(true);
    fetch('/api/rush-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.name, phone: form.phone, email: form.email, bookTitle: form.bookTitle }),
    }).catch(() => {});
  }

  const smsBody = encodeURIComponent(`RUSH: I'm a BrantVale customer and I need a cover right now. ${form.name ? 'Name: ' + form.name : ''}`);
  const mailSubject = encodeURIComponent('RUSH — I need a cover right now');

  if (!rush) {
    return (
      <button type="button" onClick={pushRush}
        className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-white bg-red-600 hover:bg-red-500 transition-colors shadow-lg shadow-red-900/40">
        🚨 Rush: I Need Service Right Now
      </button>
    );
  }

  return (
    <div className="bg-red-950/40 border-2 border-red-600 rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black text-white">🚨 Rush service is on</h2>
        <button type="button" onClick={() => setRush(false)} className="text-xs text-red-300 hover:text-white underline">Turn off</button>
      </div>
      <div className="text-sm text-red-100 leading-relaxed space-y-3">
        <p><strong>Day or night, any time, I'll answer.</strong> I'm Shanon. I own Brantvale, and taking care of you is my job.</p>
        <p>If I'm free, there may be no rush charge at all. You're our customer, and I want you to come back.</p>
        <p>If I have to stop what I'm doing to get to you, there will be a rush charge. I'll tell you the price first, and you can say no.</p>
        <p><strong>Now reach me all three ways below: call, text, and email.</strong> If I don't pick up, do it again.</p>
        <p className="bg-red-900/40 rounded-lg p-3">If my iPhone asks why you're calling before it rings, say: <em>"I'm a BrantVale customer and I need a cover right now."</em> That gets you through.</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <a href={`tel:${RUSH_PHONE}`} className="flex flex-col items-center justify-center py-3 rounded-xl bg-white text-red-700 font-black text-sm">📞 Call</a>
        <a href={`sms:${RUSH_PHONE}?&body=${smsBody}`} className="flex flex-col items-center justify-center py-3 rounded-xl bg-white text-red-700 font-black text-sm">💬 Text</a>
        <button onClick={() => { navigator.clipboard.writeText(RUSH_EMAIL); }} className="flex flex-col items-center justify-center py-3 rounded-xl bg-white text-red-700 font-black text-sm w-full">✉️ Copy Email</button>
      </div>
      <p className="text-xs text-red-300 text-center">{RUSH_PHONE_DISPLAY} · {RUSH_EMAIL} · Your order below will be marked RUSH.</p>
    </div>
  );
}

export default function CoverOrderPage() {
  const [searchParams] = useSearchParams();
  const [orderType, setOrderType] = useState(''); // 'premade' | 'custom'
  const [addons, setAddons] = useState({});
  const [fileFormats, setFileFormats] = useState({});
  const [complexity, setComplexity] = useState({});
  const [form, setForm] = useState({
    name: '', email: '', phone: '',
    bookTitle: '', seriesName: '', genre: '', description: '',
    platforms: [],
    coverTypes: [],
    pageCount: '', paperType: '', trimSize: '',
    customTrimSize: '',
    mood: '',
    notes: '',
  });
  const [interiorFiles, setInteriorFiles] = useState([]);
  const [referenceFiles, setReferenceFiles] = useState([]);
  const [status, setStatus] = useState('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [codeInputs, setCodeInputs] = useState(['', '', '']);
  const [appliedCodes, setAppliedCodes] = useState([]);
  const [codeError, setCodeError] = useState('');
  const [checkerDiscount, setCheckerDiscount] = useState(false);
  const [checkerExpiry, setCheckerExpiry] = useState('');
  const [gameDiscount, setGameDiscount] = useState(false);
  const [gameExpiry, setGameExpiry] = useState('');
  const [adPageOptIn, setAdPageOptIn] = useState(false);
  const [browseDiscount, setBrowseDiscount] = useState(false);
  const [browseExpiry, setBrowseExpiry] = useState('');
  const [refCode, setRefCode] = useState('');
  const [referredBy, setReferredBy] = useState('');
  const [storeCredit, setStoreCredit] = useState(0);
  const [appliedCredit, setAppliedCredit] = useState(false);
  const [rush, setRush] = useState(false);
  const [sectionNotes, setSectionNotes] = useState({});
  function updateNote(key, val) { setSectionNotes(prev => ({ ...prev, [key]: val })); }
  const [addKnox, setAddKnox] = useState(0); // 0 = none, 1 = $15, 10 = $69
  const [knoxRedirecting, setKnoxRedirecting] = useState(false);

  // Check for checker reward and game reward saved in localStorage
  useEffect(() => {
    try {
      const exp1 = localStorage.getItem('bv_checker_expiry');
      if (exp1 && new Date() < new Date(exp1)) {
        setCheckerDiscount(true);
        const d = new Date(exp1);
        const displayDate = new Date(d.getFullYear(), d.getMonth(), 0);
        setCheckerExpiry(displayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }));
      }
    } catch {}
    try {
      const exp2 = localStorage.getItem('bv_game_expiry');
      if (exp2 && new Date() < new Date(exp2)) {
        setGameDiscount(true);
        const d = new Date(exp2);
        const displayDate = new Date(d.getFullYear(), d.getMonth(), 0);
        setGameExpiry(displayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }));
      }
    } catch {}
    try {
      const exp3 = localStorage.getItem('bv_browse_expiry');
      if (exp3 && new Date() < new Date(exp3)) {
        setBrowseDiscount(true);
        const d = new Date(exp3);
        const displayDate = new Date(d.getFullYear(), d.getMonth(), 0);
        setBrowseExpiry(displayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }));
      }
    } catch {}
    // Capture referral code from URL (?ref=CODE) or localStorage fallback
    const urlRef = searchParams.get('ref');
    if (urlRef) {
      setRefCode(urlRef.trim().toUpperCase());
    }
  }, []);

  function applyCode(raw) {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    if (appliedCodes.includes(code)) { setCodeError('That code is already applied.'); return; }
    if (appliedCodes.length >= MAX_CODES) { setCodeError(`You can stack up to ${MAX_CODES} codes.`); return; }
    const validCodes = MONTHLY_CODES.map(c => c.toUpperCase());
    if (!validCodes.includes(code)) { setCodeError('That code isn\'t valid.'); return; }
    setAppliedCodes(prev => [...prev, code]);
    setCodeError('');
  }
  function removeCode(code) {
    setAppliedCodes(prev => prev.filter(c => c !== code));
  }

  const basePrice = orderType === 'premade' ? 39.00 : orderType === 'custom' ? 45.00 : 0;
  const addonTotal = orderType === 'premade'
    ? PREMADE_ADDONS.filter(a => addons[a.id]).reduce((s, a) => s + a.price, 0)
    : COMPLEXITY_ADDONS.filter(a => complexity[a.id]).reduce((s, a) => s + a.price, 0);
  const formatTotal = FILE_FORMATS.filter(f => fileFormats[f.id]).reduce((s, f) => s + f.price, 0);
  const subtotal = basePrice + addonTotal + formatTotal;
  const checkerDiscountAmount = checkerDiscount ? subtotal * CHECKER_DISCOUNT : 0;
  const gameDiscountAmount = gameDiscount ? subtotal * CHECKER_DISCOUNT : 0;
  const browseDiscountAmount = browseDiscount ? subtotal * CHECKER_DISCOUNT : 0;
  const adPageDiscountAmount = adPageOptIn ? subtotal * 0.20 : 0;
  const codeDiscountAmount = subtotal * (appliedCodes.length * DISCOUNT_PER_CODE);
  const discountAmount = checkerDiscountAmount + gameDiscountAmount + browseDiscountAmount + adPageDiscountAmount + codeDiscountAmount;
  const discountRate = discountAmount / (subtotal || 1);
  const creditApplied = appliedCredit ? Math.min(storeCredit, Math.max(0, subtotal - discountAmount)) : 0;
  const orderTotal = Math.max(0, subtotal - discountAmount - creditApplied);

  const needsPrint = form.coverTypes.some(t => COVER_TYPES.find(c => c.id === t)?.isPrint);

  function toggle(field, value) {
    setForm(f => ({
      ...f,
      [field]: f[field].includes(value) ? f[field].filter(x => x !== value) : [...f[field], value],
    }));
  }

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name || !form.email || !form.bookTitle || form.platforms.length === 0 || form.coverTypes.length === 0) {
      setErrorMsg('Please fill in all required fields (Name, Email, Book Title, at least one Platform, and at least one Cover Type).');
      setStatus('error');
      return;
    }
    setStatus('submitting');
    setErrorMsg('');

    try {
      const data = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        data.append(k, Array.isArray(v) ? v.join(', ') : v);
      });
      data.append('orderType', orderType);
      data.append('rush', rush ? 'Yes' : 'No');
      data.append('checkerReward', checkerDiscount ? 'Yes (10% off)' : 'No');
      data.append('gameReward', gameDiscount ? 'Yes (10% off)' : 'No');
      data.append('browseReward', browseDiscount ? 'Yes (10% off)' : 'No');
      data.append('adPageOptIn', adPageOptIn ? 'Yes (20% off)' : 'No');
      data.append('discountCodes', appliedCodes.join(', '));
      data.append('referralCode', refCode || '');
      data.append('referredBy', referredBy || '');
      data.append('creditUsed', creditApplied.toFixed(2));
      data.append('discountPercent', (discountRate * 100).toFixed(0) + '%');
      data.append('discountAmount', discountAmount.toFixed(2));
      data.append('orderTotal', orderTotal.toFixed(2));
      if (addKnox > 0) data.append('knoxAddon', addKnox === 10 ? '10 Knox numbers ($69 — paid via Square)' : '1 Knox number ($15 — paid via Square)');
      if (orderType === 'premade') {
        const selectedAddons = PREMADE_ADDONS.filter(a => addons[a.id]).map(a => a.label);
        data.append('addons', selectedAddons.join(', '));
      }
      if (orderType === 'custom') {
        const selectedComplexity = COMPLEXITY_ADDONS.filter(a => complexity[a.id]).map(a => a.label);
        data.append('complexityAddons', selectedComplexity.join(', '));
      }
      const selectedFormats = FILE_FORMATS.filter(f => fileFormats[f.id]).map(f => f.label);
      data.append('fileFormats', selectedFormats.join(', '));
      interiorFiles.forEach(f => data.append('interiorFile', f));
      referenceFiles.forEach(f => data.append('referenceFile', f));
      Object.entries(sectionNotes).forEach(([k, v]) => { if (v) data.append(`note_${k}`, v); });

      const res = await fetch('/api/cover-order', { method: 'POST', body: data });
      if (!res.ok) throw new Error(await res.text());
      setStatus('success');
    } catch (err) {
      setErrorMsg(err.message || 'Something went wrong. Please email us directly at hello@brantvale.com.');
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-gray-950 text-gray-100 font-sans flex items-center justify-center px-5">
        <div className="max-w-lg text-center">
          <div className="w-16 h-16 rounded-full bg-violet-900/40 border border-violet-700/50 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-8 h-8 text-violet-300" />
          </div>
          <h1 className="text-3xl font-black text-white mb-4">
            {orderType === 'handpainted' ? 'Quote Request Received!' : 'Order Received!'}
          </h1>
          <p className="text-gray-200 leading-relaxed mb-6">
            {orderType === 'handpainted'
              ? <>We'll review your details and reach out at <span className="text-white font-semibold">{form.email}</span> with a quote. You can also call or text us at <span className="text-white font-semibold">(512) 676-8893</span> if you'd like to talk it through.</>
              : <>We've got your cover order and will review the details shortly. Expect a follow-up at <span className="text-white font-semibold">{form.email}</span> within 1–2 business days.</>
            }
          </p>
          <p className="text-sm text-gray-300 mb-8">
            If you have questions in the meantime, email us at{' '}
            <a href="mailto:hello@brantvale.com" className="text-violet-300 hover:underline">hello@brantvale.com</a>.
          </p>
          {addKnox > 0 && (
            <div className="mb-6 p-5 rounded-2xl text-left" style={{ background: '#0f2a28', border: '1px solid #2F6158' }}>
              <p className="text-sm font-bold mb-1" style={{ color: '#9BC4BE' }}>One more step — Knox registration</p>
              <p className="text-xs mb-4" style={{ color: '#6C756F' }}>
                You added {addKnox === 10 ? '10 Knox numbers ($69)' : '1 Knox number ($15)'} to your order.
                Complete the payment through Stripe to lock in your number.
              </p>
              <button
                type="button"
                disabled={knoxRedirecting}
                onClick={async () => {
                  setKnoxRedirecting(true);
                  try {
                    const r = await fetch('/api/knox/checkout', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ qty: addKnox, email: form.email }),
                    });
                    const j = await r.json();
                    if (j.url) { window.location.href = j.url; return; }
                  } catch {}
                  setKnoxRedirecting(false);
                }}
                className="w-full py-3 rounded-xl font-black text-sm transition-opacity"
                style={{ background: '#103D3A', color: '#EDE6D7', opacity: knoxRedirecting ? 0.6 : 1 }}
              >
                {knoxRedirecting ? 'Redirecting…' : `Pay for Knox Number${addKnox === 10 ? 's' : ''} →`}
              </button>
            </div>
          )}
          <a href="/house-covers"
             className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-gray-950 mb-5"
             style={{ background: VIOLET }}>
            ← Back to House Covers
          </a>
          <div className="mt-2 p-4 bg-gray-900 border border-violet-800/30 rounded-xl text-left">
            <p className="text-sm font-bold text-white mb-1">🎁 Know another author who needs a cover?</p>
            <p className="text-xs text-gray-300 mb-3">
              Refer them and earn — 5 referrals gets you $50 store credit, 10 gets you $100 cash via Venmo or PayPal.
            </p>
            <a href="/refer" className="text-xs text-violet-300 font-semibold hover:text-violet-300 transition-colors">
              Get your referral link →
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Nav */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-4xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-200 font-medium">
            <a href="/" className="hover:text-white transition-colors">BrantVale</a>
            <span className="text-gray-400">/</span>
            <a href="/house-covers" className="hover:text-white transition-colors">House Covers</a>
            <span className="text-gray-400">/</span>
            <span className="text-white">Order Form</span>
          </div>
          <a href="/house-covers" className="text-xs text-gray-300 hover:text-white transition-colors">← Back</a>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-5 py-14 text-center">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(139,92,246,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-950/80 border border-violet-800/50 text-violet-300 text-xs font-semibold tracking-wide mb-6">
            📚 Brantvale · House Covers & More
          </div>
          <h1 className="text-4xl sm:text-5xl font-black leading-tight mb-4">
            Start Your <span style={{ color: VIOLET }}>Cover Order</span>
          </h1>
          <p className="text-gray-200 leading-relaxed">
            Fill out the details below so we can build your cover to the exact right dimensions the first time — no redos, no rejected files.
          </p>
        </div>
      </section>

      {/* Form */}
      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto px-5 pb-24 space-y-6">

        {/* Rush */}
        <RushPanel rush={rush} setRush={setRush} form={form} />

        {/* Order Type */}
        <FormSection title="What Are You Ordering?">
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { id: 'premade',     label: 'Premade Cover',              price: '$39',   desc: 'Choose from our ready-made catalog — fast, affordable, yours the same day.' },
              { id: 'custom',      label: 'Custom Cover Design',        price: '$45+',  desc: 'We design a cover built around your book, your genre, and your vision.' },
              { id: 'handpainted', label: 'All Handwork',  price: 'Quote', desc: 'Hand-painted, hand-drawn, pencil, colored pencil, pen & ink — any original artwork created by hand. Priced individually per project.' },
            ].map(opt => (
              <button key={opt.id} type="button" onClick={() => setOrderType(opt.id)}
                className={`text-left p-4 rounded-xl border-2 transition-colors ${
                  orderType === opt.id
                    ? 'border-violet-500 bg-violet-950/40'
                    : 'border-white/10 bg-gray-800/50 hover:border-white/20'
                } ${opt.id === 'handpainted' ? 'sm:col-span-2' : ''}`}>
                <div className="flex items-center justify-between mb-1">
                  <p className="font-bold text-white text-sm">{opt.label}</p>
                  <span className={`font-black text-sm ${opt.id === 'handpainted' ? 'text-amber-400' : 'text-violet-300'}`}>{opt.price}</span>
                </div>
                <p className="text-xs text-gray-300 leading-snug">{opt.desc}</p>
              </button>
            ))}
          </div>
          <SectionNote noteKey="orderType" value={sectionNotes.orderType || ''} onChange={updateNote} />
        </FormSection>

        {/* Premade Add-Ons */}
        {orderType === 'premade' && (
          <FormSection title="Add-Ons">
            <div className="space-y-3">
              {PREMADE_ADDONS.map(a => (
                <label key={a.id} className="flex items-start gap-3 cursor-pointer group p-3 rounded-xl border border-white/5 hover:border-violet-500/30 transition-colors">
                  <div
                    className={`mt-0.5 w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center transition-colors ${
                      addons[a.id] ? 'border-violet-500 bg-violet-600' : 'border-white/20 bg-gray-800 group-hover:border-violet-500/50'
                    }`}
                    onClick={() => setAddons(p => ({ ...p, [a.id]: !p[a.id] }))}
                  >
                    {addons[a.id] && <svg viewBox="0 0 12 10" className="w-3 h-2.5 fill-none stroke-white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 5 4 8 11 1"/></svg>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm text-gray-200 font-semibold leading-tight">{a.label}</p>
                      <span className="text-violet-300 font-black text-sm shrink-0">+${a.price.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-gray-300 mt-0.5 leading-snug">{a.desc}</p>
                  </div>
                </label>
              ))}
            </div>
            <SectionNote noteKey="addons" value={sectionNotes.addons || ''} onChange={updateNote} />
          </FormSection>
        )}

        {/* Custom Cover Complexity */}
        {orderType === 'custom' && (
          <FormSection title="Complexity Add-Ons">
            <p className="text-sm text-gray-300 -mt-3">Base price is $45 — 1 character, simple background. Check anything that applies to your cover.</p>
            <div className="space-y-3">
              {COMPLEXITY_ADDONS.map(a => (
                <label key={a.id} className="flex items-start gap-3 cursor-pointer group p-3 rounded-xl border border-white/5 hover:border-violet-500/30 transition-colors">
                  <div
                    className={`mt-0.5 w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center transition-colors ${
                      complexity[a.id] ? 'border-violet-500 bg-violet-600' : 'border-white/20 bg-gray-800 group-hover:border-violet-500/50'
                    }`}
                    onClick={() => setComplexity(p => ({ ...p, [a.id]: !p[a.id] }))}
                  >
                    {complexity[a.id] && <svg viewBox="0 0 12 10" className="w-3 h-2.5 fill-none stroke-white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 5 4 8 11 1"/></svg>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm text-gray-200 font-semibold leading-tight">{a.label}</p>
                      <span className="text-violet-300 font-black text-sm shrink-0">+${a.price.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-gray-300 mt-0.5 leading-snug">{a.desc}</p>
                  </div>
                </label>
              ))}
            </div>
            <SectionNote noteKey="complexity" value={sectionNotes.complexity || ''} onChange={updateNote} />
          </FormSection>
        )}

        {/* File Format Delivery */}
        {orderType && (
          <FormSection title="File Format Delivery">
            <p className="text-sm text-gray-300 -mt-3">Select the formats you need delivered. Each format is sized and exported to spec for that platform.</p>
            <div className="space-y-3">
              {FILE_FORMATS.map(f => (
                <label key={f.id} className="flex items-center gap-3 cursor-pointer group p-3 rounded-xl border border-white/5 hover:border-violet-500/30 transition-colors">
                  <div
                    className={`w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center transition-colors ${
                      fileFormats[f.id] ? 'border-violet-500 bg-violet-600' : 'border-white/20 bg-gray-800 group-hover:border-violet-500/50'
                    }`}
                    onClick={() => setFileFormats(p => ({ ...p, [f.id]: !p[f.id] }))}
                  >
                    {fileFormats[f.id] && <svg viewBox="0 0 12 10" className="w-3 h-2.5 fill-none stroke-white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 5 4 8 11 1"/></svg>}
                  </div>
                  <p className="text-sm text-gray-200 font-semibold flex-1">{f.label}</p>
                  <span className="text-violet-300 font-black text-sm">+${f.price.toFixed(2)}</span>
                </label>
              ))}
            </div>
            <SectionNote noteKey="fileFormat" value={sectionNotes.fileFormat || ''} onChange={updateNote} />
          </FormSection>
        )}

        {/* Knox Number Add-On */}
        {orderType && orderType !== 'handpainted' && (
          <FormSection title="Knox Number — Optional">
            <p className="text-sm text-gray-300 -mt-3">Give your book its own permanent barcode ID on the Brantvale platform — no ISBN needed. Just pick a package and pay via Stripe after you submit.</p>
            <div className="grid sm:grid-cols-3 gap-3">
              {[
                { qty: 0,  label: 'No Knox', price: null,  desc: 'Skip for now' },
                { qty: 1,  label: '1 Number', price: 15,   desc: 'One book, one ID' },
                { qty: 10, label: '10 Numbers', price: 69, desc: 'Bundle — save $81' },
              ].map(opt => (
                <button key={opt.qty} type="button" onClick={() => setAddKnox(opt.qty)}
                  className={`text-left p-3 rounded-xl border-2 transition-colors ${
                    addKnox === opt.qty
                      ? 'border-violet-500 bg-violet-950/40'
                      : 'border-white/10 bg-gray-800/50 hover:border-white/20'
                  }`}>
                  <p className="font-bold text-white text-sm">{opt.label}</p>
                  {opt.price != null
                    ? <p className="font-black text-violet-300 text-sm mt-0.5">${opt.price}</p>
                    : <p className="text-gray-400 text-xs mt-0.5">Free</p>}
                  <p className="text-xs text-gray-300 mt-0.5 leading-snug">{opt.desc}</p>
                </button>
              ))}
            </div>
          </FormSection>
        )}

        {/* Hand-painted quote panel */}
        {orderType === 'handpainted' && (
          <div className="bg-gray-900 border border-amber-800/40 rounded-2xl p-6">
            <p className="text-xs font-bold tracking-widest text-amber-400 uppercase mb-3">Quote Required</p>
            <p className="text-sm text-gray-300 leading-relaxed mb-4">
              All handwork — hand-painted, hand-drawn, pencil, colored pencil, pen & ink — is priced individually based on complexity, subject matter, and scope.
              Fill out the rest of this form with as much detail as you can — especially your mood board and reference images — and we'll review it and reach out with a quote.
            </p>
            <div className="bg-amber-950/30 border border-amber-800/30 rounded-xl p-4 text-xs text-amber-200/80 leading-relaxed mb-3">
              <strong>Discounts do not apply to any handwork covers.</strong> This includes hand-painted, hand-drawn, pencil, colored pencil, and pen & ink. The Cover Checker reward, Cover Vote reward, Browse &amp; Save reward, and BrantVale ad page discount are not valid on handwork orders.
            </div>
            <p className="text-xs text-gray-300">
              Want to reach out directly?{' '}
              <a href="mailto:hello@brantvale.com" className="text-violet-300 hover:underline">hello@brantvale.com</a>
              {' '}or{' '}
              <a href="tel:+15126768893" className="text-violet-300 hover:underline">(512) 676-8893</a>
            </p>
          </div>
        )}

        {/* Price Summary */}
        {orderType && orderType !== 'handpainted' && (
          <div className="bg-gray-900 border border-violet-800/40 rounded-2xl p-6">
            <p className="text-xs font-bold tracking-widest text-violet-300 uppercase mb-4">Order Total</p>
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-200">{orderType === 'premade' ? 'Premade Cover' : 'Custom Cover Design'}</span>
                <span className="text-white font-semibold">${basePrice.toFixed(2)}</span>
              </div>
              {orderType === 'premade' && PREMADE_ADDONS.filter(a => addons[a.id]).map(a => (
                <div key={a.id} className="flex justify-between text-sm">
                  <span className="text-gray-200">{a.label}</span>
                  <span className="text-white font-semibold">+${a.price.toFixed(2)}</span>
                </div>
              ))}
              {orderType === 'custom' && COMPLEXITY_ADDONS.filter(a => complexity[a.id]).map(a => (
                <div key={a.id} className="flex justify-between text-sm">
                  <span className="text-gray-200">{a.label}</span>
                  <span className="text-white font-semibold">+${a.price.toFixed(2)}</span>
                </div>
              ))}
              {FILE_FORMATS.filter(f => fileFormats[f.id]).map(f => (
                <div key={f.id} className="flex justify-between text-sm">
                  <span className="text-gray-200">{f.label}</span>
                  <span className="text-white font-semibold">+${f.price.toFixed(2)}</span>
                </div>
              ))}
              {addKnox > 0 && (
                <div className="flex justify-between text-sm pt-1">
                  <span className="text-gray-200">Knox Number{addKnox === 10 ? 's (×10)' : ''} <span className="text-xs text-gray-400">via Square</span></span>
                  <span className="text-white font-semibold">${addKnox === 10 ? '69.00' : '15.00'}</span>
                </div>
              )}
            </div>
            {/* Checker reward badge */}
            {checkerDiscount && (
              <div className="border-t border-white/10 pt-4 mt-2 flex items-center gap-3 bg-violet-950/30 border border-violet-800/40 rounded-xl px-4 py-3">
                <Tag className="w-4 h-4 text-violet-300 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-violet-200">Checker Reward — 10% off</p>
                  <p className="text-xs text-gray-300">Earned by checking your own cover. Expires {checkerExpiry}.</p>
                </div>
                <span className="text-green-400 font-black text-sm shrink-0">−${checkerDiscountAmount.toFixed(2)}</span>
              </div>
            )}

            {/* Game reward badge */}
            {gameDiscount && (
              <div className="border-t border-white/10 pt-4 mt-2 flex items-center gap-3 bg-violet-950/30 border border-violet-800/40 rounded-xl px-4 py-3">
                <Tag className="w-4 h-4 text-violet-300 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-violet-200">Cover Vote Reward — 10% off</p>
                  <p className="text-xs text-gray-300">Earned by voting on covers. Expires {gameExpiry}.</p>
                </div>
                <span className="text-green-400 font-black text-sm shrink-0">−${gameDiscountAmount.toFixed(2)}</span>
              </div>
            )}

            {/* Browse reward badge */}
            {browseDiscount && (
              <div className="border-t border-white/10 pt-4 mt-2 flex items-center gap-3 bg-violet-950/30 border border-violet-800/40 rounded-xl px-4 py-3">
                <Tag className="w-4 h-4 text-violet-300 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-violet-200">Browse & Save Reward — 10% off</p>
                  <p className="text-xs text-gray-300">Earned by browsing our catalog. Expires {browseExpiry}.</p>
                </div>
                <span className="text-green-400 font-black text-sm shrink-0">−${browseDiscountAmount.toFixed(2)}</span>
              </div>
            )}

            {/* Ad page opt-in badge */}
            {adPageOptIn && (
              <div className="border-t border-white/10 pt-4 mt-2 flex items-center gap-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl px-4 py-3">
                <Tag className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-emerald-200">Brantvale Ad Page — 20% off</p>
                  <p className="text-xs text-gray-300">You're letting us include a promotional page in your book.</p>
                </div>
                <span className="text-green-400 font-black text-sm shrink-0">−${adPageDiscountAmount.toFixed(2)}</span>
              </div>
            )}

            {/* Discount codes */}
            <div className="border-t border-white/10 pt-4 mt-2">
              <p className="text-xs font-bold tracking-widest text-violet-300 uppercase mb-3 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" /> Discount Codes
                <span className="ml-auto text-gray-300 font-normal normal-case tracking-normal">up to 3 — each is 10% off</span>
              </p>
              {/* Applied codes */}
              {appliedCodes.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {appliedCodes.map(c => (
                    <span key={c} className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-900/50 border border-violet-600/50 text-violet-200 text-xs font-bold">
                      {c} <span className="text-violet-300 font-black">−10%</span>
                      <button type="button" onClick={() => removeCode(c)} className="ml-0.5 text-violet-300 hover:text-red-400 transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {/* Code input */}
              {appliedCodes.length < MAX_CODES && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter code"
                    className="flex-1 bg-gray-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-400 uppercase tracking-widest focus:outline-none focus:border-violet-500"
                    value={codeInputs[appliedCodes.length]}
                    onChange={e => {
                      const next = [...codeInputs];
                      next[appliedCodes.length] = e.target.value;
                      setCodeInputs(next);
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') { e.preventDefault(); applyCode(codeInputs[appliedCodes.length]); }
                    }}
                  />
                  <button type="button"
                    onClick={() => applyCode(codeInputs[appliedCodes.length])}
                    className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-600 text-white text-sm font-bold transition-colors">
                    Apply
                  </button>
                </div>
              )}
              {codeError && <p className="text-red-400 text-xs mt-2">{codeError}</p>}
            </div>

            {/* Discount line */}
            {discountAmount > 0 && (
              <div className="flex justify-between text-sm pt-3">
                <span className="text-green-400 font-semibold">Discount ({(discountRate * 100).toFixed(0)}% off)</span>
                <span className="text-green-400 font-bold">−${discountAmount.toFixed(2)}</span>
              </div>
            )}

            {/* Store credit */}
            {storeCredit > 0 && (
              <div className="flex items-center justify-between text-sm pt-3 gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <input
                    type="checkbox"
                    id="applyCredit"
                    checked={appliedCredit}
                    onChange={e => setAppliedCredit(e.target.checked)}
                    className="accent-violet-500 w-4 h-4 shrink-0"
                  />
                  <label htmlFor="applyCredit" className="text-violet-300 font-semibold cursor-pointer">
                    Apply ${storeCredit.toFixed(2)} store credit
                  </label>
                </div>
                {appliedCredit && <span className="text-violet-300 font-bold shrink-0">−${creditApplied.toFixed(2)}</span>}
              </div>
            )}

            <div className="border-t border-white/10 pt-4 flex justify-between items-center">
              <span className="font-black text-white">Total</span>
              <div className="text-right">
                {(discountAmount > 0 || creditApplied > 0) && (
                  <p className="text-xs text-gray-300 line-through">${subtotal.toFixed(2)}</p>
                )}
                <span className="font-black text-2xl text-violet-300">${orderTotal.toFixed(2)}</span>
              </div>
            </div>
            <p className="text-xs text-gray-300 mt-2">We'll confirm this total before any work begins.</p>
          </div>
        )}

        {/* Referral banner — shown when arriving via a ref link */}
        {refCode && (
          <div className="flex items-center gap-3 bg-violet-950/40 border border-violet-700/40 rounded-xl px-4 py-3">
            <span className="text-lg shrink-0">🎁</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-violet-200">You were referred by a friend</p>
              <p className="text-xs text-gray-300">Referral code <span className="text-violet-300 font-mono font-bold">{refCode}</span> will be included with your order.</p>
            </div>
          </div>
        )}

        {/* Author Info */}
        <FormSection title="Your Information">
          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Your Name" required>
              <input className={inputClass} placeholder="Pen name or legal name" value={form.name}
                     onChange={e => set('name', e.target.value)} />
            </Field>
            <Field label="Email Address" required>
              <input className={inputClass} type="email" placeholder="you@example.com" value={form.email}
                     onChange={e => set('email', e.target.value)}
                     onBlur={async e => {
                       const em = e.target.value.trim();
                       if (!em || !/\S+@\S+\.\S+/.test(em)) return;
                       try {
                         const r = await fetch(`/api/referral/credit?email=${encodeURIComponent(em)}`);
                         const j = await r.json();
                         setStoreCredit(j.credit || 0);
                       } catch {}
                     }} />
            </Field>
          </div>
          <Field label="Phone Number" hint="Optional — for quick questions">
            <input className={inputClass} type="tel" placeholder="(555) 000-0000" value={form.phone}
                   onChange={e => set('phone', e.target.value)} />
          </Field>
          <Field label="Referral Code" hint="If a friend sent you here with a link, their code should auto-fill — or type it in">
            <input
              className={inputClass}
              placeholder="e.g. JOHN4821"
              value={refCode}
              onChange={e => setRefCode(e.target.value.trim().toUpperCase())}
            />
          </Field>
          <Field label="Who sent you?" hint="No code? Just type their name — if they're a Brantvale member we'll find them and give them credit">
            <input
              className={inputClass}
              placeholder="e.g. John Claxton"
              value={referredBy}
              onChange={e => setReferredBy(e.target.value)}
            />
          </Field>
          <SectionNote noteKey="yourInfo" value={sectionNotes.yourInfo || ''} onChange={updateNote} />
        </FormSection>

        {/* Book Details */}
        <FormSection title="About Your Book">
          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Book Title" required>
              <input className={inputClass} placeholder="Working title is fine" value={form.bookTitle}
                     onChange={e => set('bookTitle', e.target.value)} />
            </Field>
            <Field label="Series Name" hint="Leave blank if standalone">
              <input className={inputClass} placeholder="Series name (if any)" value={form.seriesName}
                     onChange={e => set('seriesName', e.target.value)} />
            </Field>
          </div>
          <Field label="Genre" required>
            <select className={inputClass} value={form.genre} onChange={e => set('genre', e.target.value)}>
              <option value="">Select a genre…</option>
              {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Book Description / Back Cover Blurb"
                 hint="Share as much as you have — the plot, the mood, the main character. This is how we match the cover to the story.">
            <textarea className={`${inputClass} resize-none`} rows={5}
                      placeholder="A brief summary of your story — themes, tone, main characters, setting…"
                      value={form.description} onChange={e => set('description', e.target.value)} />
          </Field>
          <Field label="Mood / Visual Direction"
                 hint="Describe the feel you want. Examples: 'dark and moody, lots of shadow', 'bright contemporary romance', 'epic fantasy with gold foil-style title'">
            <textarea className={`${inputClass} resize-none`} rows={3}
                      placeholder="What feeling should the cover give the reader?"
                      value={form.mood} onChange={e => set('mood', e.target.value)} />
          </Field>
          <SectionNote noteKey="bookDetails" value={sectionNotes.bookDetails || ''} onChange={updateNote} />
        </FormSection>

        {/* Publishing Platforms */}
        <FormSection title="Publishing Platforms">
          <p className="text-sm text-gray-300 -mt-3">
            Select every platform you plan to publish on. Each platform has different spec requirements — we'll size the covers accordingly.
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            {PLATFORMS.map(p => (
              <Checkbox
                key={p.id}
                checked={form.platforms.includes(p.id)}
                onChange={() => toggle('platforms', p.id)}
                label={p.label}
                sublabel={p.note}
              />
            ))}
          </div>
          {form.platforms.length === 0 && (
            <p className="text-xs text-violet-300">Select at least one platform</p>
          )}
          <SectionNote noteKey="platforms" value={sectionNotes.platforms || ''} onChange={updateNote} />
        </FormSection>

        {/* Cover Types */}
        <FormSection title="Cover Types Needed">
          <p className="text-sm text-gray-300 -mt-3">
            Check everything you need. We'll quote each format separately if needed.
          </p>
          <div className="space-y-3">
            {COVER_TYPES.map(c => (
              <Checkbox
                key={c.id}
                checked={form.coverTypes.includes(c.id)}
                onChange={() => toggle('coverTypes', c.id)}
                label={c.label}
                sublabel={c.desc}
              />
            ))}
          </div>
          {form.coverTypes.length === 0 && (
            <p className="text-xs text-violet-300">Select at least one cover type</p>
          )}
          <SectionNote noteKey="coverTypes" value={sectionNotes.coverTypes || ''} onChange={updateNote} />
        </FormSection>

        {/* Print Specs — only shown when print types selected */}
        {needsPrint && (
          <FormSection title="Print Specifications">
            <div className="flex items-start gap-3 p-4 bg-amber-950/30 border border-amber-800/40 rounded-xl">
              <span className="text-amber-400 text-lg shrink-0">⚠️</span>
              <p className="text-sm text-amber-200/80 leading-relaxed">
                <strong>Spine width is calculated from your page count and paper type.</strong>{' '}
                Getting this right the first time prevents rejected files at KDP and IngramSpark.
                Please fill this in as accurately as you can — estimates are fine if the manuscript isn't final yet.
              </p>
            </div>
            <Field label="Page Count (interior pages)"
                   hint="Count the printed pages, not word count. If the book isn't finished, give your best estimate.">
              <input className={inputClass} type="number" min="1" max="2000" placeholder="e.g. 342"
                     value={form.pageCount} onChange={e => set('pageCount', e.target.value)} />
            </Field>
            <Field label="Paper Type">
              <div className="space-y-2.5">
                {PAPER_TYPES.map(p => (
                  <label key={p.id} className="flex items-start gap-3 cursor-pointer group">
                    <div className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                      form.paperType === p.id ? 'border-violet-500 bg-violet-600' : 'border-white/20 bg-gray-800 group-hover:border-violet-500/50'
                    }`} onClick={() => set('paperType', p.id)}>
                      {form.paperType === p.id && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <div>
                      <p className="text-sm text-gray-200 font-medium">{p.label}</p>
                      <p className="text-xs text-gray-300">{p.note}</p>
                    </div>
                  </label>
                ))}
              </div>
            </Field>
            <Field label="Trim Size">
              <div className="grid sm:grid-cols-2 gap-2">
                {TRIM_SIZES.map(t => (
                  <label key={t.id} onClick={() => set('trimSize', t.id)}
                         className={`cursor-pointer rounded-xl border px-4 py-3 text-sm transition-colors ${
                           form.trimSize === t.id
                             ? 'border-violet-500/60 bg-violet-950/40 text-white'
                             : 'border-white/10 bg-gray-800/50 text-gray-200 hover:border-white/20'
                         }`}>
                    <p className="font-semibold">{t.label}</p>
                    {t.note && <p className="text-xs text-gray-300 mt-0.5">{t.note}</p>}
                  </label>
                ))}
              </div>
            </Field>
            {form.trimSize === 'custom' && (
              <Field label="Custom Trim Size" hint={'e.g. 7" x 10"'}>
                <input className={inputClass} placeholder={'e.g. 7" x 10"'} value={form.customTrimSize}
                       onChange={e => set('customTrimSize', e.target.value)} />
              </Field>
            )}
            <SectionNote noteKey="printSpecs" value={sectionNotes.printSpecs || ''} onChange={updateNote} />
          </FormSection>
        )}

        {/* File Uploads */}
        <FormSection title="Files & References">
          <FileDropZone
            label="Interior PDF or Manuscript"
            accept=".pdf,.docx,.doc"
            hint="Upload your formatted interior file or manuscript. Used to calculate exact spine width for print covers. Max 50 MB."
            onChange={setInteriorFiles}
            files={interiorFiles}
            maxFiles={1}
            icon={FileText}
          />
          <FileDropZone
            label="Reference Images / Mood Board"
            accept="image/*"
            hint="Covers you love, screenshots, any visual inspiration. Up to 5 images."
            onChange={setReferenceFiles}
            files={referenceFiles}
            maxFiles={5}
            icon={Image}
          />
          <SectionNote noteKey="files" value={sectionNotes.files || ''} onChange={updateNote} />
        </FormSection>

        {/* Ad page opt-in — not available for hand-painted */}
        {orderType !== 'handpainted' && <div className="bg-gray-900 border border-emerald-800/30 rounded-2xl p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div
              className={`mt-0.5 w-6 h-6 rounded-lg border-2 shrink-0 flex items-center justify-center cursor-pointer transition-colors ${
                adPageOptIn ? 'border-emerald-500 bg-emerald-600' : 'border-white/20 bg-gray-800 hover:border-emerald-500/50'
              }`}
              onClick={() => setAdPageOptIn(v => !v)}
            >
              {adPageOptIn && <svg viewBox="0 0 12 10" className="w-3 h-2.5 fill-none stroke-white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 5 4 8 11 1"/></svg>}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-base font-black text-white">Let BrantVale include a promotional page in your book</p>
                <span className="text-emerald-400 font-black text-lg shrink-0">−20%</span>
              </div>
              <p className="text-sm text-gray-200 mt-1 leading-relaxed">
                We'll design a single page — our cover services, contact info, and QR code — that goes in the back matter of your book.
                You keep full control of placement. In exchange, you get <span className="text-white font-semibold">20% off this order.</span>
              </p>
              {adPageOptIn && (
                <p className="text-xs text-emerald-400 font-semibold mt-3">
                  ✓ 20% discount applied — we'll send you the page file before your book goes live.
                </p>
              )}
            </div>
          </div>
        </div>}

        {/* Notes */}
        <FormSection title="Anything Else?">
          <Field label="Additional Notes"
                 hint="Specific text for the back cover, author photo instructions, color restrictions, series branding notes — anything we should know.">
            <textarea className={`${inputClass} resize-none`} rows={4}
                      placeholder="Any specific requests, constraints, or things we should know about your project…"
                      value={form.notes} onChange={e => set('notes', e.target.value)} />
          </Field>
        </FormSection>

        {/* Error */}
        {status === 'error' && (
          <div className="flex items-start gap-3 p-4 bg-red-950/40 border border-red-800/50 rounded-xl">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <p className="text-sm text-red-300">{errorMsg}</p>
          </div>
        )}

        {/* Submit */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={status === 'submitting'}
            className="w-full py-4 rounded-xl font-black text-sm text-gray-950 transition-opacity disabled:opacity-60"
            style={{ background: VIOLET, color: '#fff' }}
          >
            {status === 'submitting' ? 'Submitting…' : orderType === 'handpainted' ? 'Submit Quote Request →' : 'Submit Cover Order →'}
          </button>
          <p className="text-xs text-gray-300 text-center mt-3">
            After you submit, Square will email you a secure payment link. You pay through that — we never see your card number.
          </p>

          {/* Shanon's story */}
          <div className="mt-6 bg-gray-900 border border-violet-900/40 rounded-xl px-5 py-5">
            <p className="text-sm font-black text-white mb-3">Can't afford it right now? Read this.</p>
            <p className="text-xs text-gray-300 leading-relaxed mb-3">
              Shanon Glenn Williams is a self-publishing author. When he got started, he couldn't buy
              anything — so he made his own covers. Were they as good as what a real store could do?
              Probably not. He'll tell you straight up they weren't. But that's exactly why this place
              exists.
            </p>
            <p className="text-xs text-gray-300 leading-relaxed mb-3">
              If you're in that situation — or you know an author who is — this is the spot for that.
              Reach out to Shanon directly. Call, text, or email. He knows what it's like and he'll
              find a way to make it happen. There's no handout, but there is a conversation — and
              something can be worked out.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 mt-4">
              <a href="tel:+15126768893"
                 className="flex-1 text-center py-2.5 rounded-lg bg-violet-900/50 border border-violet-700/40 text-violet-200 text-xs font-bold hover:bg-violet-900/70 transition-colors">
                📞 Call or Text — (512) 676-8893
              </a>
              <button
                 onClick={() => { navigator.clipboard.writeText('hello@brantvale.com'); const b = document.getElementById('copy-email-btn'); if(b){ b.textContent='✅ Copied!'; setTimeout(()=>{ b.textContent='✉️ hello@brantvale.com'; },2000); } }}
                 id="copy-email-btn"
                 className="flex-1 text-center py-2.5 rounded-lg bg-gray-800 border border-white/10 text-gray-200 text-xs font-bold hover:bg-gray-700 transition-colors cursor-pointer">
                ✉️ hello@brantvale.com
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-4xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-bold text-white text-sm">Brantvale</span>
          <p className="text-xs text-gray-300">© {new Date().getFullYear()} BrantVale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-300">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@brantvale.com" className="hover:text-white transition-colors">hello@brantvale.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
