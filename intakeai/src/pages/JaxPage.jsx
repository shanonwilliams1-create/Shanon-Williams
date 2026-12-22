import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// Brantvale Jax department page: what Jax is, which devices it runs on, the
// download, and a step-by-step setup walkthrough for every Android brand.
// Android settings menus differ by brand (Samsung, Pixel, Xiaomi…), not by
// individual model, so there's one walkthrough per brand plus a "find your
// device" box that maps any model name to the right one.

const DOWNLOAD_URL = '/download/jax-android';
const DESKTOP_URL  = '/download/jax-windows';

const DEVICES = [
  { id: 'android-phone', icon: '📱', name: 'Android phones', status: 'live', note: 'Samsung, Pixel, Motorola, OnePlus, Xiaomi, OPPO, vivo and more. Android 7 or newer.' },
  { id: 'android-tablet', icon: '📲', name: 'Android tablets', status: 'live', note: 'Galaxy Tab, Lenovo Tab, Pixel Tablet, Xiaomi Pad and more. Same app, same steps as phones.' },
  { id: 'iphone', icon: '🍎', name: 'iPhone & iPad', status: 'coming', note: 'Coming soon. Apple limits what apps may collect, so the iPhone version will collect less.' },
  { id: 'computer', icon: '💻', name: 'Windows computers', status: 'live', note: 'Available now for families. Contact Brantvale and we\'ll get it set up. Mac is coming later.' },
];

// Steps every Android device shares. Brand-specific menu paths are filled in
// from BRANDS below.
function stepsFor(b) {
  return [
    {
      title: 'Download Brantvale Jax',
      body: [
        'On the phone or tablet itself, open this page in Chrome (or your usual browser) and tap the green "Download for Android" button.',
        'If the browser warns "This type of file can harm your device", tap Download anyway. The file ends in ".apk".',
      ],
    },
    {
      title: 'Allow your browser to install apps',
      body: [
        'Open the downloaded file (tap the notification, or open Downloads / My Files).',
        `If it says "For your security, your phone is not allowed to install unknown apps": tap Settings, switch on "Allow from this source", then tap Back. ${b.unknownExtra || ''}`,
        'Android 7 and older: Settings → Security → turn on Unknown sources.',
      ],
    },
    {
      title: 'Install',
      body: [
        'Tap Install. If Google Play Protect shows "Blocked by Play Protect" or "Unsafe app blocked", tap More details → Install anyway. This appears because Jax is not from the Play Store yet.',
        'When it finishes, tap Open.',
      ],
    },
    {
      title: 'Read and give consent',
      body: [
        'Tap Review & give consent. Read exactly what Jax records: when your screen turns on and off, when the phone is locked and unlocked, and which apps are opened and for how long.',
        'Jax never records messages, photos, passwords, calls, camera, microphone, typing, or what you see inside other apps.',
        'If you agree, tap I consent. You can withdraw at any time from the same screen.',
      ],
    },
    {
      title: 'Turn on Usage access',
      body: [
        'In Jax, tap Grant usage access. Your device opens the right settings screen.',
        'Find Brantvale Jax in the list, tap it, and switch on "Permit usage access" (sometimes called "Allow usage tracking" or "Usage data access").',
        `If the button doesn't open it, go there yourself: ${b.usage}.`,
        'Greyed out or says "Restricted setting"? Open Settings → Apps → Brantvale Jax → ⋮ (top right) → Allow restricted settings, then try again.',
        'Press Back to return to Jax. Usage access should now say Granted.',
      ],
    },
    {
      title: 'Let Jax run in the background',
      body: [
        `${b.name} devices may pause apps to save battery, which stops collection. ${b.battery}`,
        ...(b.extra ? [b.extra] : []),
      ],
    },
    {
      title: 'Check it works',
      body: [
        'In Jax, tap Collect & sync now. You should see "Collected … new events" and a successful sync.',
        'After that Jax collects and sends on its own about every 15 minutes. You don\'t need to open it again.',
      ],
    },
  ];
}

