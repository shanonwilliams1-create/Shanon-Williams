import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Scale, LogOut, Phone, Mail, Globe, Clock, User,
  AlertCircle, ChevronDown, RefreshCw, Shield, Trash2, Mic, Star, Plus,
  Plug, Copy, Check, Zap, ToggleLeft, ToggleRight, FlaskConical,
  CreditCard, TrendingDown, Download, XCircle, ArrowUpCircle, Sparkles,
  BookOpen, Search, ExternalLink, Loader, Target, Filter, Send, MapPin,
  Building2, UserCheck, Calendar, FileDown, ChevronRight, ChevronLeft,
  PhoneCall, Code, PartyPopper, ArrowRight
} from 'lucide-react';

// ── Starter Onboarding Wizard ─────────────────────────────────────────────────
function StarterOnboarding({ attorney, onDone }) {
  const [step, setStep]             = useState(0);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [forwardNum, setForwardNum] = useState('');
  const [saving, setSaving]         = useState(false);
  const [saved, setSaved]           = useState(false);
  const [copied, setCopied]         = useState('');

  const embedCode = attorney?.client_token
    ? `<script src="https://www.myintakeai.com/widget.js" data-token="${attorney.client_token}"></script>`
    : '';

  useEffect(() => {
    fetch('/api/attorney/phone-settings', { credentials: 'include' })
      .then(r => r.json())
      .then(d => { setWebhookUrl(d.webhook_url || ''); setForwardNum(d.forward_number || ''); })
      .catch(() => {});
  }, []);

  const copy = (text, key) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(''), 2000);
  };

  const saveForward = async () => {
    setSaving(true);
    try {
      await fetch('/api/attorney/phone-settings', {
        method: 'PUT', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forward_number: forwardNum }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {} finally { setSaving(false); }
  };

  const STEPS = [
    {
      icon: <Scale size={36} className="text-violet-600" />,
      title: `Welcome, ${attorney?.name?.split(' ')[0] || 'there'}!`,
      subtitle: 'Rachel is your 24/7 AI intake specialist',
      body: (
        <div className="space-y-3 text-sm text-gray-600">
          <p>She answers every call, qualifies leads, and sends you an instant email alert — so you never miss a potential client.</p>
          <p>This takes about <strong>5 minutes</strong> to set up. Let's go through it step by step.</p>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {[['📞','Answers calls 24/7'],['⚡','Instant email alerts'],['📋','Captures full intake']].map(([e,l]) => (
              <div key={l} className="bg-violet-50 rounded-xl p-3 text-center">
                <div className="text-2xl mb-1">{e}</div>
                <p className="text-xs text-violet-700 font-medium">{l}</p>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      icon: <Phone size={36} className="text-violet-600" />,
      title: 'Connect your phone line',
      subtitle: 'Step 1 of 4 — Point your number at Rachel',
      body: (
        <div className="space-y-4 text-sm text-gray-600">
          <p>Rachel answers calls through your Twilio phone number. Copy this webhook URL and paste it into your Twilio number's <strong>Voice Configuration</strong>.</p>
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Your Rachel Webhook URL</p>
            <div className="flex items-start gap-2">
              <code className="flex-1 text-xs text-violet-800 break-all leading-relaxed">{webhookUrl || 'Loading…'}</code>
              <button onClick={() => copy(webhookUrl, 'webhook')}
                className="flex-shrink-0 flex items-center gap-1 text-xs px-2.5 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors">
                {copied === 'webhook' ? <><Check size={11}/>Copied!</> : <><Copy size={11}/>Copy</>}
              </button>
            </div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800 space-y-1">
            <p className="font-bold">In Twilio:</p>
            <p>1. Go to <strong>Phone Numbers → Active Numbers</strong> → click your number</p>
            <p>2. Under <strong>Voice Configuration</strong>, set Webhook to the URL above (POST)</p>
            <p>3. Don't have a Twilio number? Get one at <strong>twilio.com</strong> (~$1/month)</p>
          </div>
        </div>
      ),
    },
    {
      icon: <PhoneCall size={36} className="text-violet-600" />,
      title: 'Where should Rachel send callers?',
      subtitle: 'Step 2 of 4 — Set your forwarding number',
      body: (
        <div className="space-y-4 text-sm text-gray-600">
          <p>When Rachel qualifies a caller during business hours, she can transfer them directly to you. Enter your office or cell number below.</p>
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-gray-700">Your phone number</label>
            <div className="flex gap-2">
              <input
                type="tel"
                value={forwardNum}
                onChange={e => { setForwardNum(e.target.value); setSaved(false); }}
                placeholder="+1 555 000 0000"
                className="flex-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-violet-400"
              />
              <button onClick={saveForward} disabled={saving || !forwardNum}
                className="px-4 py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50 transition-colors flex items-center gap-1.5">
                {saving ? <Loader size={14} className="animate-spin" /> : saved ? <><Check size={14}/>Saved</> : 'Save'}
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-400">You can skip this — Rachel will take a message and email you the full intake instead of transferring the call.</p>
        </div>
      ),
    },
    {
      icon: <Globe size={36} className="text-violet-600" />,
      title: 'Add the intake form to your website',
      subtitle: 'Step 3 of 4 — One line of code',
      body: (
        <div className="space-y-4 text-sm text-gray-600">
          <p>Paste this snippet before the <code className="bg-gray-100 px-1 rounded text-xs">&lt;/body&gt;</code> tag on your website. It adds a <strong>"Get a Free Consultation"</strong> chat button that captures leads 24/7.</p>
          <div className="bg-gray-900 rounded-xl p-4 relative">
            <button onClick={() => copy(embedCode, 'embed')}
              className="absolute top-3 right-3 flex items-center gap-1 text-xs px-2.5 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors">
              {copied === 'embed' ? <><Check size={11}/>Copied!</> : <><Copy size={11}/>Copy</>}
            </button>
            <code className="text-xs text-green-400 break-all leading-relaxed pr-16">{embedCode}</code>
          </div>
          <p className="text-xs text-gray-400">Using WordPress? Paste it in Appearance → Theme Editor → footer.php, or use the "Insert Headers and Footers" plugin.</p>
        </div>
      ),
    },
    {
      icon: <PhoneCall size={36} className="text-green-600" />,
      title: 'Test Rachel right now',
      subtitle: 'Step 4 of 4 — Make sure everything works',
      body: (
        <div className="space-y-4 text-sm text-gray-600">
          <p>Call your intake phone number as if you're a new client. Here's what should happen:</p>
          <div className="space-y-2">
            {[
              'Rachel answers within 2 rings',
              'She collects your name, email, and legal matter',
              'You receive an email alert within 2 minutes',
              'The lead appears in your dashboard',
            ].map(item => (
              <div key={item} className="flex items-center gap-2.5 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                <Check size={14} className="text-green-600 flex-shrink-0" />
                <span className="text-xs text-green-800">{item}</span>
              </div>
            ))}
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
            <strong>Not working?</strong> Make sure the webhook URL from Step 1 is saved in your Twilio number settings with POST method selected.
          </div>
        </div>
      ),
    },
    {
      icon: <span className="text-4xl">🎉</span>,
      title: "You're live!",
      subtitle: 'Rachel is ready to answer calls',
      body: (
        <div className="space-y-4 text-sm text-gray-600">
          <p>As calls come in, leads will appear in your dashboard and you'll get an email at <strong>{attorney?.email}</strong>.</p>
          <div className="space-y-2">
            {[
              ['📵', 'In court or a meeting?', 'Hit the red DND button in the header — Rachel takes messages and auto-resets each morning.'],
              ['📞', 'Change Rachel\'s voice or hours?', 'Go to the Rachel tab in your dashboard.'],
              ['❓', 'Need help?', 'Email support@myintakeai.com anytime.'],
            ].map(([icon, title, desc]) => (
              <div key={title} className="flex gap-3 bg-gray-50 rounded-xl px-4 py-3">
                <span className="text-lg flex-shrink-0">{icon}</span>
                <div>
                  <p className="font-semibold text-gray-800 text-xs">{title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ),
    },
  ];

  const current = STEPS[step];
  const isLast  = step === STEPS.length - 1;
  const isFirst = step === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden" style={{ maxHeight: '90vh' }}>
        {/* Progress bar */}
        <div className="h-1 bg-gray-100">
          <div className="h-1 bg-violet-600 transition-all duration-500"
            style={{ width: `${((step) / (STEPS.length - 1)) * 100}%` }} />
        </div>

        {/* Step dots */}
        <div className="flex justify-center gap-1.5 pt-4 pb-1">
          {STEPS.map((_, i) => (
            <div key={i} className={`rounded-full transition-all ${i === step ? 'w-5 h-2 bg-violet-600' : i < step ? 'w-2 h-2 bg-violet-300' : 'w-2 h-2 bg-gray-200'}`} />
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="flex flex-col items-center text-center mb-5">
            <div className="mb-3">{current.icon}</div>
            <h2 className="text-xl font-bold text-gray-900">{current.title}</h2>
            <p className="text-xs text-gray-400 mt-1">{current.subtitle}</p>
          </div>
          <div className="text-left">{current.body}</div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-100 px-6 py-4 flex items-center justify-between gap-3">
          <button onClick={onDone} className="text-xs text-gray-400 hover:text-gray-600 transition-colors">
            {isLast ? '' : 'Skip setup'}
          </button>
          <div className="flex gap-2">
            {!isFirst && (
              <button onClick={() => setStep(s => s - 1)}
                className="flex items-center gap-1 px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                <ChevronLeft size={15} /> Back
              </button>
            )}
            <button onClick={() => isLast ? onDone() : setStep(s => s + 1)}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 transition-colors">
              {isLast ? 'Go to dashboard' : step === 0 ? "Let's go"  : 'Next'}
              {!isLast && <ChevronRight size={15} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const URGENCY_COLOR = {
  high:   { bg: '#fef2f2', border: '#fca5a5', text: '#dc2626', label: 'High' },
  medium: { bg: '#fffbeb', border: '#fcd34d', text: '#92400e', label: 'Medium' },
  low:    { bg: '#f0fdf4', border: '#86efac', text: '#16a34a', label: 'Low' },
};

const SOURCE_LABEL = {
  phone: 'Phone Call',
  web:   'Web Form',
  sms:   'Text Message',
};

function timeAgo(ts) {
  if (!ts) return '—';
  const diff = Date.now() - new Date(ts).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7)  return `${d}d ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d > 365 ? 'numeric' : undefined });
}

function fmtFull(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function formatDuration(secs) {
  const s = secs || 0;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

const PRIORITY_DOT = {
  high:   'bg-red-400',
  medium: 'bg-amber-400',
  low:    'bg-gray-300',
};
const CATEGORY_LABEL = {
  evidence: 'Evidence', witness: 'Witness', document: 'Document',
  expert: 'Expert', medical: 'Medical', financial: 'Financial',
  digital: 'Digital', court_record: 'Court Record', deposition: 'Deposition',
};

function GatherRow({ item, caseId, onToggle, onDelete }) {
  return (
    <div className={`flex items-start gap-2 px-2 py-1.5 rounded-lg group transition-colors ${item.gathered ? 'opacity-50' : 'hover:bg-gray-50'}`}>
      <button className="mt-0.5 flex-shrink-0" onClick={() => onToggle(caseId, item.id, !item.gathered)}>
        <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
          item.gathered ? 'bg-green-500 border-green-500' : 'border-gray-300 hover:border-violet-400'
        }`}>
          {item.gathered && <Check size={10} className="text-white" />}
        </div>
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${PRIORITY_DOT[item.priority] || PRIORITY_DOT.medium}`} />
          <p className={`text-xs font-medium text-gray-800 ${item.gathered ? 'line-through' : ''}`}>{item.item}</p>
          {item.category && (
            <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
              {CATEGORY_LABEL[item.category] || item.category}
            </span>
          )}
          {item.ai_suggested && (
            <span className="text-[10px] px-1.5 py-0.5 bg-violet-50 text-violet-500 rounded">AI</span>
          )}
        </div>
        {item.notes && <p className="text-[11px] text-gray-400 mt-0.5 pl-3">{item.notes}</p>}
      </div>
      <button onClick={() => onDelete(caseId, item.id)}
        className="flex-shrink-0 opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 transition-all">
        <Trash2 size={12} />
      </button>
    </div>
  );
}

export default function AttorneyDashboard() {
  const nav = useNavigate();
  const [attorney, setAttorney]         = useState(null);
  const [leads, setLeads]               = useState([]);
  const [myLeads, setMyLeads]           = useState([]);
  const [voicemails, setVoicemails]     = useState([]);
  const [phoneSettings, setPhoneSettings] = useState(null);
  const [phoneSaving, setPhoneSaving]   = useState(false);
  const [phoneSaved, setPhoneSaved]     = useState(false);
  const [phoneFetched, setPhoneFetched] = useState(false);
  const [loading, setLoading]           = useState(true);
  const [claiming, setClaiming]         = useState(null);
  const [error, setError]               = useState('');
  const [tab, setTab]                   = useState('home');
  const [connectors, setConnectors]     = useState([]);
  const [inboundUrl, setInboundUrl]     = useState('');
  const [newConn, setNewConn]           = useState({ label:'', platform:'webhook', url:'', secret:'' });
  const [connSaving, setConnSaving]     = useState(false);
  const [connCopied, setConnCopied]     = useState(false);
  const [testResult, setTestResult]     = useState({});
  const [devices, setDevices]           = useState([]);
  const [showDevices, setShowDevices]   = useState(false);
  const [expanded, setExpanded]         = useState(null);
  const [lawQuestion, setLawQuestion]       = useState('');
  const [lawAnswer, setLawAnswer]           = useState('');
  const [lawAngles, setLawAngles]           = useState([]);
  const [lawActiveAngle, setLawActiveAngle] = useState(0);
  const [lawCases, setLawCases]             = useState([]);
  const [lawLoading, setLawLoading]         = useState(false);
  const [lawHistory, setLawHistory]         = useState([]);
  const [showCleanup, setShowCleanup]       = useState(() => !localStorage.getItem('cleanup_dismissed'));
  const [cleanupExpanded, setCleanupExpanded] = useState(false);
  const [billingLoading, setBillingLoading]   = useState(false);
  const [billingStatus, setBillingStatus]     = useState(null);
  const [billingInvoices, setBillingInvoices] = useState([]);
  const [billingFetched, setBillingFetched]   = useState(false);
  const [upgrading, setUpgrading]             = useState(null);
  const [cancelling, setCancelling]           = useState(false);
  const [cancelConfirm, setCancelConfirm]     = useState(false);
  const [plans, setPlans]                     = useState([]);
  const [billingSaved, setBillingSaved]       = useState(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get('billing') === 'success' ? (p.get('plan') || 'pro') : null;
  });
  const [lastRefresh, setLastRefresh]   = useState(Date.now());
  const [fleetBots, setFleetBots]         = useState([]);
  const [fleetLoading, setFleetLoading]   = useState(false);
  const [fleetFetched, setFleetFetched]   = useState(false);
  const [fleetPatch, setFleetPatch]       = useState({});  // clientId → config JSON string
  const [fleetAvatarPicker, setFleetAvatarPicker] = useState(null); // clientId with picker open
  const [fleetAvatarUrl, setFleetAvatarUrl]       = useState('');
  const [fleetOwnerName, setFleetOwnerName]       = useState('');
  const [fleetVisits, setFleetVisits]             = useState({});  // clientId → recent checkins[]
  const [fleetVisitsOpen, setFleetVisitsOpen]     = useState(null); // clientId with panel open
  const [fleetRoamQR, setFleetRoamQR]             = useState({});  // clientId → { roamUrl, qrUrl }
  const [fleetRoamOpen, setFleetRoamOpen]         = useState(null); // clientId with QR panel open

  // Prospect engine
  const [prospectView, setProspectView]           = useState('search'); // 'search' | 'crm' | 'followups'
  const [prospectSearch, setProspectSearch]       = useState({ practice_area:'general', state:'', city:'', page:1 });
  const [searchResults, setSearchResults]         = useState([]);
  const [searchLoading, setSearchLoading]         = useState(false);
  const [searchError, setSearchError]             = useState('');
  const [selectedProspects, setSelectedProspects] = useState(new Set()); // source indices
  const [importSaving, setImportSaving]           = useState(false);
  const [importMsg, setImportMsg]                 = useState('');
  const [crmProspects, setCrmProspects]           = useState([]);
  const [crmLoading, setCrmLoading]               = useState(false);
  const [crmFetched, setCrmFetched]               = useState(false);
  const [crmFilter, setCrmFilter]                 = useState('all');
  const [prospectExpanded, setProspectExpanded]   = useState(null);
  const [composingFor, setComposingFor]           = useState(null); // prospect id
  const [prospectDraft, setProspectDraft]         = useState({}); // pid → {subject, body_html}
  const [draftLoading, setDraftLoading]           = useState({});
  const [sendingTo, setSendingTo]                 = useState(new Set());
  const [bulkSelected, setBulkSelected]           = useState(new Set()); // crm prospect ids
  const [bulkSending, setBulkSending]             = useState(false);
  const [followups, setFollowups]                 = useState([]);
  const [followupFetched, setFollowupFetched]     = useState(false);
  const [verifying, setVerifying]                 = useState({}); // email → bool
  const [verifyResult, setVerifyResult]           = useState({}); // email → result
  const [bulkSubject, setBulkSubject]             = useState('');
  const [bulkBodyText, setBulkBodyText]           = useState('');

  // Intelligence Engine
  const [intelligenceView, setIntelligenceView]   = useState('rules'); // 'rules' | 'queue' | 'log'
  const [firmRules, setFirmRules]                 = useState([]);
  const [rulesFetched, setRulesFetched]           = useState(false);
  const [rulesLoading, setRulesLoading]           = useState(false);
  const [newRuleForm, setNewRuleForm]             = useState({ category:'routing_rule', title:'', rule_text:'', applies_to:'', priority:5 });
  const [ruleFormOpen, setRuleFormOpen]           = useState(false);
  const [ruleSaving, setRuleSaving]               = useState(false);
  const [editingRuleId, setEditingRuleId]         = useState(null);
  const [editRuleText, setEditRuleText]           = useState('');
  const [reviewQueue, setReviewQueue]             = useState([]);
  const [queueLoading, setQueueLoading]           = useState(false);
  const [queueFetched, setQueueFetched]           = useState(false);
  const [pendingCount, setPendingCount]           = useState(0);
  const [queueFilter, setQueueFilter]             = useState('pending');
  const [reviewingId, setReviewingId]             = useState(null);
  const [overrideNotes, setOverrideNotes]         = useState('');
  const [correctionText, setCorrectionText]       = useState('');
  const [decisionLog, setDecisionLog]             = useState([]);
  const [logLoading, setLogLoading]               = useState(false);
  const [logFetched, setLogFetched]               = useState(false);

  // Evidence examination
  const [evidenceItems, setEvidenceItems]         = useState({});     // leadId → []
  const [evidenceUploading, setEvidenceUploading] = useState({});     // leadId → bool
  const [evidenceDragging, setEvidenceDragging]   = useState({});     // leadId → bool

  // Widget settings
  const [widgetSettings, setWidgetSettings]       = useState(null);
  const [widgetFetched, setWidgetFetched]         = useState(false);
  const [widgetSaving, setWidgetSaving]           = useState(false);
  const [widgetSaved, setWidgetSaved]             = useState(false);

  // Stats overview (home tab)
  const [stats, setStats]                         = useState(null);
  const [statsFetched, setStatsFetched]           = useState(false);

  // Lead status/notes inline editing
  const [leadStatus, setLeadStatus]               = useState({}); // token → attorney_status
  const [leadNotes, setLeadNotes]                 = useState({}); // token → notes text
  const [leadNotesDirty, setLeadNotesDirty]       = useState({}); // token → bool
  const [leadSaving, setLeadSaving]               = useState({}); // token → bool

  // Custom implementation requests
  const [customRequests, setCustomRequests]       = useState([]);
  const [requestsFetched, setRequestsFetched]     = useState(false);
  const [newRequestText, setNewRequestText]       = useState('');
  const [newRequestCategory, setNewRequestCategory] = useState('general');
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestSubmitMsg, setRequestSubmitMsg]   = useState('');

  // Enterprise multi-office
  const [enterpriseOffices, setEnterpriseOffices]         = useState([]);
  const [enterpriseAttorneys, setEnterpriseAttorneys]     = useState([]);
  const [enterpriseOverview, setEnterpriseOverview]       = useState(null);
  const [enterpriseFetched, setEnterpriseFetched]         = useState(false);
  const [enterpriseLoading, setEnterpriseLoading]         = useState(false);
  const [officeModalOpen, setOfficeModalOpen]             = useState(false);
  const [officeModalMode, setOfficeModalMode]             = useState('create'); // 'create' | 'edit'
  const [officeModalData, setOfficeModalData]             = useState({ name:'', state:'', state_code:'', city:'', address:'', phone_number:'', timezone:'America/New_York', overflow_office_id:'', overflow_after_hours:true });
  const [officeEditId, setOfficeEditId]                   = useState(null);
  const [officeSaving, setOfficeSaving]                   = useState(false);
  const [officeDeleteConfirm, setOfficeDeleteConfirm]     = useState(null); // office id
  const [assignAttorneyOffice, setAssignAttorneyOffice]   = useState({}); // token → officeId
  const [assignSaving, setAssignSaving]                   = useState({}); // token → bool
  const [enterpriseView, setEnterpriseView]               = useState('offices'); // 'offices' | 'sla' | 'attorneys' | 'report'
  const [reportData, setReportData]                       = useState(null);
  const [reportLoading, setReportLoading]                 = useState(false);
  const [reportFrom, setReportFrom]                       = useState(() => new Date(Date.now() - 30*86400000).toISOString().slice(0,10));
  const [reportTo, setReportTo]                           = useState(() => new Date().toISOString().slice(0,10));
  const [reportGroupBy, setReportGroupBy]                 = useState('office');
  const [reportOfficeId, setReportOfficeId]               = useState('');
  const [slaStats, setSlaStats]                           = useState([]);
  const [slaFetched, setSlaFetched]                       = useState(false);
  const [slaEditing, setSlaEditing]                       = useState(null); // office id
  const [slaForm, setSlaForm]                             = useState({ sla_hours: 4, escalation_email: '' });
  const [slaSaving, setSlaSaving]                         = useState(false);
  const [slaUnassigned, setSlaUnassigned]                 = useState({});
  const [slaAtRisk, setSlaAtRisk]                         = useState([]);
  const [slaBreached, setSlaBreached]                     = useState([]);
  const [slaBreachedOffice, setSlaBreachedOffice]         = useState(null); // office id being drilled into
  const [slaBreachedLoading, setSlaBreachedLoading]       = useState(false);
  const [capacityData, setCapacityData]                   = useState([]); // per-attorney load
  const [capacitySaving, setCapacitySaving]               = useState({}); // token → bool
  const [capacityEdits, setCapacityEdits]                 = useState({}); // token → string (draft value)
  const [allLeads, setAllLeads]                           = useState([]);
  const [allLeadsTotal, setAllLeadsTotal]                 = useState(0);
  const [allLeadsLoading, setAllLeadsLoading]             = useState(false);
  const [allLeadsOffset, setAllLeadsOffset]               = useState(0);
  const [allLeadsFilters, setAllLeadsFilters]             = useState({ status: '', attorney_token: '', office_id: '', from: '', to: '' });
  const [selectedLeads, setSelectedLeads]                 = useState(new Set());
  const [bulkAction, setBulkAction]                       = useState('');
  const [bulkStatus, setBulkStatus]                       = useState('');
  const [bulkAtty, setBulkAtty]                           = useState('');
  const [bulkRunning, setBulkRunning]                     = useState(false);
  const [bulkResult, setBulkResult]                       = useState(null);
  const [reassigning, setReassigning]                     = useState({}); // lead_token → bool
  const [reassignTarget, setReassignTarget]               = useState({}); // lead_token → attorney_token
  const [adminSaving, setAdminSaving]                     = useState({}); // attorney_token → bool
  const [secEvents, setSecEvents]                         = useState([]);
  const [secEventsTotal, setSecEventsTotal]               = useState(0);
  const [secEventsLoading, setSecEventsLoading]           = useState(false);
  const [secEventsFetched, setSecEventsFetched]           = useState(false);
  const [auditLogEntries, setAuditLogEntries]             = useState([]);
  const [auditLogTotal, setAuditLogTotal]                 = useState(0);
  const [auditLogLoading, setAuditLogLoading]             = useState(false);
  const [auditLogFetched, setAuditLogFetched]             = useState(false);
  const [auditLogOffset, setAuditLogOffset]               = useState(0);
  const [auditLogFilters, setAuditLogFilters]             = useState({ action: '', attorney_token: '', from: '', to: '' });
  const [auditLogActions, setAuditLogActions]             = useState([]);
  const [perfData, setPerfData]                           = useState([]);
  const [perfFirm, setPerfFirm]                           = useState({});
  const [perfLoading, setPerfLoading]                     = useState(false);
  const [perfFetched, setPerfFetched]                     = useState(false);
  const [perfFilters, setPerfFilters]                     = useState({ from: '', to: '', office_id: '', sort: 'leads_total' });
  const [analyticsEnabled, setAnalyticsEnabled]           = useState(null); // null=unknown, true/false
  const [analyticsEnabledAt, setAnalyticsEnabledAt]       = useState(null);
  const [analyticsToggling, setAnalyticsToggling]         = useState(false);
  const [analyticsAcknowledged, setAnalyticsAcknowledged] = useState(false);

  // Pro bono tracking
  const [proBonoLeads, setProBonoLeads]                   = useState([]);
  const [proBonoFetched, setProBonoFetched]               = useState(false);
  const [proBonoLoading, setProBonoLoading]               = useState(false);
  const [proBonoSummary, setProBonoSummary]               = useState({ years:[], by_type:[], by_attorney:[] });
  const [proBonoYear, setProBonoYear]                     = useState(new Date().getFullYear());
  const [proBonoAtty, setProBonoAtty]                     = useState('');
  const [proBonoTimeEntries, setProBonoTimeEntries]       = useState({}); // lead_token → entries[]
  const [proBonoTimeLoading, setProBonoTimeLoading]       = useState({});
  const [proBonoHourlyRate, setProBonoHourlyRate]         = useState(250);
  const [proBonoTimeForm, setProBonoTimeForm]             = useState(null); // lead_token | null
  const [proBonoTimeDraft, setProBonoTimeDraft]           = useState({ hours:'', hourly_rate:'', work_date:'', description:'' });
  const [proBonoTimeSaving, setProBonoTimeSaving]         = useState(false);

  // Intake scripts
  const [intakeScripts, setIntakeScripts]                 = useState([]);
  const [intakeScriptsFetched, setIntakeScriptsFetched]   = useState(false);
  const [intakeScriptsLoading, setIntakeScriptsLoading]   = useState(false);
  const [scriptSaving, setScriptSaving]                   = useState(false);
  const [scriptEditing, setScriptEditing]                 = useState(null); // null | 'new' | id
  const [scriptDraft, setScriptDraft]                     = useState({
    case_type_slug: '', script_name: '', empathy_line: '', description_prompt: '',
    extra_questions: [], urgency_keywords: '', active: true,
  });
  const [scriptExtraInput, setScriptExtraInput]           = useState('');

  // Escalation workflows
  const [escalationRules, setEscalationRules]             = useState([]);
  const [escalationFetched, setEscalationFetched]         = useState(false);
  const [escalationLoading, setEscalationLoading]         = useState(false);
  const [escalationStale, setEscalationStale]             = useState([]);
  const [escalationEvents, setEscalationEvents]           = useState([]);
  const [escalationEventsLoading, setEscalationEventsLoading] = useState(false);
  const [escalationSaving, setEscalationSaving]           = useState(false);
  const [showNewRuleForm, setShowNewRuleForm]             = useState(false);
  const [newRule, setNewRule]                             = useState({ rule_name:'', trigger_type:'unclaimed', threshold_hours:2, notify_target:'firm_admin', notify_email:'', office_id:'' });

  // Lead distribution rules
  const [distRules, setDistRules]               = useState([]);
  const [distFetched, setDistFetched]           = useState(false);
  const [distLoading, setDistLoading]           = useState(false);
  const [distSaving, setDistSaving]             = useState(false);
  const [distExpanded, setDistExpanded]         = useState(null); // rule id with open slot panel
  const [distLoadStats, setDistLoadStats]       = useState({}); // rule_id → [{attorney_name, active_leads, max_capacity, ...}]
  const [distLoadFetching, setDistLoadFetching] = useState({});
  const [showDistForm, setShowDistForm]         = useState(false);
  const [distDraft, setDistDraft]               = useState({ rule_name:'', method:'round_robin', case_type_slug:'', office_id:'', priority:0 });
  const [distSlotDraft, setDistSlotDraft]       = useState({}); // rule_id → { attorney_token, weight, max_capacity }

  // Conflict of interest
  const [conflictParties, setConflictParties]       = useState([]);
  const [conflictPartyTotal, setConflictPartyTotal] = useState(0);
  const [conflictPartyPage, setConflictPartyPage]   = useState(0);
  const [conflictFetched, setConflictFetched]       = useState(false);
  const [conflictLoading, setConflictLoading]       = useState(false);
  const [conflictHits, setConflictHits]             = useState([]);
  const [conflictHitsFetched, setConflictHitsFetched] = useState(false);
  const [conflictHitsLoading, setConflictHitsLoading] = useState(false);
  const [conflictSaving, setConflictSaving]         = useState(false);
  const [conflictTab, setConflictTab]               = useState('hits'); // 'hits' | 'parties' | 'search'
  const [conflictSearch, setConflictSearch]         = useState({ name:'', phone:'', email:'' });
  const [conflictSearchResult, setConflictSearchResult] = useState(null);
  const [conflictSearching, setConflictSearching]   = useState(false);
  const [conflictPartyFilter, setConflictPartyFilter] = useState({ q:'', party_type:'' });
  const [conflictPartyForm, setConflictPartyForm]   = useState(false);
  const [conflictPartyDraft, setConflictPartyDraft] = useState({ full_name:'', party_type:'client', phone:'', email:'', case_ref:'', case_type:'', notes:'', aliases:'' });
  const [conflictResolvingId, setConflictResolvingId] = useState(null);
  const [conflictResolution, setConflictResolution] = useState('');

  // Availability & OOO — own attorney view
  const [myAvailability, setMyAvailability]   = useState(null);
  const [myOOO, setMyOOO]                     = useState([]);
  const [availFetched, setAvailFetched]        = useState(false);
  const [availSaving, setAvailSaving]          = useState(false);
  const [availDraft, setAvailDraft]            = useState({ accepting_leads: true, daily_lead_cap: '', timezone: 'America/New_York', working_hours: [] });
  const [oooDraft, setOooDraft]                = useState({ start_date: '', end_date: '', reason: '', backup_attorney: '' });
  const [oooSaving, setOooSaving]              = useState(false);
  // Admin fleet view
  const [availFleet, setAvailFleet]            = useState([]);
  const [availFleetFetched, setAvailFleetFetched] = useState(false);
  const [availFleetLoading, setAvailFleetLoading] = useState(false);
  const [availView, setAvailView]              = useState('fleet'); // 'fleet' | 'mine'
  const WEEKDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  // Follow-up sequences (enterprise auto-drip)
  const [followupSeqs, setFollowupSeqs]           = useState([]);
  const [seqsFetched, setSeqsFetched]             = useState(false);
  const [seqsLoading, setSeqsLoading]             = useState(false);
  const [followupSaving, setFollowupSaving]       = useState(false);
  const [myFollowupTasks, setMyFollowupTasks]     = useState([]);
  const [followupTasksFetched, setFollowupTasksFetched] = useState(false);
  const [showSeqForm, setShowSeqForm]             = useState(false);
  const [seqDraft, setSeqDraft]                   = useState({ name:'', description:'', trigger_status:'new', auto_enroll:false, case_type_slug:'', steps:[] });
  const [seqStepDraft, setSeqStepDraft]           = useState({ day_offset:'1', step_type:'task', title:'', body:'' });
  const [followupView, setFollowupView]           = useState('tasks'); // 'tasks' | 'sequences'
  const [enrollTarget, setEnrollTarget]           = useState({}); // seqId → lead_token
  const [enrollSaving, setEnrollSaving]           = useState({});

  // AI Lead Scoring
  const [leadScores, setLeadScores]         = useState([]);
  const [scoreTotal, setScoreTotal]         = useState(0);
  const [scoreDistrib, setScoreDistrib]     = useState(null);
  const [scoresFetched, setScoresFetched]   = useState(false);
  const [scoresLoading, setScoresLoading]   = useState(false);
  const [scoresTier, setScoresTier]         = useState('all');
  const [rescoring, setRescoring]           = useState({});
  const [bulkRescoring, setBulkRescoring]   = useState(false);

  // Lead deduplication
  const [dupePairs, setDupePairs]         = useState([]);
  const [dupeStats, setDupeStats]         = useState(null);
  const [dupeFetched, setDupeFetched]     = useState(false);
  const [dupeLoading, setDupeLoading]     = useState(false);
  const [dupeStatus, setDupeStatus]       = useState('pending');
  const [mergingId, setMergingId]         = useState(null);
  const [dismissingId, setDismissingId]   = useState(null);
  const [dupeScanning, setDupeScanning]   = useState(false);

  // Firm broadcasts
  const [broadcasts, setBroadcasts]                 = useState([]);
  const [broadcastsFetched, setBroadcastsFetched]   = useState(false);
  const [broadcastsLoading, setBroadcastsLoading]   = useState(false);
  const [broadcastUnread, setBroadcastUnread]       = useState(0);
  const [showBroadcastForm, setShowBroadcastForm]   = useState(false);
  const [broadcastDraft, setBroadcastDraft]         = useState({ title: '', body: '', type: 'info', target: 'all', target_value: '', send_email: false });
  const [broadcastSaving, setBroadcastSaving]       = useState(false);
  const [expandedBroadcast, setExpandedBroadcast]   = useState(null);
  const [broadcastReads, setBroadcastReads]         = useState({});
  const [broadcastReadsLoading, setBroadcastReadsLoading] = useState({});

  // Source analytics
  const [analyticsData, setAnalyticsData]         = useState(null);
  const [analyticsFetched, setAnalyticsFetched]   = useState(false);
  const [analyticsLoading, setAnalyticsLoading]   = useState(false);
  const [analyticsDays, setAnalyticsDays]         = useState(30);
  const [analyticsBreakBy, setAnalyticsBreakBy]   = useState('case_type'); // 'case_type' | 'office'
  const [analyticsView, setAnalyticsView]         = useState('sources');   // 'sources' | 'funnel' | 'trends' | 'breakdown'

  // Document templates
  const [docTemplates, setDocTemplates]           = useState([]);
  const [docTemplatesFetched, setDocTemplatesFetched] = useState(false);
  const [docTemplatesLoading, setDocTemplatesLoading] = useState(false);
  const [showDocForm, setShowDocForm]             = useState(false);
  const [docDraft, setDocDraft]                   = useState({ name: '', category: 'general', description: '', template_body: '' });
  const [docSaving, setDocSaving]                 = useState(false);
  const [docEditId, setDocEditId]                 = useState(null);
  const [docGenModal, setDocGenModal]             = useState(null);  // { template, leadToken }
  const [docGenerating, setDocGenerating]         = useState(false);
  const [docGenResult, setDocGenResult]           = useState(null);  // generated body text
  const [docGenLeadToken, setDocGenLeadToken]     = useState('');
  const [docCopied, setDocCopied]                 = useState(false);

  // Lead activity timeline
  const [leadTimeline, setLeadTimeline]             = useState({});  // token → events[]
  const [timelineFetching, setTimelineFetching]     = useState({});  // token → bool
  const [timelineNoteText, setTimelineNoteText]     = useState({});  // token → string
  const [timelineNoteSaving, setTimelineNoteSaving] = useState({});  // token → bool
  const [activityFeed, setActivityFeed]             = useState([]);
  const [activityFeedTotal, setActivityFeedTotal]   = useState(0);
  const [activityFeedFetched, setActivityFeedFetched] = useState(false);
  const [activityFeedLoading, setActivityFeedLoading] = useState(false);
  const [activityFeedType, setActivityFeedType]     = useState('');
  const [activityFeedOffset, setActivityFeedOffset] = useState(0);

  // Workflow automation
  const [workflowRules, setWorkflowRules]               = useState([]);
  const [workflowFetched, setWorkflowFetched]           = useState(false);
  const [workflowLoading, setWorkflowLoading]           = useState(false);
  const [workflowExecs, setWorkflowExecs]               = useState([]);
  const [workflowExecsFetched, setWorkflowExecsFetched] = useState(false);
  const [workflowExecsLoading, setWorkflowExecsLoading] = useState(false);
  const [showWorkflowForm, setShowWorkflowForm]         = useState(false);
  const [workflowEditId, setWorkflowEditId]             = useState(null);
  const [workflowDraft, setWorkflowDraft]               = useState({
    name: '', description: '', trigger_on: 'lead_created', conditions: [], actions: [], priority: 50,
  });
  const [workflowSaving, setWorkflowSaving]             = useState(false);
  const [workflowToggles, setWorkflowToggles]           = useState({});

  // Attorney scorecards
  const [scorecards, setScorecards]               = useState([]);
  const [scorecardsFetched, setScorecardsFetched] = useState(false);
  const [scorecardsLoading, setScorecardsLoading] = useState(false);
  const [scorecardsDays, setScorecardsDays]       = useState(30);
  const [selectedScorecard, setSelectedScorecard] = useState(null);
  const [scorecardDetail, setScorecardDetail]     = useState(null);
  const [scorecardDetailLoading, setScorecardDetailLoading] = useState(false);

  // Lead tags
  const [tagStats, setTagStats]               = useState([]);
  const [tagStatsFetched, setTagStatsFetched] = useState(false);
  const [tagStatsLoading, setTagStatsLoading] = useState(false);
  const [tagStatsDays, setTagStatsDays]       = useState(90);
  const [leadTags, setLeadTags]               = useState({});     // token → string[]
  const [tagInputs, setTagInputs]             = useState({});     // token → current input string
  const [tagSaving, setTagSaving]             = useState({});     // token → bool
  const [allLeadsTagFilter, setAllLeadsTagFilter] = useState('');

  // ── Form Builder (Feature 15) ─────────────────────────────────────────────
  const [forms, setForms]                         = useState([]);
  const [formsFetched, setFormsFetched]           = useState(false);
  const [formsLoading, setFormsLoading]           = useState(false);
  const [formEditor, setFormEditor]               = useState(null);
  const [formEditorSaving, setFormEditorSaving]   = useState(false);
  const [formDetail, setFormDetail]               = useState(null);
  const [formDetailLoading, setFormDetailLoading] = useState(false);
  const [formSubmissions, setFormSubmissions]     = useState([]);
  const [formAnalytics, setFormAnalytics]         = useState(null);

  // ── Client Portal (Feature 16) ────────────────────────────────────────────
  const [portalLinks, setPortalLinks]             = useState([]);
  const [portalLinksFetched, setPortalLinksFetched] = useState(false);
  const [portalLinksLoading, setPortalLinksLoading] = useState(false);
  const [portalLinksTotal, setPortalLinksTotal]   = useState(0);
  const [leadPortalLinks, setLeadPortalLinks]     = useState({});   // leadToken → links[]
  const [portalLinkCreating, setPortalLinkCreating] = useState({}); // leadToken → bool

  // ── CSV Import (Feature 17) ───────────────────────────────────────────────
  const [importJobs, setImportJobs]               = useState([]);
  const [importJobsFetched, setImportJobsFetched] = useState(false);
  const [importJobsLoading, setImportJobsLoading] = useState(false);
  const [importStep, setImportStep]               = useState(0);   // 0=list,1=upload,2=map,3=confirm,4=done
  const [importFile, setImportFile]               = useState(null);
  const [importPreview, setImportPreview]         = useState(null); // {headers, sample, total, suggested, fields}
  const [importFieldMap, setImportFieldMap]       = useState({});
  const [importRunning, setImportRunning]         = useState(false);
  const [importResult, setImportResult]           = useState(null); // {job_id, total}
  const [importJobDetail, setImportJobDetail]     = useState(null);

  // ── Reports (Feature 18) ──────────────────────────────────────────────────
  const [reportsFetched, setReportsFetched]       = useState(false);
  const [reportsLoading, setReportsLoading]       = useState(false);
  const [reportsDays, setReportsDays]             = useState(30);
  const [reportSummary, setReportSummary]         = useState(null);
  const [reportFunnel, setReportFunnel]           = useState([]);
  const [reportDaily, setReportDaily]             = useState([]);
  const [reportBreakdown, setReportBreakdown]     = useState({});
  const [reportDim, setReportDim]                 = useState('source');
  const [reportExporting, setReportExporting]     = useState(false);

  // ── Referral Tracking (Feature 24) ────────────────────────────────────────
  const [referrals, setReferrals]               = useState([]);
  const [referralTotal, setReferralTotal]       = useState(0);
  const [referralFetched, setReferralFetched]   = useState(false);
  const [referralLoading, setReferralLoading]   = useState(false);
  const [referralStats, setReferralStats]       = useState(null);
  const [referralLeader, setReferralLeader]     = useState([]);
  const [referralDays, setReferralDays]         = useState(30);
  const [referralStatusFilter, setReferralStatusFilter] = useState('all');
  const [referralCompose, setReferralCompose]   = useState(false);
  const [referralSaving, setReferralSaving]     = useState(false);
  const [referralEditing, setReferralEditing]   = useState(null);

  // ── Document Manager (Feature 25) ─────────────────────────────────────────
  const [docs, setDocs]                         = useState([]);
  const [docsTotal, setDocsTotal]               = useState(0);
  const [docsFetched, setDocsFetched]           = useState(false);
  const [docsLoading, setDocsLoading]           = useState(false);
  const [docsLeadFilter, setDocsLeadFilter]     = useState('');
  const [docsUploading, setDocsUploading]       = useState({});

  // ── Notification Center (Feature 23) ──────────────────────────────────────
  const [notifications, setNotifications]       = useState([]);
  const [notifUnread, setNotifUnread]           = useState(0);
  const [notifOpen, setNotifOpen]               = useState(false);
  const [notifLoading, setNotifLoading]         = useState(false);
  const [notifFetched, setNotifFetched]         = useState(false);

  // ── Role & Permission Manager (Feature 22) ────────────────────────────────
  const [roles, setRoles]                   = useState([]);
  const [rolesFetched, setRolesFetched]     = useState(false);
  const [rolesLoading, setRolesLoading]     = useState(false);
  const [roleScopes, setRoleScopes]         = useState([]);
  const [roleEditor, setRoleEditor]         = useState(null);
  const [roleSaving, setRoleSaving]         = useState(false);
  const [roleAttnys, setRoleAttnys]         = useState([]);
  const [roleAttnysLoading, setRoleAttnysLoading] = useState(false);
  const [roleAssignOpen, setRoleAssignOpen] = useState(null);

  // ── Appointment Scheduler (Feature 21) ────────────────────────────────────
  const [appointments, setAppointments]           = useState([]);
  const [apptTotal, setApptTotal]                 = useState(0);
  const [apptFetched, setApptFetched]             = useState(false);
  const [apptLoading, setApptLoading]             = useState(false);
  const [apptStatusFilter, setApptStatusFilter]   = useState('scheduled');
  const [apptCompose, setApptCompose]             = useState(false);
  const [apptSaving, setApptSaving]               = useState(false);
  const [apptEditing, setApptEditing]             = useState(null);

  // ── Outreach Hub (Feature 20) ─────────────────────────────────────────────
  const [outreachMsgs, setOutreachMsgs]             = useState([]);
  const [outreachTotal, setOutreachTotal]           = useState(0);
  const [outreachFetched, setOutreachFetched]       = useState(false);
  const [outreachLoading, setOutreachLoading]       = useState(false);
  const [outreachChannel, setOutreachChannel]       = useState('all');
  const [outreachTemplates, setOutreachTemplates]   = useState([]);
  const [outreachTplFetched, setOutreachTplFetched] = useState(false);
  const [outreachCompose, setOutreachCompose]       = useState(false);
  const [outreachTplEditor, setOutreachTplEditor]   = useState(null);
  const [outreachSending, setOutreachSending]       = useState(false);
  const [outreachTplSaving, setOutreachTplSaving]   = useState(false);

  // ── Webhooks (Feature 19) ─────────────────────────────────────────────────
  const [webhooks, setWebhooks]                   = useState([]);
  const [webhooksFetched, setWebhooksFetched]     = useState(false);
  const [webhooksLoading, setWebhooksLoading]     = useState(false);
  const [webhookEditor, setWebhookEditor]         = useState(null); // null | 'new' | hook obj
  const [webhookSaving, setWebhookSaving]         = useState(false);
  const [webhookDeliveries, setWebhookDeliveries] = useState({}); // id → deliveries[]
  const [webhookDeliveryOpen, setWebhookDeliveryOpen] = useState(null); // webhook id

  // Email outreach
  const [emailContacts, setEmailContacts]   = useState([]);
  const [emailContactTotal, setEmailContactTotal] = useState(0);
  const [emailHistory, setEmailHistory]     = useState([]);
  const [emailHistoryFetched, setEmailHistoryFetched] = useState(false);
  const [emailAudience, setEmailAudience]   = useState('all');
  const [emailSubject, setEmailSubject]     = useState('');
  const [emailBodyHtml, setEmailBodyHtml]   = useState('');
  const [emailBodyText, setEmailBodyText]   = useState('');
  const [emailFromName, setEmailFromName]   = useState('');
  const [emailReplyTo, setEmailReplyTo]     = useState('');
  const [emailPurpose, setEmailPurpose]     = useState('');
  const [emailComposing, setEmailComposing] = useState(false);
  const [emailSending, setEmailSending]     = useState(false);
  const [emailPreviewed, setEmailPreviewed] = useState(false);
  const [emailSentMsg, setEmailSentMsg]     = useState('');
  const [emailTab, setEmailTab]             = useState('compose'); // 'compose' | 'history'

  // Case Audit — closed cases
  const [auditCases, setAuditCases]       = useState([]);
  const [auditCounts, setAuditCounts]     = useState({ high: 0, medium: 0, low: 0, unanalyzed: 0 });
  const [auditLoading, setAuditLoading]   = useState(false);
  const [auditFetched, setAuditFetched]   = useState(false);
  const [auditExpanded, setAuditExpanded] = useState(null);
  const [auditBatching, setAuditBatching] = useState(false);
  // Case Audit — active / ongoing cases
  const [auditView, setAuditView]             = useState('active'); // 'active' | 'closed'
  const [activeCases, setActiveCases]         = useState([]);
  const [activeLoading, setActiveLoading]     = useState(false);
  const [activeFetched, setActiveFetched]     = useState(false);
  const [activeExpanded, setActiveExpanded]   = useState(null);
  const [gatherItems, setGatherItems]         = useState({}); // caseId → items[]
  const [gatherLoading, setGatherLoading]     = useState({}); // caseId → bool
  const [predicting, setPredicting]           = useState({}); // caseId → bool
  const [newCaseOpen, setNewCaseOpen]         = useState(false);
  const [newCaseForm, setNewCaseForm]         = useState({
    title:'', case_number:'', client_name:'', practice_area:'',
    court_name:'', opposing_counsel:'', filed_date:'', facts:'', summary:'',
  });
  const [newCaseSaving, setNewCaseSaving]     = useState(false);
  const [addItemText, setAddItemText]         = useState({}); // caseId → text
  const [addItemPri, setAddItemPri]           = useState({}); // caseId → priority

  // Pre-made professional avatars — $0.99 each
  const AVATAR_STORE = [
    { id:'a1',  url:'https://i.pravatar.cc/150?img=1',  label:'Professional #1' },
    { id:'a2',  url:'https://i.pravatar.cc/150?img=3',  label:'Professional #2' },
    { id:'a3',  url:'https://i.pravatar.cc/150?img=5',  label:'Professional #3' },
    { id:'a4',  url:'https://i.pravatar.cc/150?img=7',  label:'Professional #4' },
    { id:'a5',  url:'https://i.pravatar.cc/150?img=12', label:'Professional #5' },
    { id:'a6',  url:'https://i.pravatar.cc/150?img=16', label:'Professional #6' },
    { id:'a7',  url:'https://i.pravatar.cc/150?img=20', label:'Professional #7' },
    { id:'a8',  url:'https://i.pravatar.cc/150?img=21', label:'Professional #8' },
    { id:'a9',  url:'https://i.pravatar.cc/150?img=25', label:'Professional #9' },
    { id:'a10', url:'https://i.pravatar.cc/150?img=27', label:'Professional #10' },
    { id:'a11', url:'https://i.pravatar.cc/150?img=33', label:'Professional #11' },
    { id:'a12', url:'https://i.pravatar.cc/150?img=35', label:'Professional #12' },
  ];

  // Available bot tools — simple capabilities any bot can have
  const FLEET_TOOLS = [
    { id: 'translator', emoji: '🌐', label: 'Translator' },
    { id: 'math',       emoji: '🧮', label: 'Math Helper' },
    { id: 'writing',    emoji: '✍️', label: 'Writing' },
    { id: 'quiz',       emoji: '🎓', label: 'Quiz Mode' },
    { id: 'recipes',    emoji: '🍳', label: 'Recipes' },
    { id: 'jokes',      emoji: '😂', label: 'Fun & Jokes' },
    { id: 'booking',    emoji: '📅', label: 'Appointments' },
    { id: 'faq',        emoji: '❓', label: 'FAQ Mode' },
    { id: 'tutor',      emoji: '📚', label: 'Tutor' },
    { id: 'guide',      emoji: '🗺️', label: 'Step Guide' },
  ];

  const [vips, setVips]                 = useState([]);
  const [vipLabel, setVipLabel]         = useState('');
  const [vipPhone, setVipPhone]         = useState('');
  const [vipSaving, setVipSaving]       = useState(false);
  const [vipError, setVipError]         = useState('');

  // Do Not Disturb — resets daily automatically
  const [dnd, setDnd]                   = useState(false);
  const [dndLoading, setDndLoading]     = useState(false);
  // Onboarding wizard (starter tier only, shown on first login)
  const [showWizard, setShowWizard]     = useState(false);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch('/api/attorney/me', { credentials: 'include' });
      if (res.status === 401) { nav('/attorney/login'); return; }
      const data = await res.json();
      setAttorney(data);
      // Show onboarding wizard for starter attorneys who haven't seen it yet
      if (data.plan === 'starter' && !localStorage.getItem('onboarding_done')) {
        setShowWizard(true);
      }
    } catch {
      nav('/attorney/login');
    }
  }, [nav]);

  const fetchDnd = useCallback(async () => {
    try {
      const res = await fetch('/api/attorney/dnd', { credentials: 'include' });
      if (res.ok) { const d = await res.json(); setDnd(d.dnd); }
    } catch {}
  }, []);

  const toggleDnd = useCallback(async () => {
    setDndLoading(true);
    try {
      const res = await fetch('/api/attorney/dnd', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !dnd }),
      });
      if (res.ok) { const d = await res.json(); setDnd(d.dnd); }
    } catch {} finally { setDndLoading(false); }
  }, [dnd]);

  const dismissWizard = useCallback(() => {
    localStorage.setItem('onboarding_done', '1');
    setShowWizard(false);
  }, []);

  const fetchLeads = useCallback(async () => {
    try {
      const res = await fetch('/api/attorney/leads', { credentials: 'include' });
      if (res.status === 401) { nav('/attorney/login'); return; }
      const data = await res.json();
      setLeads(data.available  || []);
      setMyLeads(data.mine     || []);
      setLastRefresh(Date.now());
    } catch {
      setError('Could not load leads.');
    } finally {
      setLoading(false);
    }
  }, [nav]);

  const fetchFleet = useCallback(async () => {
    setFleetLoading(true);
    try {
      const res = await fetch('/api/fleet', { credentials: 'include' });
      const data = await res.json();
      setFleetBots(data.bots || []);
      setFleetFetched(true);
    } catch { /* ignore */ } finally { setFleetLoading(false); }
  }, []);

  const fetchVoicemails = useCallback(async () => {
    try {
      const res = await fetch('/api/attorney/voicemails', { credentials: 'include' });
      if (res.ok) setVoicemails((await res.json()).voicemails || []);
    } catch {}
  }, []);

  const fetchPhoneSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/attorney/phone-settings', { credentials: 'include' });
      if (res.ok) { setPhoneSettings(await res.json()); setPhoneFetched(true); }
    } catch {}
  }, []);

  const savePhoneSettings = async (updates) => {
    setPhoneSaving(true);
    try {
      const res = await fetch('/api/attorney/phone-settings', {
        method: 'PUT', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const data = await res.json();
        setPhoneSettings(prev => ({ ...prev, ...updates, webhook_url: data.webhook_url, status_url: data.status_url }));
        setPhoneSaved(true);
        setTimeout(() => setPhoneSaved(false), 3000);
      }
    } finally { setPhoneSaving(false); }
  };

  const fetchWidgetSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/widget-settings', { credentials: 'include' });
      if (res.ok) { setWidgetSettings(await res.json()); setWidgetFetched(true); }
    } catch {}
  }, []);

  const saveWidgetSettings = async (updates) => {
    setWidgetSaving(true);
    try {
      const res = await fetch('/api/widget-settings', {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        setWidgetSettings(prev => ({ ...prev, ...updates }));
        setWidgetSaved(true);
        setTimeout(() => setWidgetSaved(false), 3000);
      }
    } finally { setWidgetSaving(false); }
  };

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/attorney/stats', { credentials: 'include' });
      if (res.ok) { setStats(await res.json()); setStatsFetched(true); }
    } catch {}
  }, []);

  const updateLead = async (token, updates) => {
    setLeadSaving(p => ({ ...p, [token]: true }));
    try {
      const res = await fetch(`/api/attorney/leads/${token}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const { lead } = await res.json();
        setMyLeads(prev => prev.map(l => l.lead_token === token ? { ...l, ...lead } : l));
        if ('attorney_status' in updates) setLeadStatus(p => ({ ...p, [token]: updates.attorney_status }));
        if ('notes' in updates) setLeadNotesDirty(p => ({ ...p, [token]: false }));
      }
    } finally { setLeadSaving(p => ({ ...p, [token]: false })); }
  };

  const fetchDevices = useCallback(async () => {
    const res = await fetch('/api/attorney/trusted-devices', { credentials: 'include' });
    if (res.ok) setDevices((await res.json()).devices || []);
  }, []);

  const fetchVips = useCallback(async () => {
    const res = await fetch('/api/attorney/vip-contacts', { credentials: 'include' });
    if (res.ok) setVips((await res.json()).vips || []);
  }, []);

  const addVip = async (e) => {
    e.preventDefault();
    setVipError('');
    if (!vipPhone.trim()) { setVipError('Phone number is required.'); return; }
    setVipSaving(true);
    try {
      const res = await fetch('/api/attorney/vip-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ label: vipLabel || 'VIP', phone: vipPhone }),
      });
      const data = await res.json();
      if (!res.ok) { setVipError(data.error || 'Could not save.'); return; }
      setVips(data.vips);
      setVipLabel('');
      setVipPhone('');
    } catch {
      setVipError('Network error — please try again.');
    } finally {
      setVipSaving(false);
    }
  };

  const removeVip = async (idx) => {
    const res = await fetch(`/api/attorney/vip-contacts/${idx}`, {
      method: 'DELETE', credentials: 'include',
    });
    if (res.ok) setVips((await res.json()).vips || []);
  };

  const fetchConnectors = useCallback(async () => {
    try {
      const res = await fetch('/api/connectors', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      setConnectors(data.connectors || []);
      setInboundUrl(data.inbound_url || '');
    } catch {}
  }, []);

  const addConnector = async () => {
    if (!newConn.url) return;
    setConnSaving(true);
    try {
      await fetch('/api/connectors', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newConn) });
      setNewConn({ label:'', platform:'webhook', url:'', secret:'' });
      fetchConnectors();
    } finally { setConnSaving(false); }
  };

  const toggleConnector = async (id, enabled) => {
    await fetch(`/api/connectors/${id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !enabled }) });
    fetchConnectors();
  };

  const deleteConnector = async (id) => {
    await fetch(`/api/connectors/${id}`, { method: 'DELETE', credentials: 'include' });
    fetchConnectors();
  };

  const testConnector = async (id) => {
    setTestResult(p => ({ ...p, [id]: 'testing' }));
    try {
      const res = await fetch(`/api/connectors/${id}/test`, { method: 'POST', credentials: 'include' });
      const d = await res.json();
      setTestResult(p => ({ ...p, [id]: d.ok ? 'ok' : `fail:${d.status}` }));
    } catch { setTestResult(p => ({ ...p, [id]: 'error' })); }
  };

  const copyInbound = () => {
    navigator.clipboard.writeText(inboundUrl);
    setConnCopied(true);
    setTimeout(() => setConnCopied(false), 2000);
  };

  const openBillingPortal = async () => {
    setBillingLoading(true);
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST', credentials: 'include' });
      const d = await res.json();
      if (d.url) window.location.href = d.url;
      else alert(d.error || 'Billing portal unavailable');
    } catch { alert('Could not open billing portal'); }
    finally { setBillingLoading(false); }
  };

  const fetchBillingStatus = async () => {
    try {
      const [statusRes, invoicesRes, plansRes] = await Promise.all([
        fetch('/api/billing/status', { credentials: 'include' }),
        fetch('/api/billing/invoices', { credentials: 'include' }),
        fetch('/api/plans'),
      ]);
      if (statusRes.ok)   setBillingStatus(await statusRes.json());
      if (invoicesRes.ok) setBillingInvoices((await invoicesRes.json()).invoices || []);
      if (plansRes.ok)    setPlans(await plansRes.json());
      setBillingFetched(true);
    } catch (e) {
      console.error('fetchBillingStatus:', e.message);
      setBillingFetched(true);
    }
  };

  const handleUpgrade = async (planKey) => {
    if (upgrading) return;
    setUpgrading(planKey);
    try {
      const res = await fetch('/api/billing/upgrade', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planKey }),
      });
      const d = await res.json();
      if (d.url) { window.location.href = d.url; return; }
      if (d.success) { await fetchBillingStatus(); await fetchMe(); }
      else alert(d.error || 'Upgrade failed');
    } catch { alert('Upgrade failed'); }
    finally { setUpgrading(null); }
  };

  const handleCancel = async () => {
    if (!cancelConfirm) { setCancelConfirm(true); return; }
    setCancelling(true);
    try {
      const res = await fetch('/api/billing/cancel', { method: 'POST', credentials: 'include' });
      const d = await res.json();
      if (d.success) { setCancelConfirm(false); await fetchBillingStatus(); }
      else alert(d.error || 'Cancellation failed');
    } catch { alert('Cancellation failed'); }
    finally { setCancelling(false); }
  };

  const handleUpdatePayment = async () => {
    setBillingLoading(true);
    try {
      const res = await fetch('/api/billing/update-payment', { method: 'POST', credentials: 'include' });
      const d = await res.json();
      if (d.url) { window.location.href = d.url; return; }
      if (d.manual) { alert(d.message); return; }
      alert(d.error || 'Unable to update payment method');
    } catch { alert('Unable to update payment method'); }
    finally { setBillingLoading(false); }
  };

  const runProspectSearch = async (overrides = {}) => {
    setSearchLoading(true);
    setSearchError('');
    setSelectedProspects(new Set());
    const params = { ...prospectSearch, ...overrides };
    try {
      const res = await fetch('/api/firm/prospect/search', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const d = await res.json();
      if (d.error) { setSearchError(d.setup || d.error); setSearchResults([]); }
      else setSearchResults(d.results || []);
    } catch (e) { setSearchError(e.message); }
    finally { setSearchLoading(false); }
  };

  const importSelected = async () => {
    if (!selectedProspects.size) return;
    setImportSaving(true);
    setImportMsg('');
    const toImport = searchResults.filter((_, i) => selectedProspects.has(i));
    try {
      const res = await fetch('/api/firm/prospect/import', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prospects: toImport }),
      });
      const d = await res.json();
      setImportMsg(`Imported ${d.imported}${d.skipped ? ` (${d.skipped} already in CRM)` : ''}`);
      setSelectedProspects(new Set());
      setCrmFetched(false); // force refresh on CRM tab
    } catch { setImportMsg('Import failed'); }
    finally { setImportSaving(false); }
  };

  const fetchCrm = async () => {
    setCrmLoading(true);
    try {
      const params = crmFilter !== 'all' ? `?status=${crmFilter}` : '';
      const res = await fetch(`/api/firm/prospect/list${params}`, { credentials: 'include' });
      const d = await res.json();
      setCrmProspects(d.prospects || []);
      setCrmFetched(true);
    } catch { /* silent */ }
    finally { setCrmLoading(false); }
  };

  const fetchFollowups = async () => {
    try {
      const res = await fetch('/api/firm/prospect/followups', { credentials: 'include' });
      const d = await res.json();
      setFollowups(d.followups || []);
      setFollowupFetched(true);
    } catch { /* silent */ }
  };

  const updateProspectStatus = async (id, status) => {
    setCrmProspects(p => p.map(pr => pr.id === id ? { ...pr, status } : pr));
    await fetch(`/api/firm/prospect/${id}`, {
      method: 'PATCH', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(()=>{});
  };

  const removeProspect = async (id) => {
    setCrmProspects(p => p.filter(pr => pr.id !== id));
    await fetch(`/api/firm/prospect/${id}`, { method: 'DELETE', credentials: 'include' }).catch(()=>{});
  };

  const composeDraft = async (prospect) => {
    setDraftLoading(p => ({ ...p, [prospect.id]: true }));
    try {
      const res = await fetch('/api/firm/prospect/compose', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prospect_id: prospect.id }),
      });
      const d = await res.json();
      setProspectDraft(p => ({ ...p, [prospect.id]: { subject: d.subject || '', body_html: d.body_html || '' } }));
    } catch { /* silent */ }
    finally { setDraftLoading(p => ({ ...p, [prospect.id]: false })); }
  };

  const sendToProspect = async (prospect) => {
    const draft = prospectDraft[prospect.id];
    if (!draft?.subject || !draft?.body_html) return;
    setSendingTo(p => new Set([...p, prospect.id]));
    try {
      await fetch('/api/firm/prospect/send', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prospect_ids: [prospect.id],
          subject: draft.subject,
          body_html: draft.body_html,
        }),
      });
      setCrmProspects(p => p.map(pr => pr.id === prospect.id
        ? { ...pr, status: 'contacted', last_contacted: new Date().toISOString() }
        : pr
      ));
      setComposingFor(null);
    } catch { /* silent */ }
    finally { setSendingTo(p => { const n = new Set(p); n.delete(prospect.id); return n; }); }
  };

  const sendBulk = async (subject, bodyHtml) => {
    if (!bulkSelected.size || !subject || !bodyHtml) return;
    setBulkSending(true);
    try {
      await fetch('/api/firm/prospect/send', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prospect_ids: [...bulkSelected], subject, body_html: bodyHtml }),
      });
      setCrmProspects(p => p.map(pr => bulkSelected.has(pr.id)
        ? { ...pr, status: 'contacted', last_contacted: new Date().toISOString() }
        : pr
      ));
      setBulkSelected(new Set());
    } catch { /* silent */ }
    finally { setBulkSending(false); }
  };

  const verifyEmail = async (email) => {
    setVerifying(p => ({ ...p, [email]: true }));
    try {
      const res = await fetch('/api/firm/prospect/verify', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const d = await res.json();
      setVerifyResult(p => ({ ...p, [email]: d }));
    } catch { /* silent */ }
    finally { setVerifying(p => ({ ...p, [email]: false })); }
  };

  const exportProspects = () => {
    window.open('/api/firm/prospect/export', '_blank');
  };

  const fetchFirmRules = async () => {
    setRulesLoading(true);
    try {
      const res = await fetch('/api/firm/rules', { credentials: 'include' });
      const d = await res.json();
      setFirmRules(d.rules || []);
      setRulesFetched(true);
    } catch { /* silent */ }
    finally { setRulesLoading(false); }
  };

  const saveRule = async (e) => {
    e.preventDefault();
    if (!newRuleForm.title || !newRuleForm.rule_text) return;
    setRuleSaving(true);
    try {
      const res = await fetch('/api/firm/rules', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRuleForm),
      });
      const d = await res.json();
      if (d.rule) {
        setFirmRules(p => [...p, d.rule]);
        setNewRuleForm({ category:'routing_rule', title:'', rule_text:'', applies_to:'', priority:5 });
        setRuleFormOpen(false);
      }
    } catch { /* silent */ }
    finally { setRuleSaving(false); }
  };

  const toggleRule = async (id, active) => {
    setFirmRules(p => p.map(r => r.id === id ? { ...r, active: !active } : r));
    await fetch(`/api/firm/rules/${id}`, {
      method: 'PATCH', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !active }),
    }).catch(() => {});
  };

  const deleteRule = async (id) => {
    setFirmRules(p => p.filter(r => r.id !== id));
    await fetch(`/api/firm/rules/${id}`, { method: 'DELETE', credentials: 'include' }).catch(() => {});
  };

  const saveRuleEdit = async (id) => {
    if (!editRuleText.trim()) return;
    setFirmRules(p => p.map(r => r.id === id ? { ...r, rule_text: editRuleText } : r));
    setEditingRuleId(null);
    await fetch(`/api/firm/rules/${id}`, {
      method: 'PATCH', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule_text: editRuleText }),
    }).catch(() => {});
  };

  const fetchReviewQueue = async (status = queueFilter) => {
    setQueueLoading(true);
    try {
      const res = await fetch(`/api/firm/review-queue?status=${status}`, { credentials: 'include' });
      const d = await res.json();
      setReviewQueue(d.items || []);
      setPendingCount(d.pending || 0);
      setQueueFetched(true);
    } catch { /* silent */ }
    finally { setQueueLoading(false); }
  };

  const resolveQueueItem = async (id, status) => {
    try {
      await fetch(`/api/firm/review-queue/${id}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, override_notes: overrideNotes, correction: correctionText }),
      });
      setReviewQueue(p => p.filter(item => item.id !== id));
      setPendingCount(p => Math.max(0, p - 1));
      setReviewingId(null);
      setOverrideNotes('');
      setCorrectionText('');
    } catch { /* silent */ }
  };

  const fetchDecisionLog = async () => {
    setLogLoading(true);
    try {
      const res = await fetch('/api/firm/decision-log', { credentials: 'include' });
      const d = await res.json();
      setDecisionLog(d.decisions || []);
      setLogFetched(true);
    } catch { /* silent */ }
    finally { setLogLoading(false); }
  };

  const fetchEvidenceForLead = async (leadId) => {
    try {
      const res = await fetch(`/api/evidence?lead_id=${leadId}`, { credentials: 'include' });
      const d = await res.json();
      setEvidenceItems(prev => ({ ...prev, [leadId]: d.evidence || [] }));
    } catch { /* silent */ }
  };

  const analyzeEvidenceFile = async (leadId, file) => {
    if (!file) return;
    setEvidenceUploading(prev => ({ ...prev, [leadId]: true }));
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('lead_id', leadId);
      const res = await fetch('/api/evidence/analyze', { method: 'POST', credentials: 'include', body: fd });
      const d = await res.json();
      if (d.analysis) {
        setEvidenceItems(prev => ({
          ...prev,
          [leadId]: [{ id: d.id, original_name: file.name, analysis: d.analysis, ...d.analysis, created_at: new Date().toISOString() }, ...(prev[leadId] || [])],
        }));
      } else {
        alert(d.error || d.hint || 'Analysis failed');
      }
    } catch (e) { alert('Upload failed: ' + e.message); }
    finally { setEvidenceUploading(prev => ({ ...prev, [leadId]: false })); }
  };

  const fetchCustomRequests = async () => {
    try {
      const res = await fetch('/api/custom-requests', { credentials: 'include' });
      const d = await res.json();
      setCustomRequests(d.requests || []);
      setRequestsFetched(true);
    } catch { /* silent */ }
  };

  const fetchEnterprise = async () => {
    setEnterpriseLoading(true);
    try {
      const [offRes, ovRes, attyRes, slaRes, capRes, atRiskRes] = await Promise.all([
        fetch('/api/enterprise/offices', { credentials: 'include' }),
        fetch('/api/enterprise/overview', { credentials: 'include' }),
        fetch('/api/firm/attorneys', { credentials: 'include' }),
        fetch('/api/enterprise/sla', { credentials: 'include' }),
        fetch('/api/enterprise/capacity', { credentials: 'include' }),
        fetch('/api/enterprise/sla/at-risk', { credentials: 'include' }),
      ]);
      const offData    = await offRes.json();
      const ovData     = await ovRes.json();
      const attyData   = await attyRes.json();
      const slaData    = await slaRes.json();
      const capData    = await capRes.json();
      const atRiskData = await atRiskRes.json();
      setEnterpriseOffices(offData.offices || []);
      setEnterpriseOverview(ovData);
      const attyList = attyData.attorneys || [];
      setEnterpriseAttorneys(attyList);
      // Seed assignment map from current office_id values
      const seed = {};
      attyList.forEach(a => { seed[a.attorney_token] = a.office_id || ''; });
      setAssignAttorneyOffice(seed);
      setSlaStats(slaData.offices || []);
      setSlaUnassigned(slaData.unassigned || {});
      setSlaFetched(true);
      setSlaAtRisk(atRiskData.leads || []);
      setCapacityData(capData.attorneys || []);
      setEnterpriseFetched(true);
    } catch { /* silent */ } finally { setEnterpriseLoading(false); }
  };

  const saveCapacity = async (token, maxVal) => {
    setCapacitySaving(p => ({ ...p, [token]: true }));
    try {
      const val = maxVal === '' ? null : (parseInt(maxVal, 10) || null);
      const res = await fetch(`/api/enterprise/attorneys/${token}/capacity`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ max_concurrent_leads: val }),
      });
      if (res.ok) {
        setCapacityData(prev => prev.map(a => a.attorney_token === token
          ? { ...a, max_concurrent_leads: val }
          : a
        ));
        setCapacityEdits(p => { const n = { ...p }; delete n[token]; return n; });
      }
    } catch { /* silent */ } finally { setCapacitySaving(p => ({ ...p, [token]: false })); }
  };

  const fetchAllLeads = async (filters = allLeadsFilters, offset = 0) => {
    setAllLeadsLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50', offset: String(offset) });
      Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await fetch(`/api/enterprise/all-leads?${params}`, { credentials: 'include' });
      const d = await res.json();
      setAllLeads(d.leads || []);
      setAllLeadsTotal(d.total || 0);
      setAllLeadsOffset(offset);
    } catch { /* silent */ } finally { setAllLeadsLoading(false); }
  };

  const reassignLead = async (leadToken, attorneyToken) => {
    setReassigning(p => ({ ...p, [leadToken]: true }));
    try {
      const res = await fetch(`/api/enterprise/leads/${leadToken}/reassign`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attorney_token: attorneyToken || null }),
      });
      if (res.ok) {
        setAllLeads(prev => prev.map(l => {
          if (l.lead_token !== leadToken) return l;
          const atty = enterpriseAttorneys.find(a => a.attorney_token === attorneyToken);
          return { ...l, claimed_by: attorneyToken || null, attorney_name: atty?.name || null, attorney_status: attorneyToken ? 'new' : null };
        }));
        setReassignTarget(p => { const n = { ...p }; delete n[leadToken]; return n; });
      }
    } catch { /* silent */ } finally { setReassigning(p => ({ ...p, [leadToken]: false })); }
  };

  const runBulkAction = async () => {
    if (!selectedLeads.size || !bulkAction) return;
    if (bulkAction === 'status'   && !bulkStatus) return;
    if (bulkAction === 'reassign' && bulkAtty === undefined) return;

    // Export is a direct file download
    if (bulkAction === 'export') {
      const body = JSON.stringify({ lead_tokens: [...selectedLeads], action: 'export' });
      const res  = await fetch('/api/enterprise/leads/bulk', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      if (res.ok) {
        const blob = await res.blob();
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href = url; a.download = `leads-export-${Date.now()}.csv`; a.click();
        URL.revokeObjectURL(url);
        setSelectedLeads(new Set()); setBulkAction('');
      }
      return;
    }

    const confirmMsg = {
      reassign: `Reassign ${selectedLeads.size} lead(s) to ${bulkAtty ? enterpriseAttorneys.find(a=>a.attorney_token===bulkAtty)?.name || 'selected attorney' : 'Unassigned'}?`,
      status:   `Change status of ${selectedLeads.size} lead(s) to "${bulkStatus}"?`,
      pro_bono: `Mark ${selectedLeads.size} lead(s) as pro bono?`,
      archive:  `Archive ${selectedLeads.size} lead(s)? This sets their status to "lost".`,
    }[bulkAction];
    if (!window.confirm(confirmMsg)) return;

    setBulkRunning(true);
    setBulkResult(null);
    try {
      const payload = { lead_tokens: [...selectedLeads], action: bulkAction };
      if (bulkAction === 'reassign') payload.attorney_token = bulkAtty || null;
      if (bulkAction === 'status')   payload.status = bulkStatus;
      if (bulkAction === 'pro_bono') payload.pro_bono = true;

      const res  = await fetch('/api/enterprise/leads/bulk', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        setBulkResult({ success: true, affected: data.affected, action: bulkAction });
        setSelectedLeads(new Set());
        setBulkAction('');
        setBulkStatus('');
        setBulkAtty('');
        // Refresh the lead board to show updated values
        fetchAllLeads(allLeadsFilters, allLeadsOffset);
      } else {
        setBulkResult({ success: false, error: data.error });
      }
    } catch (e) {
      setBulkResult({ success: false, error: e.message });
    } finally {
      setBulkRunning(false);
    }
  };

  const toggleAdmin = async (token, makeAdmin) => {
    setAdminSaving(p => ({ ...p, [token]: true }));
    try {
      const res = await fetch(`/api/enterprise/attorneys/${token}/admin`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_firm_admin: makeAdmin }),
      });
      if (res.ok) {
        setEnterpriseAttorneys(prev => prev.map(a =>
          a.attorney_token === token ? { ...a, is_firm_admin: makeAdmin } : a
        ));
        setCapacityData(prev => prev.map(a =>
          a.attorney_token === token ? { ...a, is_firm_admin: makeAdmin } : a
        ));
      }
    } catch { /* silent */ } finally { setAdminSaving(p => ({ ...p, [token]: false })); }
  };

  const fetchSecEvents = async () => {
    setSecEventsLoading(true);
    try {
      const res = await fetch('/api/enterprise/security-events?limit=200', { credentials: 'include' });
      const d = await res.json();
      setSecEvents(d.events || []);
      setSecEventsTotal(d.total || 0);
      setSecEventsFetched(true);
    } catch { /* silent */ } finally { setSecEventsLoading(false); }
  };

  const fetchAuditLog = async (reset = false) => {
    setAuditLogLoading(true);
    const offset = reset ? 0 : auditLogOffset;
    if (reset) setAuditLogOffset(0);
    try {
      const qs = new URLSearchParams({ limit: 100, offset, ...Object.fromEntries(Object.entries(auditLogFilters).filter(([, v]) => v)) }).toString();
      const [res, actRes] = await Promise.all([
        fetch(`/api/enterprise/audit-log?${qs}`, { credentials: 'include' }),
        auditLogActions.length === 0 ? fetch('/api/enterprise/audit-log/actions', { credentials: 'include' }) : Promise.resolve(null),
      ]);
      const d = await res.json();
      setAuditLogEntries(reset ? (d.entries || []) : prev => [...prev, ...(d.entries || [])]);
      setAuditLogTotal(d.total || 0);
      setAuditLogFetched(true);
      if (actRes) { const ad = await actRes.json(); setAuditLogActions(ad.actions || []); }
    } catch { /* silent */ } finally { setAuditLogLoading(false); }
  };

  const exportAuditCsv = () => {
    const qs = new URLSearchParams(Object.fromEntries(Object.entries(auditLogFilters).filter(([, v]) => v))).toString();
    window.open(`/api/enterprise/audit-log/export${qs ? `?${qs}` : ''}`, '_blank');
  };

  const fetchPerformance = async (newFilters) => {
    setPerfLoading(true);
    const f = newFilters || perfFilters;
    try {
      // First check firm settings if we don't know yet
      if (analyticsEnabled === null) {
        const sRes = await fetch('/api/enterprise/settings', { credentials: 'include' });
        const s = await sRes.json();
        setAnalyticsEnabled(!!s.performance_analytics_enabled);
        setAnalyticsEnabledAt(s.performance_analytics_enabled_at || null);
        if (!s.performance_analytics_enabled) { setPerfFetched(true); setPerfLoading(false); return; }
      }
      if (analyticsEnabled === false) { setPerfFetched(true); setPerfLoading(false); return; }
      const qs = new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString();
      const res = await fetch(`/api/enterprise/analytics/attorneys?${qs}`, { credentials: 'include' });
      const d = await res.json();
      if (d.analytics_enabled === false) { setAnalyticsEnabled(false); setPerfFetched(true); setPerfLoading(false); return; }
      setPerfData(d.attorneys || []);
      setPerfFirm(d.firm || {});
      setAnalyticsEnabled(true);
      setAnalyticsEnabledAt(d.enabled_at || null);
      setPerfFetched(true);
    } catch { /* silent */ } finally { setPerfLoading(false); }
  };

  const toggleAnalytics = async (enable) => {
    setAnalyticsToggling(true);
    try {
      const res = await fetch('/api/enterprise/settings/analytics', {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: enable }),
      });
      const d = await res.json();
      if (d.ok) {
        setAnalyticsEnabled(enable);
        setAnalyticsAcknowledged(false);
        if (enable) fetchPerformance();
        else { setPerfData([]); setPerfFirm({}); setPerfFetched(false); }
      }
    } catch { /* silent */ } finally { setAnalyticsToggling(false); }
  };

  const fetchProBono = async (year = proBonoYear, atty = proBonoAtty) => {
    setProBonoLoading(true);
    try {
      const qs = new URLSearchParams({ year });
      if (atty) qs.set('attorney_token', atty);
      const res  = await fetch(`/api/attorney/pro-bono/leads?${qs}`, { credentials: 'include' });
      const data = await res.json();
      setProBonoLeads(data.leads || []);
      setProBonoFetched(true);
    } catch { /* silent */ } finally { setProBonoLoading(false); }
  };

  const fetchProBonoSummary = async (year = proBonoYear, atty = proBonoAtty) => {
    try {
      const qs = new URLSearchParams({ year });
      if (atty) qs.set('attorney_token', atty);
      const res  = await fetch(`/api/attorney/pro-bono/summary?${qs}`, { credentials: 'include' });
      const data = await res.json();
      setProBonoSummary(data);
    } catch { /* silent */ }
  };

  const toggleProBono = async (leadToken, currentValue) => {
    try {
      const res  = await fetch(`/api/attorney/leads/${leadToken}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_pro_bono: !currentValue }),
      });
      const data = await res.json();
      if (data.ok) {
        setProBonoLeads(prev => !currentValue
          ? prev // will appear on next fetch
          : prev.filter(l => l.lead_token !== leadToken)
        );
        setProBonoFetched(false); // trigger refetch on next view
      }
    } catch { /* silent */ }
  };

  const logProBonoTime = async () => {
    if (!proBonoTimeForm || !proBonoTimeDraft.hours) return;
    setProBonoTimeSaving(true);
    try {
      const payload = {
        lead_token:   proBonoTimeForm,
        hours:        parseFloat(proBonoTimeDraft.hours),
        hourly_rate:  parseFloat(proBonoTimeDraft.hourly_rate || proBonoHourlyRate),
        work_date:    proBonoTimeDraft.work_date || new Date().toISOString().slice(0,10),
        description:  proBonoTimeDraft.description,
      };
      const res  = await fetch('/api/attorney/pro-bono/time', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.entry) {
        setProBonoTimeEntries(prev => ({
          ...prev,
          [proBonoTimeForm]: [data.entry, ...(prev[proBonoTimeForm] || [])],
        }));
        setProBonoTimeDraft({ hours:'', hourly_rate:'', work_date:'', description:'' });
        setProBonoTimeForm(null);
        fetchProBono(); // refresh totals
        fetchProBonoSummary();
      }
    } catch { /* silent */ } finally { setProBonoTimeSaving(false); }
  };

  const loadProBonoTimeEntries = async (leadToken) => {
    if (proBonoTimeEntries[leadToken]) return; // already loaded
    setProBonoTimeLoading(prev => ({ ...prev, [leadToken]: true }));
    try {
      const res  = await fetch(`/api/attorney/pro-bono/time/${leadToken}`, { credentials: 'include' });
      const data = await res.json();
      setProBonoTimeEntries(prev => ({ ...prev, [leadToken]: data.entries || [] }));
    } catch { /* silent */ } finally {
      setProBonoTimeLoading(prev => ({ ...prev, [leadToken]: false }));
    }
  };

  const deleteProBonoTimeEntry = async (id, leadToken) => {
    try {
      await fetch(`/api/attorney/pro-bono/time/${id}`, { method: 'DELETE', credentials: 'include' });
      setProBonoTimeEntries(prev => ({
        ...prev,
        [leadToken]: (prev[leadToken] || []).filter(e => e.id !== id),
      }));
      fetchProBono();
      fetchProBonoSummary();
    } catch { /* silent */ }
  };

  const fetchIntakeScripts = async () => {
    setIntakeScriptsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/intake-scripts', { credentials: 'include' });
      const data = await res.json();
      setIntakeScripts(data.scripts || []);
      setIntakeScriptsFetched(true);
    } catch { /* silent */ } finally { setIntakeScriptsLoading(false); }
  };

  const saveIntakeScript = async () => {
    if (!scriptDraft.case_type_slug.trim() || !scriptDraft.script_name.trim()) return;
    setScriptSaving(true);
    try {
      const isNew = scriptEditing === 'new';
      const url    = isNew ? '/api/enterprise/intake-scripts' : `/api/enterprise/intake-scripts/${scriptEditing}`;
      const method = isNew ? 'POST' : 'PATCH';
      const res    = await fetch(url, {
        method, credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scriptDraft),
      });
      const data = await res.json();
      if (data.script) {
        setIntakeScripts(prev => isNew
          ? [...prev, data.script]
          : prev.map(s => s.id === scriptEditing ? data.script : s)
        );
        setScriptEditing(null);
        setScriptDraft({ case_type_slug:'', script_name:'', empathy_line:'', description_prompt:'', extra_questions:[], urgency_keywords:'', active:true });
        setScriptExtraInput('');
      }
    } catch { /* silent */ } finally { setScriptSaving(false); }
  };

  const deleteIntakeScript = async (id) => {
    try {
      await fetch(`/api/enterprise/intake-scripts/${id}`, { method: 'DELETE', credentials: 'include' });
      setIntakeScripts(prev => prev.filter(s => s.id !== id));
      if (scriptEditing === id) setScriptEditing(null);
    } catch { /* silent */ }
  };

  const openScriptEditor = (script) => {
    if (script === 'new') {
      setScriptDraft({ case_type_slug:'', script_name:'', empathy_line:'', description_prompt:'', extra_questions:[], urgency_keywords:'', active:true });
      setScriptExtraInput('');
      setScriptEditing('new');
    } else {
      const eq = (() => { try { return Array.isArray(script.extra_questions) ? script.extra_questions : JSON.parse(script.extra_questions || '[]'); } catch { return []; } })();
      setScriptDraft({ ...script, extra_questions: eq });
      setScriptExtraInput('');
      setScriptEditing(script.id);
    }
  };

  const fetchFollowupSequences = async () => {
    setSeqsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/followup-sequences', { credentials: 'include' });
      const data = await res.json();
      setFollowupSeqs(data.sequences || []);
      setSeqsFetched(true);
    } catch { /* silent */ } finally { setSeqsLoading(false); }
  };

  const fetchMyFollowupTasks = async () => {
    try {
      const res  = await fetch('/api/attorney/followup-tasks', { credentials: 'include' });
      const data = await res.json();
      setMyFollowupTasks(data.tasks || []);
      setFollowupTasksFetched(true);
    } catch { /* silent */ }
  };

  const fetchLeadScores = async (tier = scoresTier) => {
    setScoresLoading(true);
    try {
      const [scoresRes, distribRes] = await Promise.all([
        fetch(`/api/enterprise/lead-scores?tier=${tier}&limit=100`, { credentials: 'include' }),
        fetch('/api/enterprise/lead-scores/distribution', { credentials: 'include' }),
      ]);
      const scoresData  = await scoresRes.json();
      const distribData = await distribRes.json();
      setLeadScores(scoresData.scores || []);
      setScoreTotal(scoresData.total || 0);
      setScoreDistrib(distribData);
      setScoresFetched(true);
    } catch { /* silent */ } finally { setScoresLoading(false); }
  };

  const rescoreLead = async (token) => {
    setRescoring(p => ({ ...p, [token]: true }));
    try {
      const res  = await fetch(`/api/enterprise/lead-scores/rescore/${token}`, { method: 'POST', credentials: 'include' });
      const data = await res.json();
      if (data.score) {
        setLeadScores(prev => prev.map(s => s.lead_token === token ? { ...s, ...data.score } : s));
      }
    } catch { /* silent */ } finally { setRescoring(p => ({ ...p, [token]: false })); }
  };

  const fetchDuplicates = async (status = dupeStatus) => {
    setDupeLoading(true);
    try {
      const [pairsRes, statsRes] = await Promise.all([
        fetch(`/api/enterprise/duplicates?status=${status}`, { credentials: 'include' }),
        fetch('/api/enterprise/duplicates/stats', { credentials: 'include' }),
      ]);
      const pairsData = await pairsRes.json();
      const statsData = await statsRes.json();
      setDupePairs(pairsData.pairs || []);
      setDupeStats(statsData.stats || null);
      setDupeFetched(true);
    } catch { /* silent */ } finally { setDupeLoading(false); }
  };

  const mergePair = async (id) => {
    setMergingId(id);
    try {
      await fetch(`/api/enterprise/duplicates/${id}/merge`, { method: 'POST', credentials: 'include' });
      setDupePairs(prev => prev.filter(p => p.id !== id));
      setDupeStats(prev => prev ? { ...prev, pending: Math.max(0, prev.pending - 1), merged: prev.merged + 1 } : prev);
    } catch { /* silent */ } finally { setMergingId(null); }
  };

  const dismissPair = async (id) => {
    setDismissingId(id);
    try {
      await fetch(`/api/enterprise/duplicates/${id}/dismiss`, { method: 'POST', credentials: 'include' });
      setDupePairs(prev => prev.filter(p => p.id !== id));
      setDupeStats(prev => prev ? { ...prev, pending: Math.max(0, prev.pending - 1), dismissed: prev.dismissed + 1 } : prev);
    } catch { /* silent */ } finally { setDismissingId(null); }
  };

  const fetchBroadcasts = async () => {
    setBroadcastsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/broadcasts', { credentials: 'include' });
      const data = await res.json();
      setBroadcasts(data.broadcasts || []);
      const unread = (data.broadcasts || []).filter(b => !b.is_read).length;
      setBroadcastUnread(unread);
      setBroadcastsFetched(true);
    } catch { /* silent */ } finally { setBroadcastsLoading(false); }
  };

  const markBroadcastRead = async (id) => {
    try {
      await fetch(`/api/attorney/broadcasts/${id}/read`, { method: 'POST', credentials: 'include' });
      setBroadcasts(prev => prev.map(b => b.id === id ? { ...b, is_read: true } : b));
      setBroadcastUnread(prev => Math.max(0, prev - 1));
    } catch { /* silent */ }
  };

  const sendBroadcast = async () => {
    if (!broadcastDraft.title.trim() || !broadcastDraft.body.trim()) return;
    setBroadcastSaving(true);
    try {
      const res  = await fetch('/api/enterprise/broadcasts', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(broadcastDraft),
      });
      const data = await res.json();
      if (data.broadcast) {
        setBroadcasts(prev => [{ ...data.broadcast, read_count: 0, is_read: true }, ...prev]);
        setShowBroadcastForm(false);
        setBroadcastDraft({ title: '', body: '', type: 'info', target: 'all', target_value: '', send_email: false });
      }
    } catch { /* silent */ } finally { setBroadcastSaving(false); }
  };

  const fetchBroadcastReads = async (id) => {
    setBroadcastReadsLoading(prev => ({ ...prev, [id]: true }));
    try {
      const res  = await fetch(`/api/enterprise/broadcasts/${id}/reads`, { credentials: 'include' });
      const data = await res.json();
      setBroadcastReads(prev => ({ ...prev, [id]: data.reads || [] }));
    } catch { /* silent */ } finally {
      setBroadcastReadsLoading(prev => ({ ...prev, [id]: false }));
    }
  };

  const fetchAnalytics = async (days = analyticsDays, breakBy = analyticsBreakBy) => {
    setAnalyticsLoading(true);
    try {
      const [srcRes, funnelRes, trendsRes, breakRes] = await Promise.all([
        fetch(`/api/enterprise/analytics/sources?days=${days}`, { credentials: 'include' }),
        fetch(`/api/enterprise/analytics/funnel?days=${days}`, { credentials: 'include' }),
        fetch(`/api/enterprise/analytics/trends?days=${days}`, { credentials: 'include' }),
        fetch(`/api/enterprise/analytics/breakdown?days=${days}&by=${breakBy}`, { credentials: 'include' }),
      ]);
      const [src, funnel, trends, breakdown] = await Promise.all([srcRes.json(), funnelRes.json(), trendsRes.json(), breakRes.json()]);
      setAnalyticsData({ sources: src.sources || [], funnel: funnel.funnel || [], funnelTotal: funnel.total || 0, trends: trends.trends || [], breakdown: breakdown.rows || [] });
      setAnalyticsFetched(true);
    } catch { /* silent */ } finally { setAnalyticsLoading(false); }
  };

  const fetchDocTemplates = async () => {
    setDocTemplatesLoading(true);
    try {
      const res  = await fetch('/api/enterprise/doc-templates', { credentials: 'include' });
      const data = await res.json();
      setDocTemplates(data.templates || []);
      setDocTemplatesFetched(true);
    } catch { /* silent */ } finally { setDocTemplatesLoading(false); }
  };

  const saveDocTemplate = async () => {
    if (!docDraft.name.trim() || !docDraft.template_body.trim()) return;
    setDocSaving(true);
    try {
      const url    = docEditId ? `/api/enterprise/doc-templates/${docEditId}` : '/api/enterprise/doc-templates';
      const method = docEditId ? 'PATCH' : 'POST';
      const res    = await fetch(url, {
        method, credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(docDraft),
      });
      const data = await res.json();
      if (data.template) {
        setDocTemplates(prev =>
          docEditId ? prev.map(t => t.id === docEditId ? data.template : t) : [data.template, ...prev]
        );
        setShowDocForm(false);
        setDocEditId(null);
        setDocDraft({ name: '', category: 'general', description: '', template_body: '' });
      }
    } catch { /* silent */ } finally { setDocSaving(false); }
  };

  const deleteDocTemplate = async (id) => {
    if (!confirm('Delete this template?')) return;
    try {
      await fetch(`/api/enterprise/doc-templates/${id}`, { method: 'DELETE', credentials: 'include' });
      setDocTemplates(prev => prev.filter(t => t.id !== id));
    } catch { /* silent */ }
  };

  const generateDocument = async () => {
    if (!docGenModal) return;
    setDocGenerating(true);
    setDocGenResult(null);
    try {
      const res  = await fetch(`/api/enterprise/doc-templates/${docGenModal.id}/generate`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_token: docGenLeadToken || null }),
      });
      const data = await res.json();
      if (data.body) setDocGenResult(data.body);
    } catch { /* silent */ } finally { setDocGenerating(false); }
  };

  // ── Lead activity timeline helpers ───────────────────────────────────────────

  const fetchLeadTimeline = async (token) => {
    if (!token || timelineFetching[token]) return;
    setTimelineFetching(p => ({ ...p, [token]: true }));
    try {
      const res  = await fetch(`/api/leads/${token}/timeline`, { credentials: 'include' });
      const data = await res.json();
      setLeadTimeline(p => ({ ...p, [token]: data.events || [] }));
    } catch { /* silent */ } finally {
      setTimelineFetching(p => ({ ...p, [token]: false }));
    }
  };

  const postLeadNote = async (token) => {
    const text = (timelineNoteText[token] || '').trim();
    if (!text) return;
    setTimelineNoteSaving(p => ({ ...p, [token]: true }));
    try {
      await fetch(`/api/leads/${token}/notes`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });
      setTimelineNoteText(p => ({ ...p, [token]: '' }));
      // Refresh timeline
      setLeadTimeline(p => ({ ...p, [token]: undefined }));
      fetchLeadTimeline(token);
    } catch { /* silent */ } finally {
      setTimelineNoteSaving(p => ({ ...p, [token]: false }));
    }
  };

  const fetchActivityFeed = async (reset = true) => {
    setActivityFeedLoading(true);
    const offset = reset ? 0 : activityFeedOffset;
    try {
      const params = new URLSearchParams({ limit: 50, offset });
      if (activityFeedType) params.set('type', activityFeedType);
      const res  = await fetch(`/api/enterprise/activity-feed?${params}`, { credentials: 'include' });
      const data = await res.json();
      const events = data.events || [];
      setActivityFeed(reset ? events : prev => [...prev, ...events]);
      setActivityFeedTotal(data.total || 0);
      setActivityFeedFetched(true);
      setActivityFeedOffset(offset + events.length);
    } catch { /* silent */ } finally { setActivityFeedLoading(false); }
  };

  // ── Workflow automation helpers ───────────────────────────────────────────────

  const fetchWorkflowRules = async () => {
    setWorkflowLoading(true);
    try {
      const res  = await fetch('/api/enterprise/workflow-rules', { credentials: 'include' });
      const data = await res.json();
      setWorkflowRules(data.rules || []);
      setWorkflowFetched(true);
    } catch { /* silent */ } finally { setWorkflowLoading(false); }
  };

  const fetchWorkflowExecs = async () => {
    setWorkflowExecsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/workflow-executions?limit=50', { credentials: 'include' });
      const data = await res.json();
      setWorkflowExecs(data.executions || []);
      setWorkflowExecsFetched(true);
    } catch { /* silent */ } finally { setWorkflowExecsLoading(false); }
  };

  const saveWorkflowRule = async () => {
    if (!workflowDraft.name.trim()) return;
    setWorkflowSaving(true);
    try {
      const url    = workflowEditId ? `/api/enterprise/workflow-rules/${workflowEditId}` : '/api/enterprise/workflow-rules';
      const method = workflowEditId ? 'PATCH' : 'POST';
      const res    = await fetch(url, {
        method, credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(workflowDraft),
      });
      const data = await res.json();
      if (data.rule) {
        if (workflowEditId) {
          setWorkflowRules(p => p.map(r => r.id === workflowEditId ? data.rule : r));
        } else {
          setWorkflowRules(p => [data.rule, ...p]);
        }
        setShowWorkflowForm(false);
        setWorkflowEditId(null);
        setWorkflowDraft({ name: '', description: '', trigger_on: 'lead_created', conditions: [], actions: [], priority: 50 });
      }
    } catch { /* silent */ } finally { setWorkflowSaving(false); }
  };

  const deleteWorkflowRule = async (id) => {
    if (!window.confirm('Delete this workflow rule?')) return;
    try {
      await fetch(`/api/enterprise/workflow-rules/${id}`, { method: 'DELETE', credentials: 'include' });
      setWorkflowRules(p => p.filter(r => r.id !== id));
    } catch { /* silent */ }
  };

  const toggleWorkflowRule = async (id, active) => {
    setWorkflowToggles(p => ({ ...p, [id]: true }));
    try {
      const res  = await fetch(`/api/enterprise/workflow-rules/${id}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active }),
      });
      const data = await res.json();
      if (data.rule) setWorkflowRules(p => p.map(r => r.id === id ? data.rule : r));
    } catch { /* silent */ } finally { setWorkflowToggles(p => ({ ...p, [id]: false })); }
  };

  // ── Lead tag helpers ─────────────────────────────────────────────────────────

  const fetchTagStats = async (days = tagStatsDays) => {
    setTagStatsLoading(true);
    try {
      const res  = await fetch(`/api/enterprise/tags/stats?days=${days}`, { credentials: 'include' });
      const data = await res.json();
      setTagStats(data.tags || []);
      setTagStatsFetched(true);
    } catch { /* silent */ } finally { setTagStatsLoading(false); }
  };

  const saveLeadTags = async (token, tags) => {
    setTagSaving(p => ({ ...p, [token]: true }));
    try {
      const res  = await fetch(`/api/leads/${token}/tags`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags }),
      });
      const data = await res.json();
      if (data.tags) setLeadTags(p => ({ ...p, [token]: data.tags }));
    } catch { /* silent */ } finally { setTagSaving(p => ({ ...p, [token]: false })); }
  };

  const addTag = (token, currentTags, newTag) => {
    const t = newTag.toLowerCase().trim().replace(/[^a-z0-9\-\s]/g, '').slice(0, 32);
    if (!t || currentTags.includes(t)) return;
    const next = [...currentTags, t];
    setLeadTags(p => ({ ...p, [token]: next }));
    setTagInputs(p => ({ ...p, [token]: '' }));
    saveLeadTags(token, next);
  };

  const removeTag = (token, currentTags, tag) => {
    const next = currentTags.filter(t => t !== tag);
    setLeadTags(p => ({ ...p, [token]: next }));
    saveLeadTags(token, next);
  };

  // ── Form Builder helpers (Feature 15) ────────────────────────────────────────

  const fetchForms = async () => {
    setFormsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/forms', { credentials: 'include' });
      const data = await res.json();
      setForms(data.forms || []);
      setFormsFetched(true);
    } catch { /* silent */ } finally { setFormsLoading(false); }
  };

  const openFormDetail = async (form) => {
    setFormDetail(form);
    setFormDetailLoading(true);
    setFormSubmissions([]);
    setFormAnalytics(null);
    try {
      const [subRes, anaRes] = await Promise.all([
        fetch(`/api/enterprise/forms/${form.id}/submissions?limit=50`, { credentials: 'include' }),
        fetch(`/api/enterprise/forms/${form.id}/analytics?days=30`, { credentials: 'include' }),
      ]);
      const subData = await subRes.json();
      const anaData = await anaRes.json();
      setFormSubmissions(subData.submissions || []);
      setFormAnalytics(anaData);
    } catch { /* silent */ } finally { setFormDetailLoading(false); }
  };

  const saveForm = async (data) => {
    setFormEditorSaving(true);
    try {
      const isNew = !formEditor?.id;
      const url   = isNew ? '/api/enterprise/forms' : `/api/enterprise/forms/${formEditor.id}`;
      const res   = await fetch(url, {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Save failed');
      setFormEditor(null);
      fetchForms();
    } catch (e) { alert(e.message); } finally { setFormEditorSaving(false); }
  };

  const publishForm = async (id) => {
    try {
      await fetch(`/api/enterprise/forms/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: 'published' }),
      });
      setForms(prev => prev.map(f => f.id === id ? { ...f, status: 'published' } : f));
    } catch { /* silent */ }
  };

  const archiveForm = async (id) => {
    if (!confirm('Archive this form? It will stop accepting submissions.')) return;
    try {
      await fetch(`/api/enterprise/forms/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      setForms(prev => prev.filter(f => f.id !== id));
      if (formDetail?.id === id) setFormDetail(null);
    } catch { /* silent */ }
  };

  // Default form template for new forms
  const newFormTemplate = () => ({
    name: '',
    description: '',
    slug: '',
    sections: [
      {
        id: `s-${Date.now()}`,
        title: 'Your Information',
        fields: [
          { id: 'caller_name', label: 'Full Name', type: 'text', required: true, maps_to: 'caller_name', placeholder: 'Jane Smith' },
          { id: 'caller_phone', label: 'Phone Number', type: 'tel', required: true, maps_to: 'caller_phone', placeholder: '(555) 000-0000' },
          { id: 'caller_email', label: 'Email Address', type: 'email', required: false, maps_to: 'caller_email', placeholder: 'jane@email.com' },
        ],
      },
      {
        id: `s-${Date.now() + 1}`,
        title: 'About Your Case',
        fields: [
          { id: 'case_type', label: 'Case Type', type: 'select', required: true, maps_to: 'case_type', options: ['Personal Injury','Family Law','Criminal Defense','Immigration','Estate Planning','Other'] },
          { id: 'caller_state', label: 'State', type: 'select', required: false, maps_to: 'caller_state', options: ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'] },
          { id: 'notes', label: 'Brief Description', type: 'textarea', required: false, maps_to: 'notes', placeholder: 'Please describe your situation briefly…' },
        ],
      },
    ],
    settings: {
      success_message: 'Thank you! Our team will contact you within 24 hours.',
      default_case_type: 'General',
    },
  });

  // ── Client Portal helpers (Feature 16) ───────────────────────────────────────

  const fetchPortalLinks = async () => {
    setPortalLinksLoading(true);
    try {
      const res  = await fetch('/api/enterprise/portal-links?limit=100', { credentials: 'include' });
      const data = await res.json();
      setPortalLinks(data.links || []);
      setPortalLinksTotal(data.total || 0);
      setPortalLinksFetched(true);
    } catch { /* silent */ } finally { setPortalLinksLoading(false); }
  };

  const fetchLeadPortalLinks = async (leadToken) => {
    try {
      const res  = await fetch(`/api/leads/${leadToken}/portal-links`, { credentials: 'include' });
      const data = await res.json();
      setLeadPortalLinks(prev => ({ ...prev, [leadToken]: data.links || [] }));
    } catch { /* silent */ }
  };

  const createPortalLink = async (leadToken, label = '') => {
    setPortalLinkCreating(prev => ({ ...prev, [leadToken]: true }));
    try {
      const res = await fetch(`/api/leads/${leadToken}/portal-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ label: label || 'Client Portal Link', expires_days: 90 }),
      });
      const data = await res.json();
      if (res.ok) {
        setLeadPortalLinks(prev => ({ ...prev, [leadToken]: [data.link, ...(prev[leadToken] || [])] }));
        await navigator.clipboard.writeText(`${window.location.origin}${data.portal_url}`).catch(() => {});
      }
    } catch { /* silent */ } finally { setPortalLinkCreating(prev => ({ ...prev, [leadToken]: false })); }
  };

  const revokePortalLink = async (linkId, leadToken) => {
    try {
      await fetch(`/api/portal-links/${linkId}`, { method: 'DELETE', credentials: 'include' });
      setLeadPortalLinks(prev => ({
        ...prev,
        [leadToken]: (prev[leadToken] || []).map(l => l.id === linkId ? { ...l, revoked: true } : l),
      }));
      setPortalLinks(prev => prev.map(l => l.id === linkId ? { ...l, revoked: true } : l));
    } catch { /* silent */ }
  };

  const toggleActivityVisibility = async (activityId, leadToken, currentVisible) => {
    try {
      await fetch(`/api/leads/${leadToken}/activity/${activityId}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ client_visible: !currentVisible }),
      });
      setLeadTimeline(prev => ({
        ...prev,
        [leadToken]: (prev[leadToken] || []).map(a =>
          a.id === activityId ? { ...a, client_visible: !currentVisible } : a
        ),
      }));
    } catch { /* silent */ }
  };

  // ── CSV Import helpers (Feature 17) ──────────────────────────────────────────

  const fetchImportJobs = async () => {
    setImportJobsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/import/jobs', { credentials: 'include' });
      const data = await res.json();
      setImportJobs(data.jobs || []);
      setImportJobsFetched(true);
    } catch { /* silent */ } finally { setImportJobsLoading(false); }
  };

  const refreshImportJob = async (jobId) => {
    try {
      const res  = await fetch(`/api/enterprise/import/jobs/${jobId}`, { credentials: 'include' });
      const data = await res.json();
      if (data.job) {
        setImportJobs(prev => prev.map(j => j.id === jobId ? data.job : j));
        setImportJobDetail(data.job);
      }
    } catch { /* silent */ }
  };

  const previewImport = async (file) => {
    if (!file) return;
    setImportFile(file);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res  = await fetch('/api/enterprise/import/preview', { method: 'POST', credentials: 'include', body: fd });
      const data = await res.json();
      if (!res.ok) { alert(data.error || 'Preview failed'); return; }
      setImportPreview(data);
      setImportFieldMap(data.suggested || {});
      setImportStep(2);
    } catch (e) { alert(e.message); }
  };

  const runImport = async () => {
    if (!importFile) return;
    setImportRunning(true);
    const fd = new FormData();
    fd.append('file', importFile);
    fd.append('field_map', JSON.stringify(importFieldMap));
    try {
      const res  = await fetch('/api/enterprise/import/run', { method: 'POST', credentials: 'include', body: fd });
      const data = await res.json();
      if (!res.ok) { alert(data.error || 'Import failed'); return; }
      setImportResult(data);
      setImportStep(4);
      // Poll for job completion
      const poll = async (attempt = 0) => {
        if (attempt > 30) return;
        await new Promise(r => setTimeout(r, 2000));
        try {
          const jr = await fetch(`/api/enterprise/import/jobs/${data.job_id}`, { credentials: 'include' });
          const jd = await jr.json();
          if (jd.job) {
            setImportResult(r => ({ ...r, ...jd.job }));
            setImportJobs(prev => {
              const exists = prev.find(j => j.id === jd.job.id);
              return exists ? prev.map(j => j.id === jd.job.id ? jd.job : j) : [jd.job, ...prev];
            });
            if (jd.job.status === 'running') poll(attempt + 1);
          }
        } catch { /* silent */ }
      };
      poll();
    } catch (e) { alert(e.message); } finally { setImportRunning(false); }
  };

  const resetImport = () => {
    setImportStep(0); setImportFile(null);
    setImportPreview(null); setImportFieldMap({});
    setImportResult(null); setImportRunning(false);
  };

  // ── Reports helpers (Feature 18) ─────────────────────────────────────────────

  const fetchReports = async (days = reportsDays, dim = reportDim) => {
    setReportsLoading(true);
    try {
      const [sumRes, funnelRes, dailyRes, breakRes] = await Promise.all([
        fetch(`/api/enterprise/reports/summary?days=${days}`,          { credentials: 'include' }),
        fetch(`/api/enterprise/reports/funnel?days=${days}`,           { credentials: 'include' }),
        fetch(`/api/enterprise/reports/daily?days=${days}`,            { credentials: 'include' }),
        fetch(`/api/enterprise/reports/breakdown?days=${days}&dim=${dim}&limit=10`, { credentials: 'include' }),
      ]);
      const [sumData, funnelData, dailyData, breakData] = await Promise.all([
        sumRes.json(), funnelRes.json(), dailyRes.json(), breakRes.json(),
      ]);
      setReportSummary(sumData.current || null);
      setReportFunnel(funnelData.funnel || []);
      setReportDaily(dailyData.daily || []);
      setReportBreakdown(breakData);
      setReportsFetched(true);
    } catch { /* silent */ } finally { setReportsLoading(false); }
  };

  const fetchBreakdown = async (dim, days = reportsDays) => {
    try {
      const res  = await fetch(`/api/enterprise/reports/breakdown?days=${days}&dim=${dim}&limit=10`, { credentials: 'include' });
      const data = await res.json();
      setReportBreakdown(data);
    } catch { /* silent */ }
  };

  const exportReport = async (type) => {
    setReportExporting(true);
    try {
      const url = `/api/enterprise/reports/export?type=${type}&days=${reportsDays}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) return;
      const blob = await res.blob();
      const cd   = res.headers.get('Content-Disposition') || '';
      const fn   = cd.match(/filename="([^"]+)"/)?.[1] || `${type}-export.csv`;
      const a    = document.createElement('a');
      a.href     = URL.createObjectURL(blob);
      a.download = fn;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch { /* silent */ } finally { setReportExporting(false); }
  };

  // ── Referral helpers (Feature 24) ────────────────────────────────────────────

  const fetchReferrals = async (status, days) => {
    setReferralLoading(true);
    try {
      const st = status !== undefined ? status : referralStatusFilter;
      const d  = days   !== undefined ? days   : referralDays;
      const qs = `?limit=100${st !== 'all' ? `&status=${st}` : ''}`;
      const [r1, r2, r3] = await Promise.all([
        fetch(`/api/enterprise/referrals${qs}`, { credentials: 'include' }).then(r => r.json()),
        fetch(`/api/enterprise/referrals/stats?days=${d}`, { credentials: 'include' }).then(r => r.json()),
        fetch(`/api/enterprise/referrals/leaderboard?days=${d}`, { credentials: 'include' }).then(r => r.json()),
      ]);
      setReferrals(r1.referrals || []);
      setReferralTotal(r1.total || 0);
      setReferralStats(r2.stats || null);
      setReferralLeader(r3.leaderboard || []);
      setReferralFetched(true);
    } catch {} finally { setReferralLoading(false); }
  };

  const saveReferral = async (payload) => {
    setReferralSaving(true);
    try {
      const isEdit = payload.id;
      const url    = isEdit ? `/api/enterprise/referrals/${payload.id}` : '/api/enterprise/referrals';
      const res    = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setReferralCompose(false);
      setReferralEditing(null);
      fetchReferrals();
    } catch (e) { alert(e.message); } finally { setReferralSaving(false); }
  };

  const deleteReferral = async (id) => {
    if (!confirm('Delete this referral record?')) return;
    try {
      await fetch(`/api/enterprise/referrals/${id}`, { method: 'DELETE', credentials: 'include' });
      fetchReferrals();
    } catch {}
  };

  // ── Document Manager helpers (Feature 25) ──────────────────────────────────
  const fetchDocs = async () => {
    setDocsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/documents?limit=200', { credentials: 'include' });
      const data = await res.json();
      setDocs(data.documents || []);
      setDocsTotal(data.total || 0);
      setDocsFetched(true);
    } catch {} finally { setDocsLoading(false); }
  };

  const uploadDocForLead = async (leadToken, file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { alert('File must be under 10 MB.'); return; }
    setDocsUploading(prev => ({ ...prev, [leadToken]: true }));
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res  = await fetch(`/api/leads/${leadToken}/documents`, { method: 'POST', credentials: 'include', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      fetchDocs();
    } catch (e) { alert(e.message); } finally {
      setDocsUploading(prev => { const n = { ...prev }; delete n[leadToken]; return n; });
    }
  };

  const downloadDoc = async (docId, name) => {
    try {
      const res  = await fetch(`/api/documents/${docId}/download`, { credentials: 'include' });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { alert(e.message); }
  };

  const deleteDoc = async (docId) => {
    if (!confirm('Delete this document?')) return;
    try {
      await fetch(`/api/documents/${docId}`, { method: 'DELETE', credentials: 'include' });
      fetchDocs();
    } catch {}
  };

  // ── Notification helpers (Feature 23) ────────────────────────────────────────

  const fetchNotifications = async () => {
    setNotifLoading(true);
    try {
      const res  = await fetch('/api/notifications?limit=50', { credentials: 'include' });
      const data = await res.json();
      setNotifications(data.notifications || []);
      setNotifUnread(data.unread || 0);
      setNotifFetched(true);
    } catch {} finally { setNotifLoading(false); }
  };

  const markNotifRead = async (id) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: 'PATCH', credentials: 'include' });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setNotifUnread(prev => Math.max(0, prev - 1));
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await fetch('/api/notifications/read-all', { method: 'POST', credentials: 'include' });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setNotifUnread(0);
    } catch {}
  };

  const deleteNotif = async (id) => {
    try {
      await fetch(`/api/notifications/${id}`, { method: 'DELETE', credentials: 'include' });
      setNotifications(prev => { const r = prev.find(n => n.id === id); setNotifUnread(u => r && !r.is_read ? Math.max(0, u-1) : u); return prev.filter(n => n.id !== id); });
    } catch {}
  };

  const clearAllNotifs = async () => {
    if (!confirm('Clear all notifications?')) return;
    try {
      await fetch('/api/notifications', { method: 'DELETE', credentials: 'include' });
      setNotifications([]);
      setNotifUnread(0);
    } catch {}
  };

  // Poll unread count every 60s after first fetch
  useEffect(() => {
    if (!attorney) return;
    fetchNotifications();
    const interval = setInterval(async () => {
      try {
        const res  = await fetch('/api/notifications?limit=1', { credentials: 'include' });
        const data = await res.json();
        setNotifUnread(data.unread || 0);
      } catch {}
    }, 60000);
    return () => clearInterval(interval);
  }, [attorney]);

  // ── Role & Permission helpers (Feature 22) ────────────────────────────────────

  const fetchRoles = async () => {
    setRolesLoading(true);
    try {
      const res  = await fetch('/api/enterprise/roles', { credentials: 'include' });
      const data = await res.json();
      setRoles(data.roles || []);
      setRoleScopes(data.scopes || []);
      setRolesFetched(true);
    } catch {} finally { setRolesLoading(false); }
  };

  const fetchRoleAttnys = async () => {
    setRoleAttnysLoading(true);
    try {
      const res  = await fetch('/api/enterprise/roles/attorneys', { credentials: 'include' });
      const data = await res.json();
      setRoleAttnys(data.attorneys || []);
    } catch {} finally { setRoleAttnysLoading(false); }
  };

  const saveRole = async (data) => {
    setRoleSaving(true);
    try {
      const isNew = !data.id;
      const url   = isNew ? '/api/enterprise/roles' : `/api/enterprise/roles/${data.id}`;
      const res   = await fetch(url, {
        method: isNew ? 'POST' : 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Save failed');
      setRoleEditor(null);
      fetchRoles();
    } catch (e) { alert(e.message); } finally { setRoleSaving(false); }
  };

  const deleteRole = async (id) => {
    if (!confirm('Delete this role? Attorneys assigned to it will become unassigned.')) return;
    try {
      await fetch(`/api/enterprise/roles/${id}`, { method: 'DELETE', credentials: 'include' });
      fetchRoles();
    } catch {}
  };

  const assignRole = async (roleId, attorneyTokens) => {
    try {
      await fetch(`/api/enterprise/roles/${roleId}/assign`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attorney_tokens: attorneyTokens }),
      });
      setRoleAssignOpen(null);
      fetchRoles();
      fetchRoleAttnys();
    } catch {}
  };

  // ── Appointment Scheduler helpers (Feature 21) ────────────────────────────────

  const fetchAppointments = async (status) => {
    setApptLoading(true);
    try {
      const st = status !== undefined ? status : apptStatusFilter;
      const qs = st !== 'all' ? `?status=${st}&limit=100` : '?limit=100';
      const res  = await fetch(`/api/enterprise/appointments${qs}`, { credentials: 'include' });
      const data = await res.json();
      setAppointments(data.appointments || []);
      setApptTotal(data.total || 0);
      setApptFetched(true);
    } catch {} finally { setApptLoading(false); }
  };

  const saveAppointment = async (payload) => {
    setApptSaving(true);
    try {
      const isEdit = payload.id;
      const url    = isEdit ? `/api/enterprise/appointments/${payload.id}` : '/api/enterprise/appointments';
      const res    = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setApptCompose(false);
      setApptEditing(null);
      fetchAppointments();
    } catch (e) { alert(e.message); } finally { setApptSaving(false); }
  };

  const cancelAppointment = async (id) => {
    if (!confirm('Cancel this appointment?')) return;
    try {
      await fetch(`/api/enterprise/appointments/${id}`, { method: 'DELETE', credentials: 'include' });
      fetchAppointments();
    } catch {}
  };

  // ── Outreach Hub helpers (Feature 20) ────────────────────────────────────────

  const fetchOutreachMsgs = async (channel) => {
    setOutreachLoading(true);
    try {
      const ch = channel || outreachChannel;
      const qs = ch !== 'all' ? `?channel=${ch}&limit=100` : '?limit=100';
      const res  = await fetch(`/api/enterprise/outreach/messages${qs}`, { credentials: 'include' });
      const data = await res.json();
      setOutreachMsgs(data.messages || []);
      setOutreachTotal(data.total || 0);
      setOutreachFetched(true);
    } catch {} finally { setOutreachLoading(false); }
  };

  const fetchOutreachTemplates = async () => {
    try {
      const res  = await fetch('/api/enterprise/outreach/templates', { credentials: 'include' });
      const data = await res.json();
      setOutreachTemplates(data.templates || []);
      setOutreachTplFetched(true);
    } catch {}
  };

  const sendOutreach = async (payload) => {
    setOutreachSending(true);
    try {
      const res = await fetch('/api/enterprise/outreach/send', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Send failed');
      setOutreachCompose(false);
      fetchOutreachMsgs(outreachChannel);
    } catch (e) { alert(e.message); } finally { setOutreachSending(false); }
  };

  const saveOutreachTemplate = async (data) => {
    setOutreachTplSaving(true);
    try {
      const isNew = !data.id;
      const url = isNew ? '/api/enterprise/outreach/templates' : `/api/enterprise/outreach/templates/${data.id}`;
      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Save failed'); }
      setOutreachTplEditor(null);
      fetchOutreachTemplates();
    } catch (e) { alert(e.message); } finally { setOutreachTplSaving(false); }
  };

  const deleteOutreachTemplate = async (id) => {
    if (!confirm('Delete this template?')) return;
    try {
      await fetch(`/api/enterprise/outreach/templates/${id}`, { method: 'DELETE', credentials: 'include' });
      fetchOutreachTemplates();
    } catch {}
  };

  // ── Webhook helpers (Feature 19) ─────────────────────────────────────────────

  const fetchWebhooks = async () => {
    setWebhooksLoading(true);
    try {
      const res  = await fetch('/api/enterprise/webhooks', { credentials: 'include' });
      const data = await res.json();
      setWebhooks(data.webhooks || []);
      setWebhooksFetched(true);
    } catch { /* silent */ } finally { setWebhooksLoading(false); }
  };

  const saveWebhook = async (data) => {
    setWebhookSaving(true);
    try {
      const isNew = !webhookEditor?.id;
      const url   = isNew ? '/api/enterprise/webhooks' : `/api/enterprise/webhooks/${webhookEditor.id}`;
      const res   = await fetch(url, {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Save failed');
      setWebhookEditor(null);
      fetchWebhooks();
    } catch (e) { alert(e.message); } finally { setWebhookSaving(false); }
  };

  const toggleWebhook = async (id, active) => {
    try {
      await fetch(`/api/enterprise/webhooks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ active }),
      });
      setWebhooks(prev => prev.map(w => w.id === id ? { ...w, active } : w));
    } catch { /* silent */ }
  };

  const deleteWebhook = async (id) => {
    if (!confirm('Delete this webhook permanently?')) return;
    try {
      await fetch(`/api/enterprise/webhooks/${id}`, { method: 'DELETE', credentials: 'include' });
      setWebhooks(prev => prev.filter(w => w.id !== id));
    } catch { /* silent */ }
  };

  const testWebhook = async (id) => {
    try {
      const res  = await fetch(`/api/enterprise/webhooks/${id}/test`, { method: 'POST', credentials: 'include' });
      const data = await res.json();
      alert(data.message || 'Test fired.');
    } catch { /* silent */ }
  };

  const fetchDeliveries = async (id) => {
    try {
      const res  = await fetch(`/api/enterprise/webhooks/${id}/deliveries?limit=50`, { credentials: 'include' });
      const data = await res.json();
      setWebhookDeliveries(prev => ({ ...prev, [id]: data.deliveries || [] }));
      setWebhookDeliveryOpen(id);
    } catch { /* silent */ }
  };

  // ── Attorney scorecard helpers ────────────────────────────────────────────────

  const fetchScorecards = async (days = scorecardsDays) => {
    setScorecardsLoading(true);
    try {
      const res  = await fetch(`/api/enterprise/scorecards?days=${days}`, { credentials: 'include' });
      const data = await res.json();
      setScorecards(data.scorecards || []);
      setScorecardsFetched(true);
    } catch { /* silent */ } finally { setScorecardsLoading(false); }
  };

  const fetchScorecardDetail = async (token) => {
    setScorecardDetailLoading(true);
    setScorecardDetail(null);
    try {
      const res  = await fetch(`/api/enterprise/scorecards/${token}?days=${scorecardsDays}`, { credentials: 'include' });
      const data = await res.json();
      setScorecardDetail(data);
    } catch { /* silent */ } finally { setScorecardDetailLoading(false); }
  };

  // Condition / action row helpers
  const addCondition  = () => setWorkflowDraft(d => ({ ...d, conditions: [...d.conditions, { field: 'case_type', op: 'equals', value: '' }] }));
  const removeCondition = (i) => setWorkflowDraft(d => ({ ...d, conditions: d.conditions.filter((_, j) => j !== i) }));
  const updateCondition = (i, k, v) => setWorkflowDraft(d => ({ ...d, conditions: d.conditions.map((c, j) => j === i ? { ...c, [k]: v } : c) }));

  const addAction     = () => setWorkflowDraft(d => ({ ...d, actions: [...d.actions, { type: 'log_note', value: '' }] }));
  const removeAction  = (i) => setWorkflowDraft(d => ({ ...d, actions: d.actions.filter((_, j) => j !== i) }));
  const updateAction  = (i, k, v) => setWorkflowDraft(d => ({ ...d, actions: d.actions.map((a, j) => j === i ? { ...a, [k]: v } : a) }));

  const createFollowupSequence = async () => {
    if (!seqDraft.name.trim()) return;
    setFollowupSaving(true);
    try {
      const res  = await fetch('/api/enterprise/followup-sequences', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(seqDraft),
      });
      const data = await res.json();
      if (data.sequence) {
        setFollowupSeqs(prev => [data.sequence, ...prev]);
        setShowSeqForm(false);
        setSeqDraft({ name:'', description:'', trigger_status:'new', auto_enroll:false, case_type_slug:'', steps:[] });
      }
    } catch { /* silent */ } finally { setFollowupSaving(false); }
  };

  const patchFollowupSequence = async (id, patch) => {
    try {
      const res  = await fetch(`/api/enterprise/followup-sequences/${id}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data.sequence) setFollowupSeqs(prev => prev.map(s => s.id === id ? { ...s, ...data.sequence } : s));
    } catch { /* silent */ }
  };

  const deleteFollowupSequence = async (id) => {
    if (!window.confirm('Delete this sequence? Active enrollments will be cancelled.')) return;
    try {
      await fetch(`/api/enterprise/followup-sequences/${id}`, { method: 'DELETE', credentials: 'include' });
      setFollowupSeqs(prev => prev.filter(s => s.id !== id));
    } catch { /* silent */ }
  };

  const addSeqStep = () => {
    if (!seqStepDraft.title.trim()) return;
    setSeqDraft(prev => ({
      ...prev,
      steps: [...prev.steps, { ...seqStepDraft, day_offset: parseInt(seqStepDraft.day_offset) || 1 }],
    }));
    setSeqStepDraft({ day_offset: String((parseInt(seqStepDraft.day_offset)||1)+2), step_type:'task', title:'', body:'' });
  };

  const removeSeqStep = (i) => setSeqDraft(prev => ({ ...prev, steps: prev.steps.filter((_, idx) => idx !== i) }));

  const enrollLead = async (seqId) => {
    const lt = enrollTarget[seqId];
    if (!lt) return;
    setEnrollSaving(p => ({ ...p, [seqId]: true }));
    try {
      await fetch(`/api/enterprise/followup-sequences/${seqId}/enroll`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_token: lt }),
      });
      setEnrollTarget(p => ({ ...p, [seqId]: '' }));
      fetchFollowupSequences();
    } catch { /* silent */ } finally { setEnrollSaving(p => ({ ...p, [seqId]: false })); }
  };

  const completeFollowupTask = async (taskId, status) => {
    try {
      await fetch(`/api/attorney/followup-tasks/${taskId}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setMyFollowupTasks(prev => prev.filter(t => t.id !== taskId));
    } catch { /* silent */ }
  };

  const fetchMyAvailability = async () => {
    try {
      const res  = await fetch('/api/attorney/availability', { credentials: 'include' });
      const data = await res.json();
      setMyAvailability(data.availability);
      setMyOOO(data.ooo || []);
      setAvailFetched(true);
      if (data.availability) {
        setAvailDraft({
          accepting_leads: data.availability.accepting_leads !== false,
          daily_lead_cap:  data.availability.daily_lead_cap ?? '',
          timezone:        data.availability.timezone || 'America/New_York',
          working_hours:   data.availability.working_hours || [],
        });
      }
    } catch { /* silent */ }
  };

  const saveAvailability = async () => {
    setAvailSaving(true);
    try {
      const body = {
        accepting_leads: availDraft.accepting_leads,
        daily_lead_cap:  availDraft.daily_lead_cap !== '' ? parseInt(availDraft.daily_lead_cap) : null,
        timezone:        availDraft.timezone,
        working_hours:   availDraft.working_hours,
      };
      const res  = await fetch('/api/attorney/availability', {
        method: 'PUT', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.availability) setMyAvailability(data.availability);
    } catch { /* silent */ } finally { setAvailSaving(false); }
  };

  const addOOO = async () => {
    if (!oooDraft.start_date || !oooDraft.end_date) return;
    setOooSaving(true);
    try {
      const res  = await fetch('/api/attorney/ooo', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(oooDraft),
      });
      const data = await res.json();
      if (data.ooo) {
        setMyOOO(prev => [...prev, data.ooo]);
        setOooDraft({ start_date:'', end_date:'', reason:'', backup_attorney:'' });
      }
    } catch { /* silent */ } finally { setOooSaving(false); }
  };

  const deleteOOO = async (id) => {
    try {
      await fetch(`/api/attorney/ooo/${id}`, { method: 'DELETE', credentials: 'include' });
      setMyOOO(prev => prev.filter(o => o.id !== id));
    } catch { /* silent */ }
  };

  const fetchAvailFleet = async () => {
    setAvailFleetLoading(true);
    try {
      const res  = await fetch('/api/enterprise/availability', { credentials: 'include' });
      const data = await res.json();
      setAvailFleet(data.attorneys || []);
      setAvailFleetFetched(true);
    } catch { /* silent */ } finally { setAvailFleetLoading(false); }
  };

  const toggleWorkingHour = (day) => {
    setAvailDraft(prev => {
      const existing = prev.working_hours.find(h => h.day === day);
      if (existing) return { ...prev, working_hours: prev.working_hours.filter(h => h.day !== day) };
      return { ...prev, working_hours: [...prev.working_hours, { day, start:'09:00', end:'17:00' }] };
    });
  };

  const updateWorkingHourTime = (day, field, val) => {
    setAvailDraft(prev => ({
      ...prev,
      working_hours: prev.working_hours.map(h => h.day === day ? { ...h, [field]: val } : h),
    }));
  };

  const fetchConflictParties = async (filter = conflictPartyFilter, page = conflictPartyPage) => {
    setConflictLoading(true);
    try {
      const params = new URLSearchParams({ page });
      if (filter.q)          params.set('q', filter.q);
      if (filter.party_type) params.set('party_type', filter.party_type);
      const res  = await fetch(`/api/enterprise/conflicts/parties?${params}`, { credentials: 'include' });
      const data = await res.json();
      setConflictParties(data.parties || []);
      setConflictPartyTotal(data.total || 0);
      setConflictFetched(true);
    } catch { /* silent */ } finally { setConflictLoading(false); }
  };

  const fetchConflictHits = async () => {
    setConflictHitsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/conflicts/hits?resolved=false', { credentials: 'include' });
      const data = await res.json();
      setConflictHits(data.hits || []);
      setConflictHitsFetched(true);
    } catch { /* silent */ } finally { setConflictHitsLoading(false); }
  };

  const addConflictParty = async () => {
    if (!conflictPartyDraft.full_name.trim()) return;
    setConflictSaving(true);
    try {
      const body = { ...conflictPartyDraft,
        aliases: conflictPartyDraft.aliases ? conflictPartyDraft.aliases.split(',').map(s => s.trim()).filter(Boolean) : [] };
      const res  = await fetch('/api/enterprise/conflicts/parties', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.party) {
        setConflictParties(prev => [data.party, ...prev]);
        setConflictPartyForm(false);
        setConflictPartyDraft({ full_name:'', party_type:'client', phone:'', email:'', case_ref:'', case_type:'', notes:'', aliases:'' });
      }
    } catch { /* silent */ } finally { setConflictSaving(false); }
  };

  const deleteConflictParty = async (id) => {
    if (!window.confirm('Remove this party from the conflicts list?')) return;
    try {
      await fetch(`/api/enterprise/conflicts/parties/${id}`, { method: 'DELETE', credentials: 'include' });
      setConflictParties(prev => prev.filter(p => p.id !== id));
    } catch { /* silent */ }
  };

  const resolveConflictHit = async (hitId) => {
    try {
      const res  = await fetch(`/api/enterprise/conflicts/hits/${hitId}/resolve`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolution: conflictResolution }),
      });
      const data = await res.json();
      if (data.hit) {
        setConflictHits(prev => prev.filter(h => h.id !== hitId));
        setConflictResolvingId(null);
        setConflictResolution('');
      }
    } catch { /* silent */ }
  };

  const runConflictSearch = async () => {
    if (!conflictSearch.name && !conflictSearch.phone && !conflictSearch.email) return;
    setConflictSearching(true);
    try {
      const res  = await fetch('/api/enterprise/conflicts/search', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(conflictSearch),
      });
      const data = await res.json();
      setConflictSearchResult(data);
    } catch { /* silent */ } finally { setConflictSearching(false); }
  };

  const fetchDistribution = async () => {
    setDistLoading(true);
    try {
      const res  = await fetch('/api/enterprise/distribution-rules', { credentials: 'include' });
      const data = await res.json();
      setDistRules(data.rules || []);
      setDistFetched(true);
    } catch { /* silent */ } finally { setDistLoading(false); }
  };

  const fetchDistLoad = async (ruleId) => {
    setDistLoadFetching(p => ({ ...p, [ruleId]: true }));
    try {
      const res  = await fetch(`/api/enterprise/distribution-rules/${ruleId}/load`, { credentials: 'include' });
      const data = await res.json();
      setDistLoadStats(p => ({ ...p, [ruleId]: data.load || [] }));
    } catch { /* silent */ } finally { setDistLoadFetching(p => ({ ...p, [ruleId]: false })); }
  };

  const createDistRule = async () => {
    if (!distDraft.rule_name.trim()) return;
    setDistSaving(true);
    try {
      const res  = await fetch('/api/enterprise/distribution-rules', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...distDraft, priority: parseInt(distDraft.priority) || 0,
          office_id: distDraft.office_id || null }),
      });
      const data = await res.json();
      if (data.rule) {
        setDistRules(prev => [...prev, data.rule]);
        setShowDistForm(false);
        setDistDraft({ rule_name:'', method:'round_robin', case_type_slug:'', office_id:'', priority:0 });
      }
    } catch { /* silent */ } finally { setDistSaving(false); }
  };

  const patchDistRule = async (ruleId, patch) => {
    try {
      const res  = await fetch(`/api/enterprise/distribution-rules/${ruleId}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data.rule) setDistRules(prev => prev.map(r => r.id === ruleId ? { ...r, ...data.rule } : r));
    } catch { /* silent */ }
  };

  const deleteDistRule = async (ruleId) => {
    if (!window.confirm('Delete this distribution rule? Leads will no longer be auto-assigned by it.')) return;
    try {
      await fetch(`/api/enterprise/distribution-rules/${ruleId}`, { method: 'DELETE', credentials: 'include' });
      setDistRules(prev => prev.filter(r => r.id !== ruleId));
      setDistExpanded(e => e === ruleId ? null : e);
    } catch { /* silent */ }
  };

  const addDistSlot = async (ruleId) => {
    const draft = distSlotDraft[ruleId] || {};
    if (!draft.attorney_token) return;
    setDistSaving(true);
    try {
      const res  = await fetch(`/api/enterprise/distribution-rules/${ruleId}/slots`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attorney_token: draft.attorney_token,
          weight: parseInt(draft.weight) || 1,
          max_capacity: draft.max_capacity ? parseInt(draft.max_capacity) : null }),
      });
      const data = await res.json();
      if (data.slot) {
        const atty = enterpriseAttorneys.find(a => a.attorney_token === draft.attorney_token);
        const slot = { ...data.slot, attorney_name: atty?.name || draft.attorney_token };
        setDistRules(prev => prev.map(r => r.id === ruleId
          ? { ...r, slots: [...(r.slots || []), slot] } : r));
        setDistSlotDraft(p => ({ ...p, [ruleId]: { attorney_token:'', weight:1, max_capacity:'' } }));
      }
    } catch { /* silent */ } finally { setDistSaving(false); }
  };

  const removeDistSlot = async (ruleId, slotId) => {
    try {
      await fetch(`/api/enterprise/distribution-rules/${ruleId}/slots/${slotId}`,
        { method: 'DELETE', credentials: 'include' });
      setDistRules(prev => prev.map(r => r.id === ruleId
        ? { ...r, slots: (r.slots || []).filter(s => s.id !== slotId) } : r));
    } catch { /* silent */ }
  };

  const updateDistSlot = async (ruleId, slotId, patch) => {
    try {
      const res  = await fetch(`/api/enterprise/distribution-rules/${ruleId}/slots/${slotId}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data.slot) {
        setDistRules(prev => prev.map(r => r.id === ruleId
          ? { ...r, slots: (r.slots || []).map(s => s.id === slotId ? { ...s, ...data.slot } : s) } : r));
      }
    } catch { /* silent */ }
  };

  const fetchEscalation = async () => {
    setEscalationLoading(true);
    try {
      const [rulesRes, staleRes] = await Promise.all([
        fetch('/api/enterprise/escalation-rules', { credentials: 'include' }),
        fetch('/api/enterprise/escalation-rules/stale-leads', { credentials: 'include' }),
      ]);
      const [rData, sData] = await Promise.all([rulesRes.json(), staleRes.json()]);
      setEscalationRules(rData.rules || []);
      setEscalationStale(sData.leads || []);
      setEscalationFetched(true);
    } catch { /* silent */ } finally { setEscalationLoading(false); }
  };

  const fetchEscalationEvents = async () => {
    setEscalationEventsLoading(true);
    try {
      const res  = await fetch('/api/enterprise/escalation-rules/events', { credentials: 'include' });
      const data = await res.json();
      setEscalationEvents(data.events || []);
    } catch { /* silent */ } finally { setEscalationEventsLoading(false); }
  };

  const createEscalationRule = async () => {
    if (!newRule.rule_name.trim() || !newRule.trigger_type || !newRule.threshold_hours) return;
    setEscalationSaving(true);
    try {
      const res  = await fetch('/api/enterprise/escalation-rules', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newRule, threshold_hours: parseFloat(newRule.threshold_hours) }),
      });
      const data = await res.json();
      if (data.rule) {
        setEscalationRules(prev => [...prev, data.rule]);
        setShowNewRuleForm(false);
        setNewRule({ rule_name:'', trigger_type:'unclaimed', threshold_hours:2, notify_target:'firm_admin', notify_email:'', office_id:'' });
        fetchEscalation();
      }
    } catch { /* silent */ } finally { setEscalationSaving(false); }
  };

  const toggleEscalationRule = async (id, active) => {
    try {
      const res  = await fetch(`/api/enterprise/escalation-rules/${id}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active }),
      });
      const data = await res.json();
      if (data.rule) setEscalationRules(prev => prev.map(r => r.id === id ? { ...r, active } : r));
    } catch { /* silent */ }
  };

  const deleteEscalationRule = async (id) => {
    try {
      await fetch(`/api/enterprise/escalation-rules/${id}`, { method: 'DELETE', credentials: 'include' });
      setEscalationRules(prev => prev.filter(r => r.id !== id));
      setEscalationStale(prev => prev.filter(l => l.rule_id !== id));
    } catch { /* silent */ }
  };

  const saveOffice = async () => {
    setOfficeSaving(true);
    try {
      const url    = officeModalMode === 'edit' ? `/api/enterprise/offices/${officeEditId}` : '/api/enterprise/offices';
      const method = officeModalMode === 'edit' ? 'PATCH' : 'POST';
      const res    = await fetch(url, {
        method, credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(officeModalData),
      });
      const d = await res.json();
      const saved = d.office;
      if (saved) {
        if (officeModalMode === 'edit') {
          setEnterpriseOffices(prev => prev.map(o => o.id === saved.id ? { ...o, ...saved } : o));
        } else {
          setEnterpriseOffices(prev => [{ ...saved, attorney_count: 0 }, ...prev]);
        }
        setOfficeModalOpen(false);
        setOfficeModalData({ name:'', state:'', state_code:'', city:'', address:'', phone_number:'', timezone:'America/New_York', overflow_office_id:'', overflow_after_hours:true });
        setOfficeEditId(null);
      }
    } catch { /* silent */ } finally { setOfficeSaving(false); }
  };

  const deleteOffice = async (id) => {
    try {
      await fetch(`/api/enterprise/offices/${id}`, { method: 'DELETE', credentials: 'include' });
      setEnterpriseOffices(prev => prev.filter(o => o.id !== id));
      setOfficeDeleteConfirm(null);
    } catch { /* silent */ }
  };

  const fetchReport = async (from, to, groupBy, officeId) => {
    setReportLoading(true);
    try {
      const qs = new URLSearchParams({ from, to, group_by: groupBy, ...(officeId ? { office_id: officeId } : {}) }).toString();
      const res = await fetch(`/api/enterprise/report?${qs}`, { credentials: 'include' });
      const d = await res.json();
      setReportData(d);
    } catch { /* silent */ } finally { setReportLoading(false); }
  };

  const downloadExport = (from, to, officeId) => {
    const qs = new URLSearchParams({ from, to, ...(officeId ? { office_id: officeId } : {}) }).toString();
    window.open(`/api/enterprise/export?${qs}`, '_blank');
  };

  const fetchSlaStats = async () => {
    try {
      const [slaRes, atRiskRes] = await Promise.all([
        fetch('/api/enterprise/sla', { credentials: 'include' }),
        fetch('/api/enterprise/sla/at-risk', { credentials: 'include' }),
      ]);
      const d = await slaRes.json();
      const ar = await atRiskRes.json();
      setSlaStats(d.offices || []);
      setSlaUnassigned(d.unassigned || {});
      setSlaAtRisk(ar.leads || []);
      setSlaFetched(true);
    } catch { /* silent */ }
  };

  const saveSlaSettings = async (officeId) => {
    setSlaSaving(true);
    try {
      await fetch(`/api/enterprise/offices/${officeId}/sla`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(slaForm),
      });
      setSlaStats(prev => prev.map(o => o.id === officeId ? { ...o, ...slaForm } : o));
      setSlaEditing(null);
    } catch { /* silent */ } finally { setSlaSaving(false); }
  };

  const fetchSlaBreached = async (officeId) => {
    if (slaBreachedOffice === officeId) { setSlaBreachedOffice(null); setSlaBreached([]); return; }
    setSlaBreachedOffice(officeId);
    setSlaBreachedLoading(true);
    try {
      const qs = officeId ? `?office_id=${officeId}` : '';
      const res = await fetch(`/api/enterprise/sla/breached${qs}`, { credentials: 'include' });
      const d = await res.json();
      setSlaBreached(d.leads || []);
    } catch { /* silent */ } finally { setSlaBreachedLoading(false); }
  };

  const assignAttorneyToOffice = async (token, officeId) => {
    setAssignSaving(prev => ({ ...prev, [token]: true }));
    try {
      await fetch(`/api/enterprise/attorneys/${token}/office`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ office_id: officeId || null }),
      });
      setAssignAttorneyOffice(prev => ({ ...prev, [token]: officeId }));
    } catch { /* silent */ } finally { setAssignSaving(prev => ({ ...prev, [token]: false })); }
  };

  const submitCustomRequest = async () => {
    if (!newRequestText.trim() || requestSubmitting) return;
    setRequestSubmitting(true);
    setRequestSubmitMsg('');
    try {
      const res = await fetch('/api/custom-requests', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: newRequestCategory, request_text: newRequestText.trim() }),
      });
      const d = await res.json();
      if (d.request) {
        setCustomRequests(prev => [d.request, ...prev]);
        setNewRequestText('');
        setNewRequestCategory('general');
        setRequestSubmitMsg('Request submitted — our team will follow up today.');
        setTimeout(() => setRequestSubmitMsg(''), 6000);
      } else {
        setRequestSubmitMsg(d.error || 'Submission failed.');
      }
    } catch { setRequestSubmitMsg('Network error — please try again.'); }
    finally { setRequestSubmitting(false); }
  };

  const fetchEmailContacts = async (audience = emailAudience) => {
    try {
      const res = await fetch(`/api/firm/email/contacts?audience=${audience}`, { credentials: 'include' });
      const d = await res.json();
      setEmailContacts(d.contacts || []);
      setEmailContactTotal(d.total || 0);
    } catch { /* silent */ }
  };

  const fetchEmailHistory = async () => {
    try {
      const res = await fetch('/api/firm/email/history', { credentials: 'include' });
      const d = await res.json();
      setEmailHistory(d.campaigns || []);
      setEmailHistoryFetched(true);
    } catch { /* silent */ }
  };

  const composeWithAI = async () => {
    if (!emailPurpose.trim()) return;
    setEmailComposing(true);
    try {
      const res = await fetch('/api/firm/email/compose', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: emailPurpose, tone: 'professional',
          firm_name: attorney?.firm_name || attorney?.name,
          attorney_name: attorney?.name,
        }),
      });
      const d = await res.json();
      if (d.subject) setEmailSubject(d.subject);
      if (d.body_html) setEmailBodyHtml(d.body_html);
      if (d.body_text) setEmailBodyText(d.body_text);
    } catch { /* silent */ }
    finally { setEmailComposing(false); }
  };

  const previewEmail = async () => {
    await fetchEmailContacts(emailAudience);
    setEmailPreviewed(true);
  };

  const sendCampaign = async () => {
    if (!emailSubject || !emailBodyHtml) return;
    setEmailSending(true);
    setEmailSentMsg('');
    try {
      const res = await fetch('/api/firm/email/send', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: emailSubject,
          body_html: emailBodyHtml,
          body_text: emailBodyText,
          from_name: emailFromName,
          reply_to: emailReplyTo,
          audience: emailAudience,
        }),
      });
      const d = await res.json();
      if (d.ok) {
        setEmailSentMsg(`Sending to ${d.queued} contacts. Check history for results.`);
        setEmailTab('history');
        setTimeout(fetchEmailHistory, 3000);
      } else {
        setEmailSentMsg(d.error || 'Send failed');
      }
    } catch { setEmailSentMsg('Send failed — check your network.'); }
    finally { setEmailSending(false); }
  };

  const fetchAudit = async () => {
    setAuditLoading(true);
    try {
      const res = await fetch('/api/firm/cases/vulnerabilities', { credentials: 'include' });
      const d = await res.json();
      setAuditCases(d.cases || []);
      setAuditCounts(d.counts || { high: 0, medium: 0, low: 0, unanalyzed: 0 });
      setAuditFetched(true);
    } catch { /* silent */ }
    finally { setAuditLoading(false); }
  };

  const runBatchAnalysis = async () => {
    setAuditBatching(true);
    try {
      await fetch('/api/firm/cases/analyze-batch', { method: 'POST', credentials: 'include' });
      setTimeout(fetchAudit, 4000); // give it a moment then refresh
    } catch { /* silent */ }
    finally { setAuditBatching(false); }
  };

  const fetchActiveCases = async () => {
    setActiveLoading(true);
    try {
      const res = await fetch('/api/firm/cases/active', { credentials: 'include' });
      const d = await res.json();
      setActiveCases(d.cases || []);
      setActiveFetched(true);
    } catch { /* silent */ }
    finally { setActiveLoading(false); }
  };

  const fetchGatherItems = async (caseId) => {
    setGatherLoading(p => ({ ...p, [caseId]: true }));
    try {
      const res = await fetch(`/api/firm/cases/${caseId}/gather`, { credentials: 'include' });
      const d = await res.json();
      setGatherItems(p => ({ ...p, [caseId]: d.items || [] }));
    } catch { /* silent */ }
    finally { setGatherLoading(p => ({ ...p, [caseId]: false })); }
  };

  const toggleGatherItem = async (caseId, itemId, gathered) => {
    setGatherItems(p => ({
      ...p,
      [caseId]: (p[caseId] || []).map(i => i.id === itemId ? { ...i, gathered } : i),
    }));
    try {
      await fetch(`/api/firm/gather/${itemId}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gathered }),
      });
    } catch { /* silent */ }
  };

  const deleteGatherItem = async (caseId, itemId) => {
    setGatherItems(p => ({ ...p, [caseId]: (p[caseId] || []).filter(i => i.id !== itemId) }));
    try {
      await fetch(`/api/firm/gather/${itemId}`, { method: 'DELETE', credentials: 'include' });
    } catch { /* silent */ }
  };

  const addGatherItem = async (caseId) => {
    const text = (addItemText[caseId] || '').trim();
    if (!text) return;
    const priority = addItemPri[caseId] || 'medium';
    setAddItemText(p => ({ ...p, [caseId]: '' }));
    try {
      const res = await fetch(`/api/firm/cases/${caseId}/gather`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: text, priority }),
      });
      const d = await res.json();
      if (d.item) setGatherItems(p => ({ ...p, [caseId]: [...(p[caseId] || []), d.item] }));
    } catch { /* silent */ }
  };

  const runPredictGather = async (caseId) => {
    setPredicting(p => ({ ...p, [caseId]: true }));
    try {
      await fetch(`/api/firm/cases/${caseId}/predict-gather`, { method: 'POST', credentials: 'include' });
      await fetchGatherItems(caseId);
    } catch { /* silent */ }
    finally { setPredicting(p => ({ ...p, [caseId]: false })); }
  };

  const saveNewCase = async (e) => {
    e.preventDefault();
    setNewCaseSaving(true);
    try {
      const res = await fetch('/api/firm/cases', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newCaseForm, case_status: 'ongoing' }),
      });
      const d = await res.json();
      if (d.case) {
        setActiveCases(p => [{ ...d.case, gather_total: 0, gather_done: 0, gather_high_pending: 0 }, ...p]);
        setNewCaseOpen(false);
        setNewCaseForm({ title:'', case_number:'', client_name:'', practice_area:'',
                         court_name:'', opposing_counsel:'', filed_date:'', facts:'', summary:'' });
        // Auto-run gather prediction if facts were entered
        if (newCaseForm.facts || newCaseForm.summary) {
          setTimeout(() => runPredictGather(d.case.id), 800);
        }
      }
    } catch { /* silent */ }
    finally { setNewCaseSaving(false); }
  };

  useEffect(() => {
    fetchMe();
    fetchLeads();
    fetchVoicemails();
    fetchVips();
    fetchConnectors();
    fetchDnd();
    // If returning from Square checkout, switch to billing tab and refresh
    const p = new URLSearchParams(window.location.search);
    if (p.get('billing') === 'success') {
      setTab('billing');
      fetchBillingStatus();
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [fetchMe, fetchLeads, fetchVoicemails, fetchVips, fetchConnectors, fetchDnd]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const id = setInterval(() => { fetchLeads(); fetchVoicemails(); }, 30_000);
    return () => clearInterval(id);
  }, [fetchLeads, fetchVoicemails]);

  useEffect(() => {
    if (tab === 'phone'    && !phoneFetched)         fetchPhoneSettings();
    if (tab === 'billing'  && !billingFetched)      fetchBillingStatus();
    if (tab === 'fleet'    && !fleetFetched)         fetchFleet();
    if (tab === 'audit'    && !auditFetched)          fetchAudit();
    if (tab === 'audit'    && !activeFetched)         fetchActiveCases();
    if (tab === 'outreach' && !emailHistoryFetched)  { fetchEmailHistory(); fetchEmailContacts(); }
    if (tab === 'prospect'     && !crmFetched)       fetchCrm();
    if (tab === 'prospect'     && !followupFetched)  fetchFollowups();
    if (tab === 'intelligence' && !rulesFetched)     fetchFirmRules();
    if (tab === 'intelligence' && !queueFetched)     fetchReviewQueue();
    if (tab === 'intelligence' && !logFetched)       fetchDecisionLog();
    if (tab === 'custom'       && !requestsFetched)  fetchCustomRequests();
    if (tab === 'widget'       && !widgetFetched)    fetchWidgetSettings();
    if (tab === 'home'         && !statsFetched)     fetchStats();
    if (tab === 'probono'      && !proBonoFetched)   { fetchProBono(); fetchProBonoSummary(); }
    if (tab === 'enterprise'   && !enterpriseFetched) fetchEnterprise();
    if (tab === 'enterprise')  {
      fetch('/api/attorney/broadcasts/unread-count', { credentials: 'include' })
        .then(r => r.json()).then(d => setBroadcastUnread(d.unread || 0)).catch(() => {});
    }
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLawResearch = async (e) => {
    e?.preventDefault();
    if (!lawQuestion.trim() || lawLoading) return;
    setLawLoading(true);
    setLawAnswer('');
    setLawAngles([]);
    setLawActiveAngle(0);
    setLawCases([]);
    try {
      const res = await fetch('/api/law/research', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: lawQuestion }),
      });
      const d = await res.json();
      if (d.error) { setLawAnswer(`Error: ${d.error}`); return; }
      setLawAnswer(d.answer);
      setLawAngles(d.angles || []);
      setLawCases(d.cases || []);
      setLawHistory(prev => [{ question: lawQuestion, answer: d.answer, angles: d.angles || [], cases: d.cases || [], ts: Date.now() }, ...prev.slice(0, 19)]);
    } catch { setLawAnswer('Research failed — check your connection and try again.'); }
    finally { setLawLoading(false); }
  };

  const handleFileUpload = async (file) => {
    if (!file || lawLoading) return;
    setLawLoading(true);
    setLawAnswer('');
    setLawAngles([]);
    setLawActiveAngle(0);
    setLawCases([]);
    const fd = new FormData();
    fd.append('file', file);
    if (lawQuestion.trim()) fd.append('question', lawQuestion);
    try {
      const res = await fetch('/api/law/upload', { method: 'POST', credentials: 'include', body: fd });
      const d = await res.json();
      if (d.error) { setLawAnswer(`Error: ${d.error}`); return; }
      setLawAnswer(d.answer);
      setLawAngles(d.angles || []);
      setLawCases(d.cases || []);
      setLawHistory(prev => [{ question: d.filename || file.name, answer: d.answer, angles: d.angles || [], cases: d.cases || [], ts: Date.now() }, ...prev.slice(0, 19)]);
    } catch { setLawAnswer('Upload failed — check your connection and try again.'); }
    finally { setLawLoading(false); }
  };

  const claim = async (token) => {
    setClaiming(token);
    setError('');
    try {
      const res = await fetch(`/api/attorney/leads/${token}/claim`, {
        method: 'POST', credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Could not claim lead'); return; }
      await fetchLeads();
      setTab('mine');
      setExpanded(token);
    } catch {
      setError('Network error — please try again.');
    } finally {
      setClaiming(null);
    }
  };

  const markHeard = async (id) => {
    try {
      await fetch(`/api/attorney/voicemails/${id}/read`, { method: 'PATCH', credentials: 'include' });
      setVoicemails(prev => prev.map(v => v.id === id ? { ...v, heard: true } : v));
    } catch {}
  };

  const revokeDevice = async (id) => {
    await fetch(`/api/attorney/trusted-devices/${id}`, {
      method: 'DELETE', credentials: 'include',
    });
    fetchDevices();
  };

  const logout = async () => {
    await fetch('/api/attorney/logout', { method: 'POST', credentials: 'include' });
    nav('/attorney/login');
  };

  const displayLeads  = tab === 'new' ? leads : myLeads;
  const unheardCount  = voicemails.filter(v => !v.heard).length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Step-by-step onboarding wizard — starter tier, first login only */}
      {showWizard && attorney && (
        <StarterOnboarding attorney={attorney} onDone={dismissWizard} />
      )}

      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-600 flex items-center justify-center">
              <Scale size={16} className="text-white" />
            </div>
            <span className="font-bold text-gray-900">IntakeAI</span>
            <span className="text-xs text-gray-400 ml-1">Attorney Portal</span>
          </div>

          <div className="flex items-center gap-2">
            {attorney && (
              <span className="text-sm text-gray-600 hidden sm:block mr-1">
                {attorney.name}
              </span>
            )}
            {/* DND Toggle — shown for all tiers, accessible on mobile */}
            <button
              onClick={toggleDnd}
              disabled={dndLoading}
              title={dnd ? 'Do Not Disturb ON — tap to turn off' : 'Rachel is answering calls — tap to enable Do Not Disturb'}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all select-none ${
                dnd
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-green-100 text-green-700 hover:bg-green-200'
              } ${dndLoading ? 'opacity-60 cursor-wait' : ''}`}
            >
              <span className={`w-2 h-2 rounded-full ${dnd ? 'bg-red-200' : 'bg-green-500'}`} />
              {dnd ? 'DND' : 'Rachel ON'}
            </button>
            <button
              onClick={() => { setShowDevices(d => !d); if (!showDevices) fetchDevices(); }}
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Trusted browsers"
            >
              <Shield size={16} />
            </button>
            {/* Notification bell */}
            <div className="relative">
              <button
                onClick={() => { setNotifOpen(o => !o); if (!notifFetched) fetchNotifications(); else fetchNotifications(); }}
                className="relative p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                title="Notifications"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {notifUnread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {notifUnread > 9 ? '9+' : notifUnread}
                  </span>
                )}
              </button>

              {/* Notification drawer */}
              {notifOpen && (
                <div className="absolute right-0 top-9 w-96 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-gray-900">Notifications</span>
                      {notifUnread > 0 && <span className="text-xs px-2 py-0.5 bg-red-100 text-red-600 font-bold rounded-full">{notifUnread} new</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      {notifUnread > 0 && <button onClick={markAllRead} className="text-xs text-violet-600 font-semibold hover:underline">Mark all read</button>}
                      {notifications.length > 0 && <button onClick={clearAllNotifs} className="text-xs text-gray-400 hover:text-red-500 font-medium">Clear all</button>}
                      <button onClick={() => setNotifOpen(false)} className="text-gray-400 hover:text-gray-600 text-lg leading-none ml-1">&times;</button>
                    </div>
                  </div>
                  <div className="overflow-y-auto flex-1">
                    {notifLoading && notifications.length === 0 ? (
                      <div className="flex justify-center py-8"><div className="w-5 h-5 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" /></div>
                    ) : notifications.length === 0 ? (
                      <div className="text-center py-10">
                        <div className="text-3xl mb-2">🔔</div>
                        <p className="text-sm text-gray-400">No notifications yet</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-50">
                        {notifications.map(n => {
                          const ICONS = { new_lead: '🟢', score_ready: '🎯', appointment: '📅', sla_breach: '⚠️', workflow_fired: '⚡', outreach_sent: '📤', default: '🔔' };
                          const icon = ICONS[n.type] || ICONS.default;
                          return (
                            <div key={n.id} className={`flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors ${n.is_read ? 'opacity-60' : ''}`}>
                              <span className="text-base shrink-0 mt-0.5">{icon}</span>
                              <div className="flex-1 min-w-0" onClick={() => !n.is_read && markNotifRead(n.id)}>
                                <p className={`text-sm leading-snug ${n.is_read ? 'text-gray-500' : 'text-gray-900 font-semibold'}`}>{n.title}</p>
                                {n.body && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.body}</p>}
                                <p className="text-xs text-gray-400 mt-0.5">{new Date(n.created_at).toLocaleString()}</p>
                              </div>
                              {!n.is_read && <div className="w-2 h-2 bg-violet-500 rounded-full shrink-0 mt-1.5" />}
                              <button onClick={() => deleteNotif(n.id)} className="shrink-0 text-gray-300 hover:text-red-400 text-xs mt-0.5">✕</button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={logout}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Trusted devices panel */}
      {showDevices && (
        <div className="bg-violet-50 border-b border-violet-200">
          <div className="max-w-5xl mx-auto px-4 py-3">
            <p className="text-xs font-semibold text-violet-700 mb-2 flex items-center gap-1.5">
              <Shield size={12} /> Trusted browsers (skip 2FA for 30 days)
            </p>
            {devices.length === 0 ? (
              <p className="text-xs text-violet-500">No trusted browsers yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {devices.map(d => (
                  <div key={d.id} className="flex items-center gap-2 bg-white border border-violet-200 rounded-lg px-3 py-1.5 text-xs">
                    <span className="text-gray-700">{d.label || 'Browser'}</span>
                    <span className="text-gray-400">· expires {new Date(d.expires_at).toLocaleDateString()}</span>
                    <button onClick={() => revokeDevice(d.id)} className="text-red-400 hover:text-red-600 ml-1">
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 py-6">
        {/* Stats row */}
        {attorney && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
              {[
                { label: 'New leads',    value: leads.length,         color: 'text-violet-600' },
                { label: 'My leads',     value: myLeads.length,       color: 'text-blue-600' },
                { label: 'Firm',         value: attorney.firmName,    color: 'text-gray-700', small: true },
                { label: 'Your role',    value: attorney.role || 'Attorney', color: 'text-gray-700', small: true },
              ].map(s => (
                <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-4">
                  <p className="text-xs text-gray-500 mb-1">{s.label}</p>
                  <p className={`font-bold ${s.small ? 'text-sm' : 'text-2xl'} ${s.color} truncate`}>{s.value}</p>
                </div>
              ))}
            </div>
            {attorney.plan === 'starter' && !showWizard && (
              <button onClick={() => { localStorage.removeItem('onboarding_done'); setShowWizard(true); }}
                className="mb-4 text-xs text-violet-500 hover:text-violet-700 flex items-center gap-1 transition-colors">
                <BookOpen size={12} /> Setup guide
              </button>
            )}
          </>
        )}

        {/* Tabs + refresh */}
        <div className="flex items-center gap-2 mb-4">
          <div className="flex-1 overflow-x-auto">
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-max min-w-full">
              {[
                { id: 'home',       label: '🏠 Home' },
                { id: 'new',        label: `New (${leads.length})` },
                { id: 'mine',       label: `My Leads (${myLeads.length})` },
                { id: 'voicemail',  label: 'Voicemail', badge: unheardCount },
                { id: 'phone',      label: '📞 Rachel' },
                { id: 'widget',     label: '🟣 Widget' },
                { id: 'vip',        label: 'VIP' },
                { id: 'connectors', label: 'Connectors' },
                { id: 'lawbot',     label: '⚖️ Law Research' },
                { id: 'outreach',   label: '📧 Outreach' },
                { id: 'audit',      label: '🔍 Case Audit', badge: auditCounts.high },
                { id: 'prospect',     label: '🎯 Prospect' },
                { id: 'intelligence', label: '⚡ Intelligence', badge: pendingCount },
                { id: 'fleet',        label: '🤖 Bot Fleet' },
                { id: 'billing',    label: 'Billing' },
                { id: 'custom',     label: '💬 Custom' },
                { id: 'probono',    label: '⚖️ Pro Bono' },
                ...(attorney?.plan === 'enterprise' || attorney?.plan === 'custom' ? [{ id: 'enterprise', label: '🏢 Enterprise' }] : []),
              ].map(t => (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={`relative flex-shrink-0 px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                    tab === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}>
                  {t.label}
                  {t.badge > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                      {t.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <button onClick={() => { fetchLeads(); fetchVoicemails(); if (tab === 'home') { setStatsFetched(false); fetchStats(); } }}
            className="flex-shrink-0 flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors">
            <RefreshCw size={12} />
            {timeAgo(lastRefresh)}
          </button>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center gap-2">
            <AlertCircle size={14} />
            {error}
          </div>
        )}

        {/* Voicemail tab */}
        {tab === 'voicemail' && (
          voicemails.length === 0 ? (
            <div className="text-center py-16">
              <Mic size={32} className="mx-auto text-gray-300 mb-3" />
              <p className="text-gray-400 text-sm">No voicemails yet. When callers leave a message it will appear here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {voicemails.map(vm => (
                <div key={vm.id}
                  className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${
                    vm.heard ? 'border-gray-200' : 'border-violet-300 bg-violet-50/30'
                  }`}>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                          vm.heard ? 'bg-gray-100' : 'bg-violet-100'
                        }`}>
                          <Mic size={16} className={vm.heard ? 'text-gray-400' : 'text-violet-600'} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-gray-900">{vm.caller_name || 'Unknown caller'}</p>
                            {!vm.heard && (
                              <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-violet-100 text-violet-700">New</span>
                            )}
                          </div>
                          <p className="text-sm text-gray-500">{vm.caller_phone || 'No number'}</p>
                          <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                            <span className="flex items-center gap-1"><Clock size={11} />{timeAgo(vm.created_at)}</span>
                            <span>{formatDuration(vm.duration_seconds)}</span>
                          </div>
                        </div>
                      </div>
                      {vm.caller_phone && (
                        <a href={`tel:${vm.caller_phone}`}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 hover:bg-green-100 border border-green-200 text-green-700 text-sm font-medium rounded-lg transition-colors flex-shrink-0">
                          <Phone size={13} />
                          Call back
                        </a>
                      )}
                    </div>

                    {/* Audio player */}
                    <div className="rounded-xl bg-gray-50 border border-gray-200 p-3">
                      <p className="text-xs font-semibold text-gray-500 mb-2">Voicemail recording</p>
                      <audio
                        controls
                        preload="none"
                        className="w-full h-10"
                        onPlay={() => { if (!vm.heard) markHeard(vm.id); }}
                        src={`/api/attorney/voicemails/${vm.id}/audio`}
                      />
                    </div>

                    {vm.heard && vm.heard_at && (
                      <p className="text-xs text-gray-400 mt-2">Heard {timeAgo(vm.heard_at)}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* Rachel phone settings tab */}
        {tab === 'phone' && (
          <div className="max-w-2xl space-y-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Rachel — Phone Intake</h2>
              <p className="text-sm text-gray-500 mt-1">Rachel answers every call for your firm — 24/7, bilingual English and Spanish. Configure how she handles calls below.</p>
            </div>

            {!phoneSettings ? (
              <p className="text-sm text-gray-400">Loading…</p>
            ) : (
              <>
                {/* Webhook URL */}
                <div className="bg-violet-50 border border-violet-200 rounded-xl p-5">
                  <p className="text-xs font-bold text-violet-700 uppercase tracking-widest mb-1">Twilio Webhook URL</p>
                  <p className="text-xs text-violet-600 mb-3">Point your Twilio number at this URL (POST method) and Rachel answers every call.</p>
                  <div className="flex items-center gap-2 bg-white border border-violet-200 rounded-lg px-3 py-2">
                    <code className="flex-1 text-xs text-violet-800 break-all">{phoneSettings.webhook_url}</code>
                    <button onClick={() => { navigator.clipboard.writeText(phoneSettings.webhook_url); }}
                      className="flex-shrink-0 text-xs px-2.5 py-1 rounded bg-violet-600 text-white hover:bg-violet-700 transition-colors">Copy</button>
                  </div>
                  <div className="mt-4 space-y-1 text-xs text-violet-700">
                    <p className="font-semibold">Twilio setup — 3 steps:</p>
                    <p>1. Go to <strong>twilio.com</strong> → Phone Numbers → Active Numbers → click your number.</p>
                    <p>2. Under <strong>Voice Configuration</strong>, set webhook to the URL above (POST method).</p>
                    <p>3. Set <strong>Call Status Changes</strong> to: <code className="bg-violet-100 px-1 rounded">{phoneSettings.status_url}</code></p>
                  </div>
                </div>

                {/* Forwarding number */}
                <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Forward-to Number</label>
                    <p className="text-xs text-gray-500 mb-2">During business hours, Rachel will try to connect callers here first. Leave blank for AI-only.</p>
                    <input type="tel" value={phoneSettings.forward_number || ''}
                      onChange={e => setPhoneSettings(p => ({ ...p, forward_number: e.target.value }))}
                      placeholder="+1 555 000 0000"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400" />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Call Answering Mode</label>
                    <div className="space-y-2">
                      {[
                        { value: 'afterhours', label: 'After hours only', desc: 'Rachel answers when your office is closed. Calls during hours ring your forwarding number.' },
                        { value: 'always', label: 'Always on', desc: 'Rachel answers every call 24/7 — full AI receptionist.' },
                      ].map(opt => (
                        <label key={opt.value} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${phoneSettings.call_mode === opt.value ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}>
                          <input type="radio" name="call_mode" value={opt.value}
                            checked={phoneSettings.call_mode === opt.value}
                            onChange={() => setPhoneSettings(p => ({ ...p, call_mode: opt.value }))}
                            className="mt-0.5" />
                          <div>
                            <p className={`text-sm font-semibold ${phoneSettings.call_mode === opt.value ? 'text-violet-700' : 'text-gray-800'}`}>{opt.label}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Business hours */}
                <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Timezone</label>
                    <select value={phoneSettings.timezone || 'America/Chicago'}
                      onChange={e => setPhoneSettings(p => ({ ...p, timezone: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400">
                      {[
                        { value: 'America/New_York',    label: 'Eastern (ET)' },
                        { value: 'America/Chicago',     label: 'Central (CT)' },
                        { value: 'America/Denver',      label: 'Mountain (MT)' },
                        { value: 'America/Los_Angeles', label: 'Pacific (PT)' },
                        { value: 'America/Phoenix',     label: 'Arizona (no DST)' },
                        { value: 'America/Anchorage',   label: 'Alaska (AKT)' },
                        { value: 'Pacific/Honolulu',    label: 'Hawaii (HST)' },
                      ].map(tz => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Office Opens</label>
                      <input type="time" value={phoneSettings.business_open || '09:00'}
                        onChange={e => setPhoneSettings(p => ({ ...p, business_open: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Office Closes</label>
                      <input type="time" value={phoneSettings.business_close || '17:00'}
                        onChange={e => setPhoneSettings(p => ({ ...p, business_close: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400" />
                    </div>
                  </div>
                </div>

                {/* Voice selection */}
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                  <label className="block text-sm font-semibold text-gray-700 mb-3">Rachel's Voice</label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { value: 'Polly.Joanna-Neural', label: 'Female (Neural)', desc: 'Joanna — natural American woman', icon: '👩' },
                      { value: 'Polly.Matthew-Neural', label: 'Male (Neural)', desc: 'Matthew — natural American man', icon: '👨' },
                      { value: 'Polly.Lupe-Neural', label: 'Female Spanish', desc: 'Lupe — for Spanish-first firms', icon: '🇪🇸' },
                    ].map(opt => (
                      <label key={opt.value} className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${phoneSettings.voice === opt.value ? 'border-violet-500 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}>
                        <input type="radio" name="voice" value={opt.value}
                          checked={phoneSettings.voice === opt.value}
                          onChange={() => setPhoneSettings(p => ({ ...p, voice: opt.value }))}
                          className="sr-only" />
                        <span className="text-xl">{opt.icon}</span>
                        <div>
                          <p className={`text-xs font-bold ${phoneSettings.voice === opt.value ? 'text-violet-700' : 'text-gray-800'}`}>{opt.label}</p>
                          <p className="text-xs text-gray-500">{opt.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Save button */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => savePhoneSettings({
                      forward_number: phoneSettings.forward_number,
                      timezone: phoneSettings.timezone,
                      business_open: phoneSettings.business_open,
                      business_close: phoneSettings.business_close,
                      call_mode: phoneSettings.call_mode,
                      voice: phoneSettings.voice,
                    })}
                    disabled={phoneSaving}
                    className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors">
                    {phoneSaving ? 'Saving…' : 'Save Changes'}
                  </button>
                  {phoneSaved && <span className="text-sm text-green-600 font-medium">✓ Saved — your webhook URL has been updated</span>}
                </div>
              </>
            )}
          </div>
        )}

        {/* VIP contacts tab */}
        {tab === 'vip' && (
          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <Star size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-800">Always-connect numbers</p>
                  <p className="text-sm text-amber-700 mt-0.5">
                    When someone on this list calls your IntakeAI number, the call rings through to you
                    immediately — no AI intake, no status check. If you are marked as unavailable or in court,
                    the call still comes through.
                  </p>
                </div>
              </div>
            </div>

            {/* Add VIP form */}
            <form onSubmit={addVip} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
              <p className="text-sm font-semibold text-gray-800">Add a VIP number</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Label</label>
                  <input
                    type="text"
                    value={vipLabel}
                    onChange={e => setVipLabel(e.target.value)}
                    placeholder="e.g. Wife, Mom, Doctor"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Phone number</label>
                  <input
                    type="tel"
                    value={vipPhone}
                    onChange={e => setVipPhone(e.target.value)}
                    placeholder="+1 555 000 0000"
                    required
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                  />
                </div>
              </div>
              {vipError && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle size={12} /> {vipError}
                </p>
              )}
              <button
                type="submit"
                disabled={vipSaving}
                className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                <Plus size={14} />
                {vipSaving ? 'Saving…' : 'Add VIP number'}
              </button>
            </form>

            {/* VIP list */}
            {vips.length === 0 ? (
              <div className="text-center py-10">
                <Star size={28} className="mx-auto text-gray-300 mb-2" />
                <p className="text-gray-400 text-sm">No VIP numbers yet. Add one above.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {vips.map((v, i) => (
                  <div key={i} className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                        <Star size={14} className="text-amber-500" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{v.label}</p>
                        <p className="text-xs text-gray-500">{v.phone}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <a href={`tel:${v.phone}`}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 hover:bg-green-100 border border-green-200 text-green-700 text-xs font-medium rounded-lg transition-colors">
                        <Phone size={12} />
                        Call
                      </a>
                      <button onClick={() => removeVip(i)}
                        className="p-1.5 text-gray-300 hover:text-red-500 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Connectors tab ─────────────────────────────────────────── */}
        {tab === 'connectors' && (
          <div className="space-y-6">

            {/* Billing / Subscription */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-gray-900 text-sm mb-1">Subscription</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs px-2.5 py-1 rounded-full font-semibold capitalize"
                      style={{
                        background: attorney?.subscriptionStatus === 'active' ? '#dcfce7' : attorney?.subscriptionStatus === 'past_due' ? '#fef2f2' : '#f3f4f6',
                        color:      attorney?.subscriptionStatus === 'active' ? '#16a34a' : attorney?.subscriptionStatus === 'past_due' ? '#dc2626' : '#6b7280',
                      }}>
                      {attorney?.subscriptionStatus || 'trial'}
                    </span>
                    <span className="text-xs font-bold text-gray-900 capitalize">{attorney?.plan || 'Starter'} Plan</span>
                    {attorney?.trialEndsAt && attorney?.subscriptionStatus === 'trial' && (
                      <span className="text-xs text-gray-400">
                        Trial ends {new Date(attorney.trialEndsAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <button onClick={openBillingPortal} disabled={billingLoading}
                  className="flex items-center gap-1.5 px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50">
                  {billingLoading ? '…' : '💳 Manage Billing'}
                </button>
              </div>
              {attorney?.subscriptionStatus === 'past_due' && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                  ⚠️ Your last payment failed. Update your payment method to keep your account active.
                </div>
              )}
            </div>

            {/* Marketing Analytics Add-on */}
            <div className="bg-gradient-to-br from-slate-900 to-indigo-950 rounded-2xl border border-indigo-900 shadow-sm p-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">📊</span>
                    <p className="font-bold text-white text-sm">Marketing Analytics</p>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 font-semibold">Add-on</span>
                  </div>
                  <p className="text-slate-300 text-xs mb-3 max-w-md">
                    See exactly which ad channels are producing retained clients, your cost-per-lead by source, conversion funnel, and full ROI — 4 months of data required for the complete report.
                  </p>
                  <div className="flex flex-wrap gap-4 text-xs">
                    <span className="text-slate-400">📍 Lead source attribution</span>
                    <span className="text-slate-400">💰 Cost per lead / ROI</span>
                    <span className="text-slate-400">📈 Conversion funnel</span>
                    <span className="text-slate-400">📅 Monthly reports</span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-2xl font-extrabold text-white">$2,500<span className="text-slate-400 font-normal text-sm">/mo</span></p>
                  <p className="text-xs text-slate-500 mb-3">4-month commitment</p>
                  <button
                    onClick={() => window.open(`${window.location.origin.replace('intakeai', 'analytics')}/dashboard?token=${attorney?.clientToken || ''}`, '_blank')}
                    className="px-4 py-2 bg-yellow-400 text-slate-900 rounded-xl text-xs font-bold hover:bg-yellow-300 transition-colors">
                    Activate Analytics →
                  </button>
                </div>
              </div>
            </div>

            {/* Inbound URL — receive leads FROM Lawyers.com, Avvo, FindLaw, etc. */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-1">
                <Zap size={16} className="text-violet-600" />
                <p className="font-semibold text-gray-900 text-sm">Inbound — Receive leads from any platform</p>
              </div>
              <p className="text-xs text-gray-500 mb-3">
                Give this URL to Lawyers.com, Martindale-Nolo, Avvo, FindLaw, or any lead network. Every lead they send lands in your dashboard automatically.
              </p>
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
                <code className="flex-1 text-xs text-violet-700 truncate">{inboundUrl || 'Loading…'}</code>
                <button onClick={copyInbound} className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-violet-100 text-violet-700 hover:bg-violet-200 transition-colors flex-shrink-0">
                  {connCopied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {['Lawyers.com','Martindale-Nolo','Avvo','FindLaw','Justia','Nolo','Super Lawyers','Thumbtack','Bark'].map(p => (
                  <span key={p} className="text-xs px-2 py-1 bg-indigo-50 text-indigo-600 rounded-full border border-indigo-100">{p}</span>
                ))}
              </div>
            </div>

            {/* Outbound connectors — push leads TO other apps */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-1">
                <Plug size={16} className="text-violet-600" />
                <p className="font-semibold text-gray-900 text-sm">Outbound — Push leads to your CRM or any app</p>
              </div>
              <p className="text-xs text-gray-500 mb-4">
                Every new lead fires a webhook with full lead data. Connect to Clio, MyCase, HubSpot, Salesforce, or paste a Zapier/Make webhook to reach 5,000+ apps.
              </p>

              {/* Existing connectors */}
              {connectors.length > 0 && (
                <div className="space-y-2 mb-4">
                  {connectors.map(c => (
                    <div key={c.id} className="flex items-center justify-between gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{c.label || c.platform}</p>
                        <p className="text-xs text-gray-400 truncate">{c.url}</p>
                        {c.last_fired_at && (
                          <p className="text-xs mt-0.5" style={{ color: c.last_status >= 200 && c.last_status < 300 ? '#16a34a' : '#dc2626' }}>
                            Last: {c.last_status} · {timeAgo(c.last_fired_at)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button onClick={() => testConnector(c.id)}
                          className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors">
                          <FlaskConical size={11} />
                          {testResult[c.id] === 'testing' ? '…' : testResult[c.id] === 'ok' ? '✓' : testResult[c.id] ? '✗' : 'Test'}
                        </button>
                        <button onClick={() => toggleConnector(c.id, c.enabled)}
                          className="text-gray-400 hover:text-violet-600 transition-colors">
                          {c.enabled ? <ToggleRight size={20} className="text-violet-600" /> : <ToggleLeft size={20} />}
                        </button>
                        <button onClick={() => deleteConnector(c.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add new connector */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <select value={newConn.platform} onChange={e => setNewConn(p => ({ ...p, platform: e.target.value }))}
                    className="text-sm border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 text-gray-700 focus:outline-none focus:border-violet-400">
                    <option value="webhook">Webhook / Zapier</option>
                    <option value="clio">Clio</option>
                    <option value="mycase">MyCase</option>
                    <option value="hubspot">HubSpot</option>
                    <option value="salesforce">Salesforce</option>
                    <option value="slack">Slack</option>
                    <option value="make">Make (Integromat)</option>
                  </select>
                  <input value={newConn.label} onChange={e => setNewConn(p => ({ ...p, label: e.target.value }))}
                    placeholder="Label (optional)"
                    className="flex-1 text-sm border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 focus:outline-none focus:border-violet-400" />
                </div>
                <input value={newConn.url} onChange={e => setNewConn(p => ({ ...p, url: e.target.value }))}
                  placeholder="Webhook URL (https://…)"
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 focus:outline-none focus:border-violet-400" />
                <input value={newConn.secret} onChange={e => setNewConn(p => ({ ...p, secret: e.target.value }))}
                  placeholder="Signing secret (optional — for HMAC verification)"
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 focus:outline-none focus:border-violet-400" />
                <button onClick={addConnector} disabled={!newConn.url || connSaving}
                  className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-40">
                  <Plus size={14} />
                  {connSaving ? 'Saving…' : 'Add Connector'}
                </button>
              </div>

              {/* Payload reference */}
              <details className="mt-4">
                <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600">View payload schema</summary>
                <pre className="mt-2 text-xs bg-gray-900 text-green-300 rounded-xl p-3 overflow-x-auto">{`{
  "event": "lead.created",
  "timestamp": "2026-07-04T12:00:00Z",
  "lead": {
    "id": "abc123",
    "name": "Jane Doe",
    "phone": "+15125551234",
    "email": "jane@example.com",
    "city": "Austin",
    "state": "TX",
    "case_type": "Personal Injury",
    "description": "Car accident on I-35...",
    "urgency": "high",
    "score": 85,
    "source": "phone",
    "claim_url": "https://myintakeai.com/claim/abc123"
  }
}`}</pre>
              </details>
            </div>
          </div>
        )}

        {/* ── Billing tab ──────────────────────────────────────────── */}
        {/* ── Law Research tab ─────────────────────────────────────── */}
        {tab === 'lawbot' && (
          <div className="space-y-4">
            {/* Header */}
            <div className="bg-gradient-to-br from-slate-900 to-violet-950 rounded-2xl border border-violet-900 p-5">
              <div className="flex items-center gap-2 mb-1">
                <BookOpen size={16} className="text-violet-300" />
                <p className="font-bold text-white text-sm">Law Research</p>
                <span className="text-xs px-2 py-0.5 rounded-full bg-violet-400/10 border border-violet-400/30 text-violet-300 font-medium">Private</span>
              </div>
              <p className="text-slate-400 text-xs">Plaintiff · Defense · Common ground · Fresh perspectives · Texas statutes + CourtListener · Attorney eyes only</p>
            </div>

            {/* Computer cleanup prompt */}
            {showCleanup && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
                <div className="flex items-start gap-3">
                  <span className="text-2xl flex-shrink-0">💻</span>
                  <div className="flex-1">
                    <p className="font-bold text-amber-900 text-sm mb-1">Welcome! One quick offer before you dive in</p>
                    <p className="text-amber-800 text-xs mb-3 leading-relaxed">
                      Would you like help cleaning up and optimizing your computer? A quick tune-up can speed up your browser, free disk space, and keep your client data secure.
                    </p>
                    {!cleanupExpanded ? (
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => setCleanupExpanded(true)}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg transition-colors">
                          ✓ Yes — show me the checklist
                        </button>
                        <button onClick={() => window.open('mailto:support@myintakeai.com?subject=Computer+Cleanup+Session+Request', '_blank')}
                          className="px-3 py-1.5 bg-white border border-amber-300 text-amber-700 text-xs font-semibold rounded-lg hover:bg-amber-50 transition-colors">
                          📅 Schedule a session
                        </button>
                        <button onClick={() => { setShowCleanup(false); localStorage.setItem('cleanup_dismissed', '1'); }}
                          className="px-3 py-1.5 text-amber-600 text-xs hover:text-amber-800 transition-colors">
                          No thanks
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 mt-1">
                        {[
                          { task: 'Clear browser cache & cookies',       tip: 'Frees disk space, speeds up browsing' },
                          { task: 'Disable unnecessary startup programs', tip: 'Cuts boot time significantly' },
                          { task: 'Empty Trash / Recycle Bin',           tip: 'Quick space recovery' },
                          { task: 'Run Windows Update / macOS updates',  tip: 'Security patches + performance fixes' },
                          { task: 'Uninstall apps you no longer use',    tip: 'Frees storage and background processes' },
                          { task: 'Verify disk space (keep 15%+ free)',  tip: 'Low disk space slows everything down' },
                          { task: 'Clear Downloads folder',              tip: 'Often the biggest hidden space hog' },
                        ].map((item, i) => (
                          <div key={i} className="flex items-start gap-2.5 p-2.5 bg-white rounded-lg border border-amber-100">
                            <input type="checkbox" className="mt-0.5 accent-amber-500 flex-shrink-0" id={`ck${i}`} />
                            <label htmlFor={`ck${i}`} className="flex-1 cursor-pointer">
                              <p className="text-xs font-semibold text-gray-900">{item.task}</p>
                              <p className="text-xs text-gray-400">{item.tip}</p>
                            </label>
                          </div>
                        ))}
                        <button onClick={() => { setShowCleanup(false); localStorage.setItem('cleanup_dismissed', '1'); }}
                          className="text-xs text-amber-600 hover:text-amber-800 underline mt-1">
                          Done — hide this
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* File drop zone */}
            <div
              onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#7c3aed'; e.currentTarget.style.background = '#f5f3ff'; }}
              onDragLeave={e => { e.currentTarget.style.borderColor = '#e5e7eb'; e.currentTarget.style.background = '#fafafa'; }}
              onDrop={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#e5e7eb'; e.currentTarget.style.background = '#fafafa'; const f = e.dataTransfer.files[0]; if (f) handleFileUpload(f); }}
              onClick={() => document.getElementById('law-file-input').click()}
              style={{ border: '2px dashed #e5e7eb', borderRadius: 16, background: '#fafafa', padding: '20px', textAlign: 'center', cursor: 'pointer', transition: 'all .15s' }}>
              <input id="law-file-input" type="file" accept=".pdf,.doc,.docx,.txt,image/*" style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = ''; }} />
              <p style={{ fontSize: 13, color: '#6b7280', margin: 0 }}>
                {lawLoading ? '⏳ Analyzing…' : '📎 Drop a file or click to upload — PDF, Word, image, or text'}
              </p>
              <p style={{ fontSize: 11, color: '#9ca3af', margin: '4px 0 0' }}>Max reads it and runs the four-angle analysis automatically</p>
            </div>

            {/* Question input */}
            <form onSubmit={handleLawResearch} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <label className="block text-xs font-semibold text-gray-700 mb-2">Ask a legal research question</label>
              <textarea
                value={lawQuestion}
                onChange={e => setLawQuestion(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleLawResearch(); }}
                placeholder="Paste your case facts or ask a question — Max analyzes from all sides and surfaces angles you may not have considered yet."
                rows={3}
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-violet-400 text-gray-800 placeholder-gray-400 mb-3"
              />
              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-400">4 views: plaintiff · defense · common ground · fresh perspectives · Cmd+Enter</p>
                <button type="submit" disabled={lawLoading || !lawQuestion.trim()}
                  className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50">
                  {lawLoading ? <><Loader size={12} className="animate-spin" /> Researching…</> : <><Search size={12} /> Research</>}
                </button>
              </div>
            </form>

            {/* 3-angle research results */}
            {lawAngles.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="flex border-b border-gray-100">
                  {lawAngles.map((a, i) => (
                    <button key={i} onClick={() => setLawActiveAngle(i)}
                      className={`flex-1 px-3 py-3 text-xs font-semibold transition-colors border-b-2 ${
                        lawActiveAngle === i
                          ? 'border-violet-600 text-violet-700 bg-violet-50'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                      }`}>
                      <span className="mr-1">{a.icon}</span>
                      <span className="hidden sm:inline">{a.label}</span>
                      <span className="sm:hidden">{i === 0 ? 'Plaintiff' : i === 1 ? 'Defense' : i === 2 ? 'Common' : 'Fresh'}</span>
                    </button>
                  ))}
                </div>
                <div className="p-5">
                  <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
                    {lawAngles[lawActiveAngle]?.content || ''}
                  </div>
                </div>
              </div>
            )}

            {/* Fallback: plain answer if no angles parsed */}
            {lawAnswer && lawAngles.length === 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <p className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">Research Result</p>
                <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{lawAnswer}</div>
              </div>
            )}

            {/* Comparative case law grid */}
            {lawCases.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Case Law Comparison
                  </p>
                  <span className="text-xs text-gray-400">{lawCases.length} results · CourtListener</span>
                </div>
                <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))' }}>
                  {lawCases.map((c, i) => (
                    <div key={i} className="rounded-xl border border-gray-200 p-4 flex flex-col gap-2 hover:border-violet-300 hover:shadow-sm transition-all">
                      <div className="flex items-center justify-between">
                        <div className="w-6 h-6 rounded-full bg-violet-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-violet-700">
                          {i + 1}
                        </div>
                        {c.url && (
                          <a href={c.url} target="_blank" rel="noreferrer"
                            className="flex items-center gap-1 text-xs text-violet-600 hover:text-violet-800 font-medium">
                            <ExternalLink size={11} /> View
                          </a>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-gray-900 leading-snug">{c.name}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {c.citation && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 font-medium border border-violet-100">
                            {c.citation}
                          </span>
                        )}
                        {c.court && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                            {c.court}
                          </span>
                        )}
                        {c.date && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                            {c.date}
                          </span>
                        )}
                        {c.status && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100">
                            {c.status}
                          </span>
                        )}
                      </div>
                      {c.judge && (
                        <p className="text-xs text-gray-400">Judge: {c.judge}</p>
                      )}
                      {c.snippet && (
                        <p className="text-xs text-gray-500 leading-relaxed line-clamp-3">{c.snippet}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Research history */}
            {lawHistory.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <p className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">Session History</p>
                <div className="space-y-2">
                  {lawHistory.map((h, i) => (
                    <button key={i} onClick={() => { setLawQuestion(h.question); setLawAnswer(h.answer); setLawAngles(h.angles || []); setLawActiveAngle(0); setLawCases(h.cases); }}
                      className="w-full text-left p-3 rounded-xl hover:bg-gray-50 border border-gray-100 transition-colors">
                      <p className="text-xs font-medium text-gray-700 truncate">{h.question}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{new Date(h.ts).toLocaleTimeString()}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Outreach tab ── */}
        {tab === 'outreach' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">📧 Email Outreach</h2>
                <p className="text-sm text-gray-500">Send to every email collected from phone intakes, web forms, and imported clients.</p>
              </div>
              <div className="flex bg-gray-100 p-0.5 rounded-lg">
                {[{ id: 'compose', label: 'Compose' }, { id: 'history', label: `History (${emailHistory.length})` }].map(v => (
                  <button key={v.id} onClick={() => setEmailTab(v.id)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                      emailTab === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                    }`}>
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Compose view */}
            {emailTab === 'compose' && (
              <div className="space-y-4">
                {/* Audience + contact count */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-900">Audience</p>
                    <div className="flex bg-gray-100 p-0.5 rounded-lg">
                      {[
                        { id: 'all',     label: 'All' },
                        { id: 'leads',   label: 'Leads only' },
                        { id: 'clients', label: 'Clients only' },
                      ].map(a => (
                        <button key={a.id}
                          onClick={() => { setEmailAudience(a.id); setEmailPreviewed(false); fetchEmailContacts(a.id); }}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                            emailAudience === a.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                          }`}>
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {emailContactTotal > 0 && (
                    <p className="text-xs text-gray-500">
                      <strong className="text-violet-700">{emailContactTotal}</strong> unique email{emailContactTotal !== 1 ? 's' : ''} collected so far
                    </p>
                  )}
                </div>

                {/* AI compose */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
                  <p className="text-sm font-semibold text-gray-900">AI Draft</p>
                  <div className="flex gap-2">
                    <input value={emailPurpose} onChange={e => setEmailPurpose(e.target.value)}
                      placeholder="e.g. Follow up with leads who called last month, offer a free consultation"
                      className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                    <button onClick={composeWithAI} disabled={emailComposing || !emailPurpose.trim()}
                      className="flex items-center gap-1.5 text-xs bg-violet-600 text-white px-3 py-2 rounded-lg font-semibold hover:bg-violet-700 disabled:opacity-60 transition-colors">
                      {emailComposing ? <Loader size={11} className="animate-spin" /> : <Sparkles size={11} />}
                      {emailComposing ? 'Drafting…' : 'Draft'}
                    </button>
                  </div>
                </div>

                {/* Email fields */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
                  <p className="text-sm font-semibold text-gray-900">Email Content</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">From name</label>
                      <input value={emailFromName} onChange={e => setEmailFromName(e.target.value)}
                        placeholder={attorney?.name || 'Your Firm'}
                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Reply-to email</label>
                      <input value={emailReplyTo} onChange={e => setEmailReplyTo(e.target.value)}
                        placeholder={attorney?.email || 'your@firm.com'}
                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Subject line</label>
                    <input value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
                      placeholder="We're here when you need us"
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">
                      Body <span className="text-gray-400">(HTML or plain text — use {'{{name}}'} for personalization)</span>
                    </label>
                    <textarea value={emailBodyHtml} onChange={e => setEmailBodyHtml(e.target.value)}
                      rows={8} placeholder="<p>Hi {{name}},</p><p>…</p>"
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none font-mono" />
                  </div>

                  {/* Preview panel */}
                  {emailPreviewed && emailContacts.length > 0 && (
                    <div className="rounded-xl bg-gray-50 border border-gray-200 p-3">
                      <p className="text-xs font-semibold text-gray-700 mb-2">
                        Will send to {emailContacts.length} address{emailContacts.length !== 1 ? 'es' : ''}:
                      </p>
                      <div className="max-h-32 overflow-y-auto space-y-1">
                        {emailContacts.slice(0, 50).map((c, i) => (
                          <p key={i} className="text-xs text-gray-500">
                            {c.name && <span className="font-medium text-gray-700">{c.name} </span>}
                            &lt;{c.email}&gt;
                            <span className="text-gray-300 ml-1">· {c.source}</span>
                          </p>
                        ))}
                        {emailContacts.length > 50 && (
                          <p className="text-xs text-gray-400">…and {emailContacts.length - 50} more</p>
                        )}
                      </div>
                    </div>
                  )}

                  {emailSentMsg && (
                    <p className={`text-sm font-medium ${emailSentMsg.includes('failed') || emailSentMsg.includes('error') ? 'text-red-500' : 'text-green-600'}`}>
                      {emailSentMsg}
                    </p>
                  )}

                  <div className="flex items-center gap-3 justify-end pt-1">
                    <button onClick={previewEmail}
                      className="text-sm text-violet-600 font-semibold hover:text-violet-700">
                      Preview recipients
                    </button>
                    <button onClick={sendCampaign}
                      disabled={emailSending || !emailSubject || !emailBodyHtml}
                      className="flex items-center gap-2 px-5 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-60 transition-colors">
                      {emailSending ? <Loader size={13} className="animate-spin" /> : null}
                      {emailSending ? 'Sending…' : `Send to ${emailContactTotal || '?'} contacts`}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* History view */}
            {emailTab === 'history' && (
              <div className="space-y-3">
                {emailHistory.length === 0 ? (
                  <div className="text-center py-16 text-gray-400 text-sm">No campaigns sent yet.</div>
                ) : emailHistory.map(c => (
                  <div key={c.id} className="bg-white rounded-2xl border border-gray-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 text-sm truncate">{c.subject}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {new Date(c.created_at).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' })}
                          {' · '}audience: {c.audience}
                        </p>
                      </div>
                      <div className="flex-shrink-0 text-right">
                        <p className="text-sm font-bold text-green-600">{c.sent_ok || c.sent_count || 0} sent</p>
                        {(c.failed || 0) > 0 && (
                          <p className="text-xs text-red-400">{c.failed} failed</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Case Audit tab ── */}
        {tab === 'audit' && (
          <div className="space-y-4">
            {/* Header + sub-view toggle */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">🔍 Case Audit</h2>
                <p className="text-sm text-gray-500">
                  {auditView === 'active'
                    ? 'Track active investigations — AI predicts what to gather next.'
                    : 'AI retrospective — every closed case dissected for what was missed.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex bg-gray-100 p-0.5 rounded-lg">
                  {[
                    { id: 'active', label: `Active (${activeCases.length})` },
                    { id: 'closed', label: 'Closed Audit' },
                  ].map(v => (
                    <button key={v.id} onClick={() => setAuditView(v.id)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                        auditView === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                      }`}>
                      {v.label}
                    </button>
                  ))}
                </div>
                {auditView === 'active' && (
                  <button onClick={() => setNewCaseOpen(p => !p)}
                    className="flex items-center gap-1.5 text-xs bg-violet-600 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-violet-700 transition-colors">
                    <Plus size={11} /> New Case
                  </button>
                )}
                {auditView === 'closed' && auditCounts.unanalyzed > 0 && (
                  <button onClick={runBatchAnalysis} disabled={auditBatching}
                    className="flex items-center gap-1.5 text-xs bg-violet-600 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-violet-700 disabled:opacity-60 transition-colors">
                    {auditBatching ? <Loader size={11} className="animate-spin" /> : <Sparkles size={11} />}
                    {auditBatching ? 'Analyzing…' : `Analyze ${auditCounts.unanalyzed} pending`}
                  </button>
                )}
                <button onClick={auditView === 'active' ? fetchActiveCases : fetchAudit}
                  disabled={auditView === 'active' ? activeLoading : auditLoading}
                  className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors">
                  <RefreshCw size={12} className={(auditView === 'active' ? activeLoading : auditLoading) ? 'animate-spin' : ''} />
                  Refresh
                </button>
              </div>
            </div>

            {/* ── New case form ── */}
            {auditView === 'active' && newCaseOpen && (
              <form onSubmit={saveNewCase} className="bg-white rounded-2xl border border-violet-200 shadow-sm p-5 space-y-4">
                <p className="text-sm font-bold text-gray-900">Add Active Case</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Case title *</label>
                    <input value={newCaseForm.title} onChange={e => setNewCaseForm(p => ({...p, title: e.target.value}))}
                      placeholder="Smith v. ABC Corp"
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Case / matter number</label>
                    <input value={newCaseForm.case_number} onChange={e => setNewCaseForm(p => ({...p, case_number: e.target.value}))}
                      placeholder="2024-CV-00123"
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Client name</label>
                    <input value={newCaseForm.client_name} onChange={e => setNewCaseForm(p => ({...p, client_name: e.target.value}))}
                      placeholder="John Smith"
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Practice area</label>
                    <select value={newCaseForm.practice_area} onChange={e => setNewCaseForm(p => ({...p, practice_area: e.target.value}))}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400">
                      <option value="">Auto-detect</option>
                      {['personal_injury','criminal_defense','family_law','immigration',
                        'employment','real_estate','estate_planning','business_law','general'].map(a => (
                        <option key={a} value={a}>{a.replace(/_/g,' ')}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Court / venue</label>
                    <input value={newCaseForm.court_name} onChange={e => setNewCaseForm(p => ({...p, court_name: e.target.value}))}
                      placeholder="Harris County District Court"
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Opposing counsel</label>
                    <input value={newCaseForm.opposing_counsel} onChange={e => setNewCaseForm(p => ({...p, opposing_counsel: e.target.value}))}
                      placeholder="Jane Doe, Doe & Partners"
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Date filed</label>
                    <input type="date" value={newCaseForm.filed_date} onChange={e => setNewCaseForm(p => ({...p, filed_date: e.target.value}))}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">
                    Known facts &amp; case summary <span className="text-violet-500">(the more detail, the better AI predictions)</span>
                  </label>
                  <textarea value={newCaseForm.facts} onChange={e => setNewCaseForm(p => ({...p, facts: e.target.value}))}
                    rows={4} placeholder="Describe what happened, what's been done so far, key witnesses, injuries, damages, timeline…"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none" />
                </div>
                <div className="flex items-center gap-3 justify-end">
                  <button type="button" onClick={() => setNewCaseOpen(false)}
                    className="text-sm text-gray-400 hover:text-gray-600">Cancel</button>
                  <button type="submit" disabled={newCaseSaving || (!newCaseForm.title && !newCaseForm.case_number)}
                    className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-lg hover:bg-violet-700 disabled:opacity-60 transition-colors">
                    {newCaseSaving ? <Loader size={13} className="animate-spin" /> : <Plus size={13} />}
                    {newCaseSaving ? 'Saving…' : 'Add case'}
                  </button>
                </div>
              </form>
            )}

            {/* ── Active cases view ── */}
            {auditView === 'active' && (
              <>
                {activeLoading && !activeCases.length ? (
                  <div className="text-center py-16 text-gray-400 text-sm">Loading active cases…</div>
                ) : activeCases.length === 0 ? (
                  <div className="text-center py-16">
                    <p className="text-gray-400 text-sm">No active cases yet.</p>
                    <p className="text-xs text-gray-400 mt-1">Click "New Case" to add one mid-investigation.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeCases.map(c => {
                      const isOpen = activeExpanded === c.id;
                      const items  = gatherItems[c.id] || [];
                      const pending  = items.filter(i => !i.gathered);
                      const done     = items.filter(i => i.gathered);
                      const highPend = pending.filter(i => i.priority === 'high');

                      return (
                        <div key={c.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                          {/* Card header */}
                          <button className="w-full text-left p-4 flex items-start justify-between gap-3"
                            onClick={() => {
                              setActiveExpanded(isOpen ? null : c.id);
                              if (!isOpen && !gatherItems[c.id]) fetchGatherItems(c.id);
                            }}>
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="mt-0.5 w-2.5 h-2.5 rounded-full bg-blue-400 flex-shrink-0 ring-2 ring-blue-100" title="Ongoing" />
                              <div className="min-w-0">
                                <p className="font-semibold text-gray-900 text-sm">{c.title || c.case_number || 'Untitled'}</p>
                                <p className="text-xs text-gray-400 mt-0.5">
                                  {c.attorney_name && <span>{c.attorney_name} · </span>}
                                  {c.client_name && <span>{c.client_name} · </span>}
                                  {c.practice_area && <span className="capitalize">{c.practice_area.replace(/_/g,' ')} · </span>}
                                  {c.court_name && <span>{c.court_name}</span>}
                                </p>
                                {(c.gather_total > 0) && (
                                  <div className="flex items-center gap-2 mt-1.5">
                                    <div className="h-1.5 rounded-full bg-gray-100 flex-1 max-w-[120px] overflow-hidden">
                                      <div className="h-full bg-violet-500 rounded-full transition-all"
                                        style={{ width: `${Math.round((c.gather_done / c.gather_total) * 100)}%` }} />
                                    </div>
                                    <span className="text-[11px] text-gray-400">
                                      {c.gather_done}/{c.gather_total} gathered
                                    </span>
                                    {c.gather_high_pending > 0 && (
                                      <span className="text-[10px] font-semibold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                                        {c.gather_high_pending} high priority
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                            <ChevronDown size={16} className={`text-gray-400 flex-shrink-0 mt-1 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          </button>

                          {/* Expanded gather list */}
                          {isOpen && (
                            <div className="border-t border-gray-100 px-4 pb-5 pt-4 space-y-4">
                              {/* Toolbar */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <button onClick={() => runPredictGather(c.id)} disabled={predicting[c.id]}
                                  className="flex items-center gap-1.5 text-xs bg-violet-600 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-violet-700 disabled:opacity-60 transition-colors">
                                  {predicting[c.id] ? <Loader size={11} className="animate-spin" /> : <Sparkles size={11} />}
                                  {predicting[c.id] ? 'Predicting…' : 'AI: predict what to gather'}
                                </button>
                                <button onClick={() => fetchGatherItems(c.id)} disabled={gatherLoading[c.id]}
                                  className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600">
                                  <RefreshCw size={11} className={gatherLoading[c.id] ? 'animate-spin' : ''} />
                                </button>
                                {c.facts && (
                                  <p className="text-xs text-gray-400 italic ml-auto">Based on known facts</p>
                                )}
                              </div>

                              {/* Add item row */}
                              <div className="flex gap-2">
                                <select value={addItemPri[c.id] || 'medium'}
                                  onChange={e => setAddItemPri(p => ({...p, [c.id]: e.target.value}))}
                                  className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-400">
                                  <option value="high">High</option>
                                  <option value="medium">Medium</option>
                                  <option value="low">Low</option>
                                </select>
                                <input
                                  value={addItemText[c.id] || ''}
                                  onChange={e => setAddItemText(p => ({...p, [c.id]: e.target.value}))}
                                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addGatherItem(c.id))}
                                  placeholder="Add something to gather…"
                                  className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                                <button onClick={() => addGatherItem(c.id)}
                                  className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-gray-700 transition-colors">
                                  Add
                                </button>
                              </div>

                              {/* Gather list */}
                              {gatherLoading[c.id] && !items.length ? (
                                <p className="text-xs text-gray-400 text-center py-4">Loading…</p>
                              ) : items.length === 0 ? (
                                <p className="text-xs text-gray-400 text-center py-4">
                                  No items yet — click "AI: predict what to gather" or add one manually.
                                </p>
                              ) : (
                                <div className="space-y-1">
                                  {/* Pending */}
                                  {pending.length > 0 && (
                                    <>
                                      {highPend.length > 0 && (
                                        <p className="text-[10px] font-bold text-red-500 uppercase tracking-wide px-1 pt-1">
                                          High priority
                                        </p>
                                      )}
                                      {pending.map(item => (
                                        <GatherRow key={item.id} item={item} caseId={c.id}
                                          onToggle={toggleGatherItem} onDelete={deleteGatherItem} />
                                      ))}
                                    </>
                                  )}
                                  {/* Gathered */}
                                  {done.length > 0 && (
                                    <>
                                      <p className="text-[10px] font-bold text-green-600 uppercase tracking-wide px-1 pt-3">
                                        Gathered ({done.length})
                                      </p>
                                      {done.map(item => (
                                        <GatherRow key={item.id} item={item} caseId={c.id}
                                          onToggle={toggleGatherItem} onDelete={deleteGatherItem} />
                                      ))}
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* ── Closed audit view ── */}
            {auditView === 'closed' && (
              <>
                {/* Risk summary tiles */}
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { label: 'High Risk',   count: auditCounts.high,       bg: '#fef2f2', text: '#dc2626', border: '#fca5a5' },
                    { label: 'Medium Risk', count: auditCounts.medium,     bg: '#fffbeb', text: '#92400e', border: '#fcd34d' },
                    { label: 'Low Risk',    count: auditCounts.low,        bg: '#f0fdf4', text: '#16a34a', border: '#86efac' },
                    { label: 'Unanalyzed', count: auditCounts.unanalyzed, bg: '#f8fafc', text: '#64748b', border: '#cbd5e1' },
                  ].map(t => (
                    <div key={t.label} className="rounded-xl border p-3 text-center"
                      style={{ background: t.bg, borderColor: t.border }}>
                      <div className="text-2xl font-bold" style={{ color: t.text }}>{t.count}</div>
                      <div className="text-xs font-medium mt-0.5" style={{ color: t.text }}>{t.label}</div>
                    </div>
                  ))}
                </div>

            {/* Case list */}
            {auditLoading && !auditCases.length ? (
              <div className="text-center py-16 text-gray-400 text-sm">Running audit…</div>
            ) : auditCases.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-gray-400 text-sm">No analyzed cases yet.</p>
                {auditCounts.unanalyzed > 0 && (
                  <p className="text-xs text-gray-400 mt-1">
                    {auditCounts.unanalyzed} case{auditCounts.unanalyzed !== 1 ? 's' : ''} imported — click "Analyze pending" above to start.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {auditCases.map(c => {
                  const riskColors = {
                    high:   { bg: '#fef2f2', border: '#fca5a5', text: '#dc2626', label: 'HIGH RISK' },
                    medium: { bg: '#fffbeb', border: '#fcd34d', text: '#92400e', label: 'MEDIUM' },
                    low:    { bg: '#f0fdf4', border: '#86efac', text: '#16a34a', label: 'LOW' },
                  };
                  const rc = riskColors[c.analysis_risk_level] || riskColors.low;
                  const open = auditExpanded === c.id;
                  const analysis = c.vulnerability_analysis || {};

                  return (
                    <div key={c.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      {/* Card header */}
                      <button className="w-full text-left p-4 flex items-start justify-between gap-3"
                        onClick={() => setAuditExpanded(open ? null : c.id)}>
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold tracking-wide flex-shrink-0"
                            style={{ background: rc.bg, color: rc.text, border: `1px solid ${rc.border}` }}>
                            {rc.label}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 text-sm truncate">
                              {c.title || c.case_number || 'Untitled Case'}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {c.attorney_name && <span>{c.attorney_name} · </span>}
                              {c.practice_area && <span className="capitalize">{c.practice_area.replace(/_/g,' ')} · </span>}
                              {c.outcome && <span>{c.outcome} · </span>}
                              {c.closed_date && <span>{new Date(c.closed_date).toLocaleDateString('en-US', { month:'short', year:'numeric' })}</span>}
                            </p>
                            {analysis.risk_summary && (
                              <p className="text-xs text-gray-600 mt-1 italic">"{analysis.risk_summary}"</p>
                            )}
                          </div>
                        </div>
                        <ChevronDown size={16} className={`text-gray-400 flex-shrink-0 mt-1 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Expanded analysis */}
                      {open && (
                        <div className="border-t border-gray-100 px-4 pb-5 pt-4 space-y-5">

                          {/* The one thing */}
                          {analysis.one_thing_that_could_have_changed_everything && (
                            <div className="rounded-xl p-4" style={{ background: rc.bg, border: `1px solid ${rc.border}` }}>
                              <p className="text-xs font-bold uppercase tracking-wide mb-1" style={{ color: rc.text }}>
                                The one thing that could have changed everything
                              </p>
                              <p className="text-sm font-medium text-gray-900">
                                {analysis.one_thing_that_could_have_changed_everything}
                              </p>
                            </div>
                          )}

                          {/* Settlement assessment */}
                          {analysis.settlement_assessment && analysis.settlement_assessment.verdict !== 'not_applicable' && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Settlement / Verdict Assessment</p>
                              <div className="bg-gray-50 rounded-xl p-3 space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                                    analysis.settlement_assessment.verdict === 'too_low'
                                      ? 'bg-red-100 text-red-700'
                                      : analysis.settlement_assessment.verdict === 'too_high'
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-gray-200 text-gray-700'
                                  }`}>
                                    {(analysis.settlement_assessment.verdict || '').replace(/_/g,' ').toUpperCase()}
                                  </span>
                                  {analysis.settlement_assessment.estimated_true_value && (
                                    <span className="text-xs text-gray-500">
                                      Est. true value: <strong>{analysis.settlement_assessment.estimated_true_value}</strong>
                                    </span>
                                  )}
                                </div>
                                {analysis.settlement_assessment.reasoning && (
                                  <p className="text-xs text-gray-600">{analysis.settlement_assessment.reasoning}</p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Missed arguments */}
                          {analysis.missed_arguments?.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Missed Arguments</p>
                              <div className="space-y-2">
                                {analysis.missed_arguments.map((a, i) => (
                                  <div key={i} className="flex gap-2 text-xs">
                                    <span className={`mt-0.5 flex-shrink-0 w-2 h-2 rounded-full ${
                                      a.impact === 'high' ? 'bg-red-400' : a.impact === 'medium' ? 'bg-amber-400' : 'bg-green-400'
                                    }`} />
                                    <div>
                                      <p className="font-medium text-gray-800">{a.argument}</p>
                                      {a.why_missed && <p className="text-gray-400 mt-0.5">{a.why_missed}</p>}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Evidence not gathered */}
                          {analysis.evidence_not_gathered?.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Evidence Not Gathered</p>
                              <div className="space-y-2">
                                {analysis.evidence_not_gathered.map((e, i) => (
                                  <div key={i} className="text-xs">
                                    <p className="font-medium text-gray-800">{e.evidence}</p>
                                    {e.how_to_obtain && <p className="text-gray-400 mt-0.5">How to obtain: {e.how_to_obtain}</p>}
                                    {e.value && <p className="text-gray-400">Value: {e.value}</p>}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Procedural gaps */}
                          {analysis.procedural_gaps?.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Procedural Gaps</p>
                              <div className="space-y-2">
                                {analysis.procedural_gaps.map((g, i) => (
                                  <div key={i} className="text-xs">
                                    <div className="flex items-center gap-2">
                                      <p className="font-medium text-gray-800">{g.issue}</p>
                                      {g.stage && (
                                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                                          {g.stage}
                                        </span>
                                      )}
                                    </div>
                                    {g.consequence && <p className="text-gray-400 mt-0.5">{g.consequence}</p>}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Strategic mistakes */}
                          {analysis.strategic_mistakes?.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Strategic Mistakes</p>
                              <div className="space-y-2">
                                {analysis.strategic_mistakes.map((m, i) => (
                                  <div key={i} className="text-xs">
                                    <p className="font-medium text-gray-800">{m.mistake}</p>
                                    {m.better_approach && (
                                      <p className="text-gray-500 mt-0.5">Better: {m.better_approach}</p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Opposing counsel vulnerabilities */}
                          {analysis.opposing_counsel_vulnerabilities?.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Opposing Counsel Vulnerabilities</p>
                              <ul className="space-y-1">
                                {analysis.opposing_counsel_vulnerabilities.map((v, i) => (
                                  <li key={i} className="text-xs text-gray-600 flex gap-2">
                                    <span className="text-gray-300 flex-shrink-0">—</span>{v}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Watch for next time */}
                          {analysis.watch_for_next_time?.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Watch For Next Time</p>
                              <ul className="space-y-1">
                                {analysis.watch_for_next_time.map((w, i) => (
                                  <li key={i} className="text-xs text-gray-600 flex gap-2">
                                    <span className="text-violet-400 flex-shrink-0">›</span>{w}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <p className="text-[10px] text-gray-300 text-right">
                            Analyzed {c.analyzed_at ? new Date(c.analyzed_at).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : ''}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
              </>
            )}
          </div>
        )}

        {/* ── Bot Fleet ── */}
        {tab === 'fleet' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">🤖 Bot Fleet</h2>
                <p className="text-sm text-gray-500">Every $250 install phones home here. Click a bot to reprogram it remotely.</p>
              <p className="text-xs text-amber-600 font-semibold mt-1">⚠️ Brand P.S. is hardcoded and protected — config changes cannot alter it.</p>
              </div>
              <button onClick={fetchFleet}
                className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors">
                <RefreshCw size={12} /> Refresh
              </button>
            </div>

            {fleetLoading && (
              <div className="text-center py-12 text-gray-400 text-sm">Loading fleet…</div>
            )}

            {!fleetLoading && fleetBots.length === 0 && (
              <div className="text-center py-12">
                <p className="text-4xl mb-3">🤖</p>
                <p className="text-gray-500 text-sm font-medium">No bots in the fleet yet.</p>
                <p className="text-gray-400 text-xs mt-1">Each $250 install shows up here automatically on first page load.</p>
                <div className="mt-4 mx-auto max-w-lg bg-gray-50 rounded-xl p-4 text-left">
                  <p className="text-xs font-semibold text-gray-600 mb-2">Each computer holds unlimited slots — each billed separately at $250 install / $35 reprogram:</p>
                  {[
                    { slot: 1, id: 'johnson-tutor-3rd',    type: 'tutor',   label: '3rd Grade Tutor' },
                    { slot: 2, id: 'johnson-homework-5th', type: 'tutor',   label: '5th Grade Homework' },
                    { slot: 3, id: 'johnson-coding-teen',  type: 'custom',  label: 'Teen Coding Coach' },
                  ].map(s => (
                    <div key={s.slot} className="mb-2">
                      <span className="text-xs font-bold text-gray-500 mr-2">Slot {s.slot} — {s.label}</span>
                      <code className="text-xs text-violet-700 break-all block bg-white border border-gray-200 rounded px-2 py-1 mt-0.5">
                        {`<script src="https://myintakeai.com/widget.js" data-client-id="${s.id}" data-type="${s.type}"></script>`}
                      </code>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!fleetLoading && fleetBots.length > 0 && (
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))' }}>
                {fleetBots.map(bot => {
                  const editing     = fleetPatch[bot.clientId] !== undefined;
                  const pickerOpen  = fleetAvatarPicker === bot.clientId;
                  const currentAvatar = bot.config?.avatarUrl || '';
                  const currentName   = bot.config?.ownerName || bot.name;

                  const saveAvatar = async (url, name) => {
                    await fetch(`/api/fleet/config/${bot.clientId}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ avatarUrl: url, ownerName: name }),
                      credentials: 'include',
                    });
                    setFleetAvatarPicker(null);
                    fetchFleet();
                  };

                  const saveBotSetting = async (key, value) => {
                    await fetch(`/api/fleet/config/${bot.clientId}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ [key]: value }),
                      credentials: 'include',
                    });
                    fetchFleet();
                  };

                  const enabledTools = bot.config?.tools || [];
                  const showPs = bot.config?.showBrandPs !== false;

                  return (
                    <div key={bot.clientId} className="bg-white rounded-2xl border border-gray-200 shadow-sm flex flex-col overflow-hidden hover:border-violet-300 transition-colors">

                      {/* Bot header with avatar */}
                      <div className="flex items-center gap-3 p-4 border-b border-gray-100">
                        <div className="relative flex-shrink-0">
                          {currentAvatar
                            ? <img src={currentAvatar} alt="" className="w-12 h-12 rounded-full object-cover border-2 border-violet-200" />
                            : <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center text-lg">🤖</div>
                          }
                          <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-gray-900 text-sm truncate">{currentName}</p>
                          <code className="text-xs text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded">{bot.clientId}</code>
                        </div>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 capitalize flex-shrink-0">{bot.type}</span>
                      </div>

                      <div className="p-4 flex flex-col gap-3 flex-1">
                        {/* Stats row */}
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span title={`${bot.checkIns || 0} total page-load check-ins`}>
                            <span className="font-semibold text-gray-800">{bot.checkIns || 0}</span> visits
                          </span>
                          {bot.lastSeen && (
                            <span title={fmtFull(bot.lastSeen)}>
                              Last: <span className="font-semibold text-gray-800">{timeAgo(bot.lastSeen)}</span>
                            </span>
                          )}
                          {bot.firstSeen && (
                            <span title={fmtFull(bot.firstSeen)}>
                              Joined: <span className="font-semibold text-gray-800">
                                {new Date(bot.firstSeen).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                              </span>
                            </span>
                          )}
                          {bot.purchasedAt && (
                            <span title={fmtFull(bot.purchasedAt)} className="text-violet-500">
                              Purchased: <span className="font-semibold">{new Date(bot.purchasedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                            </span>
                          )}
                        </div>

                        {bot.url && (
                          <a href={bot.url} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:underline truncate block">{bot.url}</a>
                        )}

                        {/* Recent visits panel */}
                        <div>
                          <button
                            onClick={async () => {
                              if (fleetVisitsOpen === bot.clientId) { setFleetVisitsOpen(null); return; }
                              setFleetVisitsOpen(bot.clientId);
                              if (!fleetVisits[bot.clientId]) {
                                const r = await fetch(`/api/fleet/checkins/${bot.clientId}?limit=8`).catch(() => null);
                                if (r?.ok) {
                                  const d = await r.json().catch(() => ({}));
                                  setFleetVisits(v => ({ ...v, [bot.clientId]: d.checkins || [] }));
                                }
                              }
                            }}
                            className="text-xs text-gray-400 hover:text-violet-600 flex items-center gap-1 transition-colors"
                          >
                            <Clock size={11} />
                            {fleetVisitsOpen === bot.clientId ? 'Hide visit log' : 'View visit log'}
                          </button>

                          {fleetVisitsOpen === bot.clientId && (
                            <div className="mt-2 rounded-lg border border-gray-100 overflow-hidden">
                              {(fleetVisits[bot.clientId] || []).length === 0 ? (
                                <p className="text-xs text-gray-400 px-3 py-2 italic">No visits recorded yet</p>
                              ) : (
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="bg-gray-50 text-gray-400 font-medium">
                                      <th className="text-left px-3 py-1.5">When</th>
                                      <th className="text-left px-3 py-1.5">Page</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(fleetVisits[bot.clientId] || []).map((v, i) => (
                                      <tr key={i} className="border-t border-gray-50 hover:bg-gray-50">
                                        <td className="px-3 py-1.5 whitespace-nowrap text-gray-500" title={fmtFull(v.created_at)}>{timeAgo(v.created_at)}</td>
                                        <td className="px-3 py-1.5 text-blue-500 truncate max-w-[140px]">
                                          {v.url ? <a href={v.url} target="_blank" rel="noreferrer" className="hover:underline" title={v.url}>{v.page_title || v.url}</a> : <span className="text-gray-400 italic">unknown</span>}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Roam button + QR panel */}
                        <div>
                          <button
                            onClick={async () => {
                              if (fleetRoamOpen === bot.clientId) { setFleetRoamOpen(null); return; }
                              setFleetRoamOpen(bot.clientId);
                              if (!fleetRoamQR[bot.clientId]) {
                                const r = await fetch(`/api/fleet/roam-link/${bot.clientId}`).catch(() => null);
                                if (r?.ok) {
                                  const d = await r.json().catch(() => ({}));
                                  setFleetRoamQR(prev => ({ ...prev, [bot.clientId]: d }));
                                }
                              }
                            }}
                            className="text-xs text-gray-400 hover:text-violet-600 flex items-center gap-1 transition-colors"
                          >
                            <span>📡</span>
                            {fleetRoamOpen === bot.clientId ? 'Hide roam link' : 'Send Max roaming'}
                          </button>

                          {fleetRoamOpen === bot.clientId && (
                            <div className="mt-2 rounded-lg border border-violet-100 bg-violet-50 p-3">
                              {fleetRoamQR[bot.clientId] ? (
                                <>
                                  <p className="text-xs font-semibold text-violet-700 mb-2">📡 Roaming link — Max visits any device</p>
                                  <p className="text-xs text-gray-500 mb-2">Anyone with this link gets a full Max interface. No install. No app. Max phones home to Railway for answers. Share it, print the QR, or send via text.</p>
                                  <div className="flex gap-3 items-start">
                                    <img src={fleetRoamQR[bot.clientId].qrUrl} alt="QR code" className="w-24 h-24 rounded-lg border border-violet-200" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-mono text-violet-700 break-all bg-white rounded-lg px-2 py-1.5 border border-violet-200 mb-2">{fleetRoamQR[bot.clientId].roamUrl}</p>
                                      <button
                                        onClick={() => navigator.clipboard.writeText(fleetRoamQR[bot.clientId].roamUrl)}
                                        className="text-xs bg-violet-600 text-white rounded-lg px-3 py-1.5 font-semibold hover:bg-violet-700 transition-colors mr-2"
                                      >Copy Link</button>
                                      <a href={fleetRoamQR[bot.clientId].roamUrl} target="_blank" rel="noreferrer"
                                        className="text-xs text-violet-600 hover:underline font-semibold">Open →</a>
                                    </div>
                                  </div>
                                  <p className="text-xs text-gray-400 mt-2">Works on phones, tablets, computers, smart TVs — any browser, anywhere.</p>
                                </>
                              ) : (
                                <p className="text-xs text-gray-400 italic">Loading roam link…</p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Avatar picker */}
                        {pickerOpen ? (
                          <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                              <p className="text-xs font-bold text-gray-700">🖼️ Choose an Avatar — $0.99</p>
                              <button onClick={() => setFleetAvatarPicker(null)} className="text-xs text-gray-400 hover:text-gray-600">✕ Close</button>
                            </div>

                            {/* Pre-made gallery */}
                            <div className="grid grid-cols-6 gap-1.5">
                              {AVATAR_STORE.map(a => (
                                <button key={a.id} onClick={() => { setFleetAvatarUrl(a.url); }}
                                  title={a.label}
                                  className="relative group"
                                  style={{ outline: fleetAvatarUrl === a.url ? '2px solid #7c3aed' : 'none', borderRadius: 8 }}>
                                  <img src={a.url} alt={a.label} className="w-full aspect-square rounded-lg object-cover" />
                                  {fleetAvatarUrl === a.url && (
                                    <span className="absolute inset-0 rounded-lg bg-violet-600/20 flex items-center justify-center text-violet-700 font-bold text-lg">✓</span>
                                  )}
                                </button>
                              ))}
                            </div>

                            <p className="text-xs text-gray-400 text-center">— or use your own photo —</p>

                            {/* Custom URL */}
                            <input
                              type="url"
                              placeholder="Paste photo URL…"
                              value={fleetAvatarUrl.startsWith('https://i.pravatar') ? '' : fleetAvatarUrl}
                              onChange={e => setFleetAvatarUrl(e.target.value)}
                              className="text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400"
                            />

                            {/* Owner name */}
                            <input
                              type="text"
                              placeholder="Owner name (shown in header)…"
                              value={fleetOwnerName}
                              onChange={e => setFleetOwnerName(e.target.value)}
                              className="text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400"
                            />

                            {/* Preview */}
                            {fleetAvatarUrl && (
                              <div className="flex items-center gap-2 bg-violet-50 rounded-lg p-2">
                                <img src={fleetAvatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
                                <span className="text-xs text-violet-700 font-medium">{fleetOwnerName || 'Preview'}</span>
                              </div>
                            )}

                            <button
                              onClick={() => saveAvatar(fleetAvatarUrl, fleetOwnerName || currentName)}
                              disabled={!fleetAvatarUrl}
                              className="text-xs font-bold bg-violet-600 text-white rounded-lg py-2 hover:bg-violet-700 transition-colors disabled:opacity-30">
                              ✅ Set Avatar & Push to Bot
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setFleetAvatarPicker(bot.clientId); setFleetAvatarUrl(currentAvatar); setFleetOwnerName(currentName); }}
                            className="text-xs font-semibold text-violet-600 hover:text-violet-800 text-left transition-colors">
                            {currentAvatar ? '🖼️ Change avatar →' : '🖼️ Add owner face — $0.99 →'}
                          </button>
                        )}

                        {/* Custom greeting */}
                        {!pickerOpen && (
                          <div className="border-t border-gray-100 pt-3">
                            <p className="text-xs font-bold text-gray-500 mb-2">👋 Opening Line</p>
                            <textarea
                              rows={2}
                              placeholder={`Hey! 👋 I'm here to help — whatever you need.\n\n(Leave blank to use the default)`}
                              defaultValue={bot.config?.greeting || ''}
                              className="w-full text-xs border border-gray-200 rounded-lg p-2 resize-none focus:outline-none focus:border-violet-400 text-gray-700 placeholder:text-gray-300"
                              onBlur={e => {
                                const val = e.target.value.trim();
                                saveBotSetting('greeting', val || null);
                              }}
                            />
                            <p className="text-[10px] text-gray-400 mt-1">How your bot says hello. Leave blank for the default.</p>
                          </div>
                        )}

                        {/* Brand P.S. toggle */}
                        {!pickerOpen && (
                          <div className="border-t border-gray-100 pt-3">
                            <p className="text-xs font-bold text-gray-500 mb-2">💬 Sales Pitch</p>
                            <button
                              onClick={() => saveBotSetting('showBrandPs', !showPs)}
                              className={`flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${showPs ? 'bg-violet-50 border-violet-300 text-violet-700' : 'bg-gray-50 border-gray-200 text-gray-400'}`}>
                              <span className={`w-7 h-4 rounded-full flex items-center transition-colors ${showPs ? 'bg-violet-500' : 'bg-gray-300'}`}>
                                <span className={`w-3 h-3 rounded-full bg-white shadow ml-0.5 transition-transform ${showPs ? 'translate-x-3' : ''}`} style={{display:'block',transition:'transform .15s'}}/>
                              </span>
                              {showPs ? 'On — $250 pitch shown' : 'Off — hidden on this bot'}
                            </button>
                            <p className="text-[10px] text-gray-400 mt-1">
                              {showPs ? 'Great for personal computers' : 'Good for law firms & pro sites'}
                            </p>
                          </div>
                        )}

                        {/* Tools grid */}
                        {!pickerOpen && (
                          <div className="border-t border-gray-100 pt-3">
                            <p className="text-xs font-bold text-gray-500 mb-2">🛠️ Bot Tools</p>
                            <div className="grid grid-cols-5 gap-1.5">
                              {FLEET_TOOLS.map(tool => {
                                const on = enabledTools.includes(tool.id);
                                return (
                                  <button key={tool.id}
                                    onClick={() => {
                                      const next = on
                                        ? enabledTools.filter(t => t !== tool.id)
                                        : [...enabledTools, tool.id];
                                      saveBotSetting('tools', next);
                                    }}
                                    title={tool.label}
                                    className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg border text-center transition-colors ${on ? 'bg-violet-50 border-violet-300' : 'bg-gray-50 border-gray-100 opacity-50'}`}>
                                    <span className="text-base leading-none">{tool.emoji}</span>
                                    <span className="text-[9px] font-semibold leading-tight text-gray-600">{tool.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[10px] text-gray-400 mt-1">Tap to turn on/off</p>
                          </div>
                        )}

                        {/* Config / reprogram */}
                        {!pickerOpen && (
                          !editing ? (
                            <button
                              onClick={() => setFleetPatch(p => ({ ...p, [bot.clientId]: JSON.stringify(bot.config, null, 2) }))}
                              className="text-xs font-semibold text-gray-400 hover:text-violet-700 text-left transition-colors">
                              ✏️ Reprogram config ($35) →
                            </button>
                          ) : (
                            <div className="flex flex-col gap-2">
                              <textarea
                                rows={4}
                                className="text-xs font-mono border border-gray-200 rounded-lg p-2 resize-none focus:outline-none focus:border-violet-400"
                                value={fleetPatch[bot.clientId]}
                                onChange={e => setFleetPatch(p => ({ ...p, [bot.clientId]: e.target.value }))}
                              />
                              <div className="flex gap-2">
                                <button
                                  onClick={async () => {
                                    try {
                                      const config = JSON.parse(fleetPatch[bot.clientId]);
                                      await fetch(`/api/fleet/config/${bot.clientId}`, {
                                        method: 'PATCH',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify(config),
                                        credentials: 'include',
                                      });
                                      setFleetPatch(p => { const n = { ...p }; delete n[bot.clientId]; return n; });
                                      fetchFleet();
                                    } catch { alert('Invalid JSON'); }
                                  }}
                                  className="flex-1 text-xs font-semibold bg-violet-600 text-white rounded-lg py-1.5 hover:bg-violet-700 transition-colors">
                                  Save & Push
                                </button>
                                <button
                                  onClick={() => setFleetPatch(p => { const n = { ...p }; delete n[bot.clientId]; return n; })}
                                  className="text-xs text-gray-400 hover:text-gray-600 px-2">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Widget settings tab ── */}
        {tab === 'widget' && (
          <div className="max-w-2xl space-y-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Lead Capture Widget</h2>
              <p className="text-sm text-gray-500 mt-1">Your embeddable intake form — paste the code on any website to start collecting leads.</p>
            </div>

            {!widgetSettings ? (
              <p className="text-sm text-gray-400">Loading…</p>
            ) : (
              <>
                {/* Embed code */}
                <div className="bg-gray-900 rounded-xl p-4 relative">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Your Embed Code</p>
                  <button
                    onClick={() => { navigator.clipboard.writeText(`<iframe src="https://www.myintakeai.com/intake-form?token=${attorney?.client_token}" width="100%" height="600" frameborder="0" style="border:0;border-radius:12px"></iframe>`); }}
                    className="absolute top-3 right-3 flex items-center gap-1 text-xs px-2.5 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors">
                    Copy
                  </button>
                  <code className="text-xs text-green-400 break-all leading-relaxed pr-20">
                    {`<iframe src="https://www.myintakeai.com/intake-form?token=${attorney?.client_token}" width="100%" height="600" frameborder="0" style="border:0;border-radius:12px"></iframe>`}
                  </code>
                  <div className="mt-4 pt-3 border-t border-gray-700 flex items-center gap-3">
                    <a href={`/intake-form?token=${attorney?.client_token}`} target="_blank" rel="noopener noreferrer"
                       className="text-xs text-violet-400 hover:text-violet-300 underline transition-colors">
                      Preview your form →
                    </a>
                  </div>
                </div>

                {/* Appointment calendar toggle */}
                <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-800">Appointment Scheduling</p>
                      <p className="text-xs text-gray-500 mt-0.5">When enabled, visitors can pick a date and time in the form.</p>
                    </div>
                    <button
                      onClick={() => saveWidgetSettings({ calendar_enabled: !widgetSettings.calendar_enabled })}
                      className={`relative w-11 h-6 rounded-full transition-colors ${widgetSettings.calendar_enabled ? 'bg-violet-600' : 'bg-gray-300'}`}>
                      <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${widgetSettings.calendar_enabled ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>

                  {widgetSettings.calendar_enabled && (
                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Office Opens</label>
                        <input type="time" value={widgetSettings.business_open || '09:00'}
                          onChange={e => setWidgetSettings(p => ({ ...p, business_open: e.target.value }))}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Office Closes</label>
                        <input type="time" value={widgetSettings.business_close || '17:00'}
                          onChange={e => setWidgetSettings(p => ({ ...p, business_close: e.target.value }))}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400" />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Timezone</label>
                        <select value={widgetSettings.timezone || 'America/New_York'}
                          onChange={e => setWidgetSettings(p => ({ ...p, timezone: e.target.value }))}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400">
                          {[
                            { value: 'America/New_York',    label: 'Eastern (ET)' },
                            { value: 'America/Chicago',     label: 'Central (CT)' },
                            { value: 'America/Denver',      label: 'Mountain (MT)' },
                            { value: 'America/Los_Angeles', label: 'Pacific (PT)' },
                            { value: 'America/Phoenix',     label: 'Arizona (no DST)' },
                            { value: 'America/Anchorage',   label: 'Alaska (AKT)' },
                            { value: 'Pacific/Honolulu',    label: 'Hawaii (HST)' },
                          ].map(tz => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Form subject */}
                <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-1">What does your form ask about?</label>
                    <p className="text-xs text-gray-500 mb-3">Controls the qualifying questions visitors are asked.</p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { value: 'legal matter',     label: '⚖️ Legal Matter' },
                        { value: 'project request',  label: '🔨 Project / Contracting' },
                        { value: 'appointment request', label: '🏥 Medical / Dental' },
                        { value: 'property inquiry', label: '🏠 Real Estate' },
                        { value: 'insurance inquiry', label: '🛡 Insurance' },
                        { value: 'financial inquiry', label: '💰 Financial Services' },
                        { value: 'inquiry',           label: '💬 General Inquiry' },
                      ].map(opt => (
                        <button key={opt.value}
                          onClick={() => setWidgetSettings(p => ({ ...p, form_subject: opt.value }))}
                          className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${widgetSettings.form_subject === opt.value ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Save button */}
                <button
                  onClick={() => saveWidgetSettings({ calendar_enabled: widgetSettings.calendar_enabled, form_subject: widgetSettings.form_subject, business_open: widgetSettings.business_open, business_close: widgetSettings.business_close, timezone: widgetSettings.timezone })}
                  disabled={widgetSaving}
                  className="px-6 py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50 transition-colors flex items-center gap-2">
                  {widgetSaving ? 'Saving…' : widgetSaved ? '✓ Saved' : 'Save Settings'}
                </button>
              </>
            )}
          </div>
        )}

        {tab === 'billing' && (
          <div className="space-y-5">
            {billingSaved && (
              <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-2xl">
                <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                  <Check size={16} className="text-green-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-green-800 text-sm">Payment confirmed — welcome to IntakeAI {billingSaved.charAt(0).toUpperCase() + billingSaved.slice(1)}!</p>
                  <p className="text-xs text-green-600">Your account is now active. Rachel is live and your dashboard is fully unlocked.</p>
                </div>
                <button onClick={() => setBillingSaved(null)} className="text-green-400 hover:text-green-600 flex-shrink-0">
                  <XCircle size={16} />
                </button>
              </div>
            )}
            {!billingFetched ? (
              <div className="text-center py-16 text-gray-400 text-sm">Loading billing info…</div>
            ) : (
              <>
                {/* Current plan + payment method */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <CreditCard size={16} className="text-violet-600" />
                        <p className="font-semibold text-gray-900 text-sm">Current Plan</p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-lg font-extrabold text-gray-900 capitalize">
                          {billingStatus?.plan || attorney?.plan || 'Starter'}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold capitalize"
                          style={{
                            background: billingStatus?.status === 'active' ? '#dcfce7' : billingStatus?.status === 'past_due' ? '#fef2f2' : '#f3f4f6',
                            color:      billingStatus?.status === 'active' ? '#16a34a' : billingStatus?.status === 'past_due' ? '#dc2626' : '#6b7280',
                          }}>
                          {billingStatus?.status || 'trial'}
                        </span>
                        {billingStatus?.cancelAtPeriodEnd && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200 font-medium">
                            Cancels at period end
                          </span>
                        )}
                      </div>
                      {billingStatus?.nextBillingDate && !billingStatus?.cancelAtPeriodEnd && (
                        <p className="text-xs text-gray-400">
                          Next bill: {new Date(billingStatus.nextBillingDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                        </p>
                      )}
                      {billingStatus?.trialEndsAt && billingStatus?.status === 'trial' && (
                        <p className="text-xs text-orange-500 font-medium">
                          Free trial ends {new Date(billingStatus.trialEndsAt).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      {billingStatus?.paymentLast4 ? (
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">Payment method</p>
                          <p className="text-sm font-semibold text-gray-800 capitalize">
                            {billingStatus.paymentBrand} ···· {billingStatus.paymentLast4}
                          </p>
                          <button onClick={handleUpdatePayment} disabled={billingLoading}
                            className="mt-1 text-xs text-violet-600 hover:text-violet-800 underline disabled:opacity-50">
                            {billingLoading ? '…' : 'Update card'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-gray-400">No payment method on file</p>
                      )}
                    </div>
                  </div>
                  {billingStatus?.status === 'past_due' && (
                    <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                      <AlertCircle size={13} />
                      Your last payment failed. Update your card to keep your account active.
                      <button onClick={handleUpdatePayment} className="ml-auto font-semibold underline">Update now</button>
                    </div>
                  )}
                </div>

                {/* AI Pricing Intelligence */}
                <div className="bg-gradient-to-br from-violet-950 to-indigo-950 rounded-2xl border border-violet-800 shadow-sm p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-violet-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <TrendingDown size={15} className="text-violet-300" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="font-bold text-white text-sm">AI Pricing Intelligence</p>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-violet-400/10 border border-violet-400/30 text-violet-300 font-medium">
                          <Sparkles size={10} className="inline mr-1" />Beta
                        </span>
                      </div>
                      <p className="text-slate-300 text-xs mb-3 leading-relaxed">
                        Every firm using IntakeAI trains our AI on what actually converts — not just leads, but retained clients. As our model learns your firm's patterns against thousands of others, we identify where your marketing spend is working and where it's not. Firms that commit to our Analytics add-on for 4+ months unlock a Performance Pricing Review — our AI shows you exactly what it saved you, and we match that in subscription credits.
                      </p>
                      <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                        <span>📊 Pattern recognition across all IntakeAI firms</span>
                        <span>💡 Spend waste alerts per channel</span>
                        <span>💰 Savings → subscription credits</span>
                        <span>🔒 4-month data commitment to unlock</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Change Plan */}
                {plans.length > 0 && (
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <ArrowUpCircle size={16} className="text-violet-600" />
                      <p className="font-semibold text-gray-900 text-sm">Change Plan</p>
                    </div>
                    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
                      {plans.filter(p => p.key !== 'enterprise' && p.key !== 'custom').map(p => {
                        const isCurrent = (billingStatus?.plan || attorney?.plan || 'starter') === p.key;
                        return (
                          <div key={p.key} className={`rounded-xl border p-4 transition-all ${isCurrent ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-violet-300'}`}>
                            <div className="flex items-center justify-between mb-1">
                              <p className="font-bold text-gray-900 text-sm">{p.name}</p>
                              {p.badge && (
                                <span className="text-xs px-1.5 py-0.5 rounded-full bg-yellow-100 text-yellow-700 font-semibold">{p.badge}</span>
                              )}
                            </div>
                            <p className="text-xl font-extrabold text-gray-900">${p.price}<span className="text-xs font-normal text-gray-400">/mo</span></p>
                            <p className="text-xs text-gray-400 mb-3">{p.tagline}</p>
                            {isCurrent ? (
                              <div className="text-xs font-semibold text-violet-600 py-1.5 text-center">Current plan</div>
                            ) : (
                              <button
                                onClick={() => handleUpgrade(p.key)}
                                disabled={!!upgrading}
                                className="w-full py-1.5 text-xs font-semibold rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors disabled:opacity-50">
                                {upgrading === p.key ? 'Switching…' : `Switch to ${p.name}`}
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {/* Enterprise wide card */}
                      {plans.filter(p => p.key === 'enterprise').map(p => (
                        <div key={p.key} className="col-span-full rounded-xl border border-gray-200 p-4 flex items-center justify-between gap-4 flex-wrap">
                          <div>
                            <p className="font-bold text-gray-900 text-sm">{p.name} — Custom</p>
                            <p className="text-xs text-gray-400">{p.tagline}</p>
                          </div>
                          <button
                            onClick={() => window.open('mailto:sales@myintakeai.com?subject=Enterprise%20Inquiry', '_blank')}
                            className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors">
                            Contact Sales
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Invoice History */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Download size={16} className="text-violet-600" />
                    <p className="font-semibold text-gray-900 text-sm">Invoice History</p>
                  </div>
                  {billingInvoices.length === 0 ? (
                    <p className="text-xs text-gray-400 py-4 text-center">No invoices yet — they appear here after your first payment.</p>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {billingInvoices.map(inv => (
                        <div key={inv.id} className="flex items-center justify-between py-3 gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{inv.description}</p>
                            <p className="text-xs text-gray-400">{new Date(inv.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                          </div>
                          <div className="flex items-center gap-3 flex-shrink-0">
                            <span className="text-sm font-semibold text-gray-900">${inv.amount.toFixed(2)}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 font-medium">Paid</span>
                            {inv.pdfUrl && (
                              <a href={inv.pdfUrl} target="_blank" rel="noreferrer"
                                className="flex items-center gap-1 text-xs text-violet-600 hover:text-violet-800 font-medium">
                                <Download size={11} /> PDF
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Cancel Subscription */}
                {billingStatus?.status === 'active' && !billingStatus?.cancelAtPeriodEnd && (
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                    <div className="flex items-center gap-2 mb-1">
                      <XCircle size={16} className="text-red-400" />
                      <p className="font-semibold text-gray-900 text-sm">Cancel Subscription</p>
                    </div>
                    <p className="text-xs text-gray-400 mb-3">
                      Your account stays active until the end of the current billing period. No refunds for partial months.
                    </p>
                    {cancelConfirm ? (
                      <div className="flex items-center gap-3">
                        <p className="text-xs text-red-600 font-medium">Are you sure? This cannot be undone.</p>
                        <button onClick={handleCancel} disabled={cancelling}
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
                          {cancelling ? 'Cancelling…' : 'Yes, cancel'}
                        </button>
                        <button onClick={() => setCancelConfirm(false)} className="text-xs text-gray-400 hover:text-gray-600">
                          Never mind
                        </button>
                      </div>
                    ) : (
                      <button onClick={handleCancel}
                        className="text-xs text-red-500 hover:text-red-700 font-medium underline">
                        Cancel my subscription
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── Intelligence Engine tab ── */}
        {tab === 'intelligence' && (() => {
          const RULE_CATEGORIES = [
            { value: 'routing_rule',        label: 'Routing Rules',        color: 'bg-violet-50 text-violet-700 border-violet-200' },
            { value: 'attorney_preference', label: 'Attorney Preferences', color: 'bg-blue-50 text-blue-700 border-blue-200' },
            { value: 'case_rejection',      label: 'Case Rejections',      color: 'bg-red-50 text-red-700 border-red-200' },
            { value: 'geographic_limit',    label: 'Geographic Limits',    color: 'bg-amber-50 text-amber-700 border-amber-200' },
            { value: 'pricing_rule',        label: 'Pricing Rules',        color: 'bg-green-50 text-green-700 border-green-200' },
            { value: 'office_rule',         label: 'Office Rules',         color: 'bg-gray-100 text-gray-700 border-gray-200' },
            { value: 'keyword_alert',       label: 'Keyword Alerts',       color: 'bg-orange-50 text-orange-700 border-orange-200' },
            { value: 'custom',              label: 'Other Rules',          color: 'bg-gray-50 text-gray-600 border-gray-200' },
          ];

          const catColor = (cat) => (RULE_CATEGORIES.find(c => c.value === cat)?.color || 'bg-gray-50 text-gray-600 border-gray-200');
          const catLabel = (cat) => (RULE_CATEGORIES.find(c => c.value === cat)?.label || cat);

          const scoreColor = (s) => s >= 90 ? 'text-green-600' : s >= 70 ? 'text-amber-600' : 'text-red-600';
          const scoreBg    = (s) => s >= 90 ? 'bg-green-50 border-green-200' : s >= 70 ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200';

          const rulesByCategory = RULE_CATEGORIES.reduce((acc, cat) => {
            acc[cat.value] = firmRules.filter(r => r.category === cat.value);
            return acc;
          }, {});

          return (
            <div className="space-y-4">
              {/* Header */}
              <div className="bg-gradient-to-r from-violet-600 to-violet-700 rounded-2xl p-5 text-white">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-lg">Firm Intelligence Engine</p>
                    <p className="text-violet-200 text-sm mt-1">
                      Teach IntakeAI how your firm thinks — every intake decision is scored, logged, and reviewed.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-center">
                      <p className="text-2xl font-bold">{firmRules.filter(r => r.active).length}</p>
                      <p className="text-xs text-violet-300">Active rules</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold">{pendingCount}</p>
                      <p className="text-xs text-violet-300">Need review</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub-nav */}
              <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
                {[
                  { id:'rules', label:'📋 Firm Rules' },
                  { id:'queue', label:`🔔 Review Queue${pendingCount ? ` (${pendingCount})` : ''}` },
                  { id:'log',   label:'📊 Decision Log' },
                ].map(v => (
                  <button key={v.id} onClick={() => {
                    setIntelligenceView(v.id);
                    if (v.id === 'queue' && !queueFetched) fetchReviewQueue();
                    if (v.id === 'log'   && !logFetched)   fetchDecisionLog();
                  }}
                    className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                      intelligenceView === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                    }`}>
                    {v.label}
                  </button>
                ))}
              </div>

              {/* ── RULES VIEW ── */}
              {intelligenceView === 'rules' && (
                <div className="space-y-4">
                  {/* Add rule button */}
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">
                      Rules are injected into every AI decision. The more specific, the better.
                    </p>
                    <button onClick={() => setRuleFormOpen(p => !p)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors">
                      <Plus size={14} />
                      Add Rule
                    </button>
                  </div>

                  {/* New rule form */}
                  {ruleFormOpen && (
                    <form onSubmit={saveRule} className="bg-white rounded-2xl border border-violet-200 shadow-sm p-5 space-y-4">
                      <p className="text-sm font-semibold text-gray-800">New Firm Rule</p>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
                          <select value={newRuleForm.category} onChange={e => setNewRuleForm(p => ({ ...p, category: e.target.value }))}
                            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400">
                            {RULE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Title (short name)</label>
                          <input type="text" required placeholder="e.g. No DUI cases" value={newRuleForm.title}
                            onChange={e => setNewRuleForm(p => ({ ...p, title: e.target.value }))}
                            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Rule (plain English — the AI reads this exactly)</label>
                        <textarea required rows={3} placeholder="e.g. We do not accept DUI or traffic cases. Politely decline and suggest the caller try a criminal defense specialist."
                          value={newRuleForm.rule_text} onChange={e => setNewRuleForm(p => ({ ...p, rule_text: e.target.value }))}
                          className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400 resize-none" />
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Applies to (attorney name or practice area — optional)</label>
                          <input type="text" placeholder="e.g. Sarah Chen, or family law"
                            value={newRuleForm.applies_to} onChange={e => setNewRuleForm(p => ({ ...p, applies_to: e.target.value }))}
                            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Priority (1–10, higher = applied first)</label>
                          <input type="number" min={1} max={10} value={newRuleForm.priority}
                            onChange={e => setNewRuleForm(p => ({ ...p, priority: parseInt(e.target.value) || 5 }))}
                            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button type="submit" disabled={ruleSaving}
                          className="px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50">
                          {ruleSaving ? 'Saving…' : 'Save Rule'}
                        </button>
                        <button type="button" onClick={() => setRuleFormOpen(false)} className="text-sm text-gray-400 hover:text-gray-600">Cancel</button>
                      </div>
                    </form>
                  )}

                  {/* Rules grouped by category */}
                  {rulesLoading ? (
                    <div className="text-center py-12 text-gray-400 text-sm">Loading rules…</div>
                  ) : firmRules.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center">
                      <Shield size={32} className="mx-auto text-gray-200 mb-3" />
                      <p className="text-sm font-semibold text-gray-700 mb-1">No rules yet</p>
                      <p className="text-xs text-gray-400 max-w-md mx-auto">
                        Rules are what separate a generic AI from one that truly knows your firm.
                        Add your first rule to start teaching IntakeAI how you work.
                      </p>
                      <div className="mt-4 grid sm:grid-cols-2 gap-2 text-left max-w-lg mx-auto">
                        {[
                          'We only take cases in Travis County and surrounding areas.',
                          'John Smith does not take cases on Fridays — he is in court.',
                          'Personal injury cases under $25,000 in estimated damages are not worth our time.',
                          'If a caller mentions "already hired a lawyer", politely end the intake.',
                        ].map(ex => (
                          <button key={ex} onClick={() => { setNewRuleForm(p => ({ ...p, rule_text: ex, title: ex.split(' ').slice(0,4).join(' ') })); setRuleFormOpen(true); }}
                            className="text-left text-xs px-3 py-2 bg-violet-50 border border-violet-100 rounded-lg text-violet-700 hover:bg-violet-100 transition-colors">
                            "{ex}"
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {RULE_CATEGORIES.filter(cat => rulesByCategory[cat.value]?.length > 0).map(cat => (
                        <div key={cat.value} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                          <div className={`px-4 py-2.5 border-b border-gray-100 flex items-center gap-2`}>
                            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${cat.color}`}>{cat.label}</span>
                            <span className="text-xs text-gray-400">{rulesByCategory[cat.value].length} rule{rulesByCategory[cat.value].length !== 1 ? 's' : ''}</span>
                          </div>
                          <div className="divide-y divide-gray-50">
                            {rulesByCategory[cat.value].map(rule => (
                              <div key={rule.id} className={`px-4 py-3 group transition-colors ${rule.active ? 'hover:bg-gray-50' : 'opacity-50 bg-gray-50'}`}>
                                {editingRuleId === rule.id ? (
                                  <div className="space-y-2">
                                    <textarea rows={2} value={editRuleText} onChange={e => setEditRuleText(e.target.value)}
                                      className="w-full text-sm border border-violet-300 rounded-lg px-3 py-2 focus:outline-none resize-none" />
                                    <div className="flex gap-2">
                                      <button onClick={() => saveRuleEdit(rule.id)}
                                        className="text-xs px-3 py-1 bg-violet-600 text-white rounded-lg hover:bg-violet-700">Save</button>
                                      <button onClick={() => setEditingRuleId(null)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-start gap-3">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 mb-0.5">
                                        <p className="text-sm font-semibold text-gray-800">{rule.title}</p>
                                        {rule.applies_to && (
                                          <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                                            {rule.applies_to}
                                          </span>
                                        )}
                                        <span className="text-[10px] text-gray-300">p{rule.priority}</span>
                                      </div>
                                      <p className="text-xs text-gray-500 leading-relaxed">{rule.rule_text}</p>
                                    </div>
                                    <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <button onClick={() => { setEditingRuleId(rule.id); setEditRuleText(rule.rule_text); }}
                                        className="p-1.5 text-gray-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors">
                                        <Search size={12} />
                                      </button>
                                      <button onClick={() => toggleRule(rule.id, rule.active)}
                                        className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                                        {rule.active ? <ToggleRight size={14} className="text-violet-500" /> : <ToggleLeft size={14} />}
                                      </button>
                                      <button onClick={() => deleteRule(rule.id)}
                                        className="p-1.5 text-gray-300 hover:text-red-400 hover:bg-red-50 rounded-lg transition-colors">
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── REVIEW QUEUE VIEW ── */}
              {intelligenceView === 'queue' && (
                <div className="space-y-4">
                  {/* Filter bar */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {['pending','approved','overridden','dismissed','all'].map(s => (
                      <button key={s} onClick={() => { setQueueFilter(s); setQueueFetched(false); fetchReviewQueue(s); }}
                        className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                          queueFilter === s ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                    <button onClick={() => fetchReviewQueue(queueFilter)}
                      className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 ml-2">
                      <RefreshCw size={11} />Refresh
                    </button>
                  </div>

                  {queueLoading ? (
                    <div className="text-center py-12 text-gray-400 text-sm">Loading…</div>
                  ) : reviewQueue.length === 0 ? (
                    <div className="text-center py-12">
                      <Check size={32} className="mx-auto text-green-300 mb-3" />
                      <p className="text-sm font-semibold text-gray-600">
                        {queueFilter === 'pending' ? 'No items waiting for review.' : 'No items in this view.'}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Items appear here when IntakeAI's confidence score falls below 70% or a rule flags a concern.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {reviewQueue.map(item => (
                        <div key={item.id} className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${
                          item.status === 'pending' ? 'border-amber-200' : 'border-gray-200'
                        }`}>
                          <div className="px-5 py-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <p className="text-sm font-semibold text-gray-900">
                                    {item.caller_name || 'Unknown caller'}
                                  </p>
                                  {item.caller_phone && (
                                    <a href={`tel:${item.caller_phone}`} className="text-xs text-violet-600 hover:text-violet-800 flex items-center gap-1">
                                      <Phone size={10} />{item.caller_phone}
                                    </a>
                                  )}
                                  <span className="text-xs text-gray-400">{timeAgo(item.created_at)}</span>
                                </div>
                                {item.call_summary && (
                                  <p className="text-xs text-gray-500 mb-2 leading-relaxed">{item.call_summary}</p>
                                )}
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`text-xs px-2 py-1 rounded-lg border font-medium ${scoreBg(item.confidence_score)}`}>
                                    {item.confidence_score}% confidence
                                  </span>
                                  <span className="text-xs text-gray-400">
                                    Triggered by: {item.triggered_by?.replace('_',' ')}
                                  </span>
                                  {item.status !== 'pending' && (
                                    <span className={`text-xs px-2 py-1 rounded-lg font-medium ${
                                      item.status === 'approved' ? 'bg-green-50 text-green-700' :
                                      item.status === 'overridden' ? 'bg-orange-50 text-orange-700' :
                                      'bg-gray-100 text-gray-500'
                                    }`}>
                                      {item.status}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className={`text-center px-3 py-2 rounded-xl border flex-shrink-0 ${scoreBg(item.confidence_score)}`}>
                                <p className={`text-xl font-bold ${scoreColor(item.confidence_score)}`}>{item.confidence_score}</p>
                                <p className="text-[10px] text-gray-400">score</p>
                              </div>
                            </div>

                            {/* AI decision + reasoning */}
                            {item.ai_decision && (
                              <div className="mt-3 bg-violet-50 rounded-xl px-4 py-3">
                                <p className="text-xs font-semibold text-violet-700 mb-1">AI Decision</p>
                                <p className="text-xs text-violet-900">{item.ai_decision}</p>
                                {item.ai_reasoning && (
                                  <p className="text-xs text-violet-700 mt-1 italic">{item.ai_reasoning}</p>
                                )}
                                {item.missing_info && (
                                  <p className="text-xs text-amber-700 mt-1">Missing: {item.missing_info}</p>
                                )}
                              </div>
                            )}

                            {/* Review actions */}
                            {item.status === 'pending' && (
                              reviewingId === item.id ? (
                                <div className="mt-3 space-y-2">
                                  <input type="text" placeholder="Override notes (optional)" value={overrideNotes}
                                    onChange={e => setOverrideNotes(e.target.value)}
                                    className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                                  <input type="text" placeholder="What should have happened? (helps the AI learn)" value={correctionText}
                                    onChange={e => setCorrectionText(e.target.value)}
                                    className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <button onClick={() => resolveQueueItem(item.id, 'approved')}
                                      className="flex items-center gap-1.5 px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-semibold rounded-lg">
                                      <Check size={11} /> Approve decision
                                    </button>
                                    <button onClick={() => resolveQueueItem(item.id, 'overridden')}
                                      className="flex items-center gap-1.5 px-4 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-lg">
                                      <XCircle size={11} /> Override &amp; correct
                                    </button>
                                    <button onClick={() => resolveQueueItem(item.id, 'dismissed')}
                                      className="text-xs text-gray-400 hover:text-gray-600">Dismiss</button>
                                    <button onClick={() => { setReviewingId(null); setOverrideNotes(''); setCorrectionText(''); }}
                                      className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
                                  </div>
                                </div>
                              ) : (
                                <div className="mt-3 flex items-center gap-2">
                                  <button onClick={() => setReviewingId(item.id)}
                                    className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg">
                                    <AlertCircle size={11} /> Review this decision
                                  </button>
                                  {item.override_notes && (
                                    <span className="text-xs text-gray-400">By {item.reviewed_by} · {timeAgo(item.reviewed_at)}</span>
                                  )}
                                </div>
                              )
                            )}
                            {item.status !== 'pending' && item.correction && (
                              <div className="mt-3 bg-green-50 border border-green-100 rounded-xl px-4 py-3">
                                <p className="text-xs font-semibold text-green-700 mb-0.5">Correction (learning signal)</p>
                                <p className="text-xs text-green-800">{item.correction}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── DECISION LOG VIEW ── */}
              {intelligenceView === 'log' && (
                <div className="space-y-3">
                  {logLoading ? (
                    <div className="text-center py-12 text-gray-400 text-sm">Loading log…</div>
                  ) : decisionLog.length === 0 ? (
                    <div className="text-center py-12">
                      <BookOpen size={32} className="mx-auto text-gray-200 mb-3" />
                      <p className="text-sm text-gray-400">No decisions logged yet.</p>
                      <p className="text-xs text-gray-300 mt-1">
                        Every intake decision will appear here with its confidence score and reasoning.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-gray-500">{decisionLog.length} decisions logged</p>
                        <div className="flex items-center gap-3 text-xs text-gray-400">
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" />90+ confident</span>
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />70–89 ok</span>
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />&lt;70 review</span>
                        </div>
                      </div>
                      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="divide-y divide-gray-50">
                          {decisionLog.map(d => (
                            <div key={d.id} className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors">
                              <div className={`w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0 ${
                                (d.confidence_score||0) >= 90 ? 'bg-green-400' :
                                (d.confidence_score||0) >= 70 ? 'bg-amber-400' : 'bg-red-400'
                              }`} />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-xs font-semibold text-gray-800 truncate">{d.decision}</p>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                    d.outcome === 'confirmed' ? 'bg-green-50 text-green-700' :
                                    d.outcome === 'overridden' ? 'bg-orange-50 text-orange-700' :
                                    'bg-gray-100 text-gray-500'
                                  }`}>{d.outcome}</span>
                                </div>
                                {d.reasoning && <p className="text-[11px] text-gray-400 mt-0.5">{d.reasoning}</p>}
                              </div>
                              <div className="text-right flex-shrink-0">
                                <p className={`text-sm font-bold ${scoreColor(d.confidence_score||0)}`}>
                                  {d.confidence_score != null ? `${d.confidence_score}%` : '—'}
                                </p>
                                <p className="text-[10px] text-gray-300">{timeAgo(d.created_at)}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ── Prospect Engine tab ── */}
        {tab === 'prospect' && (() => {
          const PRACTICE_AREAS = [
            { value:'general',          label:'General Practice' },
            { value:'family',           label:'Family Law' },
            { value:'criminal',         label:'Criminal Defense' },
            { value:'personal_injury',  label:'Personal Injury' },
            { value:'real_estate',      label:'Real Estate' },
            { value:'business',         label:'Business / Corporate' },
            { value:'immigration',      label:'Immigration' },
            { value:'estate_planning',  label:'Estate Planning' },
            { value:'bankruptcy',       label:'Bankruptcy' },
          ];

          const STATUS_COLORS = {
            new:        'bg-gray-100 text-gray-600',
            contacted:  'bg-blue-50 text-blue-700',
            replied:    'bg-cyan-50 text-cyan-700',
            interested: 'bg-green-50 text-green-700',
            not_interested: 'bg-red-50 text-red-600',
            converted:  'bg-violet-100 text-violet-700',
          };

          const filteredCrm = crmFilter === 'all'
            ? crmProspects
            : crmProspects.filter(p => p.status === crmFilter);

          return (
            <div className="space-y-4">
              {/* Sub-nav */}
              <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
                {[
                  { id:'search',    label:'🔍 Search Firms' },
                  { id:'crm',       label:`📋 CRM (${crmProspects.length})` },
                  { id:'followups', label:`⏰ Follow-ups${followups.length ? ` (${followups.length})` : ''}` },
                ].map(v => (
                  <button key={v.id} onClick={() => { setProspectView(v.id); if (v.id === 'crm' && !crmFetched) fetchCrm(); if (v.id === 'followups' && !followupFetched) fetchFollowups(); }}
                    className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                      prospectView === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                    }`}>
                    {v.label}
                  </button>
                ))}
              </div>

              {/* ── SEARCH VIEW ── */}
              {prospectView === 'search' && (
                <div className="space-y-4">
                  {/* Search controls */}
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                    <p className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
                      <Building2 size={15} className="text-violet-500" />
                      Find law firms to partner with
                    </p>
                    <div className="grid sm:grid-cols-3 gap-3 mb-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Practice area</label>
                        <select
                          value={prospectSearch.practice_area}
                          onChange={e => setProspectSearch(p => ({ ...p, practice_area: e.target.value }))}
                          className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400">
                          {PRACTICE_AREAS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">State (e.g. TX)</label>
                        <input type="text" placeholder="All states" maxLength={2}
                          value={prospectSearch.state}
                          onChange={e => setProspectSearch(p => ({ ...p, state: e.target.value.toUpperCase() }))}
                          className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">City</label>
                        <input type="text" placeholder="Optional"
                          value={prospectSearch.city}
                          onChange={e => setProspectSearch(p => ({ ...p, city: e.target.value }))}
                          className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                      </div>
                    </div>
                    <button onClick={() => runProspectSearch({ page: 1 })} disabled={searchLoading}
                      className="flex items-center gap-2 px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50">
                      {searchLoading ? <Loader size={14} className="animate-spin" /> : <Search size={14} />}
                      {searchLoading ? 'Searching…' : 'Search'}
                    </button>
                    {searchError && (
                      <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 whitespace-pre-wrap">{searchError}</div>
                    )}
                  </div>

                  {/* Results */}
                  {searchResults.length > 0 && (
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                        <p className="text-sm font-semibold text-gray-800">{searchResults.length} firms found</p>
                        <div className="flex items-center gap-3">
                          {importMsg && <span className="text-xs text-green-600 font-medium">{importMsg}</span>}
                          <button onClick={() => setSelectedProspects(new Set(searchResults.map((_, i) => i)))}
                            className="text-xs text-violet-600 hover:text-violet-800 font-medium">
                            Select all
                          </button>
                          <button onClick={() => setSelectedProspects(new Set())}
                            className="text-xs text-gray-400 hover:text-gray-600">
                            Clear
                          </button>
                          {selectedProspects.size > 0 && (
                            <button onClick={importSelected} disabled={importSaving}
                              className="flex items-center gap-1.5 px-4 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50">
                              {importSaving ? <Loader size={12} className="animate-spin" /> : <Plus size={12} />}
                              Import {selectedProspects.size} to CRM
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="divide-y divide-gray-50">
                        {searchResults.map((r, i) => (
                          <div key={i} className={`flex items-start gap-3 px-5 py-3 hover:bg-gray-50 transition-colors ${selectedProspects.has(i) ? 'bg-violet-50/40' : ''}`}>
                            <input type="checkbox" checked={selectedProspects.has(i)}
                              onChange={() => setSelectedProspects(p => {
                                const n = new Set(p);
                                n.has(i) ? n.delete(i) : n.add(i);
                                return n;
                              })}
                              className="mt-1 rounded border-gray-300 text-violet-600 focus:ring-violet-500" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-sm font-semibold text-gray-900">{r.firm_name || 'Unknown firm'}</p>
                                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                                    {r.city && r.state && (
                                      <span className="text-xs text-gray-400 flex items-center gap-1">
                                        <MapPin size={10} />{r.city}, {r.state}
                                      </span>
                                    )}
                                    {r.practice_area && (
                                      <span className="text-xs px-1.5 py-0.5 bg-violet-50 text-violet-600 rounded">
                                        {PRACTICE_AREAS.find(a => a.value === r.practice_area)?.label || r.practice_area}
                                      </span>
                                    )}
                                    {r.employee_count && (
                                      <span className="text-xs text-gray-400">{r.employee_count} employees</span>
                                    )}
                                  </div>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  {r.email && (
                                    <p className="text-xs text-violet-600 font-medium flex items-center gap-1 justify-end">
                                      <Mail size={10} />{r.email}
                                    </p>
                                  )}
                                  {r.contact_name && (
                                    <p className="text-xs text-gray-500 mt-0.5">{r.contact_name}{r.contact_title ? ` · ${r.contact_title}` : ''}</p>
                                  )}
                                  {r.website && (
                                    <a href={r.website} target="_blank" rel="noreferrer"
                                      className="text-xs text-gray-400 hover:text-violet-600 flex items-center gap-1 justify-end mt-0.5">
                                      <Globe size={10} />website
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      {/* Pagination */}
                      <div className="px-5 py-3 border-t border-gray-100 flex items-center gap-3">
                        <button onClick={() => runProspectSearch({ page: Math.max(1, prospectSearch.page - 1) })}
                          disabled={prospectSearch.page <= 1 || searchLoading}
                          className="text-xs text-gray-500 hover:text-gray-800 disabled:opacity-30">← Prev</button>
                        <span className="text-xs text-gray-400">Page {prospectSearch.page}</span>
                        <button onClick={() => { setProspectSearch(p => ({ ...p, page: p.page + 1 })); runProspectSearch({ page: prospectSearch.page + 1 }); }}
                          disabled={searchResults.length < 25 || searchLoading}
                          className="text-xs text-gray-500 hover:text-gray-800 disabled:opacity-30">Next →</button>
                      </div>
                    </div>
                  )}

                  {!searchLoading && searchResults.length === 0 && !searchError && (
                    <div className="text-center py-12">
                      <Building2 size={32} className="mx-auto text-gray-200 mb-3" />
                      <p className="text-sm text-gray-400">Search for law firms above to find referral partners.</p>
                      <p className="text-xs text-gray-300 mt-1">Powered by Apollo.io — requires APOLLO_API_KEY in Railway settings.</p>
                    </div>
                  )}
                </div>
              )}

              {/* ── CRM VIEW ── */}
              {prospectView === 'crm' && (
                <div className="space-y-4">
                  {/* Toolbar */}
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        {['all','new','contacted','replied','interested','not_interested','converted'].map(s => (
                          <button key={s} onClick={() => { setCrmFilter(s); setCrmFetched(false); }}
                            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                              crmFilter === s ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}>
                            {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1).replace('_',' ')}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={exportProspects}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors">
                          <FileDown size={12} />
                          Export CSV
                        </button>
                        <button onClick={() => { setCrmFetched(false); fetchCrm(); }}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors">
                          <RefreshCw size={12} />
                          Refresh
                        </button>
                      </div>
                    </div>

                    {/* Bulk actions bar */}
                    {bulkSelected.size > 0 && (
                      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-3 flex-wrap">
                        <span className="text-xs text-gray-500 font-medium">{bulkSelected.size} selected</span>
                        <input type="text" placeholder="Subject" value={bulkSubject} onChange={e => setBulkSubject(e.target.value)}
                          className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-violet-400 w-48" />
                        <input type="text" placeholder="Message body" value={bulkBodyText} onChange={e => setBulkBodyText(e.target.value)}
                          className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-violet-400 flex-1 min-w-40" />
                        <button onClick={() => sendBulk(bulkSubject, `<p>${bulkBodyText}</p>`)} disabled={bulkSending || !bulkSubject || !bulkBodyText}
                          className="flex items-center gap-1.5 px-4 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50">
                          {bulkSending ? <Loader size={11} className="animate-spin" /> : <Send size={11} />}
                          Send bulk
                        </button>
                        <button onClick={() => setBulkSelected(new Set())} className="text-xs text-gray-400 hover:text-gray-600">Clear</button>
                      </div>
                    )}
                  </div>

                  {/* Prospect list */}
                  {crmLoading ? (
                    <div className="text-center py-12 text-gray-400 text-sm">Loading CRM…</div>
                  ) : filteredCrm.length === 0 ? (
                    <div className="text-center py-12">
                      <UserCheck size={32} className="mx-auto text-gray-200 mb-3" />
                      <p className="text-sm text-gray-400">No prospects yet. Use Search to find and import firms.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredCrm.map(prospect => {
                        const isOpen = prospectExpanded === prospect.id;
                        const draft = prospectDraft[prospect.id];
                        const sending = sendingTo.has(prospect.id);
                        const composing = draftLoading[prospect.id];
                        const vr = verifyResult[prospect.email];
                        const vg = verifying[prospect.email];

                        return (
                          <div key={prospect.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="px-4 py-3 flex items-start gap-3">
                              <input type="checkbox" checked={bulkSelected.has(prospect.id)}
                                onChange={() => setBulkSelected(p => {
                                  const n = new Set(p);
                                  n.has(prospect.id) ? n.delete(prospect.id) : n.add(prospect.id);
                                  return n;
                                })}
                                className="mt-1 rounded border-gray-300 text-violet-600 focus:ring-violet-500 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 truncate">{prospect.firm_name}</p>
                                    <div className="flex items-center gap-2 flex-wrap mt-0.5">
                                      {prospect.city && <span className="text-xs text-gray-400 flex items-center gap-1"><MapPin size={10} />{prospect.city}{prospect.state ? `, ${prospect.state}` : ''}</span>}
                                      {prospect.email && (
                                        <span className="text-xs text-gray-500 flex items-center gap-1">
                                          <Mail size={10} />{prospect.email}
                                          {vr && (
                                            <span className={`ml-1 text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                              vr.deliverable ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
                                            }`}>
                                              {vr.deliverable ? '✓ deliverable' : '✗ undeliverable'}
                                            </span>
                                          )}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <select value={prospect.status}
                                      onChange={e => updateProspectStatus(prospect.id, e.target.value)}
                                      className={`text-xs px-2 py-1 rounded-lg border-0 font-medium focus:outline-none focus:ring-1 focus:ring-violet-400 ${STATUS_COLORS[prospect.status] || STATUS_COLORS.new}`}>
                                      {Object.keys(STATUS_COLORS).map(s => (
                                        <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1).replace('_',' ')}</option>
                                      ))}
                                    </select>
                                    <button onClick={() => setProspectExpanded(isOpen ? null : prospect.id)}
                                      className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg">
                                      <ChevronDown size={15} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {isOpen && (
                              <div className="border-t border-gray-100 px-4 py-4 space-y-3">
                                {/* Info row */}
                                <div className="grid sm:grid-cols-3 gap-3 text-xs text-gray-500">
                                  {prospect.contact_name && <span><span className="font-medium text-gray-700">{prospect.contact_name}</span>{prospect.contact_title ? ` · ${prospect.contact_title}` : ''}</span>}
                                  {prospect.phone && <span className="flex items-center gap-1"><Phone size={10} />{prospect.phone}</span>}
                                  {prospect.website && <a href={prospect.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-violet-600 hover:text-violet-800"><Globe size={10} />website</a>}
                                </div>

                                {/* Email verify */}
                                {prospect.email && (
                                  <div className="flex items-center gap-2">
                                    <button onClick={() => verifyEmail(prospect.email)} disabled={vg}
                                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50">
                                      {vg ? <Loader size={11} className="animate-spin" /> : <UserCheck size={11} />}
                                      {vg ? 'Verifying…' : 'Verify email'}
                                    </button>
                                    {vr && !vg && (
                                      <span className={`text-xs font-medium ${vr.deliverable ? 'text-green-600' : 'text-red-500'}`}>
                                        {vr.deliverable ? `Deliverable · ${vr.score || ''}% score` : `Undeliverable · ${vr.reason || ''}`}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {/* AI compose */}
                                {composingFor === prospect.id ? (
                                  <div className="space-y-3">
                                    <div>
                                      <label className="block text-xs font-medium text-gray-600 mb-1">Subject</label>
                                      <input type="text"
                                        value={draft?.subject || ''}
                                        onChange={e => setProspectDraft(p => ({ ...p, [prospect.id]: { ...p[prospect.id], subject: e.target.value } }))}
                                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400" />
                                    </div>
                                    <div>
                                      <label className="block text-xs font-medium text-gray-600 mb-1">Email body (HTML)</label>
                                      <textarea rows={6}
                                        value={draft?.body_html || ''}
                                        onChange={e => setProspectDraft(p => ({ ...p, [prospect.id]: { ...p[prospect.id], body_html: e.target.value } }))}
                                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-violet-400 font-mono text-xs" />
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button onClick={() => composeDraft(prospect)} disabled={composing}
                                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-violet-200 bg-violet-50 text-violet-700 rounded-lg hover:bg-violet-100 disabled:opacity-50">
                                        {composing ? <Loader size={11} className="animate-spin" /> : <Sparkles size={11} />}
                                        {composing ? 'Generating…' : 'Re-generate with AI'}
                                      </button>
                                      <button onClick={() => sendToProspect(prospect)} disabled={sending || !draft?.subject || !draft?.body_html}
                                        className="flex items-center gap-1.5 text-xs px-4 py-1.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg disabled:opacity-50">
                                        {sending ? <Loader size={11} className="animate-spin" /> : <Send size={11} />}
                                        {sending ? 'Sending…' : 'Send email'}
                                      </button>
                                      <button onClick={() => setComposingFor(null)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <button onClick={() => { setComposingFor(prospect.id); if (!draft) composeDraft(prospect); }}
                                      className="flex items-center gap-1.5 text-xs px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg transition-colors">
                                      <Sparkles size={11} />
                                      AI Compose &amp; Send
                                    </button>
                                    <button onClick={() => removeProspect(prospect.id)}
                                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 text-red-400 hover:text-red-600 border border-red-100 hover:border-red-200 rounded-lg transition-colors">
                                      <Trash2 size={11} />
                                      Remove
                                    </button>
                                    {prospect.last_contacted && (
                                      <span className="text-xs text-gray-400">Last contacted {timeAgo(prospect.last_contacted)}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ── FOLLOW-UPS VIEW ── */}
              {prospectView === 'followups' && (
                <div className="space-y-3">
                  {!followupFetched ? (
                    <div className="text-center py-12 text-gray-400 text-sm">Loading follow-ups…</div>
                  ) : followups.length === 0 ? (
                    <div className="text-center py-12">
                      <Calendar size={32} className="mx-auto text-gray-200 mb-3" />
                      <p className="text-sm text-gray-400">No overdue follow-ups right now.</p>
                      <p className="text-xs text-gray-300 mt-1">When a prospect's follow-up date passes, it will appear here.</p>
                    </div>
                  ) : (
                    followups.map(f => (
                      <div key={f.id} className="bg-white rounded-2xl border border-orange-200 shadow-sm p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-gray-900">{f.firm_name}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{f.email || 'No email'}{f.city ? ` · ${f.city}` : ''}{f.state ? `, ${f.state}` : ''}</p>
                            <p className="text-xs text-orange-600 font-medium mt-1 flex items-center gap-1">
                              <Calendar size={10} />
                              Follow-up was due {timeAgo(f.follow_up_at)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-xs px-2 py-1 rounded-lg font-medium ${STATUS_COLORS[f.status] || STATUS_COLORS.new}`}>
                              {f.status?.replace('_',' ')}
                            </span>
                            <button onClick={() => { setProspectView('crm'); setProspectExpanded(f.id); setComposingFor(f.id); composeDraft(f); }}
                              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg">
                              <Send size={11} />
                              Follow up
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ── Home Overview Tab ── */}
        {tab === 'home' && (
          <div className="space-y-4">
            {/* Stat cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'New leads', value: stats?.new_count ?? '—', sub: 'unclaimed', color: 'violet' },
                { label: 'My leads', value: stats?.my_claimed ?? '—', sub: 'claimed by me', color: 'blue' },
                { label: 'This week', value: stats?.this_week ?? '—', sub: 'all new leads', color: 'green' },
                { label: 'My week', value: stats?.my_week ?? '—', sub: 'I claimed', color: 'orange' },
              ].map(card => (
                <div key={card.label} className={`bg-white rounded-2xl border border-gray-200 shadow-sm p-4 flex flex-col gap-1`}>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{card.label}</p>
                  <p className={`text-3xl font-bold ${
                    card.color === 'violet' ? 'text-violet-600' :
                    card.color === 'blue'   ? 'text-blue-600'   :
                    card.color === 'green'  ? 'text-green-600'  : 'text-orange-500'
                  }`}>{stats ? card.value : <span className="inline-block w-8 h-7 bg-gray-100 rounded animate-pulse" />}</p>
                  <p className="text-xs text-gray-400">{card.sub}</p>
                </div>
              ))}
            </div>

            {/* Pipeline + Upcoming row */}
            <div className="grid sm:grid-cols-2 gap-3">
              {/* Pipeline by status */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">My pipeline</p>
                {!stats ? (
                  <div className="space-y-2">
                    {[...Array(4)].map((_, i) => <div key={i} className="h-4 bg-gray-100 rounded animate-pulse" />)}
                  </div>
                ) : (stats.pipeline && Object.keys(stats.pipeline).length > 0) ? (
                  <div className="space-y-2">
                    {Object.entries(stats.pipeline).map(([status, count]) => {
                      const total = Object.values(stats.pipeline).reduce((a, b) => a + b, 0);
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                      const STATUS_BAR = {
                        contacted:    { bar: 'bg-blue-400',   label: 'Contacted'    },
                        qualified:    { bar: 'bg-green-400',  label: 'Qualified'    },
                        not_interested:{ bar: 'bg-gray-300',  label: 'Not interested'},
                        booked:       { bar: 'bg-violet-500', label: 'Booked'       },
                        closed:       { bar: 'bg-gray-400',   label: 'Closed'       },
                      };
                      const meta = STATUS_BAR[status] || { bar: 'bg-gray-300', label: status };
                      return (
                        <div key={status}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-600 font-medium">{meta.label}</span>
                            <span className="text-gray-400">{count}</span>
                          </div>
                          <div className="w-full bg-gray-100 rounded-full h-1.5">
                            <div className={`h-1.5 rounded-full ${meta.bar}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">No claimed leads yet.</p>
                )}
              </div>

              {/* Upcoming appointments */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Upcoming appointments</p>
                {!stats ? (
                  <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded-xl animate-pulse" />)}</div>
                ) : (stats.upcoming_appts && stats.upcoming_appts.length > 0) ? (
                  <div className="space-y-2">
                    {stats.upcoming_appts.map((appt, i) => (
                      <div key={i} className="flex items-center gap-3 p-2 bg-violet-50 rounded-xl">
                        <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0">
                          <Calendar size={14} className="text-violet-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{appt.name || 'Client'}</p>
                          <p className="text-xs text-violet-600">{appt.appt_day}{appt.appt_time ? ` · ${appt.appt_time}` : ''}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">No upcoming appointments.</p>
                )}
              </div>
            </div>

            {/* Quick actions */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Quick actions</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'View new leads', tab: 'new', icon: <Zap size={13} /> },
                  { label: 'My claimed leads', tab: 'mine', icon: <UserCheck size={13} /> },
                  { label: 'Voicemail', tab: 'voicemail', icon: <Mic size={13} /> },
                  { label: 'Widget settings', tab: 'widget', icon: <Code size={13} /> },
                ].map(a => (
                  <button key={a.tab} onClick={() => setTab(a.tab)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 hover:bg-violet-50 border border-gray-200 hover:border-violet-200 text-gray-700 hover:text-violet-700 text-sm font-medium rounded-lg transition-colors">
                    {a.icon}{a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Lead list */}
        {tab !== 'home' && tab !== 'voicemail' && tab !== 'phone' && tab !== 'vip' && tab !== 'connectors' && tab !== 'lawbot' && tab !== 'billing' && tab !== 'audit' && tab !== 'fleet' && tab !== 'outreach' && tab !== 'prospect' && tab !== 'intelligence' && tab !== 'custom' && tab !== 'widget' && (loading ? (
          <div className="text-center py-16 text-gray-400 text-sm">Loading leads…</div>
        ) : displayLeads.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-gray-400 text-sm">
              {tab === 'new' ? 'No new leads right now. Check back shortly.' : 'You haven\'t claimed any leads yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayLeads.map(lead => {
              const urgency = URGENCY_COLOR[lead.urgency] || URGENCY_COLOR.medium;
              const isOpen  = expanded === lead.lead_token;
              const isMine  = tab === 'mine';

              return (
                <div key={lead.lead_token}
                  className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden transition-all">
                  {/* Lead card header */}
                  <div className="p-4 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-violet-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <User size={16} className="text-violet-600" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-gray-900">{lead.name || 'Unknown'}</p>
                          {lead.urgency && (
                            <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                              style={{ background: urgency.bg, color: urgency.text, border: `1px solid ${urgency.border}` }}>
                              {urgency.label} urgency
                            </span>
                          )}
                          {lead.source && (
                            <span className="text-xs text-gray-400">
                              via {SOURCE_LABEL[lead.source] || lead.source}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 mt-0.5">{lead.case_type || 'Case type not specified'}</p>
                        <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                          <Clock size={11} />
                          {timeAgo(lead.created_at || Date.now())}
                          {isMine && lead.claimed_at && (
                            <span className="ml-2 text-violet-500 font-medium">· Claimed by you</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {!isMine && (
                        <button
                          onClick={() => claim(lead.lead_token)}
                          disabled={claiming === lead.lead_token}
                          className="px-4 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50">
                          {claiming === lead.lead_token ? 'Claiming…' : 'Claim'}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          const next = isOpen ? null : lead.lead_token;
                          setExpanded(next);
                          if (next && !leadTimeline[next]) fetchLeadTimeline(next);
                        }}
                        className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors">
                        <ChevronDown size={16} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded details */}
                  {isOpen && (
                    <div className="border-t border-gray-100 px-4 pb-4 pt-3 space-y-3">
                      {/* Contact buttons */}
                      <div className="flex flex-wrap gap-2">
                        {lead.phone && (
                          <>
                            <a href={`tel:${lead.phone}`}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 hover:bg-green-100 border border-green-200 text-green-700 text-sm font-medium rounded-lg transition-colors">
                              <Phone size={13} />
                              Call {lead.phone}
                            </a>
                            <a href={`sms:${lead.phone}`}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-sm font-medium rounded-lg transition-colors">
                              <Phone size={13} />
                              Text {lead.phone}
                            </a>
                          </>
                        )}
                        {lead.email && (
                          <a href={`mailto:${lead.email}`}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 text-sm font-medium rounded-lg transition-colors">
                            <Mail size={13} />
                            {lead.email}
                          </a>
                        )}
                      </div>

                      {/* Details grid */}
                      <div className="grid sm:grid-cols-2 gap-3">
                        {lead.description && (
                          <div className="sm:col-span-2">
                            <p className="text-xs font-semibold text-gray-500 mb-1">What they described</p>
                            <p className="text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-2">{lead.description}</p>
                          </div>
                        )}
                        {lead.appt_slot ? (
                          <div className="sm:col-span-2">
                            <p className="text-xs font-semibold text-violet-600 mb-1">Confirmed Appointment</p>
                            <p className="text-sm font-semibold text-violet-700 bg-violet-50 rounded-lg px-3 py-2">
                              {lead.appt_day || new Date(lead.appt_slot).toLocaleString('en-US', {
                                weekday: 'long', month: 'long', day: 'numeric',
                                hour: 'numeric', minute: '2-digit', hour12: true,
                              })}
                              <span className="ml-2 text-xs font-normal text-violet-500">· Calendar invite sent</span>
                            </p>
                          </div>
                        ) : lead.appt_day ? (
                          <div>
                            <p className="text-xs font-semibold text-gray-500 mb-1">Preferred appointment</p>
                            <p className="text-sm text-gray-700">{lead.appt_day}{lead.appt_time ? ` · ${lead.appt_time}` : ''}</p>
                          </div>
                        ) : null}
                        {lead.appt_matter && (
                          <div>
                            <p className="text-xs font-semibold text-gray-500 mb-1">Appointment topic</p>
                            <p className="text-sm text-gray-700">{lead.appt_matter}</p>
                          </div>
                        )}
                        {lead.preferred_attorney && (
                          <div>
                            <p className="text-xs font-semibold text-gray-500 mb-1">Requested attorney</p>
                            <p className="text-sm text-gray-700">{lead.preferred_attorney}</p>
                          </div>
                        )}
                        {lead.score != null && (
                          <div>
                            <p className="text-xs font-semibold text-gray-500 mb-1">Lead score</p>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-100 rounded-full h-1.5">
                                <div className="h-1.5 rounded-full bg-violet-500" style={{ width: `${Math.min(lead.score, 100)}%` }} />
                              </div>
                              <span className="text-xs font-bold text-gray-600">{lead.score}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* ⚡ Reasoning Engine block */}
                      {(() => {
                        let r = null;
                        try { if (lead.reasoning_json) r = JSON.parse(lead.reasoning_json); } catch { /* ignore */ }
                        if (!r && !lead.reasoning_expl) return null;
                        const secondary = (() => { try { return JSON.parse(lead.secondary_issues || '[]'); } catch { return []; } })();
                        const missing   = (() => { try { return JSON.parse(lead.missing_info_json || '[]'); } catch { return []; } })();
                        const nextActions = r?.next_actions || [];
                        const retentionPct = lead.retention_prob ?? r?.retention_probability;
                        const conf = lead.reasoning_conf ?? r?.confidence;
                        return (
                          <div className="rounded-xl bg-violet-50 border border-violet-100 px-4 py-3 space-y-2">
                            <p className="text-xs font-bold text-violet-700 flex items-center gap-1.5">
                              <Zap size={11} />
                              AI Reasoning
                              {conf != null && (
                                <span className={`ml-auto text-[10px] px-1.5 py-0.5 rounded font-bold ${
                                  conf >= 90 ? 'bg-green-100 text-green-700' :
                                  conf >= 70 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-600'
                                }`}>{conf}% confident</span>
                              )}
                            </p>

                            {/* Explanation */}
                            {(r?.explanation || lead.reasoning_expl) && (
                              <p className="text-xs text-violet-900 leading-relaxed">{r?.explanation || lead.reasoning_expl}</p>
                            )}

                            {/* Primary + secondary */}
                            {(lead.primary_matter || r?.primary_matter) && (
                              <div className="flex items-start gap-2 flex-wrap">
                                <span className="text-[10px] font-semibold text-violet-500 uppercase tracking-wide mt-0.5 flex-shrink-0">Issues</span>
                                <span className="text-xs px-2 py-0.5 bg-violet-100 text-violet-800 rounded-full font-medium">
                                  {lead.primary_matter || r?.primary_matter}
                                </span>
                                {secondary.map((s, i) => (
                                  <span key={i} className="text-xs px-2 py-0.5 bg-violet-50 border border-violet-200 text-violet-700 rounded-full">{s}</span>
                                ))}
                              </div>
                            )}

                            {/* Retention probability bar */}
                            {retentionPct != null && (
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-[10px] font-semibold text-violet-500 uppercase tracking-wide">Retention probability</span>
                                  <span className={`text-xs font-bold ${
                                    retentionPct >= 75 ? 'text-green-600' :
                                    retentionPct >= 50 ? 'text-amber-600' : 'text-red-500'
                                  }`}>{retentionPct}%</span>
                                </div>
                                <div className="w-full bg-violet-100 rounded-full h-1.5">
                                  <div className={`h-1.5 rounded-full transition-all ${
                                    retentionPct >= 75 ? 'bg-green-500' :
                                    retentionPct >= 50 ? 'bg-amber-400' : 'bg-red-400'
                                  }`} style={{ width: `${retentionPct}%` }} />
                                </div>
                              </div>
                            )}

                            {/* Missing info */}
                            {missing.length > 0 && (
                              <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                                <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wide mb-1">Still need from caller</p>
                                <div className="flex flex-wrap gap-1">
                                  {missing.map((m, i) => (
                                    <span key={i} className="text-[11px] px-2 py-0.5 bg-amber-100 text-amber-800 rounded">{m}</span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Next actions */}
                            {nextActions.length > 0 && (
                              <div>
                                <p className="text-[10px] font-bold text-violet-500 uppercase tracking-wide mb-1">Next actions</p>
                                {nextActions.slice(0, 3).map((a, i) => (
                                  <p key={i} className="text-[11px] text-violet-800">{i+1}. {a}</p>
                                ))}
                              </div>
                            )}

                            {/* Conflict risk */}
                            {(r?.conflict_risk && r.conflict_risk !== 'none') && (
                              <div className="flex items-center gap-1.5 text-xs text-red-600 font-medium">
                                <AlertCircle size={11} />
                                Conflict risk: {r.conflict_notes || r.conflict_risk}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* ── Evidence Examination Panel ── */}
                      {(() => {
                        const lid = lead.id;
                        const items = evidenceItems[lid] || [];
                        const uploading = evidenceUploading[lid];
                        const dragging  = evidenceDragging[lid];
                        const STRENGTH_META = { strong: { color: '#15803d', bg: '#dcfce7', label: 'Strong' }, moderate: { color: '#92400e', bg: '#fef3c7', label: 'Moderate' }, weak: { color: '#991b1b', bg: '#fee2e2', label: 'Weak' } };

                        const handleDrop = async (e) => {
                          e.preventDefault();
                          setEvidenceDragging(prev => ({ ...prev, [lid]: false }));
                          const file = e.dataTransfer.files[0];
                          if (file) {
                            if (!evidenceItems[lid]) await fetchEvidenceForLead(lid);
                            analyzeEvidenceFile(lid, file);
                          }
                        };
                        const handleFile = (e) => {
                          const file = e.target.files[0];
                          if (file) analyzeEvidenceFile(lid, file);
                          e.target.value = '';
                        };

                        return (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
                              📸 Evidence Analysis
                            </p>
                            {/* Drop zone */}
                            <div
                              onDragOver={e => { e.preventDefault(); setEvidenceDragging(prev => ({ ...prev, [lid]: true })); }}
                              onDragLeave={() => setEvidenceDragging(prev => ({ ...prev, [lid]: false }))}
                              onDrop={handleDrop}
                              className={`relative flex flex-col items-center justify-center gap-1.5 border-2 border-dashed rounded-xl py-4 px-3 transition-colors text-center ${dragging ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-violet-300 hover:bg-violet-50/50'}`}>
                              {uploading ? (
                                <p className="text-xs text-violet-600 font-medium animate-pulse">Examining evidence…</p>
                              ) : (
                                <>
                                  <p className="text-xs font-medium text-gray-500">Drop a photo or video frame here</p>
                                  <label className="cursor-pointer text-xs text-violet-600 hover:text-violet-700 font-semibold underline underline-offset-2">
                                    or click to upload
                                    <input type="file" accept="image/*,video/*" className="hidden" onChange={handleFile} />
                                  </label>
                                  <p className="text-[10px] text-gray-400">JPEG, PNG, WEBP · MP4, MOV, AVI · up to 50 MB</p>
                                </>
                              )}
                            </div>
                            {/* Previous evidence for this lead */}
                            {items.length === 0 && !uploading && (
                              <button onClick={() => fetchEvidenceForLead(lid)}
                                className="text-[11px] text-gray-400 hover:text-violet-500 transition-colors">
                                Load prior evidence
                              </button>
                            )}
                            {items.map((ev, ei) => {
                              const a = ev.analysis || ev;
                              const found   = (() => { try { return JSON.parse(ev.found_json   || '[]'); } catch { return a.found   || []; } })();
                              const missing = (() => { try { return JSON.parse(ev.missing_json  || '[]'); } catch { return a.missing  || []; } })();
                              const flagged = (() => { try { return JSON.parse(ev.flagged_json  || '[]'); } catch { return a.flagged  || []; } })();
                              const quality = (() => { try { return JSON.parse(ev.quality_json  || '[]'); } catch { return a.quality_issues || []; } })();
                              const meta = STRENGTH_META[ev.strength || a.strength] || STRENGTH_META.moderate;
                              return (
                                <div key={ei} className="border border-gray-100 rounded-xl overflow-hidden">
                                  {/* Header row */}
                                  <div className="flex items-center justify-between gap-2 bg-gray-50 px-3 py-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="text-xs font-medium text-gray-700 truncate max-w-[160px]">{ev.original_name || 'Evidence'}</span>
                                      {(ev.scene_type || a.scene_type) && (
                                        <span className="text-[10px] px-2 py-0.5 bg-gray-200 text-gray-600 rounded-full capitalize">
                                          {(ev.scene_type || a.scene_type).replace(/_/g,' ')}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                      <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: meta.bg, color: meta.color }}>{meta.label}</span>
                                      <span className="text-[10px] text-gray-400">{(ev.confidence || a.confidence || 0)}% conf</span>
                                    </div>
                                  </div>
                                  {/* Body */}
                                  <div className="px-3 py-2.5 space-y-2">
                                    {(ev.summary || a.summary) && (
                                      <p className="text-xs text-gray-700 leading-relaxed">{ev.summary || a.summary}</p>
                                    )}
                                    {found.length > 0 && (
                                      <div>
                                        <p className="text-[10px] font-bold text-green-700 uppercase tracking-wide mb-1">Found</p>
                                        <ul className="space-y-0.5">
                                          {found.map((f, fi) => <li key={fi} className="text-[11px] text-gray-700 flex gap-1"><span className="text-green-500 flex-shrink-0">✓</span>{f}</li>)}
                                        </ul>
                                      </div>
                                    )}
                                    {missing.length > 0 && (
                                      <div>
                                        <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wide mb-1">Missing / Not Visible</p>
                                        <ul className="space-y-0.5">
                                          {missing.map((m, mi) => <li key={mi} className="text-[11px] text-amber-800 flex gap-1"><span className="flex-shrink-0">⚠</span>{m}</li>)}
                                        </ul>
                                      </div>
                                    )}
                                    {flagged.length > 0 && (
                                      <div>
                                        <p className="text-[10px] font-bold text-red-600 uppercase tracking-wide mb-1">Flagged for Attorney Review</p>
                                        <ul className="space-y-0.5">
                                          {flagged.map((f, fi) => <li key={fi} className="text-[11px] text-red-700 flex gap-1"><span className="flex-shrink-0">🚩</span>{f}</li>)}
                                        </ul>
                                      </div>
                                    )}
                                    {quality.length > 0 && (
                                      <div>
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1">Quality Issues</p>
                                        <ul className="space-y-0.5">
                                          {quality.map((q, qi) => <li key={qi} className="text-[11px] text-gray-500 flex gap-1"><span className="flex-shrink-0">·</span>{q}</li>)}
                                        </ul>
                                      </div>
                                    )}
                                    {(ev.identifiers || a.identifiers) && (ev.identifiers || a.identifiers) !== 'none visible' && (
                                      <p className="text-[11px] text-gray-600"><span className="font-semibold">Identifiers: </span>{ev.identifiers || a.identifiers}</p>
                                    )}
                                    {(ev.vehicles || a.vehicles) && (ev.vehicles || a.vehicles) !== 'none visible' && (
                                      <p className="text-[11px] text-gray-600"><span className="font-semibold">Vehicles: </span>{ev.vehicles || a.vehicles}</p>
                                    )}
                                    {(ev.persons || a.persons) && (ev.persons || a.persons) !== 'none visible' && (
                                      <p className="text-[11px] text-gray-600"><span className="font-semibold">Persons: </span>{ev.persons || a.persons}</p>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {/* Web inquiry link */}
                      {lead.source === 'web' && lead.client_token && (
                        <div>
                          <p className="text-xs font-semibold text-gray-500 mb-1">Web inquiry</p>
                          <a
                            href={`/intake/${lead.client_token}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 text-sm text-violet-600 hover:text-violet-700">
                            <Globe size={13} />
                            View intake form
                          </a>
                        </div>
                      )}

                      {/* ── Mine-tab: Status + Notes ── */}
                      {isMine && (
                        <div className="border-t border-gray-100 pt-3 space-y-3">
                          {/* Status chips */}
                          <div>
                            <p className="text-xs font-semibold text-gray-500 mb-2">My status</p>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { key: 'contacted',     label: 'Contacted',      active: 'bg-blue-100 text-blue-700 border-blue-300'    },
                                { key: 'qualified',     label: 'Qualified',      active: 'bg-green-100 text-green-700 border-green-300'  },
                                { key: 'not_interested',label: 'Not interested', active: 'bg-gray-200 text-gray-600 border-gray-300'    },
                                { key: 'booked',        label: 'Booked',         active: 'bg-violet-100 text-violet-700 border-violet-300'},
                                { key: 'closed',        label: 'Closed',         active: 'bg-gray-100 text-gray-500 border-gray-300'    },
                              ].map(s => {
                                const current = leadStatus[lead.lead_token] ?? lead.attorney_status;
                                const isActive = current === s.key;
                                return (
                                  <button key={s.key}
                                    disabled={leadSaving[lead.lead_token]}
                                    onClick={() => updateLead(lead.lead_token, { attorney_status: s.key })}
                                    className={`text-xs px-3 py-1 rounded-lg border font-medium transition-colors ${
                                      isActive ? s.active : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                                    } disabled:opacity-50`}>
                                    {s.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          {/* Notes */}
                          <div>
                            <p className="text-xs font-semibold text-gray-500 mb-1.5">My notes</p>
                            <textarea
                              rows={3}
                              value={leadNotes[lead.lead_token] ?? (lead.notes || '')}
                              onChange={e => {
                                setLeadNotes(p => ({ ...p, [lead.lead_token]: e.target.value }));
                                setLeadNotesDirty(p => ({ ...p, [lead.lead_token]: true }));
                              }}
                              placeholder="Add private notes about this lead…"
                              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-violet-300 bg-gray-50 placeholder-gray-300"
                            />
                            {leadNotesDirty[lead.lead_token] && (
                              <button
                                disabled={leadSaving[lead.lead_token]}
                                onClick={() => updateLead(lead.lead_token, { notes: leadNotes[lead.lead_token] })}
                                className="mt-1.5 flex items-center gap-1.5 text-xs px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg transition-colors disabled:opacity-50">
                                {leadSaving[lead.lead_token] ? <Loader size={11} className="animate-spin" /> : <Check size={11} />}
                                Save notes
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* ── Tags ── */}
                      {(() => {
                        const token   = lead.lead_token;
                        const current = leadTags[token] ?? (lead.tags || []);
                        const input   = tagInputs[token] || '';
                        return (
                          <div className="border-t border-gray-100 pt-3">
                            <p className="text-xs font-semibold text-gray-500 mb-1.5">Tags</p>
                            <div className="flex flex-wrap gap-1.5 items-center">
                              {current.map(t => (
                                <span key={t} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-violet-50 text-violet-700 border border-violet-200 rounded-full">
                                  {t}
                                  <button onClick={() => removeTag(token, current, t)}
                                    className="text-violet-400 hover:text-violet-700 leading-none ml-0.5">×</button>
                                </span>
                              ))}
                              <input
                                type="text"
                                value={input}
                                onChange={e => setTagInputs(p => ({ ...p, [token]: e.target.value }))}
                                onKeyDown={e => {
                                  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(token, current, input); }
                                }}
                                placeholder={current.length ? '+ tag' : 'Add tag…'}
                                className="text-xs border-none outline-none bg-transparent placeholder-gray-300 w-20 min-w-0"
                              />
                              {tagSaving[token] && <span className="text-xs text-gray-300">saving…</span>}
                            </div>
                          </div>
                        );
                      })()}

                      {/* ── Activity Timeline (always visible when expanded) ── */}
                      {(() => {
                        const TOKEN_META = {
                          created:       { icon: '🟢', label: 'Received',   color: 'text-green-600' },
                          status_change: { icon: '🔄', label: 'Status',     color: 'text-blue-600'  },
                          assignment:    { icon: '👤', label: 'Assigned',   color: 'text-violet-600'},
                          score:         { icon: '🎯', label: 'Scored',     color: 'text-amber-600' },
                          note:          { icon: '📝', label: 'Note',       color: 'text-gray-600'  },
                          outreach:      { icon: '📤', label: 'Outreach',   color: 'text-indigo-600'},
                          followup:      { icon: '🔔', label: 'Follow-up',  color: 'text-orange-600'},
                          conflict:      { icon: '⚠️', label: 'Conflict',   color: 'text-red-600'   },
                        };
                        const events = leadTimeline[lead.lead_token] || [];
                        const loading = timelineFetching[lead.lead_token];
                        return (
                          <div className="border-t border-gray-100 pt-3">
                            <p className="text-xs font-semibold text-gray-500 mb-2">Activity Timeline</p>
                            {loading && !events.length ? (
                              <div className="flex items-center gap-2 text-xs text-gray-400 py-2">
                                <Loader size={11} className="animate-spin" /> Loading…
                              </div>
                            ) : (
                              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {events.length === 0 && (
                                  <p className="text-xs text-gray-400 italic">No activity yet.</p>
                                )}
                                {events.map(ev => {
                                  const meta = TOKEN_META[ev.note_type] || { icon: '•', label: ev.note_type, color: 'text-gray-500' };
                                  const evDate = new Date(ev.created_at);
                                  return (
                                    <div key={ev.id} className="flex items-start gap-2 text-xs">
                                      <span className="flex-shrink-0 w-5 text-center mt-0.5">{meta.icon}</span>
                                      <div className="min-w-0 flex-1">
                                        <span className={`font-medium ${meta.color}`}>{meta.label}</span>
                                        {' · '}
                                        <span className="text-gray-700">{ev.body}</span>
                                        {ev.attorney_name && (
                                          <span className="text-gray-400"> — {ev.attorney_name}</span>
                                        )}
                                      </div>
                                      <span className="flex-shrink-0 text-gray-300 whitespace-nowrap">
                                        {evDate.toLocaleDateString()} {evDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            {/* Add note + visibility toggle per event */}
                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                              {/* Re-render events with visibility toggles for attorneys */}
                              {leadTimeline[lead.lead_token]?.filter(ev => ev.note_type === 'note').map(ev => (
                                <div key={`vis-${ev.id}`} className="flex items-center gap-1 mt-1">
                                  <button
                                    onClick={() => toggleActivityVisibility(ev.id, lead.lead_token, ev.client_visible)}
                                    className={`text-xs px-1.5 py-0.5 rounded font-medium border transition ${
                                      ev.client_visible
                                        ? 'bg-green-50 text-green-700 border-green-200'
                                        : 'bg-gray-50 text-gray-400 border-gray-200 hover:border-violet-200 hover:text-violet-600'
                                    }`}
                                    title={ev.client_visible ? 'Visible to client — click to hide' : 'Click to show to client'}>
                                    {ev.client_visible ? '👁 Client can see' : '🙈 Hidden from client'}
                                  </button>
                                  <span className="text-xs text-gray-400 truncate flex-1">{ev.body?.slice(0, 40)}</span>
                                </div>
                              ))}
                            </div>
                            {/* Add note */}
                            <div className="flex gap-2 mt-2">
                              <input
                                type="text"
                                value={timelineNoteText[lead.lead_token] || ''}
                                onChange={e => setTimelineNoteText(p => ({ ...p, [lead.lead_token]: e.target.value }))}
                                onKeyDown={e => { if (e.key === 'Enter') postLeadNote(lead.lead_token); }}
                                placeholder="Add a note…"
                                className="flex-1 text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-300 bg-gray-50 placeholder-gray-300"
                              />
                              <button
                                onClick={() => postLeadNote(lead.lead_token)}
                                disabled={!timelineNoteText[lead.lead_token]?.trim() || timelineNoteSaving[lead.lead_token]}
                                className="px-3 py-1.5 text-xs bg-violet-600 text-white font-semibold rounded-lg hover:bg-violet-700 disabled:opacity-40 transition-colors">
                                {timelineNoteSaving[lead.lead_token] ? '…' : 'Add'}
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* ── Portal Link (Feature 16) ── */}
                      {(() => {
                        const links = leadPortalLinks[lead.lead_token];
                        const creating = portalLinkCreating[lead.lead_token];
                        return (
                          <div className="border-t border-gray-100 pt-3">
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-xs font-semibold text-gray-500">Client Portal</p>
                              <button
                                onClick={async () => {
                                  if (!links) await fetchLeadPortalLinks(lead.lead_token);
                                  await createPortalLink(lead.lead_token);
                                }}
                                disabled={creating}
                                className="text-xs px-2.5 py-1 bg-violet-100 text-violet-700 font-semibold rounded-lg hover:bg-violet-200 disabled:opacity-40 transition">
                                {creating ? 'Creating…' : '🔗 Create & Copy Link'}
                              </button>
                            </div>
                            {links && links.length > 0 && (
                              <div className="space-y-1">
                                {links.slice(0, 3).map(l => (
                                  <div key={l.id} className={`flex items-center gap-2 text-xs ${l.revoked ? 'opacity-40' : ''}`}>
                                    <span className="flex-1 font-mono text-gray-500 truncate">
                                      /portal/{l.access_token?.slice(0, 12)}…
                                    </span>
                                    <span className="text-gray-400">{l.access_count || 0} views</span>
                                    {!l.revoked && (
                                      <>
                                        <button
                                          onClick={() => navigator.clipboard.writeText(`${window.location.origin}/portal/${l.access_token}`)}
                                          className="text-violet-600 hover:text-violet-800 font-medium">Copy</button>
                                        <button
                                          onClick={() => revokePortalLink(l.id, lead.lead_token)}
                                          className="text-red-400 hover:text-red-600">Revoke</button>
                                      </>
                                    )}
                                    {l.revoked && <span className="text-gray-300">Revoked</span>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {/* ── Custom Implementation Requests ── */}
        {tab === 'custom' && (() => {
          const CATEGORIES = [
            { value: 'general',     label: 'General' },
            { value: 'integration', label: 'Integration' },
            { value: 'automation',  label: 'Automation' },
            { value: 'routing',     label: 'Routing Logic' },
            { value: 'templates',   label: 'Email / SMS Templates' },
            { value: 'reporting',   label: 'Reporting & Analytics' },
            { value: 'workflow',    label: 'Workflow' },
          ];
          const STATUS_META = {
            pending:     { label: 'Pending',     bg: '#fef3c7', color: '#92400e' },
            in_progress: { label: 'In Progress', bg: '#dbeafe', color: '#1e40af' },
            completed:   { label: 'Completed',   bg: '#dcfce7', color: '#166534' },
          };
          const catLabel = v => CATEGORIES.find(c => c.value === v)?.label || v;
          return (
            <div className="space-y-6">
              {/* Header */}
              <div className="bg-gradient-to-r from-violet-600 to-violet-700 rounded-2xl p-6 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold mb-1">Custom Implementation Requests</h2>
                    <p className="text-violet-200 text-sm leading-relaxed max-w-xl">
                      Every IntakeAI model is custom-built for your firm. Tell us what you want added, changed, or automated — we build to spec within the same business day.
                    </p>
                  </div>
                  <div className="flex-shrink-0 bg-white/15 rounded-xl px-4 py-3 text-center">
                    <p className="text-2xl font-extrabold">24h</p>
                    <p className="text-violet-200 text-xs font-medium">turnaround</p>
                  </div>
                </div>
              </div>

              {/* New request form */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <p className="text-sm font-semibold text-gray-900 mb-4">Submit a New Request</p>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Category</label>
                    <select
                      value={newRequestCategory}
                      onChange={e => setNewRequestCategory(e.target.value)}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white">
                      {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Request</label>
                    <textarea
                      rows={5}
                      value={newRequestText}
                      onChange={e => setNewRequestText(e.target.value)}
                      placeholder="Describe what you'd like implemented. Be as specific as possible — the more detail you give us, the faster we can build it accurately."
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-violet-400 leading-relaxed"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    {requestSubmitMsg ? (
                      <p className={`text-sm font-medium ${requestSubmitMsg.startsWith('Request') ? 'text-green-600' : 'text-red-500'}`}>
                        {requestSubmitMsg}
                      </p>
                    ) : <span />}
                    <button
                      onClick={submitCustomRequest}
                      disabled={!newRequestText.trim() || requestSubmitting}
                      className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-semibold px-5 py-2 rounded-lg transition-colors">
                      {requestSubmitting ? 'Submitting…' : 'Submit Request'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Past requests */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <p className="text-sm font-semibold text-gray-900 mb-4">
                  Your Requests
                  <span className="ml-2 text-xs font-normal text-gray-400">{customRequests.length} total</span>
                </p>
                {!requestsFetched ? (
                  <p className="text-sm text-gray-400 text-center py-8">Loading…</p>
                ) : customRequests.length === 0 ? (
                  <div className="text-center py-12 text-gray-400">
                    <p className="text-4xl mb-3">💬</p>
                    <p className="text-sm font-medium">No requests yet</p>
                    <p className="text-xs mt-1">Use the form above to tell us what to build for your firm.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {customRequests.map(r => {
                      const meta = STATUS_META[r.status] || STATUS_META.pending;
                      return (
                        <div key={r.id} className="border border-gray-100 rounded-xl p-4">
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold"
                                style={{ background: meta.bg, color: meta.color }}>
                                {meta.label}
                              </span>
                              <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-gray-100 text-gray-600">
                                {catLabel(r.category)}
                              </span>
                              <span className="text-xs text-gray-400 font-mono">#{r.id}</span>
                            </div>
                            <span className="text-xs text-gray-400 flex-shrink-0">
                              {new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                          </div>
                          <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{r.request_text}</p>
                          {r.response_text && (
                            <div className="mt-3 bg-violet-50 border border-violet-100 rounded-lg p-3">
                              <p className="text-xs font-semibold text-violet-700 mb-1">IntakeAI Response</p>
                              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{r.response_text}</p>
                              {r.responded_at && (
                                <p className="text-xs text-gray-400 mt-1">
                                  {new Date(r.responded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ── Pro Bono Tracking ── */}
        {tab === 'probono' && (() => {
          const isAdmin = attorney?.is_firm_admin;
          const currentYearData = proBonoSummary.years?.find(y => y.tax_year === proBonoYear) || {};
          const totalHours = parseFloat(currentYearData.total_hours || 0);
          const totalValue = parseFloat(currentYearData.total_value || currentYearData.stated_value || 0);
          const caseCount  = parseInt(currentYearData.case_count || 0);
          const yearOptions = [];
          const currentYear = new Date().getFullYear();
          for (let y = currentYear; y >= currentYear - 5; y--) yearOptions.push(y);

          return (
            <div className="space-y-5 pb-8">
              {/* Header */}
              <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-2xl p-6 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold mb-1">Pro Bono Tracker</h2>
                    <p className="text-emerald-100 text-sm">Track pro bono cases and generate reports for tax deductions and bar compliance</p>
                  </div>
                  <button
                    onClick={() => window.open(`/api/attorney/pro-bono/export?year=${proBonoYear}${proBonoAtty ? `&attorney_token=${proBonoAtty}` : ''}`, '_blank')}
                    className="flex-shrink-0 flex items-center gap-2 bg-white text-emerald-700 font-bold text-sm px-4 py-2 rounded-xl hover:bg-emerald-50 transition-colors">
                    ⬇ Export CSV
                  </button>
                </div>
              </div>

              {/* Year + filter bar */}
              <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap items-end gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Tax Year</label>
                  <select value={proBonoYear}
                    onChange={e => {
                      const y = parseInt(e.target.value);
                      setProBonoYear(y);
                      setProBonoFetched(false);
                      fetchProBono(y, proBonoAtty);
                      fetchProBonoSummary(y, proBonoAtty);
                    }}
                    className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300">
                    {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                {isAdmin && (
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Attorney</label>
                    <select value={proBonoAtty}
                      onChange={e => {
                        setProBonoAtty(e.target.value);
                        fetchProBono(proBonoYear, e.target.value);
                        fetchProBonoSummary(proBonoYear, e.target.value);
                      }}
                      className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300">
                      <option value="">All attorneys</option>
                      {enterpriseAttorneys.map(a => <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>)}
                    </select>
                  </div>
                )}
                <div className="text-xs text-gray-400 self-end pb-2 ml-auto">
                  IRS Publication 561 · ABA Model Rule 6.1
                </div>
              </div>

              {/* Summary cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Pro Bono Cases', value: caseCount, color: 'bg-emerald-50 border-emerald-200 text-emerald-800', sub: `Tax Year ${proBonoYear}` },
                  { label: 'Hours Logged',   value: totalHours.toFixed(1) + 'h', color: 'bg-teal-50 border-teal-200 text-teal-800', sub: 'Time entries' },
                  { label: 'Service Value',  value: '$' + totalValue.toLocaleString('en-US', { minimumFractionDigits:0, maximumFractionDigits:0 }), color: 'bg-blue-50 border-blue-200 text-blue-800', sub: 'Deductible est.' },
                  { label: 'Practice Areas', value: parseInt(currentYearData.practice_areas || 0), color: 'bg-violet-50 border-violet-200 text-violet-800', sub: 'Case types' },
                ].map(card => (
                  <div key={card.label} className={`rounded-2xl border p-4 ${card.color}`}>
                    <p className="text-2xl font-bold font-variant-numeric-tabular">{card.value}</p>
                    <p className="text-xs font-bold mt-0.5">{card.label}</p>
                    <p className="text-[11px] opacity-70 mt-0.5">{card.sub}</p>
                  </div>
                ))}
              </div>

              {/* Year-over-year summary */}
              {proBonoSummary.years?.length > 1 && (
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-gray-100">
                    <p className="text-sm font-bold text-gray-900">Year-over-Year Summary</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 bg-gray-50">
                          {['Tax Year','Cases','Hours','Service Value','Practice Areas'].map(h => (
                            <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-2.5">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {proBonoSummary.years.map(y => (
                          <tr key={y.tax_year} className={`hover:bg-gray-50 transition-colors ${y.tax_year === proBonoYear ? 'bg-emerald-50' : ''}`}>
                            <td className="px-4 py-3 font-bold text-gray-900">{y.tax_year}</td>
                            <td className="px-4 py-3 text-gray-700">{y.case_count}</td>
                            <td className="px-4 py-3 text-gray-700">{parseFloat(y.total_hours||0).toFixed(1)}h</td>
                            <td className="px-4 py-3 font-semibold text-emerald-700">${parseFloat(y.total_value||y.stated_value||0).toLocaleString('en-US',{minimumFractionDigits:0})}</td>
                            <td className="px-4 py-3 text-gray-500">{y.practice_areas}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Case type + attorney breakdown */}
              <div className={`grid ${isAdmin && proBonoSummary.by_attorney?.length > 0 ? 'sm:grid-cols-2' : ''} gap-4`}>
                {/* By practice area */}
                {proBonoSummary.by_type?.length > 0 && (
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-gray-100">
                      <p className="text-sm font-bold text-gray-900">By Practice Area — {proBonoYear}</p>
                    </div>
                    <div className="divide-y divide-gray-50">
                      {proBonoSummary.by_type.map(t => (
                        <div key={t.case_type} className="flex items-center justify-between px-5 py-3">
                          <div>
                            <p className="text-sm font-semibold text-gray-900">{t.case_type}</p>
                            <p className="text-xs text-gray-400">{t.case_count} case{t.case_count !== 1 ? 's' : ''}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-emerald-700">${parseFloat(t.total_value||0).toLocaleString('en-US',{minimumFractionDigits:0})}</p>
                            <p className="text-xs text-gray-400">{parseFloat(t.total_hours||0).toFixed(1)}h</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* By attorney (admin only) */}
                {isAdmin && proBonoSummary.by_attorney?.length > 0 && (
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-gray-100">
                      <p className="text-sm font-bold text-gray-900">By Attorney — {proBonoYear}</p>
                    </div>
                    <div className="divide-y divide-gray-50">
                      {proBonoSummary.by_attorney.map(a => (
                        <div key={a.attorney_token} className="flex items-center justify-between px-5 py-3">
                          <p className="text-sm font-semibold text-gray-900">{a.attorney_name}</p>
                          <div className="text-right">
                            <p className="text-sm font-bold text-emerald-700">${parseFloat(a.total_value||0).toLocaleString('en-US',{minimumFractionDigits:0})}</p>
                            <p className="text-xs text-gray-400">{a.case_count} cases · {parseFloat(a.total_hours||0).toFixed(1)}h</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Pro bono leads list */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                  <div>
                    <p className="text-sm font-bold text-gray-900">Pro Bono Cases — {proBonoYear}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Default hourly rate for time entries: ${proBonoHourlyRate}/hr</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Rate:</span>
                    <input type="number" value={proBonoHourlyRate} min="0" step="25"
                      onChange={e => setProBonoHourlyRate(parseFloat(e.target.value)||0)}
                      className="w-20 border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-emerald-300" />
                    <button onClick={() => { setProBonoFetched(false); fetchProBono(); fetchProBonoSummary(); }}
                      disabled={proBonoLoading}
                      className="flex items-center gap-1.5 text-xs text-emerald-600 hover:text-emerald-800 font-semibold transition-colors disabled:opacity-50">
                      <RefreshCw size={12} className={proBonoLoading ? 'animate-spin' : ''} /> Refresh
                    </button>
                  </div>
                </div>

                {proBonoLoading && proBonoLeads.length === 0 ? (
                  <div className="flex justify-center py-12"><Loader size={20} className="animate-spin text-emerald-400" /></div>
                ) : proBonoLeads.length === 0 ? (
                  <div className="flex flex-col items-center py-12 gap-2">
                    <span className="text-4xl">⚖️</span>
                    <p className="text-sm text-gray-600 font-semibold">No pro bono cases in {proBonoYear}</p>
                    <p className="text-xs text-gray-400 text-center max-w-xs">
                      Mark a case as pro bono from the lead detail view. It will appear here for hour tracking and tax reporting.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {proBonoLeads.map(lead => {
                      const entries = proBonoTimeEntries[lead.lead_token];
                      const isLoggingTime = proBonoTimeForm === lead.lead_token;
                      return (
                        <div key={lead.lead_token} className="p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="text-[11px] bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded-full">PRO BONO</span>
                                <p className="text-sm font-bold text-gray-900">{lead.name || 'Unknown client'}</p>
                                <span className="text-[11px] text-gray-400">{lead.case_type || 'Unknown type'}</span>
                              </div>
                              <p className="text-xs text-gray-400">{lead.office_name || ''}{lead.attorney_name ? ` · ${lead.attorney_name}` : ''} · {lead.created_at ? new Date(lead.created_at).toLocaleDateString() : ''}</p>
                              {lead.pro_bono_notes && <p className="text-xs text-gray-500 italic mt-1">{lead.pro_bono_notes}</p>}
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="text-sm font-bold text-emerald-700">${parseFloat(lead.logged_value||0).toLocaleString('en-US',{minimumFractionDigits:0})}</p>
                              <p className="text-xs text-gray-400">{parseFloat(lead.logged_hours||0).toFixed(1)}h logged</p>
                            </div>
                          </div>

                          {/* Time entry controls */}
                          <div className="flex items-center gap-2 mt-3">
                            <button
                              onClick={() => {
                                if (isLoggingTime) { setProBonoTimeForm(null); return; }
                                setProBonoTimeForm(lead.lead_token);
                                setProBonoTimeDraft({ hours:'', hourly_rate: proBonoHourlyRate, work_date: new Date().toISOString().slice(0,10), description:'' });
                                loadProBonoTimeEntries(lead.lead_token);
                              }}
                              className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 border border-emerald-200 hover:border-emerald-400 px-3 py-1.5 rounded-lg transition-colors">
                              {isLoggingTime ? '✕ Cancel' : '+ Log Hours'}
                            </button>
                            {!entries && (
                              <button onClick={() => loadProBonoTimeEntries(lead.lead_token)}
                                className="text-xs text-gray-400 hover:text-gray-600 font-semibold transition-colors">
                                View entries
                              </button>
                            )}
                          </div>

                          {/* Log hours form */}
                          {isLoggingTime && (
                            <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl p-4 space-y-3">
                              <p className="text-xs font-bold text-emerald-800">Log Time Entry</p>
                              <div className="grid grid-cols-3 gap-3">
                                <div>
                                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">Hours</label>
                                  <input type="number" min="0.25" step="0.25" value={proBonoTimeDraft.hours}
                                    onChange={e => setProBonoTimeDraft(p => ({ ...p, hours: e.target.value }))}
                                    placeholder="0.00"
                                    className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300" />
                                </div>
                                <div>
                                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">Rate ($/hr)</label>
                                  <input type="number" min="0" step="25" value={proBonoTimeDraft.hourly_rate}
                                    onChange={e => setProBonoTimeDraft(p => ({ ...p, hourly_rate: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300" />
                                </div>
                                <div>
                                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">Date</label>
                                  <input type="date" value={proBonoTimeDraft.work_date}
                                    onChange={e => setProBonoTimeDraft(p => ({ ...p, work_date: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300" />
                                </div>
                              </div>
                              <div>
                                <label className="text-[11px] font-semibold text-gray-500 block mb-1">Description</label>
                                <input type="text" value={proBonoTimeDraft.description}
                                  onChange={e => setProBonoTimeDraft(p => ({ ...p, description: e.target.value }))}
                                  placeholder="e.g. Initial consultation, court prep, document review"
                                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300" />
                              </div>
                              <div className="flex items-center justify-between">
                                {proBonoTimeDraft.hours && proBonoTimeDraft.hourly_rate && (
                                  <p className="text-xs text-emerald-700 font-semibold">
                                    = ${(parseFloat(proBonoTimeDraft.hours||0) * parseFloat(proBonoTimeDraft.hourly_rate||0)).toFixed(2)} service value
                                  </p>
                                )}
                                <button onClick={logProBonoTime} disabled={proBonoTimeSaving || !proBonoTimeDraft.hours}
                                  className="ml-auto bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded-lg transition-colors">
                                  {proBonoTimeSaving ? 'Saving…' : 'Save Entry'}
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Time entries list */}
                          {entries && entries.length > 0 && (
                            <div className="mt-3 rounded-xl border border-gray-100 overflow-hidden">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-gray-50 border-b border-gray-100">
                                    {['Date','Attorney','Hours','Rate','Value','Description',''].map(h => (
                                      <th key={h} className="text-left font-semibold text-gray-400 uppercase tracking-wide px-3 py-2">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                  {entries.map(e => (
                                    <tr key={e.id} className="hover:bg-gray-50">
                                      <td className="px-3 py-2 text-gray-500">{e.work_date ? new Date(e.work_date).toLocaleDateString() : '—'}</td>
                                      <td className="px-3 py-2 text-gray-700 font-semibold">{e.attorney_name || '—'}</td>
                                      <td className="px-3 py-2 font-bold text-gray-900">{e.hours}h</td>
                                      <td className="px-3 py-2 text-gray-400">${e.hourly_rate}/hr</td>
                                      <td className="px-3 py-2 font-semibold text-emerald-700">${parseFloat(e.computed_value||0).toFixed(2)}</td>
                                      <td className="px-3 py-2 text-gray-400 max-w-[160px] truncate">{e.description||'—'}</td>
                                      <td className="px-3 py-2">
                                        <button onClick={() => { if (window.confirm('Delete this time entry?')) deleteProBonoTimeEntry(e.id, lead.lead_token); }}
                                          className="text-red-400 hover:text-red-600 text-[11px] font-semibold">×</button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                          {entries && entries.length === 0 && (
                            <p className="text-xs text-gray-300 mt-2 ml-1">No time entries yet for this matter.</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tax guidance notice */}
              <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
                <p className="text-xs font-bold text-amber-800 mb-1">Tax Guidance Reminder</p>
                <p className="text-xs text-amber-600 leading-relaxed">
                  Law firms generally cannot deduct the dollar value of pro bono legal services on federal income taxes (IRC § 162). However, <strong>out-of-pocket expenses</strong> incurred on behalf of pro bono clients (filing fees, travel, postage) may be deductible. State bars may also have separate reporting requirements for pro bono hours. Consult your tax advisor for guidance specific to your firm structure.
                </p>
              </div>
            </div>
          );
        })()}

        {/* ── Enterprise Multi-Office ── */}
        {tab === 'enterprise' && (() => {
          const US_STATES = [
            ['AL','Alabama'],['AK','Alaska'],['AZ','Arizona'],['AR','Arkansas'],['CA','California'],
            ['CO','Colorado'],['CT','Connecticut'],['DE','Delaware'],['FL','Florida'],['GA','Georgia'],
            ['HI','Hawaii'],['ID','Idaho'],['IL','Illinois'],['IN','Indiana'],['IA','Iowa'],
            ['KS','Kansas'],['KY','Kentucky'],['LA','Louisiana'],['ME','Maine'],['MD','Maryland'],
            ['MA','Massachusetts'],['MI','Michigan'],['MN','Minnesota'],['MS','Mississippi'],['MO','Missouri'],
            ['MT','Montana'],['NE','Nebraska'],['NV','Nevada'],['NH','New Hampshire'],['NJ','New Jersey'],
            ['NM','New Mexico'],['NY','New York'],['NC','North Carolina'],['ND','North Dakota'],['OH','Ohio'],
            ['OK','Oklahoma'],['OR','Oregon'],['PA','Pennsylvania'],['RI','Rhode Island'],['SC','South Carolina'],
            ['SD','South Dakota'],['TN','Tennessee'],['TX','Texas'],['UT','Utah'],['VT','Vermont'],
            ['VA','Virginia'],['WA','Washington'],['WV','West Virginia'],['WI','Wisconsin'],['WY','Wyoming'],
            ['DC','Washington D.C.'],
          ];
          const TZ_OPTIONS = [
            'America/New_York','America/Chicago','America/Denver','America/Los_Angeles',
            'America/Anchorage','Pacific/Honolulu',
          ];
          const tzLabel = tz => ({
            'America/New_York':'Eastern','America/Chicago':'Central',
            'America/Denver':'Mountain','America/Los_Angeles':'Pacific',
            'America/Anchorage':'Alaska','Pacific/Honolulu':'Hawaii',
          }[tz] || tz);

          const ov = enterpriseOverview || {};
          const statesArr = ov.states || [];

          const openCreate = () => {
            setOfficeModalMode('create');
            setOfficeModalData({ name:'', state:'', state_code:'', city:'', address:'', phone_number:'', timezone:'America/New_York', overflow_office_id:'', overflow_after_hours:true });
            setOfficeEditId(null);
            setOfficeModalOpen(true);
          };
          const openEdit = (office) => {
            setOfficeModalMode('edit');
            setOfficeModalData({
              name: office.name || '', state: office.state || '', state_code: office.state_code || '',
              city: office.city || '', address: office.address || '',
              phone_number: office.phone_number || '', timezone: office.timezone || 'America/New_York',
              overflow_office_id: office.overflow_office_id ? String(office.overflow_office_id) : '',
              overflow_after_hours: office.overflow_after_hours !== false,
            });
            setOfficeEditId(office.id);
            setOfficeModalOpen(true);
          };

          const totalBreached = slaStats.reduce((s, o) => s + parseInt(o.escalated || 0, 10), 0);
          const totalPending  = slaStats.reduce((s, o) => s + parseInt(o.pending_contact || 0, 10), 0);

          return (
            <div className="space-y-6">
              {/* Sub-navigation */}
              <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-max">
                {[
                  { id: 'offices',   label: '🏢 Offices' },
                  { id: 'sla',       label: `⏱ SLA${totalBreached > 0 ? ` (${totalBreached})` : ''}` },
                  { id: 'attorneys', label: '👥 Attorneys' },
                  { id: 'leads',     label: `📋 Lead Board${allLeadsTotal > 0 && enterpriseView === 'leads' ? ` (${allLeadsTotal})` : ''}` },
                  { id: 'report',      label: '📊 Report' },
                  { id: 'performance', label: '🏆 Performance' },
                  { id: 'escalation', label: `⚡ Escalation${escalationStale.length > 0 ? ` (${escalationStale.length})` : ''}` },
                  { id: 'scripts',       label: '📝 Intake Scripts' },
                  { id: 'distribution',  label: `🔄 Distribution${distRules.filter(r=>r.active).length > 0 ? ` (${distRules.filter(r=>r.active).length})` : ''}` },
                  { id: 'conflicts',     label: `⚖️ Conflicts${conflictHits.length > 0 ? ` (${conflictHits.length})` : ''}` },
                  { id: 'availability', label: '🗓 Availability' },
                  { id: 'followups',   label: `📬 Follow-ups${myFollowupTasks.length > 0 ? ` (${myFollowupTasks.length})` : ''}` },
                  { id: 'scoring',     label: `🎯 AI Scoring${scoreDistrib ? ` (${scoreDistrib.total})` : ''}` },
                  { id: 'duplicates',  label: `🔁 Duplicates${dupeStats?.pending > 0 ? ` (${dupeStats.pending})` : ''}` },
                  { id: 'broadcasts',  label: `📢 Broadcasts${broadcastUnread > 0 ? ` (${broadcastUnread})` : ''}` },
                  { id: 'analytics',     label: '📊 Source ROI' },
                  { id: 'doctemplates',  label: '📄 Doc Templates' },
                  { id: 'activityfeed',  label: `🕐 Activity Feed${activityFeedTotal > 0 ? ` (${activityFeedTotal})` : ''}` },
                  { id: 'workflows',     label: `⚡ Workflows${workflowRules.length > 0 ? ` (${workflowRules.length})` : ''}` },
                  { id: 'scorecards',    label: '📋 Scorecards' },
                  { id: 'tags',          label: `🏷️ Tags${tagStats.length > 0 ? ` (${tagStats.length})` : ''}` },
                  { id: 'formbuilder',   label: `📝 Intake Forms${forms.length > 0 ? ` (${forms.length})` : ''}` },
                  { id: 'portal',        label: `🔗 Client Portal${portalLinksTotal > 0 ? ` (${portalLinksTotal})` : ''}` },
                  { id: 'import',        label: `📥 Import${importJobs.filter(j=>j.status==='running').length > 0 ? ' ⏳' : ''}` },
                  { id: 'reports',       label: '📊 Reports' },
                  { id: 'outreach',      label: `📨 Outreach${outreachTotal > 0 ? ` (${outreachTotal})` : ''}` },
                  { id: 'scheduler',     label: `📅 Appointments${apptTotal > 0 ? ` (${apptTotal})` : ''}` },
                  ...(attorney?.is_firm_admin ? [{ id: 'roles', label: `🔑 Roles${roles.length > 0 ? ` (${roles.length})` : ''}` }] : []),
                  { id: 'referrals',     label: `🤝 Referrals${referralTotal > 0 ? ` (${referralTotal})` : ''}` },
                  { id: 'documents',     label: `📎 Documents${docsTotal > 0 ? ` (${docsTotal})` : ''}` },
                  { id: 'webhooks',      label: `🔌 Webhooks${webhooks.filter(w=>w.active).length > 0 ? ` (${webhooks.filter(w=>w.active).length})` : ''}` },
                  ...(attorney?.is_firm_admin ? [
                    { id: 'audit',    label: `📋 Audit Log${auditLogTotal > 0 && enterpriseView === 'audit' ? ` (${auditLogTotal})` : ''}` },
                    { id: 'security', label: `🛡 Security${secEventsTotal > 0 && enterpriseView === 'security' ? ` (${secEventsTotal})` : ''}` },
                  ] : []),
                ].map(v => (
                  <button key={v.id} onClick={() => {
                    setEnterpriseView(v.id);
                    if (v.id === 'leads'    && allLeads.length === 0)  fetchAllLeads();
                    if (v.id === 'performance' && !perfFetched)              fetchPerformance();
                    if (v.id === 'escalation'   && !escalationFetched)       fetchEscalation();
                    if (v.id === 'scripts'      && !intakeScriptsFetched)    fetchIntakeScripts();
                    if (v.id === 'distribution' && !distFetched)             fetchDistribution();
                    if (v.id === 'conflicts'     && !conflictHitsFetched)    { fetchConflictHits(); fetchConflictParties(); }
                    if (v.id === 'availability' && !availFetched)            { fetchMyAvailability(); if (attorney?.is_firm_admin) fetchAvailFleet(); }
                    if (v.id === 'followups'   && !followupTasksFetched)     { fetchMyFollowupTasks(); if (attorney?.is_firm_admin) fetchFollowupSequences(); }
                    if (v.id === 'scoring'     && !scoresFetched)            fetchLeadScores();
                    if (v.id === 'duplicates'  && !dupeFetched)              fetchDuplicates();
                    if (v.id === 'broadcasts'  && !broadcastsFetched)        fetchBroadcasts();
                    if (v.id === 'analytics'   && !analyticsFetched)         fetchAnalytics();
                    if (v.id === 'doctemplates' && !docTemplatesFetched)     fetchDocTemplates();
                    if (v.id === 'activityfeed' && !activityFeedFetched)     fetchActivityFeed();
                    if (v.id === 'workflows'    && !workflowFetched)          fetchWorkflowRules();
                    if (v.id === 'scorecards'   && !scorecardsFetched)        fetchScorecards();
                    if (v.id === 'tags'         && !tagStatsFetched)          fetchTagStats();
                    if (v.id === 'formbuilder'  && !formsFetched)             fetchForms();
                    if (v.id === 'portal'       && !portalLinksFetched)       fetchPortalLinks();
                    if (v.id === 'import'       && !importJobsFetched)         fetchImportJobs();
                    if (v.id === 'reports'      && !reportsFetched)            fetchReports();
                    if (v.id === 'outreach'     && !outreachFetched)  { fetchOutreachMsgs(); fetchOutreachTemplates(); }
                    if (v.id === 'scheduler'    && !apptFetched)              fetchAppointments();
                    if (v.id === 'roles'        && !rolesFetched)  { fetchRoles(); fetchRoleAttnys(); }
                    if (v.id === 'referrals'    && !referralFetched)          fetchReferrals();
                    if (v.id === 'documents'    && !docsFetched)               fetchDocs();
                    if (v.id === 'webhooks'     && !webhooksFetched)           fetchWebhooks();
                    if (v.id === 'audit'       && !auditLogFetched)    fetchAuditLog(true);
                    if (v.id === 'security'    && !secEventsFetched)   fetchSecEvents();
                  }}
                    className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                      enterpriseView === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                    }`}>
                    {v.label}
                  </button>
                ))}
              </div>

              {/* Overview bar */}
              <div className="bg-gradient-to-r from-violet-600 to-violet-800 rounded-2xl p-6 text-white">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-xl font-bold mb-1">Enterprise Command Center</h2>
                    <p className="text-violet-200 text-sm">Multi-office management, state routing &amp; attorney assignment</p>
                  </div>
                  <button onClick={openCreate}
                    className="flex-shrink-0 flex items-center gap-2 bg-white text-violet-700 font-bold text-sm px-4 py-2 rounded-xl hover:bg-violet-50 transition-colors">
                    <Plus size={15} /> Add Office
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Offices', value: ov.offices ?? enterpriseOffices.length },
                    { label: 'Attorneys', value: ov.attorneys ?? '—' },
                    { label: 'Leads (30d)', value: ov.leads_30d ?? '—' },
                    { label: 'States', value: statesArr.length || '—' },
                  ].map(({ label, value }) => (
                    <div key={label} className="bg-white/15 rounded-xl p-3 text-center">
                      <p className="text-2xl font-extrabold">{value}</p>
                      <p className="text-violet-200 text-xs font-medium mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
                {statesArr.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {statesArr.map(s => (
                      <span key={s} className="text-xs bg-white/20 text-white px-2 py-0.5 rounded-full font-medium">{s}</span>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Offices view ── */}
              {enterpriseView === 'offices' && enterpriseLoading && !enterpriseFetched ? (
                <div className="text-center py-16 text-gray-400">
                  <Loader size={28} className="mx-auto animate-spin mb-3" />
                  <p className="text-sm">Loading offices…</p>
                </div>
              ) : enterpriseOffices.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-gray-200">
                  <Building2 size={40} className="mx-auto text-gray-200 mb-4" />
                  <p className="text-gray-500 font-semibold mb-1">No offices yet</p>
                  <p className="text-gray-400 text-sm mb-5">Add your first office to enable state-based call routing.</p>
                  <button onClick={openCreate}
                    className="inline-flex items-center gap-2 bg-violet-600 text-white font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-violet-700 transition-colors">
                    <Plus size={15} /> Add First Office
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {enterpriseOffices.map(office => (
                    <div key={office.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <p className="font-bold text-gray-900">{office.name}</p>
                          <p className="text-sm text-gray-500">
                            {[office.city, office.state].filter(Boolean).join(', ')}
                            {office.state_code && <span className="ml-2 text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full font-semibold">{office.state_code}</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button onClick={() => openEdit(office)}
                            className="text-xs text-gray-400 hover:text-violet-600 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-violet-300 transition-colors">
                            Edit
                          </button>
                          {officeDeleteConfirm === office.id ? (
                            <div className="flex items-center gap-1">
                              <button onClick={() => deleteOffice(office.id)}
                                className="text-xs text-white bg-red-500 hover:bg-red-600 px-2.5 py-1.5 rounded-lg transition-colors">
                                Confirm
                              </button>
                              <button onClick={() => setOfficeDeleteConfirm(null)}
                                className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1.5 rounded-lg transition-colors">
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button onClick={() => setOfficeDeleteConfirm(office.id)}
                              className="text-xs text-gray-400 hover:text-red-500 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-red-200 transition-colors">
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mb-3 text-center">
                        <div className="bg-gray-50 rounded-xl py-2">
                          <p className="text-lg font-bold text-gray-900">{office.attorney_count ?? 0}</p>
                          <p className="text-xs text-gray-400">Attorneys</p>
                        </div>
                        <div className="bg-gray-50 rounded-xl py-2">
                          <p className="text-lg font-bold text-gray-900">{office.leads_30d ?? '—'}</p>
                          <p className="text-xs text-gray-400">Leads 30d</p>
                        </div>
                        <div className="bg-gray-50 rounded-xl py-2">
                          <p className="text-sm font-semibold text-gray-700">{tzLabel(office.timezone)}</p>
                          <p className="text-xs text-gray-400">Timezone</p>
                        </div>
                      </div>

                      {office.address && (
                        <div className="flex items-start gap-1.5 text-xs text-gray-400 mb-2">
                          <MapPin size={11} className="mt-0.5 flex-shrink-0" />
                          <span>{office.address}</span>
                        </div>
                      )}
                      {office.phone_number && (
                        <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-3">
                          <Phone size={11} className="flex-shrink-0" />
                          <span>{office.phone_number}</span>
                        </div>
                      )}
                      {/* Office-specific Twilio webhook URL */}
                      {(() => {
                        const officeWebhook = `https://www.myintakeai.com/api/phone/inbound?token=${attorney?.client_token || ''}&office=${office.id}`;
                        const copyKey = `webhook-${office.id}`;
                        return (
                          <div className="mt-2 bg-violet-50 border border-violet-100 rounded-xl p-3">
                            <p className="text-xs font-semibold text-violet-700 mb-1.5">Office Webhook URL</p>
                            <p className="text-xs text-gray-400 mb-2 leading-relaxed">Paste into this office's Twilio number Voice webhook — calls will route only to this office's attorneys.</p>
                            <div className="flex items-center gap-2">
                              <code className="flex-1 text-[10px] text-violet-800 break-all leading-relaxed bg-white border border-violet-100 rounded-lg px-2 py-1.5">{officeWebhook}</code>
                              <button
                                onClick={() => { navigator.clipboard.writeText(officeWebhook).catch(()=>{}); }}
                                className="flex-shrink-0 flex items-center gap-1 text-xs px-2.5 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors">
                                <Copy size={10} /> Copy
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                      {/* Overflow indicator */}
                      {office.overflow_office_id && (() => {
                        const ovOffice = enterpriseOffices.find(o => String(o.id) === String(office.overflow_office_id));
                        return ovOffice ? (
                          <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                            <ArrowRight size={11} className="flex-shrink-0" />
                            <span>Overflows to <strong>{ovOffice.name}</strong>{ovOffice.state_code ? ` (${ovOffice.state_code})` : ''} when no attorneys available</span>
                          </div>
                        ) : null;
                      })()}
                    </div>
                  ))}
                </div>
              )}

              {/* ── Quick attorney count hint in offices view ── */}
              {enterpriseView === 'offices' && enterpriseFetched && enterpriseAttorneys.length > 0 && (
                <div className="flex items-center justify-between px-1">
                  <p className="text-xs text-gray-400">{enterpriseAttorneys.length} attorney{enterpriseAttorneys.length !== 1 ? 's' : ''} — assign them to offices in the Attorneys tab</p>
                  <button onClick={() => setEnterpriseView('attorneys')}
                    className="text-xs text-violet-600 hover:text-violet-800 font-semibold flex items-center gap-1 transition-colors">
                    Manage assignments <ChevronRight size={11} />
                  </button>
                </div>
              )}

              {/* Office breakdown from overview (offices view only) */}
              {enterpriseView === 'offices' && ov.breakdown && ov.breakdown.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                  <p className="text-sm font-bold text-gray-900 mb-4">Office Performance (30 days)</p>
                  <div className="space-y-2">
                    {ov.breakdown.map(row => (
                      <div key={row.id || row.name} className="flex items-center gap-3 py-2 px-3 rounded-xl bg-gray-50">
                        <Building2 size={14} className="text-violet-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800">{row.name}</p>
                          {row.state_code && <p className="text-xs text-gray-400">{row.state_code}</p>}
                        </div>
                        <div className="flex items-center gap-4 text-right flex-shrink-0">
                          <div>
                            <p className="text-sm font-bold text-gray-900">{row.attorneys ?? 0}</p>
                            <p className="text-xs text-gray-400">Attorneys</p>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-gray-900">{row.leads_30d ?? 0}</p>
                            <p className="text-xs text-gray-400">Leads</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── SLA view ── */}
              {enterpriseView === 'sla' && (
                <div className="space-y-4">
                  {/* At-risk alert banner */}
                  {slaAtRisk.length > 0 && (
                    <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-amber-600 font-bold text-sm">⚠ {slaAtRisk.length} lead{slaAtRisk.length > 1 ? 's' : ''} approaching SLA breach</span>
                        <span className="text-xs text-amber-500">— contact now to avoid escalation</span>
                      </div>
                      <div className="space-y-1.5">
                        {slaAtRisk.map((lead, i) => {
                          const minsLeft = Math.round((parseFloat(lead.hours_remaining) || 0) * 60);
                          const urgent   = minsLeft <= 30;
                          return (
                            <div key={i} className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 ${urgent ? 'bg-red-100' : 'bg-amber-100'}`}>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={`text-xs font-bold ${urgent ? 'text-red-600' : 'text-amber-700'}`}>
                                  {minsLeft <= 0 ? 'OVERDUE' : `${minsLeft}m left`}
                                </span>
                                <span className="text-xs text-gray-700 truncate">{lead.caller_name || 'Unknown'}</span>
                                {lead.case_type && <span className="text-[10px] bg-white/70 text-gray-500 px-1.5 py-0.5 rounded-full capitalize hidden sm:inline">{lead.case_type}</span>}
                              </div>
                              <span className="text-[10px] text-gray-500 flex-shrink-0">{lead.office_name || 'No office'} · {lead.sla_hours}h SLA</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Summary row */}
                  <div className="grid grid-cols-4 gap-3">
                    {[
                      { label: 'Offices tracked',        value: slaStats.length,   color: 'text-gray-900' },
                      { label: 'SLA breaches (30d)',      value: totalBreached,      color: totalBreached > 0 ? 'text-red-600' : 'text-gray-900' },
                      { label: 'Awaiting contact (7d)',   value: totalPending,       color: totalPending > 0 ? 'text-orange-500' : 'text-gray-900' },
                      { label: 'At risk now',             value: slaAtRisk.length,   color: slaAtRisk.length > 0 ? 'text-amber-600' : 'text-gray-900' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="bg-white rounded-2xl border border-gray-200 p-4 text-center">
                        <p className={`text-2xl font-extrabold ${color}`}>{value}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Per-office SLA cards */}
                  {!slaFetched ? (
                    <div className="text-center py-12 text-gray-400"><Loader size={24} className="animate-spin mx-auto mb-2" /><p className="text-sm">Loading SLA data…</p></div>
                  ) : slaStats.length === 0 ? (
                    <div className="text-center py-12 bg-white rounded-2xl border border-gray-200 text-gray-400">
                      <p className="text-4xl mb-3">⏱</p>
                      <p className="text-sm font-medium">No offices with SLA tracking yet.</p>
                      <p className="text-xs mt-1">Add offices first, then configure SLA windows here.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {slaStats.map(office => {
                        const total      = parseInt(office.total_leads || 0, 10);
                        const withinSla  = parseInt(office.within_sla  || 0, 10);
                        const escalated  = parseInt(office.escalated    || 0, 10);
                        const pending    = parseInt(office.pending_contact || 0, 10);
                        const compliance = total > 0 ? Math.round((withinSla / total) * 100) : null;
                        const avgHrs     = office.avg_response_hours != null ? parseFloat(office.avg_response_hours) : null;
                        const isEditing  = slaEditing === office.id;
                        const showBreached = slaBreachedOffice === office.id;
                        return (
                          <div key={office.id} className={`bg-white rounded-2xl border p-5 ${escalated > 0 ? 'border-red-200' : 'border-gray-200'}`}>
                            <div className="flex items-start justify-between gap-3 mb-4">
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-bold text-gray-900">{office.name}</p>
                                  {office.state_code && <span className="text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full font-semibold">{office.state_code}</span>}
                                  {escalated > 0 && (
                                    <button onClick={() => fetchSlaBreached(office.id)}
                                      className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-semibold hover:bg-red-200 transition-colors">
                                      {escalated} escalated {showBreached ? '▲' : '▼'}
                                    </button>
                                  )}
                                  {pending > 0 && escalated === 0 && <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-semibold">{pending} pending</span>}
                                </div>
                                <p className="text-xs text-gray-400 mt-0.5">SLA: {office.sla_hours || 4}h response window</p>
                              </div>
                              <button onClick={() => {
                                setSlaForm({ sla_hours: office.sla_hours || 4, escalation_email: office.escalation_email || '' });
                                setSlaEditing(isEditing ? null : office.id);
                              }}
                                className="text-xs text-gray-400 hover:text-violet-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-violet-300 transition-colors flex-shrink-0">
                                {isEditing ? 'Cancel' : 'Configure'}
                              </button>
                            </div>

                            {/* Stats row */}
                            <div className="grid grid-cols-5 gap-2 mb-3">
                              {[
                                { label: 'Total (30d)',  value: total },
                                { label: 'Within SLA',   value: withinSla,  good: true },
                                { label: 'Escalated',    value: escalated,  bad: escalated > 0 },
                                { label: 'Pending',      value: pending,    warn: pending > 0 },
                                { label: 'Avg response', value: avgHrs != null ? `${avgHrs}h` : '—', neutral: true },
                              ].map(({ label, value, good, bad, warn, neutral }) => (
                                <div key={label} className={`rounded-xl p-2.5 text-center ${bad ? 'bg-red-50' : warn ? 'bg-orange-50' : good ? 'bg-green-50' : 'bg-gray-50'}`}>
                                  <p className={`text-lg font-bold ${bad ? 'text-red-600' : warn ? 'text-orange-500' : good ? 'text-green-600' : 'text-gray-900'}`}>{value}</p>
                                  <p className="text-[10px] text-gray-400 leading-tight">{label}</p>
                                </div>
                              ))}
                            </div>

                            {/* SLA compliance bar */}
                            {compliance !== null && (
                              <div className="mb-3">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs text-gray-400">SLA compliance</span>
                                  <span className={`text-xs font-bold ${compliance >= 90 ? 'text-green-600' : compliance >= 70 ? 'text-orange-500' : 'text-red-500'}`}>{compliance}%</span>
                                </div>
                                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full transition-all ${compliance >= 90 ? 'bg-green-500' : compliance >= 70 ? 'bg-orange-400' : 'bg-red-500'}`}
                                    style={{ width: `${compliance}%` }} />
                                </div>
                              </div>
                            )}

                            {/* Breached leads drill-down */}
                            {showBreached && (
                              <div className="border-t border-red-100 pt-3 mt-1">
                                {slaBreachedLoading ? (
                                  <div className="flex items-center gap-2 py-2 text-gray-400 text-xs"><Loader size={12} className="animate-spin" /> Loading breached leads…</div>
                                ) : slaBreached.length === 0 ? (
                                  <p className="text-xs text-gray-400 py-2">No breached leads found.</p>
                                ) : (
                                  <div className="space-y-1.5">
                                    <p className="text-xs font-bold text-red-600 uppercase tracking-wide mb-2">Escalated Leads</p>
                                    {slaBreached.map((bl, bi) => (
                                      <div key={bi} className="flex items-center justify-between gap-2 bg-red-50 rounded-lg px-3 py-2">
                                        <div className="min-w-0">
                                          <span className="text-xs font-semibold text-gray-800">{bl.caller_name || 'Unknown'}</span>
                                          {bl.case_type && <span className="text-[10px] text-gray-500 ml-1.5 capitalize">{bl.case_type}</span>}
                                          {bl.attorney_name && <span className="text-[10px] text-violet-600 ml-1.5">→ {bl.attorney_name}</span>}
                                        </div>
                                        <div className="text-right flex-shrink-0">
                                          <p className="text-xs text-red-600 font-bold">{parseFloat(bl.age_hours || 0).toFixed(1)}h old</p>
                                          <p className="text-[10px] text-gray-400">{bl.sla_hours}h SLA</p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* SLA config form (inline) */}
                            {isEditing && (
                              <div className="border-t border-gray-100 pt-3 mt-1 space-y-2">
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Response Window (hours)</label>
                                    <input type="number" min={1} max={72}
                                      value={slaForm.sla_hours}
                                      onChange={e => setSlaForm(p => ({ ...p, sla_hours: parseInt(e.target.value,10) || 4 }))}
                                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                                  </div>
                                  <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Escalation Email</label>
                                    <input type="email"
                                      value={slaForm.escalation_email}
                                      onChange={e => setSlaForm(p => ({ ...p, escalation_email: e.target.value }))}
                                      placeholder="manager@yourfirm.com"
                                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                                  </div>
                                </div>
                                <p className="text-xs text-gray-400">When a lead goes this many hours without contact, an escalation email is sent automatically.</p>
                                <button onClick={() => saveSlaSettings(office.id)} disabled={slaSaving}
                                  className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors">
                                  {slaSaving ? <><Loader size={12} className="animate-spin" /> Saving…</> : <><Check size={12} /> Save SLA Settings</>}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Unassigned / no-office leads row */}
                      {slaUnassigned && parseInt(slaUnassigned.total_leads || 0, 10) > 0 && (() => {
                        const uTotal     = parseInt(slaUnassigned.total_leads   || 0, 10);
                        const uContacted = parseInt(slaUnassigned.contacted     || 0, 10);
                        const uEscalated = parseInt(slaUnassigned.escalated     || 0, 10);
                        const uPending   = parseInt(slaUnassigned.pending_contact || 0, 10);
                        return (
                          <div className="bg-gray-50 rounded-2xl border border-dashed border-gray-300 p-5">
                            <div className="flex items-center gap-2 mb-3">
                              <p className="font-semibold text-gray-600 text-sm">Unassigned leads (no office)</p>
                              <span className="text-[10px] bg-gray-200 text-gray-500 px-2 py-0.5 rounded-full">30d</span>
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                              {[
                                { label: 'Total',     value: uTotal },
                                { label: 'Contacted', value: uContacted, good: true },
                                { label: 'Escalated', value: uEscalated, bad: uEscalated > 0 },
                                { label: 'Pending',   value: uPending,   warn: uPending > 0 },
                              ].map(({ label, value, good, bad, warn }) => (
                                <div key={label} className={`rounded-xl p-2.5 text-center ${bad ? 'bg-red-50' : warn ? 'bg-orange-50' : good ? 'bg-green-50' : 'bg-white'}`}>
                                  <p className={`text-lg font-bold ${bad ? 'text-red-600' : warn ? 'text-orange-500' : good ? 'text-green-600' : 'text-gray-700'}`}>{value}</p>
                                  <p className="text-[10px] text-gray-400">{label}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* ── Attorneys view ── */}
              {enterpriseView === 'attorneys' && enterpriseFetched && (
                <div className="space-y-4">
                  {/* Capacity summary bar */}
                  {capacityData.length > 0 && (() => {
                    const atCap = capacityData.filter(a => a.max_concurrent_leads != null && a.active_lead_count >= a.max_concurrent_leads).length;
                    const withLimit = capacityData.filter(a => a.max_concurrent_leads != null).length;
                    const totalActive = capacityData.reduce((s, a) => s + (a.active_lead_count || 0), 0);
                    return (
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { label: 'Total Active Leads', value: totalActive, sub: 'across all attorneys' },
                          { label: 'At Capacity', value: atCap, sub: `of ${withLimit} with limits set`, warn: atCap > 0 },
                          { label: 'Unlimited Attorneys', value: capacityData.length - withLimit, sub: 'no limit configured' },
                        ].map(s => (
                          <div key={s.label} className={`rounded-2xl border p-4 text-center ${s.warn ? 'bg-amber-50 border-amber-200' : 'bg-white border-gray-200'}`}>
                            <p className={`text-2xl font-bold ${s.warn ? 'text-amber-700' : 'text-gray-900'}`}>{s.value}</p>
                            <p className="text-xs font-semibold text-gray-600 mt-0.5">{s.label}</p>
                            <p className="text-[11px] text-gray-400">{s.sub}</p>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="text-sm font-bold text-gray-900">All Attorneys</p>
                        <p className="text-xs text-gray-400">{enterpriseAttorneys.length} total · assign offices and set capacity limits</p>
                      </div>
                    </div>
                    {enterpriseAttorneys.length === 0 ? (
                      <p className="text-sm text-gray-400 text-center py-8">No attorneys configured yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {enterpriseAttorneys.map(atty => {
                          const currentOfficeId = assignAttorneyOffice[atty.attorney_token] ?? (atty.office_id || '');
                          const currentOffice   = enterpriseOffices.find(o => o.id === currentOfficeId);
                          const saving = assignSaving[atty.attorney_token];
                          const cap = capacityData.find(c => c.attorney_token === atty.attorney_token);
                          const activeCount = cap?.active_lead_count ?? 0;
                          const maxLeads = cap?.max_concurrent_leads ?? null;
                          const pct = maxLeads ? Math.min(100, Math.round((activeCount / maxLeads) * 100)) : 0;
                          const full = maxLeads != null && activeCount >= maxLeads;
                          const draftVal = capacityEdits[atty.attorney_token];
                          const isSavingCap = capacitySaving[atty.attorney_token];
                          return (
                            <div key={atty.attorney_token}
                              className={`rounded-xl border p-3 ${full ? 'bg-amber-50 border-amber-200' : 'bg-gray-50 border-gray-100'}`}>
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${full ? 'bg-amber-100' : 'bg-violet-100'}`}>
                                  <User size={14} className={full ? 'text-amber-600' : 'text-violet-600'} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="text-sm font-semibold text-gray-800">{atty.name}</p>
                                    {atty.is_firm_admin && <span className="text-[10px] bg-violet-200 text-violet-800 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wide">Admin</span>}
                                    {full && <span className="text-[10px] bg-amber-200 text-amber-800 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wide">At Capacity</span>}
                                  </div>
                                  <p className="text-xs text-gray-400 truncate">{atty.email}</p>
                                </div>
                                {currentOffice && (
                                  <span className="text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full font-medium flex-shrink-0">
                                    {currentOffice.state_code || currentOffice.name}
                                  </span>
                                )}
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <select
                                    value={currentOfficeId}
                                    onChange={e => assignAttorneyToOffice(atty.attorney_token, e.target.value)}
                                    disabled={saving}
                                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-violet-300 disabled:opacity-60">
                                    <option value="">No office</option>
                                    {enterpriseOffices.map(o => (
                                      <option key={o.id} value={o.id}>{o.name} {o.state_code ? `(${o.state_code})` : ''}</option>
                                    ))}
                                  </select>
                                  {saving && <Loader size={12} className="animate-spin text-violet-500" />}
                                </div>
                              </div>

                              {/* Capacity row */}
                              <div className="mt-2.5 pl-11">
                                <div className="flex items-center gap-2">
                                  <div className="flex-1">
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-[11px] text-gray-500">Active leads</span>
                                      <span className={`text-[11px] font-semibold ${full ? 'text-amber-700' : 'text-gray-700'}`}>
                                        {activeCount}{maxLeads != null ? ` / ${maxLeads}` : ''}
                                      </span>
                                    </div>
                                    {maxLeads != null && (
                                      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                        <div
                                          className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-amber-500' : pct >= 80 ? 'bg-yellow-400' : 'bg-violet-500'}`}
                                          style={{ width: `${pct}%` }} />
                                      </div>
                                    )}
                                  </div>
                                  {/* Inline max setting */}
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    <input
                                      type="number"
                                      min="1"
                                      placeholder="Max"
                                      value={draftVal !== undefined ? draftVal : (maxLeads ?? '')}
                                      onChange={e => setCapacityEdits(p => ({ ...p, [atty.attorney_token]: e.target.value }))}
                                      className="w-16 text-xs border border-gray-200 rounded-lg px-2 py-1 text-center focus:outline-none focus:ring-2 focus:ring-violet-300" />
                                    {draftVal !== undefined && (
                                      <button
                                        onClick={() => saveCapacity(atty.attorney_token, draftVal)}
                                        disabled={isSavingCap}
                                        className="text-[11px] bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white px-2 py-1 rounded-lg transition-colors">
                                        {isSavingCap ? <Loader size={10} className="animate-spin" /> : 'Set'}
                                      </button>
                                    )}
                                    {draftVal !== undefined && (
                                      <button
                                        onClick={() => setCapacityEdits(p => { const n = { ...p }; delete n[atty.attorney_token]; return n; })}
                                        className="text-[11px] text-gray-400 hover:text-gray-600 px-1 py-1">
                                        ✕
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {/* Admin toggle — only firm admins can promote/demote */}
                                {attorney?.is_firm_admin && atty.attorney_token !== attorney?.attorney_token && (
                                  <div className="mt-1.5 flex items-center justify-between">
                                    <span className="text-[11px] text-gray-400">Firm admin access</span>
                                    <button
                                      onClick={() => toggleAdmin(atty.attorney_token, !atty.is_firm_admin)}
                                      disabled={adminSaving[atty.attorney_token]}
                                      className={`text-[11px] px-2.5 py-1 rounded-lg border font-semibold transition-colors disabled:opacity-50 ${
                                        atty.is_firm_admin
                                          ? 'border-violet-300 bg-violet-100 text-violet-700 hover:bg-violet-200'
                                          : 'border-gray-200 bg-white text-gray-500 hover:border-violet-300 hover:text-violet-600'
                                      }`}>
                                      {adminSaving[atty.attorney_token] ? <Loader size={10} className="animate-spin inline" /> : (atty.is_firm_admin ? 'Revoke Admin' : 'Make Admin')}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── Lead Board view ── */}
              {enterpriseView === 'leads' && (() => {
                const LEAD_STATUSES = ['new','contacted','qualified','booked','closed','not_interested','lost'];
                const pageSize = 50;
                const totalPages = Math.ceil(allLeadsTotal / pageSize);
                const currentPage = Math.floor(allLeadsOffset / pageSize) + 1;
                return (
                  <div className="space-y-4">
                    {/* Filter bar */}
                    <div className="bg-white rounded-2xl border border-gray-200 p-4">
                      <div className="flex flex-wrap items-end gap-3">
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Status</label>
                          <select value={allLeadsFilters.status}
                            onChange={e => setAllLeadsFilters(p => ({ ...p, status: e.target.value }))}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                            <option value="">All statuses</option>
                            {LEAD_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1).replace('_',' ')}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Attorney</label>
                          <select value={allLeadsFilters.attorney_token}
                            onChange={e => setAllLeadsFilters(p => ({ ...p, attorney_token: e.target.value }))}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                            <option value="">All attorneys</option>
                            {enterpriseAttorneys.map(a => <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Office</label>
                          <select value={allLeadsFilters.office_id}
                            onChange={e => setAllLeadsFilters(p => ({ ...p, office_id: e.target.value }))}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                            <option value="">All offices</option>
                            {enterpriseOffices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">From</label>
                          <input type="date" value={allLeadsFilters.from}
                            onChange={e => setAllLeadsFilters(p => ({ ...p, from: e.target.value }))}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">To</label>
                          <input type="date" value={allLeadsFilters.to}
                            onChange={e => setAllLeadsFilters(p => ({ ...p, to: e.target.value }))}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Tag</label>
                          <input type="text" value={allLeadsTagFilter}
                            onChange={e => setAllLeadsTagFilter(e.target.value.toLowerCase())}
                            placeholder="Filter by tag…"
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 w-32" />
                        </div>
                        <button onClick={() => fetchAllLeads({ ...allLeadsFilters, tag: allLeadsTagFilter }, 0)}
                          disabled={allLeadsLoading}
                          className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors">
                          {allLeadsLoading ? <Loader size={13} className="animate-spin" /> : <RefreshCw size={13} />} Apply
                        </button>
                        <button onClick={() => { setAllLeadsTagFilter(''); const f = { status:'',attorney_token:'',office_id:'',from:'',to:'' }; setAllLeadsFilters(f); fetchAllLeads(f, 0); }}
                          className="text-sm text-gray-400 hover:text-gray-600 px-3 py-2 rounded-xl border border-gray-200 transition-colors">
                          Clear
                        </button>
                      </div>
                    </div>

                    {/* Bulk action toolbar */}
                    {selectedLeads.size > 0 && (
                      <div className="bg-violet-700 rounded-2xl px-5 py-3.5 flex flex-wrap items-center gap-3 shadow-lg">
                        <span className="text-white text-sm font-bold">{selectedLeads.size} lead{selectedLeads.size !== 1 ? 's' : ''} selected</span>
                        <div className="flex-1 flex flex-wrap items-center gap-2">
                          <select value={bulkAction} onChange={e => { setBulkAction(e.target.value); setBulkStatus(''); setBulkAtty(''); }}
                            className="text-sm border-0 rounded-lg px-3 py-1.5 bg-violet-600 text-white focus:outline-none focus:ring-2 focus:ring-white/40">
                            <option value="">Choose action…</option>
                            <option value="reassign">Reassign to Attorney</option>
                            <option value="status">Change Status</option>
                            <option value="pro_bono">Mark Pro Bono</option>
                            <option value="archive">Archive</option>
                            <option value="export">Export CSV</option>
                          </select>
                          {bulkAction === 'reassign' && (
                            <select value={bulkAtty} onChange={e => setBulkAtty(e.target.value)}
                              className="text-sm border-0 rounded-lg px-3 py-1.5 bg-violet-600 text-white focus:outline-none focus:ring-2 focus:ring-white/40">
                              <option value="">Select attorney…</option>
                              {enterpriseAttorneys.map(a => <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>)}
                            </select>
                          )}
                          {bulkAction === 'status' && (
                            <select value={bulkStatus} onChange={e => setBulkStatus(e.target.value)}
                              className="text-sm border-0 rounded-lg px-3 py-1.5 bg-violet-600 text-white focus:outline-none focus:ring-2 focus:ring-white/40">
                              <option value="">Select status…</option>
                              {['new','contacted','qualified','booked','closed','not_interested','lost'].map(s => (
                                <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1).replace('_',' ')}</option>
                              ))}
                            </select>
                          )}
                          {bulkAction && (
                            <button onClick={runBulkAction} disabled={bulkRunning}
                              className="flex items-center gap-1.5 bg-white text-violet-700 hover:bg-violet-50 disabled:opacity-50 text-sm font-bold px-4 py-1.5 rounded-lg transition-colors">
                              {bulkRunning ? <Loader size={12} className="animate-spin" /> : null}
                              {bulkAction === 'export' ? 'Download CSV' : 'Run'}
                            </button>
                          )}
                        </div>
                        {bulkResult && (
                          <span className={`text-xs font-semibold px-3 py-1 rounded-full ${bulkResult.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                            {bulkResult.success ? `✓ ${bulkResult.affected} lead${bulkResult.affected !== 1 ? 's' : ''} updated` : `Error: ${bulkResult.error}`}
                          </span>
                        )}
                        <button onClick={() => { setSelectedLeads(new Set()); setBulkAction(''); setBulkResult(null); }}
                          className="text-violet-200 hover:text-white text-xs underline ml-auto">
                          Clear selection
                        </button>
                      </div>
                    )}

                    {/* Lead table */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                        <p className="text-sm font-bold text-gray-900">{allLeadsTotal.toLocaleString()} total leads</p>
                        {totalPages > 1 && (
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <button onClick={() => fetchAllLeads(allLeadsFilters, allLeadsOffset - pageSize)}
                              disabled={allLeadsOffset === 0 || allLeadsLoading}
                              className="px-2.5 py-1.5 border border-gray-200 rounded-lg hover:border-violet-300 disabled:opacity-40 transition-colors">
                              ← Prev
                            </button>
                            <span>Page {currentPage} of {totalPages}</span>
                            <button onClick={() => fetchAllLeads(allLeadsFilters, allLeadsOffset + pageSize)}
                              disabled={allLeadsOffset + pageSize >= allLeadsTotal || allLeadsLoading}
                              className="px-2.5 py-1.5 border border-gray-200 rounded-lg hover:border-violet-300 disabled:opacity-40 transition-colors">
                              Next →
                            </button>
                          </div>
                        )}
                      </div>
                      {allLeadsLoading && allLeads.length === 0 ? (
                        <div className="flex justify-center py-12"><Loader size={20} className="animate-spin text-violet-400" /></div>
                      ) : allLeads.length === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-12">No leads match the current filters.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 bg-gray-50">
                                <th className="px-4 py-2.5 w-8">
                                  <input type="checkbox"
                                    checked={allLeads.length > 0 && allLeads.every(l => selectedLeads.has(l.lead_token))}
                                    onChange={e => {
                                      if (e.target.checked) setSelectedLeads(new Set(allLeads.map(l => l.lead_token)));
                                      else setSelectedLeads(new Set());
                                    }}
                                    className="h-4 w-4 rounded border-gray-300 text-violet-600 focus:ring-violet-400 cursor-pointer" />
                                </th>
                                {['Lead', 'Case Type', 'Status', 'Score', 'Office', 'Attorney', 'Created', ...(attorney?.is_firm_admin ? ['Reassign'] : [])].map(h => (
                                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-2.5">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {allLeads.map(lead => {
                                const statusColors = { new:'bg-blue-100 text-blue-700', contacted:'bg-violet-100 text-violet-700', qualified:'bg-yellow-100 text-yellow-700', booked:'bg-green-100 text-green-700', closed:'bg-gray-100 text-gray-500', not_interested:'bg-red-100 text-red-400', lost:'bg-red-100 text-red-400' };
                                const sc = statusColors[lead.attorney_status] || 'bg-gray-100 text-gray-500';
                                const target = reassignTarget[lead.lead_token];
                                const saving = reassigning[lead.lead_token];
                                return (
                                  <tr key={lead.lead_token} className={`hover:bg-gray-50 transition-colors ${selectedLeads.has(lead.lead_token) ? 'bg-violet-50' : ''}`}>
                                    <td className="px-4 py-3 w-8">
                                      <input type="checkbox"
                                        checked={selectedLeads.has(lead.lead_token)}
                                        onChange={e => {
                                          setSelectedLeads(prev => {
                                            const next = new Set(prev);
                                            if (e.target.checked) next.add(lead.lead_token);
                                            else next.delete(lead.lead_token);
                                            return next;
                                          });
                                          setBulkResult(null);
                                        }}
                                        className="h-4 w-4 rounded border-gray-300 text-violet-600 focus:ring-violet-400 cursor-pointer" />
                                    </td>
                                    <td className="px-4 py-3">
                                      <p className="font-semibold text-gray-800">{lead.name || '—'}</p>
                                      <p className="text-xs text-gray-400">{lead.phone || ''}</p>
                                    </td>
                                    <td className="px-4 py-3 text-gray-600 text-xs">{lead.case_type || '—'}</td>
                                    <td className="px-4 py-3">
                                      {lead.attorney_status
                                        ? <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${sc}`}>{lead.attorney_status.replace('_',' ')}</span>
                                        : <span className="text-xs text-gray-300">Unclaimed</span>}
                                    </td>
                                    <td className="px-4 py-3 font-variant-numeric text-gray-700">{lead.score ?? '—'}</td>
                                    <td className="px-4 py-3 text-xs text-gray-500">{lead.office_name || '—'}</td>
                                    <td className="px-4 py-3 text-xs text-gray-600">{lead.attorney_name || <span className="text-gray-300">Unassigned</span>}</td>
                                    <td className="px-4 py-3 text-xs text-gray-400">{lead.created_at ? new Date(lead.created_at).toLocaleDateString() : '—'}</td>
                                    <td className="px-4 py-3">
                                      <div className="flex flex-wrap gap-1">
                                        {(lead.tags || []).map(t => (
                                          <span key={t} onClick={() => { setAllLeadsTagFilter(t); fetchAllLeads({ ...allLeadsFilters, tag: t }, 0); }}
                                            className="text-[10px] px-1.5 py-0.5 bg-violet-50 text-violet-600 border border-violet-200 rounded-full cursor-pointer hover:bg-violet-100">
                                            {t}
                                          </span>
                                        ))}
                                      </div>
                                    </td>
                                    {attorney?.is_firm_admin && (
                                      <td className="px-4 py-3">
                                        <div className="flex items-center gap-1">
                                          <select value={target ?? (lead.claimed_by || '')}
                                            onChange={e => setReassignTarget(p => ({ ...p, [lead.lead_token]: e.target.value }))}
                                            className="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-violet-300">
                                            <option value="">Unassigned</option>
                                            {enterpriseAttorneys.map(a => <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>)}
                                          </select>
                                          {target !== undefined && target !== (lead.claimed_by || '') && (
                                            <button onClick={() => reassignLead(lead.lead_token, target)}
                                              disabled={saving}
                                              className="text-[11px] bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white px-2 py-1 rounded-lg transition-colors">
                                              {saving ? <Loader size={10} className="animate-spin inline" /> : 'Move'}
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ── Performance view ── */}
              {enterpriseView === 'performance' && (() => {
                const SORT_OPTS = [
                  { value: 'leads_total',      label: 'Most Leads' },
                  { value: 'conversion_rate',  label: 'Conversion Rate' },
                  { value: 'avg_response_hrs', label: 'Fastest Response' },
                  { value: 'sla_pct',          label: 'SLA Compliance' },
                  { value: 'active_leads',     label: 'Active Workload' },
                ];
                const firmTotal = parseInt(perfFirm.total_leads || 0, 10);
                const firmConv  = firmTotal > 0
                  ? Math.round(100 * parseInt(perfFirm.total_converted || 0, 10) / firmTotal)
                  : 0;

                // ── Consent gate ──
                if (analyticsEnabled === false || (perfFetched && !analyticsEnabled)) {
                  return (
                    <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-2xl mx-auto">
                      <div className="text-center mb-6">
                        <p className="text-4xl mb-3">🔒</p>
                        <p className="text-lg font-bold text-gray-900">Performance Analytics — Firm Consent Required</p>
                        <p className="text-sm text-gray-500 mt-1">This feature is not active for your firm.</p>
                      </div>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 space-y-2">
                        <p className="text-sm font-bold text-amber-800">What this feature collects:</p>
                        <ul className="text-xs text-amber-700 space-y-1 list-none">
                          <li>• Leads handled per attorney within this system</li>
                          <li>• Response times from lead creation to first contact</li>
                          <li>• Conversion rates (leads moved to booked or closed status)</li>
                          <li>• SLA compliance rates per attorney</li>
                          <li>• Current active lead workload</li>
                        </ul>
                        <p className="text-xs text-amber-700 mt-2 pt-2 border-t border-amber-200">
                          <strong>Important:</strong> All data is limited to activity within IntakeAI. No external systems, communications, or client-privileged content are accessed. Attorneys should be informed this tracking is active.
                        </p>
                      </div>
                      {attorney?.is_firm_admin ? (
                        <div className="space-y-3">
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input type="checkbox" checked={analyticsAcknowledged}
                              onChange={e => setAnalyticsAcknowledged(e.target.checked)}
                              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-violet-600 focus:ring-violet-500" />
                            <span className="text-xs text-gray-600">
                              I acknowledge that enabling this feature will collect attorney performance data as described above, and I confirm that our firm has informed or will inform attorneys that their activity within IntakeAI is measured.
                            </span>
                          </label>
                          <button
                            onClick={() => analyticsAcknowledged && toggleAnalytics(true)}
                            disabled={!analyticsAcknowledged || analyticsToggling}
                            className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold px-4 py-3 rounded-xl transition-colors">
                            {analyticsToggling ? 'Enabling…' : 'Enable Performance Analytics for This Firm'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-center text-sm text-gray-500">Contact a firm admin to enable performance analytics.</p>
                      )}
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {/* Active notice + disable option */}
                    <div className="flex items-center justify-between bg-violet-50 border border-violet-200 rounded-xl px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-violet-500 inline-block"></span>
                        <span className="text-xs font-semibold text-violet-700">Performance Analytics active</span>
                        {analyticsEnabledAt && <span className="text-xs text-violet-400">· enabled {new Date(analyticsEnabledAt).toLocaleDateString()}</span>}
                      </div>
                      {attorney?.is_firm_admin && (
                        <button onClick={() => toggleAnalytics(false)} disabled={analyticsToggling}
                          className="text-xs text-gray-400 hover:text-red-500 transition-colors disabled:opacity-40">
                          {analyticsToggling ? 'Disabling…' : 'Disable'}
                        </button>
                      )}
                    </div>
                    {/* Filter bar */}
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">From</label>
                        <input type="date" value={perfFilters.from}
                          onChange={e => setPerfFilters(p => ({ ...p, from: e.target.value }))}
                          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">To</label>
                        <input type="date" value={perfFilters.to}
                          onChange={e => setPerfFilters(p => ({ ...p, to: e.target.value }))}
                          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                      </div>
                      <div className="min-w-[160px]">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Office</label>
                        <select value={perfFilters.office_id}
                          onChange={e => setPerfFilters(p => ({ ...p, office_id: e.target.value }))}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                          <option value="">All offices</option>
                          {enterpriseOffices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </select>
                      </div>
                      <div className="min-w-[160px]">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Rank by</label>
                        <select value={perfFilters.sort}
                          onChange={e => setPerfFilters(p => ({ ...p, sort: e.target.value }))}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                          {SORT_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      <button onClick={() => { const f = perfFilters; setPerfFetched(false); fetchPerformance(f); }}
                        disabled={perfLoading}
                        className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors">
                        {perfLoading ? <Loader size={13} className="animate-spin" /> : null} Run
                      </button>
                    </div>

                    {/* Firm-wide summary cards */}
                    {perfFetched && (
                      <div className="grid grid-cols-4 gap-3">
                        {[
                          { label: 'Firm leads (period)',   value: firmTotal,                                    color: 'text-gray-900' },
                          { label: 'Firm conversion rate',  value: `${firmConv}%`,                               color: firmConv >= 20 ? 'text-green-600' : 'text-orange-500' },
                          { label: 'Avg response (firm)',   value: perfFirm.avg_response_hrs != null ? `${perfFirm.avg_response_hrs}h` : '—', color: 'text-gray-900' },
                          { label: 'Active attorneys',      value: perfData.filter(a => parseInt(a.leads_total || 0) > 0).length, color: 'text-gray-900' },
                        ].map(s => (
                          <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-4 text-center">
                            <p className={`text-2xl font-extrabold ${s.color}`}>{s.value}</p>
                            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Leaderboard */}
                    {perfLoading && !perfFetched ? (
                      <div className="text-center py-12 text-gray-400"><Loader size={24} className="animate-spin mx-auto mb-2" /><p className="text-sm">Calculating performance…</p></div>
                    ) : !perfFetched ? (
                      <div className="text-center py-12 bg-white rounded-2xl border border-gray-200 text-gray-400">
                        <p className="text-4xl mb-3">🏆</p>
                        <p className="text-sm font-medium">Set your date range and click Run.</p>
                        <p className="text-xs mt-1">Defaults to the last 30 days.</p>
                      </div>
                    ) : perfData.length === 0 ? (
                      <div className="text-center py-12 bg-white rounded-2xl border border-gray-200 text-gray-400">
                        <p className="text-sm">No attorney data found for this period.</p>
                      </div>
                    ) : (
                      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 bg-gray-50">
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wide w-8">#</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wide">Attorney</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wide">Office</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wide">Leads</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wide">Contacted</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wide">Converted</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wide">Conv %</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wide">Avg Response</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wide">SLA %</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wide">Active Now</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {perfData.map((a, idx) => {
                                const total      = parseInt(a.leads_total || 0, 10);
                                const contacted  = parseInt(a.leads_contacted || 0, 10);
                                const converted  = parseInt(a.leads_converted || 0, 10);
                                const convRate   = parseFloat(a.conversion_rate || 0);
                                const sla        = parseFloat(a.sla_pct || 0);
                                const response   = a.avg_response_hrs != null ? `${parseFloat(a.avg_response_hrs).toFixed(1)}h` : '—';
                                const active     = parseInt(a.active_leads || 0, 10);
                                const isTop      = idx === 0 && total > 0;
                                const isLow      = idx === perfData.length - 1 && total > 0 && perfData.length > 3;
                                return (
                                  <tr key={a.attorney_token} className={`hover:bg-gray-50 transition-colors ${isTop ? 'bg-violet-50/40' : ''}`}>
                                    <td className="px-4 py-3 text-xs text-gray-400 font-bold">
                                      {isTop ? '🥇' : isLow ? '⚠' : idx + 1}
                                    </td>
                                    <td className="px-4 py-3">
                                      <p className="font-semibold text-gray-900 text-sm">{a.name || '—'}</p>
                                      <p className="text-[10px] text-gray-400">{a.email || ''}</p>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-gray-500">{a.office_name || '—'}</td>
                                    <td className="px-4 py-3 text-right">
                                      <span className="text-sm font-bold text-gray-900 tabular-nums">{total}</span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className="text-sm text-gray-700 tabular-nums">{contacted}</span>
                                      {total > 0 && <span className="text-[10px] text-gray-400 ml-1">{Math.round(100*contacted/total)}%</span>}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className="text-sm text-gray-700 tabular-nums">{converted}</span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className={`text-sm font-bold tabular-nums ${convRate >= 30 ? 'text-green-600' : convRate >= 15 ? 'text-orange-500' : 'text-red-500'}`}>
                                        {convRate > 0 ? `${convRate}%` : '—'}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className={`text-sm tabular-nums ${a.avg_response_hrs != null && parseFloat(a.avg_response_hrs) <= 2 ? 'text-green-600 font-bold' : a.avg_response_hrs != null && parseFloat(a.avg_response_hrs) > 8 ? 'text-red-500' : 'text-gray-700'}`}>
                                        {response}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className={`text-sm tabular-nums ${sla >= 90 ? 'text-green-600 font-bold' : sla >= 70 ? 'text-orange-500' : sla > 0 ? 'text-red-500' : 'text-gray-400'}`}>
                                        {sla > 0 ? `${sla}%` : '—'}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className={`text-sm font-bold tabular-nums ${active > 20 ? 'text-red-500' : active > 10 ? 'text-orange-500' : 'text-gray-700'}`}>
                                        {active}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                          <p className="text-xs text-gray-400">{perfData.length} attorneys · 30-day window by default</p>
                          <div className="flex items-center gap-3 text-[10px] text-gray-400">
                            <span className="flex items-center gap-1"><span className="text-green-600 font-bold">Green</span> = above target</span>
                            <span className="flex items-center gap-1"><span className="text-red-500 font-bold">Red</span> = needs attention</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Intake Scripts view ── */}
              {enterpriseView === 'scripts' && (() => {
                const isAdmin = attorney?.is_firm_admin;
                const PRESET_CASE_TYPES = [
                  { slug: 'personal_injury', label: 'Personal Injury' },
                  { slug: 'criminal',        label: 'Criminal Defense' },
                  { slug: 'family',          label: 'Family Law' },
                  { slug: 'workers_comp',    label: "Workers' Comp" },
                  { slug: 'immigration',     label: 'Immigration' },
                  { slug: 'bankruptcy',      label: 'Bankruptcy' },
                  { slug: 'real_estate',     label: 'Real Estate' },
                  { slug: 'estate',          label: 'Estate Planning' },
                  { slug: 'business',        label: 'Business Law' },
                  { slug: 'employment',      label: 'Employment' },
                  { slug: 'social_security', label: 'Social Security' },
                  { slug: 'medical_malpractice', label: 'Medical Malpractice' },
                ];
                const editingScript = scriptEditing && scriptEditing !== 'new'
                  ? intakeScripts.find(s => s.id === scriptEditing)
                  : null;

                const addExtraQuestion = () => {
                  const q = scriptExtraInput.trim();
                  if (!q) return;
                  setScriptDraft(p => ({ ...p, extra_questions: [...(p.extra_questions || []), q] }));
                  setScriptExtraInput('');
                };

                return (
                  <div className="space-y-5">
                    {/* Info banner */}
                    <div className="bg-violet-50 border border-violet-100 rounded-2xl p-4 flex gap-3">
                      <span className="text-2xl flex-shrink-0">📝</span>
                      <div>
                        <p className="text-sm font-bold text-violet-900">Custom Intake Scripts — per Practice Area</p>
                        <p className="text-xs text-violet-600 mt-0.5 leading-relaxed">
                          Customize what Alex says when a caller describes a specific type of case.
                          Set a personalized empathy line, a tailored description prompt, and optional
                          follow-up questions specific to that practice area. Scripts activate automatically
                          based on what the caller says in the first message.
                        </p>
                      </div>
                    </div>

                    {/* Script editor / form */}
                    {scriptEditing && isAdmin && (
                      <div className="bg-white rounded-2xl border border-violet-200 shadow-sm p-5 space-y-4">
                        <p className="text-sm font-bold text-gray-900">
                          {scriptEditing === 'new' ? 'New Intake Script' : `Edit: ${editingScript?.script_name || 'Script'}`}
                        </p>

                        <div className="grid sm:grid-cols-2 gap-4">
                          <div>
                            <label className="text-xs font-semibold text-gray-600 block mb-1">Practice Area (slug)</label>
                            <div className="flex gap-2">
                              <select
                                value={PRESET_CASE_TYPES.find(p => p.slug === scriptDraft.case_type_slug) ? scriptDraft.case_type_slug : '_custom'}
                                onChange={e => { if (e.target.value !== '_custom') setScriptDraft(p => ({ ...p, case_type_slug: e.target.value })); }}
                                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                                <option value="_custom">Custom…</option>
                                {PRESET_CASE_TYPES.map(pt => <option key={pt.slug} value={pt.slug}>{pt.label}</option>)}
                              </select>
                              <input type="text" value={scriptDraft.case_type_slug}
                                onChange={e => setScriptDraft(p => ({ ...p, case_type_slug: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,'_') }))}
                                placeholder="or type slug"
                                className="w-32 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                            </div>
                            <p className="text-[11px] text-gray-400 mt-1">Matches caller's first message keywords</p>
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-600 block mb-1">Script Name</label>
                            <input type="text" value={scriptDraft.script_name}
                              onChange={e => setScriptDraft(p => ({ ...p, script_name: e.target.value }))}
                              placeholder="e.g. Personal Injury Intake"
                              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-gray-600 block mb-1">
                            Empathy Line <span className="font-normal text-gray-400">— shown after caller describes their case type. Use {'{name}'} for caller's first name.</span>
                          </label>
                          <textarea rows={2} value={scriptDraft.empathy_line}
                            onChange={e => setScriptDraft(p => ({ ...p, empathy_line: e.target.value }))}
                            placeholder="e.g. {name}, I'm so sorry — car accidents turn lives upside down in an instant. Our injury attorneys fight to make it right."
                            className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 resize-none" />
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-gray-600 block mb-1">
                            Description Prompt <span className="font-normal text-gray-400">— what Alex asks to gather case details</span>
                          </label>
                          <textarea rows={2} value={scriptDraft.description_prompt}
                            onChange={e => setScriptDraft(p => ({ ...p, description_prompt: e.target.value }))}
                            placeholder="e.g. Can you tell me: what happened, when it occurred, were you treated at a hospital, and who was at fault? A few sentences is fine."
                            className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 resize-none" />
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-gray-600 block mb-1">
                            Additional Questions <span className="font-normal text-gray-400">— asked one at a time after the description</span>
                          </label>
                          {(scriptDraft.extra_questions || []).map((q, i) => (
                            <div key={i} className="flex items-start gap-2 mb-2">
                              <span className="text-xs text-gray-400 font-mono mt-2.5 w-5 flex-shrink-0">{i+1}.</span>
                              <p className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700">{q}</p>
                              <button onClick={() => setScriptDraft(p => ({ ...p, extra_questions: p.extra_questions.filter((_,j)=>j!==i) }))}
                                className="text-red-400 hover:text-red-600 text-xs mt-2.5 font-semibold flex-shrink-0">×</button>
                            </div>
                          ))}
                          <div className="flex gap-2 mt-1">
                            <input type="text" value={scriptExtraInput}
                              onChange={e => setScriptExtraInput(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addExtraQuestion())}
                              placeholder="Type a question and press Enter or Add"
                              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                            <button onClick={addExtraQuestion}
                              className="text-xs font-bold text-violet-600 border border-violet-200 hover:bg-violet-50 px-3 py-2 rounded-lg transition-colors">
                              Add
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-gray-600 block mb-1">
                            Urgency Keywords <span className="font-normal text-gray-400">— comma-separated words that flag this case as urgent</span>
                          </label>
                          <input type="text" value={scriptDraft.urgency_keywords}
                            onChange={e => setScriptDraft(p => ({ ...p, urgency_keywords: e.target.value }))}
                            placeholder="e.g. hospitalized, surgery, ICU, death, fatality, ambulance"
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <div onClick={() => setScriptDraft(p => ({ ...p, active: !p.active }))}
                              className={`w-9 h-5 rounded-full transition-colors ${scriptDraft.active ? 'bg-violet-600' : 'bg-gray-200'}`}>
                              <div className={`w-4 h-4 bg-white rounded-full shadow mt-0.5 transition-transform ${scriptDraft.active ? 'translate-x-4' : 'translate-x-0.5'}`} />
                            </div>
                            <span className="text-xs text-gray-600 font-semibold">Active</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <button onClick={() => setScriptEditing(null)}
                              className="text-sm text-gray-500 hover:text-gray-700 font-semibold px-4 py-2">Cancel</button>
                            <button onClick={saveIntakeScript}
                              disabled={scriptSaving || !scriptDraft.case_type_slug.trim() || !scriptDraft.script_name.trim()}
                              className="bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-bold px-5 py-2 rounded-xl transition-colors">
                              {scriptSaving ? 'Saving…' : 'Save Script'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Scripts list */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                        <div>
                          <p className="text-sm font-bold text-gray-900">Intake Scripts</p>
                          <p className="text-xs text-gray-400 mt-0.5">{intakeScripts.length} script{intakeScripts.length !== 1 ? 's' : ''} configured</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={fetchIntakeScripts} disabled={intakeScriptsLoading}
                            className="flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-800 font-semibold transition-colors disabled:opacity-50">
                            <RefreshCw size={12} className={intakeScriptsLoading ? 'animate-spin' : ''} /> Refresh
                          </button>
                          {isAdmin && !scriptEditing && (
                            <button onClick={() => openScriptEditor('new')}
                              className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors">
                              <Plus size={13} /> New Script
                            </button>
                          )}
                        </div>
                      </div>

                      {intakeScriptsLoading && intakeScripts.length === 0 ? (
                        <div className="flex justify-center py-12"><Loader size={20} className="animate-spin text-violet-400" /></div>
                      ) : intakeScripts.length === 0 ? (
                        <div className="flex flex-col items-center py-12 gap-2">
                          <span className="text-4xl">📝</span>
                          <p className="text-sm text-gray-600 font-semibold">No intake scripts yet</p>
                          <p className="text-xs text-gray-400 text-center max-w-xs">
                            Create scripts to customize how Alex handles each practice area — personalized empathy lines, targeted questions, and urgency detection.
                          </p>
                          {isAdmin && (
                            <button onClick={() => openScriptEditor('new')}
                              className="mt-2 text-xs font-semibold text-violet-600 hover:text-violet-800">
                              + Create first script
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {intakeScripts.map(script => {
                            const eq = (() => { try { return Array.isArray(script.extra_questions) ? script.extra_questions : JSON.parse(script.extra_questions || '[]'); } catch { return []; } })();
                            return (
                              <div key={script.id} className={`p-5 ${!script.active ? 'opacity-60' : ''}`}>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="text-[11px] font-bold bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full uppercase tracking-wide">
                                        {script.case_type_slug}
                                      </span>
                                      <span className="text-sm font-bold text-gray-900">{script.script_name}</span>
                                      {!script.active && (
                                        <span className="text-[11px] bg-gray-100 text-gray-400 font-semibold px-2 py-0.5 rounded-full">Inactive</span>
                                      )}
                                    </div>
                                    {script.empathy_line && (
                                      <p className="text-xs text-gray-500 italic mb-1 truncate">"{script.empathy_line.slice(0, 100)}{script.empathy_line.length > 100 ? '…' : ''}"</p>
                                    )}
                                    {script.description_prompt && (
                                      <p className="text-xs text-gray-400 mb-1 truncate">Prompt: {script.description_prompt.slice(0, 80)}{script.description_prompt.length > 80 ? '…' : ''}</p>
                                    )}
                                    <div className="flex items-center gap-3 mt-1">
                                      {eq.length > 0 && <span className="text-[11px] text-blue-500 font-semibold">{eq.length} extra question{eq.length !== 1 ? 's' : ''}</span>}
                                      {script.urgency_keywords && <span className="text-[11px] text-orange-500 font-semibold">Urgency keywords set</span>}
                                    </div>
                                  </div>
                                  {isAdmin && (
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                      <button onClick={() => openScriptEditor(script)}
                                        className="text-xs font-bold text-violet-600 hover:text-violet-800 border border-violet-200 hover:border-violet-400 px-3 py-1.5 rounded-lg transition-colors">
                                        Edit
                                      </button>
                                      <button onClick={() => { if (window.confirm(`Delete "${script.script_name}"?`)) deleteIntakeScript(script.id); }}
                                        className="text-xs text-red-400 hover:text-red-600 font-semibold transition-colors px-2 py-1.5">
                                        Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* How it works */}
                    <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
                      <p className="text-xs font-bold text-gray-700 mb-2">How intake scripts work</p>
                      <div className="grid sm:grid-cols-3 gap-3">
                        {[
                          ['1. Caller describes their issue', 'Alex asks "what\'s going on?" — the caller\'s answer is matched against your script slugs.'],
                          ['2. Script activates', 'If their message contains a matching keyword, your custom empathy line and description prompt replace the defaults.'],
                          ['3. Extra questions run', 'Any additional questions you define are asked one at a time after the description, before urgency and contact info.'],
                        ].map(([title, desc]) => (
                          <div key={title} className="bg-white rounded-xl border border-gray-100 p-3">
                            <p className="text-xs font-bold text-gray-800 mb-1">{title}</p>
                            <p className="text-[11px] text-gray-400 leading-relaxed">{desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── Smart Lead Distribution view ── */}
              {enterpriseView === 'distribution' && (() => {
                const METHOD_META = {
                  round_robin:     { label: 'Round Robin',     icon: '🔄', desc: 'Cycles through attorneys in order of least-recently assigned.' },
                  weighted:        { label: 'Weighted',        icon: '⚖️',  desc: 'Randomly assigns leads proportional to each attorney\'s weight.' },
                  capacity_based:  { label: 'Capacity Based',  icon: '📊', desc: 'Routes to the attorney with the most remaining capacity.' },
                  random:          { label: 'Random',          icon: '🎲', desc: 'Distributes uniformly at random among eligible attorneys.' },
                };
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-5 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-lg font-bold">Smart Lead Distribution</p>
                          <p className="text-indigo-100 text-sm mt-0.5">Auto-assign incoming leads to attorneys using round-robin, weighted, or capacity-based routing</p>
                        </div>
                        {attorney?.is_firm_admin && (
                          <button onClick={() => setShowDistForm(true)}
                            className="flex items-center gap-1.5 bg-white text-indigo-700 hover:bg-indigo-50 text-sm font-bold px-4 py-2 rounded-xl transition-colors">
                            + New Rule
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-4 gap-3 mt-4">
                        {Object.entries(METHOD_META).map(([key, m]) => (
                          <div key={key} className="bg-white/10 rounded-xl p-3 text-center">
                            <p className="text-xl">{m.icon}</p>
                            <p className="text-xs font-bold mt-1">{m.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* New rule form */}
                    {showDistForm && (
                      <div className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-sm">
                        <p className="text-sm font-bold text-gray-900 mb-4">New Distribution Rule</p>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="col-span-2">
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Rule Name *</label>
                            <input value={distDraft.rule_name} onChange={e => setDistDraft(p => ({ ...p, rule_name: e.target.value }))}
                              placeholder="e.g. Personal Injury Round Robin"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Method</label>
                            <select value={distDraft.method} onChange={e => setDistDraft(p => ({ ...p, method: e.target.value }))}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white">
                              {Object.entries(METHOD_META).map(([k, m]) => <option key={k} value={k}>{m.icon} {m.label}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Priority (higher = first)</label>
                            <input type="number" min="0" value={distDraft.priority}
                              onChange={e => setDistDraft(p => ({ ...p, priority: e.target.value }))}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Case Type Filter (optional)</label>
                            <input value={distDraft.case_type_slug} onChange={e => setDistDraft(p => ({ ...p, case_type_slug: e.target.value }))}
                              placeholder="e.g. personal_injury (blank = all)"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Office Filter (optional)</label>
                            <select value={distDraft.office_id} onChange={e => setDistDraft(p => ({ ...p, office_id: e.target.value }))}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white">
                              <option value="">All offices</option>
                              {enterpriseOffices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                            </select>
                          </div>
                        </div>
                        <p className="text-xs text-indigo-600 bg-indigo-50 rounded-lg px-3 py-2 mt-3">
                          {METHOD_META[distDraft.method]?.desc}
                        </p>
                        <div className="flex gap-2 mt-4">
                          <button onClick={createDistRule} disabled={!distDraft.rule_name.trim() || distSaving}
                            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors">
                            {distSaving ? <Loader size={12} className="animate-spin" /> : null} Create Rule
                          </button>
                          <button onClick={() => setShowDistForm(false)}
                            className="text-sm text-gray-400 hover:text-gray-600 px-4 py-2 rounded-xl border border-gray-200">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Rules list */}
                    {distLoading && distRules.length === 0 ? (
                      <div className="flex justify-center py-12"><Loader size={20} className="animate-spin text-indigo-400" /></div>
                    ) : distRules.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                        <p className="text-3xl mb-2">🔄</p>
                        <p className="text-sm font-semibold text-gray-700">No distribution rules yet</p>
                        <p className="text-xs text-gray-400 mt-1">Create a rule to start auto-assigning leads to attorneys as they arrive.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {distRules.map(rule => {
                          const meta = METHOD_META[rule.method] || {};
                          const isOpen = distExpanded === rule.id;
                          const slotDraft = distSlotDraft[rule.id] || { attorney_token:'', weight:1, max_capacity:'' };
                          const load = distLoadStats[rule.id] || null;
                          return (
                            <div key={rule.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                              {/* Rule header row */}
                              <div className="flex items-center gap-3 px-5 py-4">
                                <span className="text-2xl">{meta.icon}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="text-sm font-bold text-gray-900">{rule.rule_name}</p>
                                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${rule.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                                      {rule.active ? 'Active' : 'Paused'}
                                    </span>
                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-semibold">{meta.label}</span>
                                    {rule.case_type_slug && <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-mono">{rule.case_type_slug}</span>}
                                    {rule.office_id && <span className="text-[11px] text-gray-400">📍 {enterpriseOffices.find(o => o.id == rule.office_id)?.name || `Office ${rule.office_id}`}</span>}
                                  </div>
                                  <p className="text-xs text-gray-400 mt-0.5">{(rule.slots || []).length} attorney{(rule.slots||[]).length !== 1 ? 's' : ''} in pool · Priority {rule.priority}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button onClick={() => patchDistRule(rule.id, { active: !rule.active })}
                                    className={`text-xs px-3 py-1.5 rounded-lg font-semibold border transition-colors ${rule.active ? 'border-amber-200 text-amber-600 hover:bg-amber-50' : 'border-green-200 text-green-600 hover:bg-green-50'}`}>
                                    {rule.active ? 'Pause' : 'Resume'}
                                  </button>
                                  <button onClick={() => { setDistExpanded(isOpen ? null : rule.id); if (!isOpen) fetchDistLoad(rule.id); }}
                                    className="text-xs px-3 py-1.5 rounded-lg font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors">
                                    {isOpen ? 'Close' : 'Configure'}
                                  </button>
                                  <button onClick={() => deleteDistRule(rule.id)}
                                    className="text-xs px-3 py-1.5 rounded-lg border border-red-100 text-red-400 hover:bg-red-50 transition-colors">
                                    Delete
                                  </button>
                                </div>
                              </div>

                              {/* Expanded slot configuration + load stats */}
                              {isOpen && (
                                <div className="border-t border-gray-100 px-5 py-4 space-y-4">
                                  {/* Load stats */}
                                  {distLoadFetching[rule.id] ? (
                                    <div className="flex items-center gap-2 text-xs text-gray-400"><Loader size={12} className="animate-spin" /> Loading workload…</div>
                                  ) : load && load.length > 0 ? (
                                    <div>
                                      <p className="text-xs font-bold text-gray-700 mb-2">Current Workload</p>
                                      <div className="grid gap-2">
                                        {load.map(s => {
                                          const active = parseInt(s.active_leads, 10);
                                          const cap    = s.max_capacity;
                                          const pct    = cap ? Math.min(100, Math.round(100 * active / cap)) : null;
                                          return (
                                            <div key={s.id} className="flex items-center gap-3 bg-gray-50 rounded-xl px-3 py-2.5">
                                              <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold">
                                                {(s.attorney_name || '?').charAt(0).toUpperCase()}
                                              </div>
                                              <div className="flex-1 min-w-0">
                                                <p className="text-xs font-semibold text-gray-800">{s.attorney_name}</p>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                  <p className="text-[11px] text-gray-400">{active} active{cap ? ` / ${cap} max` : ''}</p>
                                                  {s.last_assigned_at && <p className="text-[11px] text-gray-300">last: {new Date(s.last_assigned_at).toLocaleString()}</p>}
                                                </div>
                                                {pct !== null && (
                                                  <div className="w-full bg-gray-200 rounded-full h-1 mt-1">
                                                    <div className={`h-1 rounded-full transition-all ${pct >= 90 ? 'bg-red-400' : pct >= 70 ? 'bg-amber-400' : 'bg-green-400'}`}
                                                      style={{ width: `${pct}%` }} />
                                                  </div>
                                                )}
                                              </div>
                                              {rule.method === 'weighted' && (
                                                <div className="text-right shrink-0">
                                                  <p className="text-[11px] text-gray-400">weight</p>
                                                  <input type="number" min="1" defaultValue={s.weight}
                                                    onBlur={e => updateDistSlot(rule.id, s.id, { weight: parseInt(e.target.value) || 1 })}
                                                    className="w-14 text-xs border border-gray-200 rounded-lg px-2 py-1 text-center focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                                                </div>
                                              )}
                                              <button onClick={() => removeDistSlot(rule.id, s.id)}
                                                className="text-red-300 hover:text-red-500 text-lg leading-none transition-colors">×</button>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  ) : null}

                                  {/* Current pool (from rule.slots) */}
                                  {(rule.slots || []).filter(s => !load?.find(l => l.id === s.id)).length > 0 && (
                                    <div>
                                      <p className="text-xs font-bold text-gray-700 mb-2">Attorney Pool</p>
                                      <div className="space-y-1.5">
                                        {(rule.slots || []).map(s => (
                                          <div key={s.id} className="flex items-center justify-between text-xs bg-gray-50 rounded-xl px-3 py-2">
                                            <span className="font-semibold text-gray-700">{s.attorney_name || s.attorney_token}</span>
                                            <div className="flex items-center gap-3 text-gray-400">
                                              {s.max_capacity && <span>max {s.max_capacity}</span>}
                                              {rule.method === 'weighted' && <span>weight {s.weight}</span>}
                                              <button onClick={() => removeDistSlot(rule.id, s.id)}
                                                className="text-red-300 hover:text-red-500 text-base leading-none">×</button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Add attorney to pool */}
                                  {attorney?.is_firm_admin && (
                                    <div className="border-t border-gray-100 pt-4">
                                      <p className="text-xs font-bold text-gray-700 mb-2">Add Attorney to Pool</p>
                                      <div className="flex gap-2 flex-wrap">
                                        <select value={slotDraft.attorney_token || ''}
                                          onChange={e => setDistSlotDraft(p => ({ ...p, [rule.id]: { ...(p[rule.id]||{}), attorney_token: e.target.value } }))}
                                          className="text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-300">
                                          <option value="">Select attorney…</option>
                                          {enterpriseAttorneys.filter(a => !(rule.slots||[]).find(s => s.attorney_token === a.attorney_token)).map(a => (
                                            <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>
                                          ))}
                                        </select>
                                        {rule.method === 'weighted' && (
                                          <input type="number" min="1" value={slotDraft.weight ?? 1}
                                            onChange={e => setDistSlotDraft(p => ({ ...p, [rule.id]: { ...(p[rule.id]||{}), weight: e.target.value } }))}
                                            placeholder="Weight"
                                            className="w-20 text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                                        )}
                                        <input type="number" min="1" value={slotDraft.max_capacity ?? ''}
                                          onChange={e => setDistSlotDraft(p => ({ ...p, [rule.id]: { ...(p[rule.id]||{}), max_capacity: e.target.value } }))}
                                          placeholder="Max leads (optional)"
                                          className="w-40 text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                                        <button onClick={() => addDistSlot(rule.id)} disabled={!slotDraft.attorney_token || distSaving}
                                          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors">
                                          {distSaving ? <Loader size={12} className="animate-spin" /> : null} Add
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* How rules match */}
                    <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5">
                      <p className="text-sm font-bold text-indigo-900 mb-2">How Rule Matching Works</p>
                      <div className="space-y-1.5 text-xs text-indigo-700">
                        <p>• When a lead arrives, the engine finds the highest-priority active rule whose <strong>case type</strong> and <strong>office</strong> filters match the lead.</p>
                        <p>• It then picks the next attorney from the rule's pool using the configured method, skipping anyone at max capacity.</p>
                        <p>• If no rule matches, or the pool is fully at capacity, the lead is left unassigned and escalation rules may notify an admin.</p>
                        <p>• Rules with <strong>blank</strong> case type / office filters act as catch-alls and match every lead (lower priority prevents them from blocking specific rules).</p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── Follow-up Sequences view ── */}
              {enterpriseView === 'followups' && (() => {
                const STEP_TYPE_META = {
                  task:           { label: 'Task',           icon: '✅' },
                  email_reminder: { label: 'Email Reminder', icon: '📧' },
                  sms_reminder:   { label: 'SMS Reminder',   icon: '💬' },
                  note:           { label: 'Note',           icon: '📝' },
                };
                const TRIGGER_STATUSES = ['new','contacted','qualified','booked'];
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-2xl p-5 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-lg font-bold">Automated Follow-up Sequences</p>
                          <p className="text-orange-100 text-sm mt-0.5">Drip tasks fire automatically at configured intervals — day 1 call, day 3 email, day 7 final check-in</p>
                        </div>
                        <div className="text-right">
                          <p className="text-3xl font-black">{myFollowupTasks.length}</p>
                          <p className="text-orange-200 text-xs">tasks due</p>
                        </div>
                      </div>
                    </div>

                    {/* View toggle */}
                    <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
                      {[['tasks', `✅ My Tasks${myFollowupTasks.length > 0 ? ` (${myFollowupTasks.length})` : ''}`], ['sequences','⚙️ Sequences']].map(([id, label]) => (
                        <button key={id} onClick={() => setFollowupView(id)}
                          className={`text-xs font-semibold px-4 py-2 rounded-lg transition-colors ${followupView === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* ── My Tasks ── */}
                    {followupView === 'tasks' && (
                      <div className="space-y-3">
                        {!followupTasksFetched ? (
                          <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-orange-400" /></div>
                        ) : myFollowupTasks.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                            <p className="text-3xl mb-2">📭</p>
                            <p className="text-sm font-semibold text-gray-700">No follow-up tasks due</p>
                            <p className="text-xs text-gray-400 mt-1">Tasks appear here when a sequence step fires for one of your leads.</p>
                          </div>
                        ) : myFollowupTasks.map(task => {
                          const meta = STEP_TYPE_META[task.step_type] || STEP_TYPE_META.task;
                          const overdue = new Date(task.due_at) < new Date();
                          return (
                            <div key={task.id} className={`bg-white rounded-2xl border shadow-sm p-5 ${overdue ? 'border-red-200' : 'border-gray-200'}`}>
                              <div className="flex items-start gap-3">
                                <span className="text-xl shrink-0">{meta.icon}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="text-sm font-bold text-gray-900">{task.title}</p>
                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-semibold">{meta.label}</span>
                                    {overdue && <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-100 text-red-600 font-semibold">Overdue</span>}
                                  </div>
                                  <p className="text-xs text-gray-500 mt-1">
                                    Lead: <strong className="text-gray-800">{task.lead_name || '—'}</strong>
                                    {task.lead_phone && ` · ${task.lead_phone}`}
                                    {task.case_type && ` · ${task.case_type}`}
                                  </p>
                                  {task.body && <p className="text-xs text-gray-400 mt-1">{task.body}</p>}
                                  <p className="text-xs text-gray-300 mt-1">
                                    Due {new Date(task.due_at).toLocaleDateString()} · Sequence: {task.sequence_name}
                                  </p>
                                  <div className="flex gap-2 mt-3">
                                    <button onClick={() => completeFollowupTask(task.id, 'done')}
                                      className="text-xs bg-green-600 hover:bg-green-700 text-white font-semibold px-3 py-1.5 rounded-lg transition-colors">
                                      ✓ Done
                                    </button>
                                    <button onClick={() => completeFollowupTask(task.id, 'skipped')}
                                      className="text-xs border border-gray-200 text-gray-400 hover:text-gray-600 px-3 py-1.5 rounded-lg transition-colors">
                                      Skip
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* ── Sequences (admin) ── */}
                    {followupView === 'sequences' && (
                      <div className="space-y-4">
                        {attorney?.is_firm_admin && (
                          <div className="flex justify-end">
                            <button onClick={() => setShowSeqForm(f => !f)}
                              className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors">
                              + New Sequence
                            </button>
                          </div>
                        )}

                        {/* Create sequence form */}
                        {showSeqForm && (
                          <div className="bg-white rounded-2xl border border-orange-200 p-5 shadow-sm space-y-4">
                            <p className="text-sm font-bold text-gray-900">New Follow-up Sequence</p>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="col-span-2">
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Name *</label>
                                <input value={seqDraft.name} onChange={e => setSeqDraft(p => ({ ...p, name: e.target.value }))}
                                  placeholder="e.g. Personal Injury 7-Day Drip"
                                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
                              </div>
                              <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Trigger on status</label>
                                <select value={seqDraft.trigger_status} onChange={e => setSeqDraft(p => ({ ...p, trigger_status: e.target.value }))}
                                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-300">
                                  {TRIGGER_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
                                </select>
                              </div>
                              <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Case type filter (optional)</label>
                                <input value={seqDraft.case_type_slug} onChange={e => setSeqDraft(p => ({ ...p, case_type_slug: e.target.value }))}
                                  placeholder="blank = all"
                                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
                              </div>
                              <div className="col-span-2 flex items-center gap-3">
                                <button onClick={() => setSeqDraft(p => ({ ...p, auto_enroll: !p.auto_enroll }))}
                                  className={`relative w-10 h-5 rounded-full transition-colors ${seqDraft.auto_enroll ? 'bg-orange-500' : 'bg-gray-300'}`}>
                                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${seqDraft.auto_enroll ? 'translate-x-5' : ''}`} />
                                </button>
                                <span className="text-xs text-gray-600 font-semibold">Auto-enroll new leads matching this filter</span>
                              </div>
                            </div>

                            {/* Steps builder */}
                            <div>
                              <p className="text-xs font-bold text-gray-700 mb-2">Steps</p>
                              {seqDraft.steps.length === 0 && <p className="text-xs text-gray-400 mb-2">No steps yet — add at least one below.</p>}
                              <div className="space-y-1.5 mb-3">
                                {seqDraft.steps.map((step, i) => (
                                  <div key={i} className="flex items-center gap-2 bg-orange-50 rounded-xl px-3 py-2">
                                    <span className="text-base">{STEP_TYPE_META[step.step_type]?.icon}</span>
                                    <span className="text-xs font-semibold text-gray-700 w-14 shrink-0">Day {step.day_offset}</span>
                                    <span className="text-xs text-gray-600 flex-1 truncate">{step.title}</span>
                                    <button onClick={() => removeSeqStep(i)} className="text-red-300 hover:text-red-500 text-lg leading-none">×</button>
                                  </div>
                                ))}
                              </div>
                              <div className="flex flex-wrap gap-2 items-end">
                                <div>
                                  <label className="text-[11px] font-semibold text-gray-400 uppercase mb-1 block">Day</label>
                                  <input type="number" min="0" value={seqStepDraft.day_offset}
                                    onChange={e => setSeqStepDraft(p => ({ ...p, day_offset: e.target.value }))}
                                    className="w-16 border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
                                </div>
                                <div>
                                  <label className="text-[11px] font-semibold text-gray-400 uppercase mb-1 block">Type</label>
                                  <select value={seqStepDraft.step_type} onChange={e => setSeqStepDraft(p => ({ ...p, step_type: e.target.value }))}
                                    className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-300">
                                    {Object.entries(STEP_TYPE_META).map(([k,m]) => <option key={k} value={k}>{m.icon} {m.label}</option>)}
                                  </select>
                                </div>
                                <div className="flex-1 min-w-40">
                                  <label className="text-[11px] font-semibold text-gray-400 uppercase mb-1 block">Title</label>
                                  <input value={seqStepDraft.title} onChange={e => setSeqStepDraft(p => ({ ...p, title: e.target.value }))}
                                    placeholder="e.g. Call to check in"
                                    className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
                                </div>
                                <button onClick={addSeqStep} disabled={!seqStepDraft.title.trim()}
                                  className="text-xs bg-orange-100 hover:bg-orange-200 text-orange-700 font-bold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40">
                                  + Add Step
                                </button>
                              </div>
                            </div>

                            <div className="flex gap-2 pt-2 border-t border-gray-100">
                              <button onClick={createFollowupSequence} disabled={!seqDraft.name.trim() || seqDraft.steps.length === 0 || followupSaving}
                                className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors">
                                {followupSaving ? <Loader size={12} className="animate-spin" /> : null} Create Sequence
                              </button>
                              <button onClick={() => setShowSeqForm(false)}
                                className="text-sm text-gray-400 hover:text-gray-600 px-4 py-2 rounded-xl border border-gray-200">Cancel</button>
                            </div>
                          </div>
                        )}

                        {/* Sequence list */}
                        {seqsLoading && !seqsFetched ? (
                          <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-orange-400" /></div>
                        ) : followupSeqs.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                            <p className="text-3xl mb-2">📬</p>
                            <p className="text-sm font-semibold text-gray-700">No follow-up sequences yet</p>
                            <p className="text-xs text-gray-400 mt-1">Create a sequence to automate your attorney follow-up pipeline.</p>
                          </div>
                        ) : followupSeqs.map(seq => (
                          <div key={seq.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="flex items-center gap-3 px-5 py-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-sm font-bold text-gray-900">{seq.name}</p>
                                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${seq.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                                    {seq.active ? 'Active' : 'Paused'}
                                  </span>
                                  {seq.auto_enroll && <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-semibold">Auto-enroll</span>}
                                  {seq.case_type_slug && <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-mono">{seq.case_type_slug}</span>}
                                </div>
                                <p className="text-xs text-gray-400 mt-0.5">
                                  {(seq.steps||[]).length} step{(seq.steps||[]).length !== 1?'s':''} ·
                                  Trigger: {seq.trigger_status} ·
                                  {parseInt(seq.active_enrollments||0)} active enrollment{parseInt(seq.active_enrollments||0)!==1?'s':''}
                                </p>
                                {/* Step timeline */}
                                {(seq.steps||[]).length > 0 && (
                                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                                    {(seq.steps||[]).sort((a,b)=>a.day_offset-b.day_offset).map((step, i) => (
                                      <div key={step.id || i} className="flex items-center gap-1">
                                        <span className="text-[11px] bg-orange-50 border border-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-semibold">
                                          {STEP_TYPE_META[step.step_type]?.icon} Day {step.day_offset}
                                        </span>
                                        {i < (seq.steps||[]).length-1 && <span className="text-gray-200 text-xs">→</span>}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button onClick={() => patchFollowupSequence(seq.id, { active: !seq.active })}
                                  className={`text-xs px-3 py-1.5 rounded-lg font-semibold border transition-colors ${seq.active ? 'border-amber-200 text-amber-600 hover:bg-amber-50' : 'border-green-200 text-green-600 hover:bg-green-50'}`}>
                                  {seq.active ? 'Pause' : 'Resume'}
                                </button>
                                <button onClick={() => deleteFollowupSequence(seq.id)}
                                  className="text-xs px-3 py-1.5 rounded-lg border border-red-100 text-red-400 hover:bg-red-50 transition-colors">
                                  Delete
                                </button>
                              </div>
                            </div>
                            {/* Manual enroll */}
                            <div className="border-t border-gray-50 px-5 py-3 flex items-center gap-2">
                              <span className="text-xs text-gray-400 font-semibold">Enroll lead:</span>
                              <input value={enrollTarget[seq.id]||''} onChange={e => setEnrollTarget(p => ({ ...p, [seq.id]: e.target.value }))}
                                placeholder="Lead token…"
                                className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-300 font-mono" />
                              <button onClick={() => enrollLead(seq.id)} disabled={!enrollTarget[seq.id] || enrollSaving[seq.id]}
                                className="text-xs bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold px-3 py-1.5 rounded-lg transition-colors">
                                {enrollSaving[seq.id] ? <Loader size={10} className="animate-spin inline" /> : 'Enroll'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Availability & OOO view ── */}
              {enterpriseView === 'availability' && (() => {
                const TZ_OPTIONS = [
                  'America/New_York','America/Chicago','America/Denver',
                  'America/Los_Angeles','America/Phoenix','America/Anchorage','Pacific/Honolulu',
                ];
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-teal-600 to-cyan-600 rounded-2xl p-5 text-white">
                      <p className="text-lg font-bold">Attorney Availability</p>
                      <p className="text-teal-100 text-sm mt-0.5">Set working hours, daily lead caps, and out-of-office blocks. The distribution engine skips unavailable attorneys automatically.</p>
                    </div>

                    {/* View toggle (admin) */}
                    {attorney?.is_firm_admin && (
                      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
                        {[['fleet','👥 Firm Overview'],['mine','🙋 My Settings']].map(([id, label]) => (
                          <button key={id} onClick={() => setAvailView(id)}
                            className={`text-xs font-semibold px-4 py-2 rounded-lg transition-colors ${availView === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                            {label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* ── Fleet overview (admin) ── */}
                    {(availView === 'fleet' && attorney?.is_firm_admin) && (
                      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                          <p className="text-sm font-bold text-gray-900">Firm Availability — {new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</p>
                          <button onClick={fetchAvailFleet} disabled={availFleetLoading}
                            className="flex items-center gap-1.5 text-xs text-teal-600 hover:text-teal-700 font-semibold">
                            {availFleetLoading ? <Loader size={11} className="animate-spin" /> : <RefreshCw size={11} />} Refresh
                          </button>
                        </div>
                        {availFleetLoading && !availFleetFetched ? (
                          <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-teal-400" /></div>
                        ) : availFleet.length === 0 ? (
                          <p className="text-sm text-gray-400 text-center py-10">No attorney data.</p>
                        ) : (
                          <div className="divide-y divide-gray-50">
                            {availFleet.map(a => {
                              const isOOO = (a.ooo_blocks || []).some(o => {
                                const today = new Date().toISOString().slice(0,10);
                                return o.start_date <= today && o.end_date >= today;
                              });
                              const notAccepting = a.accepting_leads === false;
                              const atCap = a.daily_lead_cap != null && parseInt(a.leads_today,10) >= a.daily_lead_cap;
                              const status = isOOO ? 'ooo' : notAccepting ? 'paused' : atCap ? 'capped' : 'available';
                              const statusMeta = {
                                available: { label: 'Available',    dot: 'bg-green-400' },
                                ooo:       { label: 'Out of Office', dot: 'bg-red-400' },
                                paused:    { label: 'Paused',       dot: 'bg-amber-400' },
                                capped:    { label: 'At Cap',        dot: 'bg-orange-400' },
                              }[status];
                              return (
                                <div key={a.attorney_token} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50">
                                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusMeta.dot}`} />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-semibold text-gray-800">{a.name}</p>
                                      <span className="text-[11px] text-gray-400">{a.role || 'associate'}</span>
                                    </div>
                                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-xs text-gray-400">
                                      <span>{statusMeta.label}</span>
                                      {a.daily_lead_cap && <span>{a.leads_today ?? 0}/{a.daily_lead_cap} leads today</span>}
                                      {isOOO && (a.ooo_blocks||[]).filter(o => {
                                        const today = new Date().toISOString().slice(0,10);
                                        return o.start_date <= today && o.end_date >= today;
                                      }).map(o => (
                                        <span key={o.id}>OOO until {new Date(o.end_date).toLocaleDateString()}{o.reason ? ` — ${o.reason}` : ''}</span>
                                      ))}
                                      {a.working_hours?.length > 0 && (
                                        <span>{a.working_hours.map(h => WEEKDAYS[h.day]).join('/')} {a.working_hours[0]?.start}–{a.working_hours[0]?.end}</span>
                                      )}
                                    </div>
                                  </div>
                                  {(a.ooo_blocks||[]).filter(o => {
                                    const today = new Date().toISOString().slice(0,10);
                                    return o.end_date >= today && o.backup_attorney;
                                  }).map(o => {
                                    const backup = availFleet.find(x => x.attorney_token === o.backup_attorney);
                                    return backup ? (
                                      <span key={o.id} className="text-[11px] text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">→ {backup.name}</span>
                                    ) : null;
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ── My settings ── */}
                    {(availView === 'mine' || !attorney?.is_firm_admin) && (
                      <div className="space-y-4">
                        {/* Accepting leads toggle + daily cap */}
                        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
                          <p className="text-sm font-bold text-gray-900">Lead Reception</p>
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-semibold text-gray-800">Accepting leads</p>
                              <p className="text-xs text-gray-400 mt-0.5">When off, the distribution engine skips you entirely</p>
                            </div>
                            <button onClick={() => setAvailDraft(p => ({ ...p, accepting_leads: !p.accepting_leads }))}
                              className={`relative w-11 h-6 rounded-full transition-colors ${availDraft.accepting_leads ? 'bg-teal-500' : 'bg-gray-300'}`}>
                              <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${availDraft.accepting_leads ? 'translate-x-5' : ''}`} />
                            </button>
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Daily lead cap (blank = unlimited)</label>
                            <input type="number" min="1" value={availDraft.daily_lead_cap}
                              onChange={e => setAvailDraft(p => ({ ...p, daily_lead_cap: e.target.value }))}
                              placeholder="e.g. 10"
                              className="w-36 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300" />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Timezone</label>
                            <select value={availDraft.timezone} onChange={e => setAvailDraft(p => ({ ...p, timezone: e.target.value }))}
                              className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-300">
                              {TZ_OPTIONS.map(tz => <option key={tz} value={tz}>{tz.replace('America/','').replace('_',' ')}</option>)}
                            </select>
                          </div>
                        </div>

                        {/* Working hours */}
                        <div className="bg-white rounded-2xl border border-gray-200 p-5">
                          <p className="text-sm font-bold text-gray-900 mb-1">Working Hours</p>
                          <p className="text-xs text-gray-400 mb-4">Leads will only be routed to you during these hours. Leave all days unchecked to be available 24/7.</p>
                          <div className="space-y-2">
                            {WEEKDAYS.map((day, i) => {
                              const slot = availDraft.working_hours.find(h => h.day === i);
                              return (
                                <div key={i} className="flex items-center gap-3">
                                  <button onClick={() => toggleWorkingHour(i)}
                                    className={`w-12 text-xs font-bold py-1.5 rounded-lg border transition-colors ${slot ? 'bg-teal-500 text-white border-teal-500' : 'border-gray-200 text-gray-400 hover:border-teal-300'}`}>
                                    {day}
                                  </button>
                                  {slot && (
                                    <>
                                      <input type="time" value={slot.start}
                                        onChange={e => updateWorkingHourTime(i, 'start', e.target.value)}
                                        className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-teal-300" />
                                      <span className="text-xs text-gray-400">to</span>
                                      <input type="time" value={slot.end}
                                        onChange={e => updateWorkingHourTime(i, 'end', e.target.value)}
                                        className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-teal-300" />
                                    </>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          <button onClick={saveAvailability} disabled={availSaving}
                            className="mt-4 flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-bold px-5 py-2 rounded-xl transition-colors">
                            {availSaving ? <Loader size={12} className="animate-spin" /> : null} Save Settings
                          </button>
                        </div>

                        {/* OOO blocks */}
                        <div className="bg-white rounded-2xl border border-gray-200 p-5">
                          <p className="text-sm font-bold text-gray-900 mb-4">Out-of-Office Blocks</p>

                          {/* Add OOO */}
                          <div className="grid grid-cols-2 gap-3 mb-4">
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">From</label>
                              <input type="date" value={oooDraft.start_date} onChange={e => setOooDraft(p => ({ ...p, start_date: e.target.value }))}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">To</label>
                              <input type="date" value={oooDraft.end_date} onChange={e => setOooDraft(p => ({ ...p, end_date: e.target.value }))}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Reason (optional)</label>
                              <input value={oooDraft.reason} onChange={e => setOooDraft(p => ({ ...p, reason: e.target.value }))}
                                placeholder="Vacation, trial, conference…"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Backup attorney (optional)</label>
                              <select value={oooDraft.backup_attorney} onChange={e => setOooDraft(p => ({ ...p, backup_attorney: e.target.value }))}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-300">
                                <option value="">None</option>
                                {enterpriseAttorneys.filter(a => a.attorney_token !== attorney?.attorney_token).map(a => (
                                  <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <button onClick={addOOO} disabled={!oooDraft.start_date || !oooDraft.end_date || oooSaving}
                            className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors mb-5">
                            {oooSaving ? <Loader size={12} className="animate-spin" /> : null} Add OOO Block
                          </button>

                          {/* Existing OOO */}
                          {myOOO.length === 0 ? (
                            <p className="text-xs text-gray-400">No upcoming out-of-office blocks.</p>
                          ) : (
                            <div className="space-y-2">
                              {myOOO.map(o => (
                                <div key={o.id} className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-xl px-4 py-2.5">
                                  <div>
                                    <p className="text-sm font-semibold text-amber-900">
                                      {new Date(o.start_date + 'T12:00:00').toLocaleDateString()} – {new Date(o.end_date + 'T12:00:00').toLocaleDateString()}
                                    </p>
                                    <p className="text-xs text-amber-600 mt-0.5">
                                      {o.reason || 'No reason given'}
                                      {o.backup_attorney && ` · Backup: ${enterpriseAttorneys.find(a => a.attorney_token===o.backup_attorney)?.name || o.backup_attorney}`}
                                    </p>
                                  </div>
                                  <button onClick={() => deleteOOO(o.id)}
                                    className="text-amber-300 hover:text-red-400 text-lg leading-none transition-colors">×</button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Conflict of Interest view ── */}
              {enterpriseView === 'conflicts' && (() => {
                const PARTY_TYPE_META = {
                  client:   { label: 'Client',   color: 'bg-blue-100 text-blue-700' },
                  opposing: { label: 'Opposing',  color: 'bg-red-100 text-red-700' },
                  witness:  { label: 'Witness',   color: 'bg-amber-100 text-amber-700' },
                  other:    { label: 'Other',     color: 'bg-gray-100 text-gray-500' },
                };
                return (
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-red-600 to-rose-600 rounded-2xl p-5 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-lg font-bold">Conflict of Interest Screening</p>
                          <p className="text-red-100 text-sm mt-0.5">Every incoming lead is automatically checked against your client and opposing-party database</p>
                        </div>
                        <div className="text-right">
                          <p className="text-3xl font-black">{conflictHits.length}</p>
                          <p className="text-red-200 text-xs">unresolved hits</p>
                        </div>
                      </div>
                    </div>

                    {/* Sub-tabs */}
                    <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
                      {[['hits','🚨 Hits'],['parties','📋 Parties'],['search','🔍 Search']].map(([id, label]) => (
                        <button key={id} onClick={() => setConflictTab(id)}
                          className={`text-xs font-semibold px-4 py-2 rounded-lg transition-colors ${conflictTab === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                          {label}{id === 'hits' && conflictHits.length > 0 ? ` (${conflictHits.length})` : ''}{id === 'parties' ? ` (${conflictPartyTotal})` : ''}
                        </button>
                      ))}
                    </div>

                    {/* ── Hits tab ── */}
                    {conflictTab === 'hits' && (
                      <div className="space-y-3">
                        {conflictHitsLoading && !conflictHitsFetched ? (
                          <div className="flex justify-center py-12"><Loader size={20} className="animate-spin text-red-400" /></div>
                        ) : conflictHits.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                            <p className="text-3xl mb-2">✅</p>
                            <p className="text-sm font-semibold text-gray-700">No unresolved conflict hits</p>
                            <p className="text-xs text-gray-400 mt-1">New hits appear here automatically when an incoming lead matches a party in your database.</p>
                          </div>
                        ) : conflictHits.map(hit => {
                          const ptMeta = PARTY_TYPE_META[hit.party_type] || PARTY_TYPE_META.other;
                          const isResolving = conflictResolvingId === hit.id;
                          return (
                            <div key={hit.id} className="bg-white rounded-2xl border border-red-200 shadow-sm p-5">
                              <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-lg shrink-0">⚠️</div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="text-sm font-bold text-gray-900">Conflict: <span className="text-red-700">{hit.lead_name || '—'}</span> matches <span className="text-red-700">{hit.party_full_name}</span></p>
                                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${ptMeta.color}`}>{ptMeta.label}</span>
                                  </div>
                                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                    <span>Match on <strong>{hit.match_field}</strong>: {hit.match_value}</span>
                                    {hit.case_ref && <span>Case ref: {hit.case_ref}</span>}
                                    {hit.party_case_type && <span>Case type: {hit.party_case_type}</span>}
                                    <span>Lead phone: {hit.lead_phone || '—'}</span>
                                    <span>Detected: {new Date(hit.created_at).toLocaleDateString()}</span>
                                  </div>
                                  {isResolving ? (
                                    <div className="mt-3 space-y-2">
                                      <textarea value={conflictResolution}
                                        onChange={e => setConflictResolution(e.target.value)}
                                        placeholder="Resolution notes (e.g. 'Different person — same name confirmed by DOB', 'Conflict confirmed — lead declined')"
                                        rows={2}
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300 resize-none" />
                                      <div className="flex gap-2">
                                        <button onClick={() => resolveConflictHit(hit.id)}
                                          className="text-xs bg-green-600 hover:bg-green-700 text-white font-semibold px-3 py-1.5 rounded-lg transition-colors">
                                          Mark Resolved
                                        </button>
                                        <button onClick={() => { setConflictResolvingId(null); setConflictResolution(''); }}
                                          className="text-xs text-gray-400 hover:text-gray-600 px-3 py-1.5 rounded-lg border border-gray-200">
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button onClick={() => { setConflictResolvingId(hit.id); setConflictResolution(''); }}
                                      className="mt-2 text-xs text-green-600 hover:text-green-700 font-semibold underline">
                                      Resolve →
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* ── Parties tab ── */}
                    {conflictTab === 'parties' && (
                      <div className="space-y-4">
                        {/* Filter + add bar */}
                        <div className="bg-white rounded-2xl border border-gray-200 p-4">
                          <div className="flex flex-wrap items-end gap-3">
                            <div className="flex-1 min-w-40">
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Search</label>
                              <input value={conflictPartyFilter.q}
                                onChange={e => setConflictPartyFilter(p => ({ ...p, q: e.target.value }))}
                                onKeyDown={e => e.key === 'Enter' && fetchConflictParties()}
                                placeholder="Name, phone, or email…"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Type</label>
                              <select value={conflictPartyFilter.party_type}
                                onChange={e => setConflictPartyFilter(p => ({ ...p, party_type: e.target.value }))}
                                className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-300">
                                <option value="">All types</option>
                                {Object.entries(PARTY_TYPE_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                              </select>
                            </div>
                            <button onClick={() => fetchConflictParties(conflictPartyFilter, 0)} disabled={conflictLoading}
                              className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors">
                              {conflictLoading ? <Loader size={12} className="animate-spin" /> : null} Search
                            </button>
                            <button onClick={() => setConflictPartyForm(f => !f)}
                              className="flex items-center gap-1.5 border border-red-200 text-red-600 hover:bg-red-50 text-sm font-semibold px-4 py-2 rounded-xl transition-colors">
                              + Add Party
                            </button>
                          </div>

                          {/* Add party form */}
                          {conflictPartyForm && (
                            <div className="mt-4 pt-4 border-t border-gray-100">
                              <p className="text-xs font-bold text-gray-700 mb-3">New Conflict Party</p>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="col-span-2">
                                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Full Name *</label>
                                  <input value={conflictPartyDraft.full_name} onChange={e => setConflictPartyDraft(p => ({ ...p, full_name: e.target.value }))}
                                    placeholder="Legal full name"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Party Type</label>
                                  <select value={conflictPartyDraft.party_type} onChange={e => setConflictPartyDraft(p => ({ ...p, party_type: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-300">
                                    {Object.entries(PARTY_TYPE_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                                  </select>
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Case Reference</label>
                                  <input value={conflictPartyDraft.case_ref} onChange={e => setConflictPartyDraft(p => ({ ...p, case_ref: e.target.value }))}
                                    placeholder="e.g. 2024-CV-00123"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Phone</label>
                                  <input value={conflictPartyDraft.phone} onChange={e => setConflictPartyDraft(p => ({ ...p, phone: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Email</label>
                                  <input value={conflictPartyDraft.email} onChange={e => setConflictPartyDraft(p => ({ ...p, email: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                                </div>
                                <div className="col-span-2">
                                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Aliases (comma-separated)</label>
                                  <input value={conflictPartyDraft.aliases} onChange={e => setConflictPartyDraft(p => ({ ...p, aliases: e.target.value }))}
                                    placeholder="e.g. Bob Smith, Robert Smith Jr."
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                                </div>
                                <div className="col-span-2">
                                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Notes</label>
                                  <textarea value={conflictPartyDraft.notes} onChange={e => setConflictPartyDraft(p => ({ ...p, notes: e.target.value }))}
                                    rows={2} placeholder="Internal notes about this party…"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300 resize-none" />
                                </div>
                              </div>
                              <div className="flex gap-2 mt-3">
                                <button onClick={addConflictParty} disabled={!conflictPartyDraft.full_name.trim() || conflictSaving}
                                  className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors">
                                  {conflictSaving ? <Loader size={12} className="animate-spin" /> : null} Add Party
                                </button>
                                <button onClick={() => setConflictPartyForm(false)}
                                  className="text-sm text-gray-400 hover:text-gray-600 px-4 py-2 rounded-xl border border-gray-200">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Party list */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
                            <p className="text-sm font-bold text-gray-900">{conflictPartyTotal.toLocaleString()} parties</p>
                          </div>
                          {conflictLoading && !conflictFetched ? (
                            <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-red-300" /></div>
                          ) : conflictParties.length === 0 ? (
                            <p className="text-sm text-gray-400 text-center py-10">No parties in the conflict database. Add clients and opposing parties above.</p>
                          ) : (
                            <div className="divide-y divide-gray-50">
                              {conflictParties.map(p => {
                                const meta = PARTY_TYPE_META[p.party_type] || PARTY_TYPE_META.other;
                                return (
                                  <div key={p.id} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <p className="text-sm font-semibold text-gray-800">{p.full_name}</p>
                                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${meta.color}`}>{meta.label}</span>
                                        {!p.active && <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-400">Inactive</span>}
                                      </div>
                                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-xs text-gray-400">
                                        {p.phone && <span>{p.phone}</span>}
                                        {p.email && <span>{p.email}</span>}
                                        {p.case_ref && <span>#{p.case_ref}</span>}
                                        {p.aliases?.length > 0 && <span>aka: {p.aliases.join(', ')}</span>}
                                      </div>
                                    </div>
                                    <button onClick={() => deleteConflictParty(p.id)}
                                      className="text-red-300 hover:text-red-500 text-lg leading-none transition-colors shrink-0">×</button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {conflictPartyTotal > 50 && (
                            <div className="flex items-center justify-center gap-3 px-5 py-3 border-t border-gray-100">
                              <button onClick={() => { const p = Math.max(0, conflictPartyPage-1); setConflictPartyPage(p); fetchConflictParties(conflictPartyFilter, p); }}
                                disabled={conflictPartyPage === 0}
                                className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:border-red-300 disabled:opacity-40">← Prev</button>
                              <span className="text-xs text-gray-400">Page {conflictPartyPage+1}</span>
                              <button onClick={() => { const p = conflictPartyPage+1; setConflictPartyPage(p); fetchConflictParties(conflictPartyFilter, p); }}
                                disabled={(conflictPartyPage+1)*50 >= conflictPartyTotal}
                                className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:border-red-300 disabled:opacity-40">Next →</button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* ── Manual search tab ── */}
                    {conflictTab === 'search' && (
                      <div className="space-y-4">
                        <div className="bg-white rounded-2xl border border-gray-200 p-5">
                          <p className="text-sm font-bold text-gray-900 mb-4">Manual Conflict Search</p>
                          <p className="text-xs text-gray-500 mb-4">Check a potential client before engagement — enter any combination of name, phone, or email.</p>
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Full Name</label>
                              <input value={conflictSearch.name} onChange={e => setConflictSearch(p => ({ ...p, name: e.target.value }))}
                                placeholder="John Smith"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Phone</label>
                              <input value={conflictSearch.phone} onChange={e => setConflictSearch(p => ({ ...p, phone: e.target.value }))}
                                placeholder="555-000-1234"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Email</label>
                              <input value={conflictSearch.email} onChange={e => setConflictSearch(p => ({ ...p, email: e.target.value }))}
                                placeholder="john@example.com"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300" />
                            </div>
                          </div>
                          <button onClick={runConflictSearch} disabled={(!conflictSearch.name && !conflictSearch.phone && !conflictSearch.email) || conflictSearching}
                            className="mt-4 flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-bold px-5 py-2 rounded-xl transition-colors">
                            {conflictSearching ? <Loader size={12} className="animate-spin" /> : '🔍'} Run Conflict Check
                          </button>

                          {conflictSearchResult && (
                            <div className={`mt-4 rounded-xl p-4 ${conflictSearchResult.clear ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                              {conflictSearchResult.clear ? (
                                <div className="flex items-center gap-2 text-green-700">
                                  <span className="text-lg">✅</span>
                                  <p className="text-sm font-bold">Clear — no conflicts found</p>
                                </div>
                              ) : (
                                <div>
                                  <div className="flex items-center gap-2 text-red-700 mb-3">
                                    <span className="text-lg">⚠️</span>
                                    <p className="text-sm font-bold">{conflictSearchResult.hits.length} potential conflict{conflictSearchResult.hits.length !== 1 ? 's' : ''} found</p>
                                  </div>
                                  <div className="space-y-2">
                                    {conflictSearchResult.hits.map((h, i) => (
                                      <div key={i} className="bg-white rounded-lg px-3 py-2 border border-red-100">
                                        <p className="text-xs font-semibold text-red-800">Match on {h.match_field}: <span className="font-mono">{h.match_value}</span></p>
                                        <p className="text-xs text-gray-500 mt-0.5">Party: <strong>{h.party?.full_name}</strong> · Type: {h.match_type}{h.party?.case_ref ? ` · Case: ${h.party.case_ref}` : ''}</p>
                                      </div>
                                    ))}
                                  </div>
                                  <p className="text-xs text-red-600 mt-3 font-semibold">⚠ Review with supervising attorney before engagement per Model Rules 1.7–1.9.</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Ethics guidance */}
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
                          <p className="text-sm font-bold text-amber-900 mb-2">Ethical Obligations Reference</p>
                          <div className="space-y-1.5 text-xs text-amber-800">
                            <p><strong>ABA Model Rule 1.7</strong> — Current clients: a lawyer shall not represent a client if the representation creates a concurrent conflict.</p>
                            <p><strong>ABA Model Rule 1.9</strong> — Former clients: a lawyer who has formerly represented a client shall not represent another adverse party in a substantially related matter.</p>
                            <p><strong>ABA Model Rule 1.10</strong> — Imputed conflicts: conflict of one lawyer in a firm is generally imputed to all other lawyers in the firm.</p>
                            <p className="pt-1 border-t border-amber-200 mt-1">This tool screens for potential conflicts only. A qualified attorney must review all flagged results. This does not constitute legal ethics advice.</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Escalation Workflows view ── */}
              {enterpriseView === 'escalation' && (() => {
                const TRIGGER_LABELS = {
                  unclaimed:              'Lead Unclaimed',
                  no_contact_after_claim: 'No Contact After Claim',
                  no_update:              'No Update',
                };
                const NOTIFY_LABELS = {
                  firm_admin:       'Firm Admin',
                  next_in_rotation: 'Next in Rotation',
                  custom_email:     'Custom Email',
                };
                const TRIGGER_DESC = {
                  unclaimed:              'Lead has not been claimed by any attorney',
                  no_contact_after_claim: 'Lead was claimed but first contact never made',
                  no_update:              'Claimed lead has had no status change',
                };
                const isAdmin = attorney?.is_firm_admin;

                return (
                  <div className="space-y-4">
                    {/* Stale leads alert */}
                    {escalationStale.length > 0 && (
                      <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
                        <p className="text-sm font-bold text-red-800 mb-3">
                          {escalationStale.length} lead{escalationStale.length !== 1 ? 's' : ''} currently matching escalation rules
                        </p>
                        <div className="space-y-2">
                          {escalationStale.slice(0, 8).map(l => (
                            <div key={l.lead_token} className="flex items-center justify-between bg-white rounded-xl border border-red-100 px-4 py-2.5">
                              <div className="flex items-center gap-3">
                                <span className="text-red-500 text-lg">⚡</span>
                                <div>
                                  <p className="text-sm font-semibold text-gray-900">{l.name || 'Unknown caller'}</p>
                                  <p className="text-xs text-gray-400">{l.case_type || 'Unknown type'} · {l.office_name || 'Unassigned office'}</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-xs font-bold text-red-600">{l.hours_elapsed}h elapsed</p>
                                <p className="text-[11px] text-gray-400">{TRIGGER_LABELS[l.trigger_type] || l.trigger_type} · rule: {l.rule_name}</p>
                                {l.attorney_name && <p className="text-[11px] text-gray-400">Assigned: {l.attorney_name}</p>}
                              </div>
                            </div>
                          ))}
                          {escalationStale.length > 8 && (
                            <p className="text-xs text-red-500 text-center pt-1">+{escalationStale.length - 8} more</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Rules list */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                        <div>
                          <p className="text-sm font-bold text-gray-900">Escalation Rules</p>
                          <p className="text-xs text-gray-400 mt-0.5">Auto-alert when leads stall — runs every 30 minutes</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={fetchEscalation} disabled={escalationLoading}
                            className="flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-800 font-semibold transition-colors disabled:opacity-50">
                            <RefreshCw size={12} className={escalationLoading ? 'animate-spin' : ''} /> Refresh
                          </button>
                          {isAdmin && (
                            <button onClick={() => setShowNewRuleForm(v => !v)}
                              className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors">
                              <Plus size={13} /> Add Rule
                            </button>
                          )}
                        </div>
                      </div>

                      {/* New rule form */}
                      {showNewRuleForm && isAdmin && (
                        <div className="border-b border-gray-100 bg-violet-50 p-5 space-y-4">
                          <p className="text-xs font-bold text-violet-800 uppercase tracking-wide">New Escalation Rule</p>
                          <div className="grid sm:grid-cols-2 gap-4">
                            <div>
                              <label className="text-xs font-semibold text-gray-600 block mb-1">Rule Name</label>
                              <input type="text" value={newRule.rule_name}
                                onChange={e => setNewRule(p => ({ ...p, rule_name: e.target.value }))}
                                placeholder="e.g. Unclaimed after 2 hours"
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-600 block mb-1">Trigger</label>
                              <select value={newRule.trigger_type}
                                onChange={e => setNewRule(p => ({ ...p, trigger_type: e.target.value }))}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                                {Object.entries(TRIGGER_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
                              </select>
                              <p className="text-[11px] text-gray-400 mt-1">{TRIGGER_DESC[newRule.trigger_type]}</p>
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-600 block mb-1">Threshold (hours)</label>
                              <input type="number" min="0.5" step="0.5" value={newRule.threshold_hours}
                                onChange={e => setNewRule(p => ({ ...p, threshold_hours: e.target.value }))}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-600 block mb-1">Notify</label>
                              <select value={newRule.notify_target}
                                onChange={e => setNewRule(p => ({ ...p, notify_target: e.target.value }))}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                                {Object.entries(NOTIFY_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
                              </select>
                            </div>
                            {newRule.notify_target === 'custom_email' && (
                              <div className="sm:col-span-2">
                                <label className="text-xs font-semibold text-gray-600 block mb-1">Custom Email Address</label>
                                <input type="email" value={newRule.notify_email}
                                  onChange={e => setNewRule(p => ({ ...p, notify_email: e.target.value }))}
                                  placeholder="escalation@yourfirm.com"
                                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                              </div>
                            )}
                            <div>
                              <label className="text-xs font-semibold text-gray-600 block mb-1">Office (optional)</label>
                              <select value={newRule.office_id}
                                onChange={e => setNewRule(p => ({ ...p, office_id: e.target.value }))}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                                <option value="">All offices</option>
                                {enterpriseOffices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                              </select>
                            </div>
                          </div>
                          <div className="flex gap-2 justify-end">
                            <button onClick={() => setShowNewRuleForm(false)}
                              className="text-sm text-gray-500 hover:text-gray-700 font-semibold px-4 py-2">
                              Cancel
                            </button>
                            <button onClick={createEscalationRule} disabled={escalationSaving || !newRule.rule_name.trim()}
                              className="bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-bold px-5 py-2 rounded-xl transition-colors">
                              {escalationSaving ? 'Saving…' : 'Create Rule'}
                            </button>
                          </div>
                        </div>
                      )}

                      {escalationLoading && escalationRules.length === 0 ? (
                        <div className="flex justify-center py-12"><Loader size={20} className="animate-spin text-violet-400" /></div>
                      ) : escalationRules.length === 0 ? (
                        <div className="flex flex-col items-center py-12 gap-2">
                          <span className="text-4xl">⚡</span>
                          <p className="text-sm text-gray-600 font-semibold">No escalation rules yet</p>
                          <p className="text-xs text-gray-400">Rules alert you when leads go stale — unclaimed, uncontacted, or inactive.</p>
                          {isAdmin && (
                            <button onClick={() => setShowNewRuleForm(true)}
                              className="mt-2 text-xs font-semibold text-violet-600 hover:text-violet-800">
                              + Create your first rule
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {escalationRules.map(rule => {
                            const staleCount = escalationStale.filter(l => l.rule_id === rule.id).length;
                            return (
                              <div key={rule.id} className={`flex items-center gap-4 px-5 py-4 ${!rule.active ? 'opacity-50' : ''}`}>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-0.5">
                                    <p className="text-sm font-bold text-gray-900 truncate">{rule.rule_name}</p>
                                    {staleCount > 0 && (
                                      <span className="text-[11px] bg-red-100 text-red-600 font-bold px-2 py-0.5 rounded-full">
                                        {staleCount} stale now
                                      </span>
                                    )}
                                    {!rule.active && (
                                      <span className="text-[11px] bg-gray-100 text-gray-400 font-semibold px-2 py-0.5 rounded-full">Paused</span>
                                    )}
                                  </div>
                                  <p className="text-xs text-gray-500">
                                    <span className="font-semibold text-gray-700">{TRIGGER_LABELS[rule.trigger_type] || rule.trigger_type}</span>
                                    {' · '}{rule.threshold_hours}h threshold
                                    {' · '}Notify: {NOTIFY_LABELS[rule.notify_target] || rule.notify_target}
                                    {rule.notify_target === 'custom_email' && rule.notify_email ? ` (${rule.notify_email})` : ''}
                                    {rule.office_name ? ` · ${rule.office_name}` : ' · All offices'}
                                  </p>
                                  {parseInt(rule.events_24h) > 0 && (
                                    <p className="text-[11px] text-orange-500 mt-0.5">{rule.events_24h} escalation{rule.events_24h !== 1 ? 's' : ''} in last 24h</p>
                                  )}
                                </div>
                                {isAdmin && (
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <button
                                      onClick={() => toggleEscalationRule(rule.id, !rule.active)}
                                      className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors ${
                                        rule.active
                                          ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                          : 'bg-green-100 text-green-700 hover:bg-green-200'
                                      }`}>
                                      {rule.active ? 'Pause' : 'Resume'}
                                    </button>
                                    <button onClick={() => { if (window.confirm(`Delete rule "${rule.rule_name}"?`)) deleteEscalationRule(rule.id); }}
                                      className="text-xs text-red-400 hover:text-red-600 font-semibold transition-colors px-2 py-1.5">
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Recent escalation events */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                        <p className="text-sm font-bold text-gray-900">Recent Escalation Events</p>
                        <button onClick={fetchEscalationEvents} disabled={escalationEventsLoading}
                          className="flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-800 font-semibold transition-colors disabled:opacity-50">
                          <RefreshCw size={12} className={escalationEventsLoading ? 'animate-spin' : ''} />
                          {escalationEvents.length === 0 ? 'Load events' : 'Refresh'}
                        </button>
                      </div>
                      {escalationEventsLoading ? (
                        <div className="flex justify-center py-8"><Loader size={18} className="animate-spin text-violet-400" /></div>
                      ) : escalationEvents.length === 0 ? (
                        <div className="flex flex-col items-center py-8 gap-1">
                          <p className="text-sm text-gray-400">No escalation events yet</p>
                          <p className="text-xs text-gray-300">Events appear here when rules fire</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 bg-gray-50">
                                {['Rule', 'Trigger', 'Lead', 'Hours Elapsed', 'Notified', 'Time'].map(h => (
                                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-2.5">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {escalationEvents.slice(0, 50).map(ev => (
                                <tr key={ev.id} className="hover:bg-gray-50 transition-colors">
                                  <td className="px-4 py-3 text-xs font-semibold text-gray-700 truncate max-w-[120px]">{ev.rule_name || '—'}</td>
                                  <td className="px-4 py-3">
                                    <span className="text-[11px] bg-orange-100 text-orange-700 font-semibold px-2 py-0.5 rounded-full">
                                      {TRIGGER_LABELS[ev.trigger_type] || ev.trigger_type || '—'}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-xs font-mono text-gray-400">{ev.lead_token?.slice(-8) || '—'}</td>
                                  <td className="px-4 py-3 text-xs font-bold text-red-500">{ev.hours_elapsed != null ? `${ev.hours_elapsed}h` : '—'}</td>
                                  <td className="px-4 py-3 text-xs text-gray-400 truncate max-w-[140px]">{ev.notified_email || '—'}</td>
                                  <td className="px-4 py-3 text-xs text-gray-400">{ev.created_at ? new Date(ev.created_at).toLocaleString() : '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ── AI Scoring view ── */}
              {enterpriseView === 'scoring' && (() => {
                const TIER_META = {
                  hot:          { label: '🔥 Hot',          bg: 'bg-red-100',    text: 'text-red-700',    bar: 'bg-red-500'    },
                  warm:         { label: '🌡️ Warm',         bg: 'bg-orange-100', text: 'text-orange-700', bar: 'bg-orange-400' },
                  cold:         { label: '❄️ Cold',          bg: 'bg-blue-100',   text: 'text-blue-700',   bar: 'bg-blue-400'   },
                  disqualified: { label: '✗ Disqualified',  bg: 'bg-gray-100',   text: 'text-gray-500',   bar: 'bg-gray-300'   },
                };
                const URGENCY_META = {
                  immediate: { label: 'Immediate', color: 'text-red-600 font-bold' },
                  high:      { label: 'High',      color: 'text-orange-600 font-semibold' },
                  medium:    { label: 'Medium',    color: 'text-yellow-600' },
                  low:       { label: 'Low',       color: 'text-gray-400' },
                };
                const totalScored = scoreDistrib?.total || 0;
                const distRows = scoreDistrib?.distribution || [];
                return (
                  <div className="space-y-6">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">AI Lead Scoring</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Every new lead is automatically evaluated by Claude and ranked 0–100</p>
                      </div>
                      {attorney?.is_firm_admin && (
                        <button
                          onClick={async () => {
                            setBulkRescoring(true);
                            try {
                              await fetch('/api/enterprise/lead-scores/bulk-rescore', { method: 'POST', credentials: 'include' });
                              setTimeout(() => { setScoresFetched(false); fetchLeadScores(); }, 5000);
                            } catch { /* silent */ } finally { setBulkRescoring(false); }
                          }}
                          disabled={bulkRescoring}
                          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50">
                          {bulkRescoring ? <><Loader size={14} className="animate-spin" /> Scoring…</> : '⚡ Score Unscored Leads'}
                        </button>
                      )}
                    </div>

                    {/* Distribution summary */}
                    {scoresLoading && !scoresFetched ? (
                      <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-violet-500" /></div>
                    ) : (
                      <>
                        {/* Stats bar */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {['hot','warm','cold','disqualified'].map(tier => {
                            const m = TIER_META[tier];
                            const row = distRows.find(r => r.tier === tier);
                            const count = row ? Number(row.count) : 0;
                            const pct = totalScored ? Math.round(count / totalScored * 100) : 0;
                            return (
                              <button
                                key={tier}
                                onClick={() => { setScoresTier(tier === scoresTier ? 'all' : tier); fetchLeadScores(tier === scoresTier ? 'all' : tier); }}
                                className={`rounded-2xl border p-4 text-left transition-all ${scoresTier === tier ? 'ring-2 ring-violet-500' : 'hover:shadow-sm'} ${m.bg} border-transparent`}>
                                <p className={`text-xs font-bold ${m.text} mb-1`}>{m.label}</p>
                                <p className={`text-2xl font-black ${m.text}`}>{count}</p>
                                <div className="mt-2 h-1 rounded bg-white/50">
                                  <div className={`h-1 rounded ${m.bar}`} style={{ width: `${pct}%` }} />
                                </div>
                                <p className="text-[10px] text-gray-400 mt-1">{pct}% of scored</p>
                              </button>
                            );
                          })}
                        </div>

                        {/* Overall avg */}
                        {scoreDistrib?.overall_avg != null && (
                          <div className="flex items-center gap-3 bg-violet-50 border border-violet-100 rounded-2xl px-5 py-3">
                            <span className="text-3xl font-black text-violet-700">{scoreDistrib.overall_avg}</span>
                            <div>
                              <p className="text-sm font-semibold text-violet-900">Firm average score</p>
                              <p className="text-xs text-violet-500">Across {totalScored} scored lead{totalScored !== 1 ? 's' : ''}</p>
                            </div>
                            {scoresTier !== 'all' && (
                              <button onClick={() => { setScoresTier('all'); fetchLeadScores('all'); }}
                                className="ml-auto text-xs text-violet-600 hover:underline">Clear filter</button>
                            )}
                          </div>
                        )}

                        {/* Lead table */}
                        {leadScores.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                            <p className="text-3xl mb-2">🎯</p>
                            <p className="text-gray-500 text-sm">No scored leads yet. New leads are scored automatically within seconds of intake.</p>
                            {attorney?.is_firm_admin && (
                              <p className="text-xs text-gray-400 mt-2">Use "Score Unscored Leads" to backfill existing leads.</p>
                            )}
                          </div>
                        ) : (
                          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                            <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                              <p className="text-sm font-semibold text-gray-700">
                                {scoresTier !== 'all' ? `${TIER_META[scoresTier]?.label} leads` : 'All scored leads'}
                                <span className="text-gray-400 font-normal ml-1">({scoreTotal})</span>
                              </p>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="border-b border-gray-100 bg-gray-50">
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Score</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Lead</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Case type</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Tier</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Urgency</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Est. value</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Key factors</th>
                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Scored</th>
                                    {attorney?.is_firm_admin && <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500"></th>}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                  {leadScores.map(s => {
                                    const tm = TIER_META[s.tier] || {};
                                    const um = URGENCY_META[s.urgency] || {};
                                    const scoreColor = s.score >= 75 ? 'text-red-600' : s.score >= 45 ? 'text-orange-500' : s.score >= 20 ? 'text-blue-500' : 'text-gray-400';
                                    return (
                                      <tr key={s.lead_token} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-4 py-3">
                                          <span className={`text-xl font-black tabular-nums ${scoreColor}`}>{s.score ?? '—'}</span>
                                          <div className="mt-1 h-1 w-10 rounded bg-gray-100">
                                            <div className={`h-1 rounded ${tm.bar || 'bg-gray-300'}`} style={{ width: `${s.score ?? 0}%` }} />
                                          </div>
                                        </td>
                                        <td className="px-4 py-3">
                                          <p className="font-semibold text-gray-900 text-xs">{s.lead_name || s.lead_token?.slice(-8)}</p>
                                          <p className="text-[10px] text-gray-400 font-mono mt-0.5">{s.lead_token?.slice(-8)}</p>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-gray-600">{s.case_type || '—'}</td>
                                        <td className="px-4 py-3">
                                          {s.tier ? (
                                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tm.bg} ${tm.text}`}>{tm.label}</span>
                                          ) : <span className="text-gray-300">—</span>}
                                        </td>
                                        <td className={`px-4 py-3 text-xs ${um.color || 'text-gray-400'}`}>{um.label || s.urgency || '—'}</td>
                                        <td className="px-4 py-3 text-xs text-gray-600">{s.estimated_value || '—'}</td>
                                        <td className="px-4 py-3 max-w-[200px]">
                                          {s.key_factors?.length > 0 ? (
                                            <ul className="space-y-0.5">
                                              {s.key_factors.slice(0, 2).map((f, i) => (
                                                <li key={i} className="text-[11px] text-gray-600 truncate">• {f}</li>
                                              ))}
                                              {s.key_factors.length > 2 && <li className="text-[10px] text-gray-400">+{s.key_factors.length - 2} more</li>}
                                            </ul>
                                          ) : <span className="text-gray-300 text-xs">—</span>}
                                        </td>
                                        <td className="px-4 py-3 text-[10px] text-gray-400">{s.scored_at ? new Date(s.scored_at).toLocaleDateString() : '—'}</td>
                                        {attorney?.is_firm_admin && (
                                          <td className="px-4 py-3">
                                            <button
                                              onClick={() => rescoreLead(s.lead_token)}
                                              disabled={rescoring[s.lead_token]}
                                              className="text-[11px] text-violet-600 hover:underline disabled:opacity-40">
                                              {rescoring[s.lead_token] ? 'Scoring…' : 'Rescore'}
                                            </button>
                                          </td>
                                        )}
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}

              {/* ── Doc Templates view ── */}
              {enterpriseView === 'doctemplates' && (() => {
                const CAT_META = {
                  general:    { label: 'General',          color: 'bg-gray-100 text-gray-600' },
                  retainer:   { label: 'Retainer Agmt',    color: 'bg-violet-100 text-violet-700' },
                  engagement: { label: 'Engagement Letter', color: 'bg-blue-100 text-blue-700' },
                  intake:     { label: 'Intake Packet',     color: 'bg-green-100 text-green-700' },
                  custom:     { label: 'Custom',            color: 'bg-orange-100 text-orange-700' },
                };
                const MERGE_TAGS = [
                  '{{lead.name}}','{{lead.phone}}','{{lead.email}}','{{lead.case_type}}',
                  '{{lead.state}}','{{lead.city}}','{{lead.description}}',
                  '{{attorney.name}}','{{attorney.email}}','{{firm.name}}','{{today}}',
                  '{{ai: write a brief summary of the case}}',
                ];
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Document Templates</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Retainer agreements, intake packets, and engagement letters — filled from lead data with AI</p>
                      </div>
                      {attorney?.is_firm_admin && (
                        <button onClick={() => { setDocEditId(null); setDocDraft({ name: '', category: 'general', description: '', template_body: '' }); setShowDocForm(true); }}
                          className="px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700">
                          + New Template
                        </button>
                      )}
                    </div>

                    {/* Create / Edit form */}
                    {showDocForm && attorney?.is_firm_admin && (
                      <div className="bg-white rounded-2xl border border-violet-200 p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-gray-900">{docEditId ? 'Edit Template' : 'New Template'}</p>
                          <button onClick={() => { setShowDocForm(false); setDocEditId(null); }} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs font-medium text-gray-500 block mb-1">Template name</label>
                            <input value={docDraft.name} onChange={e => setDocDraft(d => ({ ...d, name: e.target.value }))}
                              placeholder="e.g. Standard Retainer Agreement"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                          </div>
                          <div>
                            <label className="text-xs font-medium text-gray-500 block mb-1">Category</label>
                            <select value={docDraft.category} onChange={e => setDocDraft(d => ({ ...d, category: e.target.value }))}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm">
                              {Object.entries(CAT_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-gray-500 block mb-1">Description (optional)</label>
                          <input value={docDraft.description} onChange={e => setDocDraft(d => ({ ...d, description: e.target.value }))}
                            placeholder="When to use this template…"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>

                        {/* Merge tag helper */}
                        <div>
                          <p className="text-xs font-medium text-gray-500 mb-1.5">Available merge tags <span className="text-gray-400 font-normal">(click to copy)</span></p>
                          <div className="flex flex-wrap gap-1.5">
                            {MERGE_TAGS.map(tag => (
                              <button key={tag} onClick={() => navigator.clipboard?.writeText(tag)}
                                className="text-[10px] font-mono bg-gray-100 hover:bg-violet-100 text-gray-600 hover:text-violet-700 px-2 py-0.5 rounded transition-colors">
                                {tag}
                              </button>
                            ))}
                          </div>
                          <p className="text-[10px] text-gray-400 mt-1">Use <span className="font-mono">{'{{ai: your instruction}}'}</span> for Claude-generated sections</p>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-gray-500 block mb-1">Template body</label>
                          <textarea value={docDraft.template_body}
                            onChange={e => setDocDraft(d => ({ ...d, template_body: e.target.value }))}
                            rows={14}
                            placeholder={`RETAINER AGREEMENT\n\nThis agreement is entered into on {{today}} between {{firm.name}} ("Firm") and {{lead.name}} ("Client").\n\nMatter: {{lead.case_type}}\nState: {{lead.state}}\n\n{{ai: Write a 2-sentence description of the legal matter based on the case type and description provided}}\n\n...`}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-300 resize-y" />
                        </div>

                        <div className="flex gap-3">
                          <button onClick={saveDocTemplate} disabled={docSaving || !docDraft.name.trim() || !docDraft.template_body.trim()}
                            className="px-5 py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50">
                            {docSaving ? 'Saving…' : docEditId ? 'Save Changes' : 'Create Template'}
                          </button>
                          <button onClick={() => { setShowDocForm(false); setDocEditId(null); }}
                            className="px-4 py-2.5 bg-gray-100 text-gray-600 text-sm rounded-xl hover:bg-gray-200">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Template list */}
                    {docTemplatesLoading && !docTemplatesFetched ? (
                      <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-violet-500" /></div>
                    ) : docTemplates.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                        <p className="text-3xl mb-2">📄</p>
                        <p className="text-gray-500 text-sm">No templates yet.</p>
                        {attorney?.is_firm_admin && <p className="text-xs text-gray-400 mt-1">Create your first template to start generating documents from lead data.</p>}
                      </div>
                    ) : (
                      <div className="grid gap-3">
                        {docTemplates.map(tmpl => {
                          const cm = CAT_META[tmpl.category] || CAT_META.general;
                          const aiCount = (tmpl.template_body.match(/\{\{ai:/gi) || []).length;
                          return (
                            <div key={tmpl.id} className="bg-white rounded-2xl border border-gray-200 p-5">
                              <div className="flex items-start gap-3">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${cm.color}`}>{cm.label}</span>
                                    <p className="font-semibold text-gray-900">{tmpl.name}</p>
                                    {!tmpl.active && <span className="text-[11px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Inactive</span>}
                                    {aiCount > 0 && <span className="text-[11px] bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full">✨ {aiCount} AI section{aiCount > 1 ? 's' : ''}</span>}
                                  </div>
                                  {tmpl.description && <p className="text-xs text-gray-500 mt-1">{tmpl.description}</p>}
                                  <p className="text-[10px] text-gray-300 mt-1.5 font-mono">{tmpl.template_body.slice(0, 80).replace(/\n/g, ' ')}…</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    onClick={() => { setDocGenModal(tmpl); setDocGenLeadToken(''); setDocGenResult(null); }}
                                    className="px-3 py-1.5 bg-violet-600 text-white text-xs font-semibold rounded-lg hover:bg-violet-700">
                                    Generate
                                  </button>
                                  {attorney?.is_firm_admin && (
                                    <>
                                      <button
                                        onClick={() => { setDocDraft({ name: tmpl.name, category: tmpl.category, description: tmpl.description || '', template_body: tmpl.template_body }); setDocEditId(tmpl.id); setShowDocForm(true); }}
                                        className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs font-semibold rounded-lg hover:bg-gray-200">
                                        Edit
                                      </button>
                                      <button onClick={() => deleteDocTemplate(tmpl.id)}
                                        className="px-3 py-1.5 bg-red-50 text-red-500 text-xs font-semibold rounded-lg hover:bg-red-100">
                                        Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Generate modal */}
                    {docGenModal && (
                      <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) { setDocGenModal(null); setDocGenResult(null); } }}>
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
                          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <p className="font-semibold text-gray-900">Generate: {docGenModal.name}</p>
                            <button onClick={() => { setDocGenModal(null); setDocGenResult(null); }} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
                          </div>
                          <div className="p-6 space-y-4 overflow-y-auto flex-1">
                            {!docGenResult ? (
                              <>
                                <div>
                                  <label className="text-xs font-medium text-gray-500 block mb-1.5">Lead token (optional — paste lead ID to fill lead data)</label>
                                  <input value={docGenLeadToken}
                                    onChange={e => setDocGenLeadToken(e.target.value.trim())}
                                    placeholder="e.g. ld_abc123… or leave blank for a template preview"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                                </div>
                                <p className="text-xs text-gray-400">
                                  {(docGenModal.template_body.match(/\{\{ai:/gi) || []).length > 0
                                    ? `This template has ${(docGenModal.template_body.match(/\{\{ai:/gi) || []).length} AI-generated section(s). Claude will fill them from the lead context.`
                                    : 'Simple merge template — no AI generation needed.'}
                                </p>
                                <button onClick={generateDocument} disabled={docGenerating}
                                  className="w-full py-3 bg-violet-600 text-white font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50">
                                  {docGenerating ? 'Generating with AI…' : '✨ Generate Document'}
                                </button>
                              </>
                            ) : (
                              <>
                                <div className="bg-gray-50 rounded-xl p-4 font-mono text-xs text-gray-700 whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto border border-gray-200">
                                  {docGenResult}
                                </div>
                                <div className="flex gap-3">
                                  <button
                                    onClick={() => {
                                      navigator.clipboard?.writeText(docGenResult);
                                      setDocCopied(true);
                                      setTimeout(() => setDocCopied(false), 2000);
                                    }}
                                    className="flex-1 py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700">
                                    {docCopied ? '✓ Copied!' : 'Copy to Clipboard'}
                                  </button>
                                  <button
                                    onClick={() => {
                                      const blob = new Blob([docGenResult], { type: 'text/plain' });
                                      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
                                      a.download = `${docGenModal.name.replace(/\s+/g,'-')}.txt`; a.click();
                                    }}
                                    className="px-4 py-2.5 bg-gray-100 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-200">
                                    Download .txt
                                  </button>
                                  <button onClick={() => setDocGenResult(null)}
                                    className="px-4 py-2.5 bg-gray-100 text-gray-600 text-sm rounded-xl hover:bg-gray-200">
                                    Re-generate
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Tag Analytics view ── */}
              {enterpriseView === 'tags' && (() => {
                const DAYS_OPTS = [30, 60, 90, 180, 365];
                const maxTotal  = Math.max(...tagStats.map(t => parseInt(t.total) || 0), 1);
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Tag Analytics</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Usage, conversion rates, and AI scores per tag across all firm leads</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select value={tagStatsDays}
                          onChange={e => { setTagStatsDays(+e.target.value); setTagStatsFetched(false); fetchTagStats(+e.target.value); }}
                          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-violet-300">
                          {DAYS_OPTS.map(d => <option key={d} value={d}>Last {d} days</option>)}
                        </select>
                        <button onClick={() => fetchTagStats(tagStatsDays)} disabled={tagStatsLoading}
                          className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg disabled:opacity-50">
                          {tagStatsLoading ? <Loader size={14} className="animate-spin" /> : '↻'}
                        </button>
                      </div>
                    </div>

                    {tagStatsLoading && !tagStatsFetched ? (
                      <div className="flex items-center gap-2 py-10 justify-center text-gray-400">
                        <Loader size={18} className="animate-spin" /> Loading tag data…
                      </div>
                    ) : tagStats.length === 0 ? (
                      <div className="text-center py-12 text-gray-400">
                        <p className="text-4xl mb-2">🏷️</p>
                        <p className="font-medium">No tags yet</p>
                        <p className="text-sm mt-1">Add tags to leads by expanding a lead card in the Leads view</p>
                      </div>
                    ) : (
                      <>
                        {/* Tag cloud */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                          <p className="text-sm font-bold text-gray-900 mb-3">Tag Cloud</p>
                          <div className="flex flex-wrap gap-2">
                            {tagStats.map(t => {
                              const size = 12 + Math.round((parseInt(t.total) / maxTotal) * 14);
                              return (
                                <button key={t.tag}
                                  onClick={() => { setAllLeadsTagFilter(t.tag); setEnterpriseView('leads'); fetchAllLeads({ ...allLeadsFilters, tag: t.tag }, 0); }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 rounded-full transition-colors cursor-pointer"
                                  style={{ fontSize: `${size}px` }}>
                                  <span>{t.tag}</span>
                                  <span className="text-violet-400 text-xs">({t.total})</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Stats table */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                          <div className="px-5 py-4 border-b border-gray-100">
                            <p className="text-sm font-bold text-gray-900">Tag Performance</p>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="text-xs text-gray-400 text-left bg-gray-50">
                                  <th className="px-5 py-3 font-semibold">Tag</th>
                                  <th className="px-4 py-3 font-semibold text-right">Leads</th>
                                  <th className="px-4 py-3 font-semibold text-right">Contacted</th>
                                  <th className="px-4 py-3 font-semibold text-right">Converted</th>
                                  <th className="px-4 py-3 font-semibold text-right">Conv Rate</th>
                                  <th className="px-4 py-3 font-semibold text-right">Avg AI Score</th>
                                  <th className="px-4 py-3 font-semibold">Top Case Type</th>
                                  <th className="px-4 py-3 font-semibold">Volume</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-50">
                                {tagStats.map(t => {
                                  const convPct = parseFloat(t.conversion_rate || 0);
                                  const barW    = Math.round((parseInt(t.total) / maxTotal) * 100);
                                  return (
                                    <tr key={t.tag} className="hover:bg-gray-50 transition-colors">
                                      <td className="px-5 py-3">
                                        <button
                                          onClick={() => { setAllLeadsTagFilter(t.tag); setEnterpriseView('leads'); fetchAllLeads({ ...allLeadsFilters, tag: t.tag }, 0); }}
                                          className="text-xs px-2.5 py-0.5 bg-violet-50 text-violet-700 border border-violet-200 rounded-full hover:bg-violet-100 transition-colors">
                                          {t.tag}
                                        </button>
                                      </td>
                                      <td className="px-4 py-3 text-right tabular-nums font-medium text-gray-900">{t.total}</td>
                                      <td className="px-4 py-3 text-right tabular-nums text-gray-600">{t.contacted || 0}</td>
                                      <td className="px-4 py-3 text-right tabular-nums text-gray-600">{t.converted || 0}</td>
                                      <td className="px-4 py-3 text-right tabular-nums">
                                        <span className={`font-semibold ${convPct >= 20 ? 'text-green-600' : convPct >= 10 ? 'text-amber-600' : 'text-gray-400'}`}>
                                          {convPct}%
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-right tabular-nums text-gray-600">{t.avg_score ?? '—'}</td>
                                      <td className="px-4 py-3 text-xs text-gray-500">{t.top_case_type || '—'}</td>
                                      <td className="px-4 py-3 w-24">
                                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                          <div className="h-full bg-violet-500 rounded-full" style={{ width: `${barW}%` }} />
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}

              {/* ── Attorney Scorecards view ── */}
              {enterpriseView === 'scorecards' && (() => {
                const DAYS_OPTS = [7, 14, 30, 60, 90];
                const tierColor = score =>
                  score >= 80 ? 'text-green-600'  :
                  score >= 60 ? 'text-amber-600'  :
                  score >= 40 ? 'text-orange-500' : 'text-red-500';
                const tierBg = score =>
                  score >= 80 ? 'bg-green-50 border-green-200'  :
                  score >= 60 ? 'bg-amber-50 border-amber-200'  :
                  score >= 40 ? 'bg-orange-50 border-orange-200': 'bg-red-50 border-red-200';
                const tierLabel = score =>
                  score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Fair' : 'Needs Focus';
                const Sparkline = ({ data, height = 28 }) => {
                  if (!data?.length) return <span className="text-xs text-gray-300">—</span>;
                  const max = Math.max(...data.map(d => d.leads), 1);
                  const w = 80, h = height;
                  const pts = data.map((d, i) => {
                    const x = (i / Math.max(data.length - 1, 1)) * w;
                    const y = h - (d.leads / max) * h;
                    return `${x},${y}`;
                  }).join(' ');
                  return (
                    <svg width={w} height={h} className="inline-block">
                      <polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      {data.length > 0 && (() => {
                        const last = data[data.length - 1];
                        const lx = w;
                        const ly = h - (last.leads / max) * h;
                        return <circle cx={lx} cy={ly} r="2.5" fill="#7c3aed" />;
                      })()}
                    </svg>
                  );
                };
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Attorney Scorecards</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Composite performance score based on contact rate, SLA compliance, conversion, and response speed</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select value={scorecardsDays}
                          onChange={e => { setScorecardsDays(+e.target.value); setScorecardsFetched(false); fetchScorecards(+e.target.value); }}
                          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-violet-300">
                          {DAYS_OPTS.map(d => <option key={d} value={d}>Last {d} days</option>)}
                        </select>
                        <button onClick={() => fetchScorecards(scorecardsDays)} disabled={scorecardsLoading}
                          className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors disabled:opacity-50">
                          {scorecardsLoading ? <Loader size={14} className="animate-spin" /> : '↻'}
                        </button>
                      </div>
                    </div>

                    {/* Detail panel when a card is selected */}
                    {selectedScorecard && (() => {
                      const sc = scorecards.find(s => s.attorney_token === selectedScorecard);
                      if (!sc) return null;
                      return (
                        <div className="bg-white rounded-2xl border border-violet-200 shadow-sm p-5 space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold ${tierBg(sc.composite_score)}`}>
                                {sc.name?.charAt(0) || '?'}
                              </div>
                              <div>
                                <p className="font-bold text-gray-900">{sc.name}</p>
                                <p className="text-sm text-gray-500">{sc.office_name}</p>
                              </div>
                              <span className={`text-2xl font-extrabold tabular-nums ${tierColor(sc.composite_score)}`}>
                                {sc.composite_score}
                              </span>
                              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${tierBg(sc.composite_score)} ${tierColor(sc.composite_score)}`}>
                                {tierLabel(sc.composite_score)}
                              </span>
                            </div>
                            <button onClick={() => { setSelectedScorecard(null); setScorecardDetail(null); }}
                              className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
                          </div>

                          {/* Core metrics */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {[
                              { label: 'Leads',       val: sc.leads_total || 0,          unit: '' },
                              { label: 'Contact Rate', val: `${sc.contact_rate || 0}%`,  unit: '' },
                              { label: 'Conversion',  val: `${sc.conversion_rate || 0}%`, unit: '' },
                              { label: 'SLA',         val: `${sc.sla_pct || 0}%`,        unit: '' },
                              { label: 'Avg Response',val: sc.avg_response_hrs != null ? `${sc.avg_response_hrs}h` : '—', unit: '' },
                              { label: 'Avg Lead Score', val: sc.avg_lead_score || '—',  unit: '' },
                              { label: 'Hot Leads',   val: sc.hot_leads_handled || 0,    unit: '' },
                              { label: 'Notes Added', val: sc.notes_added || 0,          unit: '' },
                            ].map(m => (
                              <div key={m.label} className="bg-gray-50 rounded-xl p-3 text-center">
                                <p className="text-lg font-bold text-gray-900 tabular-nums">{m.val}{m.unit}</p>
                                <p className="text-xs text-gray-500">{m.label}</p>
                              </div>
                            ))}
                          </div>

                          {/* Load detail button */}
                          {!scorecardDetail && !scorecardDetailLoading && (
                            <button onClick={() => fetchScorecardDetail(sc.attorney_token)}
                              className="text-sm text-violet-600 hover:text-violet-800 font-semibold">
                              Load detailed breakdown →
                            </button>
                          )}
                          {scorecardDetailLoading && (
                            <div className="flex items-center gap-2 text-sm text-gray-400">
                              <Loader size={14} className="animate-spin" /> Loading detail…
                            </div>
                          )}

                          {scorecardDetail && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                              {/* Response distribution */}
                              <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Response Time Distribution</p>
                                <div className="space-y-1.5">
                                  {(scorecardDetail.response_dist || []).map(r => {
                                    const total = scorecardDetail.response_dist.reduce((s, x) => s + parseInt(x.count), 0);
                                    const pct = total > 0 ? Math.round(100 * r.count / total) : 0;
                                    return (
                                      <div key={r.bucket}>
                                        <div className="flex justify-between text-xs mb-0.5">
                                          <span className="text-gray-600">{r.bucket}</span>
                                          <span className="text-gray-400 tabular-nums">{r.count} ({pct}%)</span>
                                        </div>
                                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                          <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                                        </div>
                                      </div>
                                    );
                                  })}
                                  {!scorecardDetail.response_dist?.length && <p className="text-xs text-gray-400 italic">No contact data</p>}
                                </div>
                              </div>

                              {/* Case type breakdown */}
                              <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">By Case Type</p>
                                <div className="space-y-1.5">
                                  {(scorecardDetail.by_case || []).slice(0, 6).map(r => {
                                    const convPct = r.total > 0 ? Math.round(100 * r.converted / r.total) : 0;
                                    return (
                                      <div key={r.case_type} className="flex items-center justify-between text-xs gap-2">
                                        <span className="text-gray-700 truncate">{r.case_type}</span>
                                        <span className="flex-shrink-0 text-gray-400 tabular-nums">{r.total} leads · {convPct}% conv</span>
                                      </div>
                                    );
                                  })}
                                  {!scorecardDetail.by_case?.length && <p className="text-xs text-gray-400 italic">No data</p>}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Leaderboard */}
                    {scorecardsLoading && !scorecardsFetched ? (
                      <div className="flex items-center gap-2 py-10 justify-center text-gray-400">
                        <Loader size={18} className="animate-spin" /> Building scorecards…
                      </div>
                    ) : scorecards.length === 0 ? (
                      <div className="text-center py-12 text-gray-400">
                        <p className="text-3xl mb-2">📋</p>
                        <p className="font-medium">No attorney data yet</p>
                        <p className="text-sm mt-1">Scorecards populate as attorneys claim and work leads</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {scorecards.map((sc, rank) => (
                          <button key={sc.attorney_token}
                            onClick={() => {
                              if (selectedScorecard === sc.attorney_token) { setSelectedScorecard(null); setScorecardDetail(null); }
                              else { setSelectedScorecard(sc.attorney_token); setScorecardDetail(null); }
                            }}
                            className={`w-full text-left bg-white rounded-2xl border shadow-sm p-4 hover:border-violet-300 transition-all ${selectedScorecard === sc.attorney_token ? 'border-violet-400 ring-1 ring-violet-200' : 'border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                              {/* Rank */}
                              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${rank === 0 ? 'bg-amber-100 text-amber-700' : rank === 1 ? 'bg-gray-100 text-gray-600' : rank === 2 ? 'bg-orange-100 text-orange-700' : 'bg-gray-50 text-gray-400'}`}>
                                {rank + 1}
                              </span>
                              {/* Avatar */}
                              <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${tierBg(sc.composite_score)}`}>
                                {sc.name?.charAt(0) || '?'}
                              </div>
                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-semibold text-gray-900 text-sm">{sc.name}</p>
                                  <span className="text-xs text-gray-400">{sc.office_name}</span>
                                </div>
                                <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                                  <span>{sc.leads_total || 0} leads</span>
                                  <span>{sc.contact_rate || 0}% contact</span>
                                  <span>{sc.conversion_rate || 0}% conv</span>
                                  <span>{sc.sla_pct != null ? `${sc.sla_pct}% SLA` : 'No SLA data'}</span>
                                  {sc.avg_response_hrs != null && <span>{sc.avg_response_hrs}h avg</span>}
                                </div>
                              </div>
                              {/* Sparkline */}
                              <div className="hidden sm:block flex-shrink-0">
                                <Sparkline data={sc.weekly_trend} />
                              </div>
                              {/* Score */}
                              <div className="flex-shrink-0 text-right">
                                <p className={`text-2xl font-extrabold tabular-nums ${tierColor(sc.composite_score)}`}>
                                  {sc.composite_score}
                                </p>
                                <p className={`text-xs font-semibold ${tierColor(sc.composite_score)}`}>
                                  {tierLabel(sc.composite_score)}
                                </p>
                              </div>
                            </div>
                            {/* Score bar */}
                            <div className="mt-2 h-1 bg-gray-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${sc.composite_score >= 80 ? 'bg-green-500' : sc.composite_score >= 60 ? 'bg-amber-400' : sc.composite_score >= 40 ? 'bg-orange-400' : 'bg-red-400'}`}
                                style={{ width: `${sc.composite_score}%` }} />
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Score methodology note */}
                    <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
                      <p className="text-xs font-semibold text-gray-600 mb-1">Score Methodology</p>
                      <p className="text-xs text-gray-500">Composite score (0–100): Contact Rate 30% + SLA Compliance 25% + Conversion Rate 25% + Response Speed 20%. Higher score = better performance. Requires leads to be claimed by the attorney.</p>
                    </div>
                  </div>
                );
              })()}

              {/* ── Workflow Automation view ── */}
              {enterpriseView === 'workflows' && (() => {
                const TRIGGER_OPTS = [
                  { value: 'lead_created',    label: '📥 Lead received' },
                  { value: 'score_set',       label: '🎯 AI score assigned' },
                  { value: 'status_changed',  label: '🔄 Status changed' },
                ];
                const FIELD_OPTS = [
                  { value: 'case_type', label: 'Case type' },
                  { value: 'state',     label: 'State' },
                  { value: 'score',     label: 'AI score' },
                  { value: 'tier',      label: 'Score tier' },
                  { value: 'source',    label: 'Lead source' },
                  { value: 'urgency',   label: 'Urgency' },
                  { value: 'status',    label: 'Status' },
                ];
                const OP_OPTS_TEXT = [
                  { value: 'equals', label: '=' }, { value: 'not_equals', label: '≠' },
                  { value: 'contains', label: 'contains' },
                  { value: 'is_set', label: 'is set' }, { value: 'is_empty', label: 'is empty' },
                ];
                const OP_OPTS_NUM = [
                  { value: 'equals', label: '=' }, { value: 'not_equals', label: '≠' },
                  { value: 'gte', label: '≥' }, { value: 'lte', label: '≤' },
                  { value: 'gt', label: '>' }, { value: 'lt', label: '<' },
                ];
                const numericFields = new Set(['score']);
                const ACTION_OPTS = [
                  { value: 'assign_attorney', label: '👤 Assign attorney', placeholder: 'attorney token' },
                  { value: 'assign_office',   label: '🏢 Assign office',   placeholder: 'office ID'       },
                  { value: 'set_priority',    label: '🔥 Set urgency',     placeholder: 'immediate / high / medium / low' },
                  { value: 'escalate',        label: '⚠️ Escalate',        placeholder: ''                },
                  { value: 'tag',             label: '🏷️ Add tag',          placeholder: 'tag name'        },
                  { value: 'log_note',        label: '📝 Log note',        placeholder: 'note text'       },
                ];
                const trigLabel = v => TRIGGER_OPTS.find(t => t.value === v)?.label || v;
                const fieldLabel = v => FIELD_OPTS.find(f => f.value === v)?.label || v;
                const actionLabel = v => ACTION_OPTS.find(a => a.value === v)?.label || v;
                const fmtTime = ts => new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Workflow Automation</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Rules that fire automatically when leads are received, scored, or change status</p>
                      </div>
                      {attorney?.is_firm_admin && (
                        <button
                          onClick={() => { setWorkflowEditId(null); setWorkflowDraft({ name: '', description: '', trigger_on: 'lead_created', conditions: [], actions: [], priority: 50 }); setShowWorkflowForm(true); }}
                          className="px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700">
                          + New Rule
                        </button>
                      )}
                    </div>

                    {/* Stats row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Total Rules',  val: workflowRules.length,                            icon: '⚡' },
                        { label: 'Active',       val: workflowRules.filter(r => r.active).length,      icon: '✅' },
                        { label: 'Times Fired',  val: workflowRules.reduce((s,r) => s + (r.fired_count||0), 0), icon: '🔁' },
                        { label: 'Triggers',     val: [...new Set(workflowRules.map(r => r.trigger_on))].length, icon: '📡' },
                      ].map(s => (
                        <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-3 text-center">
                          <p className="text-xl">{s.icon}</p>
                          <p className="text-xl font-bold text-gray-900 tabular-nums mt-1">{s.val}</p>
                          <p className="text-xs text-gray-500">{s.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Create/edit form */}
                    {showWorkflowForm && (
                      <div className="bg-white rounded-2xl border border-violet-200 shadow-sm p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-bold text-gray-900">{workflowEditId ? 'Edit Rule' : 'New Workflow Rule'}</p>
                          <button onClick={() => setShowWorkflowForm(false)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Rule Name *</label>
                            <input type="text" value={workflowDraft.name}
                              onChange={e => setWorkflowDraft(d => ({ ...d, name: e.target.value }))}
                              placeholder="e.g. Auto-assign FL MVA to Miami office"
                              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300" />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Trigger</label>
                            <select value={workflowDraft.trigger_on}
                              onChange={e => setWorkflowDraft(d => ({ ...d, trigger_on: e.target.value }))}
                              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-violet-300">
                              {TRIGGER_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Description</label>
                          <input type="text" value={workflowDraft.description}
                            onChange={e => setWorkflowDraft(d => ({ ...d, description: e.target.value }))}
                            placeholder="Optional description"
                            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>

                        {/* Conditions */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Conditions (all must match)</label>
                            <button onClick={addCondition} className="text-xs text-violet-600 hover:text-violet-800 font-semibold">+ Add condition</button>
                          </div>
                          {workflowDraft.conditions.length === 0 && (
                            <p className="text-xs text-gray-400 italic">No conditions — rule fires on every matching trigger</p>
                          )}
                          <div className="space-y-2">
                            {workflowDraft.conditions.map((cond, i) => (
                              <div key={i} className="flex items-center gap-2 flex-wrap">
                                <select value={cond.field}
                                  onChange={e => updateCondition(i, 'field', e.target.value)}
                                  className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-violet-300">
                                  {FIELD_OPTS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                                </select>
                                <select value={cond.op}
                                  onChange={e => updateCondition(i, 'op', e.target.value)}
                                  className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-violet-300">
                                  {(numericFields.has(cond.field) ? OP_OPTS_NUM : OP_OPTS_TEXT).map(o => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                  ))}
                                </select>
                                {!['is_set','is_empty'].includes(cond.op) && (
                                  <input type={numericFields.has(cond.field) ? 'number' : 'text'}
                                    value={cond.value}
                                    onChange={e => updateCondition(i, 'value', e.target.value)}
                                    placeholder="value"
                                    className="flex-1 min-w-24 text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-300" />
                                )}
                                <button onClick={() => removeCondition(i)} className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Actions */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions (run in order)</label>
                            <button onClick={addAction} className="text-xs text-violet-600 hover:text-violet-800 font-semibold">+ Add action</button>
                          </div>
                          {workflowDraft.actions.length === 0 && (
                            <p className="text-xs text-gray-400 italic">No actions — rule will fire but do nothing</p>
                          )}
                          <div className="space-y-2">
                            {workflowDraft.actions.map((action, i) => {
                              const meta = ACTION_OPTS.find(a => a.value === action.type);
                              return (
                                <div key={i} className="flex items-center gap-2 flex-wrap">
                                  <select value={action.type}
                                    onChange={e => updateAction(i, 'type', e.target.value)}
                                    className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-violet-300">
                                    {ACTION_OPTS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                                  </select>
                                  {meta?.placeholder !== '' && action.type !== 'escalate' && (
                                    <input type="text"
                                      value={action.value}
                                      onChange={e => updateAction(i, 'value', e.target.value)}
                                      placeholder={meta?.placeholder || 'value'}
                                      className="flex-1 min-w-32 text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-300" />
                                  )}
                                  <button onClick={() => removeAction(i)} className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Priority (higher fires first)</label>
                            <input type="number" min={1} max={999} value={workflowDraft.priority}
                              onChange={e => setWorkflowDraft(d => ({ ...d, priority: parseInt(e.target.value) || 50 }))}
                              className="w-24 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300" />
                          </div>
                        </div>

                        <div className="flex gap-2 pt-1">
                          <button onClick={saveWorkflowRule} disabled={workflowSaving || !workflowDraft.name.trim()}
                            className="px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-colors">
                            {workflowSaving ? 'Saving…' : (workflowEditId ? 'Save Changes' : 'Create Rule')}
                          </button>
                          <button onClick={() => setShowWorkflowForm(false)}
                            className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 rounded-xl border border-gray-200 transition-colors">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Rules list */}
                    {workflowLoading && !workflowFetched ? (
                      <div className="flex items-center gap-2 py-8 text-gray-400 text-sm justify-center">
                        <Loader size={16} className="animate-spin" /> Loading rules…
                      </div>
                    ) : workflowRules.length === 0 ? (
                      <div className="text-center py-12 text-gray-400">
                        <p className="text-4xl mb-2">⚡</p>
                        <p className="font-medium">No workflow rules yet</p>
                        <p className="text-sm mt-1">Create your first rule to automate lead routing, escalation, and tagging</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {workflowRules.map(rule => (
                          <div key={rule.id} className={`bg-white rounded-2xl border shadow-sm p-4 transition-all ${rule.active ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="flex-shrink-0 mt-0.5">
                                  <button
                                    onClick={() => toggleWorkflowRule(rule.id, !rule.active)}
                                    disabled={workflowToggles[rule.id]}
                                    title={rule.active ? 'Disable rule' : 'Enable rule'}
                                    className={`w-8 h-5 rounded-full transition-all ${rule.active ? 'bg-violet-600' : 'bg-gray-300'} relative flex-shrink-0`}>
                                    <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${rule.active ? 'translate-x-3' : 'translate-x-0.5'}`} />
                                  </button>
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-semibold text-gray-900">{rule.name}</p>
                                    <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 font-medium">{trigLabel(rule.trigger_on)}</span>
                                    <span className="text-xs text-gray-400">priority {rule.priority}</span>
                                  </div>
                                  {rule.description && <p className="text-sm text-gray-500 mt-0.5">{rule.description}</p>}
                                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                                    {(rule.conditions || []).map((c, i) => (
                                      <span key={i} className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-lg font-mono">
                                        {fieldLabel(c.field)} {c.op} {c.value}
                                      </span>
                                    ))}
                                    {(rule.conditions || []).length === 0 && (
                                      <span className="text-xs text-gray-400 italic">always fires</span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5 mt-1">
                                    {(rule.actions || []).map((a, i) => (
                                      <span key={i} className="text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded-lg">
                                        {actionLabel(a.type)}{a.value ? `: ${a.value}` : ''}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>
                              <div className="flex-shrink-0 text-right">
                                <p className="text-xs text-gray-400 tabular-nums">{rule.fired_count || 0} fires</p>
                                {rule.last_fired_at && (
                                  <p className="text-xs text-gray-300">last {fmtTime(rule.last_fired_at)}</p>
                                )}
                                {attorney?.is_firm_admin && (
                                  <div className="flex gap-1 mt-2 justify-end">
                                    <button
                                      onClick={() => {
                                        setWorkflowEditId(rule.id);
                                        setWorkflowDraft({
                                          name: rule.name, description: rule.description || '',
                                          trigger_on: rule.trigger_on,
                                          conditions: rule.conditions || [],
                                          actions: rule.actions || [],
                                          priority: rule.priority,
                                        });
                                        setShowWorkflowForm(true);
                                      }}
                                      className="text-xs px-2 py-1 text-gray-500 hover:text-violet-700 border border-gray-200 rounded-lg transition-colors">
                                      Edit
                                    </button>
                                    <button onClick={() => deleteWorkflowRule(rule.id)}
                                      className="text-xs px-2 py-1 text-red-400 hover:text-red-600 border border-red-100 rounded-lg transition-colors">
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Recent executions */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-bold text-gray-900">Recent Executions</p>
                        <button
                          onClick={fetchWorkflowExecs}
                          disabled={workflowExecsLoading}
                          className="text-xs text-violet-600 hover:text-violet-800 font-semibold disabled:opacity-50">
                          {workflowExecsLoading ? 'Loading…' : 'Load'}
                        </button>
                      </div>
                      {!workflowExecsFetched ? (
                        <p className="text-xs text-gray-400 italic">Click Load to see recent executions</p>
                      ) : workflowExecs.length === 0 ? (
                        <p className="text-xs text-gray-400 italic">No executions yet — rules fire as leads arrive</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="text-gray-400 text-left border-b border-gray-100">
                                <th className="pb-2 pr-3 font-semibold">Rule</th>
                                <th className="pb-2 pr-3 font-semibold">Lead</th>
                                <th className="pb-2 pr-3 font-semibold">Trigger</th>
                                <th className="pb-2 pr-3 font-semibold">Actions</th>
                                <th className="pb-2 font-semibold">Fired</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {workflowExecs.map(ex => (
                                <tr key={ex.id} className="hover:bg-gray-50">
                                  <td className="py-2 pr-3 font-medium text-gray-800">{ex.rule_name}</td>
                                  <td className="py-2 pr-3 text-gray-600">{ex.lead_name || ex.lead_token?.slice(0,8)}</td>
                                  <td className="py-2 pr-3 text-gray-500">{trigLabel(ex.trigger_on)}</td>
                                  <td className="py-2 pr-3 text-gray-500">
                                    {(ex.actions_taken || []).map((a, i) => (
                                      <span key={i} className={`mr-1 ${a.ok ? 'text-green-600' : 'text-red-500'}`}>
                                        {actionLabel(a.type)}{a.ok ? ' ✓' : ' ✗'}
                                      </span>
                                    ))}
                                  </td>
                                  <td className="py-2 text-gray-400 whitespace-nowrap">{fmtTime(ex.fired_at)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ── Activity Feed view ── */}
              {enterpriseView === 'activityfeed' && (() => {
                const TYPE_OPTS = [
                  { value: '',              label: 'All activity' },
                  { value: 'created',       label: '🟢 Received' },
                  { value: 'status_change', label: '🔄 Status changes' },
                  { value: 'assignment',    label: '👤 Assignments' },
                  { value: 'score',         label: '🎯 AI Scores' },
                  { value: 'note',          label: '📝 Notes' },
                  { value: 'outreach',      label: '📤 Outreach' },
                  { value: 'followup',      label: '🔔 Follow-ups' },
                  { value: 'conflict',      label: '⚠️ Conflicts' },
                ];
                const TYPE_META = {
                  created:       { icon: '🟢', color: 'bg-green-50 border-green-200'   },
                  status_change: { icon: '🔄', color: 'bg-blue-50 border-blue-200'     },
                  assignment:    { icon: '👤', color: 'bg-violet-50 border-violet-200' },
                  score:         { icon: '🎯', color: 'bg-amber-50 border-amber-200'   },
                  note:          { icon: '📝', color: 'bg-gray-50 border-gray-200'     },
                  outreach:      { icon: '📤', color: 'bg-indigo-50 border-indigo-200' },
                  followup:      { icon: '🔔', color: 'bg-orange-50 border-orange-200' },
                  conflict:      { icon: '⚠️', color: 'bg-red-50 border-red-200'       },
                };
                const fmtTime = ts => {
                  const d = new Date(ts);
                  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                    + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                };
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Activity Feed</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Every event across all firm leads — status changes, notes, assignments, AI scores</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={activityFeedType}
                          onChange={e => { setActivityFeedType(e.target.value); setActivityFeedFetched(false); setActivityFeedOffset(0); }}
                          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-violet-300">
                          {TYPE_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                        <button
                          onClick={() => { setActivityFeedFetched(false); setActivityFeedOffset(0); fetchActivityFeed(true); }}
                          disabled={activityFeedLoading}
                          className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors disabled:opacity-50">
                          {activityFeedLoading ? <Loader size={14} className="animate-spin" /> : '↻ Refresh'}
                        </button>
                      </div>
                    </div>

                    {/* Stats row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Total Events', val: activityFeedTotal, icon: '📊' },
                        { label: 'Showing',      val: activityFeed.length, icon: '📋' },
                        { label: 'Status Changes', val: activityFeed.filter(e => e.note_type === 'status_change').length, icon: '🔄' },
                        { label: 'Notes Added',  val: activityFeed.filter(e => e.note_type === 'note').length, icon: '📝' },
                      ].map(s => (
                        <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-3 text-center">
                          <p className="text-xl">{s.icon}</p>
                          <p className="text-xl font-bold text-gray-900 tabular-nums mt-1">{s.val}</p>
                          <p className="text-xs text-gray-500">{s.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Event list */}
                    {activityFeedLoading && !activityFeedFetched ? (
                      <div className="flex items-center justify-center gap-2 py-12 text-gray-400">
                        <Loader size={18} className="animate-spin" /> Loading activity…
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {activityFeed.length === 0 && (
                          <div className="text-center py-12 text-gray-400">
                            <p className="text-3xl mb-2">🕐</p>
                            <p className="font-medium">No activity recorded yet</p>
                            <p className="text-sm mt-1">Events appear here as leads are received, scored, and worked</p>
                          </div>
                        )}
                        {activityFeed.map(ev => {
                          const meta = TYPE_META[ev.note_type] || { icon: '•', color: 'bg-gray-50 border-gray-200' };
                          return (
                            <div key={ev.id} className={`flex items-start gap-3 p-3 rounded-xl border ${meta.color} transition-all`}>
                              <span className="text-lg leading-none mt-0.5 flex-shrink-0">{meta.icon}</span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                  <div className="min-w-0">
                                    {ev.lead_name && (
                                      <span className="text-sm font-semibold text-gray-900">{ev.lead_name}</span>
                                    )}
                                    {ev.case_type && (
                                      <span className="ml-1.5 text-xs text-gray-500">{ev.case_type}</span>
                                    )}
                                    <p className="text-sm text-gray-700 mt-0.5">{ev.body}</p>
                                    {ev.attorney_name && (
                                      <p className="text-xs text-gray-400 mt-0.5">by {ev.attorney_name}</p>
                                    )}
                                  </div>
                                  <span className="text-xs text-gray-400 flex-shrink-0 whitespace-nowrap">{fmtTime(ev.created_at)}</span>
                                </div>
                                {ev.lead_token && (
                                  <p className="text-xs text-gray-300 mt-1 font-mono">{ev.lead_token}</p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {/* Load more */}
                        {activityFeedFetched && activityFeed.length < activityFeedTotal && (
                          <div className="text-center pt-2">
                            <button
                              onClick={() => fetchActivityFeed(false)}
                              disabled={activityFeedLoading}
                              className="px-5 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl transition-colors disabled:opacity-50">
                              {activityFeedLoading ? 'Loading…' : `Load more (${activityFeedTotal - activityFeed.length} remaining)`}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Source Analytics view ── */}
              {enterpriseView === 'analytics' && (() => {
                const data = analyticsData;
                const DAYS_OPTS = [7, 14, 30, 60, 90];
                const STATUS_ORDER = ['new','read','contacted','qualified','booked','closed','not_interested','lost'];
                const STATUS_META  = {
                  new:            { label: 'New',             color: 'bg-blue-500' },
                  read:           { label: 'Viewed',          color: 'bg-indigo-400' },
                  contacted:      { label: 'Contacted',       color: 'bg-violet-500' },
                  qualified:      { label: 'Qualified',       color: 'bg-amber-500' },
                  booked:         { label: 'Booked',          color: 'bg-green-500' },
                  closed:         { label: 'Closed Won',      color: 'bg-emerald-600' },
                  not_interested: { label: 'Not Interested',  color: 'bg-gray-300' },
                  lost:           { label: 'Lost',            color: 'bg-red-300' },
                };
                const SOURCE_ICONS = {
                  phone: '📞', web: '🌐', facebook: '📘', instagram: '📸', referral: '🤝',
                  chat: '💬', email: '✉️', intake: '📋', manual: '✏️', unknown: '❓',
                };
                const trendsMax = data ? Math.max(...data.trends.map(t => Number(t.total)), 1) : 1;

                return (
                  <div className="space-y-5">
                    {/* Header + controls */}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Lead Source Analytics</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Quality and conversion by channel — where your best leads come from</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {DAYS_OPTS.map(d => (
                          <button key={d}
                            onClick={() => { setAnalyticsDays(d); setAnalyticsFetched(false); fetchAnalytics(d, analyticsBreakBy); }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${analyticsDays === d ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                            {d}d
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Sub-nav */}
                    <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
                      {[
                        { id: 'sources',   label: '🔗 By Source' },
                        { id: 'funnel',    label: '🎯 Funnel' },
                        { id: 'trends',    label: '📈 Trends' },
                        { id: 'breakdown', label: '🗂 Breakdown' },
                      ].map(v => (
                        <button key={v.id}
                          onClick={() => setAnalyticsView(v.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${analyticsView === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                          {v.label}
                        </button>
                      ))}
                    </div>

                    {analyticsLoading && !analyticsFetched ? (
                      <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-violet-500" /></div>
                    ) : !data ? null : (
                      <>
                        {/* ── By Source ── */}
                        {analyticsView === 'sources' && (
                          data.sources.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                              <p className="text-3xl mb-2">📊</p>
                              <p className="text-gray-500 text-sm">No leads in the last {analyticsDays} days.</p>
                            </div>
                          ) : (
                            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                  <thead>
                                    <tr className="border-b border-gray-100 bg-gray-50">
                                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">Source</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Total</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Avg Score</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 text-red-500">🔥 Hot</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 text-orange-500">🌡️ Warm</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 text-blue-500">❄️ Cold</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Converted</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Avg Response</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-50">
                                    {data.sources.map(src => {
                                      const total    = Number(src.total);
                                      const scored   = Number(src.scored);
                                      const converted= Number(src.converted);
                                      const convPct  = total > 0 ? Math.round(converted / total * 100) : 0;
                                      const score    = src.avg_score != null ? Number(src.avg_score) : null;
                                      const scoreColor = score == null ? 'text-gray-300'
                                                       : score >= 75 ? 'text-red-600 font-black'
                                                       : score >= 45 ? 'text-orange-500 font-bold'
                                                       : 'text-blue-500';
                                      return (
                                        <tr key={src.source} className="hover:bg-gray-50/50">
                                          <td className="px-4 py-3 font-semibold text-gray-900">
                                            <span className="mr-2">{SOURCE_ICONS[src.source] || '📌'}</span>
                                            {src.source}
                                          </td>
                                          <td className="px-4 py-3 text-right tabular-nums font-bold text-gray-800">{total}</td>
                                          <td className={`px-4 py-3 text-right tabular-nums ${scoreColor}`}>{score ?? '—'}</td>
                                          <td className="px-4 py-3 text-right tabular-nums text-red-600">{src.hot || 0}</td>
                                          <td className="px-4 py-3 text-right tabular-nums text-orange-500">{src.warm || 0}</td>
                                          <td className="px-4 py-3 text-right tabular-nums text-blue-500">{src.cold || 0}</td>
                                          <td className="px-4 py-3 text-right">
                                            <span className={`tabular-nums font-semibold ${convPct >= 20 ? 'text-green-600' : convPct >= 10 ? 'text-amber-600' : 'text-gray-400'}`}>
                                              {converted} <span className="font-normal text-gray-400">({convPct}%)</span>
                                            </span>
                                          </td>
                                          <td className="px-4 py-3 text-right text-xs text-gray-500">
                                            {src.avg_response_hours != null ? `${src.avg_response_hours}h` : '—'}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )
                        )}

                        {/* ── Funnel ── */}
                        {analyticsView === 'funnel' && (
                          <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-3">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Lead status funnel — last {analyticsDays} days · {data.funnelTotal} total</p>
                            {STATUS_ORDER.map(status => {
                              const row = data.funnel.find(r => r.status === status);
                              const count = row ? Number(row.count) : 0;
                              if (!count) return null;
                              const m   = STATUS_META[status] || { label: status, color: 'bg-gray-300' };
                              const pct = data.funnelTotal > 0 ? Math.round(count / data.funnelTotal * 100) : 0;
                              return (
                                <div key={status} className="flex items-center gap-3">
                                  <p className="text-xs font-semibold text-gray-600 w-28 text-right shrink-0">{m.label}</p>
                                  <div className="flex-1 h-7 bg-gray-100 rounded-lg overflow-hidden">
                                    <div className={`h-full ${m.color} rounded-lg flex items-center px-2 transition-all`} style={{ width: `${Math.max(pct, 2)}%` }}>
                                      <span className="text-white text-xs font-bold tabular-nums">{count}</span>
                                    </div>
                                  </div>
                                  <p className="text-xs text-gray-400 w-10 tabular-nums">{pct}%</p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* ── Trends ── */}
                        {analyticsView === 'trends' && (
                          <div className="bg-white rounded-2xl border border-gray-200 p-6">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-5">Daily lead volume — last {analyticsDays} days</p>
                            {data.trends.length === 0 ? (
                              <p className="text-gray-400 text-sm text-center py-8">No data</p>
                            ) : (
                              <div className="flex items-end gap-1 h-40">
                                {data.trends.map(t => {
                                  const total = Number(t.total);
                                  const hot   = Number(t.hot || 0);
                                  const h     = Math.round((total / trendsMax) * 100);
                                  const hotH  = total > 0 ? Math.round((hot / total) * h) : 0;
                                  return (
                                    <div key={t.day} className="flex-1 flex flex-col items-center gap-0.5 group relative" title={`${new Date(t.day).toLocaleDateString('en-US',{month:'short',day:'numeric'})}: ${total} leads (${hot} hot)`}>
                                      <div className="w-full flex flex-col justify-end" style={{ height: '100%' }}>
                                        <div className="w-full rounded-t overflow-hidden" style={{ height: `${h}%`, minHeight: total > 0 ? '4px' : '0' }}>
                                          <div className="w-full bg-red-400" style={{ height: `${hotH > 0 ? Math.round(hotH/h*100) : 0}%` }} />
                                          <div className="w-full bg-violet-400 flex-1" style={{ height: `${100 - (hotH > 0 ? Math.round(hotH/h*100) : 0)}%` }} />
                                        </div>
                                      </div>
                                      <p className="text-[9px] text-gray-300 group-hover:text-gray-500 tabular-nums">{total}</p>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            <div className="flex gap-4 mt-3 justify-end">
                              <span className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-red-400 inline-block" />Hot leads</span>
                              <span className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-violet-400 inline-block" />Other</span>
                            </div>
                          </div>
                        )}

                        {/* ── Breakdown ── */}
                        {analyticsView === 'breakdown' && (
                          <div className="space-y-3">
                            <div className="flex gap-2">
                              {[{id:'case_type',label:'By Case Type'},{id:'office',label:'By Office'}].map(v => (
                                <button key={v.id}
                                  onClick={() => { setAnalyticsBreakBy(v.id); fetchAnalytics(analyticsDays, v.id); }}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${analyticsBreakBy === v.id ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                                  {v.label}
                                </button>
                              ))}
                            </div>
                            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                  <thead>
                                    <tr className="border-b border-gray-100 bg-gray-50">
                                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{analyticsBreakBy === 'office' ? 'Office' : 'Case Type'}</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Total</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Avg Score</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">🔥 Hot</th>
                                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Converted</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-50">
                                    {data.breakdown.map(row => {
                                      const total   = Number(row.total);
                                      const converted = Number(row.converted);
                                      const convPct = total > 0 ? Math.round(converted / total * 100) : 0;
                                      const score   = row.avg_score != null ? Number(row.avg_score) : null;
                                      const scoreColor = score == null ? 'text-gray-300' : score >= 75 ? 'text-red-600 font-black' : score >= 45 ? 'text-orange-500 font-bold' : 'text-blue-500';
                                      return (
                                        <tr key={row.label} className="hover:bg-gray-50/50">
                                          <td className="px-4 py-3 font-semibold text-gray-900">{row.label}</td>
                                          <td className="px-4 py-3 text-right tabular-nums font-bold text-gray-800">{total}</td>
                                          <td className={`px-4 py-3 text-right tabular-nums ${scoreColor}`}>{score ?? '—'}</td>
                                          <td className="px-4 py-3 text-right tabular-nums text-red-500">{row.hot || 0}</td>
                                          <td className="px-4 py-3 text-right">
                                            <span className={`tabular-nums font-semibold ${convPct >= 20 ? 'text-green-600' : convPct >= 10 ? 'text-amber-600' : 'text-gray-400'}`}>
                                              {converted} <span className="font-normal text-gray-400">({convPct}%)</span>
                                            </span>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                    {data.breakdown.length === 0 && (
                                      <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">No data</td></tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}

              {/* ── Broadcasts view ── */}
              {enterpriseView === 'broadcasts' && (() => {
                const TYPE_META = {
                  info:     { label: 'Announcement', bg: 'bg-blue-100',   text: 'text-blue-700',   border: 'border-blue-200',   accent: 'bg-blue-600'   },
                  urgent:   { label: '⚠️ Urgent',    bg: 'bg-red-100',    text: 'text-red-700',    border: 'border-red-300',    accent: 'bg-red-600'    },
                  policy:   { label: 'Policy Update', bg: 'bg-violet-100', text: 'text-violet-700', border: 'border-violet-200', accent: 'bg-violet-600' },
                  training: { label: 'Training',      bg: 'bg-green-100',  text: 'text-green-700',  border: 'border-green-200',  accent: 'bg-green-600'  },
                };
                const offices = allAttorneys.length
                  ? [...new Set(allAttorneys.map(a => a.office_id).filter(Boolean))]
                  : [];
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Firm Broadcasts</h3>
                        <p className="text-sm text-gray-500 mt-0.5">
                          {attorney?.is_firm_admin ? 'Send announcements to all or targeted attorneys' : 'Firm-wide announcements from your administrators'}
                        </p>
                      </div>
                      {attorney?.is_firm_admin && (
                        <button
                          onClick={() => setShowBroadcastForm(true)}
                          className="px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700">
                          + New Broadcast
                        </button>
                      )}
                    </div>

                    {/* Compose form (admin only) */}
                    {showBroadcastForm && attorney?.is_firm_admin && (
                      <div className="bg-white rounded-2xl border border-violet-200 p-6 space-y-4">
                        <div className="flex items-center justify-between mb-1">
                          <p className="font-semibold text-gray-900">New Broadcast</p>
                          <button onClick={() => setShowBroadcastForm(false)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
                        </div>

                        {/* Type */}
                        <div className="flex gap-2">
                          {Object.entries(TYPE_META).map(([k, m]) => (
                            <button key={k} onClick={() => setBroadcastDraft(d => ({ ...d, type: k }))}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${broadcastDraft.type === k ? `${m.bg} ${m.text} ${m.border}` : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                              {m.label}
                            </button>
                          ))}
                        </div>

                        {/* Title */}
                        <input
                          value={broadcastDraft.title}
                          onChange={e => setBroadcastDraft(d => ({ ...d, title: e.target.value }))}
                          placeholder="Broadcast title…"
                          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />

                        {/* Body */}
                        <textarea
                          value={broadcastDraft.body}
                          onChange={e => setBroadcastDraft(d => ({ ...d, body: e.target.value }))}
                          placeholder="Write your message…"
                          rows={5}
                          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 resize-none" />

                        {/* Targeting + email */}
                        <div className="flex items-center gap-4">
                          <div>
                            <label className="text-xs text-gray-500 font-medium block mb-1">Send to</label>
                            <select value={broadcastDraft.target}
                              onChange={e => setBroadcastDraft(d => ({ ...d, target: e.target.value, target_value: '' }))}
                              className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm">
                              <option value="all">All attorneys</option>
                              <option value="office">By office</option>
                            </select>
                          </div>
                          {broadcastDraft.target === 'office' && (
                            <div>
                              <label className="text-xs text-gray-500 font-medium block mb-1">Office</label>
                              <input value={broadcastDraft.target_value}
                                onChange={e => setBroadcastDraft(d => ({ ...d, target_value: e.target.value }))}
                                placeholder="Office ID"
                                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm w-36" />
                            </div>
                          )}
                          <label className="flex items-center gap-2 text-sm text-gray-600 mt-4 cursor-pointer">
                            <input type="checkbox" checked={broadcastDraft.send_email}
                              onChange={e => setBroadcastDraft(d => ({ ...d, send_email: e.target.checked }))}
                              className="rounded" />
                            Also send by email
                          </label>
                        </div>

                        <div className="flex gap-3 pt-1">
                          <button
                            onClick={sendBroadcast}
                            disabled={broadcastSaving || !broadcastDraft.title.trim() || !broadcastDraft.body.trim()}
                            className="px-5 py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50">
                            {broadcastSaving ? 'Sending…' : '📢 Send Broadcast'}
                          </button>
                          <button onClick={() => setShowBroadcastForm(false)}
                            className="px-4 py-2.5 bg-gray-100 text-gray-600 text-sm rounded-xl hover:bg-gray-200">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Broadcast list */}
                    {broadcastsLoading && !broadcastsFetched ? (
                      <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-violet-500" /></div>
                    ) : broadcasts.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                        <p className="text-3xl mb-2">📢</p>
                        <p className="text-gray-500 text-sm">No broadcasts yet.</p>
                        {attorney?.is_firm_admin && <p className="text-xs text-gray-400 mt-1">Use "New Broadcast" to send a firm-wide announcement.</p>}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {broadcasts.map(bc => {
                          const m   = TYPE_META[bc.type] || TYPE_META.info;
                          const isExpanded = expandedBroadcast === bc.id;
                          return (
                            <div key={bc.id}
                              className={`bg-white rounded-2xl border transition-all ${bc.type === 'urgent' ? 'border-red-200' : 'border-gray-200'} ${!bc.is_read ? 'shadow-sm ring-1 ring-violet-100' : ''}`}>
                              <div
                                className="p-5 cursor-pointer"
                                onClick={() => {
                                  setExpandedBroadcast(isExpanded ? null : bc.id);
                                  if (!bc.is_read) markBroadcastRead(bc.id);
                                  if (!isExpanded && attorney?.is_firm_admin && !broadcastReads[bc.id]) fetchBroadcastReads(bc.id);
                                }}>
                                <div className="flex items-start gap-3">
                                  <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${!bc.is_read ? m.accent : 'bg-gray-200'}`} />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${m.bg} ${m.text}`}>{m.label}</span>
                                      <p className={`font-semibold text-sm ${!bc.is_read ? 'text-gray-900' : 'text-gray-700'}`}>{bc.title}</p>
                                    </div>
                                    <div className="flex items-center gap-3 mt-1">
                                      <p className="text-xs text-gray-400">{bc.sender_name || 'Firm Admin'} · {new Date(bc.created_at).toLocaleDateString()}</p>
                                      {attorney?.is_firm_admin && (
                                        <p className="text-xs text-gray-400">{bc.read_count || 0} read · {bc.recipient_count > 0 ? `${bc.recipient_count} sent` : 'in-app only'}</p>
                                      )}
                                      {!bc.is_read && <span className="text-[10px] font-bold text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">NEW</span>}
                                    </div>
                                  </div>
                                  <span className="text-gray-300 text-sm">{isExpanded ? '▲' : '▼'}</span>
                                </div>
                              </div>
                              {isExpanded && (
                                <div className="px-5 pb-5 border-t border-gray-100 pt-4">
                                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{bc.body}</p>
                                  {/* Read receipts (admin only) */}
                                  {attorney?.is_firm_admin && (
                                    <div className="mt-4 pt-3 border-t border-gray-100">
                                      <p className="text-xs font-semibold text-gray-500 mb-2">Read receipts ({broadcastReads[bc.id]?.length ?? '…'})</p>
                                      {broadcastReadsLoading[bc.id] ? (
                                        <p className="text-xs text-gray-400">Loading…</p>
                                      ) : broadcastReads[bc.id]?.length > 0 ? (
                                        <div className="flex flex-wrap gap-1.5">
                                          {broadcastReads[bc.id].map(r => (
                                            <span key={r.attorney_token} className="text-[11px] bg-green-50 text-green-700 px-2 py-0.5 rounded-full">
                                              {r.attorney_name || r.attorney_token?.slice(-6)}
                                            </span>
                                          ))}
                                        </div>
                                      ) : (
                                        <p className="text-xs text-gray-400">No reads yet</p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Duplicates view ── */}
              {enterpriseView === 'duplicates' && (() => {
                const STATUS_TABS = [
                  { id: 'pending',   label: 'Pending',    count: dupeStats?.pending   },
                  { id: 'merged',    label: 'Merged',     count: dupeStats?.merged    },
                  { id: 'dismissed', label: 'Dismissed',  count: dupeStats?.dismissed },
                ];
                const MATCH_META = {
                  phone: { label: '📞 Phone',  bg: 'bg-blue-100',   text: 'text-blue-700'   },
                  email: { label: '✉️ Email',   bg: 'bg-purple-100', text: 'text-purple-700' },
                };
                const fmt = (d) => d ? new Date(d).toLocaleDateString() : '—';
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Lead Deduplication</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Duplicate leads detected by matching phone and email across the last 90 days</p>
                      </div>
                      {attorney?.is_firm_admin && (
                        <button
                          onClick={async () => {
                            setDupeScanning(true);
                            try {
                              await fetch('/api/enterprise/duplicates/scan', { method: 'POST', credentials: 'include' });
                              setTimeout(() => { setDupeFetched(false); fetchDuplicates(); }, 8000);
                            } catch { /* silent */ } finally { setDupeScanning(false); }
                          }}
                          disabled={dupeScanning}
                          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50">
                          {dupeScanning ? <><Loader size={14} className="animate-spin" /> Scanning…</> : '🔍 Scan Existing Leads'}
                        </button>
                      )}
                    </div>

                    {/* Stats + status filter */}
                    <div className="flex items-center gap-2 bg-gray-100 rounded-xl p-1 w-fit">
                      {STATUS_TABS.map(t => (
                        <button key={t.id}
                          onClick={() => { setDupeStatus(t.id); setDupeFetched(false); fetchDuplicates(t.id); }}
                          className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${dupeStatus === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                          {t.label}{t.count > 0 ? ` (${t.count})` : ''}
                        </button>
                      ))}
                    </div>

                    {dupeLoading && !dupeFetched ? (
                      <div className="flex justify-center py-12"><Loader size={18} className="animate-spin text-violet-500" /></div>
                    ) : dupePairs.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
                        <p className="text-3xl mb-2">🔁</p>
                        <p className="text-gray-500 text-sm">
                          {dupeStatus === 'pending' ? 'No pending duplicates — new leads are checked automatically on intake.' : `No ${dupeStatus} duplicates.`}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {dupePairs.map(pair => (
                          <div key={pair.id} className="bg-white rounded-2xl border border-gray-200 p-5">
                            {/* Match badges + confidence */}
                            <div className="flex items-center gap-2 mb-4">
                              {(pair.match_types || []).map(mt => {
                                const m = MATCH_META[mt] || {};
                                return <span key={mt} className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${m.bg} ${m.text}`}>{m.label}</span>;
                              })}
                              <span className="text-xs text-gray-400 ml-1">{pair.match_score}% confidence</span>
                              <span className="text-[10px] text-gray-300 ml-auto">Detected {fmt(pair.detected_at)}</span>
                            </div>

                            {/* Side-by-side comparison */}
                            <div className="grid grid-cols-2 gap-4 mb-4">
                              {[
                                { label: 'Primary (older)', name: pair.p_name, phone: pair.p_phone, email: pair.p_email, caseType: pair.p_case_type, state: pair.p_state, created: pair.p_created, token: pair.primary_token, accent: 'border-green-200 bg-green-50/30' },
                                { label: 'Duplicate (newer)', name: pair.d_name, phone: pair.d_phone, email: pair.d_email, caseType: pair.d_case_type, state: pair.d_state, created: pair.d_created, token: pair.dupe_token, accent: 'border-red-200 bg-red-50/20' },
                              ].map(side => (
                                <div key={side.label} className={`rounded-xl border p-4 ${side.accent}`}>
                                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">{side.label}</p>
                                  <p className="font-semibold text-gray-900 text-sm">{side.name || 'Unknown'}</p>
                                  <p className="text-xs text-gray-500 mt-0.5">{side.phone || '—'}</p>
                                  <p className="text-xs text-gray-500">{side.email || '—'}</p>
                                  <p className="text-xs text-gray-400 mt-1">{side.caseType || '—'}{side.state ? ` · ${side.state}` : ''}</p>
                                  <p className="text-[10px] text-gray-300 mt-1 font-mono">{side.token?.slice(-10)}</p>
                                  <p className="text-[10px] text-gray-300">{fmt(side.created)}</p>
                                </div>
                              ))}
                            </div>

                            {/* Actions — admin only for pending */}
                            {dupeStatus === 'pending' && attorney?.is_firm_admin && (
                              <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
                                <button
                                  onClick={() => mergePair(pair.id)}
                                  disabled={mergingId === pair.id || dismissingId === pair.id}
                                  className="px-4 py-2 bg-green-600 text-white text-xs font-bold rounded-lg hover:bg-green-700 disabled:opacity-50">
                                  {mergingId === pair.id ? 'Merging…' : '✓ Merge into Primary'}
                                </button>
                                <button
                                  onClick={() => dismissPair(pair.id)}
                                  disabled={mergingId === pair.id || dismissingId === pair.id}
                                  className="px-4 py-2 bg-gray-100 text-gray-600 text-xs font-semibold rounded-lg hover:bg-gray-200 disabled:opacity-50">
                                  {dismissingId === pair.id ? 'Dismissing…' : '✕ Not a Duplicate'}
                                </button>
                                <p className="text-[11px] text-gray-400 ml-auto">Merging archives the duplicate and copies its data to the primary lead</p>
                              </div>
                            )}
                            {dupeStatus !== 'pending' && (
                              <p className="text-xs text-gray-400 pt-2 border-t border-gray-100">
                                {pair.status === 'merged' ? `Merged by ${pair.resolved_by || 'admin'} on ${fmt(pair.resolved_at)}` : `Dismissed on ${fmt(pair.resolved_at)}`}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Intake Form Builder (Feature 15) ── */}
              {enterpriseView === 'formbuilder' && (() => {
                const FIELD_TYPES = ['text','tel','email','textarea','select','checkbox','date','number'];

                // ── Form editor modal ──────────────────────────────────────────
                const FormEditorModal = () => {
                  if (!formEditor) return null;
                  const isNew = !formEditor.id;
                  const [draft, setDraft] = React.useState(
                    formEditor.id ? { ...formEditor } : newFormTemplate()
                  );

                  const addSection = () => setDraft(d => ({
                    ...d,
                    sections: [...d.sections, { id: `s-${Date.now()}`, title: 'New Section', fields: [] }],
                  }));

                  const removeSection = (sid) => setDraft(d => ({
                    ...d, sections: d.sections.filter(s => s.id !== sid),
                  }));

                  const updateSection = (sid, key, val) => setDraft(d => ({
                    ...d, sections: d.sections.map(s => s.id === sid ? { ...s, [key]: val } : s),
                  }));

                  const addField = (sid) => {
                    const fid = `f-${Date.now()}`;
                    setDraft(d => ({
                      ...d,
                      sections: d.sections.map(s => s.id === sid ? {
                        ...s, fields: [...s.fields, { id: fid, label: 'New Field', type: 'text', required: false, maps_to: '', placeholder: '' }],
                      } : s),
                    }));
                  };

                  const removeField = (sid, fid) => setDraft(d => ({
                    ...d,
                    sections: d.sections.map(s => s.id === sid ? {
                      ...s, fields: s.fields.filter(f => f.id !== fid),
                    } : s),
                  }));

                  const updateField = (sid, fid, key, val) => setDraft(d => ({
                    ...d,
                    sections: d.sections.map(s => s.id === sid ? {
                      ...s, fields: s.fields.map(f => f.id === fid ? { ...f, [key]: val } : f),
                    } : s),
                  }));

                  const moveField = (sid, fid, dir) => {
                    setDraft(d => ({
                      ...d,
                      sections: d.sections.map(s => {
                        if (s.id !== sid) return s;
                        const idx   = s.fields.findIndex(f => f.id === fid);
                        const next  = [...s.fields];
                        const swap  = idx + dir;
                        if (swap < 0 || swap >= next.length) return s;
                        [next[idx], next[swap]] = [next[swap], next[idx]];
                        return { ...s, fields: next };
                      }),
                    }));
                  };

                  return (
                    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-8 px-4">
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl">
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                          <h2 className="text-lg font-bold text-gray-900">{isNew ? 'New Intake Form' : `Edit: ${draft.name}`}</h2>
                          <button onClick={() => setFormEditor(null)} className="text-gray-400 hover:text-gray-700 text-xl leading-none">×</button>
                        </div>

                        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                          {/* Meta */}
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-semibold text-gray-500 mb-1">Form Name *</label>
                              <input value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" placeholder="New Client Intake" />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-gray-500 mb-1">URL Slug</label>
                              <input value={draft.slug} onChange={e => setDraft(d => ({ ...d, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }))}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono" placeholder="auto-generated" />
                            </div>
                            <div className="col-span-2">
                              <label className="block text-xs font-semibold text-gray-500 mb-1">Description</label>
                              <input value={draft.description || ''} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" placeholder="Brief description shown to visitors" />
                            </div>
                          </div>

                          {/* Sections */}
                          <div className="space-y-4">
                            {draft.sections.map((section, si) => (
                              <div key={section.id} className="border border-gray-200 rounded-xl overflow-hidden">
                                {/* Section header */}
                                <div className="flex items-center gap-2 bg-gray-50 px-4 py-2.5 border-b border-gray-200">
                                  <input value={section.title}
                                    onChange={e => updateSection(section.id, 'title', e.target.value)}
                                    className="flex-1 text-sm font-semibold bg-transparent border-none outline-none text-gray-800" />
                                  <button onClick={() => removeSection(section.id)} className="text-xs text-red-400 hover:text-red-600">Remove section</button>
                                </div>

                                {/* Fields */}
                                <div className="p-3 space-y-2">
                                  {section.fields.map((field, fi) => (
                                    <div key={field.id} className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                                      <div className="grid grid-cols-12 gap-2 items-start">
                                        <div className="col-span-3">
                                          <label className="block text-xs text-gray-400 mb-0.5">Label</label>
                                          <input value={field.label} onChange={e => updateField(section.id, field.id, 'label', e.target.value)}
                                            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white" />
                                        </div>
                                        <div className="col-span-2">
                                          <label className="block text-xs text-gray-400 mb-0.5">Type</label>
                                          <select value={field.type} onChange={e => updateField(section.id, field.id, 'type', e.target.value)}
                                            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white">
                                            {FIELD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                          </select>
                                        </div>
                                        <div className="col-span-2">
                                          <label className="block text-xs text-gray-400 mb-0.5">Maps to</label>
                                          <select value={field.maps_to || ''} onChange={e => updateField(section.id, field.id, 'maps_to', e.target.value)}
                                            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white">
                                            <option value="">custom</option>
                                            <option value="caller_name">caller_name</option>
                                            <option value="caller_phone">caller_phone</option>
                                            <option value="caller_email">caller_email</option>
                                            <option value="case_type">case_type</option>
                                            <option value="caller_state">caller_state</option>
                                            <option value="notes">notes</option>
                                          </select>
                                        </div>
                                        <div className="col-span-3">
                                          <label className="block text-xs text-gray-400 mb-0.5">Placeholder</label>
                                          <input value={field.placeholder || ''} onChange={e => updateField(section.id, field.id, 'placeholder', e.target.value)}
                                            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white" />
                                        </div>
                                        <div className="col-span-2 flex items-end gap-1 pb-0.5">
                                          <label className="flex items-center gap-1 text-xs text-gray-500 cursor-pointer">
                                            <input type="checkbox" checked={field.required} onChange={e => updateField(section.id, field.id, 'required', e.target.checked)} className="accent-violet-600" />
                                            Req'd
                                          </label>
                                          <button onClick={() => moveField(section.id, field.id, -1)} disabled={fi === 0} className="text-gray-300 hover:text-gray-600 disabled:opacity-30 text-xs leading-none">▲</button>
                                          <button onClick={() => moveField(section.id, field.id, 1)} disabled={fi === section.fields.length - 1} className="text-gray-300 hover:text-gray-600 disabled:opacity-30 text-xs leading-none">▼</button>
                                          <button onClick={() => removeField(section.id, field.id)} className="text-red-300 hover:text-red-500 text-xs leading-none ml-1">×</button>
                                        </div>
                                      </div>
                                      {field.type === 'select' && (
                                        <div className="mt-2">
                                          <label className="block text-xs text-gray-400 mb-0.5">Options (one per line)</label>
                                          <textarea
                                            value={(field.options || []).join('\n')}
                                            onChange={e => updateField(section.id, field.id, 'options', e.target.value.split('\n').map(s => s.trim()).filter(Boolean))}
                                            rows={3}
                                            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white resize-none font-mono"
                                          />
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                  <button onClick={() => addField(section.id)}
                                    className="w-full text-xs text-violet-600 hover:text-violet-800 border border-dashed border-violet-200 rounded-lg py-1.5 hover:bg-violet-50 transition">
                                    + Add Field
                                  </button>
                                </div>
                              </div>
                            ))}
                            <button onClick={addSection}
                              className="w-full text-xs text-gray-500 hover:text-gray-700 border border-dashed border-gray-200 rounded-xl py-2 hover:bg-gray-50 transition">
                              + Add Section
                            </button>
                          </div>

                          {/* Settings */}
                          <div className="border border-gray-100 rounded-xl p-4 bg-gray-50/50">
                            <p className="text-xs font-semibold text-gray-500 mb-3">Form Settings</p>
                            <div className="space-y-2">
                              <div>
                                <label className="block text-xs text-gray-400 mb-0.5">Success Message</label>
                                <input
                                  value={draft.settings?.success_message || ''}
                                  onChange={e => setDraft(d => ({ ...d, settings: { ...d.settings, success_message: e.target.value } }))}
                                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white"
                                  placeholder="Thank you! We'll be in touch soon."
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 mb-0.5">Default Case Type</label>
                                <input
                                  value={draft.settings?.default_case_type || ''}
                                  onChange={e => setDraft(d => ({ ...d, settings: { ...d.settings, default_case_type: e.target.value } }))}
                                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white"
                                  placeholder="General"
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100">
                          <button onClick={() => setFormEditor(null)} className="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
                          <div className="flex gap-3">
                            <button
                              onClick={() => saveForm({ ...draft, status: 'draft' })}
                              disabled={!draft.name || formEditorSaving}
                              className="px-4 py-2 text-sm font-semibold border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition">
                              {formEditorSaving ? 'Saving…' : 'Save Draft'}
                            </button>
                            <button
                              onClick={() => saveForm({ ...draft, status: 'published' })}
                              disabled={!draft.name || formEditorSaving}
                              className="px-4 py-2 text-sm font-semibold bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-40 transition">
                              {formEditorSaving ? 'Publishing…' : 'Publish'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                };

                // ── Detail panel ───────────────────────────────────────────────
                if (formDetail) {
                  const sparkMax = Math.max(...(formAnalytics?.daily || []).map(d => parseInt(d.count) || 0), 1);
                  return (
                    <div>
                      <div className="flex items-center gap-3 mb-5">
                        <button onClick={() => { setFormDetail(null); setFormSubmissions([]); setFormAnalytics(null); }}
                          className="text-sm text-violet-600 hover:text-violet-800 flex items-center gap-1">
                          ← Back to Forms
                        </button>
                        <span className="text-gray-300">|</span>
                        <h3 className="text-lg font-bold text-gray-900">{formDetail.name}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          formDetail.status === 'published' ? 'bg-green-100 text-green-700' :
                          formDetail.status === 'archived'  ? 'bg-gray-100 text-gray-500' : 'bg-amber-100 text-amber-700'
                        }`}>{formDetail.status}</span>
                      </div>

                      {/* Stats row */}
                      <div className="grid grid-cols-4 gap-4 mb-6">
                        {[
                          { label: 'Total Submissions', val: formAnalytics?.total || formDetail.submissions || 0 },
                          { label: 'Leads Created', val: formAnalytics?.with_lead || '—' },
                          { label: 'Sections', val: formDetail.section_count || 0 },
                          { label: 'Fields', val: formDetail.field_count || 0 },
                        ].map(({ label, val }) => (
                          <div key={label} className="bg-white border border-gray-100 rounded-xl p-4">
                            <p className="text-xs text-gray-400 mb-1">{label}</p>
                            <p className="text-2xl font-bold text-gray-900">{val}</p>
                          </div>
                        ))}
                      </div>

                      {/* Sparkline */}
                      {formAnalytics?.daily?.length > 0 && (
                        <div className="bg-white border border-gray-100 rounded-xl p-4 mb-5">
                          <p className="text-xs font-semibold text-gray-500 mb-3">Submissions — last 30 days</p>
                          <div className="flex items-end gap-0.5 h-16">
                            {formAnalytics.daily.map(d => (
                              <div key={d.day} title={`${d.day}: ${d.count}`}
                                className="flex-1 bg-violet-400 rounded-sm hover:bg-violet-600 transition-all"
                                style={{ height: `${Math.max(4, (parseInt(d.count) / sparkMax) * 100)}%` }} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Share URL */}
                      {formDetail.status === 'published' && (
                        <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 mb-5 flex items-center gap-3">
                          <span className="text-xs font-semibold text-violet-700">Public URL:</span>
                          <code className="text-xs text-violet-800 flex-1 font-mono break-all">
                            {window.location.origin}/intake/{attorney?.client_token}/{formDetail.slug}
                          </code>
                          <button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/intake/${attorney?.client_token}/${formDetail.slug}`)}
                            className="text-xs text-violet-600 hover:text-violet-800 font-semibold whitespace-nowrap">Copy</button>
                        </div>
                      )}

                      {/* Submissions table */}
                      {formDetailLoading ? (
                        <div className="text-center py-10 text-gray-400 text-sm">Loading submissions…</div>
                      ) : formSubmissions.length === 0 ? (
                        <div className="text-center py-10 text-gray-400 text-sm">No submissions yet.</div>
                      ) : (
                        <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Submitted</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Name</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Phone</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Case Type</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Lead</th>
                              </tr>
                            </thead>
                            <tbody>
                              {formSubmissions.map(sub => (
                                <tr key={sub.id} className="border-b border-gray-50 hover:bg-gray-50">
                                  <td className="px-4 py-3 text-xs text-gray-500">{new Date(sub.submitted_at).toLocaleString()}</td>
                                  <td className="px-4 py-3 font-medium text-gray-800">{sub.caller_name || sub.answers?.caller_name || '—'}</td>
                                  <td className="px-4 py-3 text-gray-600">{sub.caller_phone || sub.answers?.caller_phone || '—'}</td>
                                  <td className="px-4 py-3 text-gray-600">{sub.case_type || sub.answers?.case_type || '—'}</td>
                                  <td className="px-4 py-3">
                                    {sub.lead_token
                                      ? <span className="text-xs text-violet-600 font-mono">{sub.lead_token.slice(0, 8)}…</span>
                                      : <span className="text-xs text-gray-300">—</span>}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                }

                // ── Forms list ─────────────────────────────────────────────────
                return (
                  <div>
                    <FormEditorModal />
                    {/* Header */}
                    <div className="flex items-center justify-between mb-5">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Intake Forms</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Build embeddable intake forms that flow directly into your lead pipeline.</p>
                      </div>
                      <button
                        onClick={() => setFormEditor('new')}
                        className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-lg hover:bg-violet-700 transition">
                        + New Form
                      </button>
                    </div>

                    {formsLoading ? (
                      <div className="text-center py-16 text-gray-400 text-sm">Loading forms…</div>
                    ) : forms.length === 0 ? (
                      <div className="text-center py-16">
                        <div className="text-5xl mb-4">📝</div>
                        <p className="text-gray-600 font-medium mb-2">No intake forms yet</p>
                        <p className="text-gray-400 text-sm mb-6">Create your first form to start capturing leads from your website.</p>
                        <button onClick={() => setFormEditor('new')}
                          className="px-5 py-2 bg-violet-600 text-white text-sm font-semibold rounded-lg hover:bg-violet-700 transition">
                          Create First Form
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4">
                        {forms.map(form => (
                          <div key={form.id} className="bg-white border border-gray-100 rounded-xl p-5 hover:border-violet-200 transition">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-semibold text-gray-900 truncate">{form.name}</h4>
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                                    form.status === 'published' ? 'bg-green-100 text-green-700' :
                                    form.status === 'archived'  ? 'bg-gray-100 text-gray-500' : 'bg-amber-100 text-amber-700'
                                  }`}>{form.status}</span>
                                </div>
                                {form.description && <p className="text-sm text-gray-500 mb-2">{form.description}</p>}
                                <div className="flex items-center gap-4 text-xs text-gray-400">
                                  <span>{form.section_count || 0} sections</span>
                                  <span>{form.field_count || 0} fields</span>
                                  <span>{form.submissions || 0} submissions</span>
                                  <span className="font-mono">/{form.slug}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {form.status === 'draft' && (
                                  <button onClick={() => publishForm(form.id)}
                                    className="text-xs px-3 py-1.5 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition">
                                    Publish
                                  </button>
                                )}
                                <button onClick={() => openFormDetail(form)}
                                  className="text-xs px-3 py-1.5 border border-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition">
                                  Submissions
                                </button>
                                <button onClick={() => setFormEditor(form)}
                                  className="text-xs px-3 py-1.5 border border-violet-200 text-violet-700 font-semibold rounded-lg hover:bg-violet-50 transition">
                                  Edit
                                </button>
                                {form.status !== 'archived' && (
                                  <button onClick={() => archiveForm(form.id)}
                                    className="text-xs px-3 py-1.5 text-red-400 hover:text-red-600 transition">
                                    Archive
                                  </button>
                                )}
                              </div>
                            </div>
                            {form.status === 'published' && (
                              <div className="mt-3 pt-3 border-t border-gray-50 flex items-center gap-2">
                                <span className="text-xs text-gray-400">Public URL:</span>
                                <code className="text-xs text-violet-600 font-mono flex-1 truncate">
                                  {window.location.origin}/intake/{attorney?.client_token}/{form.slug}
                                </code>
                                <button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/intake/${attorney?.client_token}/${form.slug}`)}
                                  className="text-xs text-violet-600 hover:text-violet-800 font-semibold">Copy</button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Client Portal (Feature 16) ── */}
              {enterpriseView === 'portal' && (() => {
                const STATUS_STEPS = ['new','read','contacted','qualified','booked'];
                const STATUS_LABELS = {
                  new: 'Intake Received', read: 'Under Review', contacted: 'Attorney Reached Out',
                  qualified: 'Consultation Scheduled', booked: 'Client Engaged',
                  closed: 'Matter Closed', not_interested: 'Not a Fit', lost: 'Case Declined',
                };
                const active  = portalLinks.filter(l => !l.revoked);
                const revoked = portalLinks.filter(l => l.revoked);

                return (
                  <div>
                    {/* Header */}
                    <div className="flex items-center justify-between mb-5">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Client Portal Links</h3>
                        <p className="text-sm text-gray-500 mt-0.5">
                          Share secure, no-login status pages with prospective clients so they can track their intake in real time.
                        </p>
                      </div>
                      <div className="text-sm text-gray-500">
                        <span className="font-semibold text-gray-900">{active.length}</span> active &nbsp;·&nbsp;
                        <span className="font-semibold text-gray-900">{revoked.length}</span> revoked
                      </div>
                    </div>

                    {/* How it works */}
                    <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 mb-6 flex gap-4 items-start">
                      <div className="text-2xl">🔗</div>
                      <div>
                        <p className="text-sm font-semibold text-violet-800 mb-1">How it works</p>
                        <p className="text-sm text-violet-700">
                          Open any lead in the leads view and click <strong>Create Portal Link</strong>. The unique link is automatically copied to your clipboard.
                          Text or email it to the client — they can open it anytime to see their case status, attorney name, and any updates you've marked as visible to them.
                          Links expire after 90 days and can be revoked at any time.
                        </p>
                      </div>
                    </div>

                    {/* Links table */}
                    {portalLinksLoading ? (
                      <div className="text-center py-12 text-gray-400 text-sm">Loading portal links…</div>
                    ) : portalLinks.length === 0 ? (
                      <div className="text-center py-12">
                        <div className="text-4xl mb-3">🔗</div>
                        <p className="text-gray-500 text-sm">No portal links created yet. Open a lead and create one.</p>
                      </div>
                    ) : (
                      <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Client</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Case Type</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Status</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Created By</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Accesses</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Expires</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {portalLinks.map(link => (
                              <tr key={link.id} className={`border-b border-gray-50 ${link.revoked ? 'opacity-50' : 'hover:bg-gray-50'}`}>
                                <td className="px-4 py-3 font-medium text-gray-900">
                                  {link.caller_name || '—'}
                                  {link.label && <span className="block text-xs text-gray-400">{link.label}</span>}
                                </td>
                                <td className="px-4 py-3 text-gray-600">{link.case_type || '—'}</td>
                                <td className="px-4 py-3">
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 font-medium">
                                    {STATUS_LABELS[link.attorney_status] || link.attorney_status || '—'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-gray-600 text-xs">{link.attorney_name || '—'}</td>
                                <td className="px-4 py-3 text-center">
                                  <span className="font-semibold text-gray-900">{link.access_count || 0}</span>
                                  {link.last_accessed_at && (
                                    <span className="block text-xs text-gray-400">
                                      last {new Date(link.last_accessed_at).toLocaleDateString()}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-xs text-gray-500">
                                  {link.expires_at ? new Date(link.expires_at).toLocaleDateString() : 'Never'}
                                </td>
                                <td className="px-4 py-3">
                                  {link.revoked ? (
                                    <span className="text-xs text-gray-400">Revoked</span>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={() => navigator.clipboard.writeText(`${window.location.origin}/portal/${link.access_token}`)}
                                        className="text-xs text-violet-600 hover:text-violet-800 font-medium">
                                        Copy
                                      </button>
                                      <button
                                        onClick={() => revokePortalLink(link.id, link.lead_token)}
                                        className="text-xs text-red-400 hover:text-red-600">
                                        Revoke
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── CSV Lead Import (Feature 17) ── */}
              {enterpriseView === 'import' && (() => {
                const LEAD_FIELDS = {
                  caller_name:  'Full Name',
                  caller_phone: 'Phone',
                  caller_email: 'Email',
                  case_type:    'Case Type',
                  caller_state: 'State',
                  notes:        'Notes',
                  source:       'Lead Source',
                  tags:         'Tags (comma-separated)',
                };

                // ── Step 4: Done ──────────────────────────────────────────────
                if (importStep === 4) {
                  const job = importResult;
                  const running = job?.status === 'running' || (!job?.status && importRunning);
                  return (
                    <div className="max-w-xl mx-auto text-center py-8">
                      {running ? (
                        <>
                          <div className="w-16 h-16 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto mb-5" />
                          <h3 className="text-lg font-bold text-gray-900 mb-2">Import in Progress</h3>
                          <p className="text-gray-500 text-sm mb-1">{job?.total || importResult?.total || 0} rows queued</p>
                          {job?.imported > 0 && <p className="text-violet-600 font-medium text-sm">{job.imported} imported so far…</p>}
                        </>
                      ) : (
                        <>
                          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
                            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                          <h3 className="text-lg font-bold text-gray-900 mb-2">Import Complete</h3>
                          <div className="grid grid-cols-3 gap-4 my-5">
                            <div className="bg-green-50 rounded-xl p-4">
                              <p className="text-2xl font-bold text-green-700">{job?.imported ?? '—'}</p>
                              <p className="text-xs text-green-600 mt-1">Imported</p>
                            </div>
                            <div className="bg-amber-50 rounded-xl p-4">
                              <p className="text-2xl font-bold text-amber-700">{job?.skipped ?? '—'}</p>
                              <p className="text-xs text-amber-600 mt-1">Skipped</p>
                            </div>
                            <div className="bg-red-50 rounded-xl p-4">
                              <p className="text-2xl font-bold text-red-700">{job?.errors ?? '—'}</p>
                              <p className="text-xs text-red-600 mt-1">Errors</p>
                            </div>
                          </div>
                          {job?.error_log?.length > 0 && (
                            <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-left mb-5 max-h-40 overflow-y-auto">
                              <p className="text-xs font-semibold text-red-700 mb-2">Row errors (first {job.error_log.length}):</p>
                              {job.error_log.map((e, i) => (
                                <p key={i} className="text-xs text-red-600">Row {e.row}: {e.error}</p>
                              ))}
                            </div>
                          )}
                          <button onClick={resetImport}
                            className="px-5 py-2 bg-violet-600 text-white font-semibold text-sm rounded-lg hover:bg-violet-700 transition">
                            Import Another File
                          </button>
                        </>
                      )}
                    </div>
                  );
                }

                // ── Step 3: Confirm ───────────────────────────────────────────
                if (importStep === 3) {
                  const mappedCount = Object.values(importFieldMap).filter(Boolean).length;
                  const hasName = Object.values(importFieldMap).includes('caller_name');
                  const hasPhone = Object.values(importFieldMap).includes('caller_phone');
                  return (
                    <div className="max-w-2xl mx-auto">
                      <div className="flex items-center gap-3 mb-5">
                        <button onClick={() => setImportStep(2)} className="text-sm text-violet-600 hover:text-violet-800">← Back</button>
                        <h3 className="text-lg font-bold text-gray-900">Confirm Import</h3>
                      </div>
                      <div className="bg-white border border-gray-100 rounded-xl p-5 mb-5">
                        <p className="text-sm text-gray-600 mb-4">
                          <strong>{importPreview?.total || 0}</strong> rows in <strong>{importFile?.name}</strong> will be imported.
                          <br />{mappedCount} fields mapped.
                          {(!hasName && !hasPhone) && <span className="text-red-500 block mt-1">Warning: No Name or Phone column mapped — rows without either will be skipped.</span>}
                        </p>
                        <div className="space-y-1.5">
                          {Object.entries(importFieldMap).filter(([,v]) => v).map(([col, field]) => (
                            <div key={col} className="flex items-center gap-2 text-sm">
                              <span className="font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-xs">{col}</span>
                              <span className="text-gray-400">→</span>
                              <span className="text-violet-700 font-medium">{LEAD_FIELDS[field] || field}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      {importPreview?.sample?.length > 0 && (
                        <div className="bg-white border border-gray-100 rounded-xl overflow-hidden mb-5">
                          <p className="text-xs font-semibold text-gray-500 px-4 py-3 border-b border-gray-50">Preview (first {Math.min(importPreview.sample.length, 5)} rows)</p>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50">
                                  {importPreview.headers.map(h => (
                                    <th key={h} className="text-left px-3 py-2 text-gray-500 font-semibold whitespace-nowrap">
                                      {h}
                                      {importFieldMap[h] && <span className="block text-violet-500 font-normal">→ {LEAD_FIELDS[importFieldMap[h]] || importFieldMap[h]}</span>}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {importPreview.sample.slice(0, 5).map((row, i) => (
                                  <tr key={i} className="border-t border-gray-50">
                                    {importPreview.headers.map(h => (
                                      <td key={h} className="px-3 py-2 text-gray-700 max-w-32 truncate">{row[h] || '—'}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      <div className="flex justify-end gap-3">
                        <button onClick={resetImport} className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700">Cancel</button>
                        <button
                          onClick={runImport}
                          disabled={importRunning}
                          className="px-5 py-2 bg-violet-600 text-white font-semibold text-sm rounded-lg hover:bg-violet-700 disabled:opacity-50 transition">
                          {importRunning ? 'Starting…' : `Import ${importPreview?.total || ''} Leads`}
                        </button>
                      </div>
                    </div>
                  );
                }

                // ── Step 2: Map fields ────────────────────────────────────────
                if (importStep === 2 && importPreview) {
                  return (
                    <div className="max-w-2xl mx-auto">
                      <div className="flex items-center gap-3 mb-5">
                        <button onClick={() => setImportStep(1)} className="text-sm text-violet-600 hover:text-violet-800">← Back</button>
                        <h3 className="text-lg font-bold text-gray-900">Map Columns</h3>
                        <span className="text-sm text-gray-400">{importPreview.total} rows · {importPreview.headers.length} columns</span>
                      </div>

                      <div className="bg-white border border-gray-100 rounded-xl overflow-hidden mb-5">
                        <div className="px-5 py-3.5 border-b border-gray-50 bg-gray-50/50">
                          <p className="text-xs font-semibold text-gray-500">Match each CSV column to an IntakeAI field. Unmapped columns are ignored.</p>
                        </div>
                        <div className="divide-y divide-gray-50">
                          {importPreview.headers.map(header => (
                            <div key={header} className="flex items-center gap-4 px-5 py-3">
                              <div className="w-48 shrink-0">
                                <span className="text-sm font-mono text-gray-700">{header}</span>
                                {importPreview.sample[0]?.[header] && (
                                  <span className="block text-xs text-gray-400 truncate">{importPreview.sample[0][header]}</span>
                                )}
                              </div>
                              <span className="text-gray-300 shrink-0">→</span>
                              <select
                                value={importFieldMap[header] || ''}
                                onChange={e => setImportFieldMap(prev => ({ ...prev, [header]: e.target.value || null }))}
                                className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-violet-300">
                                <option value="">— Skip this column —</option>
                                {Object.entries(LEAD_FIELDS).map(([val, label]) => (
                                  <option key={val} value={val}>{label}</option>
                                ))}
                              </select>
                              {importFieldMap[header] && (
                                <span className="text-xs text-green-600 shrink-0">✓</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button onClick={() => setImportStep(3)}
                          className="px-5 py-2 bg-violet-600 text-white font-semibold text-sm rounded-lg hover:bg-violet-700 transition">
                          Review & Import →
                        </button>
                      </div>
                    </div>
                  );
                }

                // ── Step 1: Upload ────────────────────────────────────────────
                if (importStep === 1) {
                  return (
                    <div className="max-w-xl mx-auto">
                      <div className="flex items-center gap-3 mb-5">
                        <button onClick={resetImport} className="text-sm text-violet-600 hover:text-violet-800">← Back</button>
                        <h3 className="text-lg font-bold text-gray-900">Upload CSV</h3>
                      </div>
                      <label className="block w-full border-2 border-dashed border-violet-200 rounded-2xl p-12 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50/30 transition group">
                        <input type="file" accept=".csv,text/csv" className="hidden"
                          onChange={e => { const f = e.target.files?.[0]; if (f) previewImport(f); }} />
                        <div className="text-5xl mb-4">📄</div>
                        <p className="text-base font-semibold text-gray-700 mb-1 group-hover:text-violet-700">Drop a CSV file here or click to browse</p>
                        <p className="text-sm text-gray-400">Column headers in row 1. UTF-8 encoding. Up to 5,000 rows.</p>
                      </label>
                      <div className="mt-5 bg-gray-50 rounded-xl p-4">
                        <p className="text-xs font-semibold text-gray-600 mb-2">Tips for a smooth import:</p>
                        <ul className="text-xs text-gray-500 space-y-1 list-disc list-inside">
                          <li>Include a header row with column names (Name, Phone, Email, etc.)</li>
                          <li>IntakeAI auto-detects common column names and pre-fills the mapping</li>
                          <li>Rows with no name and no phone will be skipped</li>
                          <li>Duplicate leads are not filtered — run the dedup tool after importing if needed</li>
                        </ul>
                      </div>
                    </div>
                  );
                }

                // ── Step 0: List / landing ────────────────────────────────────
                return (
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Lead Import</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Bulk-import leads from a spreadsheet or CRM export.</p>
                      </div>
                      <button onClick={() => setImportStep(1)}
                        className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-lg hover:bg-violet-700 transition">
                        + New Import
                      </button>
                    </div>

                    {importJobsLoading ? (
                      <div className="text-center py-12 text-gray-400 text-sm">Loading import history…</div>
                    ) : importJobs.length === 0 ? (
                      <div className="text-center py-16">
                        <div className="text-5xl mb-4">📥</div>
                        <p className="text-gray-600 font-medium mb-2">No imports yet</p>
                        <p className="text-gray-400 text-sm mb-6">Upload a CSV to bulk-import leads from any source.</p>
                        <button onClick={() => setImportStep(1)}
                          className="px-5 py-2 bg-violet-600 text-white font-semibold text-sm rounded-lg hover:bg-violet-700 transition">
                          Start First Import
                        </button>
                      </div>
                    ) : (
                      <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">File</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Status</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">Total</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">Imported</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">Skipped</th>
                              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">Errors</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">By</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Date</th>
                              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500"></th>
                            </tr>
                          </thead>
                          <tbody>
                            {importJobs.map(job => (
                              <tr key={job.id} className="border-b border-gray-50 hover:bg-gray-50">
                                <td className="px-4 py-3 font-medium text-gray-800 max-w-48 truncate">{job.filename}</td>
                                <td className="px-4 py-3">
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                                    job.status === 'completed' ? 'bg-green-100 text-green-700' :
                                    job.status === 'running'   ? 'bg-blue-100 text-blue-700' :
                                    job.status === 'failed'    ? 'bg-red-100 text-red-700' :
                                                                  'bg-gray-100 text-gray-500'
                                  }`}>{job.status}</span>
                                </td>
                                <td className="px-4 py-3 text-right text-gray-600 font-mono">{job.total_rows}</td>
                                <td className="px-4 py-3 text-right text-green-600 font-mono font-semibold">{job.imported}</td>
                                <td className="px-4 py-3 text-right text-amber-600 font-mono">{job.skipped}</td>
                                <td className="px-4 py-3 text-right text-red-500 font-mono">{job.errors}</td>
                                <td className="px-4 py-3 text-gray-500 text-xs">{job.created_by_name || '—'}</td>
                                <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">{new Date(job.created_at).toLocaleDateString()}</td>
                                <td className="px-4 py-3">
                                  {job.status === 'running' && (
                                    <button onClick={() => refreshImportJob(job.id)} className="text-xs text-blue-500 hover:text-blue-700">Refresh</button>
                                  )}
                                  {job.errors > 0 && (
                                    <button onClick={() => setImportJobDetail(job)} className="text-xs text-red-500 hover:text-red-700">Errors</button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Error log modal */}
                    {importJobDetail && importJobDetail.error_log?.length > 0 && (
                      <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-6">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
                          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                            <h2 className="font-bold text-gray-900">Import Errors — {importJobDetail.filename}</h2>
                            <button onClick={() => setImportJobDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                          </div>
                          <div className="p-6 max-h-80 overflow-y-auto space-y-1">
                            {importJobDetail.error_log.map((e, i) => (
                              <div key={i} className="text-sm text-red-600">Row {e.row}: {e.error}</div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Reports & Export (Feature 18) ── */}
              {enterpriseView === 'reports' && (() => {
                const DAYS_OPTS = [7, 30, 60, 90, 180, 365];
                const DIM_OPTS  = [
                  { val: 'source',      label: 'Lead Source' },
                  { val: 'case_type',   label: 'Case Type' },
                  { val: 'caller_state',label: 'State' },
                ];

                const FUNNEL_LABELS = {
                  new: 'New', read: 'Reviewed', contacted: 'Contacted',
                  qualified: 'Qualified', booked: 'Booked', closed: 'Closed',
                  not_interested: 'Not a Fit', lost: 'Lost',
                };
                const FUNNEL_COLORS = {
                  new: 'bg-blue-400', read: 'bg-indigo-400', contacted: 'bg-violet-400',
                  qualified: 'bg-purple-400', booked: 'bg-green-500', closed: 'bg-gray-400',
                  not_interested: 'bg-amber-400', lost: 'bg-red-400',
                };

                const totalLeads   = parseInt(reportSummary?.total_leads || 0);
                const funnelMax    = Math.max(...reportFunnel.map(f => parseInt(f.count) || 0), 1);
                const dailyMax     = Math.max(...reportDaily.map(d => parseInt(d.leads) || 0), 1);
                const breakdownMax = Math.max(...(reportBreakdown.rows || []).map(r => parseInt(r.total) || 0), 1);

                const delta = (cur, prev) => {
                  if (!cur || !prev || parseFloat(prev) === 0) return null;
                  const d = ((parseFloat(cur) - parseFloat(prev)) / parseFloat(prev)) * 100;
                  return { value: Math.abs(d).toFixed(0), up: d >= 0 };
                };

                return (
                  <div className="space-y-6">
                    {/* Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {DAYS_OPTS.map(d => (
                          <button key={d} onClick={() => {
                            setReportsDays(d);
                            setReportsFetched(false);
                            fetchReports(d, reportDim);
                          }}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                              reportsDays === d ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}>
                            {d === 365 ? '1yr' : `${d}d`}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => exportReport('leads')} disabled={reportExporting}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition">
                          ⬇ Export Leads CSV
                        </button>
                        <button onClick={() => exportReport('attorneys')} disabled={reportExporting}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition">
                          ⬇ Attorney Performance CSV
                        </button>
                      </div>
                    </div>

                    {reportsLoading && !reportSummary ? (
                      <div className="text-center py-16 text-gray-400 text-sm">Loading reports…</div>
                    ) : (
                      <>
                        {/* KPI cards */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          {[
                            { label: 'Total Leads', val: totalLeads, prev: reportSummary ? delta(totalLeads, parseInt(reportSummary?.total_leads || 0)) : null, format: v => v },
                            { label: 'Conversion Rate', val: `${reportSummary?.conversion_rate || 0}%`, sub: `${reportSummary?.conversions || 0} converted` },
                            { label: 'Avg AI Score', val: reportSummary?.avg_score ? `${reportSummary.avg_score}/100` : '—', sub: 'across scored leads' },
                            { label: 'Avg Response Time', val: reportSummary?.avg_response_min ? `${Math.round(reportSummary.avg_response_min / 60)}h ${reportSummary.avg_response_min % 60}m` : '—', sub: 'to first contact' },
                          ].map(({ label, val, sub }) => (
                            <div key={label} className="bg-white border border-gray-100 rounded-xl p-4">
                              <p className="text-xs text-gray-400 mb-1">{label}</p>
                              <p className="text-2xl font-bold text-gray-900 tabular-nums">{val}</p>
                              {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
                            </div>
                          ))}
                        </div>

                        {/* Volume chart */}
                        {reportDaily.length > 0 && (
                          <div className="bg-white border border-gray-100 rounded-xl p-5">
                            <p className="text-sm font-bold text-gray-700 mb-4">Lead Volume — last {reportsDays} days</p>
                            <div className="flex items-end gap-0.5 h-28">
                              {reportDaily.map(d => (
                                <div key={d.day} className="flex-1 flex flex-col items-center justify-end gap-0.5" title={`${d.day}: ${d.leads} leads, ${d.conversions} converted`}>
                                  {parseInt(d.conversions) > 0 && (
                                    <div className="w-full bg-green-400 rounded-sm"
                                      style={{ height: `${Math.max(2, (parseInt(d.conversions) / dailyMax) * 112 * 0.8)}px` }} />
                                  )}
                                  <div className="w-full bg-violet-200 rounded-sm hover:bg-violet-400 transition"
                                    style={{ height: `${Math.max(2, ((parseInt(d.leads) - parseInt(d.conversions)) / dailyMax) * 112 * 0.8)}px` }} />
                                </div>
                              ))}
                            </div>
                            <div className="flex items-center gap-4 mt-3">
                              <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-violet-200 rounded-sm" /><span className="text-xs text-gray-500">Leads</span></div>
                              <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-green-400 rounded-sm" /><span className="text-xs text-gray-500">Conversions</span></div>
                            </div>
                          </div>
                        )}

                        {/* Funnel */}
                        {reportFunnel.length > 0 && (
                          <div className="bg-white border border-gray-100 rounded-xl p-5">
                            <p className="text-sm font-bold text-gray-700 mb-4">Conversion Funnel</p>
                            <div className="space-y-2">
                              {reportFunnel.filter(f => parseInt(f.count) > 0).map(f => (
                                <div key={f.status} className="flex items-center gap-3">
                                  <span className="text-xs text-gray-500 w-28 text-right shrink-0">{FUNNEL_LABELS[f.status] || f.status}</span>
                                  <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full flex items-center justify-end pr-2 transition-all ${FUNNEL_COLORS[f.status] || 'bg-violet-400'}`}
                                      style={{ width: `${Math.max(4, (parseInt(f.count) / funnelMax) * 100)}%` }}>
                                      <span className="text-white text-xs font-bold">{f.count}</span>
                                    </div>
                                  </div>
                                  <span className="text-xs text-gray-400 w-12 shrink-0">
                                    {totalLeads ? `${Math.round((parseInt(f.count) / totalLeads) * 100)}%` : ''}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Breakdown table */}
                        <div className="bg-white border border-gray-100 rounded-xl p-5">
                          <div className="flex items-center justify-between mb-4">
                            <p className="text-sm font-bold text-gray-700">Breakdown by</p>
                            <div className="flex items-center gap-1">
                              {DIM_OPTS.map(d => (
                                <button key={d.val} onClick={() => {
                                  setReportDim(d.val);
                                  fetchBreakdown(d.val);
                                }}
                                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                                    reportDim === d.val ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                  }`}>
                                  {d.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          {(reportBreakdown.rows || []).length === 0 ? (
                            <p className="text-sm text-gray-400 text-center py-4">No data</p>
                          ) : (
                            <div className="space-y-2">
                              {(reportBreakdown.rows || []).map(row => (
                                <div key={row.label} className="flex items-center gap-3">
                                  <span className="text-xs text-gray-700 w-36 truncate shrink-0 font-medium">{row.label}</span>
                                  <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                                    <div
                                      className="h-full bg-violet-400 rounded-full"
                                      style={{ width: `${Math.max(2, (parseInt(row.total) / breakdownMax) * 100)}%` }}
                                    />
                                  </div>
                                  <span className="text-xs text-gray-600 font-mono w-10 text-right shrink-0">{row.total}</span>
                                  <span className="text-xs text-green-600 w-14 text-right shrink-0">
                                    {row.conv_rate ? `${row.conv_rate}%` : '—'}
                                  </span>
                                  <span className="text-xs text-gray-400 w-12 text-right shrink-0">
                                    {row.avg_score ? `⭐${row.avg_score}` : ''}
                                  </span>
                                </div>
                              ))}
                              <div className="flex items-center gap-3 pt-1 border-t border-gray-50">
                                <span className="text-xs text-gray-400 w-36 shrink-0"></span>
                                <div className="flex-1" />
                                <span className="text-xs text-gray-400 w-10 text-right shrink-0">leads</span>
                                <span className="text-xs text-gray-400 w-14 text-right shrink-0">conv %</span>
                                <span className="text-xs text-gray-400 w-12 text-right shrink-0">score</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}

              {/* ── Referral Tracking (Feature 24) ── */}
              {enterpriseView === 'referrals' && (() => {
                const STATUS_OPTS = ['all','pending','qualified','converted','lost'];
                const RTYPE_ICONS = { client: '👤', attorney: '⚖️', source: '📡', partner: '🤝' };
                const STATUS_COLORS = {
                  pending:   'bg-yellow-100 text-yellow-700',
                  qualified: 'bg-blue-100 text-blue-700',
                  converted: 'bg-green-100 text-green-700',
                  lost:      'bg-gray-100 text-gray-500',
                };
                const DAYS_OPTS = [7,30,60,90,180,365];

                const ReferralModal = ({ editing }) => {
                  const isNew = !editing;
                  const init  = editing || {};
                  const [rname,  setRname]  = useState(init.referrer_name || '');
                  const [rtype,  setRtype]  = useState(init.referrer_type || 'client');
                  const [rphone, setRphone] = useState(init.referrer_phone || '');
                  const [remail, setRemail] = useState(init.referrer_email || '');
                  const [src,    setSrc]    = useState(init.source_label || '');
                  const [notes,  setNotes]  = useState(init.notes || '');
                  const [reward, setReward] = useState(init.reward_amount != null ? String(init.reward_amount) : '');
                  const [leadTok,setLeadTok]= useState(init.lead_token || '');
                  const [status, setStatus] = useState(init.status || 'pending');
                  const [paid,   setPaid]   = useState(init.reward_paid || false);

                  return (
                    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => { setReferralCompose(false); setReferralEditing(null); }}>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
                          <h3 className="text-lg font-bold text-gray-900">{isNew ? 'Record Referral' : 'Edit Referral'}</h3>
                          <button onClick={() => { setReferralCompose(false); setReferralEditing(null); }} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                          {/* Referrer type */}
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Referrer Type</label>
                            <div className="grid grid-cols-4 gap-2">
                              {['client','attorney','source','partner'].map(t => (
                                <button key={t} onClick={() => setRtype(t)}
                                  className={`py-2 rounded-xl border text-sm font-semibold capitalize transition-all ${rtype === t ? 'bg-violet-600 text-white border-violet-600' : 'border-gray-200 text-gray-600 hover:border-violet-300'}`}>
                                  {RTYPE_ICONS[t]} {t}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Referrer Name <span className="text-red-500">*</span></label>
                            <input value={rname} onChange={e => setRname(e.target.value)} placeholder="Full name"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Phone</label>
                              <input value={rphone} onChange={e => setRphone(e.target.value)} placeholder="+1 (555) 000-0000"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Email</label>
                              <input type="email" value={remail} onChange={e => setRemail(e.target.value)} placeholder="email@example.com"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                          </div>
                          {rtype === 'source' && (
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Source Label</label>
                              <input value={src} onChange={e => setSrc(e.target.value)} placeholder="e.g. Google Ads, Radio Ad, Billboard"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                          )}
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Linked Lead Token</label>
                            <input value={leadTok} onChange={e => setLeadTok(e.target.value)} placeholder="lead_tok_… (optional)"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                          {!isNew && (
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Status</label>
                              <select value={status} onChange={e => setStatus(e.target.value)}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                                {STATUS_OPTS.filter(s=>s!=='all').map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
                              </select>
                            </div>
                          )}
                          <div className="grid grid-cols-2 gap-3 items-end">
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Reward Amount ($)</label>
                              <input type="number" min="0" step="0.01" value={reward} onChange={e => setReward(e.target.value)} placeholder="0.00"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                            {!isNew && (
                              <label className="flex items-center gap-2 cursor-pointer pb-1">
                                <input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} className="accent-violet-600 w-4 h-4" />
                                <span className="text-sm font-semibold text-gray-700">Reward Paid</span>
                              </label>
                            )}
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Notes</label>
                            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Internal notes…"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                        </div>
                        <div className="flex justify-end gap-3 px-6 pb-6 sticky bottom-0 bg-white border-t border-gray-100 pt-4 rounded-b-2xl">
                          <button onClick={() => { setReferralCompose(false); setReferralEditing(null); }} className="text-sm text-gray-600 font-medium px-4 py-2">Cancel</button>
                          <button disabled={!rname || referralSaving}
                            onClick={() => saveReferral(isNew
                              ? { referrer_name: rname, referrer_type: rtype, referrer_phone: rphone||undefined, referrer_email: remail||undefined, source_label: src||undefined, notes: notes||undefined, reward_amount: reward||undefined, lead_token: leadTok||undefined }
                              : { id: editing.id, referrer_name: rname, referrer_type: rtype, referrer_phone: rphone||undefined, referrer_email: remail||undefined, source_label: src||undefined, notes: notes||undefined, reward_amount: reward||undefined, lead_token: leadTok||undefined, status, reward_paid: paid }
                            )}
                            className="px-5 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 disabled:opacity-40 transition-all">
                            {referralSaving ? 'Saving…' : isNew ? 'Record Referral' : 'Save Changes'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                };

                const fmt$ = (v) => v != null ? `$${parseFloat(v).toFixed(2)}` : '—';

                return (
                  <div className="space-y-6">
                    {(referralCompose || referralEditing) && <ReferralModal editing={referralEditing} />}

                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">Referral Tracking</h2>
                        <p className="text-sm text-gray-500 mt-0.5">Track every client, attorney, and source referral — and the rewards you owe.</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <select value={referralDays} onChange={e => { setReferralDays(+e.target.value); fetchReferrals(undefined, +e.target.value); }}
                          className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                          {DAYS_OPTS.map(d => <option key={d} value={d}>Last {d} days</option>)}
                        </select>
                        <button onClick={() => { setReferralEditing(null); setReferralCompose(true); }}
                          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 transition-all">
                          <Plus size={15} /> Record Referral
                        </button>
                      </div>
                    </div>

                    {/* Stats */}
                    {referralStats && (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                          { label: 'Total Referrals',     val: referralStats.total || 0,           icon: '🤝', sub: null },
                          { label: 'Converted',           val: referralStats.converted || 0,        icon: '✅', sub: `${referralStats.conversion_rate || 0}% rate` },
                          { label: 'Rewards Paid',        val: fmt$(referralStats.rewards_paid_amt),icon: '💸', sub: `${referralStats.rewards_paid_count || 0} payments` },
                          { label: 'Rewards Owed',        val: fmt$(referralStats.rewards_owed_amt),icon: '⏳', sub: 'unpaid' },
                        ].map(s => (
                          <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-center">
                            <div className="text-2xl mb-1">{s.icon}</div>
                            <p className="text-2xl font-bold text-gray-900 tabular-nums">{s.val}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                            {s.sub && <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Leaderboard */}
                    {referralLeader.length > 0 && (
                      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                        <div className="px-5 py-4 border-b border-gray-50">
                          <h3 className="text-sm font-bold text-gray-700">Top Referrers</h3>
                        </div>
                        <div className="divide-y divide-gray-50">
                          {referralLeader.slice(0, 10).map((r, i) => (
                            <div key={i} className="flex items-center gap-4 px-5 py-3">
                              <span className="text-lg font-bold text-gray-400 w-6 text-center shrink-0">{i + 1}</span>
                              <span className="text-xl shrink-0">{RTYPE_ICONS[r.referrer_type] || '👤'}</span>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-900">{r.referrer_name}</p>
                                {r.referrer_email && <p className="text-xs text-gray-400">{r.referrer_email}</p>}
                              </div>
                              <div className="flex items-center gap-4 text-right">
                                <div>
                                  <p className="text-sm font-bold text-gray-900 tabular-nums">{r.conversions}</p>
                                  <p className="text-xs text-gray-400">converted</p>
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-gray-900 tabular-nums">{r.total_referrals}</p>
                                  <p className="text-xs text-gray-400">total</p>
                                </div>
                                {parseFloat(r.total_rewards) > 0 && (
                                  <div>
                                    <p className="text-sm font-bold text-green-700 tabular-nums">{fmt$(r.total_rewards)}</p>
                                    <p className="text-xs text-gray-400">rewards</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Referral list */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                        <h3 className="text-sm font-bold text-gray-700">All Referrals</h3>
                        <div className="flex gap-1 flex-wrap">
                          {STATUS_OPTS.map(s => (
                            <button key={s}
                              onClick={() => { setReferralStatusFilter(s); fetchReferrals(s); }}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${referralStatusFilter === s ? 'bg-violet-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
                              {s === 'all' ? 'All' : s.charAt(0).toUpperCase()+s.slice(1)}
                            </button>
                          ))}
                        </div>
                      </div>

                      {referralLoading ? (
                        <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" /></div>
                      ) : referrals.length === 0 ? (
                        <div className="text-center py-12">
                          <div className="text-4xl mb-3">🤝</div>
                          <p className="text-sm text-gray-500">No referrals recorded yet.</p>
                          <button onClick={() => setReferralCompose(true)} className="mt-3 text-sm text-violet-600 font-semibold hover:underline">Record your first referral</button>
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {referrals.map(r => (
                            <div key={r.id} className="flex items-start gap-4 px-5 py-4 hover:bg-gray-50">
                              <span className="text-xl shrink-0 mt-0.5">{RTYPE_ICONS[r.referrer_type] || '👤'}</span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                  <p className="text-sm font-bold text-gray-900">{r.referrer_name}</p>
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[r.status] || 'bg-gray-100 text-gray-500'}`}>{r.status}</span>
                                  {r.reward_paid && <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold">Reward Paid</span>}
                                </div>
                                <p className="text-xs text-gray-500">
                                  {[r.referrer_phone, r.referrer_email, r.source_label].filter(Boolean).join(' · ')}
                                </p>
                                {r.caller_name && <p className="text-xs text-gray-400 mt-0.5">Lead: {r.caller_name}{r.case_type ? ` · ${r.case_type}` : ''}</p>}
                                {r.notes && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{r.notes}</p>}
                                <p className="text-xs text-gray-400 mt-0.5">{new Date(r.created_at).toLocaleDateString()}</p>
                              </div>
                              <div className="shrink-0 text-right">
                                {r.reward_amount != null && (
                                  <p className={`text-sm font-bold tabular-nums ${r.reward_paid ? 'text-green-600' : 'text-gray-700'}`}>{fmt$(r.reward_amount)}</p>
                                )}
                                <div className="flex gap-2 mt-1 justify-end">
                                  {r.status !== 'converted' && (
                                    <button onClick={() => saveReferral({ id: r.id, status: 'converted' })} className="text-xs text-green-600 font-medium hover:underline">Convert</button>
                                  )}
                                  {r.reward_amount != null && !r.reward_paid && (
                                    <button onClick={() => saveReferral({ id: r.id, reward_paid: true })} className="text-xs text-violet-600 font-medium hover:underline">Mark Paid</button>
                                  )}
                                  <button onClick={() => setReferralEditing(r)} className="text-xs text-gray-600 font-medium hover:underline">Edit</button>
                                  <button onClick={() => deleteReferral(r.id)} className="text-xs text-red-500 font-medium hover:underline">Delete</button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ── Role & Permission Manager (Feature 22) ── */}
              {enterpriseView === 'roles' && attorney?.is_firm_admin && (() => {
                const SCOPE_GROUPS = {
                  'Leads':        ['leads.view','leads.claim','leads.edit','leads.delete'],
                  'Outreach':     ['outreach.send'],
                  'Appointments': ['appointments.manage'],
                  'Reports':      ['reports.view','reports.export'],
                  'Broadcasts':   ['broadcasts.send'],
                  'Imports':      ['imports.run'],
                  'Forms':        ['forms.manage'],
                  'Portal':       ['portal.manage'],
                  'Workflows':    ['workflows.manage'],
                  'Webhooks':     ['webhooks.manage'],
                  'Analytics':    ['analytics.view'],
                  'Attorneys':    ['attorneys.view','attorneys.manage'],
                  'Billing':      ['billing.view'],
                  'Audit':        ['audit.view'],
                };

                const RoleEditorModal = () => {
                  const isNew = roleEditor === 'new';
                  const init  = isNew ? { name: '', description: '', permissions: [] } : { ...roleEditor };
                  const [name, setName]     = useState(init.name);
                  const [desc, setDesc]     = useState(init.description || '');
                  const [perms, setPerms]   = useState(new Set(init.permissions || []));
                  const toggle = (p) => setPerms(prev => { const s = new Set(prev); s.has(p) ? s.delete(p) : s.add(p); return s; });
                  const toggleGroup = (scopes) => {
                    const allOn = scopes.every(s => perms.has(s));
                    setPerms(prev => {
                      const s = new Set(prev);
                      scopes.forEach(p => allOn ? s.delete(p) : s.add(p));
                      return s;
                    });
                  };

                  return (
                    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setRoleEditor(null)}>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
                          <h3 className="text-lg font-bold text-gray-900">{isNew ? 'New Role' : 'Edit Role'}</h3>
                          <button onClick={() => setRoleEditor(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                        </div>
                        <div className="p-6 space-y-5">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Role Name <span className="text-red-500">*</span></label>
                            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Intake Specialist, Paralegal"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Description</label>
                            <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What does this role do?"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Permissions</label>
                              <button onClick={() => { if (perms.size === roleScopes.length) setPerms(new Set()); else setPerms(new Set(roleScopes)); }}
                                className="text-xs text-violet-600 font-semibold hover:underline">
                                {perms.size === roleScopes.length ? 'Deselect All' : 'Select All'}
                              </button>
                            </div>
                            <div className="space-y-3">
                              {Object.entries(SCOPE_GROUPS).map(([group, scopes]) => {
                                const allOn = scopes.every(s => perms.has(s));
                                const someOn = scopes.some(s => perms.has(s));
                                return (
                                  <div key={group} className="border border-gray-100 rounded-xl overflow-hidden">
                                    <button onClick={() => toggleGroup(scopes)}
                                      className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold transition-all ${allOn ? 'bg-violet-50 text-violet-700' : someOn ? 'bg-violet-50/50 text-violet-600' : 'bg-gray-50 text-gray-700'}`}>
                                      <span>{group}</span>
                                      <span className={`text-xs font-normal ${allOn ? 'text-violet-500' : someOn ? 'text-violet-400' : 'text-gray-400'}`}>
                                        {scopes.filter(s => perms.has(s)).length}/{scopes.length}
                                      </span>
                                    </button>
                                    <div className="px-4 py-2 flex flex-wrap gap-2">
                                      {scopes.map(s => (
                                        <label key={s} className={`flex items-center gap-1.5 cursor-pointer text-xs px-2.5 py-1 rounded-lg border transition-all ${perms.has(s) ? 'bg-violet-100 border-violet-300 text-violet-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                                          <input type="checkbox" checked={perms.has(s)} onChange={() => toggle(s)} className="accent-violet-600 w-3 h-3" />
                                          {s.split('.')[1]}
                                        </label>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                        <div className="flex justify-end gap-3 px-6 pb-6 sticky bottom-0 bg-white border-t border-gray-100 pt-4 rounded-b-2xl">
                          <button onClick={() => setRoleEditor(null)} className="text-sm text-gray-600 hover:text-gray-900 font-medium px-4 py-2">Cancel</button>
                          <button disabled={!name || roleSaving}
                            onClick={() => saveRole(isNew
                              ? { name, description: desc, permissions: [...perms] }
                              : { id: roleEditor.id, name, description: desc, permissions: [...perms] }
                            )}
                            className="px-5 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 disabled:opacity-40 transition-all">
                            {roleSaving ? 'Saving…' : isNew ? 'Create Role' : 'Save Changes'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                };

                // Assign attorneys modal
                const AssignModal = ({ role }) => {
                  const [selected, setSelected] = useState(new Set(
                    roleAttnys.filter(a => a.role_id === role.id).map(a => a.attorney_token)
                  ));
                  const toggle = (tok) => setSelected(prev => { const s = new Set(prev); s.has(tok) ? s.delete(tok) : s.add(tok); return s; });

                  return (
                    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setRoleAssignOpen(null)}>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-5 border-b border-gray-100">
                          <h3 className="text-base font-bold text-gray-900">Assign to "{role.name}"</h3>
                          <button onClick={() => setRoleAssignOpen(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                        </div>
                        <div className="overflow-y-auto flex-1 p-5">
                          {roleAttnysLoading ? (
                            <div className="flex justify-center py-8"><div className="w-5 h-5 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" /></div>
                          ) : roleAttnys.length === 0 ? (
                            <p className="text-sm text-gray-400 text-center py-6">No attorneys found.</p>
                          ) : (
                            <div className="space-y-2">
                              {roleAttnys.map(a => (
                                <label key={a.attorney_token} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${selected.has(a.attorney_token) ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}>
                                  <input type="checkbox" checked={selected.has(a.attorney_token)} onChange={() => toggle(a.attorney_token)} className="accent-violet-600" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-900">{a.name}</p>
                                    <p className="text-xs text-gray-400">{a.email}{a.role_name ? ` · currently: ${a.role_name}` : ''}</p>
                                  </div>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex justify-end gap-3 p-5 border-t border-gray-100">
                          <button onClick={() => setRoleAssignOpen(null)} className="text-sm text-gray-500 font-medium px-4 py-2">Cancel</button>
                          <button onClick={() => assignRole(role.id, [...selected])} className="px-4 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 transition-all">
                            Save Assignments
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="space-y-6">
                    {roleEditor && <RoleEditorModal />}
                    {roleAssignOpen && <AssignModal role={roles.find(r => r.id === roleAssignOpen)} />}

                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">Roles & Permissions</h2>
                        <p className="text-sm text-gray-500 mt-0.5">Define what each attorney can see and do across the firm.</p>
                      </div>
                      <button onClick={() => setRoleEditor('new')} className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 transition-all">
                        <Plus size={15} /> New Role
                      </button>
                    </div>

                    {rolesLoading && (
                      <div className="flex justify-center py-12">
                        <div className="w-7 h-7 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}

                    {!rolesLoading && roles.length === 0 && (
                      <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
                        <div className="text-5xl mb-4">🔑</div>
                        <p className="text-gray-700 font-semibold mb-1">No roles defined yet</p>
                        <p className="text-sm text-gray-400 mb-5">Create roles like "Intake Specialist" or "Senior Attorney" with specific permissions.</p>
                        <button onClick={() => setRoleEditor('new')} className="px-5 py-2.5 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700">
                          Create first role
                        </button>
                      </div>
                    )}

                    {!rolesLoading && roles.length > 0 && (
                      <div className="space-y-4">
                        {roles.map(role => (
                          <div key={role.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                            <div className="flex items-start justify-between gap-4 mb-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-base font-bold text-gray-900">{role.name}</p>
                                  {role.is_system && <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">System</span>}
                                  <span className="text-xs px-2 py-0.5 bg-violet-100 text-violet-700 rounded-full font-medium">{role.attorney_count} attorney{role.attorney_count !== 1 ? 's' : ''}</span>
                                </div>
                                {role.description && <p className="text-sm text-gray-500 mt-0.5">{role.description}</p>}
                              </div>
                              <div className="flex gap-2 shrink-0">
                                <button onClick={() => setRoleAssignOpen(role.id)} className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:border-violet-400 hover:text-violet-700 font-medium transition-all">
                                  Assign
                                </button>
                                {!role.is_system && (
                                  <>
                                    <button onClick={() => setRoleEditor(role)} className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:border-violet-400 hover:text-violet-700 font-medium transition-all">
                                      Edit
                                    </button>
                                    <button onClick={() => deleteRole(role.id)} className="text-xs px-3 py-1.5 border border-red-200 rounded-lg text-red-600 hover:bg-red-50 font-medium transition-all">
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {(role.permissions || []).map(p => (
                                <span key={p} className="text-xs px-2 py-0.5 bg-violet-50 text-violet-700 border border-violet-100 rounded-full font-medium">{p}</span>
                              ))}
                              {(role.permissions || []).length === 0 && (
                                <span className="text-xs text-gray-400 italic">No permissions assigned</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Attorney list with roles */}
                    {!rolesLoading && roleAttnys.length > 0 && (
                      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                        <div className="px-5 py-4 border-b border-gray-50">
                          <h3 className="text-sm font-bold text-gray-700">Attorney Role Assignments</h3>
                        </div>
                        <div className="divide-y divide-gray-50">
                          {roleAttnys.map(a => (
                            <div key={a.attorney_token} className="flex items-center gap-3 px-5 py-3">
                              <div className="w-8 h-8 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center text-sm font-bold shrink-0">
                                {a.name?.charAt(0) || '?'}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-900">{a.name}</p>
                                <p className="text-xs text-gray-400">{a.email}</p>
                              </div>
                              {a.role_name ? (
                                <span className="text-xs px-2.5 py-1 bg-violet-100 text-violet-700 rounded-full font-semibold">{a.role_name}</span>
                              ) : (
                                <span className="text-xs px-2.5 py-1 bg-gray-100 text-gray-400 rounded-full">No role</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Appointment Scheduler (Feature 21) ── */}
              {enterpriseView === 'scheduler' && (() => {
                const STATUS_OPTS = [
                  { val: 'all',       label: 'All' },
                  { val: 'scheduled', label: '📅 Scheduled' },
                  { val: 'completed', label: '✅ Completed' },
                  { val: 'cancelled', label: '❌ Cancelled' },
                  { val: 'no_show',   label: '👻 No Show' },
                ];

                const STATUS_COLORS = {
                  scheduled: 'bg-blue-100 text-blue-700',
                  completed: 'bg-green-100 text-green-700',
                  cancelled: 'bg-gray-100 text-gray-500',
                  no_show:   'bg-red-100 text-red-600',
                };

                const TIMEZONES = [
                  'America/New_York', 'America/Chicago', 'America/Denver',
                  'America/Los_Angeles', 'America/Phoenix', 'Pacific/Honolulu',
                  'America/Anchorage',
                ];

                const ApptModal = ({ editing }) => {
                  const init = editing || {};
                  const toLocal = (iso) => {
                    if (!iso) return '';
                    const d = new Date(iso);
                    const pad = n => String(n).padStart(2,'0');
                    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                  };
                  const [title, setTitle]   = useState(init.title || 'Consultation');
                  const [start, setStart]   = useState(toLocal(init.start_at) || '');
                  const [end,   setEnd]     = useState(toLocal(init.end_at) || '');
                  const [tz,    setTz]      = useState(init.timezone || 'America/New_York');
                  const [loc,   setLoc]     = useState(init.location || '');
                  const [notes, setNotes]   = useState(init.notes || '');
                  const [cName, setCName]   = useState(init.caller_name || '');
                  const [cPhone,setCPhone]  = useState(init.caller_phone || '');
                  const [cEmail,setCEmail]  = useState(init.caller_email || '');
                  const [leadTok, setLeadTok] = useState(init.lead_token || '');
                  const valid = title && start && end;

                  return (
                    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => { setApptCompose(false); setApptEditing(null); }}>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
                          <h3 className="text-lg font-bold text-gray-900">{editing ? 'Edit Appointment' : 'New Appointment'}</h3>
                          <button onClick={() => { setApptCompose(false); setApptEditing(null); }} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Title <span className="text-red-500">*</span></label>
                            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Consultation"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Start <span className="text-red-500">*</span></label>
                              <input type="datetime-local" value={start} onChange={e => setStart(e.target.value)}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">End <span className="text-red-500">*</span></label>
                              <input type="datetime-local" value={end} onChange={e => setEnd(e.target.value)}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Timezone</label>
                            <select value={tz} onChange={e => setTz(e.target.value)}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                              {TIMEZONES.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Location / Video Link</label>
                            <input value={loc} onChange={e => setLoc(e.target.value)} placeholder="Office / Zoom / Phone"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                          <div className="pt-2 border-t border-gray-100">
                            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Client Info</p>
                            <div className="grid grid-cols-2 gap-3">
                              <input value={cName} onChange={e => setCName(e.target.value)} placeholder="Client name"
                                className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                              <input value={cPhone} onChange={e => setCPhone(e.target.value)} placeholder="Phone"
                                className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                            <input value={cEmail} onChange={e => setCEmail(e.target.value)} placeholder="Email" type="email"
                              className="mt-2 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            <input value={leadTok} onChange={e => setLeadTok(e.target.value)} placeholder="Lead token (optional)"
                              className="mt-2 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Notes</label>
                            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Internal notes…"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>
                        </div>
                        <div className="flex justify-end gap-3 px-6 pb-6 sticky bottom-0 bg-white rounded-b-2xl border-t border-gray-100 pt-4">
                          <button onClick={() => { setApptCompose(false); setApptEditing(null); }} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 font-medium">Cancel</button>
                          <button disabled={!valid || apptSaving}
                            onClick={() => saveAppointment({
                              id: editing?.id,
                              title, start_at: start, end_at: end, timezone: tz,
                              location: loc || undefined, notes: notes || undefined,
                              caller_name: cName || undefined, caller_phone: cPhone || undefined,
                              caller_email: cEmail || undefined, lead_token: leadTok || undefined,
                            })}
                            className="px-5 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 disabled:opacity-40 transition-all">
                            {apptSaving ? 'Saving…' : editing ? 'Save Changes' : 'Book Appointment'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                };

                const scheduledCount  = appointments.filter(a => a.status === 'scheduled').length;
                const completedCount  = appointments.filter(a => a.status === 'completed').length;
                const todayAppts      = appointments.filter(a => {
                  const d = new Date(a.start_at);
                  const now = new Date();
                  return a.status === 'scheduled' && d.toDateString() === now.toDateString();
                });

                const groupByDate = (list) => {
                  const groups = {};
                  for (const a of list) {
                    const key = new Date(a.start_at).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                    if (!groups[key]) groups[key] = [];
                    groups[key].push(a);
                  }
                  return groups;
                };
                const grouped = groupByDate(appointments);

                return (
                  <div className="space-y-6">
                    {(apptCompose || apptEditing) && <ApptModal editing={apptEditing} />}

                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">Appointments</h2>
                        <p className="text-sm text-gray-500 mt-0.5">Schedule and manage client consultations.</p>
                      </div>
                      <button onClick={() => { setApptEditing(null); setApptCompose(true); }}
                        className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 transition-all">
                        <Plus size={15} /> New Appointment
                      </button>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { label: "Today's Appointments", val: todayAppts.length, icon: '☀️' },
                        { label: 'Upcoming',             val: scheduledCount,    icon: '📅' },
                        { label: 'Completed',            val: completedCount,    icon: '✅' },
                      ].map(s => (
                        <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-center">
                          <div className="text-2xl mb-1">{s.icon}</div>
                          <p className="text-2xl font-bold text-gray-900">{s.val}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Status filter */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                        <h3 className="text-sm font-bold text-gray-700">Schedule</h3>
                        <div className="flex gap-1 flex-wrap">
                          {STATUS_OPTS.map(s => (
                            <button key={s.val}
                              onClick={() => { setApptStatusFilter(s.val); fetchAppointments(s.val); }}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${apptStatusFilter === s.val ? 'bg-violet-600 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {apptLoading ? (
                        <div className="flex justify-center py-12">
                          <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : appointments.length === 0 ? (
                        <div className="text-center py-12">
                          <div className="text-4xl mb-3">📆</div>
                          <p className="text-sm text-gray-500">No appointments found.</p>
                          <button onClick={() => setApptCompose(true)} className="mt-3 text-sm text-violet-600 font-semibold hover:underline">Book the first one</button>
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {Object.entries(grouped).map(([date, appts]) => (
                            <div key={date}>
                              <div className="px-5 py-2 bg-gray-50/60">
                                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">{date}</p>
                              </div>
                              {appts.map(a => {
                                const startTime = new Date(a.start_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
                                const endTime   = new Date(a.end_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
                                return (
                                  <div key={a.id} className="px-5 py-4 flex items-start gap-4 hover:bg-gray-50">
                                    <div className="text-center min-w-[52px] shrink-0">
                                      <p className="text-sm font-bold text-gray-900">{startTime}</p>
                                      <p className="text-xs text-gray-400">{endTime}</p>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                        <p className="text-sm font-bold text-gray-900">{a.title}</p>
                                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[a.status] || 'bg-gray-100 text-gray-500'}`}>{a.status}</span>
                                      </div>
                                      {(a.caller_name || a.caller_phone) && (
                                        <p className="text-xs text-gray-600">{[a.caller_name, a.caller_phone].filter(Boolean).join(' · ')}</p>
                                      )}
                                      {a.attorney_name && <p className="text-xs text-gray-400">with {a.attorney_name}</p>}
                                      {a.location && <p className="text-xs text-violet-600 mt-0.5">📍 {a.location}</p>}
                                      {a.notes && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{a.notes}</p>}
                                    </div>
                                    <div className="flex gap-2 shrink-0">
                                      <button onClick={() => { setApptEditing(a); setApptCompose(false); }}
                                        className="text-xs text-violet-600 hover:underline font-medium">Edit</button>
                                      {a.status === 'scheduled' && (
                                        <>
                                          <button onClick={() => saveAppointment({ id: a.id, status: 'completed' })}
                                            className="text-xs text-green-600 hover:underline font-medium">Done</button>
                                          <button onClick={() => saveAppointment({ id: a.id, status: 'no_show' })}
                                            className="text-xs text-yellow-600 hover:underline font-medium">No Show</button>
                                        </>
                                      )}
                                      <button onClick={() => cancelAppointment(a.id)}
                                        className="text-xs text-red-500 hover:underline font-medium">Delete</button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ── SMS/Email Outreach Hub (Feature 20) ── */}
              {enterpriseView === 'outreach' && (() => {
                const CHANNELS = [
                  { val: 'all',   label: 'All' },
                  { val: 'sms',   label: '📱 SMS' },
                  { val: 'email', label: '📧 Email' },
                ];

                const STATUS_COLORS = {
                  sent:      'bg-green-100 text-green-700',
                  queued:    'bg-yellow-100 text-yellow-700',
                  delivered: 'bg-blue-100 text-blue-700',
                  failed:    'bg-red-100 text-red-700',
                };

                // Compose modal
                const ComposeModal = () => {
                  const [ch, setCh]       = useState('sms');
                  const [to, setTo]       = useState('');
                  const [subj, setSubj]   = useState('');
                  const [body, setBody]   = useState('');
                  const [tplId, setTplId] = useState('');
                  const [leadTok, setLeadTok] = useState('');

                  const applyTemplate = (id) => {
                    const t = outreachTemplates.find(x => String(x.id) === String(id));
                    if (!t) return;
                    setCh(t.channel);
                    if (t.subject) setSubj(t.subject);
                    setBody(t.body);
                    setTplId(id);
                  };

                  const canSend = to && body && (ch !== 'email' || subj);

                  return (
                    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setOutreachCompose(false)}>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-6 border-b border-gray-100">
                          <h3 className="text-lg font-bold text-gray-900">New Message</h3>
                          <button onClick={() => setOutreachCompose(false)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                          {/* Channel toggle */}
                          <div className="flex gap-2">
                            {[['sms','📱 SMS'],['email','📧 Email']].map(([v,l]) => (
                              <button key={v} onClick={() => setCh(v)}
                                className={`flex-1 py-2 text-sm font-semibold rounded-xl border transition-all ${ch === v ? 'bg-violet-600 text-white border-violet-600' : 'text-gray-600 border-gray-200 hover:border-violet-400'}`}>
                                {l}
                              </button>
                            ))}
                          </div>

                          {/* Template picker */}
                          {outreachTemplates.filter(t => t.channel === ch).length > 0 && (
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Use Template</label>
                              <select value={tplId} onChange={e => applyTemplate(e.target.value)}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400">
                                <option value="">— select a template —</option>
                                {outreachTemplates.filter(t => t.channel === ch).map(t => (
                                  <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                              </select>
                            </div>
                          )}

                          {/* To field */}
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                              {ch === 'sms' ? 'Phone Number' : 'Email Address'} <span className="text-red-500">*</span>
                            </label>
                            <input type={ch === 'email' ? 'email' : 'tel'} value={to} onChange={e => setTo(e.target.value)}
                              placeholder={ch === 'sms' ? '+1 (555) 000-0000' : 'client@example.com'}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>

                          {/* Subject (email only) */}
                          {ch === 'email' && (
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Subject <span className="text-red-500">*</span></label>
                              <input type="text" value={subj} onChange={e => setSubj(e.target.value)}
                                placeholder="Re: Your inquiry"
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            </div>
                          )}

                          {/* Lead token (optional linkage) */}
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Lead Token <span className="text-gray-400 font-normal">(optional, links to lead activity)</span></label>
                            <input type="text" value={leadTok} onChange={e => setLeadTok(e.target.value)}
                              placeholder="lead_tok_…"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          </div>

                          {/* Body */}
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Message <span className="text-red-500">*</span></label>
                            <textarea rows={5} value={body} onChange={e => setBody(e.target.value)}
                              placeholder={ch === 'sms' ? 'Hi, this is [Firm Name]…' : 'Dear [Name],\n\nThank you for reaching out…'}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-violet-400" />
                            {ch === 'sms' && body.length > 0 && (
                              <p className="text-xs text-gray-400 mt-1">{body.length} chars · ~{Math.ceil(body.length / 160)} segment{Math.ceil(body.length / 160) !== 1 ? 's' : ''}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-3 px-6 pb-6">
                          <button onClick={() => setOutreachCompose(false)} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 font-medium">Cancel</button>
                          <button disabled={!canSend || outreachSending}
                            onClick={() => sendOutreach({ channel: ch, to_address: to, subject: subj || undefined, body, lead_token: leadTok || undefined })}
                            className="px-5 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 disabled:opacity-40 transition-all">
                            {outreachSending ? 'Sending…' : `Send ${ch === 'sms' ? 'SMS' : 'Email'}`}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                };

                // Template editor modal
                const TplEditorModal = () => {
                  const isNew = outreachTplEditor === 'new';
                  const init  = isNew ? { name: '', channel: 'sms', subject: '', body: '', category: '' } : { ...outreachTplEditor };
                  const [name, setName]     = useState(init.name);
                  const [ch, setCh]         = useState(init.channel);
                  const [subj, setSubj]     = useState(init.subject || '');
                  const [body, setBody]     = useState(init.body);
                  const [cat, setCat]       = useState(init.category || '');
                  const valid = name && ch && body && (ch !== 'email' || subj);

                  return (
                    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setOutreachTplEditor(null)}>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-5 border-b border-gray-100">
                          <h3 className="text-base font-bold text-gray-900">{isNew ? 'New Template' : 'Edit Template'}</h3>
                          <button onClick={() => setOutreachTplEditor(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                        </div>
                        <div className="p-5 space-y-3">
                          <div className="flex gap-2">
                            {[['sms','📱 SMS'],['email','📧 Email']].map(([v,l]) => (
                              <button key={v} onClick={() => setCh(v)}
                                className={`flex-1 py-1.5 text-sm font-semibold rounded-lg border transition-all ${ch === v ? 'bg-violet-600 text-white border-violet-600' : 'text-gray-600 border-gray-200'}`}>
                                {l}
                              </button>
                            ))}
                          </div>
                          <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Template name *"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          <input type="text" value={cat} onChange={e => setCat(e.target.value)} placeholder="Category (e.g. Follow-up, Welcome)"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          {ch === 'email' && (
                            <input type="text" value={subj} onChange={e => setSubj(e.target.value)} placeholder="Subject line *"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                          )}
                          <textarea rows={5} value={body} onChange={e => setBody(e.target.value)} placeholder="Message body *"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-violet-400" />
                        </div>
                        <div className="flex justify-end gap-3 px-5 pb-5">
                          <button onClick={() => setOutreachTplEditor(null)} className="text-sm text-gray-500 hover:text-gray-800 font-medium px-4 py-2">Cancel</button>
                          <button disabled={!valid || outreachTplSaving}
                            onClick={() => saveOutreachTemplate(isNew ? { name, channel: ch, subject: subj || undefined, body, category: cat || undefined } : { id: outreachTplEditor.id, name, channel: ch, subject: subj || undefined, body, category: cat || undefined })}
                            className="px-4 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 disabled:opacity-40 transition-all">
                            {outreachTplSaving ? 'Saving…' : 'Save'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                };

                const smsCount   = outreachMsgs.filter(m => m.channel === 'sms').length;
                const emailCount = outreachMsgs.filter(m => m.channel === 'email').length;
                const sentCount  = outreachMsgs.filter(m => ['sent','delivered'].includes(m.status)).length;

                return (
                  <div className="space-y-6">
                    {outreachCompose   && <ComposeModal />}
                    {outreachTplEditor && <TplEditorModal />}

                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">Outreach Hub</h2>
                        <p className="text-sm text-gray-500 mt-0.5">Send SMS and email messages directly to leads from the dashboard.</p>
                      </div>
                      <button onClick={() => setOutreachCompose(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 transition-all">
                        <Plus size={15} /> Compose
                      </button>
                    </div>

                    {/* Stats row */}
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { label: 'Total Sent',    val: sentCount,   icon: '📤' },
                        { label: 'SMS Messages',  val: smsCount,    icon: '📱' },
                        { label: 'Emails Sent',   val: emailCount,  icon: '📧' },
                      ].map(s => (
                        <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-center">
                          <div className="text-2xl mb-1">{s.icon}</div>
                          <p className="text-2xl font-bold text-gray-900">{s.val}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Templates section */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                        <h3 className="text-sm font-bold text-gray-700">Message Templates</h3>
                        <button onClick={() => setOutreachTplEditor('new')}
                          className="text-xs px-3 py-1.5 bg-violet-100 text-violet-700 font-semibold rounded-lg hover:bg-violet-200 transition-all flex items-center gap-1">
                          <Plus size={12} /> New Template
                        </button>
                      </div>
                      {outreachTemplates.length === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-8">No templates yet. Create reusable SMS and email templates to speed up outreach.</p>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {outreachTemplates.map(t => (
                            <div key={t.id} className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50">
                              <span className="text-lg">{t.channel === 'sms' ? '📱' : '📧'}</span>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-900">{t.name}</p>
                                {t.subject && <p className="text-xs text-gray-500 truncate">{t.subject}</p>}
                                <p className="text-xs text-gray-400 truncate mt-0.5">{t.body}</p>
                              </div>
                              {t.category && <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">{t.category}</span>}
                              <div className="flex gap-2 shrink-0">
                                <button onClick={() => setOutreachTplEditor(t)} className="text-xs text-violet-600 hover:underline font-medium">Edit</button>
                                <button onClick={() => deleteOutreachTemplate(t.id)} className="text-xs text-red-500 hover:underline font-medium">Delete</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Message history */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                        <h3 className="text-sm font-bold text-gray-700">Message History</h3>
                        <div className="flex gap-1">
                          {CHANNELS.map(c => (
                            <button key={c.val}
                              onClick={() => { setOutreachChannel(c.val); fetchOutreachMsgs(c.val); }}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${outreachChannel === c.val ? 'bg-violet-600 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                              {c.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {outreachLoading ? (
                        <div className="flex justify-center py-12">
                          <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : outreachMsgs.length === 0 ? (
                        <div className="text-center py-12">
                          <div className="text-4xl mb-3">📭</div>
                          <p className="text-sm text-gray-500">No messages sent yet.</p>
                          <button onClick={() => setOutreachCompose(true)} className="mt-3 text-sm text-violet-600 font-semibold hover:underline">Compose your first message</button>
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {outreachMsgs.map(m => (
                            <div key={m.id} className="px-5 py-4 hover:bg-gray-50">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                  <span className="text-xl shrink-0 mt-0.5">{m.channel === 'sms' ? '📱' : '📧'}</span>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                                      <span className="text-sm font-semibold text-gray-900 truncate">{m.to_address}</span>
                                      {m.caller_name && <span className="text-xs text-gray-400">({m.caller_name})</span>}
                                      {m.subject && <span className="text-xs text-gray-500 truncate">· {m.subject}</span>}
                                    </div>
                                    <p className="text-sm text-gray-600 line-clamp-2">{m.body}</p>
                                    <p className="text-xs text-gray-400 mt-1">
                                      {m.attorney_name ? `${m.attorney_name} · ` : ''}
                                      {new Date(m.created_at).toLocaleString()}
                                    </p>
                                  </div>
                                </div>
                                <span className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[m.status] || 'bg-gray-100 text-gray-600'}`}>
                                  {m.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ── Document Manager (Feature 25) ── */}
              {enterpriseView === 'documents' && (() => {
                const FILE_ICONS = {
                  'application/pdf': '📄',
                  'image/jpeg': '🖼️', 'image/png': '🖼️', 'image/webp': '🖼️', 'image/heic': '🖼️',
                  'application/msword': '📝', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '📝',
                };
                const fmtSize = b => b < 1024 * 1024 ? `${(b/1024).toFixed(1)} KB` : `${(b/1024/1024).toFixed(1)} MB`;
                const filtered = docsLeadFilter
                  ? docs.filter(d => (d.caller_name || '').toLowerCase().includes(docsLeadFilter.toLowerCase()) || d.lead_token?.includes(docsLeadFilter))
                  : docs;

                // group by lead
                const byLead = {};
                filtered.forEach(d => {
                  const k = d.lead_token;
                  if (!byLead[k]) byLead[k] = { lead_token: k, caller_name: d.caller_name, case_type: d.case_type, items: [] };
                  byLead[k].items.push(d);
                });

                return (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Document Manager</h3>
                        <p className="text-sm text-gray-500 mt-0.5">{docsTotal} file{docsTotal !== 1 ? 's' : ''} across all leads</p>
                      </div>
                      <button onClick={fetchDocs} className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all">
                        {docsLoading ? 'Refreshing…' : '↻ Refresh'}
                      </button>
                    </div>

                    {/* Search filter */}
                    <input
                      value={docsLeadFilter}
                      onChange={e => setDocsLeadFilter(e.target.value)}
                      placeholder="Filter by client name or lead token…"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
                    />

                    {docsLoading ? (
                      <div className="text-center py-16 text-gray-400">
                        <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        Loading documents…
                      </div>
                    ) : Object.keys(byLead).length === 0 ? (
                      <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
                        <div className="text-5xl mb-3">📎</div>
                        <p className="text-gray-500 font-medium">No documents yet</p>
                        <p className="text-sm text-gray-400 mt-1">Documents uploaded by attorneys or clients appear here.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {Object.values(byLead).map(lead => (
                          <div key={lead.lead_token} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            {/* Lead header */}
                            <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-b border-gray-100">
                              <div>
                                <p className="font-semibold text-gray-800 text-sm">{lead.caller_name || 'Unknown Caller'}</p>
                                {lead.case_type && <p className="text-xs text-gray-400">{lead.case_type}</p>}
                              </div>
                              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-violet-700 hover:text-violet-900 transition-all">
                                {docsUploading[lead.lead_token]
                                  ? <span className="flex items-center gap-1"><div className="w-3 h-3 border border-violet-600 border-t-transparent rounded-full animate-spin" /> Uploading…</span>
                                  : <>⬆️ Upload</>}
                                <input type="file" className="hidden"
                                  accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.webp,.heic"
                                  disabled={!!docsUploading[lead.lead_token]}
                                  onChange={e => uploadDocForLead(lead.lead_token, e.target.files[0])} />
                              </label>
                            </div>
                            {/* Files */}
                            <div className="divide-y divide-gray-50">
                              {lead.items.map(doc => (
                                <div key={doc.id} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50 transition-all">
                                  <span className="text-xl shrink-0">{FILE_ICONS[doc.mime_type] || '📎'}</span>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-gray-800 truncate">{doc.original_name}</p>
                                    <p className="text-xs text-gray-400">
                                      {fmtSize(doc.size_bytes)} · {doc.uploaded_by === 'client' ? '👤 Client' : '⚖️ ' + (doc.attorney_name || 'Attorney')} · {new Date(doc.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                      {doc.download_count > 0 && ` · ${doc.download_count} download${doc.download_count !== 1 ? 's' : ''}`}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      onClick={() => downloadDoc(doc.id, doc.original_name)}
                                      className="text-xs px-2.5 py-1 bg-violet-50 text-violet-700 font-medium rounded-lg hover:bg-violet-100 transition-all"
                                    >⬇ Download</button>
                                    <button
                                      onClick={() => deleteDoc(doc.id)}
                                      className="text-xs px-2.5 py-1 bg-red-50 text-red-600 font-medium rounded-lg hover:bg-red-100 transition-all"
                                    >✕</button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Outbound Webhooks (Feature 19) ── */}
              {enterpriseView === 'webhooks' && (() => {
                const EVENTS = [
                  { val: 'lead.created',        label: 'Lead Created',        desc: 'Fires when a new lead arrives via intake form, widget, or import.' },
                  { val: 'lead.scored',         label: 'Lead Scored',         desc: 'Fires when AI scoring completes.' },
                  { val: 'lead.assigned',       label: 'Lead Assigned',       desc: 'Fires when a lead is assigned to an attorney.' },
                  { val: 'lead.status_changed', label: 'Status Changed',      desc: 'Fires on any status transition (new → contacted, etc.).' },
                  { val: 'lead.tagged',         label: 'Lead Tagged',         desc: 'Fires when a tag is added or removed.' },
                  { val: 'workflow.fired',      label: 'Workflow Fired',      desc: 'Fires when an automation rule triggers.' },
                ];

                const deliveryOpen = webhookDeliveryOpen;
                const deliveryRows = deliveryOpen ? (webhookDeliveries[deliveryOpen] || []) : [];

                const EditorModal = () => {
                  const isNew = webhookEditor === 'new';
                  const init  = isNew ? { url: '', events: [], active: true } : { ...webhookEditor };
                  const [url, setUrl]       = useState(init.url);
                  const [evts, setEvts]     = useState(init.events || []);
                  const toggleEvt = (v) => setEvts(prev => prev.includes(v) ? prev.filter(x=>x!==v) : [...prev, v]);
                  const valid = url.startsWith('https://') && evts.length > 0;

                  return (
                    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setWebhookEditor(null)}>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg" onClick={e=>e.stopPropagation()}>
                        <div className="flex items-center justify-between p-6 border-b border-gray-100">
                          <h3 className="text-lg font-bold text-gray-900">{isNew ? 'New Webhook' : 'Edit Webhook'}</h3>
                          <button onClick={() => setWebhookEditor(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                        </div>
                        <div className="p-6 space-y-5">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Endpoint URL <span className="text-red-500">*</span></label>
                            <input
                              type="url"
                              value={url}
                              onChange={e => setUrl(e.target.value)}
                              placeholder="https://your-server.com/webhook"
                              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                            />
                            <p className="text-xs text-gray-400 mt-1">Must be HTTPS. We'll POST JSON with an <code className="bg-gray-100 px-1 rounded">X-IntakeAI-Signature</code> header.</p>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Events to subscribe <span className="text-red-500">*</span></label>
                            <div className="space-y-2">
                              {EVENTS.map(ev => (
                                <label key={ev.val} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${evts.includes(ev.val) ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}>
                                  <input type="checkbox" checked={evts.includes(ev.val)} onChange={() => toggleEvt(ev.val)} className="mt-0.5 accent-violet-600" />
                                  <div>
                                    <p className="text-sm font-semibold text-gray-800">{ev.label} <code className="text-xs font-normal text-gray-500 bg-gray-100 px-1 rounded">{ev.val}</code></p>
                                    <p className="text-xs text-gray-500 mt-0.5">{ev.desc}</p>
                                  </div>
                                </label>
                              ))}
                            </div>
                          </div>
                          {!isNew && webhookEditor?.secret && (
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Signing Secret</label>
                              <div className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3">
                                <code className="text-xs text-gray-700 break-all">{webhookEditor.secret}</code>
                                <button onClick={() => { navigator.clipboard.writeText(webhookEditor.secret).catch(()=>{}); }} className="shrink-0 text-xs text-violet-600 font-semibold hover:underline">Copy</button>
                              </div>
                              <p className="text-xs text-gray-400 mt-1">Use this to verify the <code className="bg-gray-100 px-1 rounded">X-IntakeAI-Signature</code> header on incoming requests.</p>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-end gap-3 px-6 pb-6">
                          <button onClick={() => setWebhookEditor(null)} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 font-medium">Cancel</button>
                          <button
                            disabled={!valid || webhookSaving}
                            onClick={() => saveWebhook(isNew ? { url, events: evts } : { id: webhookEditor.id, url, events: evts })}
                            className="px-5 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 disabled:opacity-40 transition-all"
                          >
                            {webhookSaving ? 'Saving…' : isNew ? 'Create Webhook' : 'Save Changes'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="space-y-6">
                    {webhookEditor && <EditorModal />}

                    {/* Delivery log modal */}
                    {deliveryOpen && (
                      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setWebhookDeliveryOpen(null)}>
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col" onClick={e=>e.stopPropagation()}>
                          <div className="flex items-center justify-between p-6 border-b border-gray-100">
                            <h3 className="text-lg font-bold text-gray-900">Delivery Log</h3>
                            <button onClick={() => setWebhookDeliveryOpen(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
                          </div>
                          <div className="overflow-y-auto flex-1 p-6">
                            {deliveryRows.length === 0 ? (
                              <p className="text-sm text-gray-400 text-center py-8">No deliveries yet.</p>
                            ) : (
                              <div className="space-y-3">
                                {deliveryRows.map(d => (
                                  <div key={d.id} className={`rounded-xl border p-4 ${d.status === 'success' ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${d.status === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {d.status === 'success' ? '✓ Success' : '✗ Failed'} {d.response ? `HTTP ${d.response}` : ''}
                                      </span>
                                      <span className="text-xs text-gray-400">{d.duration_ms != null ? `${d.duration_ms}ms` : ''} · {new Date(d.delivered_at).toLocaleString()}</span>
                                    </div>
                                    <p className="text-xs font-mono text-gray-600 truncate">{d.event}</p>
                                    {d.error && <p className="text-xs text-red-600 mt-1">{d.error}</p>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">Outbound Webhooks</h2>
                        <p className="text-sm text-gray-500 mt-0.5">Push real-time events to your own systems via HTTPS POST.</p>
                      </div>
                      <button onClick={() => setWebhookEditor('new')} className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 transition-all">
                        <Plus size={15} /> New Webhook
                      </button>
                    </div>

                    {/* Info card */}
                    <div className="bg-violet-50 border border-violet-200 rounded-2xl p-5">
                      <div className="flex gap-3">
                        <div className="text-2xl">🔐</div>
                        <div>
                          <p className="text-sm font-semibold text-violet-900 mb-1">HMAC-SHA256 Verified</p>
                          <p className="text-sm text-violet-700">Every request includes an <code className="bg-violet-100 px-1 rounded text-xs">X-IntakeAI-Signature: sha256=…</code> header. Verify it against your signing secret to confirm authenticity. Failed deliveries are retried once automatically.</p>
                        </div>
                      </div>
                    </div>

                    {webhooksLoading && (
                      <div className="flex items-center justify-center py-12">
                        <div className="w-7 h-7 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}

                    {!webhooksLoading && webhooks.length === 0 && (
                      <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
                        <div className="text-5xl mb-4">🔌</div>
                        <p className="text-gray-700 font-semibold mb-1">No webhooks yet</p>
                        <p className="text-sm text-gray-400 mb-5">Connect your CRM, Slack, Zapier, or any custom system.</p>
                        <button onClick={() => setWebhookEditor('new')} className="px-5 py-2.5 bg-violet-600 text-white text-sm font-bold rounded-xl hover:bg-violet-700 transition-all">
                          Create your first webhook
                        </button>
                      </div>
                    )}

                    {!webhooksLoading && webhooks.length > 0 && (
                      <div className="space-y-3">
                        {webhooks.map(wh => (
                          <div key={wh.id} className={`bg-white rounded-2xl border shadow-sm p-5 transition-all ${wh.active ? 'border-gray-100' : 'border-gray-200 opacity-60'}`}>
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className={`inline-block w-2 h-2 rounded-full ${wh.active ? 'bg-green-400' : 'bg-gray-300'}`} />
                                  <p className="text-sm font-bold text-gray-900 truncate">{wh.url}</p>
                                </div>
                                <div className="flex flex-wrap gap-1.5 mb-2">
                                  {(wh.events || []).map(ev => (
                                    <span key={ev} className="text-xs px-2 py-0.5 bg-violet-100 text-violet-700 rounded-full font-medium">{ev}</span>
                                  ))}
                                </div>
                                <p className="text-xs text-gray-400">
                                  {wh.fired_count || 0} deliveries
                                  {wh.last_fired_at ? ` · Last: ${new Date(wh.last_fired_at).toLocaleString()}` : ''}
                                  {wh.last_status ? ` · HTTP ${wh.last_status}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  onClick={() => fetchDeliveries(wh.id).then(() => setWebhookDeliveryOpen(wh.id))}
                                  className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:border-violet-400 hover:text-violet-700 font-medium transition-all"
                                >
                                  Logs
                                </button>
                                <button
                                  onClick={() => testWebhook(wh.id)}
                                  className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:border-violet-400 hover:text-violet-700 font-medium transition-all"
                                  title="Send a test event"
                                >
                                  Test
                                </button>
                                <button
                                  onClick={() => setWebhookEditor(wh)}
                                  className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:border-violet-400 hover:text-violet-700 font-medium transition-all"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => toggleWebhook(wh.id, !wh.active)}
                                  className={`text-xs px-3 py-1.5 rounded-lg font-medium border transition-all ${wh.active ? 'border-yellow-300 text-yellow-700 hover:bg-yellow-50' : 'border-green-300 text-green-700 hover:bg-green-50'}`}
                                >
                                  {wh.active ? 'Pause' : 'Enable'}
                                </button>
                                <button
                                  onClick={() => deleteWebhook(wh.id)}
                                  className="text-xs px-3 py-1.5 border border-red-200 rounded-lg text-red-600 hover:bg-red-50 font-medium transition-all"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Audit Log view (admin only) ── */}
              {enterpriseView === 'audit' && attorney?.is_firm_admin && (() => {
                const ACTION_LABELS = {
                  access: 'Page Access', login_success: 'Login', login_failed: 'Failed Login',
                  login_2fa_sent: '2FA Sent', login_trusted_device: 'Trusted Device',
                  password_set: 'Password Changed', device_revoked: 'Device Revoked',
                  dnd_on: 'DND On', dnd_off: 'DND Off',
                  leads_viewed: 'Leads Viewed', lead_claimed: 'Lead Claimed',
                  lead_updated: 'Lead Updated', lead_reassigned: 'Lead Reassigned',
                  voicemail_heard: 'Voicemail Played', vip_added: 'VIP Added',
                  admin_granted: 'Admin Granted', admin_revoked: 'Admin Revoked',
                  sla_config_updated: 'SLA Config Updated', audit_log_exported: 'Audit Exported',
                };
                const ACTION_COLOR = {
                  login_failed: 'bg-red-100 text-red-700', admin_granted: 'bg-violet-100 text-violet-700',
                  admin_revoked: 'bg-orange-100 text-orange-700', lead_reassigned: 'bg-blue-100 text-blue-700',
                  audit_log_exported: 'bg-gray-100 text-gray-600', sla_config_updated: 'bg-teal-100 text-teal-700',
                  password_set: 'bg-yellow-100 text-yellow-700', device_revoked: 'bg-red-100 text-red-700',
                };
                const badge = (action) => ACTION_COLOR[action] || 'bg-gray-100 text-gray-600';

                return (
                  <div className="space-y-4">
                    {/* Controls row */}
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex-1 min-w-[140px]">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Action</label>
                        <select value={auditLogFilters.action}
                          onChange={e => setAuditLogFilters(p => ({ ...p, action: e.target.value }))}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                          <option value="">All actions</option>
                          {auditLogActions.map(a => <option key={a} value={a}>{ACTION_LABELS[a] || a}</option>)}
                        </select>
                      </div>
                      <div className="flex-1 min-w-[140px]">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Attorney</label>
                        <select value={auditLogFilters.attorney_token}
                          onChange={e => setAuditLogFilters(p => ({ ...p, attorney_token: e.target.value }))}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">
                          <option value="">All attorneys</option>
                          {enterpriseAttorneys.map(a => <option key={a.attorney_token} value={a.attorney_token}>{a.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">From</label>
                        <input type="date" value={auditLogFilters.from}
                          onChange={e => setAuditLogFilters(p => ({ ...p, from: e.target.value }))}
                          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">To</label>
                        <input type="date" value={auditLogFilters.to}
                          onChange={e => setAuditLogFilters(p => ({ ...p, to: e.target.value }))}
                          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                      </div>
                      <button onClick={() => fetchAuditLog(true)} disabled={auditLogLoading}
                        className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors">
                        {auditLogLoading ? <Loader size={13} className="animate-spin" /> : null} Search
                      </button>
                      <button onClick={exportAuditCsv}
                        className="flex items-center gap-1.5 border border-gray-200 hover:border-violet-300 text-gray-600 hover:text-violet-600 text-sm font-semibold px-4 py-2 rounded-lg transition-colors">
                        ↓ Export CSV
                      </button>
                    </div>

                    {/* Summary cards */}
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: 'Total events',    value: auditLogTotal },
                        { label: 'Shown',           value: auditLogEntries.length },
                        { label: 'Attorneys tracked', value: new Set(auditLogEntries.map(e => e.attorney_token)).size },
                      ].map(s => (
                        <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-4 text-center">
                          <p className="text-2xl font-extrabold text-gray-900">{s.value}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Log table */}
                    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                      {auditLogLoading && auditLogEntries.length === 0 ? (
                        <div className="text-center py-12 text-gray-400"><Loader size={24} className="animate-spin mx-auto mb-2" /><p className="text-sm">Loading audit log…</p></div>
                      ) : auditLogEntries.length === 0 ? (
                        <div className="text-center py-12 text-gray-400">
                          <p className="text-4xl mb-3">📋</p>
                          <p className="text-sm font-medium">No audit events found.</p>
                          <p className="text-xs mt-1">Events are recorded as attorneys take actions in the system.</p>
                        </div>
                      ) : (
                        <>
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-gray-100 bg-gray-50 text-left">
                                  <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Timestamp</th>
                                  <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Attorney</th>
                                  <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Action</th>
                                  <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Resource</th>
                                  <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">IP Address</th>
                                  <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Detail</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-50">
                                {auditLogEntries.map((e, i) => (
                                  <tr key={i} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-4 py-2.5 text-xs text-gray-500 whitespace-nowrap font-variant-numeric tabular-nums">
                                      {e.created_at ? new Date(e.created_at).toLocaleString() : '—'}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className="text-xs font-semibold text-gray-800">{e.attorney_name || '—'}</span>
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${badge(e.action)}`}>
                                        {ACTION_LABELS[e.action] || e.action}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5 text-xs text-gray-500 font-mono max-w-[160px] truncate">{e.resource || '—'}</td>
                                    <td className="px-4 py-2.5 text-xs text-gray-400 font-mono whitespace-nowrap">{e.ip_address || '—'}</td>
                                    <td className="px-4 py-2.5 text-xs text-gray-500 max-w-[200px] truncate" title={e.detail || ''}>{e.detail || '—'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {auditLogEntries.length < auditLogTotal && (
                            <div className="px-4 py-3 border-t border-gray-100 text-center">
                              <button onClick={() => { setAuditLogOffset(auditLogEntries.length); fetchAuditLog(false); }}
                                disabled={auditLogLoading}
                                className="text-sm font-semibold text-violet-600 hover:text-violet-700 disabled:opacity-40">
                                {auditLogLoading ? 'Loading…' : `Load more (${auditLogTotal - auditLogEntries.length} remaining)`}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ── Security view (admin only) ── */}
              {enterpriseView === 'security' && attorney?.is_firm_admin && (() => {
                const SEV_COLOR = { critical: 'bg-red-100 text-red-700', high: 'bg-orange-100 text-orange-700', medium: 'bg-yellow-100 text-yellow-700', low: 'bg-gray-100 text-gray-500' };
                const TYPE_LABEL = { failed_login:'Failed Login', bad_token:'Bad Token', api_probe:'API Probe', account_enum:'Account Enum', password_reset_abuse:'Reset Abuse', honeypot_triggered:'Honeypot Hit', env_file_probe:'Env File Probe', brute_force_login:'Brute Force', session_hijack_attempt:'Session Hijack', api_vulnerability_scan:'Vuln Scan' };

                const bySeverity = (sev) => secEvents.filter(e => e.severity === sev).length;
                return (
                  <div className="space-y-4">
                    {/* Summary cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Critical', count: bySeverity('critical'), color: 'bg-red-50 border-red-200 text-red-700' },
                        { label: 'High',     count: bySeverity('high'),     color: 'bg-orange-50 border-orange-200 text-orange-700' },
                        { label: 'Medium',   count: bySeverity('medium'),   color: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
                        { label: 'Low',      count: bySeverity('low'),      color: 'bg-gray-50 border-gray-200 text-gray-600' },
                      ].map(s => (
                        <div key={s.label} className={`rounded-2xl border p-4 text-center ${s.color}`}>
                          <p className="text-2xl font-bold">{s.count}</p>
                          <p className="text-xs font-semibold mt-0.5">{s.label} severity</p>
                        </div>
                      ))}
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                        <p className="text-sm font-bold text-gray-900">Security Events <span className="font-normal text-gray-400">({secEventsTotal.toLocaleString()} total)</span></p>
                        <button onClick={fetchSecEvents} disabled={secEventsLoading}
                          className="flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-800 font-semibold transition-colors disabled:opacity-50">
                          <RefreshCw size={12} className={secEventsLoading ? 'animate-spin' : ''} /> Refresh
                        </button>
                      </div>
                      {secEventsLoading && secEvents.length === 0 ? (
                        <div className="flex justify-center py-12"><Loader size={20} className="animate-spin text-violet-400" /></div>
                      ) : secEvents.length === 0 ? (
                        <div className="flex flex-col items-center py-12 gap-2">
                          <Shield size={28} className="text-green-400" />
                          <p className="text-sm text-gray-500 font-semibold">No security events detected</p>
                          <p className="text-xs text-gray-400">Your system looks clean. Events appear here when suspicious activity is detected.</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 bg-gray-50">
                                {['Severity', 'Type', 'IP Address', 'Target', 'Details', 'Alerted', 'Time'].map(h => (
                                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-2.5">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {secEvents.map(ev => (
                                <tr key={ev.id} className="hover:bg-gray-50 transition-colors">
                                  <td className="px-4 py-3">
                                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold uppercase ${SEV_COLOR[ev.severity] || 'bg-gray-100 text-gray-500'}`}>
                                      {ev.severity}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-xs font-semibold text-gray-700">{TYPE_LABEL[ev.event_type] || ev.event_type}</td>
                                  <td className="px-4 py-3 text-xs font-mono text-gray-600">{ev.ip || '—'}</td>
                                  <td className="px-4 py-3 text-xs text-gray-500">{ev.email || ev.path || '—'}</td>
                                  <td className="px-4 py-3 text-xs text-gray-400 max-w-xs truncate">{ev.details ? JSON.stringify(ev.details) : '—'}</td>
                                  <td className="px-4 py-3 text-center">
                                    {ev.alerted
                                      ? <span className="text-[11px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-semibold">Alert sent</span>
                                      : <span className="text-[11px] text-gray-300">—</span>}
                                  </td>
                                  <td className="px-4 py-3 text-xs text-gray-400">{ev.created_at ? new Date(ev.created_at).toLocaleString() : '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Detection rules info panel */}
                    <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
                      <p className="text-xs font-bold text-blue-800 mb-2">Active Detection Rules</p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {[
                          ['Brute Force Login',      '5+ failed logins from one IP in 10 minutes'],
                          ['Session Hijack Attempt', '15+ bad tokens from one IP in 5 minutes'],
                          ['API Vulnerability Scan', '20+ unauthorized API requests in 2 minutes'],
                          ['Account Enumeration',    '10+ unknown email probes in 5 minutes'],
                          ['Password Reset Abuse',   '10+ reset requests from one IP in 10 minutes'],
                          ['Honeypot Triggered',     'Any request to /.env, /api/admin, /api/config'],
                          ['WordPress Probe',        'Requests to /wp-login.php or similar paths'],
                        ].map(([name, desc]) => (
                          <div key={name} className="flex items-start gap-2">
                            <Shield size={11} className="text-blue-400 mt-0.5 flex-shrink-0" />
                            <div>
                              <p className="text-xs font-semibold text-blue-800">{name}</p>
                              <p className="text-[11px] text-blue-500">{desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── Report view ── */}
              {enterpriseView === 'report' && (() => {
                const sum  = reportData?.summary || {};
                const rows = reportData?.breakdown || [];
                const trend = reportData?.trend || [];
                const caseTypes = reportData?.case_types || [];
                const groupLabel = { office:'Office', state:'State', week:'Week', day:'Day' }[reportGroupBy] || 'Group';

                const contactRate = sum.total_leads > 0
                  ? Math.round((sum.contacted / sum.total_leads) * 100)
                  : null;
                const convertRate = sum.total_leads > 0
                  ? Math.round((sum.converted / sum.total_leads) * 100)
                  : null;

                return (
                  <div className="space-y-5">
                    {/* Filter bar */}
                    <div className="bg-white rounded-2xl border border-gray-200 p-4">
                      <div className="flex flex-wrap items-end gap-3">
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">From</label>
                          <input type="date" value={reportFrom}
                            onChange={e => setReportFrom(e.target.value)}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">To</label>
                          <input type="date" value={reportTo}
                            onChange={e => setReportTo(e.target.value)}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Group by</label>
                          <select value={reportGroupBy} onChange={e => setReportGroupBy(e.target.value)}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                            <option value="office">Office</option>
                            <option value="state">State</option>
                            <option value="week">Week</option>
                            <option value="day">Day</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Office filter</label>
                          <select value={reportOfficeId} onChange={e => setReportOfficeId(e.target.value)}
                            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                            <option value="">All offices</option>
                            {enterpriseOffices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                          </select>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => fetchReport(reportFrom, reportTo, reportGroupBy, reportOfficeId)}
                            disabled={reportLoading}
                            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors">
                            {reportLoading ? <Loader size={13} className="animate-spin" /> : <Filter size={13} />}
                            {reportLoading ? 'Loading…' : 'Run Report'}
                          </button>
                          {reportData && (
                            <button onClick={() => downloadExport(reportFrom, reportTo, reportOfficeId)}
                              className="flex items-center gap-2 border border-gray-200 hover:border-violet-300 text-gray-600 hover:text-violet-700 text-sm font-semibold px-4 py-2 rounded-lg transition-colors">
                              <FileDown size={13} /> Export CSV
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {!reportData && !reportLoading && (
                      <div className="text-center py-16 bg-white rounded-2xl border border-gray-200 text-gray-400">
                        <p className="text-4xl mb-3">📊</p>
                        <p className="text-sm font-medium">Set filters above and click Run Report</p>
                      </div>
                    )}

                    {reportLoading && (
                      <div className="text-center py-16 bg-white rounded-2xl border border-gray-200 text-gray-400">
                        <Loader size={28} className="animate-spin mx-auto mb-3" />
                        <p className="text-sm">Running report…</p>
                      </div>
                    )}

                    {reportData && !reportLoading && (<>
                      {/* Summary cards */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          { label: 'Total Leads',      value: sum.total_leads ?? 0,                sub: null },
                          { label: 'Avg Score',        value: sum.avg_score ? `${sum.avg_score}/100` : '—', sub: null },
                          { label: 'Contact Rate',     value: contactRate !== null ? `${contactRate}%` : '—', sub: `${sum.contacted ?? 0} contacted` },
                          { label: 'Conversion Rate',  value: convertRate !== null ? `${convertRate}%` : '—', sub: `${sum.converted ?? 0} booked/closed` },
                          { label: 'Avg Response',     value: sum.avg_response_hrs ? `${sum.avg_response_hrs}h` : '—', sub: null },
                          { label: 'Within 4h SLA',   value: sum.within_4h ?? 0,                  sub: sum.total_leads ? `of ${sum.total_leads}` : null },
                          { label: 'Active Offices',   value: sum.offices_active ?? 0,             sub: null },
                          { label: 'States Reached',   value: sum.states_active ?? 0,              sub: null },
                        ].map(({ label, value, sub }) => (
                          <div key={label} className="bg-white rounded-2xl border border-gray-200 p-4">
                            <p className="text-xl font-extrabold text-gray-900">{value}</p>
                            <p className="text-xs text-gray-500 font-medium mt-0.5">{label}</p>
                            {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
                          </div>
                        ))}
                      </div>

                      {/* Daily trend sparkline (simple bar chart) */}
                      {trend.length > 1 && (
                        <div className="bg-white rounded-2xl border border-gray-200 p-5">
                          <p className="text-sm font-bold text-gray-900 mb-3">Daily Lead Volume</p>
                          <div className="flex items-end gap-0.5 h-20 overflow-x-auto pb-1">
                            {(() => {
                              const max = Math.max(...trend.map(d => parseInt(d.leads, 10) || 0), 1);
                              return trend.map(d => {
                                const h = Math.round(((parseInt(d.leads, 10) || 0) / max) * 100);
                                return (
                                  <div key={d.day} className="flex flex-col items-center gap-0.5 flex-1 min-w-[6px] group relative">
                                    <div className="w-full bg-violet-500 rounded-sm transition-all"
                                      style={{ height: `${h}%`, minHeight: h > 0 ? '2px' : '0' }} />
                                    <div className="absolute bottom-full mb-1 hidden group-hover:block bg-gray-900 text-white text-[10px] rounded px-1.5 py-0.5 whitespace-nowrap z-10">
                                      {d.day}<br />{d.leads} leads · {d.contacted} contacted
                                    </div>
                                  </div>
                                );
                              });
                            })()}
                          </div>
                          <div className="flex justify-between text-xs text-gray-400 mt-1">
                            <span>{trend[0]?.day}</span>
                            <span>{trend[trend.length - 1]?.day}</span>
                          </div>
                        </div>
                      )}

                      {/* Breakdown table */}
                      {rows.length > 0 && (
                        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                            <p className="text-sm font-bold text-gray-900">Breakdown by {groupLabel}</p>
                            <span className="text-xs text-gray-400">{rows.length} {groupLabel.toLowerCase()}s</span>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="text-xs text-gray-500 uppercase tracking-wide border-b border-gray-100">
                                  <th className="px-5 py-2.5 text-left font-semibold">{groupLabel}</th>
                                  <th className="px-4 py-2.5 text-right font-semibold">Leads</th>
                                  <th className="px-4 py-2.5 text-right font-semibold">Avg Score</th>
                                  <th className="px-4 py-2.5 text-right font-semibold">Contacted</th>
                                  <th className="px-4 py-2.5 text-right font-semibold">Avg Response</th>
                                  <th className="px-4 py-2.5 text-right font-semibold">Converted</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-50">
                                {rows.map((row, i) => {
                                  const key = row.office ?? row.state ?? row.week ?? row.day ?? i;
                                  const cr = row.total_leads > 0 ? Math.round((row.contacted / row.total_leads) * 100) : 0;
                                  const convR = row.total_leads > 0 ? Math.round((row.converted / row.total_leads) * 100) : 0;
                                  return (
                                    <tr key={key} className="hover:bg-gray-50 transition-colors">
                                      <td className="px-5 py-3 font-semibold text-gray-800">{key}</td>
                                      <td className="px-4 py-3 text-right text-gray-700 font-mono tabular-nums">{row.total_leads}</td>
                                      <td className="px-4 py-3 text-right text-gray-700 font-mono tabular-nums">{row.avg_score ?? '—'}</td>
                                      <td className="px-4 py-3 text-right">
                                        <span className={`font-mono tabular-nums ${cr >= 80 ? 'text-green-600' : cr >= 50 ? 'text-orange-500' : 'text-red-500'}`}>
                                          {cr}%
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-right text-gray-500 font-mono tabular-nums">
                                        {row.avg_response_hrs ? `${row.avg_response_hrs}h` : '—'}
                                      </td>
                                      <td className="px-4 py-3 text-right">
                                        <span className={`font-mono tabular-nums ${convR >= 20 ? 'text-green-600' : 'text-gray-500'}`}>
                                          {convR}%
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Top case types */}
                      {caseTypes.length > 0 && (
                        <div className="bg-white rounded-2xl border border-gray-200 p-5">
                          <p className="text-sm font-bold text-gray-900 mb-3">Top Case Types</p>
                          <div className="space-y-2">
                            {(() => {
                              const max = parseInt(caseTypes[0]?.cnt || 1, 10);
                              return caseTypes.map(ct => {
                                const pct = Math.round((parseInt(ct.cnt, 10) / max) * 100);
                                return (
                                  <div key={ct.case_type} className="flex items-center gap-3">
                                    <span className="text-xs text-gray-600 w-32 truncate capitalize">{ct.case_type}</span>
                                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                      <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="text-xs text-gray-500 font-mono tabular-nums w-8 text-right">{ct.cnt}</span>
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        </div>
                      )}
                    </>)}
                  </div>
                );
              })()}

              {/* Add / Edit Office Modal */}
              {officeModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
                  onClick={e => { if (e.target === e.currentTarget) setOfficeModalOpen(false); }}>
                  <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                    <div className="flex items-center justify-between mb-5">
                      <p className="font-bold text-gray-900 text-lg">
                        {officeModalMode === 'edit' ? 'Edit Office' : 'Add New Office'}
                      </p>
                      <button onClick={() => setOfficeModalOpen(false)}
                        className="text-gray-400 hover:text-gray-600 transition-colors">
                        <XCircle size={20} />
                      </button>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Office Name *</label>
                        <input
                          value={officeModalData.name}
                          onChange={e => setOfficeModalData(p => ({ ...p, name: e.target.value }))}
                          placeholder="e.g. New York — Downtown"
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">State</label>
                          <select
                            value={officeModalData.state_code}
                            onChange={e => {
                              const code = e.target.value;
                              const fullName = US_STATES.find(([c]) => c === code)?.[1] || '';
                              setOfficeModalData(p => ({ ...p, state_code: code, state: fullName }));
                            }}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                            <option value="">— Select —</option>
                            {US_STATES.map(([code, name]) => (
                              <option key={code} value={code}>{code} — {name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">City</label>
                          <input
                            value={officeModalData.city}
                            onChange={e => setOfficeModalData(p => ({ ...p, city: e.target.value }))}
                            placeholder="New York"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Street Address</label>
                        <input
                          value={officeModalData.address}
                          onChange={e => setOfficeModalData(p => ({ ...p, address: e.target.value }))}
                          placeholder="123 Main St, Suite 100"
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Office Phone</label>
                          <input
                            value={officeModalData.phone_number}
                            onChange={e => setOfficeModalData(p => ({ ...p, phone_number: e.target.value }))}
                            placeholder="+12125550000"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Timezone</label>
                          <select
                            value={officeModalData.timezone}
                            onChange={e => setOfficeModalData(p => ({ ...p, timezone: e.target.value }))}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                            {TZ_OPTIONS.map(tz => (
                              <option key={tz} value={tz}>{tzLabel(tz)}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {/* Overflow routing */}
                      <div className="pt-1 border-t border-gray-100">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Overflow Office</label>
                        <p className="text-xs text-gray-400 mb-2">When this office has no available attorneys, calls overflow to the selected office.</p>
                        <select
                          value={officeModalData.overflow_office_id}
                          onChange={e => setOfficeModalData(p => ({ ...p, overflow_office_id: e.target.value }))}
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white">
                          <option value="">— No overflow —</option>
                          {enterpriseOffices
                            .filter(o => String(o.id) !== String(officeEditId))
                            .map(o => <option key={o.id} value={String(o.id)}>{o.name}{o.state_code ? ` (${o.state_code})` : ''}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 mt-6">
                      <button onClick={() => setOfficeModalOpen(false)}
                        className="text-sm text-gray-500 hover:text-gray-700 px-4 py-2 rounded-xl border border-gray-200 transition-colors">
                        Cancel
                      </button>
                      <button
                        disabled={!officeModalData.name.trim() || officeSaving}
                        onClick={saveOffice}
                        className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-bold px-5 py-2 rounded-xl transition-colors">
                        {officeSaving ? <><Loader size={13} className="animate-spin" /> Saving…</> : (officeModalMode === 'edit' ? 'Save Changes' : 'Create Office')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

      </main>
    </div>
  );
}
