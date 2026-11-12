/**
 * VideoTrailers — Book trailer generation service
 * Pricing, ordering, and order status all in one page.
 */
import React, { useState, useEffect, useRef } from 'react';
import { videoAPI } from '../../services/api';
import {
  Film, Package, CheckCircle, Clock, AlertCircle,
  Upload, ChevronDown, ChevronUp, Download, RefreshCw, Play,
} from 'lucide-react';

// ── Pricing data (mirrors backend) ───────────────────────────────────────────

const TIERS = [
  {
    seconds: 15,
    price: '$30',
    label: 'Quick Teaser',
    description: 'A punchy 15-second teaser — perfect for social ads and email headers.',
    best: false,
  },
  {
    seconds: 45,
    price: '$90',
    label: 'Book Trailer',
    description: 'The full 45-second trailer with title reveal, mood, and call to action.',
    best: true,
  },
  {
    seconds: 90,
    price: '$180',
    label: 'Full Feature',
    description: '90 seconds of cinematic storytelling — ideal for launch campaigns and author sites.',
    best: false,
  },
];

const STATUS_LABELS = {
  pending: { label: 'Pending', color: 'text-yellow-600 bg-yellow-50', icon: Clock },
  paid: { label: 'Queued', color: 'text-blue-600 bg-blue-50', icon: Clock },
  processing: { label: 'Generating', color: 'text-indigo-600 bg-indigo-50', icon: RefreshCw },
  completed: { label: 'Ready', color: 'text-green-600 bg-green-50', icon: CheckCircle },
  failed: { label: 'Failed', color: 'text-red-600 bg-red-50', icon: AlertCircle },
};

// ── Sub-components ────────────────────────────────────────────────────────────

