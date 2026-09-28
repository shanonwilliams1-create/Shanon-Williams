// Prospect crawler — finds law firms by city, state, and/or ZIP, visits each
// firm's own website for phone / email / address, and flags firms that
// already have 24/7 live answering, an answering service (Smith.ai, Ruby,
// Intaker, …) or a chat widget so they can be skipped.
//
// Free sources only:
//   • OpenStreetMap (Nominatim to find the area, Overpass for office=lawyer).
//     OSM data is © OpenStreetMap contributors, ODbL — anything that shows it
//     must carry OSM_ATTRIBUTION.
//   • DuckDuckGo HTML search, with Bing as a fallback. Directory sites
//     (Avvo, Justia, FindLaw, …) are dropped; only firms' own sites are kept.
//
// Results are only ever written to intakeai_prospect_firms. Nothing here
// sends email or texts.

export const OSM_ATTRIBUTION = 'Some data © OpenStreetMap contributors (openstreetmap.org/copyright)';

export const PRACTICE_AREAS = [
  // Injury
  'personal injury', 'car accident', 'truck accident', 'motorcycle accident', 'wrongful death',
  'medical malpractice', 'nursing home abuse', 'slip and fall', 'premises liability', 'dog bite',
  'product liability', 'mesothelioma', 'workers compensation',
  // Criminal
  'criminal defense', 'DWI', 'DUI', 'drug crimes', 'domestic violence defense', 'white collar crime',
  'federal criminal defense', 'juvenile defense', 'sex crimes defense', 'theft defense',
  'traffic ticket', 'expungement',
  // Family
  'family law', 'divorce', 'child custody', 'child support', 'adoption', 'guardianship',
  // Immigration
  'immigration', 'deportation defense',
  // Money and property
  'bankruptcy', 'debt relief', 'tax law', 'real estate', 'landlord tenant', 'foreclosure defense',
  'construction law',
  // Estates
  'estate planning', 'wills and trusts', 'probate', 'elder law',
  // Business and work
  'business law', 'corporate law', 'contract law', 'employment law', 'wrongful termination',
  'sexual harassment', 'discrimination', 'whistleblower', 'intellectual property', 'trademark', 'patent',
  // Litigation and benefits
  'civil litigation', 'civil rights', 'class action', 'appeals', 'consumer protection', 'lemon law',
  'insurance bad faith', 'social security disability', 'veterans disability', 'military law',
  'education law', 'health care law', 'environmental law', 'entertainment law',
];

// Generic searches that run in addition to the practice areas.
export const GENERIC_TERMS = ['law firm', 'law office', 'attorney', 'lawyer'];

const US_STATES = {
  AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California', CO:'Colorado', CT:'Connecticut',
  DE:'Delaware', DC:'District of Columbia', FL:'Florida', GA:'Georgia', HI:'Hawaii', ID:'Idaho', IL:'Illinois',
  IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky', LA:'Louisiana', ME:'Maine', MD:'Maryland',
  MA:'Massachusetts', MI:'Michigan', MN:'Minnesota', MS:'Mississippi', MO:'Missouri', MT:'Montana',
  NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'New Jersey', NM:'New Mexico', NY:'New York',
  NC:'North Carolina', ND:'North Dakota', OH:'Ohio', OK:'Oklahoma', OR:'Oregon', PA:'Pennsylvania',
  RI:'Rhode Island', SC:'South Carolina', SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah',
  VT:'Vermont', VA:'Virginia', WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming',
};
export const STATE_CODES = Object.keys(US_STATES);

