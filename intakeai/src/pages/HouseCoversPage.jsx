import { useState, useEffect } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { CATALOG_GENRES, COVERS, HANDWORK_GENRES } from '../data/covers-catalog.js';
import { Bookshelf, BeforeAfter } from '../components/Bookshelf.jsx';

const COVER_TYPES = [
  {
    icon: '📱',
    title: 'Ebook Cover',
    desc: 'Your first impression in every online store. We design ebook covers optimized for thumbnail display — bold typography, strong imagery, and genre-perfect styling that gets clicks in crowded Amazon and Barnes & Noble listings.',
    accent: '#8b5cf6',
    formats: ['Amazon KDP', 'Barnes & Noble', 'Apple Books', 'Kobo', 'Smashwords'],
  },
  {
    icon: '📖',
    title: 'Paperback Cover',
    desc: 'Full wrap-around design including front cover, back cover, and spine. We calculate spine width based on your page count and paper type, and format the file to exact print-on-demand specifications.',
    accent: '#06b6d4',
    formats: ['Amazon KDP Print', 'IngramSpark', 'Lulu', 'Draft2Digital', 'Blurb'],
  },
  {
    icon: '📕',
    title: 'Hardcover Cover',
    desc: 'Dust jacket design for case-laminate and dust jacket hardcovers. Includes front, back, spine, and flap copy layout. We format for every major print-on-demand hardcover specification.',
    accent: '#d97706',
    formats: ['Amazon KDP Hardcover', 'IngramSpark Hardcover', 'Lulu Hardcover'],
  },
  {
    icon: '🎙️',
    title: 'Audiobook Cover',
    desc: 'Square format artwork built to ACX and Findaway Voices specs. The audiobook thumbnail is a different sell than a print cover — we design for the medium, not just resize your existing artwork.',
    accent: '#10b981',
    formats: ['ACX / Audible', 'Findaway Voices', 'Libro.fm', 'Chirp'],
  },
  {
    icon: '📦',
    title: 'Box Set & Series Cover',
    desc: 'Unified branding across your entire series. Matching spines, consistent design elements, and a box set mockup cover that sells the collection as a complete package. Great for series promotions and reader magnets.',
    accent: '#f59e0b',
    formats: ['2-Book Sets', '3-Book Sets', 'Complete Series', 'Omnibus Editions'],
  },
  {
    icon: '🎁',
    title: 'Reader Magnet & Bonus Content Covers',
    desc: 'Covers for lead magnets, short stories, novellas, and bonus content you use to build your email list. Same professional quality as your full-length books, designed to convert new readers into subscribers.',
    accent: '#ec4899',
    formats: ['Email Opt-In PDFs', 'Bonus Short Stories', 'Novellas', 'Prequel Novelettes'],
  },
];

const GENRES = [
  { icon: '💕', name: 'Romance', sub: 'Contemporary, Historical, Paranormal, Dark, Clean & Wholesome' },
  { icon: '🗡️', name: 'Fantasy', sub: 'Epic, Urban, Dark, LitRPG, Portal, Cozy' },
  { icon: '🚀', name: 'Science Fiction', sub: 'Space Opera, Dystopian, Military, Cyberpunk' },
  { icon: '🔪', name: 'Thriller & Mystery', sub: 'Cozy Mystery, Crime, Psychological, Legal, Medical' },
  { icon: '👻', name: 'Horror', sub: 'Supernatural, Psychological, Creature, Gothic' },
  { icon: '📚', name: 'Non-Fiction', sub: 'Self-Help, Business, Memoir, Health, How-To' },
  { icon: '🧒', name: "Children's & Middle Grade", sub: "Picture Books, Chapter Books, Middle Grade" },
  { icon: '🏫', name: 'Young Adult', sub: 'YA Romance, YA Fantasy, YA Contemporary' },
  { icon: '📖', name: 'Literary Fiction', sub: 'Commercial Fiction, Women\'s Fiction, Historical Fiction' },
  { icon: '✝️', name: 'Christian & Inspirational', sub: 'Faith-Based Fiction, Devotionals, Christian Living' },
  { icon: '🧡', name: 'LGBTQ+ Fiction', sub: 'Romance, Fantasy, Contemporary, All Genres' },
  { icon: '🎭', name: 'Other Genres', sub: 'Westerns, Sports Fiction, True Crime, And More' },
];

const PROCESS = [
  { n: '1', title: 'Tell Us About Your Book', body: 'Share your title, genre, blurb, and any inspiration images, mood boards, or reference covers you love. The more context we have, the better we match your vision.', color: '#8b5cf6' },
  { n: '2', title: 'We Design Your Concept', body: 'We create an initial concept design for your review. You tell us what you love, what you want adjusted, and we refine until it\'s right.', color: '#06b6d4' },
  { n: '3', title: 'Revisions Until You Love It', body: 'We work through revisions with you. Your cover should feel like your book — we don\'t consider it done until you\'re happy with it.', color: '#10b981' },
  { n: '4', title: 'Final Files Delivered', body: 'You receive print-ready and digital files in every format you need, sized and formatted for your chosen publishing platforms.', color: '#d97706' },
];

