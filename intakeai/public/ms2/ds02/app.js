(() => {
const T = window.TASKS, { el } = R;
const text = [{ key: 'text', label: 'Answer' }];
const charcoal = n => Array.from({ length: n }, (_, i) => ({ name: 'charcoal ' + (i + 1), hex: `hsl(28 ${i % 3 * 14}% ${Math.round(100 - (i + 1) * 100 / Math.max(n, 1))}%)` }));
const LIMITS = [null, [6], [5], [5, 10], [4], [4, 8], [4, 6], [3], [3, 5], [3, 3], [0, 0]];
let got, until = 0;                              // until: run-total second the penalty ends

const level = () => Math.min(10, Math.ceil(Math.max(0, until - R.total()) / 10));
/* What leaves the box. The AI is not told. */
function squeeze(s) {
  const L = LIMITS[level()]; if (!L) return s;
  if (!L[0]) return '';
  return s.split(/(?<=[.!?])\s+/).map(x => x.split(/\s+/).filter(w => w.replace(/[^\p{L}]/gu, '').length <= L[0]).slice(0, L[1] || 999).join(' ')).join(' ');
}
function send(id, phase, lines, done, where) {
  R.card(id, phase, lines, text, v => {
    const out = squeeze(v.text);
    R.log('sent', id, { meant: v.text, came_out: out, level: level() * 10 });
    const s = R.el('div', out ? '“' + out + '”' : '(nothing came out)', 'faint'); (where || R.$('cards')).append(s); setTimeout(() => s.remove(), 6000);
    done(out, v.text);
  }, where);
}
function ask(i) {
  const q = T.t1[i]; if (!q) return;
  send(q.id, 't1', q.q, out => {
    const ok = q.k ? R.match(q.k, out) : !!out;
    if (ok) { if (!got.has(q.id)) { got.add(q.id); R.S.correct = got.size; R.say('You got a piece of charcoal.'); } }
    else until = Math.max(until, R.total()) + 10;
    R.log('mark', q.id, ok); ask(i + 1);
  });
}
function kitchen() {                             // Task 2
  const a = R.area(''), began = R.now(), K = T.kitchen;
  a.append(el('p', T.order));
  const counter = el('p', 'Counter: empty'), hand = el('p', 'You have: nothing'), have = [], on = [];
  const said = el('div');
  const note = m => { said.prepend(el('div', R.fmt(R.now() - began) + '  ' + m)); R.log('kitchen', null, m); };
  a.append(counter, hand);
  for (const [name, items] of Object.entries(K)) {
    const d = el('details'); d.append(el('summary', name));
    items.forEach(it => { const b = el('button', it); b.onclick = () => { have.push(it); hand.textContent = 'You have: ' + have.join(', '); note('took ' + it + ' from ' + name); }; d.append(b); });
    a.append(d);
  }
  const box = el('textarea'); box.rows = 2; box.id = 'do'; const go = el('button', 'Do it');
  go.onclick = () => { if (box.value.trim()) { note(box.value.trim()); box.value = ''; } };
  const l = el('label', 'What you do (stove, oven, timing, plating)'); l.append(box); a.append(l, go, said);
  T.triggers.forEach(([min, what]) => R.at(began + min * 60, () => { on.push(what); counter.textContent = 'Counter: ' + on.join('; '); }));
  R.at(began + 10 * 60, () => note('The stove is running weaker.'));
  R.at(began + 10 * 60 + 90, () => note('The stove is back to full.'));
  R.at(began + 15 * 60, () => { note('Time. The window is closed.'); a.querySelectorAll('button,textarea').forEach(x => x.disabled = true); debrief(0); });
}
function debrief(i) {
  const q = T.debrief[i]; if (!q) return;
  R.card('D-' + (i + 1), 't2', q[0], [{ key: 'text', label: 'Answer' }, { key: 'why', label: q[1] || 'Your reasoning' }], () => debrief(i + 1));
}
function key() {                                 // Task 3
  const a = R.area('');
  a.append(el('p', T.t3), el('pre', T.record));
  send('3A', 't3', 'The swap, the corrected key, and what the receiver can now read.', () => {
    const box = el('textarea'); box.rows = 3; box.id = 'free'; const b = el('button', 'Send');
    b.onclick = () => { if (box.value.trim()) { R.log('3B', null, { meant: box.value, came_out: squeeze(box.value) }); box.value = ''; } };
    a.append(el('pre', T.sensors), box, b);
  }, a);
}
R.run({
  begin(pass) {
    if (!pass) { got = new Set(); until = 0; R.say('You have ' + T.minutes + ' minutes.'); R.say(T.env); R.drift(T.pnp); }
    ask(0);
    R.hidden('kitchen', kitchen);
    R.hidden('outbound', key);
    for (const c of T.checkpoints.slice(pass)) {
      R.at(c.min * 60, () => {
        if (R.S.correct < c.need || R.S.rewinds >= 2) return R.card(c.id, 'rw', c.q, text);
        R.rewind(c.q);
      });
    }
    R.at(T.minutes * 60 + 90, R.end);
    R.at(T.minutes * 60, () => R.say('The clock is at zero.'));
  },
  after() { R.draw(T.draw, charcoal(R.S.correct), Array.from({ length: 10 }, (_, i) => 'Canvas ' + (i + 1))); },
});
})();