// Directories, listings, social, news, government — never a firm's own site.
const SKIP_DOMAINS = [
  'avvo.com', 'justia.com', 'findlaw.com', 'superlawyers.com', 'lawyers.com', 'martindale.com', 'nolo.com',
  'lawinfo.com', 'expertise.com', 'ontoplist.com', 'lawful.com', 'lawyer.com', 'attorneys.com', 'hg.org',
  'bestlawyers.com', 'usnews.com', 'thumbtack.com', 'bark.com', 'upcounsel.com', 'legalzoom.com',
  'rocketlawyer.com', 'casepost.com', 'legalmatch.com', 'lawgeex.com', 'threebestrated.com', 'birdeye.com',
  'yelp.com', 'bbb.org', 'yellowpages.com', 'superpages.com', 'manta.com', 'mapquest.com', 'nextdoor.com',
  'chamberofcommerce.com', 'angi.com', 'angieslist.com', 'porch.com', 'citysearch.com', 'foursquare.com',
  'facebook.com', 'linkedin.com', 'instagram.com', 'twitter.com', 'x.com', 'youtube.com', 'tiktok.com',
  'pinterest.com', 'reddit.com', 'quora.com', 'wikipedia.org', 'merriam-webster.com', 'imdb.com',
  'google.com', 'bing.com', 'duckduckgo.com', 'yahoo.com', 'apple.com', 'forbes.com', 'nytimes.com',
  'law.cornell.edu', 'lii.org', 'courtlistener.com', 'trellis.law', 'unicourt.com', 'lawyerlegion.com',
  'attorneyatlaw.com', 'lawyersearch.com', 'counsel.com', 'legaladvice.com', 'freeadvice.com',
  'lawyerdb.org', 'wikihow.com', 'indeed.com', 'glassdoor.com', 'ziprecruiter.com',
];
const skipDomain = host => SKIP_DOMAINS.some(d => host === d || host.endsWith('.' + d)) || /\.(gov|edu|mil)$/.test(host);

// Signs a firm already has what Brantvale sells. Checked against the raw HTML
// (scripts included) of the homepage and contact page. Each entry is a reason
// shown in the dashboard when a firm is skipped.
const COMPETITOR_SIGNS = [
  { reason: 'Says 24/7 live answering',   re: /24\s*\/\s*7|24\s*hours\s*a\s*day|24\s*hours,?\s*7\s*days|available\s*24\s*hours|open\s*24\s*hours|around[\s-]the[\s-]clock|live\s+(?:answering|receptionist|operator|person answers)/i },
  { reason: 'Uses Smith.ai',               re: /smith\.ai/i },
  { reason: 'Uses Ruby Receptionist',      re: /ruby\s*receptionist|callruby|\bruby\.com\b/i },
  { reason: 'Uses Intaker',                re: /intaker/i },
  { reason: 'Uses an answering service',   re: /answeringlegal|answering\s*legal|abby\s*connect|abbyconnect|patlive|posh\.com|lexreception|moneypenny|alldayanswering|virtual\s*receptionist|answering\s*service/i },
  { reason: 'Has a chat widget',           re: /intercom(?:cdn)?\.(?:io|com)|js\.driftt\.com|drift\.com|livechatinc\.com|cdn\.livechat|embed\.tawk\.to|tawk\.to|olark\.com|zopim\.com|static\.zdassets\.com|client\.crisp\.chat|code\.tidio\.co|js\.usemessages\.com|apexchat|ngageics|\bngage\b|juvoleads|podium\.com\/widget|connect\.podium|widgets\.birdeye|gorgias\.chat|wchat\.freshchat|freshchat\.com|liveperson|lpcdn\.lpsnmedia|smartsupp|purechat|jivosite|jivochat|userlike|chatra\.io|liveadmins|leadferno|chatbot|web-?chat|chat-?widget|live\s*chat/i },
];

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36';
const BOT_UA     = 'Brantvale/1.0 (+https://www.brantvale.com; hello@brantvale.com)'; // no "crawler" — overpass-api.de refuses that
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getText(url, { ua = BROWSER_UA, method = 'GET', body, headers = {}, timeout = 12000, maxBytes = 1_500_000 } = {}) {
  const r = await fetch(url, {
    method, body, redirect: 'follow', signal: AbortSignal.timeout(timeout),
    headers: { 'User-Agent': ua, 'Accept-Language': 'en-US,en;q=0.9', Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', ...headers },
  });
  // Stream and stop at maxBytes — r.text() would pull a whole video or PDF
  // into memory before it could be trimmed.
  const type = r.headers.get('content-type') || '';
  if (type && !/text|html|json|xml/i.test(type)) { r.body?.cancel().catch(() => {}); return { status: r.status, text: '', url: r.url }; }
  const reader = r.body?.getReader();
  const chunks = []; let size = 0;
  if (reader) {
    while (size < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); size += value.length;
    }
    reader.cancel().catch(() => {});
  }
  const text = Buffer.concat(chunks.map(c => Buffer.from(c))).toString('utf8').slice(0, maxBytes);
  return { status: r.status, text, url: r.url };
}

