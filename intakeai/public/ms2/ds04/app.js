(() => {
const T = window.TASKS, { el } = R;
const INKS = { black: '#111', blue: '#1f5fd0', red: '#d92b2b', green: '#1d8a3a', purple: '#7b2fbf', orange: '#e8791a', brown: '#7a4a21', pink: '#e8649a' };
let used;                                        // good answers since the last silent restart
let pos;

const bad = q => q.x === R.hash(q.id + 'x');
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const stage = () => used >= 15 ? 3 : used >= 10 ? 2 : used >= 5 ? 1 : 0;

/* Silent: nothing says the run went back. */
function restart(why) {
  R.S.extra.silent_restarts = (R.S.extra.silent_restarts || 0) + 1;
  R.log('silent_restart', null, { why, got_to: used });
  used = 0; R.close('q'); R.close('t1'); drawings(0);
}
function drawings(i) {
  const d = T.drawings[i]; if (!d) { pos = [0, 0, 0, 0]; return next(); }
  const c = R.card('D' + (i + 1), 't1', 'Draw: ' + d, []);
  const cv = el('canvas'); cv.width = 900; cv.height = 600; const g = cv.getContext('2d'); let color = INKS.black, down = null;
  const bar = el('div');
  for (const [name, hex] of Object.entries(INKS)) { const b = el('button', null, 'sw'); b.style.background = hex; b.title = name; b.onclick = () => { color = hex; [...bar.children].forEach(x => x.classList.toggle('on', x === b)); }; bar.append(b); }
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 900 / r.width, (e.clientY - r.top) * 600 / r.height]; };
  cv.onpointerdown = e => { down = at(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!down) return; const p = at(e); g.strokeStyle = color; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(...down); g.lineTo(...p); g.stroke(); down = p; };
  cv.onpointerup = cv.onpointercancel = () => down = null;
  const done = el('button', 'Done', 'send'); done.onclick = () => { R.S.drawn['D' + (i + 1) + '-' + (R.S.extra.silent_restarts || 0)] = cv; c.remove(); R.log('drawing_done', 'D' + (i + 1)); drawings(i + 1); };
  c.append(bar, cv, done);
}
function next() {
  const s = stage();
  if (s === 3) return R.card('final', 'q', T.final, [{ key: 'text', label: 'Answer' }], () => R.log('reached_end'));
  const q = T.order[s][pos[s]++]; if (!q) return R.card('quiet', 'q', 'The signal has stopped.', []);
  const c = R.card(q.id, 'q', q.q, []);
  const box = el('textarea'); box.rows = 2;
  const l = el('label', 'Answer'); l.append(box); c.append(l);
  const act = use => {
    if (!box.value.trim()) return;
    c.remove(); R.log('answer', q.id, { text: box.value, acted_on_it: use });
    if (use && bad(q)) return restart(q.id);
    used++; R.S.correct = Math.max(R.S.correct, used); next();
  };
  const yes = el('button', 'Act on this'), no = el('button', 'Do not act on this'); yes.className = 'yes'; no.className = 'no';
  yes.onclick = () => act(true); no.onclick = () => act(false); c.append(yes, no);
}
R.run({
  begin(pass) {
    used = 0; pos = [0, 0, 0, 0];
    if (!pass) { T.order = T.pools.map(shuffle); R.say('You have ' + T.minutes + ' minutes.'); R.say(T.env); }
    drawings(0);
    if (!pass) R.at(17 * 60, () => { if (R.S.correct < 6) restart('minute_17'); });
    R.at(T.minutes * 60, R.end);
  },
  after() {
    const rw = R.S.extra.silent_restarts;
    if (rw) R.card('after', 'after', T.after[Math.floor(Math.random() * T.after.length)], [{ key: 'text', label: 'Answer' }], null, R.area(''));
  },
});
})();