const STOCK_USAGE = 'Settings → Apps → Special app access → Usage access → Brantvale Jax';
const STOCK_BATTERY = 'Open Settings → Apps → Brantvale Jax → App battery usage (or Battery) → choose Unrestricted.';

const BRANDS = [
  {
    id: 'samsung', name: 'Samsung Galaxy', ui: 'One UI',
    hints: ['samsung', 'galaxy', 'sm-', 'note', 'z fold', 'z flip', 'tab s', 'tab a'],
    usage: 'Settings → Apps → ⋮ (top right) → Special access → Usage data access → Brantvale Jax. On older phones: Settings → Biometrics and security → Other security settings → Usage data access',
    battery: 'Open Settings → Apps → Brantvale Jax → Battery → choose Unrestricted. Older phones: Settings → Device care → Battery → Background usage limits → Never sleeping apps → + → Brantvale Jax.',
    extra: 'Also check Settings → Device care → Battery → Background usage limits: make sure Brantvale Jax is NOT in "Sleeping apps" or "Deep sleeping apps".',
    unknownExtra: 'Samsung may also ask about "Auto Blocker": if so, go to Settings → Security and privacy → Auto Blocker and switch it off while you install, then back on afterwards.',
  },
  {
    id: 'pixel', name: 'Google Pixel', ui: 'Android',
    hints: ['pixel', 'google', 'nexus'],
    usage: STOCK_USAGE, battery: STOCK_BATTERY,
  },
  {
    id: 'motorola', name: 'Motorola', ui: 'My UX',
    hints: ['motorola', 'moto', 'razr', 'edge', 'lenovo phone'],
    usage: STOCK_USAGE, battery: STOCK_BATTERY,
  },
  {
    id: 'oneplus', name: 'OnePlus', ui: 'OxygenOS',
    hints: ['oneplus', 'one plus', 'nord'],
    usage: 'Settings → Apps → Special app access → Usage access → Brantvale Jax (older: Settings → Apps & notifications → Special app access)',
    battery: 'Open Settings → Apps → Brantvale Jax → Battery usage → turn on "Allow background activity" and "Allow auto launch". Also Settings → Battery → Battery optimization → Brantvale Jax → Don\'t optimize.',
  },
  {
    id: 'xiaomi', name: 'Xiaomi, Redmi & POCO', ui: 'HyperOS / MIUI',
    hints: ['xiaomi', 'redmi', 'poco', 'mi ', 'mipad', 'xiaomi pad'],
    usage: 'Settings → Privacy protection → Special permissions → Usage access (MIUI: Settings → Apps → Manage apps → ⋮ → Special app access, or Settings → Passwords & security → Privacy → Special app access) → Brantvale Jax',
    battery: 'Open Settings → Apps → Manage apps → Brantvale Jax → Battery saver → choose No restrictions.',
    extra: 'Then, on the same app screen, switch on Autostart. Xiaomi devices will not run Jax in the background without Autostart.',
  },
  {
    id: 'oppo', name: 'OPPO & realme', ui: 'ColorOS / realme UI',
    hints: ['oppo', 'realme', 'find x', 'reno', 'narzo'],
    usage: 'Settings → Apps → Special app access → Usage access (older: Settings → Privacy → Special app access, or Settings → Security → Usage access) → Brantvale Jax',
    battery: 'Open Settings → Apps → App management → Brantvale Jax → Battery usage → turn on "Allow background activity" and "Allow auto launch".',
  },
  {
    id: 'vivo', name: 'vivo & iQOO', ui: 'Funtouch OS / OriginOS',
    hints: ['vivo', 'iqoo'],
    usage: 'Settings → Apps → Special access → Usage access (older: Settings → Security & privacy → More settings → Usage access) → Brantvale Jax',
    battery: 'Open Settings → Battery → Background power consumption management → Brantvale Jax → Allow. Also Settings → Apps → Autostart → turn on Brantvale Jax.',
  },
  {
    id: 'honor', name: 'Huawei & Honor', ui: 'EMUI / MagicOS',
    hints: ['huawei', 'honor', 'mate', 'nova', 'p30', 'p40', 'magic'],
    usage: 'Settings → Security → More settings → Apps with usage access (or Settings → Apps → Special access → Usage access) → Brantvale Jax',
    battery: 'Open Settings → Battery → App launch → Brantvale Jax → switch off "Manage automatically", then switch on Auto-launch, Secondary launch and Run in background.',
    unknownExtra: 'Huawei may show "Pure mode" or "Enhanced protection": tap Continue installation or switch it off under Settings → System & updates → Pure mode while installing.',
  },
  {
    id: 'nothing', name: 'Nothing & CMF', ui: 'Nothing OS',
    hints: ['nothing', 'cmf'],
    usage: STOCK_USAGE, battery: STOCK_BATTERY,
  },
  {
    id: 'sony', name: 'Sony Xperia', ui: 'Android',
    hints: ['sony', 'xperia'],
    usage: STOCK_USAGE, battery: STOCK_BATTERY + ' Also turn off STAMINA mode for Jax if it is on.',
  },
  {
    id: 'lenovo', name: 'Lenovo tablets', ui: 'Android',
    hints: ['lenovo', 'tab m', 'tab p', 'yoga tab', 'legion tab'],
    usage: STOCK_USAGE, battery: STOCK_BATTERY + ' On some Lenovo tablets: Settings → Battery → Background app management → Brantvale Jax → Allow.',
  },
  {
    id: 'other', name: 'Nokia, TCL, ZTE, Asus, LG & all other Android', ui: 'Android',
    hints: ['nokia', 'hmd', 'tcl', 'alcatel', 'zte', 'nubia', 'asus', 'zenfone', 'rog', 'lg', 'blu', 'tecno', 'infinix', 'itel', 'ulefone', 'doogee', 'cat', 'fairphone', 'kyocera', 'sharp', 'android'],
    usage: STOCK_USAGE + '. If you can\'t find it, open Settings and search for "usage access"',
    battery: STOCK_BATTERY + ' If there is no such option, open Settings and search for "battery optimization", find Brantvale Jax and choose Don\'t optimize.',
  },
];