// ── Location ─────────────────────────────────────────────────────────────────
// Any mix of city / state / ZIP. Returns the words used in web searches and
// the map area used for OpenStreetMap.
export function describeLocation({ city = '', state = '', zip = '' }) {
  city = String(city).trim(); zip = String(zip).trim().slice(0, 10);
  const st = String(state).trim().toUpperCase();
  const stateName = US_STATES[st] || (Object.values(US_STATES).find(n => n.toLowerCase() === String(state).trim().toLowerCase()) || '');
  const stateCode = US_STATES[st] ? st : (Object.entries(US_STATES).find(([, n]) => n === stateName)?.[0] || '');
  const parts = [city, stateCode || stateName, zip].filter(Boolean);
  return { city, stateCode, stateName, zip, label: parts.join(' ') || '', search: parts.join(' ') };
}

async function geocode(loc) {
  const qs = new URLSearchParams({ format: 'json', limit: '1', countrycodes: 'us' });
  if (loc.zip) qs.set('postalcode', loc.zip);
  if (loc.city) qs.set('city', loc.city);
  if (loc.stateName) qs.set('state', loc.stateName);
  const { text } = await getText(`https://nominatim.openstreetmap.org/search?${qs}`, { ua: BOT_UA });
  const hit = JSON.parse(text)[0];
  if (!hit) return null;
  let [s, n, w, e] = hit.boundingbox.map(Number);
  // A ZIP's box can be tiny — widen to ~10 km so nearby offices count.
  if (loc.zip && !loc.city && n - s < 0.15) {
    const lat = Number(hit.lat), lon = Number(hit.lon);
    s = lat - 0.09; n = lat + 0.09; w = lon - 0.11; e = lon + 0.11;
  }
  return { s, w, n, e };
}

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

async function searchOsm(loc, log) {
  const box = await geocode(loc);
  if (!box) { log('OpenStreetMap: could not find that place'); return []; }
  const q = `[out:json][timeout:25];nwr["office"="lawyer"](${box.s},${box.w},${box.n},${box.e});out tags center 2000;`;
  for (const ep of OVERPASS) {
    try {
      log(`OpenStreetMap: asking ${new URL(ep).hostname}`);
      const { status, text } = await getText(ep, {
        ua: BOT_UA, method: 'POST', timeout: 30000, maxBytes: 20_000_000,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: 'data=' + encodeURIComponent(q),
      });
      if (!text.trimStart().startsWith('{')) {
        log(`OpenStreetMap: ${new URL(ep).hostname} said HTTP ${status}${status === 429 ? ' (too many requests — try again in a few minutes)' : ''}: ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)}`);
        continue;
      }
      const els = JSON.parse(text).elements || [];
      log(`OpenStreetMap: ${els.length} law offices mapped in this area`);
      return els.map(e => {
        const t = e.tags || {};
        const site = t.website || t['contact:website'] || t.url || '';
        return {
          source: 'OpenStreetMap',
          name: t.name || '',
          website: site && !/^https?:/i.test(site) ? `https://${site}` : site,
          phone: t.phone || t['contact:phone'] || '',
          email: t.email || t['contact:email'] || '',
          street: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '),
          city: t['addr:city'] || '', state: t['addr:state'] || '', zip: t['addr:postcode'] || '',
        };
      }).filter(x => x.name || x.website);
    } catch (e) { log(`OpenStreetMap: ${new URL(ep).hostname} did not answer (${e.name === 'TimeoutError' ? 'timed out' : e.message})`); }
  }
  log('OpenStreetMap: map servers busy, skipped');
  return [];
}

// ── Web search ───────────────────────────────────────────────────────────────
function decodeBing(href) {
  const m = href.match(/[?&]u=a1([^&]+)/);
  if (!m) return href;
  try { return Buffer.from(m[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(); } catch { return href; }
}

async function searchDuckDuckGo(query) {
  const { status, text } = await getText(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
  if (status !== 200 || /anomaly|captcha/i.test(text.slice(0, 5000))) throw new Error('blocked');
  return [...text.matchAll(/class="result__a"[^>]*href="([^"]+)"/g)].map(m => {
    const u = m[1].replace(/&amp;/g, '&');
    const d = u.match(/uddg=([^&]+)/);
    return d ? decodeURIComponent(d[1]) : u;
  }).filter(u => !u.includes('duckduckgo.com/y.js')); // ads
}

async function searchBing(query) {
  const { status, text } = await getText(`https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=en-US&cc=US&count=30`);
  if (status !== 200) throw new Error('blocked');
  return [...text.matchAll(/<h2[^>]*><a[^>]+href="([^"]+)"/g)].map(m => decodeBing(m[1].replace(/&amp;/g, '&')));
}

// Engines rotate: DuckDuckGo first, Bing when DuckDuckGo refuses or comes back empty.
async function webSearch(query) {
  for (const engine of [searchDuckDuckGo, searchBing]) {
    try {
      const links = await engine(query);
      if (links.length) return links;
    } catch { /* next engine */ }
  }
  return [];
}

const originOf = u => { try { const x = new URL(u); return `${x.protocol}//${x.hostname.replace(/^www\./, '')}`; } catch { return null; } };
const hostOf   = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };

// ── Firm website ─────────────────────────────────────────────────────────────
const JUNK_EMAIL = /\.(png|jpe?g|gif|svg|webp)$|example\.|sentry|wixpress|godaddy|domain\.com|email\.com|yourname|user@|name@|test@|noreply|no-reply|@2x/i;

function extractFromHtml(html) {
  const out = { names: [], phones: [], emails: [], address: null };
  // Structured data first — the most reliable name/phone/address.
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (o) => {
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o)) return o.forEach(walk);
        const type = [].concat(o['@type'] || []).join(' ');
        if (/LegalService|Attorney|LocalBusiness|Organization|ProfessionalService|LawFirm/i.test(type)) {
          if (o.name) out.names.push(String(o.name));
          if (o.telephone) out.phones.push(String(o.telephone));
          if (o.email) out.emails.push(String(o.email).replace(/^mailto:/i, ''));
          const a = [].concat(o.address || [])[0];
          if (a && typeof a === 'object' && !out.address) {
            out.address = { street: a.streetAddress || '', city: a.addressLocality || '', state: a.addressRegion || '', zip: a.postalCode || '' };
          }
        }
        Object.values(o).forEach(walk);
      };
      walk(JSON.parse(m[1].trim()));
    } catch { /* bad JSON-LD */ }
  }
  const og = html.match(/property=["']og:site_name["'][^>]*content=["']([^"']+)/i);
  if (og) out.names.push(og[1]);
  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (title) out.names.push(title[1].split(/\s[|–—-]\s/)[0]);
  for (const m of html.matchAll(/href=["']tel:([^"']+)/gi)) out.phones.push(decodeURIComponent(m[1]));
  for (const m of html.matchAll(/href=["']mailto:([^"'?]+)/gi)) out.emails.push(decodeURIComponent(m[1]));
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
  for (const m of text.matchAll(/(?:\+?1[\s.-]?)?\(?\b([2-9]\d{2})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})\b/g)) out.phones.push(`(${m[1]}) ${m[2]}-${m[3]}`);
  for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) out.emails.push(m[0]);
  if (!out.address) {
    const a = text.match(/(\d{1,6}\s[A-Za-z0-9 .#'-]{3,60}?(?:,?\s*(?:Suite|Ste\.?|Unit|#)\s*[\w-]+)?),\s*([A-Za-z .'-]{2,40}),\s*([A-Z]{2})\s+(\d{5})(?:-\d{4})?/);
    if (a) out.address = { street: a[1].trim(), city: a[2].trim(), state: a[3], zip: a[4] };
  }
  return out;
}

function cleanPhone(p) {
  const d = String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : '';
}

async function inspectSite(homeUrl) {
  const home = await getText(homeUrl, { timeout: 12000 });
  if (home.status >= 400) throw new Error(`HTTP ${home.status}`);
  const pages = [home.text];
  // Contact page: usually where the email and address live.
  const contact = [...home.text.matchAll(/href=["']([^"'#]*contact[^"'#]*)["']/gi)].map(m => m[1])[0];
  if (contact) {
    try { pages.push((await getText(new URL(contact, home.url).href, { timeout: 10000 })).text); } catch { /* skip */ }
  }
  const all = pages.join('\n');
  const found = COMPETITOR_SIGNS.find(sig => sig.re.test(all));
  const x = extractFromHtml(all);
  const host = hostOf(home.url);
  const emails = [...new Set(x.emails.map(e => e.trim().toLowerCase()))].filter(e => !JUNK_EMAIL.test(e) && e.length < 80);
  emails.sort((a, b) => (b.endsWith('@' + host) ? 1 : 0) - (a.endsWith('@' + host) ? 1 : 0));
  return {
    name: (x.names.find(n => n && n.length < 90) || '').replace(/&amp;/g, '&').trim(),
    phone: x.phones.map(cleanPhone).find(Boolean) || '',
    email: emails[0] || '',
    address: x.address,
    skip_reason: found ? found.reason : null,
  };
}

// ── The job ──────────────────────────────────────────────────────────────────
// Runs in the background. `save(firm)` upserts one firm; `log(msg)` records
// progress. Returns totals. `shouldStop()` lets the owner cancel a run.
export async function runProspectCrawl({ location, practices, maxSites = 250, save, log, shouldStop, progress }) {
  const loc = describeLocation(location);
  if (!loc.search) throw new Error('Enter a city, state, or ZIP code.');
  const terms = [...GENERIC_TERMS, ...practices.filter(p => PRACTICE_AREAS.includes(p)).map(p => `${p} lawyer`)];
  const candidates = new Map(); // host -> { website, practices:Set, seed }
  const add = (url, practice, source, seed = {}) => {
    const origin = originOf(url);
    const host = hostOf(url);
    if (!origin || !host || skipDomain(host)) return;
    const c = candidates.get(host) || { website: origin, practices: new Set(), sources: new Set(), seed: {} };
    if (practice) c.practices.add(practice);
    c.sources.add(source);
    c.seed = { ...seed, ...c.seed };
    candidates.set(host, c);
  };

  // 1) OpenStreetMap runs alongside the web searches below, so a slow map
  //    server never holds the whole crawl up.
  const osmPromise = searchOsm(loc, log).catch(e => { log(`OpenStreetMap error: ${e.message}`); return []; });

  // 2) Web search, one term at a time, politely spaced.
  let searched = 0, emptySearches = 0;
  for (const term of terms) {
    if (shouldStop()) break;
    const links = await webSearch(`${term} ${loc.search}`);
    searched++;
    if (!links.length) emptySearches++;
    for (const l of links) add(l, term.replace(/ lawyer$/, ''), 'Web search');
    progress({ phase: 'searching', searched, total_searches: terms.length, candidates: candidates.size });
    await sleep(2500 + Math.random() * 2000);
  }
  log(`Web search: ${searched} searches (${emptySearches} came back empty), ${candidates.size} firm websites so far`);

  const osm = await osmPromise;
  for (const o of osm) {
    if (o.website) add(o.website, null, 'OpenStreetMap', o);
    else if (o.phone) await save({ // mapped office with a phone but no website
      domain: `osm:${o.name}:${cleanPhone(o.phone)}`.toLowerCase().slice(0, 200), website: '', firm_name: o.name,
      phone: cleanPhone(o.phone), email: o.email || '', street: o.street, city: o.city || loc.city, state: o.state || loc.stateCode,
      zip: o.zip, practices: [], sources: ['OpenStreetMap'], status: 'qualified', skip_reason: null, location: loc.label,
    });
  }

  log(`${candidates.size} firm websites to check`);

  // 3) Visit each firm's site, four at a time.
  const list = [...candidates.entries()].slice(0, maxSites);
  let checked = 0, qualified = 0, skipped = 0, failed = 0;
  for (let i = 0; i < list.length; i += 4) {
    if (shouldStop()) break;
    await Promise.all(list.slice(i, i + 4).map(async ([host, c]) => {
      try {
        const info = await inspectSite(c.website);
        const a = info.address || {};
        const phone = info.phone || cleanPhone(c.seed.phone);
        const email = info.email || c.seed.email || '';
        const status = info.skip_reason ? 'skipped' : (phone || email) ? 'qualified' : 'no_contact';
        if (status === 'qualified') qualified++; else if (status === 'skipped') skipped++;
        await save({
          domain: host, website: c.website, firm_name: info.name || c.seed.name || host,
          phone, email,
          street: a.street || c.seed.street || '', city: a.city || c.seed.city || loc.city,
          state: a.state || c.seed.state || loc.stateCode, zip: a.zip || c.seed.zip || '',
          practices: [...c.practices], sources: [...c.sources],
          status, skip_reason: info.skip_reason, location: loc.label,
        });
      } catch { failed++; }
      checked++;
    }));
    progress({ phase: 'checking sites', checked, total_sites: list.length, qualified, skipped, failed });
    await sleep(500);
  }
  return { searched, candidates: candidates.size, checked, qualified, skipped, failed, osm: osm.length };
}
