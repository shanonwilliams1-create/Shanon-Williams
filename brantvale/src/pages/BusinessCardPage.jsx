import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

export default function BusinessCardPage() {
  const { attorney_token } = useParams();
  const [card, setCard]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const [saved, setSaved]   = useState(false);

  useEffect(() => {
    fetch(`/api/card/${attorney_token}`)
      .then(r => r.json())
      .then(d => {
        if (d.card) setCard(d.card);
        else setError('Card not found.');
      })
      .catch(() => setError('Could not load card.'))
      .finally(() => setLoading(false));
  }, [attorney_token]);

  const saveContact = () => {
    const url = `/api/card/${attorney_token}/vcf`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(card?.name || 'contact').replace(/\s+/g, '_')}.vcf`;
    a.click();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const accent  = card?.accent_color  || '#7c3aed';
  const initials = (card?.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-violet-50 to-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-violet-50 to-white flex items-center justify-center p-6">
        <div className="text-center max-w-sm bg-white rounded-2xl shadow border border-gray-100 p-10">
          <div className="text-5xl mb-4">🃏</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Card Not Found</h1>
          <p className="text-gray-500 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-start py-10 px-4"
      style={{ background: `linear-gradient(160deg, ${accent}18 0%, #f9fafb 60%)` }}>
      <div className="w-full max-w-sm space-y-4">

        {/* Main card */}
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
          {/* Header band */}
          <div className="h-24 w-full" style={{ background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)` }} />

          {/* Avatar */}
          <div className="px-6 -mt-12 pb-6">
            <div className="w-24 h-24 rounded-2xl border-4 border-white shadow-lg flex items-center justify-center text-3xl font-extrabold text-white mb-4"
              style={{ background: accent }}>
              {card.photo_url
                ? <img src={card.photo_url} alt={card.name} className="w-full h-full object-cover rounded-2xl" />
                : initials}
            </div>

            <h1 className="text-2xl font-extrabold text-gray-900 leading-tight">{card.name || 'Name'}</h1>
            {card.title && <p className="text-sm font-semibold mt-0.5" style={{ color: accent }}>{card.title}</p>}
            {card.firm  && <p className="text-sm text-gray-500 mt-0.5">{card.firm}</p>}
            {card.tagline && (
              <p className="text-xs text-gray-400 mt-2 leading-relaxed italic">"{card.tagline}"</p>
            )}
          </div>
        </div>

        {/* Contact action buttons */}
        <div className="grid grid-cols-3 gap-3">
          {card.phone && (
            <a href={`tel:${card.phone}`}
              className="flex flex-col items-center justify-center gap-1.5 bg-white rounded-2xl border border-gray-100 shadow-sm py-4 hover:shadow-md transition-all">
              <span className="text-2xl">📞</span>
              <span className="text-[10px] font-bold text-gray-600">Call</span>
            </a>
          )}
          {card.phone && (
            <a href={`sms:${card.phone}`}
              className="flex flex-col items-center justify-center gap-1.5 bg-white rounded-2xl border border-gray-100 shadow-sm py-4 hover:shadow-md transition-all">
              <span className="text-2xl">💬</span>
              <span className="text-[10px] font-bold text-gray-600">Text</span>
            </a>
          )}
          {card.email && (
            <a href={`mailto:${card.email}`}
              className="flex flex-col items-center justify-center gap-1.5 bg-white rounded-2xl border border-gray-100 shadow-sm py-4 hover:shadow-md transition-all">
              <span className="text-2xl">✉️</span>
              <span className="text-[10px] font-bold text-gray-600">Email</span>
            </a>
          )}
          {card.website && (
            <a href={card.website.startsWith('http') ? card.website : `https://${card.website}`}
              target="_blank" rel="noreferrer"
              className="flex flex-col items-center justify-center gap-1.5 bg-white rounded-2xl border border-gray-100 shadow-sm py-4 hover:shadow-md transition-all">
              <span className="text-2xl">🌐</span>
              <span className="text-[10px] font-bold text-gray-600">Website</span>
            </a>
          )}
          {card.linkedin && (
            <a href={card.linkedin.startsWith('http') ? card.linkedin : `https://linkedin.com/in/${card.linkedin}`}
              target="_blank" rel="noreferrer"
              className="flex flex-col items-center justify-center gap-1.5 bg-white rounded-2xl border border-gray-100 shadow-sm py-4 hover:shadow-md transition-all">
              <span className="text-2xl">💼</span>
              <span className="text-[10px] font-bold text-gray-600">LinkedIn</span>
            </a>
          )}
          {card.instagram && (
            <a href={`https://instagram.com/${card.instagram.replace('@','')}`}
              target="_blank" rel="noreferrer"
              className="flex flex-col items-center justify-center gap-1.5 bg-white rounded-2xl border border-gray-100 shadow-sm py-4 hover:shadow-md transition-all">
              <span className="text-2xl">📸</span>
              <span className="text-[10px] font-bold text-gray-600">Instagram</span>
            </a>
          )}
        </div>

        {/* Contact details */}
        {(card.phone || card.email || card.address) && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
            {card.phone && (
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl flex items-center justify-center text-sm flex-shrink-0" style={{ background: `${accent}18` }}>📞</span>
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Phone</p>
                  <a href={`tel:${card.phone}`} className="text-sm font-semibold text-gray-800">{card.phone}</a>
                </div>
              </div>
            )}
            {card.email && (
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl flex items-center justify-center text-sm flex-shrink-0" style={{ background: `${accent}18` }}>✉️</span>
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Email</p>
                  <a href={`mailto:${card.email}`} className="text-sm font-semibold text-gray-800 break-all">{card.email}</a>
                </div>
              </div>
            )}
            {card.address && (
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl flex items-center justify-center text-sm flex-shrink-0" style={{ background: `${accent}18` }}>📍</span>
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Address</p>
                  <p className="text-sm font-semibold text-gray-800 leading-snug">{card.address}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bio */}
        {card.bio && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-2">About</p>
            <p className="text-sm text-gray-700 leading-relaxed">{card.bio}</p>
          </div>
        )}

        {/* Save to contacts CTA */}
        <button onClick={saveContact}
          className="w-full py-4 rounded-2xl font-extrabold text-white text-sm shadow-lg hover:opacity-90 active:scale-95 transition-all"
          style={{ background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)` }}>
          {saved ? '✅ Contact Saved!' : '📲 Save to Contacts'}
        </button>

        {/* Share link */}
        <button onClick={() => {
          const url = window.location.href;
          if (navigator.share) {
            navigator.share({ title: card.name, text: `Contact card for ${card.name}`, url });
          } else {
            navigator.clipboard?.writeText(url);
            alert('Link copied to clipboard!');
          }
        }}
          className="w-full py-3 rounded-2xl font-bold text-gray-600 text-sm bg-white border border-gray-200 shadow-sm hover:bg-gray-50 transition-all">
          🔗 Share This Card
        </button>

        <p className="text-center text-[10px] text-gray-300 pb-4">Powered by Brantvale</p>
      </div>
    </div>
  );
}
