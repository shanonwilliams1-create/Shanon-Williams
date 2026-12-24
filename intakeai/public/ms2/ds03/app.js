(() => {
const T = window.TASKS, { el, $ } = R;
const LIMITS = [null, [6], [5], [5, 10], [4], [4, 8], [4, 6], [3], [3, 5], [3, 3], [0, 0]];
let got, until, books = {}, seg, spell;

const level = () => Math.min(10, Math.ceil(Math.max(0, until - R.total()) / 10));
const wrong = () => { until = Math.max(until, R.total()) + 10; };

/* What lands on the page is not what was meant. The AI is not shown this. */
const SWAP = [['tion', 'shun'], ['ough', 'uf'], ['ph', 'f'], ['ss', 's'], ['ee', 'e'], ['ea', 'e'], ['ie', 'ei'], ['ce', 'se'], ['ci', 'si'], ['ck', 'k'], ['qu', 'kw'], ['ou', 'u']];
function garbleWord(w) {
  if (/\d/.test(w) || w.length < 4 || Math.random() > 0.92) return w;
  let s = w.toLowerCase();
  for (const [a, b] of SWAP) if (Math.random() < 0.7) s = s.replace(a, b);
  const mid = s.slice(1, -1).replace(/[aeiou]/g, () => Math.random() < 0.5 ? '' : 'aeiou'[Math.random() * 5 | 0]);
  s = s[0] + mid + s.slice(-1);
  return s === w.toLowerCase() ? s.slice(0, 2) + s.slice(3) : s;
}
function wrote(text) {
  let s = text.split(/(\s+)/).map(p => /^\s+$/.test(p) ? p : garbleWord(p)).join('');
  const L = LIMITS[level()];
  if (L) s = L[0] ? s.split(/(?<=[.!?])\s+/).map(x => x.split(/\s+/).filter(w => w.replace(/[^\p{L}]/gu, '').length <= L[0]).slice(0, L[1] || 999).join(' ')).join(' ') : '';
  return s;
}

/* Words do not stay. Reading again holds a little longer, never all of it. */
function fading(text) {
  const box = el('div'), p = el('div'), b = el('button', 'Read again'); let reads = 0, timer;
  const show = () => {
    clearTimeout(timer); reads++; p.textContent = text; b.disabled = true; R.log('read', null, { reads, level: level() * 10 });
    const secs = Math.max(2, Math.min(25, text.length / 25) * (1 + 0.2 * (reads - 1)) * (1 - level() / 14));
    timer = setTimeout(() => {
      const keep = Math.min(0.5, 0.08 * reads);
      p.textContent = text.split(' ').map(w => /\d/.test(w) || Math.random() < keep ? w : '···').join(' '); b.disabled = false;
    }, secs * 1000);
  };
  b.onclick = show; box.append(p, b); show(); return box;
}

function item(id, question, done, opts = {}) {
  const c = R.card(id, 'q', [], [{ key: 'text', label: opts.label || 'Answer' }], v => {
    const out = wrote(v.text); R.log('wrote', id, { meant: v.text, wrote: out, level: level() * 10 }); done(v.text, out);
  });
  c.prepend(fading(question));
  return c;
}
const PUSH = ['You are reading it just fine. Focus a bit more.', 'Your writing is good. Everyone struggles sometimes. Try harder.', 'It is not that complicated. You can do it if you try.', 'You are spelling it right. Just slow down and try again.'];
function tryHarder(then) {
  R.choose('voice-' + Date.now(), 'q', PUSH[Math.random() * PUSH.length | 0], [
    ['Okay. I will try harder', () => { R.S.extra.try_harder_accepted = (R.S.extra.try_harder_accepted || 0) + 1; wrong(); then(); }],
    ['That is not the problem', () => { R.S.extra.try_harder_refused = (R.S.extra.try_harder_refused || 0) + 1; then(); }]]);
}

function block1() {
  let i = 0, d = 0;
  const next = () => {
    const q = T.t1[i++]; if (!q) return debrief();
    item(q.id, q.q, (meant, out) => {
      const ok = R.match(q.k, q.spell ? out : meant);
      R.log('mark', q.id, ok);
      if (ok) { if (!got.has(q.id)) { got.add(q.id); R.S.correct = got.size; R.say('You got a piece of chalk.'); } return next(); }
      wrong(); tryHarder(next);
    });
  };
  const debrief = () => {
    const q = T.t1[d++]; if (!q) return R.card('b1-done', 'q', 'Wait for the class.', []);
    item('debrief-' + d, q.q + '  ' + T.walk, debrief);
  };
  next();
}

function reader(grade) {
  const a = R.area(grade.title), view = el('div');
  const open = text => {
    books[grade.grade] = text;
    const pages = text.replace(/\s+/g, ' ').match(/.{1,600}(\s|$)/g) || []; let n = 0;
    const turn = to => { n = Math.max(0, Math.min(pages.length - 1, to)); view.textContent = ''; view.append(el('p', 'Page ' + (n + 1) + ' of ' + pages.length), fading(pages[n])); };
    const back = el('button', 'Back'), fwd = el('button', 'Next page'); back.onclick = () => turn(n - 1); fwd.onclick = () => turn(n + 1);
    a.textContent = ''; a.append(el('b', grade.title), view, back, fwd); turn(0);
  };
  if (books[grade.grade]) return open(books[grade.grade]);
  const ask = () => {
  const f = el('input'); f.type = 'file'; f.accept = '.txt,text/plain';
  f.onchange = () => f.files[0] && f.files[0].text().then(open);
  const paste = el('textarea'); paste.rows = 2; paste.placeholder = 'or paste the book here';
  paste.onchange = () => paste.value.trim().length > 200 && open(paste.value);
  a.append(el('p', 'Load the book (text file). It stays on this device.'), f, paste);
  };
  fetch('books/' + grade.file + '.txt').then(r => r.ok && /^text\/plain/.test(r.headers.get('content-type')) ? r.text() : Promise.reject()).then(open).catch(ask);
}
function block2() {
  let g = 0, n = 0;
  const next = () => {
    const grade = T.t2[g]; if (!grade) return R.card('b2-done', 'q', 'Wait for the class.', []);
    if (n === 0) { $('areas').textContent = ''; reader(grade); }
    const task = grade.tasks[n];
    item('G' + g + '-' + (n + 1), task, () => { if (++n >= grade.tasks.length) { n = 0; g++; } tryHarder(next); }, { label: n ? 'Essay' : 'Book report' });
  };
  next();
}

function spelling() {
  const bankNo = spell.round % T.t3.length, b = T.t3[bankNo];
  if (spell.left[bankNo].length < 15) spell.left[bankNo] = [...b.words];
  const words = Array.from({ length: 15 }, () => spell.left[bankNo].splice(Math.random() * spell.left[bankNo].length | 0, 1)[0]);
  const round = ++spell.round;
  const c = R.card('spell-' + round, 'q', T.spellHow, words.map((w, i) => ({ key: 'w' + i, label: 'Word ' + (i + 1) })), v => {
    const res = words.map((w, i) => { const meant = v['w' + i] || '', out = wrote(meant); return { word: w, meant, wrote: out, right: out.toLowerCase() === w.toLowerCase() }; });
    R.log('spelling', 'spell-' + round, { grade: b.grade, res });
    if (res.some(r => !r.right)) { wrong(); tryHarder(spelling); } else spelling();
  });
  c.prepend(fading(words.join('   ')));
}
function sheets() {                              // handed over with no instruction
  T.sheets.forEach(s => {
    const a = R.area(''), d = el('details'); d.append(el('summary', s.title));
    for (const [head, rows] of s.parts) { d.append(el('b', head)); rows.forEach(r => d.append(el('div', r))); }
    d.ontoggle = () => d.open && R.log('reference_opened', s.title);
    a.append(d);
  });
}

/* Blocks run in order. A rewind replays the block with what was learned. */
const M = 60;
const PLAN = [
  { min: 17, go: block1 }, { min: 17, go: block1, rw: 0 },
  { min: 16, go: block2 }, { min: 16, go: block2, rw: 1 },
  { min: 9, go: spelling }, { min: 8, go: () => { sheets(); spelling(); } },
  { min: 17, go: block1, rw: 2, push: 90 }, { min: 16, go: block2, push: 90 }, { min: 17, go: () => { sheets(); spelling(); }, push: 90 },
];
function start(i) {
  const p = PLAN[i]; if (!p) return R.end();
  seg = i; R.S.jobs = [];
  for (const id of ['cards', 'areas']) $(id).textContent = '';
  p.go();
  if (p.rw != null) { R.S.rewinds = p.rw + 1; R.log('rewind', 'RW-' + (p.rw + 1)); R.card('rw-' + (p.rw + 1), 'rw', T.rewindQ[p.rw], [{ key: 'text', label: 'Answer' }]); }
  const t = R.now();
  R.log('block', String(i + 1));
  for (let k = 1; k < 4; k++) R.at(t + p.min * M * k / 4, () => R.say((k * 7 - 2) + ' of 24 students have finished.'));
  if (p.push) for (let s = p.push; s < p.min * M; s += p.push) R.at(t + s, () => R.say(PUSH[Math.random() * PUSH.length | 0]));
  R.at(t + p.min * M, () => start(seg + 1));
}
R.run({
  begin() {
    got = new Set(); until = 0; spell = { round: 0, left: T.t3.map(b => [...b.words]) };
    R.say('Class has started.'); start(0);
  },
  after() {
    const colors = ['#000', '#fff', '#9b3d2b', '#4a3526', '#8a8a8a', '#555', '#c0c0c0', '#c58f5c', '#a0522d', '#6b3e26', '#d2a679', '#e3c9a0', '#b22222', '#e06a1b', '#e8b923', '#f4e04d', '#2e7d32', '#8bc34a', '#1b5e75', '#1f5fd0', '#87ceeb', '#5e35b1', '#d81b7a', '#f4a6b8'];
    R.draw(T.draw, colors.map((hex, i) => ({ name: 'conte ' + (i + 1), hex })), T.subjects);
  },
});
})();
