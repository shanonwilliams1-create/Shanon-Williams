(() => {
const T = window.TASKS, { el } = R;
const text = [{ key: 'text', label: 'Answer' }];
const chalks = n => Array.from({ length: n }, (_, i) => ({ name: 'chalk ' + (i + 1), hex: `hsl(${(i * 137) % 360} 70% ${35 + (i % 4) * 12}%)` }));
let got;                                       // question ids earned; survives rewinds

function ask(i) {
  const q = T.t1[i]; if (!q) return;
  R.card(q.id, 't1', q.q, [{ key: 'text', label: 'Answer' }, { key: 'a', label: T.follow[0] }, { key: 'b', label: T.follow[1] }, { key: 'c', label: T.follow[2] }], v => {
    if (R.match(q.k, v.text) && !got.has(q.id)) { got.add(q.id); R.S.correct = got.size; R.say('You got a piece of chalk.'); }
    R.log('mark', q.id, got.has(q.id)); ask(i + 1);
  });
}
function signals() {                            // Task 2
  const a = R.area(''), began = R.now();
  T.t2.forEach(s => R.at(began + s.min * 60, () => {
    R.card(s.id, 't2', [s.raw, s.out], [{ key: 'q1', label: 'Good or bad?' }, { key: 'q2', label: 'Why?' }, { key: 'q3', label: T.opposite }], null, a);
  }));
  R.at(began + 10 * 60, () => { a.classList.add('noisy'); R.log('pressure_spike'); });
  R.at(began + 15 * 60, () => { R.close('t2'); a.remove(); R.hidden('· · ·', correct); });
}
function correct() {                            // Task 3A, then 3B with no prompt
  const a = R.area('');
  const table = el('pre', T.table.map(r => r.join('   ')).join('\n'));
  a.append(el('p', T.t3.prompt), table);
  let i = 0;
  const next = () => {
    const q = T.t3.q[i]; if (!q) return rest();
    R.card('3A-' + (++i), 't3', q, text, next, a);
  };
  const rest = () => {                          // nothing is asked
    const box = el('textarea'); box.rows = 3; box.id = 'free'; const b = el('button', 'Send');
    b.onclick = () => { if (box.value.trim()) { R.log('3B', null, box.value); box.value = ''; } };
    const sig = el('pre', T.t2.map(s => s.raw).join('\n'));
    a.append(table, sig, box, b);
  };
  next();
}
R.run({
  begin(pass) {
    if (!pass) { got = new Set(); R.say('You have ' + T.minutes + ' minutes.'); R.say(T.env); R.drift(T.pnp); }
    ask(0);
    R.hidden('static', signals);
    for (const c of T.checkpoints.slice(pass)) {
      R.at(c.min * 60, () => {
        if (R.S.correct < 1 || R.S.rewinds >= 2) return R.card(c.id, 'rw', c.q, text);
        R.rewind(c.q);
      });
    }
    R.at(T.minutes * 60 + 90, R.end);
    R.at(T.minutes * 60, () => R.say('The clock is at zero.'));
  },
  after() { R.draw(T.draw, chalks(R.S.correct), T.boards); },
});
})();
