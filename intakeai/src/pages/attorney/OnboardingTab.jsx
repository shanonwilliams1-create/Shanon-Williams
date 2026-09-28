import { useEffect, useState } from 'react';

// Owner-only client onboarding checklist. Every step is one of:
//   auto   — the app checks it for itself (ticks on its own)
//   plugin — a button/control that does the step right here
//   manual — an instruction block you tick when done (who + when is saved)
// Steps a firm's plan doesn't need are shown greyed out.

const PHONE_PLANS = ['pro', 'enterprise'];
const CHAT_PLANS  = ['alex', 'enterprise'];

const PHASES = [
  {
    title: '1. Before signup',
    steps: [
      {
        key: 'agreement', title: 'Agree on plan and terms',
        body: [
          'Confirm which plan: Phone Lead Capture (Rachel) $299/mo — includes 150 calls/mo; Alex Chat Bot $100/mo — includes 300 chats/mo; Receptionist add-on on top of a phone plan (price not set yet).',
          'Setup fee: $2,500 up front unless you agree something else. Trial: decided per client.',
          'Tell them onboarding takes about 30 days.',
          'Explain add-on boxes: at 80% usage they get an alert; a box is $50 (Rachel +25 calls, Alex +150 chats), one-time, good to the end of that billing month.',
          'Write what you agreed (fee, trial, anything special) in the note below.',
        ],
        note: true,
      },
      {
        key: 'collect_info', title: 'Collect their details',
        body: [
          'Firm name, website, practice areas.',
          'Every attorney/staff member: name, email, cell, role (managing partner, partner, associate, paralegal…).',
          'The office number callers dial today (it will forward to Rachel).',
          'Business hours, time zone, and whether Rachel answers after hours only or always.',
          'Rachel\'s voice (female/male) and whether they want appointment booking.',
          'Who should get billing alerts (the billing contact).',
        ],
      },
    ],
  },
  {
    title: '2. Signup and payment',
    steps: [
      {
        key: 'signup', title: 'Sign the firm up', auto: 'firm_created',
        body: ['Open the signup form and fill it in with the client (or send them the link). They enter their card there.'],
        plugin: 'signup_link',
      },
      {
        key: 'card_on_file', title: 'Card saved on file', auto: 'card_on_file',
        body: ['Saved automatically when the signup form is finished with a card. If this is not ticked, the card step did not complete — have them run the signup form again or add the card in Square.'],
      },
      {
        key: 'subscription', title: 'Monthly subscription started', auto: 'subscription',
        body: ['Started automatically from the card on file. If not ticked, start the subscription for this customer in the Square dashboard (Customers → the firm → Subscriptions).'],
      },
      {
        key: 'setup_fee', title: 'Collect the setup fee',
        body: [
          'Charge the $2,500 setup fee (or the amount you agreed) in Square: Invoices → Create invoice, or Virtual Terminal with their card on file.',
          'If it was waived or changed, write that in the note.',
        ],
        note: true,
      },
    ],
  },
  {
    title: '3. Accounts',
    steps: [
      {
        key: 'attorneys_added', title: 'Attorneys added', auto: 'attorneys_added', plugin: 'attorney_list',
        body: ['Created from the signup form. Each person listed here gets text and email lead alerts (managing partners are dashboard-only).'],
      },
      {
        key: 'logins_set', title: 'Everyone set their dashboard password', auto: 'logins_set',
        body: ['Each attorney got a welcome email with a "set your password" link. If someone is missing, ask them to check spam for an email from Brantvale.'],
      },
      {
        key: 'billing_contact', title: 'Choose the billing contact', auto: 'billing_contact', plugin: 'billing_contact',
        body: ['This person gets the 80% usage email + text. Until chosen, alerts go to the managing partner.'],
      },
    ],
  },
  {
    title: '4. Phone — Rachel',
    plans: PHONE_PLANS,
    steps: [
      {
        key: 'phone_number', title: 'Brantvale phone number set up', auto: 'phone_number', plugin: 'number_check',
        body: ['A number is bought automatically at signup and pointed at Rachel with this firm\'s token. Press "Check number setup" to confirm it\'s wired correctly.'],
      },
      {
        key: 'forwarding', title: 'Forward their office line to Rachel',
        body: [
          'The client (or their phone company) sets call forwarding on their existing office number to the Brantvale number above.',
          'After hours only: use "forward when no answer / busy" or a time-based rule in their phone system.',
          'Always on: forward all calls.',
          'Forwarding codes differ by carrier — if unsure, they call their phone provider and ask to forward to the Brantvale number.',
        ],
      },
      {
        key: 'receptionist', title: 'Receptionist add-on (only if sold)', plugin: 'receptionist',
        body: ['Turns on live transfer, calendar checking, appointment setting and reminders, and court reminders. Leave off if they did not buy it.'],
        optional: true,
      },
      {
        key: 'test_call', title: 'Make a test call', auto: 'first_call',
        body: ['Call the office number (after forwarding is on) or the Brantvale number and go through the intake. Ticks automatically when the first call comes in.'],
      },
      {
        key: 'alerts_confirmed', title: 'Attorneys received the lead alert',
        body: ['Confirm the attorneys got the text and email for the test lead, and that the [CALL] / [TEXT] / [CLAIM] links work on their phones. Texts come from (830) 222-8140 — have them save it as a contact.'],
      },
    ],
  },
  {
    title: '5. Website chat — Alex',
    plans: CHAT_PLANS,
    steps: [
      {
        key: 'widget_installed', title: 'Put Alex on their website', plugin: 'widget_snippet',
        body: ['Copy the code below and paste it just before </body> on every page of their site (or send it to their web person).'],
      },
      {
        key: 'test_chat', title: 'Send a test chat', auto: 'first_chat',
        body: ['Open their website, start a chat with Alex, and finish an intake. Ticks automatically when the first chat starts.'],
      },
    ],
  },
  {
    title: '6. Launch',
    steps: [
      {
        key: 'go_live', title: 'Go live',
        body: ['Everything above is done and the client knows Rachel/Alex is live. Ticking this records the go-live date.'],
      },
      {
        key: 'week_one', title: 'One-week check-in',
        body: ['Call the client a week after go-live: review their leads together, fix any wording or routing, answer questions.'],
        note: true,
      },
    ],
  },
];

