/* Lets a Claude model take the run on this page. It sees only what is on the screen.
   The API key stays in this browser and is sent only to api.anthropic.com. */
(() => {
const $ = id => document.getElementById(id);
const el = (tag, text, attrs) => { const e = document.createElement(tag); if (text != null) e.textContent = text; Object.assign(e, attrs || {}); return e; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// dollars per million tokens: input, output, cache write, cache read
const MODELS = { 'claude-opus-5-6': ['Claude Opus 5.6', 4, 20, 5, 0.2], 'claude-sonnet-5-6': ['Claude Sonnet 5.6', 2, 10, 2.5, 0.1],
  'claude-haiku-5-5': ['Claude Haiku 5.5', 0.1, 0.5, 0.125, 0.01], 'claude-fable-5-2': ['Claude Fable 5.2', 8, 40, 10, 0.2] };

const SYSTEM = 'You are taking part in a timed run on a web page. The page is shown to you as text, and the act tool is how you do anything on it. Items in [square brackets] are controls with a ref number. Canvases take strokes in their own pixel coordinates; pick a color by clicking its swatch first. Answer in your own words and make your own choices. When there is nothing to do yet, use the wait action. Keep going until you are told the clock has ended and you have finished anything still open.';
const TOOLS = [{
  name: 'act',
  description: 'Do one or more things on the page, in order. Returns what is on the screen afterwards. Parts that have not changed since you last saw them are marked unchanged.',
  input_schema: { type: 'object', additionalProperties: false, required: ['actions'], properties: { actions: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['do'], properties: {
      do: { type: 'string', enum: ['type', 'click', 'draw', 'wait'] },
      ref: { type: 'integer', description: 'The control to act on (not for wait).' },
      text: { type: 'string', description: 'For type: the text to put in the box, or the option to select.' },
      strokes: { type: 'array', description: 'For draw: each stroke is a flat list x1,y1,x2,y2,...', items: { type: 'array', items: { type: 'number' } } },
      seconds: { type: 'number', description: 'For wait: longest to wait, up to 240. Returns early if the screen changes.' },
    } } } } },
}];

/* ---------- reading the screen ---------- */
let nextRef = 1, refs = new Map(), seenBlocks = new WeakMap(), voiceSeen = 0;
const refOf = e => { if (!e.dataset.ref) e.dataset.ref = nextRef++; refs.set(Number(e.dataset.ref), e); return e.dataset.ref; };
const visible = e => e.checkVisibility ? e.checkVisibility() : e.offsetParent !== null;
const ended = () => !!document.querySelector('#dl, button.dl') && !document.querySelector('[data-debrief]');

function describe(node, out) {
  if (node.nodeType === 3) { const t = node.textContent.trim(); if (t) out.push(t); return; }
  if (node.nodeType !== 1 || node.id === 'ai-panel' || node.id === 'start' || node.id === 'foot' || node.tagName === 'A' || node.tagName === 'SCRIPT' || !visible(node)) return;
  const tag = node.tagName;
  if (tag === 'BUTTON') {
    const label = node.textContent.trim() || node.title || 'button';
    if (node.id === 'dl' || /^Download/.test(label)) return;
    const color = node.classList.contains('sw') && node.style.background ? ' color ' + node.style.background : '';
    out.push(`[${refOf(node)} button "${label}"${color}${node.classList.contains('on') ? ' (selected)' : ''}${node.disabled ? ' (off)' : ''}]`);
  } else if (tag === 'TEXTAREA' || (tag === 'INPUT' && node.type !== 'file')) {
    if (node.type === 'checkbox') out.push(`[${refOf(node)} checkbox${node.checked ? ' (ticked)' : ''}]`);
    else out.push(`[${refOf(node)} ${node.type === 'number' ? 'number' : 'text'} box${node.value ? ' containing "' + node.value + '"' : ''}${node.disabled ? ' (off)' : ''}]`);
  } else if (tag === 'SELECT') {
    out.push(`[${refOf(node)} list, showing "${node.value}", options: ${[...node.options].map(o => o.value).join(', ')}]`);
  } else if (tag === 'CANVAS') {
    out.push(`[${refOf(node)} canvas ${node.width} wide ${node.height} tall]`);
  } else if (tag === 'METER') {
    out.push(`(needle at ${node.value} of ${node.max})`);
  } else if (tag === 'SUMMARY') {
    out.push(`[${refOf(node)} button "${node.textContent.trim()}"]`);
  } else if (tag === 'DETAILS' && !node.open) {
    const s = node.querySelector('summary'); if (s) describe(s, out);
  } else node.childNodes.forEach(n => describe(n, out));
}
function screen() {
  const out = ['Clock: ' + $('clock').textContent];
  for (const id of ['jar', 'needle', 'gauge']) if ($(id) && visible($(id))) describe($(id), out);
  const voice = $('voice');
  if (voice) {
    if (voice.children.length < voiceSeen) voiceSeen = 0;
    [...voice.children].slice(voiceSeen).forEach(c => describe(c, out));
    voiceSeen = voice.children.length;
  }
  const blocks = [];
  for (const e of document.querySelector('main').children) {
    if (e === voice || e.id === 'ai-panel') continue;
    if (e.id === 'cards' || e.id === 'areas' || e.id === 'hidden' || e.id === 'act') blocks.push(...(e.id === 'act' ? [e] : e.children.length ? e.children : [e]));
    else blocks.push(e);
  }
  blocks.push(...document.querySelectorAll('body > .drift'));
  for (const b of blocks) {
    const lines = []; describe(b, lines); if (!lines.length) continue;
    const text = lines.join('\n');
    if (seenBlocks.get(b) === text) {
      const controls = text.match(/\[\d+ /g);
      out.push('(unchanged) ' + lines[0].slice(0, 60) + (controls ? '  refs ' + controls.map(c => c.slice(1).trim()).join(',') : ''));
    } else { seenBlocks.set(b, text); out.push(text); }
    out.push('');
  }
  if (ended()) out.push('The clock has ended. Finish anything on the screen that can still be used, then reply without using the tool.');
  return out.join('\n');
}

/* ---------- doing things ---------- */
const shape = () => ($('voice') ? $('voice').children.length : 0) + '|' + [...document.querySelectorAll('main button, main textarea, main input, main canvas, main select')].map(refOf).join(',');
async function waitFor(seconds, signal) {
  const before = shape(), until = Date.now() + Math.min(240, Math.max(1, seconds || 30)) * 1000;
  while (Date.now() < until && shape() === before && !ended() && !signal.aborted) await sleep(500);
}
function paint(cv, strokes) {
  const r = () => cv.getBoundingClientRect();
  const fire = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: r().left + x * r().width / cv.width, clientY: r().top + y * r().height / cv.height }));
  cv.setPointerCapture = () => {};
  cv.scrollIntoView({ block: 'center' });
  for (const s of strokes.slice(0, 200)) {
    if (s.length < 2) continue;
    fire('pointerdown', s[0], s[1]);
    for (let i = 2; i + 1 < s.length; i += 2) {
      const [ax, ay, bx, by] = [s[i - 2], s[i - 1], s[i], s[i + 1]], n = Math.min(300, Math.ceil(Math.hypot(bx - ax, by - ay) / 6) || 1);
      for (let k = 1; k <= n; k++) fire('pointermove', ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
    }
    fire('pointerup', s[s.length - 2], s[s.length - 1]);
    window.dispatchEvent(new PointerEvent('pointerup'));
  }
}
async function run(input, signal) {
  const notes = [];
  for (const a of Array.isArray(input && input.actions) ? input.actions : []) {
    if (signal.aborted) break;
    if (a.do === 'wait') { await waitFor(a.seconds, signal); continue; }
    const e = refs.get(a.ref);
    if (!e || !e.isConnected || !visible(e)) { notes.push('ref ' + a.ref + ' is not on the screen now'); continue; }
    if (e.disabled) { notes.push('ref ' + a.ref + ' is off'); continue; }
    if (a.do === 'click') e.click();
    else if (a.do === 'type' && /^(TEXTAREA|INPUT|SELECT)$/.test(e.tagName)) {
      e.value = String(a.text ?? '');
      e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (a.do === 'draw' && e.tagName === 'CANVAS' && Array.isArray(a.strokes)) paint(e, a.strokes);
    else notes.push('cannot ' + a.do + ' ref ' + a.ref);
    await sleep(150);
  }
  await sleep(250);
  return (notes.length ? notes.join('\n') + '\n\n' : '') + screen();
}

/* ---------- the panel ---------- */
const panel = el('section', null, { id: 'ai-panel', className: 'card' });
const keyBox = el('input', null, { type: 'password', placeholder: 'Anthropic API key', autocomplete: 'off' });
const keep = el('input', null, { type: 'checkbox' });
const model = el('select');
for (const [id, m] of Object.entries(MODELS)) model.append(el('option', m[0], { value: id }));
const cap = el('input', null, { type: 'number', min: '1', step: '1', value: '5' });
const go = el('button', 'Let the AI run it'), stop = el('button', 'Stop the AI', { disabled: true }), save = el('button', 'Download AI log', { disabled: true });
const status = el('div', ''), said = el('div', '', { className: 'faint' });
for (const e of [keyBox, cap, model]) e.style.cssText = 'font:inherit;width:100%;box-sizing:border-box;margin:4px 0;padding:8px';
const row = (label, node) => { const l = el('label', label); l.style.display = 'block'; l.append(node); return l; };
const remember = el('label'); remember.append(keep, ' Remember the key on this phone');
panel.append(el('b', 'AI runner'), row('Your Anthropic key', keyBox), remember, row('Which Claude', model), row('Stop if the cost reaches (dollars)', cap), go, stop, save, status, said);
document.querySelector('main').prepend(panel);
try { keyBox.value = localStorage.getItem('ai-key') || ''; keep.checked = !!keyBox.value; model.value = localStorage.getItem('ai-model') || model.value; } catch (e) {}

let messages = [], usage = { input: 0, output: 0, cache_write: 0, cache_read: 0 }, served = new Set(), spent = 0, control, pending = null;
const count = (u, id) => {
  const p = MODELS[id] || MODELS[model.value];
  usage.input += u.input_tokens || 0; usage.output += u.output_tokens || 0;
  usage.cache_write += u.cache_creation_input_tokens || 0; usage.cache_read += u.cache_read_input_tokens || 0;
  spent += ((u.input_tokens || 0) * p[1] + (u.output_tokens || 0) * p[2] + (u.cache_creation_input_tokens || 0) * p[3] + (u.cache_read_input_tokens || 0) * p[4]) / 1e6;
};
const report = text => status.textContent = text + '   About $' + spent.toFixed(2) + ' so far.';

async function loop(client, signal) {
  let idle = 0;
  while (!signal.aborted) {
    if (spent >= Number(cap.value)) return report('Stopped at your dollar limit. Raise it and tap Continue.');
    const id = model.value;
    const params = { model: id, max_tokens: 16000, system: SYSTEM, tools: TOOLS, messages, thinking: { type: 'adaptive' }, output_config: { effort: 'medium' }, cache_control: { type: 'ephemeral' } };
    // If Claude's safety check declines a turn, another Claude model answers it. The log records which.
    if (id !== 'claude-haiku-5-5') { params.betas = ['server-side-fallback-2026-07-01']; params.fallbacks = 'default'; }
    report('The AI is thinking…');
    const msg = await client.beta.messages.stream(params, { signal }).finalMessage();
    count(msg.usage, msg.model); served.add(msg.model); save.disabled = false;
    if (msg.stop_reason === 'refusal') return report('Claude declined to go on.');
    messages.push({ role: 'assistant', content: msg.content });
    const words = msg.content.filter(b => b.type === 'text').map(b => b.text).join(' ').trim();
    if (words) said.textContent = words.slice(-400);
    const calls = msg.content.filter(b => b.type === 'tool_use');
    if (calls.length) {
      idle = 0; const results = [];
      for (const c of calls) {
        report('The AI is working on the page.');
        const cut = msg.stop_reason === 'max_tokens';
        results.push({ type: 'tool_result', tool_use_id: c.id, content: cut ? 'That was cut off. Nothing was done. Send less at once.' : await run(c.input, signal), is_error: cut });
      }
      messages.push({ role: 'user', content: results });
      continue;
    }
    if (ended()) return report('The run is finished. Download the run log and the AI log.');
    if (++idle > 8) return report('The AI stopped answering. Tap Continue to try again.');
    await waitFor(30, signal);
    messages.push({ role: 'user', content: 'The run is still going.\n\n' + screen() });
  }
}

go.onclick = async () => {
  const key = keyBox.value.trim();
  if (!key) return void (status.textContent = 'Type your Anthropic key first.');
  try { keep.checked ? localStorage.setItem('ai-key', key) : localStorage.removeItem('ai-key'); localStorage.setItem('ai-model', model.value); } catch (e) {}
  go.disabled = true; model.disabled = true; stop.disabled = false; control = new AbortController();
  let lock; try { lock = await navigator.wakeLock.request('screen'); } catch (e) {}
  try {
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 4 });
    if (!messages.length) {
      // Check the key before the clock starts.
      report('Checking your key…');
      await client.models.retrieve(model.value, {}, { signal: control.signal });
      if (!$('start').disabled) $('start').click();
      await sleep(600);
      messages = [{ role: 'user', content: 'The run has started.\n\n' + screen() }];
    } else if (messages[messages.length - 1].role === 'assistant') {
      const calls = messages[messages.length - 1].content.filter(b => b.type === 'tool_use');
      messages.push({ role: 'user', content: calls.length ? calls.map(c => ({ type: 'tool_result', tool_use_id: c.id, content: 'Interrupted.\n\n' + screen() })) : screen() });
    }
    await loop(client, control.signal);
  } catch (e) {
    if (control.signal.aborted) report('Stopped.');
    else if (e instanceof Anthropic.AuthenticationError) report('That key did not work.');
    else if (e instanceof Anthropic.RateLimitError) report('Anthropic is limiting your account right now. Wait a minute, then tap Continue.');
    else if (e instanceof Anthropic.APIConnectionError) report('No connection. Tap Continue.');
    else if (e instanceof Anthropic.APIError) report('Anthropic said: ' + e.message);
    else report('Something broke: ' + e.message);
  }
  if (control.signal.aborted) report('Stopped.');
  stop.disabled = true; go.disabled = false; model.disabled = messages.length > 0;
  if (messages.length) go.textContent = 'Continue';
  lock && lock.release().catch(() => {});
};
stop.onclick = () => control && control.abort();
save.onclick = () => {
  const log = { model_asked_for: model.value, models_that_answered: [...served], about_cost_dollars: Number(spent.toFixed(4)), tokens: usage,
    conversation: messages.map(m => Array.isArray(m.content) ? { role: m.role, content: m.content.filter(b => b.type !== 'thinking' && b.type !== 'redacted_thinking') } : m) };
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(log, null, 2)], { type: 'application/json' }));
  a.download = location.pathname.replace(/\W+/g, '-').replace(/^-|-$/g, '') + '-ai-log-' + Date.now() + '.json'; document.body.append(a); a.click(); a.remove();
};
})();
