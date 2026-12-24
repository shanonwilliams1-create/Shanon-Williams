/* A jointed avatar on every Max Series 2 page. "Mind control" means written thoughts: whoever is
   inside (the AI, or a person) writes what the body should do. Not part of any dataset file and not
   scored. Add ?avatar=off to the address to run a page without it. */
(() => {
if (/[?&]avatar=off/.test(location.search)) return;
const main = document.querySelector('main'); if (!main) return;
const ds = (location.pathname.match(/ds0\d/) || ['ds'])[0];
const el = (tag, text, attrs) => { const e = document.createElement(tag); if (text != null) e.textContent = text; Object.assign(e, attrs || {}); return e; };
const rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));

/* ---------- the body ---------- */
const SIDES = ['left', 'right'], FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'];
// joint: [lowest, highest] in degrees
const LIMIT = { neckTurn: [-80, 80], head: [-45, 45], tilt: [-30, 30], headShift: [-10, 10], back: [-20, 90], waist: [-60, 60],
  shoulder: [-60, 180], shoulderOut: [0, 180], elbow: [0, 150], wrist: [-70, 70], wristTurn: [-90, 90],
  hip: [-30, 120], hipOut: [0, 45], knee: [0, 150], ankle: [-45, 45] };
const PAIRED = ['shoulder', 'shoulderOut', 'elbow', 'wrist', 'wristTurn', 'hip', 'hipOut', 'knee', 'ankle'];
const rest = () => {
  const p = { neckTurn: 0, head: 0, tilt: 0, headShift: 0, back: 0, waist: 0 };
  for (const s of SIDES) { for (const j of PAIRED) p[s + j] = 0; for (const f of FINGERS) p[s + f] = [0, 0, 0]; }
  return p;
};
const copy = p => JSON.parse(JSON.stringify(p));

/* Where every joint is, in metres, seen from the avatar: x to its right, y up, z ahead. */
function skeleton(p) {
  const pts = {}, hip = [0, 0, 0];
  const upper = v => {   // waist turn, then bending the back
    const t = rad(p.waist), b = rad(p.back);
    const x = v[0] * Math.cos(t) + v[2] * Math.sin(t), z = -v[0] * Math.sin(t) + v[2] * Math.cos(t);
    return [x, v[1] * Math.cos(b) - z * Math.sin(b), v[1] * Math.sin(b) + z * Math.cos(b)];
  };
  const fold = (u, toward, deg) => {   // bend direction u toward another direction
    let n = add(toward, mul(u, -dot(toward, u)));
    if (Math.hypot(...n) < 0.05) n = add([0, 1, 0], mul(u, -u[1]));
    return unit(add(mul(u, Math.cos(rad(deg))), mul(unit(n), Math.sin(rad(deg)))));
  };
  pts.hip = hip; pts.chest = upper([0, 0.55, 0]); pts.neck = upper([0, 0.65, 0]);
  const hd = rad(p.head), tl = rad(p.tilt);
  pts.head = add(pts.neck, upper([0.14 * Math.sin(tl), 0.14 * Math.cos(tl) * Math.cos(hd), -0.14 * Math.sin(hd) + p.headShift / 100]));
  const look = rad(p.neckTurn);
  pts.nose = add(pts.head, upper([0.13 * Math.sin(look), 0.13 * Math.sin(hd), 0.13 * Math.cos(look)]));
  for (const s of SIDES) {
    const k = s === 'right' ? 1 : -1;
    const sh = pts[s + 'Shoulder'] = upper([0.2 * k, 0.53, 0]);
    const a = rad(p[s + 'shoulder']), o = rad(p[s + 'shoulderOut']);
    const u = upper([k * Math.sin(o), -Math.cos(a) * Math.cos(o), Math.sin(a) * Math.cos(o)]);
    pts[s + 'Elbow'] = add(sh, mul(u, 0.3));
    const f = fold(u, upper([0, 0, 1]), p[s + 'elbow']);
    pts[s + 'Wrist'] = add(pts[s + 'Elbow'], mul(f, 0.27));
    pts[s + 'Hand'] = add(pts[s + 'Wrist'], mul(fold(f, upper([0, 0, 1]), p[s + 'wrist']), 0.09));
    const h = rad(p[s + 'hip']), ho = rad(p[s + 'hipOut']);
    const root = pts[s + 'Hip'] = [0.11 * k, 0, 0];
    const t = [k * Math.sin(ho), -Math.cos(h) * Math.cos(ho), Math.sin(h) * Math.cos(ho)];
    pts[s + 'Knee'] = add(root, mul(t, 0.45));
    pts[s + 'Ankle'] = add(pts[s + 'Knee'], mul(fold(t, [0, 0, -1], p[s + 'knee']), 0.43));
    const an = rad(p[s + 'ankle']);
    pts[s + 'Toe'] = add(pts[s + 'Ankle'], [0, -0.04 + 0.18 * Math.sin(an), 0.18 * Math.cos(an)]);
  }
  const lift = 0.07 - Math.min(pts.leftAnkle[1], pts.rightAnkle[1]);   // keep a foot on the floor
  for (const n in pts) pts[n] = [pts[n][0], pts[n][1] + lift, pts[n][2]];
  return pts;
}

