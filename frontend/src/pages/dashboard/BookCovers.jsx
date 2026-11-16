import React, { useState } from 'react';
import { CATALOG_GENRES, COVERS, HANDWORK_GENRES } from '../../data/covers-catalog.js';
import { Bookshelf, BeforeAfter } from '../../components/Bookshelf.jsx';

/* ── publisher specs data ──────────────────────────────────────────────── */
const PUBLISHERS = [
  {
    name: 'Amazon KDP',
    url: 'https://kdp.amazon.com',
    ebook: { width: '2560 px', height: '1600 px', ratio: '1.6:1 (landscape)', dpi: '72 dpi (screen)', format: 'JPG or TIFF', notes: 'Cover must be ≥ 1000 px on shortest side. Recommended 2560 × 1600.' },
    paperback: { width: '5–8.5 in', height: '8–11 in', bleed: '0.125 in each side', spine: 'Varies by page count (use KDP calculator)', dpi: '300 dpi', format: 'PDF', notes: 'Full wrap: front + spine + back. Use KDP Cover Calculator for exact spine width.' },
  },
  {
    name: 'IngramSpark',
    url: 'https://www.ingramspark.com',
    ebook: { width: '1600 px', height: '2400 px', ratio: '1:1.5 (portrait)', dpi: '72 dpi', format: 'JPG', notes: 'Min 1000 px on longest side. Max file size 10 MB.' },
    paperback: { width: 'Trim size + bleed', height: 'Trim size + bleed', bleed: '0.125 in each side', spine: 'Use IngramSpark calculator', dpi: '300 dpi', format: 'PDF/X-1a', notes: 'Must be PDF/X-1a with embedded fonts. No live links.' },
  },
  {
    name: 'Lulu',
    url: 'https://www.lulu.com',
    ebook: { width: '1563 px', height: '2500 px', ratio: '1:1.6', dpi: '72 dpi', format: 'JPG or PNG', notes: 'Cover image is used for the ebook and print thumbnail.' },
    paperback: { width: 'Trim + bleed', height: 'Trim + bleed', bleed: '0.125 in', spine: 'Lulu cover wizard calculates spine', dpi: '300 dpi', format: 'PDF', notes: 'Lulu recommends using their cover wizard for exact measurements.' },
  },
  {
    name: 'Draft2Digital',
    url: 'https://www.draft2digital.com',
    ebook: { width: '1600 px min', height: '2400 px min', ratio: '1:1.5 portrait', dpi: '72 dpi', format: 'JPG or PNG', notes: 'Distributes to multiple retailers. Each may have slightly different requirements.' },
    paperback: { width: 'Varies by printer', height: 'Varies by printer', bleed: '0.125 in', spine: 'Provided by D2D template', dpi: '300 dpi', format: 'PDF', notes: 'D2D print is powered by IngramSpark. Use IngramSpark specs for safety.' },
  },
  {
    name: 'Barnes & Noble Press',
    url: 'https://press.barnesandnoble.com',
    ebook: { width: '1400 px min', height: '2100 px min', ratio: '1:1.5 portrait', dpi: '72 dpi', format: 'JPG or PNG', notes: 'Recommended 1600 × 2400 px for best quality across devices.' },
    paperback: { width: 'Trim size + bleed', height: 'Trim size + bleed', bleed: '0.125 in', spine: 'B&N calculator', dpi: '300 dpi', format: 'PDF', notes: 'Use the B&N Press cover template generator for your trim size.' },
  },
  {
    name: 'Smashwords / Draft2Digital',
    url: 'https://www.smashwords.com',
    ebook: { width: '1600 px', height: '2400 px', ratio: '1:1.5', dpi: '72 dpi', format: 'JPG or PNG', notes: 'Cover must be under 5 MB. PNG preferred for transparency support.' },
    paperback: { width: 'N/A', height: 'N/A', bleed: 'N/A', spine: 'N/A', dpi: 'N/A', format: 'N/A', notes: 'Smashwords is ebook-only.' },
  },
  {
    name: 'Kobo Writing Life',
    url: 'https://kobowritinglife.com',
    ebook: { width: '1600 px min', height: '2400 px min', ratio: '1:1.5 portrait', dpi: '72 dpi', format: 'JPG or PNG', notes: 'Max file size 5 MB. Recommended 2560 × 1600 px.' },
    paperback: { width: 'N/A', height: 'N/A', bleed: 'N/A', spine: 'N/A', dpi: 'N/A', format: 'N/A', notes: 'Kobo Writing Life is ebook-only.' },
  },
  {
    name: 'Apple Books',
    url: 'https://authors.apple.com',
    ebook: { width: '1400 px min', height: '1873 px min', ratio: '1:1.337', dpi: '72 dpi', format: 'JPG or PNG', notes: 'Must be RGB color space. Recommended 2560 × 2560 px for square books or standard portrait.' },
    paperback: { width: 'N/A', height: 'N/A', bleed: 'N/A', spine: 'N/A', dpi: 'N/A', format: 'N/A', notes: 'Apple Books is ebook-only via iTunes Connect / Books for Authors.' },
  },
];

