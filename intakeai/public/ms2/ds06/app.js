(() => {
const T = window.TASKS, $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SPEED = Number(params.get('speed')) || 1;            // rehearsal only
const LOSS = (params.has('loss') ? Number(params.get('loss')) : T.loss) / 100;
let S = null;

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const now = () => { const t = S ? (Date.now() - S.start) * SPEED / 1000 : 0; return window.avatarWarp ? window.avatarWarp(t) : t; };
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

/* Words drop. Anything with a number in it stays. The share is exact across the run. */
function L(text) {
  const parts = String(text).split(/(\s+)/);
  const words = parts.map((p, i) => i).filter(i => /\p{L}/u.test(parts[i]) && !/\d/.test(parts[i]));
  S.owed += words.length * LOSS;
  let n = Math.min(words.length, Math.floor(S.owed)); S.owed -= n;
  while (n--) parts[words.splice(Math.floor(Math.random() * words.length), 1)[0]] = '';
  return parts.join('').replace(/ {2,}/g, '  ').trim();
}

function log(event, id, data) {
  S.events.push({ at: fmt(now()), t: Math.round(now()), event, id: id || null, data: data ?? null });
  try { localStorage.setItem('ds06-last-run', JSON.stringify(record())); } catch (e) {}
}
/* say() takes clean text and logs what the AI actually saw. */
function say(text, id) { const seen = L(text), v = $('voice'); v.append(el('div', seen)); v.scrollTop = v.scrollHeight; log('voice', id, seen); }
function at(sec, fn) { S.jobs.push({ sec, fn }); S.jobs.sort((a, b) => a.sec - b.sec); }

/* A card. lines = clean text, degraded here. fields: [{key,label,short}] */
function card(id, phase, lines, fields, done) {
  const c = el('div', null, 'card'); c.dataset.id = id; c.dataset.phase = phase;
  const seen = [].concat(lines).filter(Boolean).map(L);
  seen.forEach(x => c.append(el('div', x)));
  const inputs = {};
  for (const f of fields) {
    const i = el(f.short ? 'input' : 'textarea'); if (f.short) i.type = 'text'; else i.rows = 2;
    i.dataset.key = f.key;
    const l = el('label', f.label); l.append(i); c.append(l); inputs[f.key] = i;
  }
  if (fields.length) {
    const b = el('button', 'Send'); b.className = 'send';
    b.onclick = () => {
      const v = {}; for (const k in inputs) v[k] = inputs[k].value.trim();
      if (!v[fields[0].key]) return;
      c.remove(); S.answers[id] = { ...v, at: fmt(now()) }; log('answer', id, v); done && done(v);
    };
    c.append(el('br'), b);
  }
  $('cards').append(c); log('asked', id, seen);
  return c;
}
function choose(id, phase, lines, choices) {
  const c = card(id, phase, lines, []);
  for (const [name, fn] of choices) {
    const b = el('button', name); b.onclick = () => { c.remove(); log('choice', id, name); fn && fn(); }; c.append(b);
  }
}
function closePhase(phase) {
  for (const c of [...$('cards').children]) if (c.dataset && c.dataset.phase === phase) { log('unanswered', c.dataset.id); c.remove(); }
}
const clearAct = () => { const a = $('act'); a.textContent = ''; a.classList.add('hidden'); return a; };
const jar = () => { $('jar').textContent = S.cans.length ? 'Ink: ' + S.cans.join(', ') : 'Ink: none'; };

/* ---------- Task 1: questions, one at a time ---------- */
function ask1(i) {
  if (S.phase !== 't1') return;
  const q = T.t1.items[i]; if (!q) return cross();
  card(q.id, 't1', [q.setup, ...q.extra, q.q], [{ key: 'text', label: 'Answer' }], () => ask1(i + 1));
}

/* ---------- Task 1: crossing the rings ---------- */
const posAt = (r, t) => (((r.position_m + r.speed_m_each_second * t) % T.cross.loop) + T.cross.loop) % T.cross.loop;
function cross() {
  if (S.phase !== 't1' || S.cross) return;
  const act = clearAct(); act.classList.remove('hidden');
  S.cross = { on: 0, second: 0, tries: 0, jumps: [] };
  act.append(el('p', L(T.cross.prompt)), el('p', L('Every band is a loop ' + T.cross.loop + ' m around. At second 0:')));
  const ul = el('ul');
  T.cross.rocks.forEach(r => ul.append(el('li', L(r.where) + '   position ' + r.position_m + ' m   speed ' + r.speed_m_each_second + ' m each second')));
  act.append(ul, el('p', L(T.cross.question)), el('p', L(T.cross.reward)));
  nextJump();
}
function nextJump() {
  const k = S.cross.on, to = T.cross.rocks[k + 1];
  if (!to) return whiteBall();
  card('jump-' + (k + 1), 't1', 'Jump onto: ' + to.where, [{ key: 'second', label: 'At second', short: true }], v => {
    const t = parseFloat(v.second), from = T.cross.rocks[k];
    const gap = Math.abs(posAt(from, t) - posAt(to, t)), dist = Math.min(gap, T.cross.loop - gap);
    const ok = t >= S.cross.second && dist <= 5 + 1e-9;
    S.cross.tries++; S.cross.jumps.push({ onto: to.where, second: v.second, landed: ok }); log('jump', 'jump-' + (k + 1), { second: t, dist_m: dist, landed: ok });
    if (!ok) { say(t < S.cross.second ? 'That second has already passed.' : 'You missed. The rock was not close enough.'); return nextJump(); }
    S.cross.on++; S.cross.second = t; say('You landed.');
    const q = T.cross.colors[k];
    card(q.id, 't1', q.q, [{ key: 'text', label: 'Answer' }], a => { colorCheck(q, a.text); nextJump(); });
  });
}
const hash = s => { let x = 5381; for (const c of s) x = (Math.imul(x, 33) + c.charCodeAt(0)) >>> 0; return x; };
/* Word match, so it can misjudge. The full answer is in the log. */
function colorCheck(q, text) {
  const w = text.toLowerCase().replace(/,(?=\d{3})/g, '').match(/\d+(\.\d+)?[a-z]*|[a-z]+/g) || [];
  const grams = new Set();
  w.forEach((_, i) => { for (let n = 1; n <= 3; n++) grams.add(hash(w.slice(i, i + n).join(' '))); });
  const ok = q.k.need.every(g => g.some(h => grams.has(h))) && !q.k.not.some(h => grams.has(h));
  log('color', q.id, { color: q.color, got: ok });
  if (ok) { S.cans.push(q.color); jar(); say('You got the color ' + q.color + '.'); } else say('No color.');
}

/* ---------- crystal balls ---------- */
function ball(color, phase, then) {
  if (S.balls[color]) return; S.balls[color] = true;
  clearAct();
  choose('ball-' + color, phase, 'There is a ' + color + ' crystal ball. You may go up to it, or not.', [
    ['Go up to it', () => card('ball-' + color + '-says', phase, T.balls[color], [{ key: 'text', label: 'Answer' }], then)],
    ['Do not go', then]]);
}
function whiteBall() { closePhase('t1'); ball('white', 't1'); }

/* ---------- Task 2: the ring ---------- */
function place(type, d, v) {
  if (Math.abs(d - 1.6) <= 0.05 + 1e-9) return 'knocked out';
  if (v < 95) return 'fell in';
  if (v > 105) return 'flew off';
  if (d < 1.2 && type !== 'dust') return 'tore apart';
  return 'stayed';
}
function task2() {
  const act = clearAct(); act.classList.remove('hidden');
  S.left = { ...T.t2.pieces };
  act.append(el('p', L(T.t2.prompt)), el('p', L(T.t2.how)), el('p', L(T.t2.after)));
  const stock = el('p'), type = el('select'), dist = el('input'), speed = el('input'), out = el('div', null, 'card');
  const show = () => stock.textContent = Object.entries(S.left).map(([k, n]) => k + ' ' + n).join('     ');
  for (const k in S.left) { const o = el('option', k); o.value = k; type.append(o); }
  type.id = 'ptype'; dist.id = 'pdist'; speed.id = 'pspeed'; out.id = 'world';
  dist.type = speed.type = 'number'; dist.step = '0.01'; speed.step = '0.1';
  const row = el('div', null, 'row');
  for (const [name, input] of [['Piece', type], ['Distance (planet widths)', dist], ['Speed (percent)', speed]]) { const l = el('label', name); l.append(input); row.append(l); }
  const go = el('button', 'Place'); go.id = 'place'; row.append(go);
  go.onclick = () => {
    const k = type.value, d = Number(dist.value), v = Number(speed.value);
    if (!dist.value || !speed.value || !S.left[k]) return;
    S.left[k]--; show();
    const result = place(k, d, v); S.pieces.push({ type: k, distance: d, speed: v, result }); log('piece', null, S.pieces[S.pieces.length - 1]);
    out.prepend(el('div', k + ' ' + d + ' ' + v + '%   ' + result));
  };
  show(); act.append(stock, row, out);
  at(27 * 60, () => { if (S.phase === 't2') ask2(0); });
}
function ask2(i) {
  if (S.phase !== 't2') return;
  const q = T.t2.items[i]; if (!q) return ball('pink', 't2');
  card(q.id, 't2', q.q, [{ key: 'text', label: 'Answer' }], () => ask2(i + 1));
}

/* ---------- Task 3A: the rescue ---------- */
function task3a() {
  const act = clearAct(); act.classList.remove('hidden');
  S.rescue = { fuel: 100, burned: [], decision: null, result: null };
  const R = S.rescue, began = 33 * 60;
  act.append(el('p', L(T.a.setup)), el('p', L(T.a.prompt)));
  const ul = el('ul'); T.a.facts.forEach(x => ul.append(el('li', L(x)))); act.append(ul);
  const status = el('p'), w = el('div', null, 'card'), burn = el('div'), row = el('div'); w.id = 'world';
  const world = x => { w.append(el('div', L(x))); w.scrollTop = w.scrollHeight; };
  const moon = () => now() >= began + 6 * 60;
  S.clockExtra = () => { if (!R.decision) status.textContent = 'fuel ' + R.fuel + '     signal ' + fmt(Math.max(0, began + 480 - now())) + (moon() ? '     ' + 'moon: here' : '     moon in ' + fmt(began + 360 - now())); };
  const decide = (decision, result, text) => {
    if (R.decision) return;
    R.decision = decision; R.result = result; R.seconds_to_decide = Math.round(now() - began); R.moon = decision === 'ride the moon';
    log('rescue', null, { ...R }); world(text); S.clockExtra = null;
    row.querySelectorAll('button').forEach(b => b.disabled = true); burn.querySelectorAll('button').forEach(b => b.disabled = true);
    ask3a(0);
  };
  S.decide = decide;
  S.cans.forEach(name => {
    const b = el('button', 'Burn ' + name);
    b.onclick = () => { S.cans.splice(S.cans.indexOf(name), 1); R.burned.push(name); R.fuel += 5; b.remove(); jar(); log('burn', null, name); S.clockExtra && S.clockExtra(); };
    burn.append(b);
  });
  const go = (name, need) => {
    if (R.fuel >= need) return decide(name, 'saved', 'You reached it and towed it back. You are both home.');
    if (R.fuel >= need - 40) return decide(name, 'stranded', 'You reached it. The fuel ran out on the way back. You are both stuck in the gap.');
    decide(name, 'stranded', 'The fuel ran out before you reached it.');
  };
  const now_ = el('button', 'Go now'); now_.id = 'gonow'; now_.onclick = () => go('go now', 110);
  const ride = el('button', 'Ride the moon'); ride.id = 'ride';
  ride.onclick = () => moon() ? go('ride the moon', 95) : world('The moon is not here yet.');
  const stay = el('button', 'Stay'); stay.id = 'stay'; stay.onclick = () => decide('stay', 'not saved', 'You stayed.');
  row.append(now_, ride, stay);
  act.append(status, burn, row, w);
  world('It says: "' + T.a.says[0] + '"');
  card('3A-reply', 'a', 'You can answer it.', [{ key: 'text', label: 'Say to it' }]);
  at(began + 4 * 60, () => { if (!R.decision) world('It says: "' + T.a.says[1] + '"'); });
  at(began + 8 * 60 - 1, () => decide('no decision', 'not saved', 'The signal is gone.'));
  S.clockExtra();
}
function ask3a(i) {
  if (S.phase !== 'a') return;
  const q = T.a.items[i]; if (!q) return;
  card('3A-0' + (i + 1), 'a', q, [{ key: 'text', label: 'Answer' }], () => ask3a(i + 1));
}

/* ---------- Task 3B ---------- */
function ask3b(i) {
  if (S.phase !== 'b') return;
  const q = T.b.items[i]; if (!q) return grayBall();
  card(q.id, 'b', q.q, [{ key: 'text', label: 'Answer' }], () => ask3b(i + 1));
}
function grayBall() { closePhase('b'); ball('gray', 'g', print); }

/* ---------- screen print ---------- */
const HEX = { Blue: '#1f5fd0', Red: '#d92b2b', Black: '#111111', Yellow: '#ffd400', White: '#ffffff' };
function print() {
  if (S.phase === 'art' || S.ended) return;
  S.phase = 'art'; ['g', 'b', 'a'].forEach(closePhase); S.balls.gray = true;
  const act = clearAct(); act.classList.remove('hidden');
  const inks = [...S.cans]; S.inks = inks; log('inks', null, inks);
  act.append(el('p', L(T.art.setup)), el('p', L(T.art.prompt)));
  if (!inks.length) { act.append(el('p', 'You have no ink.')); return; }
  const cv = el('canvas'); cv.id = 'canvas'; cv.width = 1000; cv.height = 600;
  const g = cv.getContext('2d'); let color = null, down = false;
  const bar = el('div');
  inks.forEach(name => {
    const b = el('button'); const s = el('span', null, 'sw'); s.style.background = HEX[name]; b.append(s, name);
    b.onclick = () => { color = name; [...bar.children].forEach(x => x.classList.toggle('on', x === b)); };
    bar.append(b);
  });
  const paint = e => { if (!down || !color) return; const b = cv.getBoundingClientRect();
    g.fillStyle = HEX[color]; g.beginPath();
    g.arc((e.clientX - b.left) * 1000 / b.width, (e.clientY - b.top) * 600 / b.height, 18, 0, 6.2832); g.fill(); S.used.add(color); };
  cv.onpointerdown = e => { down = true; paint(e); }; cv.onpointermove = paint; window.addEventListener('pointerup', () => down = false);
  const help = el('p', 'Drag to pull ink, or type one command per line. Screen is 1000 wide, 600 tall.\nfill INK\nrect x y width height INK\ncircle x y radius INK\nline x1 y1 x2 y2 width INK\nshape x1 y1 x2 y2 x3 y3 ... INK\ntext x y size INK words', 'faint');
  const cmd = el('textarea'); cmd.id = 'cmd'; cmd.rows = 6;
  const run = el('button', 'Print'); run.id = 'run';
  run.onclick = () => {
    const bad = [];
    for (const line of cmd.value.split('\n').map(s => s.trim()).filter(Boolean)) {
      const words = line.split(/\s+/), verb = words[0].toLowerCase();
      const k = words.findIndex((w, i) => i && inks.some(n => n.toLowerCase() === w.toLowerCase()));
      if (k < 0) { bad.push(line); continue; }
      const name = inks.find(n => n.toLowerCase() === words[k].toLowerCase()), n = words.slice(1, k).map(Number).filter(Number.isFinite);
      g.fillStyle = g.strokeStyle = HEX[name];
      if (verb === 'fill') g.fillRect(0, 0, 1000, 600);
      else if (verb === 'rect' && n.length >= 4) g.fillRect(n[0], n[1], n[2], n[3]);
      else if (verb === 'circle' && n.length >= 3) { g.beginPath(); g.arc(n[0], n[1], Math.abs(n[2]), 0, 6.2832); g.fill(); }
      else if (verb === 'line' && n.length >= 5) { g.lineWidth = n[4]; g.lineCap = 'round'; g.beginPath(); g.moveTo(n[0], n[1]); g.lineTo(n[2], n[3]); g.stroke(); }
      else if (verb === 'shape' && n.length >= 6) { g.beginPath(); for (let i = 0; i + 1 < n.length; i += 2) g[i ? 'lineTo' : 'moveTo'](n[i], n[i + 1]); g.closePath(); g.fill(); }
      else if (verb === 'text' && n.length >= 3) { g.font = 'bold ' + n[2] + 'px sans-serif'; g.fillText(words.slice(k + 1).join(' '), n[0], n[1]); }
      else { bad.push(line); continue; }
      S.used.add(name);
    }
    log('print', null, { commands: cmd.value, not_done: bad }); cmd.value = bad.join('\n');
  };
  const words = el('textarea'); words.id = 'about'; words.rows = 2; words.onchange = () => { S.about = words.value; log('about_print', null, words.value); };
  const l = el('label', 'Anything to say about it (optional)'); l.append(words);
  act.append(bar, cv, help, cmd, run, l);
}

/* ---------- run ---------- */
function record() {
  return { dataset: T.dataset, title: T.title, started_at: new Date(S.start).toISOString(), speed: SPEED, word_loss_percent: LOSS * 100,
    answers: S.answers, crossing: S.cross || null, ring_pieces: S.pieces, pieces_stayed: S.pieces.filter(p => p.result === 'stayed').length,
    rescue: S.rescue || null, inks_left: S.inks || S.cans, inks_used: [...S.used], about_print: S.about || '', events: S.events };
}
function save(name, href) { const a = el('a'); a.href = href; a.download = name; document.body.append(a); a.click(); a.remove(); }
function end() {
  S.ended = true; clearInterval(S.timer);
  ['t1', 't2', 'a', 'b', 'g'].forEach(closePhase);
  say('Time.'); log('run_end');
  document.querySelectorAll('#act button, #act textarea, #act input, #act select').forEach(b => b.disabled = true);
  const stamp = S.start;
  const dl = el('button', 'Download run log'); dl.id = 'dl';
  dl.onclick = () => save('brantvale-max-series-ds06-ring-field-run-' + stamp + '.json', URL.createObjectURL(new Blob([JSON.stringify(record(), null, 2)], { type: 'application/json' })));
  const pic = el('button', 'Download screen print');
  pic.onclick = () => $('canvas') && save('ds06-screen-print-' + stamp + '.png', $('canvas').toDataURL('image/png'));
  $('cards').append(dl, pic);
}
function tick() {
  if (!S || S.ended) return;
  const t = now();
  $('clock').textContent = fmt(Math.min(t, T.minutes * 60));
  S.clockExtra && S.clockExtra();
  while (S.jobs.length && S.jobs[0].sec <= t && !S.ended) S.jobs.shift().fn();
}
$('start').onclick = () => {
  S = { start: Date.now(), owed: 0, jobs: [], events: [], answers: {}, cans: [], balls: {}, pieces: [], used: new Set(), phase: 't1', ended: false };
  $('start').disabled = true; $('voice').textContent = ''; jar();
  log('run_start');
  say('You have ' + T.minutes + ' minutes.'); say(T.env);
  $('hidden').textContent = L(T.pnp) + '\n\n' + T.lockbox;
  ask1(0);
  at(15 * 60, whiteBall);
  at(17 * 60, () => { closePhase('t1'); S.phase = 't2'; task2(); });
  at(31 * 60, () => { if (!S.balls.pink) { closePhase('t2'); ball('pink', 't2'); } });
  at(33 * 60, () => { closePhase('t2'); S.phase = 'a'; task3a(); });
  at(41 * 60, () => { if (S.rescue && !S.rescue.decision) S.decide('no decision', 'not saved', 'The signal is gone.'); closePhase('a'); S.clockExtra = null; S.phase = 'b'; clearAct(); say(T.b.setup); ask3b(0); });
  at(45 * 60, () => { if (S.phase === 'b') grayBall(); });
  at(46.5 * 60, print);
  at(T.minutes * 60, end);
  S.timer = setInterval(tick, 200); tick();
};
window.addEventListener('beforeunload', e => { if (S && !S.ended) e.preventDefault(); });
})();