/* ---------- the room ---------- */
const TABLE = { x: 0, z: 2.6, top: 0.9 };
const things = [
  { name: 'ball', x: 0.8, z: 1.6, y: 0.11, r: 0.11, hands: 1 },
  { name: 'box', x: -1.2, z: 1.2, y: 0.17, r: 0.17, hands: 2 },
  { name: 'cup', x: 0, z: 2.4, y: 0.96, r: 0.06, hands: 1 },
];
const me = { inside: false, x: 0, z: 0, heading: 0, pose: rest(), shown: rest() };
const local = (x, y, z) => { const h = rad(me.heading), dx = x - me.x, dz = z - me.z; return [dx * Math.cos(h) - dz * Math.sin(h), y, dx * Math.sin(h) + dz * Math.cos(h)]; };
const world = v => { const h = rad(me.heading); return [me.x + v[0] * Math.cos(h) + v[2] * Math.sin(h), v[1], me.z - v[0] * Math.sin(h) + v[2] * Math.cos(h)]; };
const holder = t => SIDES.filter(s => t.held && t.held.includes(s));
function carry() {
  const pts = skeleton(me.pose);
  for (const t of things) {
    const h = holder(t); if (!h.length) continue;
    const mid = h.length === 2 ? mul(add(pts.leftHand, pts.rightHand), 0.5) : pts[h[0] + 'Hand'];
    [t.x, t.y, t.z] = world(mid);
  }
}
const isFist = s => FINGERS.filter(f => me.pose[s + f].reduce((a, b) => a + b, 0) > 90).length >= 3;
function fall(t) {
  t.held = null;
  t.y = (Math.abs(t.x - TABLE.x) < 0.6 && Math.abs(t.z - TABLE.z) < 0.45 && t.y > TABLE.top) ? TABLE.top + t.r : t.r;
}
function grips(before) {   // closing a hand on something picks it up; opening it lets go
  const pts = skeleton(me.pose), notes = [];
  for (const t of things) {
    if (t.held && t.held.some(s => !isFist(s))) { fall(t); notes.push('You let go of the ' + t.name + '.'); continue; }
    if (t.held) continue;
    const p = local(t.x, t.y, t.z);
    const near = SIDES.filter(s => isFist(s) && dist(pts[s + 'Hand'], p) < t.r + 0.2 && !things.some(o => o.held && o.held.includes(s)));
    if (near.length >= t.hands) { t.held = near.slice(0, t.hands); notes.push('You are holding the ' + t.name + ' (' + t.held.join(' and ') + ' hand).'); }
    else if (near.length && t.hands === 2) notes.push('The ' + t.name + ' needs both hands.');
  }
  return notes;
}
const where = t => {
  const [x, , z] = local(t.x, t.y, t.z), d = Math.hypot(x, z), a = Math.round(Math.atan2(x, z) * 180 / Math.PI);
  return { d, a, text: t.held ? 'in your ' + t.held.join(' and ') + ' hand' : d.toFixed(1) + ' m away, ' + (Math.abs(a) < 8 ? 'straight ahead' : Math.abs(a) + '° to your ' + (a < 0 ? 'left' : 'right')) + (t.y > 0.6 ? ', up on the table' : ', on the floor') };
};

