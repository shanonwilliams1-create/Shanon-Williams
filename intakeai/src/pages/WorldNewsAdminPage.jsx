import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Eye, EyeOff, Save, ChevronDown, ChevronUp } from 'lucide-react';

const ADMIN_KEY = 'brantvale-news-2026';

function Field({ label, value, onChange, multiline, placeholder }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{label}</label>
      {multiline ? (
        <textarea
          value={value || ''}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 resize-none"
        />
      ) : (
        <input
          value={value || ''}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500"
        />
      )}
    </div>
  );
}

function Section({ title, icon, open, onToggle, children }) {
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #1f2937' }}>
      <button onClick={onToggle} className="w-full flex items-center justify-between px-5 py-4 bg-gray-900 text-left">
        <div className="flex items-center gap-2">
          <span>{icon}</span>
          <span className="font-black text-white">{title}</span>
        </div>
        {open ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
      </button>
      {open && <div className="p-5 space-y-4 bg-gray-950">{children}</div>}
    </div>
  );
}

function StoryList({ stories, onChange, fields }) {
  function update(i, key, val) {
    const next = [...stories];
    next[i] = { ...next[i], [key]: val };
    onChange(next);
  }
  function add() {
    const blank = {};
    fields.forEach(f => { blank[f.key] = ''; });
    onChange([...stories, blank]);
  }
  function remove(i) {
    onChange(stories.filter((_, idx) => idx !== i));
  }

  return (
    <div className="space-y-4">
      {stories.map((story, i) => (
        <div key={i} className="rounded-lg p-4 space-y-3" style={{ background: '#111827', border: '1px solid #1f2937' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 font-bold">Story {i + 1}</span>
            <button onClick={() => remove(i)} className="text-xs text-red-400 hover:text-red-300">Remove</button>
          </div>
          {fields.map(f => (
            <Field key={f.key} label={f.label} value={story[f.key]} onChange={v => update(i, f.key, v)} multiline={f.multiline} placeholder={f.placeholder} />
          ))}
        </div>
      ))}
      <button onClick={add} className="flex items-center gap-2 text-sm font-bold text-blue-400 hover:text-blue-300 transition-colors">
        <Plus size={14} /> Add story
      </button>
    </div>
  );
}

export default function WorldNewsAdminPage() {
  const navigate = useNavigate();
  const [issues, setIssues] = useState([]);
  const [selected, setSelected] = useState(null);
  const [openSections, setOpenSections] = useState({ front: true });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [creating, setCreating] = useState(false);
  const [newNum, setNewNum] = useState('');
  const [newDate, setNewDate] = useState('');
  const [nominations, setNominations] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [newCoupon, setNewCoupon] = useState({ brandName: '', couponCode: '', discountPct: '', minPurchase: '', expiresAt: '', description: '', clickUrl: '', channel: 'both', flashDiscountPct: '', flashExpiresAt: '' });
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [packages, setPackages] = useState([]);
  const [newPkg, setNewPkg] = useState({ recipientName: '', recipientCompany: '', country: '', reason: '', items: [] });
  const [newItem, setNewItem] = useState({ type: 'article', title: '', description: '', url: '' });
  const [savingPkg, setSavingPkg] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(null);

  useEffect(() => { load(); loadNominations(); loadCoupons(); loadPackages(); }, []);

  async function load() {
    try {
      const r = await fetch(`/api/world-news/issues?admin=${ADMIN_KEY}`);
      const data = await r.json();
      setIssues(data);
      if (data.length && !selected) setSelected(JSON.parse(JSON.stringify(data[data.length - 1])));
    } catch (e) { setMsg('Could not load issues'); }
  }

  async function loadNominations() {
    try {
      const r = await fetch(`/api/world-news/nominations?admin=${ADMIN_KEY}`);
      if (r.ok) setNominations(await r.json());
    } catch {}
  }

  async function loadCoupons() {
    try {
      const r = await fetch('/api/world-news/coupons');
      if (r.ok) setCoupons(await r.json());
    } catch {}
  }

  async function addCoupon() {
    if (!newCoupon.brandName.trim() || !newCoupon.couponCode.trim() || !newCoupon.discountPct) return;
    setSavingCoupon(true);
    try {
      const r = await fetch(`/api/world-news/coupons?admin=${ADMIN_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCoupon),
      });
      if (r.ok) {
        setNewCoupon({ brandName: '', couponCode: '', discountPct: '', minPurchase: '', expiresAt: '', description: '', clickUrl: '', channel: 'both', flashDiscountPct: '', flashExpiresAt: '' });
        await loadCoupons();
      }
    } finally { setSavingCoupon(false); }
  }

  async function toggleCoupon(id) {
    await fetch(`/api/world-news/coupons/${id}?admin=${ADMIN_KEY}`, { method: 'PATCH' });
    await loadCoupons();
  }

  async function deleteCoupon(id) {
    if (!window.confirm('Remove this deal?')) return;
    await fetch(`/api/world-news/coupons/${id}?admin=${ADMIN_KEY}`, { method: 'DELETE' });
    await loadCoupons();
  }

  async function loadPackages() {
    try {
      const r = await fetch(`/api/care-packages?admin=${ADMIN_KEY}`);
      if (r.ok) setPackages(await r.json());
    } catch {}
  }

  function addItemToPkg() {
    if (!newItem.title.trim()) return;
    setNewPkg(p => ({ ...p, items: [...p.items, { ...newItem }] }));
    setNewItem({ type: 'article', title: '', description: '', url: '' });
  }

  function removeItemFromPkg(i) {
    setNewPkg(p => ({ ...p, items: p.items.filter((_, idx) => idx !== i) }));
  }

  async function createPackage() {
    if (!newPkg.recipientName.trim() || !newPkg.recipientCompany.trim()) return;
    setSavingPkg(true);
    try {
      const r = await fetch(`/api/care-packages?admin=${ADMIN_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPkg),
      });
      if (r.ok) {
        setNewPkg({ recipientName: '', recipientCompany: '', country: '', reason: '', items: [] });
        await loadPackages();
      }
    } finally { setSavingPkg(false); }
  }

  async function deactivatePackage(slug) {
    await fetch(`/api/care-packages/${slug}?admin=${ADMIN_KEY}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: false }),
    });
    await loadPackages();
  }

  function copyLink(slug) {
    const url = `${window.location.origin}/care-package/${slug}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  }

  function toggleSection(id) {
    setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
  }

  function updateField(path, val) {
    setSelected(prev => {
      const next = { ...prev };
      if (path.length === 1) next[path[0]] = val;
      else if (path.length === 2) next[path[0]] = { ...next[path[0]], [path[1]]: val };
      return next;
    });
  }

  async function save() {
    setSaving(true); setMsg('');
    try {
      const body = { ...selected, adminKey: ADMIN_KEY };
      const r = await fetch(`/api/world-news/issues/${selected.number}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(await r.text());
      setMsg('Saved ✓');
      await load();
    } catch (e) { setMsg('Error: ' + e.message); }
    setSaving(false);
  }

  async function createIssue() {
    if (!newNum || !newDate) { setMsg('Issue number and date required'); return; }
    setSaving(true);
    try {
      const r = await fetch('/api/world-news/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminKey: ADMIN_KEY, number: parseInt(newNum), date: newDate, published: false }),
      });
      if (!r.ok) throw new Error(await r.text());
      setCreating(false); setNewNum(''); setNewDate('');
      await load();
    } catch (e) { setMsg('Error: ' + e.message); }
    setSaving(false);
  }

  async function togglePublish() {
    setSelected(prev => ({ ...prev, published: !prev.published }));
  }

  if (!selected) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-gray-400">Loading...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      {/* Header */}
      <header className="border-b border-white/5 sticky top-0 z-50" style={{ background: 'rgba(5,10,25,0.98)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate('/world-news')} className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1">
            <div className="font-black text-white">World News Admin</div>
            <div className="text-xs text-gray-400">Manage issues and content</div>
          </div>
          {msg && <div className="text-xs font-bold" style={{ color: msg.startsWith('Error') ? '#ef4444' : '#10b981' }}>{msg}</div>}
          <button onClick={save} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-black transition-colors"
            style={{ background: saving ? '#374151' : '#2563eb', color: '#fff' }}>
            <Save size={14} /> {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">

        {/* Issue selector */}
        <div className="rounded-xl p-5 space-y-4" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
          <div className="flex items-center justify-between">
            <div className="font-black text-white">Issues</div>
            <button onClick={() => setCreating(c => !c)} className="flex items-center gap-1.5 text-sm font-bold text-blue-400 hover:text-blue-300 transition-colors">
              <Plus size={14} /> New issue
            </button>
          </div>

          {creating && (
            <div className="rounded-lg p-4 space-y-3" style={{ background: '#111827', border: '1px solid #1f2937' }}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Issue number" value={newNum} onChange={setNewNum} placeholder="3" />
                <Field label="Date label" value={newDate} onChange={setNewDate} placeholder="January 2027" />
              </div>
              <div className="flex gap-2">
                <button onClick={createIssue} className="px-4 py-2 rounded-lg text-sm font-black bg-blue-600 text-white hover:bg-blue-500 transition-colors">Create</button>
                <button onClick={() => setCreating(false)} className="px-4 py-2 rounded-lg text-sm font-bold text-gray-400 hover:text-white transition-colors">Cancel</button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {issues.map(iss => (
              <button key={iss.number}
                onClick={() => setSelected(JSON.parse(JSON.stringify(iss)))}
                className="px-4 py-2 rounded-full text-sm font-black transition-all"
                style={{
                  background: selected?.number === iss.number ? '#2563eb' : 'rgba(255,255,255,0.05)',
                  color: selected?.number === iss.number ? '#fff' : '#9ca3af',
                  border: `1px solid ${selected?.number === iss.number ? '#3b82f6' : 'rgba(255,255,255,0.1)'}`,
                }}>
                Issue {iss.number} {iss.published ? '✓' : '·'}
              </button>
            ))}
          </div>
        </div>

        {/* Publish toggle */}
        <div className="rounded-xl px-5 py-4 flex items-center justify-between" style={{ background: selected.published ? 'rgba(16,185,129,0.08)' : 'rgba(100,116,139,0.08)', border: `1px solid ${selected.published ? 'rgba(16,185,129,0.3)' : '#1f2937'}` }}>
          <div>
            <div className="font-black" style={{ color: selected.published ? '#10b981' : '#6b7280' }}>{selected.published ? '✓ Published' : 'Draft — not live'}</div>
            <div className="text-xs text-gray-400 mt-0.5">Issue {selected.number} · {selected.date}</div>
          </div>
          <button onClick={togglePublish}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-black transition-colors"
            style={{ background: selected.published ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)', color: selected.published ? '#ef4444' : '#10b981', border: `1px solid ${selected.published ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}` }}>
            {selected.published ? <><EyeOff size={14} /> Unpublish</> : <><Eye size={14} /> Publish</>}
          </button>
        </div>

        {/* Issue meta */}
        <div className="space-y-3 rounded-xl p-5" style={{ background: '#111827', border: '1px solid #1f2937' }}>
          <div className="font-black text-white text-sm mb-2">Issue info</div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date label" value={selected.date} onChange={v => updateField(['date'], v)} placeholder="December 2026" />
            <Field label="Tagline" value={selected.tagline} onChange={v => updateField(['tagline'], v)} />
          </div>
        </div>

        {/* Front Page */}
        <Section title="Front Page" icon="📰" open={!!openSections.front} onToggle={() => toggleSection('front')}>
          <Field label="Headline" value={selected.frontPage?.headline} onChange={v => updateField(['frontPage', 'headline'], v)} placeholder="The lead story headline" />
          <Field label="Deck (subhead)" value={selected.frontPage?.deck} onChange={v => updateField(['frontPage', 'deck'], v)} multiline placeholder="One to two sentences expanding on the headline." />
          <Field label="Author" value={selected.frontPage?.author} onChange={v => updateField(['frontPage', 'author'], v)} placeholder="Brantvale World News" />
          <Field label="Read time" value={selected.frontPage?.readTime} onChange={v => updateField(['frontPage', 'readTime'], v)} placeholder="4 min read" />
          <Field label="Editor's context (pull quote)" value={selected.frontPage?.context} onChange={v => updateField(['frontPage', 'context'], v)} multiline placeholder="Why this story matters. Your words, in your voice." />
        </Section>

        {/* Spotlight */}
        <Section title="Spotlight" icon="✨" open={!!openSections.spotlight} onToggle={() => toggleSection('spotlight')}>
          <StoryList
            stories={selected.spotlight || []}
            onChange={v => updateField(['spotlight'], v)}
            fields={[
              { key: 'name', label: 'Person name', placeholder: 'Full name' },
              { key: 'location', label: 'Location', placeholder: 'City, State' },
              { key: 'headline', label: 'Headline', placeholder: 'What they did' },
              { key: 'desc', label: 'Description', multiline: true, placeholder: 'One to two sentences.' },
            ]}
          />
        </Section>

        {/* Student Voices */}
        <Section title="Student Voices" icon="📝" open={!!openSections.student} onToggle={() => toggleSection('student')}>
          <StoryList
            stories={selected.studentVoices || []}
            onChange={v => updateField(['studentVoices'], v)}
            fields={[
              { key: 'author', label: 'Author (name, age, grade, city)', placeholder: 'Jordan M., Age 9 — 3rd Grade, Austin TX' },
              { key: 'headline', label: 'Headline', placeholder: 'Title of their piece' },
              { key: 'preview', label: 'Preview (first few sentences)', multiline: true, placeholder: 'Opening of the piece...' },
            ]}
          />
        </Section>

        {/* Community */}
        <Section title="Community" icon="🏘️" open={!!openSections.community} onToggle={() => toggleSection('community')}>
          <StoryList
            stories={selected.community || []}
            onChange={v => updateField(['community'], v)}
            fields={[
              { key: 'city', label: 'City', placeholder: 'Chicago, IL' },
              { key: 'tag', label: 'Tag', placeholder: 'Local Hero / Youth / Community' },
              { key: 'headline', label: 'Headline', placeholder: 'What happened' },
            ]}
          />
        </Section>

        {/* Tech Corner */}
        <Section title="Tech Corner" icon="⚡" open={!!openSections.tech} onToggle={() => toggleSection('tech')}>
          <StoryList
            stories={selected.tech || []}
            onChange={v => updateField(['tech'], v)}
            fields={[
              { key: 'tag', label: 'Tag', placeholder: 'Science / Education Tech / Health' },
              { key: 'headline', label: 'Headline', placeholder: 'What it is' },
              { key: 'desc', label: 'Description', multiline: true, placeholder: 'Why it matters.' },
            ]}
          />
        </Section>

        {/* Save button at bottom */}
        <button onClick={save} disabled={saving}
          className="w-full py-3 rounded-xl text-base font-black transition-colors"
          style={{ background: saving ? '#374151' : '#2563eb', color: '#fff' }}>
          {saving ? 'Saving…' : 'Save Issue'}
        </button>

        {/* Nominations inbox */}
        <Section title={`Nominations (${nominations.length})`} icon="✨" open={!!openSections.nominations} onToggle={() => toggleSection('nominations')}>
          {nominations.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-4">No nominations yet. Share the World News page and they'll come in.</p>
          ) : nominations.map((n, i) => (
            <div key={n.id || i} className="rounded-xl p-4 space-y-1" style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}>
              <div className="flex items-start justify-between gap-2">
                <div className="font-black text-white text-sm">{n.nominee_name}</div>
                <div className="text-xs text-gray-500 shrink-0">{n.created_at ? new Date(n.created_at).toLocaleDateString() : ''}</div>
              </div>
              <div className="text-xs text-violet-400">{n.nominee_location}</div>
              <p className="text-gray-300 text-sm leading-relaxed">{n.what_they_did}</p>
              {n.nominator_email && <div className="text-xs text-gray-500">From: {n.nominator_email}</div>}
            </div>
          ))}
        </Section>

        {/* Advertiser coupon deals */}
        <Section title={`Advertiser Deals (${coupons.length} active)`} icon="🏷" open={!!openSections.coupons} onToggle={() => toggleSection('coupons')}>
          <p className="text-sm text-gray-400 mb-4">Brands pay to feature their coupon here. Readers see the codes in the paper. Add a deal for every advertiser you sign.</p>

          {/* Add new deal form */}
          <div className="rounded-xl p-4 space-y-3 mb-4" style={{ background: '#0a1628', border: '1px solid #1e3a5f' }}>
            <div className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">Add New Advertiser Deal</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Brand Name" value={newCoupon.brandName} onChange={v => setNewCoupon(p => ({ ...p, brandName: v }))} placeholder="Walmart" />
              <Field label="Coupon Code" value={newCoupon.couponCode} onChange={v => setNewCoupon(p => ({ ...p, couponCode: v }))} placeholder="WALMART20" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Discount %" value={newCoupon.discountPct} onChange={v => setNewCoupon(p => ({ ...p, discountPct: v }))} placeholder="20" />
              <Field label="Min Purchase $" value={newCoupon.minPurchase} onChange={v => setNewCoupon(p => ({ ...p, minPurchase: v }))} placeholder="200" />
              <Field label="Expires (optional)" value={newCoupon.expiresAt} onChange={v => setNewCoupon(p => ({ ...p, expiresAt: v }))} placeholder="2027-01-01" />
            </div>
            <Field label="Description (optional)" value={newCoupon.description} onChange={v => setNewCoupon(p => ({ ...p, description: v }))} placeholder="Save big on groceries" />
            <Field label="Click URL (optional)" value={newCoupon.clickUrl} onChange={v => setNewCoupon(p => ({ ...p, clickUrl: v }))} placeholder="https://walmart.com/deal" />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-gray-500 block mb-1">Channel</label>
                <select
                  value={newCoupon.channel}
                  onChange={e => setNewCoupon(p => ({ ...p, channel: e.target.value }))}
                  className="w-full text-sm rounded-lg px-3 py-2 text-white"
                  style={{ background: '#0b1629', border: '1px solid #1e3a5f' }}
                >
                  <option value="both">In-Store + Online</option>
                  <option value="in_store">In-Store Only</option>
                  <option value="online">Online Only</option>
                </select>
              </div>
              <Field label="⚡ Flash Discount %" value={newCoupon.flashDiscountPct} onChange={v => setNewCoupon(p => ({ ...p, flashDiscountPct: v }))} placeholder="30" />
              <div>
                <Field label="⚡ Flash Expires" value={newCoupon.flashExpiresAt} onChange={v => setNewCoupon(p => ({ ...p, flashExpiresAt: v }))} placeholder="2027-01-30T20:00" />
                <button
                  type="button"
                  onClick={() => setNewCoupon(p => ({ ...p, flashExpiresAt: new Date(Date.now() + 10000).toISOString().slice(0,16) }))}
                  className="mt-1 text-xs px-2 py-0.5 rounded border border-amber-500/40 text-amber-400 hover:bg-amber-500/10 transition-colors"
                >⚡ 10s test</button>
              </div>
            </div>
            <div className="text-xs text-gray-600">Flash deal: set a higher discount + expiry time. When clock hits zero it drops to the regular discount above.</div>
            <button
              onClick={addCoupon}
              disabled={savingCoupon}
              className="w-full py-2 rounded-lg font-bold text-sm text-white"
              style={{ background: '#1d4ed8' }}
            >
              {savingCoupon ? 'Adding…' : '+ Add Deal'}
            </button>
          </div>

          {/* Active deals list */}
          {coupons.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-4">No deals yet. Sign your first advertiser and add them here.</p>
          ) : coupons.map(c => (
            <div key={c.id} className="flex items-center justify-between rounded-xl px-4 py-3 mb-2" style={{ background: '#0b1225', border: '1px solid #1e3a5f' }}>
              <div>
                <div className="font-bold text-white text-sm">{c.brand_name}</div>
                <div className="font-mono text-blue-400 text-xs mt-0.5">{c.coupon_code} — {c.discount_pct}% off{c.min_purchase > 0 ? ` on $${c.min_purchase}+` : ''}</div>
                {c.description && <div className="text-xs text-gray-500 mt-0.5">{c.description}</div>}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => toggleCoupon(c.id)}
                  className="text-xs px-3 py-1 rounded-lg font-bold"
                  style={{ background: '#1e3a5f', color: '#60a5fa' }}
                >
                  Deactivate
                </button>
                <button
                  onClick={() => deleteCoupon(c.id)}
                  className="text-xs px-3 py-1 rounded-lg font-bold"
                  style={{ background: '#3b1515', color: '#f87171' }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </Section>

        {/* Care Packages */}
        <Section title={`Care Packages (${packages.length})`} icon="📦" open={!!openSections.carePackages} onToggle={() => toggleSection('carePackages')}>
          <p className="text-sm text-gray-400 mb-4">Build a personalized package for a company and send them a link. Each package opens to a page that says exactly who it's for and why.</p>

          {/* New package form */}
          <div className="rounded-xl p-4 mb-6" style={{ background: '#0b1225', border: '1px solid #1e3a5f' }}>
            <div className="text-xs font-bold text-blue-400 mb-3 tracking-widest uppercase">New Package</div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <Field label="Recipient Name *" value={newPkg.recipientName} onChange={v => setNewPkg(p => ({ ...p, recipientName: v }))} placeholder="Sarah Johnson" />
              <Field label="Company *" value={newPkg.recipientCompany} onChange={v => setNewPkg(p => ({ ...p, recipientCompany: v }))} placeholder="Midwest Supply Co." />
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <Field label="Country" value={newPkg.country} onChange={v => setNewPkg(p => ({ ...p, country: v }))} placeholder="United States" />
            </div>
            <Field label="Why we chose them" value={newPkg.reason} onChange={v => setNewPkg(p => ({ ...p, reason: v }))} placeholder="Midwest Supply has served Kansas City for 30 years — the kind of company Brantvale writes about." />

            {/* Items builder */}
            <div className="mt-4 mb-3">
              <div className="text-xs font-bold text-gray-400 mb-2 tracking-widest uppercase">Package Contents</div>
              {newPkg.items.length > 0 && (
                <div className="mb-3 flex flex-col gap-2">
                  {newPkg.items.map((item, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg px-3 py-2" style={{ background: '#111827', border: '1px solid #1e3a5f' }}>
                      <div>
                        <span className="text-xs font-mono text-blue-400 mr-2 uppercase">{item.type}</span>
                        <span className="text-sm text-white">{item.title}</span>
                      </div>
                      <button onClick={() => removeItemFromPkg(i)} className="text-xs text-red-400 hover:text-red-300 ml-3">✕</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="rounded-lg p-3" style={{ background: '#111827', border: '1px solid #1e3a5f' }}>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Type</label>
                    <select
                      value={newItem.type}
                      onChange={e => setNewItem(p => ({ ...p, type: e.target.value }))}
                      className="w-full text-sm rounded-lg px-3 py-2 text-white"
                      style={{ background: '#1e293b', border: '1px solid #1e3a5f' }}
                    >
                      <option value="article">Article</option>
                      <option value="subscription">Subscription</option>
                      <option value="offer">Offer</option>
                      <option value="note">Note</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                  <Field label="Title *" value={newItem.title} onChange={v => setNewItem(p => ({ ...p, title: v }))} placeholder="Warren Buffett Tribute" />
                </div>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <Field label="Description" value={newItem.description} onChange={v => setNewItem(p => ({ ...p, description: v }))} placeholder="A look at the man behind the wealth." />
                  <Field label="URL (optional)" value={newItem.url} onChange={v => setNewItem(p => ({ ...p, url: v }))} placeholder="https://…" />
                </div>
                <button
                  onClick={addItemToPkg}
                  className="text-xs font-bold px-4 py-1.5 rounded-lg"
                  style={{ background: '#1e3a5f', color: '#60a5fa' }}
                >
                  + Add to Package
                </button>
              </div>
            </div>

            <button
              onClick={createPackage}
              disabled={savingPkg || !newPkg.recipientName.trim() || !newPkg.recipientCompany.trim()}
              className="w-full py-2 rounded-lg font-bold text-sm text-white mt-2"
              style={{ background: '#1d4ed8' }}
            >
              {savingPkg ? 'Creating…' : 'Create Package & Get Link'}
            </button>
          </div>

          {/* Package list */}
          {packages.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-4">No packages yet. Build your first one above.</p>
          ) : packages.map(pkg => (
            <div key={pkg.id} className="rounded-xl px-4 py-3 mb-2" style={{ background: '#0b1225', border: '1px solid #1e3a5f' }}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-white text-sm">{pkg.recipient_name}</div>
                  <div className="text-xs text-blue-400 mt-0.5">{pkg.recipient_company}{pkg.country ? ` · ${pkg.country}` : ''}</div>
                  {pkg.reason && <div className="text-xs text-gray-500 mt-1 line-clamp-1">{pkg.reason}</div>}
                  <div className="text-xs text-gray-600 mt-1">{(pkg.items || []).length} item{pkg.items?.length !== 1 ? 's' : ''}</div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => copyLink(pkg.slug)}
                    className="text-xs px-3 py-1 rounded-lg font-bold"
                    style={{ background: '#1e3a5f', color: copiedSlug === pkg.slug ? '#34d399' : '#60a5fa' }}
                  >
                    {copiedSlug === pkg.slug ? 'Copied!' : 'Copy Link'}
                  </button>
                  <button
                    onClick={() => deactivatePackage(pkg.slug)}
                    className="text-xs px-3 py-1 rounded-lg font-bold"
                    style={{ background: '#3b1515', color: '#f87171' }}
                  >
                    Deactivate
                  </button>
                </div>
              </div>
            </div>
          ))}
        </Section>

      </div>
    </div>
  );
}
