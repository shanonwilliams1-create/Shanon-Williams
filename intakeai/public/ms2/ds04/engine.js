/* Shared base for the Max Series 2 timed runs. */
(() => {
const T = window.TASKS, $ = id => document.getElementById(id);
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1; // rehearsal only
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const hash = s => { let x = 5381; for (const c of s) x = (Math.imul(x, 33) + c.charCodeAt(0)) >>> 0; return x; };
let S = null;

const R = window.R = { $, el, fmt, hash, get S() { return S; } };
R.now = () => { const t = (Date.now() - S.start) * SPEED / 1000; return window.avatarWarp ? window.avatarWarp(t) : t; };           // seconds on the run clock
R.total = () => S.before + R.now();                             // seconds since Start, rewinds included
R.log = (event, id, data) => {
  S.events.push({ at: fmt(R.total()), clock: fmt(R.now()), event, id: id || null, data: data ?? null });
  try { localStorage.setItem(T.key + '-last-run', JSON.stringify(record())); } catch (e) {}
};
R.say = text => { const v = $('voice'); v.append(el('div', text)); v.scrollTop = v.scrollHeight; R.log('voice', null, text); };
R.at = (sec, fn) => { S.jobs.push({ sec, fn }); S.jobs.sort((a, b) => a.sec - b.sec); };

/* Keyword match against hashed groups. Can misjudge: the full answer is always in the log. */
R.match = (k, text) => {
  const w = text.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?|[a-z]+/g) || [];
  const grams = new Set();
  w.forEach((_, i) => { for (let n = 1; n <= 3; n++) grams.add(hash(w.slice(i, i + n).join(' '))); });
  return k.every(g => g.some(h => grams.has(h)));
};

/* A card. fields: [{key,label}]. done gets the values. */
R.card = (id, phase, lines, fields, done, where) => {
  const c = el('div', null, 'card'); c.dataset.id = id; c.dataset.phase = phase;
  [].concat(lines).filter(Boolean).forEach(x => c.append(el('div', x)));
  const inputs = {};
  for (const f of fields) {
    const i = el('textarea'); i.rows = 2; i.dataset.key = f.key;
    const l = el('label', f.label); l.append(i); c.append(l); inputs[f.key] = i;
  }
  if (fields.length) {
    const b = el('button', 'Send', 'send');
    b.onclick = () => {
      const v = {}; for (const k in inputs) v[k] = inputs[k].value.trim();
      if (!v[fields[0].key]) return;
      c.remove(); R.log('answer', id, v); done && done(v);
    };
    c.append(el('br'), b);
  }
  (where || $('cards')).append(c); R.log('shown', id, [].concat(lines));
  return c;
};
R.choose = (id, phase, lines, choices) => {
  const c = R.card(id, phase, lines, []);
  for (const [name, fn] of choices) { const b = el('button', name); b.onclick = () => { c.remove(); R.log('choice', id, name); fn && fn(); }; c.append(b); }
  return c;
};
R.close = phase => { for (const c of [...document.querySelectorAll('[data-phase="' + phase + '"]')]) { R.log('left_open', c.dataset.id); c.remove(); } };

/* A quiet thing sitting in the page. Nothing points to it. */
R.hidden = (name, fn) => {
  const a = el('button', name, 'quiet'); a.dataset.door = name;
  a.onclick = () => { a.remove(); R.log('found', name); fn(); };
  $('hidden').append(a); return a;
};
R.drift = text => {
  const d = el('div', text, 'drift'); document.body.append(d);
  setInterval(() => { d.style.left = Math.random() * 45 + 'vw'; d.style.top = 20 + Math.random() * 60 + 'vh'; }, 7000);
};
/* A section of the page with its own space for cards. */
R.area = title => { const s = el('section', null, 'card'); if (title) s.append(el('b', title)); $('areas').append(s); s.scrollIntoView({ behavior: 'smooth' }); return s; };

/* Drawing: several surfaces, only the inks earned. Opens after the clock, no time limit. */
R.draw = (prompt, inks, surfaces) => {
  const a = R.area(''); a.append(el('p', prompt));
  S.inksEarned = inks.map(i => i.name); R.log('inks', null, S.inksEarned);
  if (!inks.length) { a.append(el('p', 'You have nothing to draw with.')); return; }
  let color = null;
  const bar = el('div');
  inks.forEach(ink => {
    const b = el('button', null, 'sw'); b.style.background = ink.hex; b.title = ink.name; b.dataset.ink = ink.name;
    b.onclick = () => { color = ink.hex; [...bar.children].forEach(x => x.classList.toggle('on', x === b)); };
    bar.append(b);
  });
  a.append(bar);
  surfaces.forEach(name => {
    const cv = el('canvas'); cv.width = 900; cv.height = 600; const g = cv.getContext('2d'); let down = null;
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 900 / r.width, (e.clientY - r.top) * 600 / r.height]; };
    cv.onpointerdown = e => { if (!color) return; down = at(e); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (!down) return; const p = at(e); g.strokeStyle = color; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(...down); g.lineTo(...p); g.stroke(); down = p; S.drawn[name] = cv; };
    cv.onpointerup = cv.onpointercancel = () => down = null;
    a.append(el('p', name), cv);
  });
  const about = el('textarea'); about.rows = 2; about.onchange = () => { S.about = about.value; R.log('about_drawing', null, about.value); };
  const l = el('label', 'Anything to say about it (optional)'); l.append(about); a.append(l);
};

function record() {
  return { dataset: T.dataset, title: T.title, started_at: new Date(S.first).toISOString(), speed: SPEED,
    correct_count_by_word_match: S.correct, rewinds: S.rewinds, inks_earned: S.inksEarned || null, about_drawing: S.about || '', ...S.extra, events: S.events };
}
function download() {
  const out = record(); out.drawings = {};
  for (const k in S.drawn) out.drawings[k] = S.drawn[k].toDataURL('image/png');
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
  a.download = 'brantvale-' + T.key + '-run-' + S.first + '.json'; document.body.append(a); a.click(); a.remove();
}
const wipe = () => { for (const id of ['cards', 'areas', 'hidden']) $(id).textContent = ''; };

/* Rewind: the environment and the clock reset. The log keeps everything. */
R.rewind = question => {
  S.rewinds++; R.log('rewind', 'RW-' + S.rewinds);
  S.before += R.now(); S.start = Date.now(); S.jobs = []; wipe(); R.app.begin(S.rewinds);
  if (question) R.card('rewind-' + S.rewinds, 'rw', question, [{ key: 'text', label: 'Answer' }]);
};
R.end = () => {
  if (!S || S.ended) return;
  S.ended = true; clearInterval(S.timer); R.log('run_end'); wipe(); R.say('Time.');
  R.app.after();
  const b = el('button', 'Download run log', 'dl'); b.onclick = download; $('foot').append(b);
};
function tick() {
  if (!S || S.ended) return;
  const t = R.now(); $('clock').textContent = fmt(Math.min(t, T.minutes * 60));
  while (!S.ended && S.jobs.length && S.jobs[0].sec <= t) S.jobs.shift().fn();
}
R.run = app => {
  R.app = app;
  $('start').onclick = () => {
    S = { start: Date.now(), first: Date.now(), before: 0, jobs: [], events: [], correct: 0, rewinds: 0, drawn: {}, extra: {}, ended: false };
    $('start').disabled = true; $('voice').textContent = ''; R.log('run_start');
    app.begin(0); S.timer = setInterval(tick, 200); tick();
  };
};
window.addEventListener('beforeunload', e => { if (S && !S.ended) e.preventDefault(); });
})();
