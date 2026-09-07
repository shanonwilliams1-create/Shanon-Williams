import { useState, useEffect, useCallback } from 'react';
import {
  BarChart2, TrendingUp, Users, DollarSign, Target,
  AlertCircle, CheckCircle, Clock, ChevronDown, Plus, X,
  Download, RefreshCw, Scale, Search, ChevronRight
} from 'lucide-react';

const TOKEN = new URLSearchParams(window.location.search).get('token') ||
              localStorage.getItem('analytics_token') || '';

if (TOKEN) localStorage.setItem('analytics_token', TOKEN);

const api = (path, opts = {}) =>
  fetch(path, { headers: { 'x-client-token': TOKEN, 'Content-Type': 'application/json' }, ...opts })
    .then(r => r.json());

/* â”€â”€ Tiny SVG bar chart â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function BarChart({ data, color = '#7c3aed' }) {
  if (!data?.length) return <p className="text-xs text-gray-400 text-center py-6">No data yet</p>;
  const max = Math.max(...data.map(d => parseInt(d.count || d.total_spend || 0))) || 1;
  return (
    <div className="flex items-end gap-1 h-28 w-full">
      {data.map((d, i) => {
        const h = Math.max(4, Math.round((parseInt(d.count || d.total_spend || 0) / max) * 100));
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-0.5 rounded
                            opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
              {d.count || d.total_spend || 0}
            </div>
            <div className="w-full rounded-t transition-all" style={{ height: `${h}%`, background: color }} />
            {d.day && <span className="text-[9px] text-gray-400 rotate-45 origin-left mt-1">
              {d.day?.slice(5)}
            </span>}
          </div>
        );
      })}
    </div>
  );
}

/* â”€â”€ Source pill â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const SOURCE_COLORS = {
  phone:       ['#7c3aed', '#f5f3ff'],
  chat:        ['#0891b2', '#ecfeff'],
  lawyers_com: ['#dc2626', '#fef2f2'],
  martindale:  ['#d97706', '#fffbeb'],
  avvo:        ['#16a34a', '#f0fdf4'],
  findlaw:     ['#2563eb', '#eff6ff'],
  justia:      ['#7c3aed', '#f5f3ff'],
  external:    ['#6b7280', '#f9fafb'],
  unknown:     ['#6b7280', '#f9fafb'],
};
function sourcePill(source) {
  const [fg, bg] = SOURCE_COLORS[source] || ['#6b7280', '#f9fafb'];
  return (
    <span key={source} className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full"
          style={{ color: fg, background: bg }}>
      {source?.replace(/_/g, ' ') || 'unknown'}
    </span>
  );
}

/* â”€â”€ KPI card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function KPI({ label, value, sub, icon: Icon, accent = '#7c3aed', warn }) {
  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
        <div className="w-8 h-8 rounded-xl flex items-center justify-center"
             style={{ background: accent + '18' }}>
          <Icon size={16} style={{ color: accent }} />
        </div>
      </div>
      <p className="text-3xl font-extrabold text-gray-900 mb-1">{value}</p>
      {sub && <p className={`text-xs ${warn ? 'text-amber-600' : 'text-gray-400'}`}>{sub}</p>}
    </div>
  );
}

/* â”€â”€ Funnel bar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function FunnelBar({ label, count, total, color }) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  return (
    <div className="mb-4">
      <div className="flex justify-between text-sm mb-1.5">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="font-bold text-gray-900">{count.toLocaleString()} <span className="text-gray-400 font-normal">({pct}%)</span></span>
      </div>
      <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

/* â”€â”€ Comprehensive spend categories â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const SPEND_CATEGORIES = [
  {
    label: 'ðŸ” Search Advertising',
    channels: [
      { key: 'google_ads_search',       label: 'Google Ads â€” Search',            hint: 'Keywords like "personal injury attorney near me"' },
      { key: 'google_ads_lsa',          label: 'Google Local Services Ads',       hint: 'Pay-per-lead ads that appear above search results' },
      { key: 'google_ads_display',      label: 'Google Ads â€” Display',            hint: 'Banner ads on websites across the Google network' },
      { key: 'google_ads_youtube',      label: 'Google Ads â€” YouTube',            hint: 'Video ads on YouTube' },
      { key: 'bing_ads',                label: 'Microsoft/Bing Ads',              hint: 'Search ads on Bing and Yahoo' },
      { key: 'google_business_profile', label: 'Google Business Profile',         hint: 'Paid features, photos, promoted listings' },
    ],
  },
  {
    label: 'ðŸ“± Social Media Advertising',
    channels: [
      { key: 'facebook_ads',    label: 'Facebook Ads',       hint: 'Feed, Stories, and Messenger ads' },
      { key: 'instagram_ads',   label: 'Instagram Ads',      hint: 'Feed and Stories ads via Meta' },
      { key: 'tiktok_ads',      label: 'TikTok Ads',         hint: 'Short video ads â€” growing fast for legal' },
      { key: 'linkedin_ads',    label: 'LinkedIn Ads',        hint: 'Good for business law and employment cases' },
      { key: 'snapchat_ads',    label: 'Snapchat Ads',        hint: 'Reaches 18â€“34 demographic' },
      { key: 'twitter_x_ads',   label: 'Twitter / X Ads',    hint: 'Promoted tweets and trend ads' },
      { key: 'nextdoor_ads',    label: 'Nextdoor Ads',        hint: 'Hyper-local neighborhood advertising' },
      { key: 'reddit_ads',      label: 'Reddit Ads',          hint: 'Community-targeted ads' },
      { key: 'pinterest_ads',   label: 'Pinterest Ads',       hint: 'Niche â€” good for estate planning, family law' },
      { key: 'youtube_organic', label: 'YouTube Channel',     hint: 'Video production costs for organic YouTube' },
    ],
  },
  {
    label: 'âš–ï¸ Legal Directories & Lead Gen',
    channels: [
      { key: 'lawyers_com',     label: 'Lawyers.com',         hint: 'Martindale-Hubbell lead generation platform' },
      { key: 'martindale_nolo', label: 'Martindale-Nolo',     hint: 'Nolo.com and martindale.com combined network' },
      { key: 'avvo',            label: 'Avvo',                 hint: 'Attorney profiles and sponsored listings' },
      { key: 'findlaw',         label: 'FindLaw',              hint: 'Thomson Reuters attorney directory' },
      { key: 'justia',          label: 'Justia',               hint: 'Free and premium attorney profiles' },
      { key: 'legalmatch',      label: 'LegalMatch',           hint: 'Pay-per-client matching service' },
      { key: 'lawinfo',         label: 'LawInfo',              hint: 'Attorney directory and lead gen' },
      { key: 'thumbtack',       label: 'Thumbtack',            hint: 'Pay-per-lead service marketplace' },
      { key: 'bark',            label: 'Bark.com',             hint: 'Lead generation service marketplace' },
      { key: 'yelp_ads',        label: 'Yelp for Business',   hint: 'Paid Yelp listing and ads' },
      { key: 'bbb_listing',     label: 'BBB Listing',          hint: 'Better Business Bureau accreditation and listing' },
      { key: 'super_lawyers',   label: 'Super Lawyers',        hint: 'Directory listing and badge licensing' },
      { key: 'best_lawyers',    label: 'Best Lawyers',         hint: 'Peer-reviewed directory listing' },
      { key: 'attorney_pages',  label: 'AttorneyPages.com',   hint: 'Attorney directory listing' },
    ],
  },
  {
    label: 'ðŸ“º Traditional Media',
    channels: [
      { key: 'tv_local',       label: 'TV â€” Local Broadcast',  hint: 'Local news and network TV spots' },
      { key: 'tv_cable',       label: 'TV â€” Cable',             hint: 'Cable channel advertising' },
      { key: 'tv_streaming',   label: 'TV â€” Streaming/OTT',    hint: 'Hulu, Peacock, Paramount+ ads' },
      { key: 'radio_am_fm',    label: 'Radio â€” AM/FM',          hint: 'Broadcast radio spots' },
      { key: 'radio_streaming', label: 'Radio â€” Streaming',    hint: 'Spotify, Pandora, iHeartRadio ads' },
      { key: 'podcast_ads',    label: 'Podcast Advertising',    hint: 'Sponsorship or host-read ads on podcasts' },
      { key: 'billboard',      label: 'Billboard / Outdoor',    hint: 'Static or digital billboards' },
      { key: 'transit_ads',    label: 'Transit Ads',            hint: 'Bus, subway, airport advertising' },
      { key: 'newspaper',      label: 'Newspaper Ads',          hint: 'Print newspaper display or classified ads' },
      { key: 'magazine',       label: 'Magazine Ads',           hint: 'Local or trade magazine advertising' },
      { key: 'yellow_pages',   label: 'Yellow Pages / Print Directory', hint: 'Print directory listings' },
    ],
  },
  {
    label: 'ðŸ“¬ Direct Mail & Print',
    channels: [
      { key: 'direct_mail',       label: 'Direct Mail Campaign',    hint: 'Postcards or letters mailed to prospects' },
      { key: 'postcard_mailer',   label: 'Postcard Mailers',        hint: 'Targeted postcard campaigns by zip code' },
      { key: 'brochures',         label: 'Brochures / Flyers',      hint: 'Printed materials for distribution' },
      { key: 'business_cards',    label: 'Business Cards',          hint: 'Even $50 on cards is tracked spend' },
      { key: 'branded_merch',     label: 'Branded Merchandise',     hint: 'Pens, notepads, tote bags, etc.' },
      { key: 'signage',           label: 'Office / Vehicle Signage', hint: 'Building signs, vehicle wraps, window decals' },
      { key: 'banners',           label: 'Banners & Displays',       hint: 'Event banners, pop-up displays' },
    ],
  },
  {
    label: 'ðŸŒ Website & SEO',
    channels: [
      { key: 'seo_agency',        label: 'SEO Agency / Consultant', hint: 'Monthly retainer for search optimization' },
      { key: 'seo_tools',         label: 'SEO Tools',               hint: 'Ahrefs, SEMrush, Moz subscriptions' },
      { key: 'content_writing',   label: 'Content Writing',         hint: 'Blog posts, practice area pages, articles' },
      { key: 'press_releases',    label: 'Press Releases',          hint: 'PR Newswire, Business Wire distribution' },
      { key: 'link_building',     label: 'Link Building',           hint: 'Paid mentions, guest posts, citations' },
      { key: 'local_citations',   label: 'Local Citations',         hint: 'Directory submissions, NAP consistency services' },
      { key: 'website_design',    label: 'Website Design / Redesign', hint: 'One-time or ongoing website work' },
      { key: 'landing_pages',     label: 'Landing Page Creation',   hint: 'Campaign-specific landing pages' },
      { key: 'web_hosting',       label: 'Web Hosting & Domain',    hint: 'Annual hosting and domain registration costs' },
      { key: 'video_production',  label: 'Video Production',        hint: 'Attorney bio videos, explainer videos' },
    ],
  },
  {
    label: 'ðŸ“§ Email & SMS Marketing',
    channels: [
      { key: 'email_marketing',   label: 'Email Marketing Platform', hint: 'Mailchimp, Constant Contact, etc.' },
      { key: 'email_campaigns',   label: 'Email Campaign Costs',    hint: 'Design, copywriting for email blasts' },
      { key: 'sms_marketing',     label: 'SMS / Text Marketing',     hint: 'Broadcast text message campaigns' },
      { key: 'newsletter',        label: 'Newsletter Production',    hint: 'Monthly newsletter design and send' },
    ],
  },
  {
    label: 'ðŸ¤ Referrals & Networking',
    channels: [
      { key: 'referral_fees',       label: 'Referral Fees Paid',       hint: 'Fees paid to referring attorneys or sources' },
      { key: 'bar_association',     label: 'Bar Association Membership', hint: 'State, local, or specialty bar dues' },
      { key: 'legal_networking',    label: 'Legal Networking Events',   hint: 'Attorney mixer events, bar events' },
      { key: 'chamber_commerce',    label: 'Chamber of Commerce',       hint: 'Membership dues and event fees' },
      { key: 'bni_networking',      label: 'BNI / Networking Groups',   hint: 'Business networking group memberships' },
      { key: 'client_gifts',        label: 'Client Gifts',              hint: 'Holiday gifts, thank-you gifts to clients' },
      { key: 'client_events',       label: 'Client Appreciation Events', hint: 'Events hosted for current or past clients' },
      { key: 'referral_gifts',      label: 'Referral Source Gifts',     hint: 'Gifts to doctors, therapists, agents who refer' },
    ],
  },
  {
    label: 'ðŸŽ¤ Events & Sponsorships',
    channels: [
      { key: 'event_sponsorship',   label: 'Event Sponsorship',         hint: 'Sponsoring local events, races, galas' },
      { key: 'sports_sponsorship',  label: 'Sports Team Sponsorship',   hint: 'Youth leagues, local sports teams' },
      { key: 'charity_sponsorship', label: 'Charity Sponsorship',       hint: 'Charity galas, fundraisers, golf tournaments' },
      { key: 'trade_show',          label: 'Trade Show / Conference',   hint: 'Booth fees, travel, materials' },
      { key: 'seminar_webinar',     label: 'Seminar / Webinar Hosting', hint: 'Hosting educational events for prospects' },
      { key: 'speaking_fees',       label: 'Speaking Engagements',      hint: 'Costs to speak at community events' },
      { key: 'cle_networking',      label: 'CLE Events (Networking)',   hint: 'CLE attended primarily for attorney networking' },
    ],
  },
  {
    label: 'ðŸ“£ PR & Reputation',
    channels: [
      { key: 'pr_agency',           label: 'PR Agency / Consultant',    hint: 'Monthly PR retainer' },
      { key: 'reputation_mgmt',     label: 'Reputation Management',     hint: 'Birdeye, Podium, ReviewTrackers' },
      { key: 'review_generation',   label: 'Review Generation Tools',   hint: 'Software to request and manage reviews' },
      { key: 'award_submissions',   label: 'Award Submissions',          hint: 'Super Lawyers, Best Lawyers, local awards' },
      { key: 'influencer',          label: 'Influencer / Creator Deals', hint: 'Paid partnerships with local influencers' },
    ],
  },
  {
    label: 'ðŸ› ï¸ Marketing Tools & Software',
    channels: [
      { key: 'crm_software',        label: 'CRM Software',              hint: 'Clio, Salesforce, HubSpot, etc.' },
      { key: 'marketing_automation',label: 'Marketing Automation',      hint: 'Automated email/text follow-up tools' },
      { key: 'call_tracking',       label: 'Call Tracking Software',    hint: 'CallRail, WhatConverts â€” tracks phone leads' },
      { key: 'chat_software',       label: 'Chat Software',             hint: 'Live chat tools (other than Brantvale)' },
      { key: 'analytics_tools',     label: 'Analytics Tools',           hint: 'Analytics platforms beyond Brantvale' },
      { key: 'design_tools',        label: 'Design Tools',              hint: 'Canva, Adobe, freelance graphic design' },
      { key: 'social_mgmt_tools',   label: 'Social Media Management',   hint: 'Hootsuite, Buffer, Sprout Social' },
      { key: 'virtual_receptionist',label: 'Virtual Receptionist',      hint: 'Smith.ai, Ruby Receptionists (other than Brantvale)' },
    ],
  },
  {
    label: 'ðŸ‘¥ Staff & Agency',
    channels: [
      { key: 'marketing_agency',    label: 'Marketing Agency Retainer', hint: 'Full-service agency monthly fee' },
      { key: 'in_house_marketing',  label: 'In-House Marketing Staff',  hint: 'Salary/wages for marketing employees' },
      { key: 'freelance_design',    label: 'Freelance Design / Copy',   hint: 'Fiverr, Upwork, freelance contractors' },
      { key: 'photography',         label: 'Photography',               hint: 'Professional headshots, office photos' },
    ],
  },
  {
    label: 'ðŸ“¦ Other',
    channels: [
      { key: 'community_involvement', label: 'Community Involvement',   hint: 'Donations, local outreach that builds brand' },
      { key: 'vehicle_wrap',          label: 'Vehicle Wrap',            hint: 'Firm-branded vehicle advertising' },
      { key: 'app_advertising',       label: 'App Advertising',         hint: 'Ads inside mobile apps' },
      { key: 'other',                 label: 'Other / Miscellaneous',   hint: 'Any spend not listed above' },
    ],
  },
];

const ALL_CHANNELS = SPEND_CATEGORIES.flatMap(c => c.channels);

function AddSpendModal({ onClose, onSave }) {
  const [category,  setCategory]  = useState('');
  const [channel,   setChannel]   = useState('');
  const [customKey, setCustomKey] = useState('');
  const [amount,    setAmount]    = useState('');
  const [notes,     setNotes]     = useState('');
  const [start,     setStart]     = useState(new Date().toISOString().slice(0, 7) + '-01');
  const [end,       setEnd]       = useState(new Date().toISOString().slice(0, 10));
  const [saving,    setSaving]    = useState(false);
  const [search,    setSearch]    = useState('');

  const filteredCats = search.trim()
    ? [{ label: 'ðŸ”Ž Search results', channels: ALL_CHANNELS.filter(c =>
        c.label.toLowerCase().includes(search.toLowerCase()) ||
        c.hint.toLowerCase().includes(search.toLowerCase())
      )}]
    : category
      ? SPEND_CATEGORIES.filter(c => c.label === category)
      : SPEND_CATEGORIES;

  const selectedChannel = ALL_CHANNELS.find(c => c.key === channel);

  const save = async () => {
    const finalKey = channel === 'other' && customKey.trim() ? customKey.trim().toLowerCase().replace(/\s+/g, '_') : channel;
    if (!finalKey || !amount) return;
    setSaving(true);
    await api('/api/analytics/spend', {
      method: 'POST',
      body: JSON.stringify({
        channel: finalKey,
        amount: parseFloat(amount),
        notes: notes.trim() || null,
        period_start: start,
        period_end: end,
      }),
    });
    setSaving(false);
    onSave();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col" style={{ maxHeight: '90vh' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-gray-100 flex-shrink-0">
          <div>
            <h3 className="font-bold text-gray-900">Log Marketing Spend</h3>
            <p className="text-xs text-gray-400 mt-0.5">Every dollar tracked builds your ROI picture</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100">
            <X size={18} className="text-gray-400" />
          </button>
        </div>

        <div className="flex flex-col md:flex-row flex-1 overflow-hidden">

          {/* Left â€” channel picker */}
          <div className="md:w-1/2 flex flex-col border-b md:border-b-0 md:border-r border-gray-100 overflow-hidden">
            {/* Search */}
            <div className="px-4 pt-3 pb-2 flex-shrink-0">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input value={search} onChange={e => { setSearch(e.target.value); setCategory(''); }}
                       placeholder="Search channelsâ€¦"
                       className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-900 focus:outline-none focus:border-violet-400" />
              </div>
            </div>

            {/* Category / channel list */}
            <div className="overflow-y-auto flex-1 px-2 pb-3">
              {!search && !category && (
                <div className="space-y-0.5">
                  {SPEND_CATEGORIES.map(cat => (
                    <button key={cat.label} onClick={() => setCategory(cat.label)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-violet-50 text-xs font-semibold text-gray-700 flex items-center justify-between group">
                      <span>{cat.label}</span>
                      <ChevronRight size={12} className="text-gray-300 group-hover:text-violet-500" />
                    </button>
                  ))}
                </div>
              )}

              {(search || category) && (
                <>
                  {!search && (
                    <button onClick={() => setCategory('')}
                            className="flex items-center gap-1.5 text-xs text-violet-600 font-semibold px-3 py-2 hover:underline">
                      â† Back to categories
                    </button>
                  )}
                  {filteredCats.map(cat => (
                    <div key={cat.label}>
                      {!search && <p className="px-3 py-1.5 text-xs font-bold text-gray-500">{cat.label}</p>}
                      {cat.channels.map(ch => (
                        <button key={ch.key} onClick={() => setChannel(ch.key)}
                                className={`w-full text-left px-3 py-2 rounded-lg text-xs mb-0.5 transition-colors
                                  ${channel === ch.key
                                    ? 'bg-violet-600 text-white'
                                    : 'hover:bg-violet-50 text-gray-700'}`}>
                          <p className="font-semibold leading-tight">{ch.label}</p>
                          <p className={`text-[10px] mt-0.5 leading-tight ${channel === ch.key ? 'text-violet-200' : 'text-gray-400'}`}>
                            {ch.hint}
                          </p>
                        </button>
                      ))}
                    </div>
                  ))}
                  {filteredCats.every(c => !c.channels.length) && (
                    <p className="text-xs text-gray-400 px-3 py-4">No channels found. Try "other" to log custom spend.</p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right â€” amount form */}
          <div className="md:w-1/2 p-5 flex flex-col gap-4 overflow-y-auto">
            {channel ? (
              <>
                <div className="bg-violet-50 rounded-xl p-3">
                  <p className="text-xs font-bold text-violet-900">{selectedChannel?.label || channel}</p>
                  {selectedChannel?.hint && <p className="text-xs text-violet-500 mt-0.5">{selectedChannel.hint}</p>}
                </div>

                {channel === 'other' && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Channel name</label>
                    <input value={customKey} onChange={e => setCustomKey(e.target.value)}
                           placeholder="e.g. Local TV spot, Church bulletin adâ€¦"
                           className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-violet-400" />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Amount spent ($)</label>
                  <input type="number" value={amount} onChange={e => setAmount(e.target.value)}
                         placeholder="0.00" min="0" step="0.01"
                         className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-violet-400" />
                  <p className="text-xs text-gray-400 mt-1">Enter any amount â€” even $5 matters as data</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Period start</label>
                    <input type="date" value={start} onChange={e => setStart(e.target.value)}
                           className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-violet-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Period end</label>
                    <input type="date" value={end} onChange={e => setEnd(e.target.value)}
                           className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-violet-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Notes <span className="font-normal text-gray-400">(optional)</span></label>
                  <textarea value={notes} onChange={e => setNotes(e.target.value)}
                            placeholder="Campaign name, vendor, targeting detailsâ€¦"
                            rows={2}
                            className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-violet-400 resize-none" />
                </div>

                <div className="flex gap-3 mt-auto pt-2">
                  <button onClick={onClose}
                          className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50">
                    Cancel
                  </button>
                  <button onClick={save} disabled={saving || !amount}
                          className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50">
                    {saving ? 'Savingâ€¦' : 'Save Spend'}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                <DollarSign size={32} className="text-gray-200 mb-3" />
                <p className="text-sm font-semibold text-gray-500">Select a channel</p>
                <p className="text-xs text-gray-400 mt-1 max-w-xs">Choose from the left â€” every ad dollar, every sponsorship, every tool subscription</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* â”€â”€ Main dashboard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export default function Dashboard() {
  const [overview,   setOverview]   = useState(null);
  const [trend,      setTrend]      = useState([]);
  const [funnel,     setFunnel]     = useState(null);
  const [spend,      setSpend]      = useState([]);
  const [days,       setDays]       = useState(30);
  const [loading,    setLoading]    = useState(true);
  const [showSpend,  setShowSpend]  = useState(false);
  const [noToken,    setNoToken]    = useState(!TOKEN);

  const load = useCallback(async () => {
    setLoading(true);
    const [ov, tr, fn, sp] = await Promise.all([
      api(`/api/analytics/overview?days=${days}`),
      api(`/api/analytics/trend?days=${days}`),
      api('/api/analytics/funnel'),
      api('/api/analytics/spend'),
    ]);
    setOverview(ov);
    setTrend(Array.isArray(tr) ? tr : []);
    setFunnel(fn);
    setSpend(Array.isArray(sp) ? sp : []);
    setLoading(false);
  }, [days]);

  useEffect(() => { if (TOKEN) load(); else setLoading(false); }, [load]);

  // â”€â”€ No token screen â”€â”€
  if (noToken || !TOKEN) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center">
          <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
               style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
            <Scale size={24} color="#fff" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Brantvale Analytics</h2>
          <p className="text-sm text-gray-500 mb-6">
            Access this dashboard from your Brantvale attorney portal, or paste your firm token below.
          </p>
          <input type="text" placeholder="Paste your firm tokenâ€¦"
                 className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm mb-3 focus:outline-none focus:border-violet-400"
                 onKeyDown={e => {
                   if (e.key === 'Enter' && e.target.value.trim()) {
                     localStorage.setItem('analytics_token', e.target.value.trim());
                     window.location.search = `?token=${e.target.value.trim()}`;
                   }
                 }} />
          <p className="text-xs text-gray-400">Press Enter to continue</p>
        </div>
      </div>
    );
  }

  const totalLeads    = parseInt(funnel?.leads || 0);
  const consultations = parseInt(funnel?.consultations || 0);
  const retained      = parseInt(funnel?.retained || 0);
  const caseValue     = parseFloat(funnel?.total_case_value || 0);
  const totalSpend    = spend.reduce((s, r) => s + (r.total_spend || 0), 0);
  const roi           = totalSpend ? Math.round(((caseValue - totalSpend) / totalSpend) * 100) : null;

  const monthsLeft = overview?.commitment_ends
    ? Math.max(0, Math.ceil((new Date(overview.commitment_ends) - Date.now()) / (1000 * 60 * 60 * 24 * 30)))
    : null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
              <BarChart2 size={18} color="#fff" />
            </div>
            <div>
              <p className="font-bold text-gray-900 text-sm leading-none">Brantvale Analytics</p>
              <p className="text-xs text-gray-400 mt-0.5">Marketing Intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Days selector */}
            <div className="relative">
              <select value={days} onChange={e => setDays(Number(e.target.value))}
                      className="appearance-none pl-3 pr-8 py-2 bg-gray-100 rounded-lg text-xs font-semibold text-gray-700 focus:outline-none cursor-pointer">
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={60}>Last 60 days</option>
                <option value={90}>Last 90 days</option>
              </select>
              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
            <button onClick={load} disabled={loading}
                    className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors">
              <RefreshCw size={14} className={`text-gray-600 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">

        {/* Data collection progress */}
        {!overview?.report_ready && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-4">
            <Clock size={20} className="text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-amber-900 text-sm mb-1">
                Collecting data â€” month {overview?.months_collecting || 0} of 4
              </p>
              <p className="text-xs text-amber-700">
                Your full ROI report unlocks after 4 months of data. Current metrics update daily.
                {monthsLeft !== null && ` Full report ready in approximately ${monthsLeft} month${monthsLeft !== 1 ? 's' : ''}.`}
              </p>
              <div className="h-2 bg-amber-100 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-amber-400 rounded-full transition-all"
                     style={{ width: `${Math.min(100, ((overview?.months_collecting || 0) / 4) * 100)}%` }} />
              </div>
            </div>
          </div>
        )}

        {overview?.report_ready && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-5 flex items-center gap-4">
            <CheckCircle size={20} className="text-green-600 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-semibold text-green-900 text-sm">Full ROI report available</p>
              <p className="text-xs text-green-700 mt-0.5">You have 4+ months of data. Your marketing intelligence is complete.</p>
            </div>
            <button className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-semibold hover:bg-green-700">
              <Download size={13} /> Download Report
            </button>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPI label="Total Leads"       value={overview?.total_leads || 0}
               sub={`${overview?.recent_leads || 0} in last ${days} days`}
               icon={Users} accent="#7c3aed" />
          <KPI label="Consultation Rate" value={`${overview?.consultation_rate || 0}%`}
               sub="Leads â†’ consultations booked"
               icon={Target} accent="#0891b2" />
          <KPI label="Retention Rate"    value={`${overview?.retention_rate || 0}%`}
               sub="Consultations â†’ retained"
               icon={CheckCircle} accent="#16a34a" />
          <KPI label="Est. Case Value"   value={`$${caseValue.toLocaleString()}`}
               sub={roi !== null ? `${roi >= 0 ? '+' : ''}${roi}% ROI on ad spend` : 'Log ad spend for ROI'}
               icon={DollarSign} accent={roi !== null && roi >= 0 ? '#16a34a' : '#dc2626'}
               warn={roi !== null && roi < 0} />
        </div>

        {/* Lead trend + Sources */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-gray-900">Lead Volume</h3>
              <TrendingUp size={16} className="text-violet-500" />
            </div>
            {loading
              ? <div className="h-28 flex items-center justify-center text-gray-300 text-sm">Loadingâ€¦</div>
              : <BarChart data={trend} color="#7c3aed" />
            }
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h3 className="font-bold text-gray-900 mb-5">Lead Sources</h3>
            {loading
              ? <p className="text-sm text-gray-400">Loadingâ€¦</p>
              : overview?.leads_by_source?.length
                ? <div className="space-y-3">
                    {overview.leads_by_source.map(s => (
                      <div key={s.source} className="flex items-center justify-between">
                        {sourcePill(s.source)}
                        <div className="flex items-center gap-3 flex-1 ml-3">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-violet-500 rounded-full"
                                 style={{ width: `${Math.round((parseInt(s.count) / (overview.total_leads || 1)) * 100)}%` }} />
                          </div>
                          <span className="text-sm font-bold text-gray-700 w-8 text-right">{s.count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                : <p className="text-sm text-gray-400">No leads yet â€” data populates as Brantvale captures inquiries.</p>
            }
          </div>
        </div>

        {/* Conversion funnel */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h3 className="font-bold text-gray-900 mb-6">Conversion Funnel</h3>
          {loading
            ? <p className="text-sm text-gray-400">Loadingâ€¦</p>
            : <>
                <FunnelBar label="Leads captured"      count={totalLeads}    total={totalLeads}    color="#7c3aed" />
                <FunnelBar label="Consultations booked" count={consultations} total={totalLeads}    color="#0891b2" />
                <FunnelBar label="Clients retained"     count={retained}      total={totalLeads}    color="#16a34a" />
                {caseValue > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-gray-600">Total estimated case value</span>
                    <span className="text-xl font-extrabold text-gray-900">${caseValue.toLocaleString()}</span>
                  </div>
                )}
              </>
          }
        </div>

        {/* Ad spend & ROI */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-gray-900">Ad Spend & ROI</h3>
              <p className="text-xs text-gray-400 mt-0.5">Log your monthly spend per channel to see cost-per-lead</p>
            </div>
            <button onClick={() => setShowSpend(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-xs font-semibold hover:bg-violet-700">
              <Plus size={13} /> Log Spend
            </button>
          </div>

          {loading
            ? <p className="text-sm text-gray-400">Loadingâ€¦</p>
            : spend.length
              ? <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="text-left text-xs font-semibold text-gray-500 pb-3">Channel</th>
                        <th className="text-right text-xs font-semibold text-gray-500 pb-3">Spend</th>
                        <th className="text-right text-xs font-semibold text-gray-500 pb-3">Leads</th>
                        <th className="text-right text-xs font-semibold text-gray-500 pb-3">Cost / Lead</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {spend.map(s => (
                        <tr key={s.channel}>
                          <td className="py-3">{sourcePill(s.channel)}</td>
                          <td className="py-3 text-right font-semibold text-gray-900">${(s.total_spend || 0).toLocaleString()}</td>
                          <td className="py-3 text-right text-gray-600">{s.leads || 0}</td>
                          <td className="py-3 text-right">
                            {s.cost_per_lead
                              ? <span className={`font-bold ${s.cost_per_lead < 200 ? 'text-green-600' : 'text-amber-600'}`}>
                                  ${s.cost_per_lead}
                                </span>
                              : <span className="text-gray-400">â€”</span>}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-gray-200">
                        <td className="pt-3 font-bold text-gray-900">Total</td>
                        <td className="pt-3 text-right font-bold text-gray-900">${totalSpend.toLocaleString()}</td>
                        <td />
                        <td className="pt-3 text-right">
                          {roi !== null && (
                            <span className={`font-bold text-base ${roi >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {roi >= 0 ? '+' : ''}{roi}% ROI
                            </span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              : <div className="text-center py-8">
                  <DollarSign size={32} className="text-gray-200 mx-auto mb-3" />
                  <p className="text-sm text-gray-400 mb-4">No ad spend logged yet.</p>
                  <button onClick={() => setShowSpend(true)}
                          className="px-5 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700">
                    Log Your First Channel
                  </button>
                </div>
          }
        </div>

        {/* Footer */}
        <div className="text-center pb-8">
          <p className="text-xs text-gray-400">
            Brantvale Analytics Â· Updated daily Â·{' '}
            <a href="https://brantvale.com" className="text-violet-500 hover:underline">brantvale.com</a>
          </p>
        </div>
      </div>

      {showSpend && <AddSpendModal onClose={() => setShowSpend(false)} onSave={load} />}
    </div>
  );
}
