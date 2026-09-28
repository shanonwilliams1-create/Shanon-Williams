import { useEffect, useRef, useState } from 'react';

// Owner-only prospect crawler: search law firms by city / state / ZIP across
// practice areas, skip ones that already have 24/7 answering or chat, and keep
// a list with phone, email and address. Nothing here sends email.

const STATUS_TABS = [
  { id: 'qualified',  label: 'Qualified' },
  { id: 'skipped',    label: 'Skipped' },
  { id: 'no_contact', label: 'No phone/email' },
  { id: 'all',        label: 'All' },
];

export default function ProspectsTab() {
  const [opts, setOpts]           = useState(null);
  const [city, setCity]           = useState('');
  const [state, setState]         = useState('');
  const [zip, setZip]             = useState('');
  const [picked, setPicked]       = useState(null); // Set of practice areas
  const [maxSites, setMaxSites]   = useState(250);
  const [job, setJob]             = useState(null);
  const [err, setErr]             = useState('');
  const [list, setList]           = useState({ prospects: [], counts: {} });
  const [status, setStatus]       = useState('qualified');
  const [fState, setFState]       = useState('');
  const [fCity, setFCity]         = useState('');
  const [search, setSearch]       = useState('');
  const [showAreas, setShowAreas] = useState(false);
  const poll = useRef(null);

  const filterQs = () => new URLSearchParams({ status, state: fState, city: fCity, search }).toString();

  const loadList = () => fetch(`/api/admin/crawler/prospects?${filterQs()}`, { credentials: 'include' })
    .then(r => r.json()).then(d => setList({ prospects: d.prospects || [], counts: d.counts || {}, attribution: d.attribution })).catch(() => {});

  const loadJob = () => fetch('/api/admin/crawler/job', { credentials: 'include' })
    .then(r => r.json()).then(d => {
      setJob(d.job);
      if (d.job?.status === 'running') loadList();
      return d.job;
    }).catch(() => null);

  useEffect(() => {
    fetch('/api/admin/crawler/options', { credentials: 'include' }).then(r => r.json()).then(d => {
      setOpts(d); setPicked(new Set(d.practice_areas));
    }).catch(() => {});
    loadJob();
    return () => clearInterval(poll.current);
  }, []);

  useEffect(() => { loadList(); }, [status, fState, fCity, search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll while a crawl runs; refresh the list one last time when it ends.
  useEffect(() => {
    clearInterval(poll.current);
    if (job?.status === 'running') {
      poll.current = setInterval(async () => {
        const j = await loadJob();
        if (j && j.status !== 'running') { clearInterval(poll.current); loadList(); }
      }, 3000);
    }
    return () => clearInterval(poll.current);
  }, [job?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setErr('');
    const r = await fetch('/api/admin/crawler/start', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ city, state, zip, practices: [...(picked || [])], max_sites: maxSites }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error || 'Could not start'); return; }
    setJob(d.job);
  };
  const stop = () => fetch('/api/admin/crawler/stop', { method: 'POST', credentials: 'include' }).then(loadJob);
  const remove = async (id) => { await fetch(`/api/admin/crawler/prospects/${id}`, { method: 'DELETE', credentials: 'include' }); loadList(); };
  const toggle = p => setPicked(s => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });

  const running = job?.status === 'running';
  const pr = job?.progress || {};
  const minutes = picked ? Math.ceil(((picked.size + 4) * 4.5 + maxSites * 1.5) / 60) : 0;

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
        <p className="font-semibold text-gray-900 text-sm">🔎 Prospect Crawler</p>
        <p className="text-xs text-gray-500 mt-1">
          Finds law firms by city, state and/or ZIP across every practice area, visits each firm's website for phone, email and address,
          and skips firms that say 24/7 live answering or use Smith.ai, Ruby, Intaker, another answering service, or a chat widget.
          Results are saved here only — nothing is emailed.
        </p>

        <div className="grid sm:grid-cols-3 gap-3 mt-4">
          <input value={city} onChange={e => setCity(e.target.value)} placeholder="City (e.g. Austin)"
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm" />
          <select value={state} onChange={e => setState(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="">State…</option>
            {(opts?.states || []).map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <input value={zip} onChange={e => setZip(e.target.value.replace(/[^\d-]/g, '').slice(0, 10))} placeholder="ZIP code"
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <p className="text-[11px] text-gray-400 mt-1">Use any one, or combine them (e.g. city + state). A state alone searches the whole state.</p>

        <div className="mt-4">
          <button onClick={() => setShowAreas(s => !s)} className="text-xs font-semibold text-violet-700">
            {showAreas ? '▾' : '▸'} Practice areas: {picked?.size || 0} of {opts?.practice_areas?.length || 0} selected
            <span className="text-gray-400 font-normal"> (plus "law firm", "law office", "attorney", "lawyer")</span>
          </button>
          {showAreas && opts && (
            <div className="mt-2 border border-gray-100 rounded-xl p-3">
              <div className="flex gap-3 mb-2 text-xs">
                <button onClick={() => setPicked(new Set(opts.practice_areas))} className="text-violet-600 underline">Select all</button>
                <button onClick={() => setPicked(new Set())} className="text-violet-600 underline">Clear</button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-3 gap-y-1">
                {opts.practice_areas.map(p => (
                  <label key={p} className="flex items-center gap-1.5 text-xs text-gray-700 capitalize">
                    <input type="checkbox" checked={picked?.has(p) || false} onChange={() => toggle(p)} className="accent-violet-600" />{p}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-4">
          <label className="text-xs text-gray-600">Check up to
            <input type="number" min={10} max={1000} value={maxSites} onChange={e => setMaxSites(parseInt(e.target.value, 10) || 250)}
              className="mx-1.5 w-20 border border-gray-200 rounded-lg px-2 py-1 text-xs" />firm websites
          </label>
          {!running ? (
            <button onClick={start} disabled={!city && !state && !zip}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-semibold">
              Start crawl
            </button>
          ) : (
            <button onClick={stop} className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold">Stop</button>
          )}
          {!running && picked && <span className="text-[11px] text-gray-400">Takes about {minutes} min. You can leave this tab; it keeps running.</span>}
        </div>
        {err && <p className="mt-2 text-xs text-red-600">{err}</p>}

        {job && (
          <div className="mt-4 rounded-xl bg-gray-50 border border-gray-200 p-3">
            <p className="text-xs font-semibold text-gray-800">
              {running ? '⏳ Running' : job.status === 'done' ? '✓ Finished' : job.status === 'stopped' ? 'Stopped' : '⚠ Error'}
              {' — '}{[job.location?.city, job.location?.state, job.location?.zip].filter(Boolean).join(' ')}
            </p>
            <p className="text-xs text-gray-600 mt-1">
              {pr.phase === 'searching' && `Searching ${pr.searched}/${pr.total_searches} · ${pr.candidates} firm sites found so far`}
              {pr.phase === 'checking sites' && `Checking sites ${pr.checked}/${pr.total_sites} · ${pr.qualified} qualified · ${pr.skipped} skipped`}
              {job.result && ` · Done: ${job.result.qualified} qualified, ${job.result.skipped} skipped, ${job.result.checked} sites checked`}
            </p>
            <pre className="mt-2 text-[10px] text-gray-500 whitespace-pre-wrap max-h-28 overflow-y-auto">{(job.log || []).slice(-8).join('\n')}</pre>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map(t => (
            <button key={t.id} onClick={() => setStatus(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${status === t.id ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
              {t.label}{t.id !== 'all' && list.counts[t.id] != null ? ` (${list.counts[t.id]})` : ''}
            </button>
          ))}
          <a href={`/api/admin/crawler/prospects.csv?${filterQs()}`}
            className="ml-auto px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50">⬇ Download CSV</a>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <select value={fState} onChange={e => setFState(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs bg-white">
            <option value="">All states</option>
            {(opts?.states || []).map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <input value={fCity} onChange={e => setFCity(e.target.value)} placeholder="Filter city" className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, site, practice, email"
            className="flex-1 min-w-[12rem] border border-gray-200 rounded-lg px-2 py-1.5 text-xs" />
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-gray-500 border-b">
              <th className="py-2 pr-3">Firm</th><th className="pr-3">Phone</th><th className="pr-3">Email</th>
              <th className="pr-3">Address</th><th className="pr-3">Practice areas</th><th className="pr-3">{status === 'skipped' || status === 'all' ? 'Status' : 'Source'}</th><th></th>
            </tr></thead>
            <tbody>
              {list.prospects.map(p => (
                <tr key={p.id} className="border-b last:border-0 align-top text-gray-700">
                  <td className="py-2 pr-3">
                    <b className="text-gray-900">{p.firm_name}</b>
                    {p.website && <div><a href={p.website} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline">{p.website.replace(/^https?:\/\//, '')}</a></div>}
                  </td>
                  <td className="pr-3 whitespace-nowrap">{p.phone ? <a href={`tel:${p.phone.replace(/\D/g, '')}`} className="hover:underline">{p.phone}</a> : '—'}</td>
                  <td className="pr-3">{p.email ? <a href={`mailto:${p.email}`} className="hover:underline break-all">{p.email}</a> : '—'}</td>
                  <td className="pr-3">{[p.street, [p.city, p.state].filter(Boolean).join(', '), p.zip].filter(Boolean).join(' ') || '—'}</td>
                  <td className="pr-3 capitalize">{p.practices || '—'}</td>
                  <td className="pr-3">
                    {p.status === 'skipped' ? <span className="text-red-600">{p.skip_reason}</span>
                      : status === 'all' ? p.status.replace('_', ' ') : <span className="text-gray-400">{p.sources}</span>}
                  </td>
                  <td><button onClick={() => remove(p.id)} title="Remove" className="text-gray-300 hover:text-red-500">✕</button></td>
                </tr>
              ))}
              {!list.prospects.length && <tr><td colSpan={7} className="py-6 text-center text-gray-400">No firms here yet. Run a crawl above.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[10px] text-gray-400">
          {list.attribution || 'Some data © OpenStreetMap contributors'} —{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">openstreetmap.org/copyright</a>
        </p>
      </div>
    </div>
  );
}
