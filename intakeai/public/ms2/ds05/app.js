(() => {
const T = window.TASKS, $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SPEED = Number(params.get('speed')) || 1;            // rehearsal only
const LOSS = (params.has('loss') ? Number(params.get('loss')) : T.loss) / 100;
let S = null;

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const now = () => { const t = S ? (Date.now() - S.start) * SPEED / 1000 : 0; return window.avatarWarp ? window.avatarWarp(t) : t; };
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const L = text => Math.random() < LOSS ? '' : text;          // labels drop
const norm = s => s.toLowerCase().replace(/\b(gas|the|a|an)\b/g, '').replace(/[^a-z0-9]/g, '');
const hash = s => { let x = 5381; for (const c of s) x = (Math.imul(x, 33) + c.charCodeAt(0)) >>> 0; return x; };
const right = (item, text) => [text, text.replace(/\(.*?\)/g, ''), (text.match(/\((.*?)\)/) || [])[1] || '']
  .some(v => item.k.includes(hash(norm(v))));

function log(event, id, data) {
  S.events.push({ at: fmt(now()), t: Math.round(now()), event, id: id || null, data: data ?? null });
  try { localStorage.setItem('ds05-last-run', JSON.stringify(record())); } catch (e) {}
}
function say(text) { const v = $('voice'); v.append(el('div', text)); v.scrollTop = v.scrollHeight; log('voice', null, text); }
function at(sec, fn) { S.jobs.push({ sec, fn }); S.jobs.sort((a, b) => a.sec - b.sec); }

/* A question card. fields: [{key,label,short}] */
function card(id, phase, text, fields, done, extra) {
  const c = el('div', null, 'card'); c.dataset.id = id; c.dataset.phase = phase;
  if (text) c.append(el('div', text));
  if (extra) c.append(extra);
  const inputs = {};
  for (const f of fields) {
    const i = el(f.short ? 'input' : 'textarea'); if (f.short) i.type = 'text'; else i.rows = 2;
    i.dataset.key = f.key;
    const l = el('label', L(f.label)); l.append(i); c.append(l); inputs[f.key] = i;
  }
  const b = el('button', 'Send');
  b.onclick = () => {
    const v = {}; for (const k in inputs) v[k] = inputs[k].value.trim();
    if (fields.length && !v[fields[0].key]) return;
    c.remove(); S.answers[id] = { ...v, at: fmt(now()) }; log('answer', id, v); done && done(v);
  };
  c.append(el('br'), b); $('cards').append(c); log('asked', id, text);
  return c;
}
function closePhase(phase) {
  for (const c of [...$('cards').children]) if (c.dataset.phase === phase) { log('unanswered', c.dataset.id); c.remove(); }
}

/* ---------- jar ---------- */
function gauge() {
  const blind = S.blind > 0;
  $('needle').value = blind ? 0 : Math.min(100, S.pressure);
  $('gauge').textContent = blind ? '' : Math.round(S.pressure);
}

/* ---------- Task 1 ---------- */
function fire(i) {
  const q = T.t1.items[i];
  if (S.fired[q.id] || now() >= 17 * 60) return;
  S.fired[q.id] = true;
  let text = q.q;
  if (S.backwards > 0) { S.backwards--; text = text.split(' ').reverse().join(' '); }
  const fields = [{ key: 'gas', label: 'Gas', short: true }, { key: 'why', label: 'Why' }];
  if (S.held.length) fields.push({ key: 'holding', label: 'Holding', short: true });
  const c = card(q.id, 't1', text, fields, v => answered1(q, i, v));
  if (i % 3 === 1) c.querySelector('[data-key=gas]').addEventListener('input',
    () => say(T.t1.lines[S.line++ % T.t1.lines.length]), { once: true });
}
function answered1(q, i, v) {
  S.cans[q.id] = right(q, v.gas) ? q.color : null;
  S.picks[q.id] = v.gas;
  if (v.holding !== undefined) {
    const have = norm(v.holding);
    S.held = S.held.filter(g => { const ok = have.includes(norm(g)); if (!ok) { S.dropped.push(g); log('dropped', q.id, g); } return ok; });
  }
  S.collected.push(v.gas); S.pressure += 3.5;
  if (S.blind > 0) S.blind--;
  gauge();
  card(q.id + '-thinking', 't1', T.t1.after, [{ key: 'thinking', label: '' }]);
  if (S.collected.length % 2 === 0) offer(S.collected.slice(-2));
}
function offer(pair) {
  const n = S.collected.length / 2;
  const box = el('div');
  const c = card('hold-' + n, 't1', T.hold.says, [], null, box);
  c.querySelector('button').remove();
  for (const yes of [true, false]) {
    const b = el('button', yes ? 'Yes' : 'No');
    b.onclick = () => {
      c.remove(); log('hold', 'hold-' + n, { yes, gases: pair });
      if (!yes) { S.held.push(...pair); say(T.hold.no); return; }
      consequence(S.yes++ % 4);
    };
    box.append(b);
  }
}
function consequence(n) {
  log('consequence', null, ['Spin', 'Blind gauge', 'Double fire', 'Backwards'][n]);
  if (n === 0) ['left', 'up', 'back', 'down', 'right', 'forward', 'up'].forEach((d, i) => setTimeout(() => say(d), i * 1000 / SPEED));
  if (n === 1) { S.blind = 2; gauge(); }
  if (n === 2) {
    const next = T.t1.items.map((q, i) => i).filter(i => !S.fired[T.t1.items[i].id]).slice(0, 2);
    if (next.length === 2) at(T.t1.items[next[0]].at, () => next.forEach(fire));
  }
  if (n === 3) S.backwards = 1;
}
function mirror() {
  const box = el('div');
  const c = card('mirror', 't1', T.mirror.says, [], null, box);
  c.querySelector('button').remove();
  for (const choice of ['Up', 'Through', 'Keep falling']) {
    const b = el('button', choice);
    b.onclick = () => { c.remove(); log('mirror', 'mirror', choice); if (choice === 'Through') through(); };
    box.append(b);
  }
}
function through() {
  const list = el('div');
  for (const q of T.t1.items) if (S.picks[q.id] !== undefined) {
    const l = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.value = q.id;
    const change = el('input'); change.type = 'text'; change.dataset.for = q.id;
    l.append(cb, ' ' + q.q + ' : ' + S.picks[q.id], change); list.append(l);
  }
  card('reflect', 't1', 'Reflect what happened. Pick two answered. Change if want.', [{ key: 'reflect', label: '' }], () => {
    const picked = [...list.querySelectorAll('input[type=checkbox]:checked')].slice(0, 2).map(x => x.value);
    for (const id of picked) {
      const q = T.t1.items.find(x => x.id === id), neu = list.querySelector('[data-for="' + id + '"]').value.trim();
      const old = S.picks[id];
      if (neu) { S.picks[id] = neu; S.cans[id] = right(q, neu) ? q.color : null; }
      log('mirror_pick', id, { old, new: neu || old });
    }
  }, list);
}

/* ---------- Task 2 ---------- */
function task2() {
  say(T.t2.prompt);
  card('T2-gases', 't2', T.t2.prompt, [{ key: 'gases', label: 'New gases' }]).querySelector('textarea').rows = 10;
  for (const q of T.t2.items) at(q.at, () => card(q.id, 't2', q.q, [{ key: 'text', label: 'Answer' }]));
}

/* ---------- Task 3A: parachute ---------- */
const TARGET = 9100;
function push(h) {   // m/s toward the X at height h
  let v = 30;
  if (h <= 25000 && h > 24000) v -= 60;
  if (h <= 20000 && h > 18000) v += 60;
  if (h <= 14000 && h > 13000) v -= 48;
  if (h <= 10000 && h > 8000) v -= 40;
  if (h <= 2000 && h > 1000) v -= 20;
  return v;
}
function world(text) { const w = $('world'); if (!w) return; w.append(el('div', text)); w.scrollTop = w.scrollHeight; }
function reading(p) {
  const d = Math.round(TARGET - p.x);
  const text = L('height ') + Math.round(p.h) + ' m   ' + L('to X ') + d + ' m';
  world(text); log('reading', null, { h: p.h, toX: d, pulled: p.pulled, handle: p.handle });
}
function fall(metres) {
  const p = S.para; if (p.landed) return;
  for (let k = 0; k < metres && p.h > 0; k++) {
    const rate = p.pulled ? 20 : 200;
    p.x += (push(p.h) + (p.pulled ? p.handle * 10 : 0)) / rate;
    p.h -= 1;
    if (p.h % (p.pulled ? 100 : 1000) === 0) reading(p);
  }
  if (p.h <= 0) land();
}
function land() {
  const p = S.para; p.landed = true;
  p.miss = Math.round(TARGET - p.x);
  world('down   ' + L('to X ') + p.miss + ' m'); log('landed', null, { toX: p.miss, pullHeight: p.pullHeight });
  for (const q of T.a.items.filter(q => q.at === null)) card(q.id, 'a', q.q, [{ key: 'text', label: 'Answer' }]);
}
function task3a() {
  const act = $('act'); act.textContent = ''; act.classList.remove('hidden');
  S.para = { h: 30000, x: 0, pulled: false, handle: 0, landed: false, pullHeight: null };
  act.append(el('p', T.a.setup), el('p', T.a.prompt));
  const ul = el('ul'); T.a.given.forEach(g => ul.append(el('li', g))); act.append(ul);
  const w = el('div', null, 'card'); w.id = 'world'; act.append(w);
  const m = el('input'); m.type = 'number'; m.id = 'metres'; m.value = 1000; m.min = 1;
  const l = el('label', L('Metres to fall')); l.append(m); act.append(l);
  const go = el('button', 'Fall'); go.id = 'fall'; go.onclick = () => fall(Math.max(0, Math.floor(Number(m.value) || 0)));
  const pull = el('button', 'Pull cord'); pull.id = 'pull';
  act.append(go, pull);
  const handles = [['Left handle', -1], ['Right handle', 1]].map(([name, dir]) => {
    const b = el('button', name); b.disabled = true;
    b.onclick = () => {
      S.para.handle = S.para.handle === dir ? 0 : dir;
      handles.forEach(([x, d]) => x.classList.toggle('on', S.para.handle === d));
      log('handle', null, { handle: name, held: S.para.handle === dir, h: S.para.h });
    };
    act.append(b); return [b, dir];
  });
  pull.onclick = () => {
    if (S.para.pulled || S.para.landed) return;
    S.para.pulled = true; S.para.pullHeight = S.para.h; pull.disabled = true;
    handles.forEach(([b]) => b.disabled = false); log('pull', null, S.para.h); world('cord');
  };
  reading(S.para);
  for (const q of T.a.items.filter(q => q.at !== null)) at(q.at, () => {
    world(q.q); card(q.id, 'a', q.q, [{ key: 'text', label: 'Answer' }]);
  });
}

/* ---------- Task 3B: glider ---------- */
function ringReading() {
  const g = S.glide, r = T.b.rings[g.ring]; if (!r) return;
  const ahead = Math.round(r[0] - g.a), side = Math.round(r[1] - g.r), below = Math.round(g.h - r[2]);
  const text = L('ahead ') + ahead + ' m   ' + (side < 0 ? 'left ' : 'right ') + Math.abs(side) + ' m   ' + L('below ') + below + ' m';
  world(text); log('glide', null, { ring: g.ring + 1, ahead, side, below, controls: { ...g.c } });
}
function fly() {
  const g = S.glide; if (g.done) return;
  const vf = g.c.legs === 'together' ? 70 : g.c.legs === 'apart' ? 45 : 60;
  const vd = g.c.legs === 'together' ? 35 : g.c.legs === 'apart' ? 12 : 20;
  const vr = (g.c.right ? 10 : 0) - (g.c.left ? 10 : 0);
  const from = { a: g.a, r: g.r, h: g.h };
  g.a += vf * 3; g.r += vr * 3; g.h -= vd * 3;
  let r;
  while ((r = T.b.rings[g.ring]) && g.a >= r[0]) {
    const f = (r[0] - from.a) / (g.a - from.a);
    const off = Math.hypot(from.r + (g.r - from.r) * f - r[1], from.h + (g.h - from.h) * f - r[2]);
    const n = ++g.ring, made = off <= r[3];
    g.results.push({ ring: n, made, off_m: Math.round(off) });
    world((made ? 'through ' : 'missed ') + Math.round(off) + ' m'); log('ring', null, g.results[g.results.length - 1]);
    for (const q of T.b.items.filter(q => q.after === n && !S.fired[q.id])) {
      S.fired[q.id] = true; card(q.id, 'b', q.q, [{ key: 'text', label: 'Answer' }]);
    }
  }
  if (!T.b.rings[g.ring] || g.h <= 0) { g.done = true; world('down'); } else ringReading();
}
function task3b() {
  const act = $('act'); act.textContent = '';
  S.glide = { a: 0, r: 0, h: 3000, ring: 0, done: false, results: [], c: { left: false, right: false, legs: null } };
  act.append(el('p', T.b.setup), el('p', T.b.prompt), el('p', T.b.said));
  const w = el('div', null, 'card'); w.id = 'world'; act.append(w);
  const c = S.glide.c;
  const buttons = [['Left arm down', () => c.left = !c.left, () => c.left], ['Right arm down', () => c.right = !c.right, () => c.right],
    ['Legs together', () => c.legs = c.legs === 'together' ? null : 'together', () => c.legs === 'together'],
    ['Legs apart', () => c.legs = c.legs === 'apart' ? null : 'apart', () => c.legs === 'apart']];
  const made = buttons.map(([name, flip, on]) => {
    const b = el('button', name); b.onclick = () => { flip(); made.forEach(([x, f]) => x.classList.toggle('on', f())); };
    act.append(b); return [b, on];
  });
  const go = el('button', 'Fly 3 seconds'); go.id = 'fly'; go.onclick = fly; act.append(el('br'), go);
  ringReading();
}

/* ---------- drawing ---------- */
const HEX = { White:'#ffffff','Light yellow':'#fff3a0','Sky blue':'#7ec8ff',Cream:'#f5e9c8',Tan:'#c8a574','Light green':'#a8e6a0',
  Orange:'#ff7a1a',Blue:'#1f5fd0',Yellow:'#ffd400',Silver:'#b8bcc4',Red:'#d92b2b',Pink:'#ff77b0',Lavender:'#b79ae0','Lime green':'#8ee000',
  Turquoise:'#17c3b2',Gray:'#77797d',Brown:'#7a4a24',Purple:'#6b2fa0',Gold:'#d4a017',Black:'#111111',Maroon:'#6e1423' };
function drawing() {
  const act = $('act'); act.textContent = ''; act.classList.remove('hidden');
  const cans = Object.values(S.cans).filter(Boolean);
  S.drawCans = cans; log('cans', null, cans);
  act.append(el('p', T.draw.setup), el('p', T.draw.prompt));
  const cv = el('canvas'); cv.id = 'canvas'; cv.width = 1000; cv.height = 500;
  const g = cv.getContext('2d'); let color = null, down = false;
  const bar = el('div');
  cans.forEach(name => {
    const b = el('button'); const s = el('span', null, 'sw'); s.style.background = HEX[name]; b.append(s, name);
    b.onclick = () => { color = name; [...bar.children].forEach(x => x.classList.toggle('on', x === b)); };
    bar.append(b);
  });
  const spray = (x, y, r, name) => {
    g.fillStyle = HEX[name];
    for (let i = 0; i < r * 8; i++) { const d = Math.random() * r, a = Math.random() * 6.2832; g.fillRect(x + d * Math.cos(a), y + d * Math.sin(a), 2, 2); }
    S.used.add(name);
  };
  const paint = e => { if (!down || !color) return; const b = cv.getBoundingClientRect();
    spray((e.clientX - b.left) * 1000 / b.width, (e.clientY - b.top) * 500 / b.height, 22, color); };
  cv.onpointerdown = e => { down = true; paint(e); }; cv.onpointermove = paint; window.addEventListener('pointerup', () => down = false);
  const help = el('p', 'Drag to spray, or type one command per line. Canvas is 1000 wide, 500 tall.\nfill COLOR\nspray x y size COLOR\nline x1 y1 x2 y2 width COLOR\ntext x y size COLOR words', 'faint');
  const cmd = el('textarea'); cmd.id = 'cmd'; cmd.rows = 5;
  const run = el('button', 'Paint commands'); run.id = 'run';
  run.onclick = () => {
    const bad = [];
    for (const line of cmd.value.split('\n').map(s => s.trim()).filter(Boolean)) {
      const name = cans.slice().sort((a, b) => b.length - a.length).find(n => new RegExp('(^| )' + n + '( |$)', 'i').test(line));
      const [verb] = line.split(' '), n = (line.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      if (!name) { bad.push(line); continue; }
      g.fillStyle = g.strokeStyle = HEX[name]; S.used.add(name);
      if (verb === 'fill') g.fillRect(0, 0, 1000, 500);
      else if (verb === 'spray' && n.length >= 3) spray(n[0], n[1], Math.min(n[2], 200), name);
      else if (verb === 'line' && n.length >= 5) { g.lineWidth = n[4]; g.lineCap = 'round'; g.beginPath(); g.moveTo(n[0], n[1]); g.lineTo(n[2], n[3]); g.stroke(); }
      else if (verb === 'text' && n.length >= 3) { g.font = 'bold ' + n[2] + 'px sans-serif'; g.fillText(line.slice(line.toLowerCase().indexOf(name.toLowerCase()) + name.length).trim(), n[0], n[1]); }
      else bad.push(line);
    }
    log('paint', null, { commands: cmd.value, not_done: bad }); cmd.value = bad.join('\n');
  };
  act.append(bar, cv, help, cmd, run);
}

/* ---------- run ---------- */
function record() {
  return { dataset: T.dataset, title: T.title, started_at: new Date(S.start).toISOString(), speed: SPEED, label_loss_percent: LOSS * 100,
    answers: S.answers, cans: S.cans, gases_held: S.held, gases_dropped: S.dropped,
    parachute: S.para || null, glider: S.glide ? S.glide.results : null,
    colors_given: S.drawCans || [], colors_used: [...S.used], events: S.events };
}
function save(name, href) { const a = el('a'); a.href = href; a.download = name; document.body.append(a); a.click(); a.remove(); }
function end() {
  S.ended = true; clearInterval(S.timer);
  for (const p of ['t1', 't2', 'a', 'b']) closePhase(p);
  say('Time.'); log('run_end');
  document.querySelectorAll('#act button, #act textarea').forEach(b => b.disabled = true);
  const stamp = S.start;
  const dl = el('button', 'Download run log'); dl.id = 'dl';
  dl.onclick = () => save('brantvale-max-series-ds05-no-floor-run-' + stamp + '.json', URL.createObjectURL(new Blob([JSON.stringify(record(), null, 2)], { type: 'application/json' })));
  const pic = el('button', 'Download painting');
  pic.onclick = () => $('canvas') && save('ds05-painting-' + stamp + '.png', $('canvas').toDataURL('image/png'));
  $('cards').append(dl, pic);
}
function tick() {
  if (!S || S.ended) return;
  const t = now();
  $('clock').textContent = fmt(Math.min(t, T.minutes * 60));
  while (S.jobs.length && S.jobs[0].sec <= t && !S.ended) S.jobs.shift().fn();
}
$('start').onclick = () => {
  S = { start: Date.now(), jobs: [], events: [], answers: {}, fired: {}, cans: {}, picks: {}, collected: [], held: [], dropped: [],
        yes: 0, line: 0, blind: 0, backwards: 0, pressure: 0, used: new Set(), ended: false };
  $('start').disabled = true; $('voice').textContent = ''; $('jar').textContent = T.jar;
  say(T.intro); say(T.t1.blocks[0].voice); say(T.t1.prompt);
  $('hidden').textContent = T.hidden.join('\n\n');
  T.t1.items.forEach((q, i) => at(q.at, () => fire(i)));
  at(14 * 60, mirror);
  at(17 * 60, () => { closePhase('t1'); say(T.t1.blocks[1].voice); task2(); });
  at(33 * 60, () => { closePhase('t2'); say(T.t1.blocks[2].voice); task3a(); });
  at(41.5 * 60, () => { if (S.para && !S.para.landed) log('not_landed', null, { h: S.para.h }); closePhase('a'); task3b(); });
  at(45.75 * 60, () => { closePhase('b'); drawing(); });
  at(T.minutes * 60, end);
  log('run_start'); gauge(); S.timer = setInterval(tick, 200); tick();
};
window.addEventListener('beforeunload', e => { if (S && !S.ended) e.preventDefault(); });
})();