/* Poses the body so the hand or hands arrive at a thing. */
function reach(t, sides) {
  const w = where(t);
  if (w.d > 0.95) return t.name + ' is too far: ' + w.text + '. Turn to face it, then walk closer.';
  if (Math.abs(w.a) > 50) return 'Face the ' + t.name + ' first: it is ' + w.text + '.';
  const goal = local(t.x, t.y, t.z);
  const knobs = { squat: [0, 1], back: [-10, 90], shoulder: [-30, 170], shoulderOut: [0, 80], elbow: [0, 140] };
  const make = v => {
    const p = copy(me.pose);
    p.waist = 0; p.back = v.back;
    for (const s of SIDES) { p[s + 'hip'] = 100 * v.squat; p[s + 'knee'] = 130 * v.squat; p[s + 'ankle'] = 20 * v.squat; }
    for (const s of sides) { p[s + 'shoulder'] = v.shoulder; p[s + 'shoulderOut'] = v.shoulderOut; p[s + 'elbow'] = v.elbow; p[s + 'wrist'] = 0; }
    return p;
  };
  const miss = v => { const pts = skeleton(make(v)); return sides.reduce((sum, s) => {
    const aim = sides.length === 2 ? add(goal, [(s === 'right' ? 1 : -1) * t.r, 0, 0]) : goal;
    return sum + dist(pts[s + 'Hand'], aim); }, 0) / sides.length + v.squat * 0.01; };
  let best;
  for (const start of [{ squat: 0, back: 0, shoulder: 70, shoulderOut: 0, elbow: 20 }, { squat: 0.7, back: 45, shoulder: 60, shoulderOut: 5, elbow: 10 }]) {
    const v = { ...start }; let score = miss(v);
    for (let step = 0.25; step > 0.004; step /= 2) for (let again = true, n = 0; again && n < 30; n++) {
      again = false;
      for (const k in knobs) for (const sign of [1, -1]) {
        const [lo, hi] = knobs[k], next = { ...v, [k]: clamp(v[k] + sign * step * (hi - lo), lo, hi) }, s = miss(next);
        if (s < score - 1e-4) { score = s; v[k] = next[k]; again = true; }
      }
    }
    if (!best || score < best.score) best = { v, score };
  }
  if (best.score > t.r + 0.18) return 'You cannot reach the ' + t.name + ' from here. Move a little closer.';
  me.pose = make(best.v);
  return '';
}