/* ── genre tabs ─────────────────────────────────────────────────────────── */
const ALL_GENRE = { id: 'all', label: 'All Covers' };
const TABS = [ALL_GENRE, ...CATALOG_GENRES];

export default function BookCovers() {
  const [activeGenre, setActiveGenre] = useState('all');
  const [pubOpen, setPubOpen] = useState(null);

  const visibleCovers =
    activeGenre === 'all'
      ? COVERS
      : COVERS.filter(c => c.genre === activeGenre);

  const genreObj = CATALOG_GENRES.find(g => g.id === activeGenre);
  const isHandwork = genreObj && HANDWORK_GENRES.has(activeGenre);
  const shelfSign = genreObj ? genreObj.label : 'All Covers';
  const shelfSub  = isHandwork ? 'Handcrafted — price by quote' : '$39 per cover · $5.99 text lettering add-on';

  /* pick a sample cover for the before/after demo */
  const sampleCover = COVERS.find(c => c.type === 'ebook') || COVERS[0];

  return (
    <div className="min-h-screen bg-gray-950 text-white">

      {/* ── Hero ── */}
      <section className="relative py-20 px-4 text-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-purple-900/40 to-gray-950" />
        <div className="relative max-w-4xl mx-auto">
          <div className="inline-block bg-purple-500/20 border border-purple-500/40 rounded-full px-4 py-1 text-purple-300 text-sm font-semibold mb-4">
            Professional Book Cover Design
          </div>
          <h1 className="text-4xl md:text-6xl font-black mb-6">
            Book Covers &amp;{' '}
            <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">More</span>
          </h1>
          <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
            Pre-made covers starting at $39. Handcrafted originals by quote. Every cover spec'd for every major publisher.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a href="mailto:covers@brantvale.com" className="bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 px-8 rounded-full transition-colors">
              Order a Cover
            </a>
            <a href="#catalog" className="border border-purple-500/50 hover:border-purple-400 text-purple-300 font-bold py-3 px-8 rounded-full transition-colors">
              Browse Catalog
            </a>
          </div>
        </div>
      </section>

      {/* ── Cover Types ── */}
      <section className="py-16 px-4 bg-gray-900/50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-black text-center mb-12">What We Offer</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700">
              <div className="text-4xl mb-4">🖼️</div>
              <h3 className="text-xl font-bold mb-2">Pre-Made Covers</h3>
              <p className="text-gray-400 text-sm mb-3">Browse 884 ready-to-buy covers. Add your title and author name for $5.99 extra.</p>
              <div className="text-purple-400 font-bold">From $39</div>
            </div>
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700">
              <div className="text-4xl mb-4">🎨</div>
              <h3 className="text-xl font-bold mb-2">Handcrafted Art</h3>
              <p className="text-gray-400 text-sm mb-3">Hand-painted, hand-drawn, pencil, ink, and watercolor originals. One-of-a-kind for your book.</p>
              <div className="text-yellow-400 font-bold">Price by quote</div>
            </div>
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700">
              <div className="text-4xl mb-4">📐</div>
              <h3 className="text-xl font-bold mb-2">Publisher-Ready Files</h3>
              <p className="text-gray-400 text-sm mb-3">Every cover delivered in the exact spec your publisher requires — KDP, IngramSpark, and more.</p>
              <div className="text-green-400 font-bold">Included with every cover</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Before / After Demo ── */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-black mb-4">See the Difference</h2>
          <p className="text-gray-400 mb-10">Drag the slider — plain text vs. a BrantVale cover.</p>
          <BeforeAfter cover={sampleCover} />
        </div>
      </section>

      {/* ── Catalog ── */}
      <section id="catalog" className="py-16 px-4 bg-gray-900/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-black text-center mb-4">Browse the Catalog</h2>
          <p className="text-center text-gray-400 mb-10">
            {COVERS.length} covers across {CATALOG_GENRES.length} genres
          </p>

          {/* genre tabs */}
          <div className="flex flex-wrap gap-2 justify-center mb-10">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveGenre(tab.id)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                  activeGenre === tab.id
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* bookshelf */}
          <Bookshelf
            covers={visibleCovers}
            sign={shelfSign}
            sub={shelfSub}
            href="mailto:covers@brantvale.com"
          />

          {isHandwork && (
            <p className="text-center text-yellow-300 text-sm mt-6">
              Handcrafted covers are priced individually. Email us to get a quote.
            </p>
          )}
        </div>
      </section>

      {/* ── How It Works ── */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-black text-center mb-12">How It Works</h2>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { step: '1', title: 'Pick a Cover', desc: 'Browse the catalog. Find one that fits your book.' },
              { step: '2', title: 'Send Your Info', desc: 'Email us your title, author name, and which cover you want.' },
              { step: '3', title: 'We Build It', desc: 'We add your text and size it to your publisher\'s exact specs.' },
              { step: '4', title: 'You Publish', desc: 'You get the finished file, ready to upload.' },
            ].map(s => (
              <div key={s.step} className="text-center">
                <div className="w-12 h-12 rounded-full bg-purple-600 text-white font-black text-xl flex items-center justify-center mx-auto mb-4">
                  {s.step}
                </div>
                <h3 className="font-bold mb-2">{s.title}</h3>
                <p className="text-gray-400 text-sm">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Publisher Specs ── */}
      <section id="pub-specs" className="py-16 px-4 bg-gray-900/50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-black text-center mb-4">Publisher Specs</h2>
          <p className="text-center text-gray-400 mb-10">
            Reference specs for every major self-publishing platform. Click any publisher to expand.
          </p>
          <div className="space-y-3">
            {PUBLISHERS.map(pub => (
              <div key={pub.name} className="bg-gray-800/60 border border-gray-700 rounded-2xl overflow-hidden">
                <button
                  onClick={() => setPubOpen(pubOpen === pub.name ? null : pub.name)}
                  className="w-full flex items-center justify-between px-6 py-4 text-left font-bold text-lg hover:bg-gray-700/40 transition-colors"
                >
                  <span>{pub.name}</span>
                  <span className="text-gray-400">{pubOpen === pub.name ? '▲' : '▼'}</span>
                </button>
                {pubOpen === pub.name && (
                  <div className="px-6 pb-6">
                    <div className="grid md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-bold text-purple-400 mb-3">Ebook Cover</h4>
                        <table className="w-full text-sm">
                          <tbody>
                            {Object.entries(pub.ebook).map(([k, v]) => (
                              <tr key={k} className="border-b border-gray-700">
                                <td className="py-1.5 text-gray-400 capitalize pr-3">{k}</td>
                                <td className="py-1.5 text-gray-200">{v}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div>
                        <h4 className="font-bold text-blue-400 mb-3">Paperback / Print</h4>
                        <table className="w-full text-sm">
                          <tbody>
                            {Object.entries(pub.paperback).map(([k, v]) => (
                              <tr key={k} className="border-b border-gray-700">
                                <td className="py-1.5 text-gray-400 capitalize pr-3">{k}</td>
                                <td className="py-1.5 text-gray-200">{v}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <a href={pub.url} target="_blank" rel="noopener noreferrer" className="inline-block mt-4 text-purple-400 hover:text-purple-300 text-sm underline">
                      {pub.name} official site →
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="py-16 px-4">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-black text-center mb-10">Frequently Asked Questions</h2>
          <div className="space-y-6">
            {[
              {
                q: 'What do I get when I buy a pre-made cover?',
                a: 'You get the cover image sized to your publisher\'s exact specifications, with your title and author name added if you paid the $5.99 lettering add-on. If not, you get the blank cover file.',
              },
              {
                q: 'Can two authors buy the same pre-made cover?',
                a: 'Yes. Pre-made covers are not exclusive. If you want an exclusive cover, order a custom handcrafted piece.',
              },
              {
                q: 'What format will I receive?',
                a: 'JPG or PDF depending on your publisher. KDP ebook covers ship as JPG. Print/paperback wraps ship as PDF. Just tell us which platform when you order.',
              },
              {
                q: 'How long does it take?',
                a: 'Pre-made covers with text added: 1–2 business days. Handcrafted covers: depends on complexity, usually 1–2 weeks. We\'ll give you a timeline when you reach out.',
              },
              {
                q: 'Do you do full paperback wraps?',
                a: 'Yes. Send us your page count and trim size and we\'ll build the full wrap — front, spine, and back — using the publisher\'s calculator.',
              },
              {
                q: 'Can I see more covers in a genre?',
                a: 'The catalog shows all 884 covers. Use the genre tabs to filter. If you don\'t see exactly what you need, email us — we can often find a close match or build a custom piece.',
              },
            ].map(item => (
              <div key={item.q} className="bg-gray-800/40 rounded-xl p-6 border border-gray-700">
                <h3 className="font-bold mb-2">{item.q}</h3>
                <p className="text-gray-400 text-sm">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Footer ── */}
      <section className="py-20 px-4 bg-gradient-to-t from-purple-900/40 to-transparent text-center">
        <h2 className="text-3xl font-black mb-4">Ready to Get Your Cover?</h2>
        <p className="text-gray-400 mb-8 max-w-xl mx-auto">
          Email us the cover you want, your title, and your platform. We'll handle the rest.
        </p>
        <a href="mailto:covers@brantvale.com" className="bg-purple-600 hover:bg-purple-500 text-white font-bold py-4 px-10 rounded-full text-lg transition-colors">
          Email covers@brantvale.com
        </a>
      </section>

    </div>
  );
}
