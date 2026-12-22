import { useState } from 'react';
import { HANDWORK_GENRES } from '../data/covers-catalog.js';

// A single book standing on the shelf. The cover sits on a 3D book body
// with page edges and a back, tilted like it's on display. Hover/tap
// straightens it and lifts it off the shelf.
export function Book3D({ cover }) {
  return (
    <div className="bv-book-wrap">
      <div className="bv-book">
        <div className="bv-book-face">
          <img src={cover.image} alt={cover.title} loading="lazy" />
        </div>
        <div className="bv-book-pages" />
        <div className="bv-book-back" />
      </div>
    </div>
  );
}

// One slot on the shelf: the book, the wood plank under it, and the
// little price tag hanging off the shelf edge. Slots sit edge to edge
// so the planks join into one long shelf per row.
function ShelfSlot({ cover, href, onSelect }) {
  const handwork = HANDWORK_GENRES.has(cover.genre);
  if (onSelect) {
    return (
      <button onClick={() => onSelect(cover)} className="bv-slot group" title={cover.title} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}>
        <div className="bv-slot-book"><Book3D cover={cover} /></div>
        <div className="bv-plank" />
        <div className="bv-slot-info">
          <span className={`bv-price-tag ${handwork ? 'bv-price-quote' : ''}`}>{handwork ? 'Quote' : '$39'}</span>
          <p className="bv-slot-title">{cover.title}</p>
        </div>
      </button>
    );
  }
  const Tag = href ? 'a' : 'div';
  return (
    <Tag href={href} className="bv-slot group" title={cover.title}>
      <div className="bv-slot-book">
        <Book3D cover={cover} />
      </div>
      <div className="bv-plank" />
      <div className="bv-slot-info">
        <span className={`bv-price-tag ${handwork ? 'bv-price-quote' : ''}`}>
          {handwork ? 'Quote' : '$39'}
        </span>
        <p className="bv-slot-title">{cover.title}</p>
      </div>
    </Tag>
  );
}

// A wood plaque sign that hangs over a shelf.
export function ShelfSign({ children, sub }) {
  return (
    <div className="bv-sign-row">
      <div className="bv-sign">
        <span>{children}</span>
      </div>
      {sub && <span className="bv-sign-sub">{sub}</span>}
    </div>
  );
}

// A full bookcase: optional sign on top, books on wood shelves.
export function Bookshelf({ covers, sign, sub, href = '/order-cover', limit, onSelect }) {
  const shown = limit ? covers.slice(0, limit) : covers;
  if (!shown.length) return null;
  return (
    <div className="bv-case">
      {sign && <ShelfSign sub={sub}>{sign}</ShelfSign>}
      <div className="bv-shelf-grid">
        {shown.map(c => <ShelfSlot key={c.id} cover={c} href={onSelect ? undefined : href} onSelect={onSelect} />)}
      </div>
    </div>
  );
}

// Drag the handle to compare a plain do-it-yourself cover with a
// finished Brantvale cover. Works with mouse and touch.
export function BeforeAfter({ after, title = 'Your Book Title', author = 'Author Name' }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="bv-ba">
      <div className="bv-ba-frame">
        {/* After: the real cover underneath */}
        <img src={after.image} alt={after.title} className="bv-ba-img" />
        {/* Before: plain homemade cover on top, clipped by the slider */}
        <div className="bv-ba-before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <div className="bv-ba-plain">
            <p className="bv-ba-plain-title">{title}</p>
            <p className="bv-ba-plain-author">{author}</p>
          </div>
        </div>
        <div className="bv-ba-line" style={{ left: `${pos}%` }}>
          <div className="bv-ba-knob">⇆</div>
        </div>
        <span className="bv-ba-label bv-ba-label-l">Homemade</span>
        <span className="bv-ba-label bv-ba-label-r">Brantvale</span>
        <input
          type="range" min="0" max="100" value={pos}
          onChange={e => setPos(Number(e.target.value))}
          className="bv-ba-range" aria-label="Compare before and after"
        />
      </div>
    </div>
  );
}
