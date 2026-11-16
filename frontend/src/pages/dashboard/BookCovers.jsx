import React, { useState } from 'react';
import { CATALOG_GENRES, COVERS } from '../../data/covers-catalog.js';

const GENRES = [{ id: 'all', label: 'All Covers' }, ...CATALOG_GENRES];

export default function BookCovers() {
  const [activeGenre, setActiveGenre] = useState('all');
  const [selected, setSelected] = useState(null);

  const visible = activeGenre === 'all'
    ? COVERS.filter(c => c.type === 'ebook')
    : COVERS.filter(c => c.genre === activeGenre && c.type === 'ebook');

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <div className="bg-gradient-to-br from-purple-900 to-indigo-900 text-white px-6 py-12 text-center">
        <div className="text-5xl mb-4">🎨</div>
        <h1 className="text-3xl font-bold mb-3">Book Covers & More</h1>
        <p className="text-purple-200 mb-2">Professional covers for independent authors</p>
        <p className="text-white font-semibold text-lg">Pre-made ebooks $39 · Paperback wraps by quote</p>
        <a
          href="mailto:covers@brantvale.com"
          className="inline-block mt-5 bg-white text-purple-900 font-bold px-6 py-3 rounded-full"
        >
          Order a Cover — covers@brantvale.com
        </a>
      </div>

      {/* Genre Tabs */}
      <div className="overflow-x-auto bg-white border-b sticky top-0 z-10">
        <div className="flex gap-1 px-3 py-2 min-w-max">
          {GENRES.map(g => (
            <button
              key={g.id}
              onClick={() => setActiveGenre(g.id)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                activeGenre === g.id
                  ? 'bg-purple-700 text-white'
                  : 'bg-gray-100 text-gray-700'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cover Grid */}
      <div className="px-3 py-4">
        <p className="text-gray-500 text-sm mb-3">{visible.length} covers</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {visible.map(cover => (
            <div
              key={cover.id}
              className="cursor-pointer rounded overflow-hidden shadow hover:shadow-md transition-shadow"
              onClick={() => setSelected(cover)}
            >
              <img
                src={cover.image}
                alt={cover.title}
                className="w-full aspect-[2/3] object-cover"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Modal */}
      {selected && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-xl max-w-sm w-full overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <img src={selected.image} alt={selected.title} className="w-full" />
            <div className="p-4">
              <h2 className="font-bold text-lg mb-1">{selected.title}</h2>
              <p className="text-gray-600 text-sm mb-3">{selected.desc}</p>
              <div className="flex gap-2">
                <a
                  href={`mailto:covers@brantvale.com?subject=Order: ${encodeURIComponent(selected.title)}`}
                  className="flex-1 bg-purple-700 text-white text-center py-2 rounded-lg font-semibold"
                >
                  Order — $39
                </a>
                <button
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 border rounded-lg text-gray-600"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer CTA */}
      <div className="bg-purple-900 text-white text-center px-6 py-10 mt-6">
        <h2 className="text-xl font-bold mb-2">Need something custom?</h2>
        <p className="text-purple-200 mb-4">Hand-painted, illustrated, or publisher-ready files available by quote.</p>
        <a
          href="mailto:covers@brantvale.com"
          className="inline-block bg-white text-purple-900 font-bold px-6 py-3 rounded-full"
        >
          covers@brantvale.com
        </a>
      </div>
    </div>
  );
}