const PUB_SPECS = [
  {
    id: 'kdp',
    name: 'Amazon KDP Print',
    color: '#f97316',
    icon: '📦',
    summary: 'Most popular self-publishing platform. Free to publish; covers must be RGB PDF.',
    print: true,
    ebook: true,
    sections: [
      {
        heading: 'Paperback Trim Sizes',
        rows: [
          ['5 × 8"', 'Most common novel size'],
          ['5.06 × 7.81"', 'Mass market paperback look'],
          ['5.25 × 8"', 'Popular fiction size'],
          ['5.5 × 8.5"', 'Trade paperback standard'],
          ['6 × 9"', 'Trade / non-fiction standard'],
          ['7 × 10"', 'Large format / workbooks'],
          ['8 × 10"', 'Illustrated / children\'s'],
          ['8.5 × 8.5"', 'Children\'s square'],
          ['8.5 × 11"', 'Textbooks / journals'],
        ],
      },
      {
        heading: 'Cover File Requirements (Print)',
        rows: [
          ['File format', 'PDF (preferred) or JPEG/TIFF'],
          ['Color mode', 'RGB only'],
          ['Resolution', '300 DPI minimum'],
          ['Bleed', '0.125" on all 4 sides'],
          ['Max file size', '40 MB'],
          ['Finish', 'Matte or Glossy'],
        ],
      },
      {
        heading: 'Spine Width Formula',
        rows: [
          ['White paper', 'pages × 0.002252"'],
          ['Cream paper', 'pages × 0.0025"'],
          ['Color interior', 'pages × 0.002347"'],
          ['Example (200pp white)', '200 × 0.002252 = 0.4504"'],
        ],
      },
      {
        heading: 'Ebook Cover Requirements',
        rows: [
          ['File format', 'JPEG or TIFF'],
          ['Minimum size', '1000px on shortest side'],
          ['Recommended', '2560 × 1600px (1.6:1 ratio)'],
          ['Color mode', 'RGB'],
          ['Max file size', '50 MB'],
        ],
      },
    ],
  },
  {
    id: 'ingram',
    name: 'IngramSpark',
    color: '#3b82f6',
    icon: '🏭',
    summary: 'Premium print quality, bookstore distribution. Accepts RGB or CMYK; PDF only.',
    print: true,
    ebook: true,
    sections: [
      {
        heading: 'Paperback Trim Sizes',
        rows: [
          ['5 × 8"', 'Standard novel'],
          ['5.5 × 8.5"', 'Trade paperback'],
          ['6 × 9"', 'Non-fiction / trade'],
          ['7 × 10"', 'Large format'],
          ['8.5 × 11"', 'Textbooks'],
          ['Custom sizes', 'Many additional sizes available'],
        ],
      },
      {
        heading: 'Cover File Requirements (Print)',
        rows: [
          ['File format', 'PDF only (PDF/X-1a or PDF/X-3)'],
          ['Color mode', 'RGB or CMYK (CMYK preferred)'],
          ['Resolution', '300 DPI minimum'],
          ['Bleed', '0.125" on all 4 sides'],
          ['Max file size', '400 MB'],
          ['Finish', 'Matte, Glossy, or Linen texture'],
        ],
      },
      {
        heading: 'Spine Width by Paper Type',
        rows: [
          ['50# white uncoated', '0.002252" per page'],
          ['60# white uncoated', '0.002347" per page'],
          ['70# white uncoated', '0.0025" per page'],
          ['60# cream uncoated', '0.0025" per page'],
          ['Note', 'IngramSpark provides spine calc tool online'],
        ],
      },
      {
        heading: 'Hardcover Options',
        rows: [
          ['Case laminate', 'Cover printed directly on boards'],
          ['Dust jacket', 'Separate jacket over plain boards'],
          ['Cloth hardcover', 'Available for select sizes'],
        ],
      },
    ],
  },
  {
    id: 'lulu',
    name: 'Lulu',
    color: '#8b5cf6',
    icon: '📗',
    summary: 'Flexible sizing, global distribution. Good for academic and specialty books.',
    print: true,
    ebook: false,
    sections: [
      {
        heading: 'Paperback Trim Sizes',
        rows: [
          ['4.25 × 6.87"', 'Pocket / digest'],
          ['5 × 8"', 'Standard novel'],
          ['5.5 × 8.5"', 'Trade paperback'],
          ['6 × 9"', 'Trade / non-fiction'],
          ['7 × 10"', 'Large format'],
          ['7.5 × 9.25"', 'Educational'],
          ['8 × 10"', 'Illustrated / workbooks'],
          ['8.5 × 11"', 'Full letter size'],
        ],
      },
      {
        heading: 'Cover File Requirements',
        rows: [
          ['File format', 'PDF or JPEG'],
          ['Color mode', 'RGB'],
          ['Resolution', '300 DPI minimum'],
          ['Bleed', '0.125" on all 4 sides'],
          ['Max file size', '500 MB'],
          ['Finish', 'Matte or Glossy'],
        ],
      },
      {
        heading: 'Spine Width Formula',
        rows: [
          ['White uncoated', '0.002252" per page'],
          ['Cream uncoated', '0.0025" per page'],
          ['Coil bound', 'No spine — front/back covers only'],
          ['Hardcover', 'Case wrap available; Lulu provides calc'],
        ],
      },
    ],
  },
  {
    id: 'bnpress',
    name: 'B&N Press',
    color: '#10b981',
    icon: '📚',
    summary: 'Barnes & Noble\'s POD platform. Similar specs to KDP; distributes through BN.com.',
    print: true,
    ebook: true,
    sections: [
      {
        heading: 'Trim Sizes',
        rows: [
          ['5 × 8"', 'Standard novel'],
          ['5.25 × 8"', 'Popular fiction'],
          ['5.5 × 8.5"', 'Trade paperback'],
          ['6 × 9"', 'Non-fiction standard'],
        ],
      },
      {
        heading: 'Cover File Requirements (Print)',
        rows: [
          ['File format', 'PDF, JPEG, or PNG'],
          ['Color mode', 'RGB'],
          ['Resolution', '300 DPI'],
          ['Bleed', '0.125" on all 4 sides'],
          ['Max file size', '40 MB'],
          ['Finish', 'Matte or Glossy'],
        ],
      },
      {
        heading: 'Spine Width Formula',
        rows: [
          ['White paper', 'pages × 0.002252"'],
          ['Note', 'B&N Press provides an online cover template generator'],
        ],
      },
      {
        heading: 'Ebook Cover',
        rows: [
          ['Format', 'JPEG or PNG'],
          ['Recommended size', '2560 × 1600px minimum'],
          ['Aspect ratio', '1.6:1 (height:width)'],
          ['Color mode', 'RGB'],
        ],
      },
    ],
  },
  {
    id: 'kobo',
    name: 'Kobo Writing Life',
    color: '#f59e0b',
    icon: '📱',
    summary: 'Ebook only — no print. Cover is an image file uploaded alongside your EPUB.',
    print: false,
    ebook: true,
    sections: [
      {
        heading: 'Ebook Cover Requirements',
        rows: [
          ['File format', 'JPEG or PNG'],
          ['Minimum height', '1400px (600px absolute minimum)'],
          ['Recommended', '2560px tall × 1600px wide'],
          ['Aspect ratio', '1.6:1 (height:width) recommended'],
          ['Color mode', 'RGB'],
          ['Max file size', '5 MB'],
          ['Finish', 'Digital only — no print option'],
        ],
      },
      {
        heading: 'Notes',
        rows: [
          ['Print', 'Kobo Writing Life does not offer print-on-demand'],
          ['Distribution', 'Kobo + Rakuten Kobo stores worldwide'],
          ['Upload', 'Cover uploaded separately from EPUB file'],
        ],
      },
    ],
  },
  {
    id: 'd2d',
    name: 'Draft2Digital',
    color: '#06b6d4',
    icon: '🌐',
    summary: 'Distributes to 40+ retailers including Apple Books, Kobo, B&N. One cover used everywhere.',
    print: true,
    ebook: true,
    sections: [
      {
        heading: 'Ebook Cover Requirements',
        rows: [
          ['File format', 'JPEG or PNG'],
          ['Minimum size', '1400 × 2100px'],
          ['Recommended size', '2500 × 3750px or larger'],
          ['Aspect ratio', '2:3 (width:height)'],
          ['Color mode', 'RGB'],
          ['Max file size', '10 MB'],
        ],
      },
      {
        heading: 'D2D Print (via IngramSpark)',
        rows: [
          ['Trim sizes', 'Uses IngramSpark trim sizes'],
          ['File format', 'PDF'],
          ['Color mode', 'RGB or CMYK'],
          ['Bleed', '0.125"'],
          ['Resolution', '300 DPI'],
          ['Note', 'D2D Print sends files directly to Ingram for printing'],
        ],
      },
    ],
  },
  {
    id: 'bookbaby',
    name: 'BookBaby',
    color: '#ec4899',
    icon: '👶',
    summary: 'Full-service publishing with global distribution. Accepts RGB and CMYK.',
    print: true,
    ebook: true,
    sections: [
      {
        heading: 'Trim Sizes',
        rows: [
          ['5 × 8"', 'Standard novel'],
          ['5.5 × 8.5"', 'Trade paperback'],
          ['6 × 9"', 'Trade / non-fiction'],
          ['7 × 10"', 'Large format'],
          ['8.5 × 11"', 'Full size'],
          ['Custom', 'Many other sizes available'],
        ],
      },
      {
        heading: 'Cover File Requirements (Print)',
        rows: [
          ['File format', 'PDF'],
          ['Color mode', 'RGB or CMYK'],
          ['Resolution', '300 DPI minimum'],
          ['Bleed', '0.125" on all 4 sides'],
          ['Max file size', '100 MB'],
          ['Finish', 'Matte or Glossy'],
        ],
      },
      {
        heading: 'Spine Width Formula',
        rows: [
          ['White paper (50#)', 'pages × 0.0025"'],
          ['Cream paper (60#)', 'pages × 0.00281"'],
          ['Note', 'BookBaby provides spine calculator on their website'],
        ],
      },
      {
        heading: 'Ebook Cover',
        rows: [
          ['Format', 'JPEG or PNG'],
          ['Minimum', '1400 × 2100px'],
          ['Recommended', '2500 × 3750px'],
          ['Color mode', 'RGB'],
        ],
      },
    ],
  },
  {
    id: 'acx',
    name: 'ACX / Audible',
    color: '#f43f5e',
    icon: '🎙️',
    summary: 'Audiobook platform (Amazon). Square cover only — completely different from print/ebook.',
    print: false,
    ebook: false,
    sections: [
      {
        heading: 'Audiobook Cover Requirements',
        rows: [
          ['Shape', 'Square (1:1 ratio) — not book shape'],
          ['File format', 'JPEG only'],
          ['Minimum size', '2400 × 2400px'],
          ['Recommended size', '3000 × 3000px'],
          ['Color mode', 'RGB'],
          ['Max file size', '5 MB'],
          ['Finish', 'Digital only'],
        ],
      },
      {
        heading: 'Design Notes',
        rows: [
          ['Aspect ratio', 'Must be exactly 1:1 (square)'],
          ['Safe zone', 'Keep all important elements inside center 80%'],
          ['Text', 'Title and author name commonly included'],
          ['ACX / Findaway', 'Same square spec applies to both'],
        ],
      },
    ],
  },
];