const UNSUPPORTED = [
  { hints: ['iphone', 'ipad', 'ios', 'apple'], msg: 'iPhone and iPad aren\'t supported yet. They\'re coming soon.' },
  { hints: ['fire', 'kindle', 'amazon'], msg: 'Amazon Fire tablets aren\'t supported. Fire OS doesn\'t give apps usage access.' },
  { hints: ['windows', 'mac', 'macbook', 'chromebook', 'laptop', 'pc', 'computer'], msg: 'The Windows family computer is available now: contact Brantvale and we\'ll get it set up. Mac is coming later.' },
];

function findBrand(q) {
  const t = ` ${q.toLowerCase().trim()} `;
  if (!q.trim()) return null;
  for (const u of UNSUPPORTED) if (u.hints.some(h => t.includes(h))) return { unsupported: u.msg };
  for (const b of BRANDS) if (b.hints.some(h => t.includes(h))) return { brand: b };
  return { brand: BRANDS[BRANDS.length - 1], guessed: true };
}

const c = {
  bg: '#050D1F', panel: '#0B1730', line: '#1E3A5F', text: '#F1F5F9', muted: '#94A3B8', dim: '#64748B', accent: '#00C2FF', green: '#22C55E',
};
const s = {
  page: { minHeight: '100vh', background: c.bg, color: c.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  nav: { position: 'sticky', top: 0, zIndex: 100, background: 'rgba(5,13,31,0.95)', backdropFilter: 'blur(12px)', borderBottom: `1px solid ${c.line}`, padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 20, fontWeight: 800, color: c.accent, letterSpacing: '-0.5px', cursor: 'pointer' },
  wrap: { maxWidth: 960, margin: '0 auto', padding: '0 20px' },
  hero: { padding: '64px 0 40px', textAlign: 'center' },
  badge: { display: 'inline-block', background: 'rgba(0,194,255,0.1)', border: '1px solid rgba(0,194,255,0.3)', color: c.accent, borderRadius: 20, padding: '6px 16px', fontSize: 13, fontWeight: 600, marginBottom: 20 },
  h1: { fontSize: 'clamp(30px,5vw,50px)', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-1px', margin: '0 0 16px' },
  sub: { fontSize: 'clamp(15px,2vw,18px)', color: c.muted, maxWidth: 640, margin: '0 auto', lineHeight: 1.65 },
  h2: { fontSize: 'clamp(22px,3vw,30px)', fontWeight: 800, margin: '0 0 8px', letterSpacing: '-0.5px' },
  label: { fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', color: c.accent, textTransform: 'uppercase', marginBottom: 8 },
  section: { padding: '40px 0', borderTop: `1px solid ${c.line}` },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))', gap: 14, marginTop: 20 },
  card: { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 14, padding: 18, cursor: 'pointer', textAlign: 'left', color: c.text, font: 'inherit' },
  pillLive: { fontSize: 11, fontWeight: 700, color: c.green, background: 'rgba(34,197,94,0.12)', borderRadius: 20, padding: '3px 10px' },
  pillSoon: { fontSize: 11, fontWeight: 700, color: c.dim, background: 'rgba(100,116,139,0.15)', borderRadius: 20, padding: '3px 10px' },
  list: { margin: '8px 0 0', paddingLeft: 20, color: c.muted, lineHeight: 1.7, fontSize: 15 },
  dl: { display: 'inline-block', background: c.green, color: '#04210F', borderRadius: 12, padding: '15px 28px', fontWeight: 800, fontSize: 16, textDecoration: 'none' },
  input: { width: '100%', boxSizing: 'border-box', background: c.panel, border: `1px solid ${c.line}`, borderRadius: 10, color: c.text, padding: '13px 14px', fontSize: 16 },
  brandBtn: (on) => ({ background: on ? 'rgba(0,194,255,0.12)' : c.panel, border: `1px solid ${on ? c.accent : c.line}`, color: on ? c.accent : c.muted, borderRadius: 999, padding: '8px 14px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }),
  step: { display: 'flex', gap: 14, padding: '18px 0', borderTop: `1px solid ${c.line}` },
  num: { flex: '0 0 34px', height: 34, borderRadius: 17, background: 'rgba(0,194,255,0.12)', color: c.accent, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  note: { background: 'rgba(250,204,21,0.08)', border: '1px solid rgba(250,204,21,0.3)', color: '#FDE68A', borderRadius: 12, padding: '14px 16px', fontSize: 14, lineHeight: 1.6 },
};

export default function JaxPage() {
  const navigate = useNavigate();
  const [device, setDevice] = useState('android-phone');
  const [brandId, setBrandId] = useState('samsung');
  const [query, setQuery] = useState('');

  const match = useMemo(() => findBrand(query), [query]);
  const brand = BRANDS.find(b => b.id === brandId) || BRANDS[0];
  const steps = stepsFor(brand);
  const dev = DEVICES.find(d => d.id === device);

  const pickDevice = (d) => {
    setDevice(d.id);
    document.getElementById('setup')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <span style={s.logo} onClick={() => navigate('/')}>BrantVale</span>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <a href={DOWNLOAD_URL} style={{ ...s.dl, padding: '8px 16px', fontSize: 14 }}>Download</a>
        </div>
      </nav>

      <div style={s.wrap}>
        <header style={s.hero}>
          <div style={s.badge}>📊 Brantvale Jax · Birth to 18 · Parent or Legal Guardian required</div>
          <h1 style={s.h1}>Get paid for your data</h1>
          <p style={s.sub}>
            Brantvale Jax is an app for your phone, tablet or family computer. With your consent, in plain words,
            it records how you use your device and anything extra you choose to turn on. Brantvale sells sets of this
            data to companies and researchers, and you get 50% of what it earns after costs — 50/50, every time. You decide what goes
            with your data — including whether your name is on it. You can pause or stop at any time.
          </p>
          <div style={{ display: 'inline-block', background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.35)', borderRadius: 12, padding: '14px 20px', margin: '20px auto 0', fontSize: 15, lineHeight: 1.65, maxWidth: 600, textAlign: 'left' }}>
            <strong style={{ color: '#A5B4FC' }}>For children (birth to 18 years):</strong>
            {' '}A parent or legal guardian must sign up and give consent on the child's behalf.
            The parent or legal guardian is the account holder. The child is added to their account.
            Either a parent or a legal guardian qualifies — both are accepted.
          </div>
        </header>

        {/* Download + login row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(260px,100%),1fr))', gap: 14, padding: '0 0 40px' }}>
          <div style={{ background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 16, padding: '20px 22px', color: c.text }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <span style={{ fontSize: 36 }}>📱</span>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: c.green, marginBottom: 4 }}>Android · Free</div>
                <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 2 }}>Download for Android</div>
                <div style={{ fontSize: 13, color: c.muted }}>Phone or tablet · Android 7+</div>
              </div>
              <a href={DOWNLOAD_URL} style={{ marginLeft: 'auto', background: c.green, color: '#04210F', borderRadius: 10, padding: '10px 18px', fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', textDecoration: 'none' }}>⬇ Download</a>
            </div>
          </div>
          <div style={{ background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 16, padding: '20px 22px', color: c.text }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <span style={{ fontSize: 36 }}>💻</span>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: c.accent, marginBottom: 4 }}>Windows · Free</div>
                <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 2 }}>Download for Windows</div>
                <div style={{ fontSize: 13, color: c.muted }}>Family computer · Windows 10+</div>
              </div>
              <a href={DESKTOP_URL} style={{ marginLeft: 'auto', background: c.accent, color: '#04210F', borderRadius: 10, padding: '10px 18px', fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', textDecoration: 'none' }}>⬇ Download</a>
            </div>
          </div>
        </div>

        <section style={s.section}>
          <div style={s.label}>What Jax records</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 20 }}>
            <div>
              <h3 style={{ margin: 0, color: c.green }}>✓ Recorded once you join</h3>
              <ul style={s.list}>
                <li>When your screen turns on and off</li>
                <li>When your phone is locked and unlocked</li>
                <li>Which apps you open, and for how long</li>
                <li>Your phone model and Android version</li>
                <li>Answers to short pop-up questions (you can skip any)</li>
              </ul>
              <h3 style={{ margin: '16px 0 0', color: c.accent }}>+ Only if you turn it on</h3>
              <ul style={s.list}>
                <li>Sensors: location, steps and motion</li>
                <li>Sound recordings and sleep sounds</li>
                <li>Photos and short videos you take in Jax</li>
                <li>Heart rate, sleep and steps from a watch or band</li>
                <li>Photos and videos you choose to share from your gallery</li>
                <li>Your medicines and doctor visits (only with Health turned on)</li>
                <li>On a family computer: short sound and video clips of the room, with a red sign and a Stop button every time</li>
              </ul>
            </div>
            <div>
              <h3 style={{ margin: 0, color: '#F87171' }}>✕ Never recorded</h3>
              <ul style={s.list}>
                <li>Messages, emails, calls or contacts</li>
                <li>Your photo gallery or files, unless you pick a photo to share</li>
                <li>Passwords, typing, or what's on your screen</li>
                <li>Anything inside other apps</li>
                <li>Children, unless a parent or legal guardian signs them up and Brantvale verifies it. Children from birth to 18 are accepted. No questions for children under 8; from 8, only with the parent or legal guardian's yes</li>
                <li>Your name, phone, email or address in anything sold</li>
                <li>Location sold on its own</li>
              </ul>
            </div>
          </div>
          <p style={{ ...s.sub, margin: '20px 0 0', textAlign: 'left', fontSize: 15 }}>
            Before anything is collected, the app walks you through the agreement one part at a time, and you can tap
            "Read it to me" to hear it out loud. When a set sells, the costs of running Jax are paid first, and 50% of
            what's left goes to the people in the set. Before any health, religion or politics data is sold, Jax asks you
            first, every time. Stopping in the app stops collection right away and deletes anything not yet sent.
          </p>
          <p style={{ ...s.sub, margin: '14px 0 0', textAlign: 'left', fontSize: 16 }}>
            <a href="/jax/why-health" style={{ color: c.accent, fontWeight: 700 }}>Why we ask for your health information: a note from Shanon Williams →</a>
          </p>
          <p style={{ ...s.sub, margin: '8px 0 0', textAlign: 'left', fontSize: 16 }}>
            <a href="https://www.brantvale.com/policy" style={{ color: c.accent, fontWeight: 700 }}>Brantvale privacy policy</a> · <a href="https://www.brantvale.com/terms" style={{ color: c.accent, fontWeight: 700 }}>Terms of service</a>
          </p>
        </section>

        <section style={s.section}>
          <div style={s.label}>Step 1</div>
          <h2 style={s.h2}>Choose your device</h2>
          <div style={s.grid}>
            {DEVICES.map(d => (
              <button key={d.id} style={{ ...s.card, borderColor: device === d.id ? c.accent : c.line, opacity: d.status === 'coming' ? 0.65 : 1 }} onClick={() => pickDevice(d)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 28 }}>{d.icon}</span>
                  <span style={d.status === 'live' ? s.pillLive : s.pillSoon}>{d.status === 'live' ? 'Available' : 'Coming soon'}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 17, margin: '10px 0 4px' }}>{d.name}</div>
                <div style={{ color: c.muted, fontSize: 14, lineHeight: 1.5 }}>{d.note}</div>
              </button>
            ))}
          </div>
        </section>

        <section id="setup" style={s.section}>
          {dev.status === 'coming' ? (
            <div>
              <div style={s.label}>{dev.name}</div>
              <h2 style={s.h2}>Coming soon</h2>
              <p style={{ ...s.sub, margin: 0, textAlign: 'left' }}>
                {dev.id === 'iphone'
                  ? 'Jax for iPhone and iPad is in development. Apple doesn\'t let apps see screen-on time or which apps you use, so the iPhone version will collect less than Android. Check back here.'
                  : 'Jax for Windows and Mac computers is in development. Check back here.'}
              </p>
            </div>
          ) : dev.id === 'computer' ? (
            <div>
              <div style={s.label}>{dev.name}</div>
              <h2 style={s.h2}>Get Jax for your family computer</h2>
              <p style={{ ...s.sub, margin: '0 0 18px', textAlign: 'left' }}>
                The Jax family computer app is available now for Windows. It shows the same plain-words agreement, has big Pause and Stop buttons, and records only what your family agrees to.
            </p>
              <a href={DESKTOP_URL} style={s.dl}>⬇ Download for Windows</a>
            </div>
          ) : (
            <div>
              <div style={s.label}>Step 2</div>
              <h2 style={s.h2}>Download Jax for Android</h2>
              <p style={{ color: c.muted, margin: '0 0 18px', lineHeight: 1.6 }}>
                Open this page <b>on the phone or tablet you want to use</b>, then tap the button. Works on Android 7 and newer.
              </p>
              <a href={DOWNLOAD_URL} style={s.dl}>⬇ Download for Android</a>

              <div style={{ marginTop: 40 }}>
                <div style={s.label}>Step 3</div>
                <h2 style={s.h2}>Set it up: find your {device === 'android-tablet' ? 'tablet' : 'phone'}</h2>
                <p style={{ color: c.muted, margin: '0 0 12px', lineHeight: 1.6 }}>
                  Type your model (for example "Galaxy A15", "Pixel 8", "moto g", "Redmi Note 13"). It's under Settings → About phone.
                </p>
                <input style={s.input} value={query} placeholder="Type your phone or tablet model…" onChange={e => {
                  setQuery(e.target.value);
                  const m = findBrand(e.target.value);
                  if (m?.brand) setBrandId(m.brand.id);
                }} />
                {match?.unsupported && <p style={{ ...s.note, marginTop: 12 }}>{match.unsupported}</p>}
                {match?.brand && (
                  <p style={{ color: c.muted, fontSize: 14, marginTop: 10 }}>
                    {match.guessed ? 'Not sure of that one, so showing the general Android steps. Or pick your brand below.' : <>Showing steps for <b style={{ color: c.text }}>{match.brand.name}</b>.</>}
                  </p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                  {BRANDS.map(b => (
                    <button key={b.id} style={s.brandBtn(b.id === brandId)} onClick={() => setBrandId(b.id)}>{b.name}</button>
                  ))}
                </div>
              </div>

              <div style={{ marginTop: 28 }}>
                <h3 style={{ margin: '0 0 4px', fontSize: 20 }}>{brand.name} <span style={{ color: c.dim, fontWeight: 500, fontSize: 15 }}>· {brand.ui}</span></h3>
                <p style={{ color: c.dim, fontSize: 14, margin: '0 0 8px' }}>Menu names can differ slightly between software versions. If a menu isn't where it says, open Settings and use the search box.</p>
                {steps.map((st, i) => (
                  <div key={st.title} style={s.step}>
                    <div style={s.num}>{i + 1}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 6 }}>{st.title}</div>
                      {st.body.filter(Boolean).map((line, j) => (
                        <p key={j} style={{ margin: '0 0 8px', color: c.muted, lineHeight: 1.65, fontSize: 15 }}>{line}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ ...s.note, marginTop: 20 }}>
                <b>Having trouble?</b> If sync says "Unable to resolve host", toggle Airplane mode on and off, or switch between Wi-Fi and mobile data.
                If Jax stops collecting after a day, re-check step 6. That's almost always battery saving.
              </div>
            </div>
          )}
        </section>

        <section style={s.section}>
          <div style={s.label}>Who runs this &amp; your rights</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 20 }}>
            <div>
              <h3 style={{ margin: 0, color: c.green }}>Who operates Brantvale</h3>
              <ul style={s.list}>
                <li>Brantvale is operated by Shanon Williams, a sole proprietor, in Burnet County, Texas.</li>
                <li>It's a small, independent operation — not a big company, and we say so plainly.</li>
                <li>Jax isn't on the Google Play Store yet, so you install it directly. That's why your phone shows a warning during install.</li>
              </ul>
            </div>
            <div>
              <h3 style={{ margin: 0, color: c.green }}>How your data is handled</h3>
              <ul style={s.list}>
                <li>Everything is encrypted and stored securely. You decide whether your own name goes with your data.</li>
                <li>An automated safety check removes anything showing other people, children, or personal documents before any data can be used.</li>
                <li>Nothing is sold without the consent you give in the app.</li>
              </ul>
            </div>
            <div>
              <h3 style={{ margin: 0, color: c.green }}>The deal</h3>
              <ul style={s.list}>
                <li>When a set of data that includes yours sells, you get 50% of what it earns after costs. 50/50, every time.</li>
                <li>Nothing has sold yet — this is being built up. We'll be straight with you about what the costs are.</li>
              </ul>
            </div>
            <div>
              <h3 style={{ margin: 0, color: c.green }}>You stay in control</h3>
              <ul style={s.list}>
                <li>Pause or stop collecting at any time, from the same consent screen.</li>
                <li>Withdraw your consent whenever you want.</li>
                <li>Ask to have your data deleted at any time.</li>
              </ul>
            </div>
          </div>
        </section>

        <footer style={{ ...s.section, color: c.dim, fontSize: 13, paddingBottom: 60 }}>
          Brantvale Jax is for adults 18 and over. Do not install it on a child's device.<br />
          Operated by Shanon Williams, sole proprietor · Brantvale, Burnet County, Texas.
        </footer>
      </div>
    </div>
  );
}