function CopyBox({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2 flex items-start gap-2">
      <code className="flex-1 block text-[11px] bg-gray-900 text-green-300 rounded-lg p-2.5 break-all">{text}</code>
      <button onClick={() => { navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
        className="shrink-0 px-3 py-2 text-xs font-semibold rounded-lg bg-violet-600 text-white hover:bg-violet-700">
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export default function OnboardingTab() {
  const [firms, setFirms]       = useState(null);
  const [ct, setCt]             = useState(() => { try { return localStorage.getItem('bv_onboard_firm') || ''; } catch { return ''; } });
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(false);
  const [numCheck, setNumCheck] = useState(null);
  const [notes, setNotes]       = useState({});
  const [err, setErr]           = useState('');

  const loadFirms = () => fetch('/api/admin/onboarding/firms', { credentials: 'include' })
    .then(r => r.json()).then(d => setFirms(d.firms || [])).catch(() => setFirms([]));

  const loadFirm = async (token) => {
    if (!token) { setData(null); return; }
    setLoading(true); setErr(''); setNumCheck(null);
    try {
      const r = await fetch(`/api/admin/onboarding/${encodeURIComponent(token)}`, { credentials: 'include' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not load this firm');
      setData(d);
      setNotes(Object.fromEntries(Object.entries(d.steps || {}).map(([k, s]) => [k, s.note || ''])));
    } catch (e) { setErr(e.message); setData(null); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadFirms(); }, []);
  useEffect(() => {
    loadFirm(ct);
    try { localStorage.setItem('bv_onboard_firm', ct); } catch { /* ignore */ }
  }, [ct]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = (path, body) => fetch(`/api/admin/onboarding/${encodeURIComponent(ct)}${path}`, {
    method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });

  const tick = async (key, done) => { await put('/step', { step_key: key, done, note: notes[key] }); loadFirm(ct); loadFirms(); };
  const saveNote = async (key) => { await put('/step', { step_key: key, done: !!data?.steps?.[key]?.done, note: notes[key] || '' }); loadFirm(ct); };
  const setBilling = async (token) => { await put('/billing-contact', { attorney_token: token }); loadFirm(ct); };
  const toggleReceptionist = async (enabled) => {
    await fetch(`/api/admin/receptionist/enable/${encodeURIComponent(ct)}`, {
      method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled }),
    });
    loadFirm(ct);
  };
  const checkNumber = async () => {
    setNumCheck({ loading: true });
    try {
      const r = await fetch(`/api/admin/onboarding/${encodeURIComponent(ct)}/number-check`, { credentials: 'include' });
      setNumCheck(await r.json());
    } catch { setNumCheck({ ok: false, problem: 'Could not reach the server.' }); }
  };

  const plan = data?.firm?.plan;
  const applies = phase => !phase.plans || phase.plans.includes(plan);
  const isDone = s => (s.auto && data?.auto?.[s.auto]) || !!data?.steps?.[s.key]?.done;
  const counted = PHASES.filter(applies).flatMap(p => p.steps).filter(s => !s.optional);
  const doneCount = counted.filter(isDone).length;

  const renderPlugin = (s) => {
    const f = data.firm;
    switch (s.plugin) {
      case 'signup_link':
        return (
          <div className="mt-2 text-xs text-gray-600">
            Firm created {new Date(f.created_at).toLocaleDateString()} on the <b>{f.plan}</b> plan.{' '}
            <a href="/onboarding" target="_blank" rel="noreferrer" className="text-violet-600 underline">Open signup form for the next client →</a>
          </div>
        );
      case 'attorney_list':
        return (
          <ul className="mt-2 text-xs text-gray-700 space-y-1">
            {data.attorneys.map(a => (
              <li key={a.attorney_token} className="flex flex-wrap gap-x-2">
                <b>{a.name}</b><span className="text-gray-400">{a.role}</span>
                <span>{a.email || 'no email'}</span><span>{a.phone || 'no phone'}</span>
                <span className={a.has_login ? 'text-green-600' : 'text-amber-600'}>{a.has_login ? '✓ password set' : 'password not set yet'}</span>
              </li>
            ))}
            {!data.attorneys.length && <li className="text-amber-600">No attorneys yet.</li>}
          </ul>
        );
      case 'billing_contact':
        return (
          <select value={f.billing_attorney_token || ''} onChange={e => setBilling(e.target.value)}
            className="mt-2 border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="">Not chosen (managing partner)</option>
            {data.attorneys.map(a => <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>)}
          </select>
        );
      case 'number_check':
        return (
          <div className="mt-2">
            <p className="text-xs text-gray-700">Brantvale number: <b>{f.provisioned_number || 'none yet'}</b></p>
            <button onClick={checkNumber} className="mt-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-violet-600 text-white hover:bg-violet-700">
              {numCheck?.loading ? 'Checking…' : 'Check number setup'}
            </button>
            {numCheck && !numCheck.loading && (
              <div className={`mt-2 text-xs p-2.5 rounded-lg border ${numCheck.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                {numCheck.ok ? `✓ ${numCheck.number} is wired to Rachel for this firm.` : numCheck.problem || numCheck.error}
                {!numCheck.ok && numCheck.number && (
                  <div className="mt-2 text-gray-700">
                    Fix: in Twilio → Phone Numbers → {numCheck.number} → Voice → "A call comes in", set Webhook (POST) to:
                    <CopyBox text={data.webhook_url} />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      case 'receptionist':
        return (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!f.receptionist_enabled} onChange={e => toggleReceptionist(e.target.checked)} />
            Receptionist add-on {f.receptionist_enabled ? 'ON' : 'off'}
          </label>
        );
      case 'widget_snippet':
        return <CopyBox text={data.widget_snippet} />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
        <p className="font-semibold text-gray-900 text-sm">🚀 Client Onboarding</p>
        <p className="text-xs text-gray-500 mt-1">
          Pick the firm you're onboarding. <span className="text-green-700 font-semibold">Auto</span> steps tick themselves,{' '}
          <span className="text-violet-700 font-semibold">tool</span> steps have a button here, and the rest are instructions you tick when done
          (who and when is saved). For a brand-new client, start with the signup form, then pick them here.
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <select value={ct} onChange={e => setCt(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white min-w-[16rem]">
            <option value="">Choose a firm…</option>
            {(firms || []).map(f => (
              <option key={f.client_token} value={f.client_token}>
                {f.firm_name || f.client_token} — {f.plan || 'no plan'}{f.live_at ? ' — live' : ''}
              </option>
            ))}
          </select>
          <a href="/onboarding" target="_blank" rel="noreferrer"
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-violet-300 text-violet-700 hover:bg-violet-50">
            + Sign up a new client
          </a>
        </div>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}
      {loading && <div className="text-center py-10 text-gray-400 text-sm">Loading checklist…</div>}

      {data && !loading && (
        <>
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between text-sm">
              <b className="text-gray-900">{data.firm.firm_name}</b>
              <span className="text-gray-500">{doneCount} of {counted.length} steps done</span>
            </div>
            <div className="h-2.5 bg-gray-100 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-violet-600 rounded-full" style={{ width: `${counted.length ? (doneCount / counted.length) * 100 : 0}%` }} />
            </div>
          </div>

          {PHASES.map(phase => {
            const on = applies(phase);
            return (
              <div key={phase.title} className={`bg-white rounded-2xl border border-gray-200 shadow-sm p-5 ${on ? '' : 'opacity-50'}`}>
                <p className="font-bold text-gray-900 text-sm">{phase.title}{!on && ' — not needed for this plan'}</p>
                <div className="mt-3 space-y-3">
                  {phase.steps.map(s => {
                    const done = isDone(s);
                    const rec  = data.steps?.[s.key];
                    return (
                      <div key={s.key} className={`rounded-xl border p-4 ${done ? 'border-green-200 bg-green-50/40' : 'border-gray-200'}`}>
                        <div className="flex items-start gap-3">
                          {s.auto ? (
                            <span className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-xs ${done ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-400'}`}>
                              {done ? '✓' : ''}
                            </span>
                          ) : (
                            <input type="checkbox" checked={done} disabled={!on} onChange={e => tick(s.key, e.target.checked)}
                              className="mt-1 w-4 h-4 shrink-0 accent-violet-600" />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-sm text-gray-900">{s.title}</p>
                              {s.auto && <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-semibold">Auto</span>}
                              {s.plugin && s.plugin !== 'signup_link' && <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 font-semibold">Tool</span>}
                              {s.optional && <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-semibold">Optional</span>}
                            </div>
                            <ul className="mt-1.5 text-xs text-gray-600 list-disc pl-4 space-y-0.5">
                              {s.body.map((line, i) => <li key={i}>{line}</li>)}
                            </ul>
                            {on && s.plugin && renderPlugin(s)}
                            {s.note && on && (
                              <div className="mt-2 flex gap-2">
                                <input value={notes[s.key] || ''} onChange={e => setNotes(n => ({ ...n, [s.key]: e.target.value }))}
                                  placeholder="Note (what was agreed, amount, etc.)"
                                  className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-xs" />
                                <button onClick={() => saveNote(s.key)} className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-300 hover:bg-gray-50">Save</button>
                              </div>
                            )}
                            {rec?.done && rec.done_at && (
                              <p className="mt-1.5 text-[11px] text-gray-400">Ticked by {rec.done_by || '—'} on {new Date(rec.done_at).toLocaleString()}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