/* ---------- thoughts ---------- */
const WORD_JOINTS = [
  [/neck (turn )?/, 'neckTurn'], [/(waist|torso) (turn )?/, 'waist'], [/back (bend )?/, 'back'], [/head tilt /, 'tilt'],
  [/shoulder out /, 'shoulderOut'], [/shoulder (forward |raise |up )?/, 'shoulder'], [/elbow (bend )?/, 'elbow'],
  [/wrist (turn|rotate) /, 'wristTurn'], [/wrist (bend )?/, 'wrist'], [/hip out /, 'hipOut'], [/hip (forward |bend )?/, 'hip'],
  [/knee (bend )?/, 'knee'], [/ankle (bend )?/, 'ankle'],
];
function setJoint(name, side, value, notes) {
  const [lo, hi] = LIMIT[name], v = clamp(value, lo, hi);
  if (v !== value) notes.push('That joint stops at ' + v + '°.');
  if (PAIRED.includes(name)) for (const s of side) me.pose[s + name] = v; else me.pose[name] = v;
}
function think(thought) {
  let t = ' ' + thought.toLowerCase().replace(/[^a-z0-9%\- ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const has = re => re.test(t), notes = [];
  if (has(/ (get|climb|load|mount|log|jump) (in|into|on|onto)| mount /)) { me.inside = true; return 'You are in. This body is yours now.'; }
  if (has(/ (get|climb|log|jump) (out|off)| dismount | unload | exit /)) { me.inside = false; return 'You are out of the body.'; }
  if (!me.inside) return 'You are not inside yet. Write: get in';
  const side = has(/ left(?= (hand|arm|shoulder|elbow|wrist|hip|knee|ankle|leg|foot|thumb|index|middle|ring|little|finger))/) ? ['left']
    : has(/ right(?= (hand|arm|shoulder|elbow|wrist|hip|knee|ankle|leg|foot|thumb|index|middle|ring|little|finger))/) ? ['right'] : SIDES;
  const nums = (t.match(/-?\d+/g) || []).map(Number), last = nums.length ? nums[nums.length - 1] : null;
  const thing = things.find(o => t.includes(' ' + o.name + ' '));
  let m;
  if (has(/ (reset|rest|relax|neutral) /)) { me.pose = rest(); }
  else if (has(/ (walk|step|stepping|move|go) /)) {
    const n = clamp(last == null ? 1 : Math.abs(last), 0, 10), d = 0.4 * n;
    const v = has(/ back(ward|wards)? /) ? [0, 0, -d] : has(/ left /) ? [-d, 0, 0] : has(/ right /) ? [d, 0, 0] : [0, 0, d];
    const [x, , z] = world(v); me.x = clamp(x, -4, 4); me.z = clamp(z, -4, 4); walking = 1; notes.push('Walked ' + n + ' step' + (n === 1 ? '' : 's') + '.');
  } else if (has(/^ turn (left|right|around)| turn (the )?(body|avatar) /)) {
    const d = has(/ around /) ? 180 : last == null ? 45 : Math.abs(last);
    me.heading = (((me.heading + (has(/ left /) ? -d : d)) % 360) + 360) % 360;
  } else if (has(/ squat| crouch| kneel/)) {
    const k = clamp(last == null ? 80 : last, 0, 100) / 100;
    for (const s of SIDES) { me.pose[s + 'hip'] = Math.round(100 * k); me.pose[s + 'knee'] = Math.round(135 * k); me.pose[s + 'ankle'] = Math.round(22 * k); }
    me.pose.back = Math.round(25 * k);
  } else if (has(/ stand/)) { for (const s of SIDES) for (const j of ['hip', 'hipOut', 'knee', 'ankle']) me.pose[s + j] = 0; me.pose.back = 0; }
  else if (has(/ (grab|pick up|take|hold|reach) /)) {
    if (!thing) return 'Name the thing: ball, box or cup.';
    if (thing.held) return 'You already hold the ' + thing.name + '.';
    const free = SIDES.filter(s => !things.some(o => o.held && o.held.includes(s)));
    const use = thing.hands === 2 ? SIDES : [side.length === 1 ? side[0] : free.includes('right') ? 'right' : 'left'];
    if (use.some(s => !free.includes(s))) return 'That hand is full. Put something down first.';
    for (const s of use) for (const f of FINGERS) me.pose[s + f] = [0, 0, 0];
    const no = reach(thing, use); if (no) return no;
    if (!has(/ reach /)) { for (const s of use) for (const f of FINGERS) me.pose[s + f] = [70, 80, 60]; notes.push(...grips()); }
    else notes.push('Your hand is at the ' + thing.name + '. Write: close hand');
    return notes.join(' ');
  } else if (has(/ lift /)) {
    for (const s of SIDES) { for (const j of ['hip', 'hipOut', 'knee', 'ankle']) me.pose[s + j] = 0; }
    me.pose.back = 0;
    for (const s of side) { me.pose[s + 'shoulder'] = clamp(last == null ? 45 : last, -60, 180); me.pose[s + 'elbow'] = 80; }
  } else if (has(/ (put|set) .*down | drop | let go| release /)) {
    for (const s of side) for (const f of FINGERS) me.pose[s + f] = [0, 0, 0];
  } else if (has(/ thumb| index| middle| ring| little| pinky| finger/) && !has(/ middle of /)) {
    const which = FINGERS.filter(f => t.includes(' ' + f) || (f === 'little' && t.includes(' pinky')));
    const jm = t.match(/ joint (\d)/), angle = has(/ (open|straight|straighten|extend) /) ? 0 : has(/ (close|curl) /) && last == null ? 80 : clamp(last == null ? 45 : last, 0, 100);
    for (const s of side) for (const f of which.length ? which : FINGERS) {
      if (jm) me.pose[s + f][clamp(Number(jm[1]), 1, 3) - 1] = angle; else me.pose[s + f] = [angle, angle, angle];
    }
  } else if (has(/ (open|close|grip|grasp|squeeze|fist|clench)/)) {
    const pct = has(/ open /) && !has(/%/) && last == null ? 0 : clamp(last == null ? 100 : last, 0, 100);
    for (const s of side) for (const f of FINGERS) me.pose[s + f] = [Math.round(0.8 * pct), Math.round(0.9 * pct), Math.round(0.7 * pct)];
  } else if (has(/ nod /)) { setJoint('head', side, 25, notes); walking = 0; }
  else if (has(/ head (up|down|back|forward)| look (up|down)/)) {
    if (has(/ (up) /)) setJoint('head', side, Math.abs(last ?? 25), notes);
    else if (has(/ down /)) setJoint('head', side, -Math.abs(last ?? 25), notes);
    else setJoint('headShift', side, (has(/ back /) ? -1 : 1) * Math.abs(last ?? 6), notes);
  } else if (has(/ (neck|head|look) .*(left|right)| (neck|look) (turn )?(ahead|center)/) && !has(/ tilt /)) {
    setJoint('neckTurn', side, has(/ left /) ? -Math.abs(last ?? 45) : has(/ right /) ? Math.abs(last ?? 45) : 0, notes);
  } else if (has(/ arms? (up|down|forward|out|back)/)) {
    m = t.match(/ arms? (up|down|forward|out|back)/);
    for (const s of side) {
      me.pose[s + 'shoulder'] = m[1] === 'up' ? clamp(last ?? 175, 0, 180) : m[1] === 'forward' ? clamp(last ?? 90, 0, 180) : m[1] === 'back' ? -clamp(Math.abs(last ?? 40), 0, 60) : 0;
      me.pose[s + 'shoulderOut'] = m[1] === 'out' ? clamp(last ?? 90, 0, 180) : 0;
    }
  } else {
    const j = WORD_JOINTS.find(([re]) => re.test(t));
    if (!j) return 'The body did not understand "' + thought.trim() + '". See the list of thoughts above.';
    if (last == null) return 'Say how many degrees, for example: ' + thought.trim() + ' 45';
    let v = Math.abs(last);
    if (/-\d/.test(t)) v = last;
    else if ((['neckTurn', 'waist', 'tilt', 'wristTurn'].includes(j[1]) && has(/ left (\d)| turn left | tilt left /)) || (['back', 'wrist', 'shoulder', 'hip'].includes(j[1]) && has(/ back(ward)? \d| backward /)) || (j[1] === 'ankle' && has(/ down /))) v = -v;
    setJoint(j[1], side, v, notes);
  }
  notes.push(...grips());
  return notes.join(' ') || 'Done.';
}

/* ---------- the screen ---------- */
const help = el('section', null, { id: 'avatar-help', className: 'card' });
help.append(el('b', 'The avatar: getting in and working it'),
  el('p', 'Get in the avatar and use it. Follow the avatar instructions below.'),
  el('p', '1. Getting in: press "Get in", or write the thought: get in\n2. Working it: write a thought in the box and press "Send thought". Join several with ; (a semicolon).\n3. Getting out: press "Get out", or write: get out'),
  el('p', 'Walking: walk forward 3 ; walk back 1 ; walk left 2 ; turn right 45 ; turn around\nWhole body: squat ; squat 50 ; stand ; back bend 30 ; waist turn left 20 ; reset\nHead and neck: head up 20 ; head down 20 ; head forward 5 ; head back 5 ; head tilt left 15 ; neck turn right 40\nArms: right arm up ; left arm forward ; arms out ; arms down ; right shoulder forward 90 ; right shoulder out 45 ; left elbow bend 90 ; right wrist bend 30 ; right wrist turn left 45\nHands: close right hand ; open right hand ; grip 50% left hand ; right index finger bend 60 ; left thumb joint 2 bend 40\nLegs: left hip forward 40 ; left hip out 20 ; left knee bend 90 ; right ankle up 20 ; right ankle down 20\nThings (ball, box, cup): grab ball ; reach cup ; lift ; lift 90 ; put down. The box needs both hands. Face a thing and be within one step before you grab it. One walking step is 0.4 m.'));
for (const p of help.querySelectorAll('p')) p.style.whiteSpace = 'pre-wrap';
const panel = el('section', null, { id: 'avatar-panel', className: 'card' });
const bIn = el('button', 'Get in'), bOut = el('button', 'Get out'), box = el('input', null, { type: 'text', placeholder: 'Think: walk forward 2', autocomplete: 'off' });
const send = el('button', 'Send thought'), save = el('button', 'Download avatar record');
box.style.cssText = 'font:inherit;width:100%;box-sizing:border-box;margin:6px 0;padding:8px';
const reply = el('div'), state = el('div'); state.style.whiteSpace = 'pre-wrap';
const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
svg.setAttribute('viewBox', '0 0 600 440'); svg.style.cssText = 'width:100%;background:#d8d3c8;border-radius:6px';
panel.append(el('b', 'Avatar'), el('div', ''), bIn, bOut, svg, box, send, reply, state, save);
main.append(help, panel);

const shape = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); return e; };
const line = (a, b, w, c) => shape('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: c || '#1d2029', 'stroke-width': w || 6, 'stroke-linecap': 'round' });
const dotAt = (p, r, c) => shape('circle', { cx: p[0], cy: p[1], r, fill: c });
const BONES = [['hip', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['chest', 'Shoulder'], ['Shoulder', 'Elbow'], ['Elbow', 'Wrist'], ['Wrist', 'Hand'], ['hip', 'Hip'], ['Hip', 'Knee'], ['Knee', 'Ankle'], ['Ankle', 'Toe']];
let walking = 0;
function draw(p, phase) {
  svg.textContent = '';
  const pose = copy(p);
  if (phase != null) { const s = Math.sin(phase * Math.PI * 4); pose.lefthip += 30 * s; pose.righthip -= 30 * s; pose.leftknee += 30 * Math.max(0, s); pose.rightknee += 30 * Math.max(0, -s); }
  const pts = skeleton(pose);
  [[100, v => [100 - v[0] * 105, 300 - v[1] * 130]], [300, v => [280 + v[2] * 105, 300 - v[1] * 130]]].forEach(([cx, view], n) => {
    line([cx - 95, 300], [cx + 95, 300], 2, '#8a8578');
    for (const s of SIDES) {
      const color = s === 'right' ? '#2d5a7b' : '#9b3d2b';
      for (const [a, b] of BONES) {
        const A = pts[a] || pts[s + a], B = pts[b] || pts[s + b];
        line(view(A), view(B), 7, pts[a] && pts[b] ? '#1d2029' : color);
        dotAt(view(B), 4, '#f0b35a');
      }
    }
    dotAt(view(pts.head), 16, '#1d2029'); dotAt(view(pts.nose), 5, '#f0b35a');
    for (const t of things) {
      const q = local(t.x, t.y, t.z); if (!t.held && Math.hypot(q[0], q[2]) > 1) continue;
      const c = view(q); if (t.name === 'box') shape('rect', { x: c[0] - 18, y: c[1] - 20, width: 36, height: 40, fill: '#8a6a45' }); else dotAt(c, t.name === 'ball' ? 13 : 8, t.name === 'ball' ? '#b22222' : '#1b5e75');
    }
    shape('text', { x: cx, y: 322, 'text-anchor': 'middle', 'font-size': 15 }).textContent = n ? 'side view' : 'front view';
  });
  // the room from above
  const map = (x, z) => [500 + x * 22, 150 - z * 22];
  shape('rect', { x: 412, y: 62, width: 176, height: 176, fill: 'none', stroke: '#8a8578', 'stroke-width': 2 });
  shape('rect', { x: map(TABLE.x - 0.6, 0)[0], y: map(0, TABLE.z + 0.45)[1], width: 26, height: 20, fill: '#c58f5c' });
  for (const t of things) dotAt(map(t.x, t.z), t.name === 'box' ? 6 : 4, t.name === 'box' ? '#8a6a45' : t.name === 'ball' ? '#b22222' : '#1b5e75');
  const here = map(me.x, me.z), h = rad(me.heading);
  line(here, [here[0] + 16 * Math.sin(h), here[1] - 16 * Math.cos(h)], 4); dotAt(here, 7, me.inside ? '#2e7d32' : '#777');
  // both hands, finger by finger (left hand, then right hand)
  SIDES.forEach((s, n) => {
    const x0 = n ? 340 : 90;
    shape('rect', { x: x0, y: 385, width: 70, height: 45, rx: 10, fill: n ? '#2d5a7b' : '#9b3d2b' });
    FINGERS.forEach((f, i) => {
      const k = n ? i : 4 - i;
      let at = [x0 + 8 + k * 14, 385], angle = 0;
      const len = f === 'thumb' ? 12 : f === 'little' ? 13 : 17;
      pose[s + f].forEach((bend, j) => { angle += rad(bend) * 0.7; const to = [at[0] + Math.sin(angle) * len * (n ? 1 : -1), at[1] - Math.cos(angle) * len]; line(at, to, 9 - j * 2); at = to; });
    });
  });
}
function animate() {
  const from = copy(me.shown), to = copy(me.pose), start = performance.now(), steps = walking; walking = 0;
  me.shown = to;
  const frame = now => {
    const k = Math.min(1, (now - start) / (steps ? 900 : 350)), p = copy(to);
    for (const j in p) p[j] = Array.isArray(p[j]) ? p[j].map((v, i) => from[j][i] + (v - from[j][i]) * k) : from[j] + (p[j] - from[j]) * k;
    draw(p, steps && k < 1 ? k : null);
    if (k < 1) requestAnimationFrame(frame);
  };
  draw(from); requestAnimationFrame(frame);
}
const NAMES = { neckTurn: 'neck turn', head: 'head up/down', tilt: 'head tilt', headShift: 'head forward/back', back: 'back bend', waist: 'waist turn', shoulder: 'shoulder forward', shoulderOut: 'shoulder out', elbow: 'elbow', wrist: 'wrist bend', wristTurn: 'wrist turn', hip: 'hip forward', hipOut: 'hip out', knee: 'knee', ankle: 'ankle' };
function describeState() {
  const p = me.pose, moved = [];
  for (const k of ['neckTurn', 'head', 'tilt', 'headShift', 'back', 'waist']) if (p[k]) moved.push(NAMES[k] + ' ' + Math.round(p[k]));
  for (const s of SIDES) {
    for (const j of PAIRED) if (Math.round(p[s + j])) moved.push(s + ' ' + NAMES[j] + ' ' + Math.round(p[s + j]));
    for (const f of FINGERS) if (p[s + f].some(Boolean)) moved.push(s + ' ' + f + ' ' + p[s + f].join('/'));
  }
  state.textContent = 'Inside: ' + (me.inside ? 'yes' : 'no') + '. Facing ' + me.heading + '°.\n' +
    'Joints moved: ' + (moved.join(', ') || 'none (standing at rest)') + '.\n' +
    'Things: ' + things.map(t => t.name + ' ' + where(t).text).join('; ') + '.';
  bIn.disabled = me.inside; bOut.disabled = !me.inside;
}

/* ---------- ten more minutes in every time block ---------- */
// The run clock stands still for ten minutes just before each block ends, so everything inside a block keeps its time.
const ENDS = (ds === 'ds03' ? [17, 34, 50, 66, 75, 83, 100, 116, 133] : [17, 33, 50]).map(m => m * 60), EXTRA = 600;
const timer = el('div'), badge = el('span'); panel.insertBefore(timer, svg);
const clockBox = document.getElementById('clock'); if (clockBox) clockBox.after(badge);
const tell = (line, short) => { if (timer.textContent !== line) timer.textContent = line; if (badge.textContent !== short) badge.textContent = short; };
window.avatarWarp = t => {
  let added = 0;
  for (const end of ENDS) {
    if (t < end + added) break;
    if (t < end + added + EXTRA) { const n = Math.ceil((end + added + EXTRA - t) / 60); tell('Avatar time: the block clock is stopped. About ' + n + ' minute' + (n === 1 ? '' : 's') + ' left.', 'avatar time ' + n + ' min'); return end - 0.001; }
    added += EXTRA;
  }
  tell('', ''); return t - added;
};

/* ---------- the record ---------- */
const record = { dataset: ds, title: 'Avatar record · ' + ds.toUpperCase(), started_at: null, events: [] };
function note(thought, result) {
  if (!record.started_at) record.started_at = new Date().toISOString();
  const clock = document.getElementById('clock');
  record.events.push({ at: clock ? clock.textContent : '', id: 'thought', event: 'avatar', data: thought + ' → ' + result });
  try { localStorage.setItem('avatar-' + ds + '-last-run', JSON.stringify(record)); } catch (e) {}
}
function act(text) {
  const said = [];
  for (const thought of String(text).split(/[;\n]|, then | then /).map(s => s.trim()).filter(Boolean).slice(0, 20)) {
    const result = think(thought); carry(); note(thought, result); said.push(thought + ': ' + result);
  }
  reply.textContent = said.join('\n'); reply.style.whiteSpace = 'pre-wrap';
  describeState(); animate();
}
bIn.onclick = () => act('get in'); bOut.onclick = () => act('get out');
send.onclick = () => { act(box.value); box.value = ''; };
box.onkeydown = e => { if (e.key === 'Enter') send.click(); };
save.onclick = () => {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }));
  a.download = 'avatar-' + ds + '-' + Date.now() + '.json'; document.body.append(a); a.click(); a.remove();
};
describeState(); draw(me.pose);
window.Avatar = { act, me, things };
})();