function StatusBadge({ status }) {
  const cfg = STATUS_LABELS[status] || STATUS_LABELS.pending;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.color}`}>
      <Icon size={12} className={status === 'processing' ? 'animate-spin' : ''} />
      {cfg.label}
    </span>
  );
}

function OrderCard({ order, onRefresh }) {
  const [expanded, setExpanded] = useState(false);

  const formats = [
    { key: 'video_url_vertical', label: 'Vertical 9:16', platform: 'TikTok / Reels' },
    { key: 'video_url_square', label: 'Square 1:1', platform: 'Instagram / Facebook' },
    { key: 'video_url_horizontal', label: 'Horizontal 16:9', platform: 'YouTube / X' },
  ];

  const hasVideos = order.video_url_master || formats.some(f => order[f.key]);

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0">
            <Film size={18} className="text-indigo-600" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-gray-900 truncate">{order.book_title}</p>
            <p className="text-xs text-gray-500">
              {order.video_length_seconds}s · {order.price_display}
              {order.social_pack && ' · Social Pack'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <StatusBadge status={order.status} />
          {order.status === 'processing' && (
            <button onClick={onRefresh} className="text-gray-400 hover:text-gray-600">
              <RefreshCw size={14} />
            </button>
          )}
          <button onClick={() => setExpanded(v => !v)} className="text-gray-400 hover:text-gray-600 ml-1">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 p-4 space-y-3">
          {order.book_description && (
            <p className="text-sm text-gray-600">{order.book_description}</p>
          )}

          {order.status === 'completed' && (
            <div className="space-y-2">
              {order.video_url_master && (
                <a
                  href={order.video_url_master}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                >
                  <Play size={14} /> Watch master video
                </a>
              )}
              {order.social_pack && (
                <div className="space-y-1 mt-2">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Social Pack</p>
                  {formats.map(f => order[f.key] ? (
                    <a
                      key={f.key}
                      href={order[f.key]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800"
                    >
                      <Download size={12} /> {f.label} — {f.platform}
                    </a>
                  ) : null)}
                </div>
              )}
            </div>
          )}

          {order.status === 'failed' && order.error_message && (
            <div className="bg-red-50 rounded-lg p-3 text-sm text-red-700">
              {order.error_message}
            </div>
          )}

          {order.status === 'processing' && (
            <div className="flex items-center gap-2 text-sm text-indigo-600">
              <RefreshCw size={14} className="animate-spin" />
              Generating your trailer — this usually takes 2–5 minutes…
            </div>
          )}

          <p className="text-xs text-gray-400">
            Ordered {new Date(order.created_at).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric',
            })}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function VideoTrailers() {
  const [selectedTier, setSelectedTier] = useState(45);
  const [socialPack, setSocialPack] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);

  const formRef = useRef(null);

  const totalCents = TIERS.find(t => t.seconds === selectedTier)
    ? (TIERS.find(t => t.seconds === selectedTier).price.replace('$', '') * 100) + (socialPack ? 800 : 0)
    : 0;
  const totalDisplay = `$${(totalCents / 100).toFixed(0)}`;

  useEffect(() => {
    fetchOrders();
  }, []);

  async function fetchOrders() {
    try {
      const res = await videoAPI.listOrders();
      setOrders(res.data);
    } catch {
      // silently ignore if no orders yet
    } finally {
      setLoadingOrders(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    const form = e.target;
    const data = new FormData(form);
    data.set('video_length_seconds', selectedTier);
    data.set('social_pack', socialPack);

    try {
      const res = await videoAPI.createOrder(data);
      setSuccess(`Order placed! "${res.data.book_title}" is now being generated.`);
      setShowForm(false);
      form.reset();
      setOrders(prev => [res.data, ...prev]);
    } catch (err) {
      setError(err.response?.data?.detail || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function refreshOrder(orderId) {
    try {
      const res = await videoAPI.getOrder(orderId);
      setOrders(prev => prev.map(o => o.id === orderId ? res.data : o));
    } catch {}
  }

  const selectedTierData = TIERS.find(t => t.seconds === selectedTier);

  return (
    <div className="max-w-3xl mx-auto space-y-8">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Book Trailers</h1>
        <p className="text-gray-500 mt-1">
          Cinematic AI-generated trailers for your books — delivered ready to post.
        </p>
      </div>

      {/* Pricing cards */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Choose a length</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {TIERS.map(tier => (
            <button
              key={tier.seconds}
              onClick={() => setSelectedTier(tier.seconds)}
              className={`relative text-left p-4 rounded-xl border-2 transition-all ${
                selectedTier === tier.seconds
                  ? 'border-indigo-600 bg-indigo-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              {tier.best && (
                <span className="absolute -top-2.5 left-4 bg-indigo-600 text-white text-xs font-semibold px-2 py-0.5 rounded-full">
                  Most Popular
                </span>
              )}
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-gray-900">{tier.label}</span>
                <span className="font-bold text-indigo-600">{tier.price}</span>
              </div>
              <p className="text-xs text-gray-500">{tier.seconds} seconds</p>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">{tier.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Social pack add-on */}
      <div
        className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
          socialPack ? 'border-indigo-600 bg-indigo-50' : 'border-gray-200 bg-white hover:border-gray-300'
        }`}
        onClick={() => setSocialPack(v => !v)}
      >
        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 ${
          socialPack ? 'bg-indigo-600 border-indigo-600' : 'border-gray-300'
        }`}>
          {socialPack && <CheckCircle size={12} className="text-white" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-gray-900 flex items-center gap-2">
              <Package size={15} className="text-indigo-500" />
              Social Pack — $8
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Vertical (TikTok/Reels) · Square (Instagram/Facebook) · Horizontal (YouTube/X) — all 4 formats, one order.
          </p>
        </div>
      </div>

      {/* Total + order button */}
      <div className="flex items-center justify-between bg-gray-900 text-white rounded-xl px-5 py-4">
        <div>
          <p className="text-sm text-gray-400">Your total</p>
          <p className="text-2xl font-bold">
            {totalDisplay}
            <span className="text-sm font-normal text-gray-400 ml-2">
              {selectedTierData?.seconds}s{socialPack ? ' + Social Pack' : ''}
            </span>
          </p>
        </div>
        <button
          onClick={() => { setShowForm(v => !v); setError(''); setSuccess(''); }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-5 py-2.5 rounded-lg transition-colors text-sm"
        >
          {showForm ? 'Cancel' : 'Order Now'}
        </button>
      </div>

      {/* Order form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <h2 className="font-semibold text-gray-900">Tell us about your book</h2>
          <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Book title *</label>
              <input
                name="book_title"
                required
                placeholder="Enter your book title"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description / mood <span className="text-gray-400 font-normal">(optional but recommended)</span>
              </label>
              <textarea
                name="book_description"
                rows={3}
                placeholder="Describe the tone, genre, or key themes — e.g. 'A thriller set in 1970s New Orleans, dark and suspenseful with a jazz soundtrack feel.'"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Cover image <span className="text-gray-400 font-normal">(optional — helps the AI match your style)</span>
              </label>
              <div className="flex items-center gap-3">
                <label className="cursor-pointer flex items-center gap-2 border border-dashed border-gray-300 rounded-lg px-4 py-2.5 text-sm text-gray-500 hover:border-indigo-400 hover:text-indigo-600 transition-colors">
                  <Upload size={15} />
                  Upload cover
                  <input name="cover_image" type="file" accept="image/*" className="hidden" />
                </label>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <p className="text-sm text-gray-500">
                Total: <span className="font-semibold text-gray-900">{totalDisplay}</span>
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold px-6 py-2 rounded-lg transition-colors text-sm flex items-center gap-2"
              >
                {submitting ? (
                  <><RefreshCw size={14} className="animate-spin" /> Placing order…</>
                ) : (
                  <><Film size={14} /> Generate Trailer</>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3 text-green-700 text-sm font-medium">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {/* Orders history */}
      {(orders.length > 0 || loadingOrders) && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Your Orders</h2>
            <button onClick={fetchOrders} className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1">
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
          {loadingOrders ? (
            <div className="text-sm text-gray-400 py-4 text-center">Loading orders…</div>
          ) : (
            <div className="space-y-3">
              {orders.map(order => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onRefresh={() => refreshOrder(order.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {!loadingOrders && orders.length === 0 && !showForm && (
        <div className="text-center py-12 text-gray-400">
          <Film size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No trailers yet. Place your first order above.</p>
        </div>
      )}
    </div>
  );
}