function PublisherSpecs() {
  const [active, setActive] = useState(PUB_SPECS[0].id);
  const pub = PUB_SPECS.find(p => p.id === active);
  return (
    <section id="pub-specs" className="px-5 py-16">
      <div className="max-w-5xl mx-auto">
        <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3">Publisher Reference</p>
        <h2 className="text-3xl font-black mb-2">Platform Specs by Publisher</h2>
        <p className="text-gray-400 text-sm mb-8">
          Every platform has its own file requirements. This reference covers trim sizes, file formats, resolution, bleed, spine width formulas, and paper types — everything needed to build a print-ready file.
        </p>

        {/* Publisher tabs */}
        <div className="flex flex-wrap gap-2 mb-8">
          {PUB_SPECS.map(p => (
            <button key={p.id} onClick={() => setActive(p.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors border ${
                active === p.id
                  ? 'text-white border-transparent'
                  : 'bg-gray-900 border-white/5 text-gray-400 hover:text-white hover:border-white/15'
              }`}
              style={active === p.id ? { background: p.color, borderColor: p.color } : {}}>
              <span>{p.icon}</span>
              <span>{p.name}</span>
            </button>
          ))}
        </div>

        {pub && (
          <div className="bg-gray-900 border border-white/5 rounded-2xl overflow-hidden">
            {/* Publisher header */}
            <div className="px-7 py-5 flex items-start gap-4 border-b border-white/5"
                 style={{ background: `linear-gradient(90deg, ${pub.color}18, transparent)` }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                   style={{ background: `${pub.color}30` }}>
                {pub.icon}
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-black text-white">{pub.name}</h3>
                <p className="text-sm text-gray-400 mt-0.5">{pub.summary}</p>
                <div className="flex gap-2 mt-2">
                  {pub.print && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-900/50 text-cyan-300 border border-cyan-800/40">Print</span>}
                  {pub.ebook && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-violet-900/50 text-violet-300 border border-violet-800/40">Ebook</span>}
                  {!pub.print && !pub.ebook && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-900/50 text-red-300 border border-red-800/40">Audiobook</span>}
                </div>
              </div>
            </div>

            {/* Spec tables */}
            <div className="p-7 grid sm:grid-cols-2 gap-6">
              {pub.sections.map(sec => (
                <div key={sec.heading}>
                  <h4 className="text-xs font-bold tracking-wider text-gray-500 uppercase mb-3">{sec.heading}</h4>
                  <div className="space-y-1.5">
                    {sec.rows.map(([label, val]) => (
                      <div key={label} className="flex gap-3 text-sm">
                        <span className="text-gray-500 flex-shrink-0 w-40 leading-snug">{label}</span>
                        <span className="text-gray-200 leading-snug font-medium">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-gray-600 mt-4">
          Specs change. Always verify against the publisher's current cover template before submitting.
          We check specs before we deliver your files — no guesswork on your end.
        </p>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: 'Do you work with authors who already have a manuscript in progress?',
    a: "Absolutely. Many authors commission cover art before the book is finished — it helps with motivation and pre-marketing. You don't need a completed manuscript to start, just a solid sense of your genre, tone, and story.",
  },
  {
    q: 'How do you handle the technical file requirements for different platforms?',
    a: "Every platform has its own specs — bleed, trim size, resolution, color mode, spine width calculations. We handle all of that for you. You tell us which platforms you're publishing on and we format every file correctly.",
  },
  {
    q: 'Can I use the cover for marketing, ads, and social media?',
    a: 'Yes. You receive full commercial rights to your cover artwork for use in your publishing and marketing, including book advertisements, social media graphics, and author website use.',
  },
  {
    q: 'What if my series covers need to match an existing design?',
    a: "Send us your existing cover files and we'll match the style, typography, color palette, and design elements so the new books feel like part of the same family.",
  },
  {
    q: 'What information do you need to get started?',
    a: "Book title and subtitle, author name, genre, a brief description of the story and its tone, any reference covers or images you like, and which cover type(s) you need. That's enough to get started.",
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-800 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-white/5 transition-colors">
        <span className="font-semibold text-white text-sm pr-4">{q}</span>
        <ChevronDown size={15} className={`text-gray-500 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-6 pb-5 text-sm text-gray-400 leading-relaxed border-t border-gray-800 pt-4">{a}</div>}
    </div>
  );
}

const TYPE_LABELS = {
  ebook: 'Ebook',
  paperback: 'Paperback',
  hardcover: 'Hardcover',
  audiobook: 'Audiobook',
  boxset: 'Box Set',
  other: 'Cover',
};

const TYPE_COLORS = {
  ebook:     { bg: 'bg-violet-950/60', text: 'text-violet-300', border: 'border-violet-800/40' },
  paperback: { bg: 'bg-cyan-950/60',   text: 'text-cyan-300',   border: 'border-cyan-800/40' },
  hardcover: { bg: 'bg-amber-950/60',  text: 'text-amber-300',  border: 'border-amber-800/40' },
  audiobook: { bg: 'bg-green-950/60',  text: 'text-green-300',  border: 'border-green-800/40' },
  boxset:    { bg: 'bg-pink-950/60',   text: 'text-pink-300',   border: 'border-pink-800/40' },
  other:     { bg: 'bg-gray-800',      text: 'text-gray-300',   border: 'border-gray-700' },
};

// Shanon's Picks — swap these IDs any time to change what's featured.
const PICK_IDS = [
  'cowboy-romance-02', 'dragon-fantasy-04', 'cozy-mystery-01', 'scifi-01', 'horror-01',
  'dark-academia-01', 'historical-01', 'ya-01', 'billionaire-romance-01', 'post-apocalyptic-01',
];
const PICKS = PICK_IDS.map(id => COVERS.find(c => c.id === id)).filter(Boolean);
// New Arrivals — the paperback wraps are the newest covers added.
const NEW_ARRIVALS = COVERS.filter(c => c.id.endsWith('-pb')).slice(-10).reverse();
const BEFORE_AFTER_COVER = COVERS.find(c => c.id === 'dragon-fantasy-04') || COVERS[0];

function CoverLightbox({ cover, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const typeColor = TYPE_COLORS[cover.type] || TYPE_COLORS.other;
  const typeLabel = TYPE_LABELS[cover.type] || 'Cover';

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ position: 'relative', background: '#0f172a', borderRadius: 20, border: '1px solid rgba(255,255,255,0.1)', maxWidth: 520, width: '100%', overflow: 'hidden', boxShadow: '0 40px 80px rgba(0,0,0,0.6)' }}
      >
        <button
          onClick={onClose}
          style={{ position: 'absolute', top: 14, right: 14, zIndex: 10, background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '50%', width: 36, height: 36, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}
        >
          <X size={18} />
        </button>

        <img
          src={cover.image}
          alt={cover.title}
          style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain', background: '#060d1e', display: 'block' }}
        />

        <div style={{ padding: '20px 24px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
            <div>
              <p style={{ fontWeight: 800, fontSize: 17, color: '#f1f5f9', lineHeight: 1.3, marginBottom: 6 }}>{cover.title}</p>
              <span className={`${typeColor.bg} ${typeColor.text} ${typeColor.border} px-2.5 py-1 rounded-full text-xs font-bold border`}>{typeLabel}</span>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#f59e0b' }}>$39</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>+ $5.99 lettering</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <a
              href={`/order-cover?cover=${cover.id}`}
              style={{ flex: 1, background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 20px', fontWeight: 800, fontSize: 14, cursor: 'pointer', textAlign: 'center', textDecoration: 'none', display: 'block' }}
            >
              Order This Cover →
            </a>
            <button
              onClick={onClose}
              style={{ background: 'transparent', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '12px 16px', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const PAGE_SIZE = 12;

function CoverCatalog() {
  const [activeGenre, setActiveGenre] = useState(CATALOG_GENRES[0].id);
  const [page, setPage] = useState(0);
  const [lightbox, setLightbox] = useState(null);
  const filtered = COVERS.filter(c => c.genre === activeGenre);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageCovers = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const activeLabel = CATALOG_GENRES.find(g => g.id === activeGenre)?.label;

  return (
    <>
    {lightbox && <CoverLightbox cover={lightbox} onClose={() => setLightbox(null)} />}
    <section id="catalog" className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
      <div className="max-w-6xl mx-auto">
        <p className="text-xs font-bold tracking-widest text-amber-300 uppercase mb-3">Walk the Store</p>
        <h2 className="text-3xl font-black mb-3">The Cover Shop</h2>
        <div className="flex flex-wrap items-center gap-3 mb-10">
          <p className="text-gray-400 text-sm">Pick a cover off the shelf. Tap any book to take a closer look.</p>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-900/30 text-amber-200 border border-amber-700/40">🔒 Sold once — pulled from shelf at purchase</span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="px-3 py-1 rounded-full text-sm font-bold bg-amber-900/40 text-amber-200 border border-amber-700/50">$39 per cover</span>
            <span className="px-3 py-1 rounded-full text-sm font-semibold bg-gray-800 text-gray-300 border border-white/10">+ $5.99 text &amp; title lettering</span>
          </div>
        </div>

        {/* Featured shelves */}
        <Bookshelf covers={PICKS} sign="Shanon's Picks" sub="Hand-chosen favorites" onSelect={setLightbox} />
        <Bookshelf covers={NEW_ARRIVALS} sign="New Arrivals" sub="Fresh off the press" onSelect={setLightbox} />

        {/* Before & after */}
        <div className="grid md:grid-cols-2 gap-10 items-center my-16">
          <div>
            <p className="text-xs font-bold tracking-widest text-amber-300 uppercase mb-3">See the Difference</p>
            <h3 className="text-2xl font-black text-white mb-3">Homemade vs. BrantVale</h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-5">
              Drag the handle. Readers judge a book by its cover in about a second. A plain cover gets scrolled past. A genre-ready cover gets the click.
            </p>
            <a href="/order-cover"
               className="inline-flex items-center gap-2 px-6 py-3 font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
              Get a cover like this →
            </a>
          </div>
          <BeforeAfter after={BEFORE_AFTER_COVER} />
        </div>

        {/* Aisle signs — genre tabs, scrollable on mobile */}
        <p className="text-xs font-bold tracking-widest text-amber-300 uppercase mb-3">Browse the Aisles</p>
        <div className="flex gap-2 overflow-x-auto pb-2 mb-8 scrollbar-none">
          {CATALOG_GENRES.map(g => {
            const count = COVERS.filter(c => c.genre === g.id).length;
            return (
              <button key={g.id} onClick={() => { setActiveGenre(g.id); setPage(0); }}
                className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors border ${
                  activeGenre === g.id
                    ? 'bg-amber-200 border-amber-400 text-amber-950'
                    : 'bg-gray-950 border-white/5 text-gray-400 hover:text-white hover:border-white/15'
                }`}>
                <span>{g.icon}</span>
                <span>{g.label}</span>
                {count > 0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${activeGenre === g.id ? 'bg-amber-950/20 text-amber-950' : 'bg-gray-800 text-gray-500'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {pageCovers.length > 0 ? (
          <>
            <Bookshelf
              covers={pageCovers}
              sign={activeLabel}
              sub={totalPages > 1 ? `Shelf ${page + 1} of ${totalPages} · ${filtered.length} covers total` : `${filtered.length} on the shelf`}
              onSelect={setLightbox}
            />
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/5">
                <button
                  onClick={() => { setPage(p => Math.max(0, p - 1)); window.scrollTo({ top: document.getElementById('catalog')?.offsetTop ?? 0, behavior: 'smooth' }); }}
                  disabled={page === 0}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm border transition-colors disabled:opacity-30 disabled:cursor-not-allowed border-white/10 text-gray-300 hover:text-white hover:border-white/25 bg-gray-900"
                >
                  ← Previous Shelf
                </button>
                <span className="text-sm text-gray-500 font-semibold">
                  {page + 1} / {totalPages}
                </span>
                <button
                  onClick={() => { setPage(p => Math.min(totalPages - 1, p + 1)); window.scrollTo({ top: document.getElementById('catalog')?.offsetTop ?? 0, behavior: 'smooth' }); }}
                  disabled={page === totalPages - 1}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm border transition-colors disabled:opacity-30 disabled:cursor-not-allowed border-white/10 text-gray-300 hover:text-white hover:border-white/25 bg-gray-900"
                >
                  Next Shelf →
                </button>
              </div>
            )}
          </>
        ) : (
          /* Empty state */
          <div className="text-center py-20 border border-dashed border-white/10 rounded-2xl">
            <div className="text-5xl mb-4 opacity-20">
              {CATALOG_GENRES.find(g => g.id === activeGenre)?.icon}
            </div>
            <p className="text-gray-500 font-semibold mb-1">{activeLabel} covers coming soon</p>
            <p className="text-xs text-gray-600">We're actively building this catalog. Check back soon or contact us about a custom cover.</p>
          </div>
        )}
      </div>
    </section>
    </>
  );
}

function KnoxSection() {
  const [qty, setQty] = useState(1);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function handleBuy(e) {
    e.preventDefault();
    if (!email) { setErr('Enter your email first.'); return; }
    setErr('');
    setLoading(true);
    try {
      const res = await fetch('/api/knox/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qty, email }),
      });
      const data = await res.json();
      if (data.url) { window.location.href = data.url; }
      else { setErr(data.error || 'Something went wrong. Try again.'); setLoading(false); }
    } catch {
      setErr('Network error. Try again.');
      setLoading(false);
    }
  }

  return (
    <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
      <div className="max-w-2xl mx-auto">
        <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: '#7fcfc4' }}>Register Your Book</p>
        <h2 className="text-3xl font-black text-white mb-3">Knox Numbers</h2>
        <p className="text-gray-400 text-sm leading-relaxed mb-8">
          A Knox number is your book's permanent ID on the Brantvale platform — no ISBN, no Bowker, no Amazon lock-in.
          One number per format: paperback, hardcover, and ebook each get their own, the same way ISBNs work.
        </p>

        <form onSubmit={handleBuy}>
          {/* Package picker */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              { q: 1, label: '1 Knox Number', price: '$15', note: 'One format' },
              { q: 10, label: '10 Knox Numbers', price: '$69', note: 'Save $81' },
            ].map(({ q, label, price, note }) => (
              <button
                key={q}
                type="button"
                onClick={() => setQty(q)}
                className={`rounded-2xl p-5 text-left border-2 transition-all ${
                  qty === q
                    ? 'border-emerald-500 bg-emerald-950/40'
                    : 'border-white/10 bg-gray-950 hover:border-white/25'
                }`}
              >
                <p className="font-black text-white text-base mb-0.5">{label}</p>
                <p className="text-2xl font-black" style={{ color: '#7fcfc4' }}>{price}</p>
                <p className="text-xs text-gray-500 mt-1">{note}</p>
              </button>
            ))}
          </div>

          {/* Email */}
          <input
            type="email"
            required
            placeholder="Your email — we'll send your number(s) here"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full bg-gray-950 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-emerald-500 mb-4"
          />

          {err && <p className="text-red-400 text-xs mb-3">{err}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-xl font-bold text-white text-sm transition-opacity"
            style={{ background: '#103D3A', opacity: loading ? 0.6 : 1 }}
          >
            {loading ? 'Redirecting to Stripe…' : `Buy ${qty === 10 ? '10 Knox Numbers' : '1 Knox Number'} — ${qty === 10 ? '$69' : '$15'} →`}
          </button>
        </form>
      </div>
    </section>
  );
}

export default function HouseCoversPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Nav */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center gap-3">
          <a href="/" className="flex items-center gap-2 flex-1 group">
            <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center text-white font-black text-xs">📚</div>
            <div>
              <div className="font-extrabold text-white text-base tracking-tight leading-none group-hover:text-violet-300 transition-colors">Brantvale</div>
              <div className="text-xs text-gray-400 leading-none mt-0.5">House Covers & More</div>
            </div>
          </a>
          <div className="flex items-center gap-3">
            <a href="tel:+15126768893" className="hidden sm:block text-sm text-gray-400 hover:text-white transition-colors">(512) 676-8893</a>
            <a href="#pub-specs"
               className="hidden lg:block text-sm text-gray-400 hover:text-white transition-colors">Pub Specs</a>
            <a href="/cover-checker"
               className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-violet-300 border border-violet-700 hover:border-violet-500 hover:text-white rounded-lg transition-colors">
              ✓ Cover Checker
            </a>
            <a href="/order-cover"
               className="px-4 py-2 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors">
              Order a Cover
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-12 text-center px-5 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(139,92,246,0.10) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-4">Brantvale · House Covers & More</p>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
            Book Covers for<br />
            <span className="text-violet-400">Independent Authors</span>
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed mb-8">
            Professional, genre-ready covers for self-publishing artists. Ebook, paperback, hardcover, audiobook, and series designs — built to sell your book in every store it lives in.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="/order-cover"
               className="inline-flex items-center gap-2 px-8 py-4 font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
              Order Your Cover →
            </a>
            <a href="/cover-checker"
               className="inline-flex items-center gap-2 px-8 py-4 font-semibold text-violet-300 border border-violet-700 hover:border-violet-500 hover:text-white rounded-xl transition-colors">
              ✓ Check Your Cover
            </a>
            <a href="#catalog"
               className="inline-flex items-center gap-2 px-8 py-4 font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              Browse the Catalog
            </a>
          </div>
        </div>
      </section>

      {/* Exclusivity Promise */}
      <section className="px-5 pb-10">
        <div className="max-w-4xl mx-auto grid sm:grid-cols-3 gap-4">
          <div className="bg-gray-900 border border-amber-700/30 rounded-2xl p-5">
            <p className="text-amber-300 text-lg mb-2">🔒</p>
            <p className="font-black text-white text-sm mb-1.5">Sold Once. Gone Forever.</p>
            <p className="text-xs text-gray-400 leading-relaxed">
              Every pre-made cover on this shelf comes down the moment it's purchased. It won't be listed again, sold to anyone else, or reused in any form. When it's yours, it's only yours.
            </p>
          </div>
          <div className="bg-gray-900 border border-violet-800/30 rounded-2xl p-5">
            <p className="text-violet-300 text-lg mb-2">✍️</p>
            <p className="font-black text-white text-sm mb-1.5">Custom Work Is Exclusive Too.</p>
            <p className="text-xs text-gray-400 leading-relaxed">
              Bring us your specs and we'll build your cover from scratch. That design won't be remade for another author — not sold, not copied, not repurposed. It's built for your book and that's where it stays.
            </p>
          </div>
          <div className="bg-gray-900 border border-emerald-800/30 rounded-2xl p-5">
            <p className="text-emerald-300 text-lg mb-2">🤝</p>
            <p className="font-black text-white text-sm mb-1.5">No Reselling. No Exceptions.</p>
            <p className="text-xs text-gray-400 leading-relaxed">
              We don't have a resell pile. We don't recycle designs. That's not how we work. What you buy from BrantVale is yours, full stop.
            </p>
          </div>
        </div>
      </section>

      {/* Cover Types */}
      <section id="cover-types" className="px-5 py-16">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3">What We Design</p>
          <h2 className="text-3xl font-black mb-10">Cover Types Available</h2>
          <div className="space-y-4">
            {COVER_TYPES.map(({ icon, title, desc, accent, formats }) => (
              <div key={title} className="bg-gray-900 border border-white/5 rounded-2xl p-7 relative overflow-hidden">
                <div className="absolute top-0 left-0 bottom-0 w-1 rounded-l-2xl" style={{ background: accent }} />
                <div className="flex gap-5 pl-2">
                  <div className="text-3xl flex-shrink-0">{icon}</div>
                  <div className="flex-1">
                    <h3 className="text-lg font-black text-white mb-2">{title}</h3>
                    <p className="text-sm text-gray-400 leading-relaxed mb-4">{desc}</p>
                    <div className="flex flex-wrap gap-2">
                      {formats.map(f => (
                        <span key={f} className="px-2.5 py-1 rounded-full text-xs font-medium text-gray-400 bg-gray-800 border border-white/5">{f}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Genres */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3 text-center">Genres We Cover</p>
          <h2 className="text-3xl font-black text-center mb-10">Your Genre. Your Readers. Your Style.</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {GENRES.map(({ icon, name, sub }) => (
              <div key={name} className="bg-gray-950 border border-white/5 rounded-xl p-5 flex gap-4">
                <div className="text-2xl flex-shrink-0">{icon}</div>
                <div>
                  <p className="font-bold text-white text-sm">{name}</p>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="px-5 py-16">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3 text-center">How It Works</p>
          <h2 className="text-3xl font-black text-center mb-10">From Brief to Final Files</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PROCESS.map(({ n, title, body, color }) => (
              <div key={n} className="bg-gray-900 border border-white/5 rounded-2xl p-6">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-white mb-4 text-lg" style={{ background: color }}>{n}</div>
                <h3 className="font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What Makes a Good Cover */}
      <section className="px-5 py-16 bg-gray-900 border-t border-b border-white/5">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3 text-center">Why Cover Design Matters</p>
          <h2 className="text-3xl font-black text-center mb-10">Your Cover Is Your Marketing</h2>
          <div className="grid sm:grid-cols-2 gap-5">
            {[
              { icon: '👁️', title: 'Readers Judge Books by Their Covers', body: 'In online stores, readers make buying decisions in under three seconds. A cover that looks professional and genre-appropriate is the difference between a click and a scroll past.' },
              { icon: '🏷️', title: 'Genre Signals Are Non-Negotiable', body: "Readers know what their genre looks like. A romance cover that doesn't look like romance won't get picked up by romance readers — no matter how good the book is." },
              { icon: '📐', title: 'Technical Precision Matters', body: 'An off-spec file gets rejected or looks wrong in print. We handle the bleed, trim, resolution, and color mode requirements so your files work perfectly the first time.' },
              { icon: '🔗', title: 'Series Branding Builds Loyalty', body: 'Readers who loved book one should immediately recognize book two. Consistent series branding tells readers there is more where that came from and drives series sell-through.' },
            ].map(({ icon, title, body }) => (
              <div key={title} className="bg-gray-950 border border-white/5 rounded-2xl p-6 flex gap-4">
                <div className="text-2xl flex-shrink-0 mt-0.5">{icon}</div>
                <div>
                  <h3 className="font-bold text-white mb-2">{title}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Teaser */}
      <section className="px-5 py-16 text-center">
        <div className="max-w-2xl mx-auto">
          <p className="text-xs font-bold tracking-widest text-violet-400 uppercase mb-3">Pricing</p>
          <h2 className="text-3xl font-black mb-4">Pricing Coming Soon</h2>
          <p className="text-gray-400 mb-8 leading-relaxed">
            We're finalizing our pricing structure to make sure it works for independent authors at every stage. In the meantime, reach out directly — we'll work with you on a quote for exactly what you need.
          </p>
          <div className="bg-gray-900 border border-violet-800/30 rounded-2xl p-6 text-left mb-8">
            <h3 className="font-bold text-white mb-4">What affects your quote:</h3>
            <div className="space-y-3">
              {[
                ['Cover type', 'Ebook only vs. full print wrap vs. audiobook vs. all formats'],
                ['Number of covers', 'Single book vs. series pricing available'],
                ['Complexity', 'Character illustration vs. typographic design vs. stock imagery'],
                ['Rush timeline', 'Standard turnaround vs. priority delivery'],
              ].map(([label, detail]) => (
                <div key={label} className="flex gap-3">
                  <div className="text-violet-400 font-black mt-0.5 flex-shrink-0">✓</div>
                  <div>
                    <span className="font-semibold text-white text-sm">{label} — </span>
                    <span className="text-sm text-gray-400">{detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <a href="/order-cover"
             className="inline-flex items-center gap-2 px-8 py-4 font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
            Start Your Order →
          </a>
        </div>
      </section>

      {/* Cover Catalog */}
      <CoverCatalog />

      {/* Knox Numbers */}
      <KnoxSection />

      {/* Publisher Specs */}
      <PublisherSpecs />

      {/* FAQs */}
      <section className="py-16 max-w-3xl mx-auto px-5">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-2">Common Questions</h2>
        </div>
        <div className="space-y-2">
          {FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20 text-center bg-gray-900 border-t border-white/5">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl font-black mb-4">Ready to get your cover?</h2>
          <p className="text-gray-400 mb-8">Fill out the order form with your book details and we'll build it to the right specs — no redos, no rejected files.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="/order-cover"
               className="px-8 py-4 font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
              Start Your Cover Order →
            </a>
            <a href="tel:+15126768893"
               className="px-8 py-4 font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
              Call (512) 676-8893
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <a href="/" className="font-bold text-white text-sm hover:text-violet-400 transition-colors">← BrantVale Home</a>
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} BrantVale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-600">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <button onClick={() => { navigator.clipboard.writeText('hello@brantvale.com'); }} className="hover:text-white transition-colors bg-transparent border-none cursor-pointer text-xs text-gray-600 p-0">hello@brantvale.com</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
