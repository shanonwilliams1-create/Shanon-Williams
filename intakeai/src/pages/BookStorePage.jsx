import React, { useEffect, useState } from 'react';

const FORMAT_LABELS = {
  paperback: 'Paperback',
  hardcover: 'Hardcover',
  ebook: 'eBook',
  audiobook: 'Audiobook',
  other: 'Other',
};

function KnoxBadge({ code }) {
  return (
    <span style={{
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: '0.72rem',
      letterSpacing: '0.08em',
      background: '#103D3A',
      color: '#EDE6D7',
      borderRadius: '999px',
      padding: '3px 10px',
      display: 'inline-block',
    }}>
      {code}
    </span>
  );
}

function BookCard({ book }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{
      background: '#FDFBF5',
      border: '1px solid #E3DBCB',
      borderRadius: '14px',
      padding: '24px',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
    }}>
      <div>
        <h2 style={{ margin: '0 0 4px', fontSize: '1.15rem', color: '#103D3A', lineHeight: 1.3 }}>
          {book.title}
        </h2>
        {book.author && (
          <p style={{ margin: 0, color: '#6C756F', fontSize: '0.9rem' }}>
            by {book.author}
          </p>
        )}
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
        <KnoxBadge code={book.code} />
        {book.format && (
          <span style={{
            fontSize: '0.8rem',
            color: '#2F6158',
            border: '1px solid #C8DDD9',
            borderRadius: '999px',
            padding: '2px 10px',
          }}>
            {FORMAT_LABELS[book.format] || book.format}
          </span>
        )}
      </div>

      {book.price && (
        <p style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#103D3A' }}>
          {book.price}
        </p>
      )}

      <div style={{ marginTop: 'auto', paddingTop: '12px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <a
          href={`/k/${book.code}`}
          style={{
            background: '#103D3A',
            color: '#EDE6D7',
            borderRadius: '8px',
            padding: '10px 18px',
            fontWeight: 600,
            fontSize: '0.9rem',
            textDecoration: 'none',
            display: 'inline-block',
          }}
        >
          View Book
        </a>
        <a
          href="/contact"
          style={{
            background: 'transparent',
            color: '#103D3A',
            border: '1px solid #103D3A',
            borderRadius: '8px',
            padding: '10px 18px',
            fontWeight: 600,
            fontSize: '0.9rem',
            textDecoration: 'none',
            display: 'inline-block',
          }}
        >
          Order
        </a>
      </div>
    </div>
  );
}

export default function BookStorePage() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetch('/api/knox/catalog')
      .then(r => r.json())
      .then(data => {
        setBooks(data.books || []);
        setLoading(false);
      })
      .catch(() => {
        setError('Could not load books right now.');
        setLoading(false);
      });
  }, []);

  const formats = ['all', ...new Set(books.filter(b => b.format).map(b => b.format))];
  const shown = filter === 'all' ? books : books.filter(b => b.format === filter);

  return (
    <div style={{ minHeight: '100vh', background: '#EDE6D7', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Header */}
      <div style={{ background: '#103D3A', color: '#EDE6D7', padding: '40px 24px 32px' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <a href="/world-news" style={{ color: '#9BC4BE', textDecoration: 'none', fontSize: '0.85rem' }}>
            ← Brantvale
          </a>
          <h1 style={{ margin: '12px 0 6px', fontSize: 'clamp(1.6rem, 4vw, 2.2rem)', letterSpacing: '0.01em' }}>
            Brantvale Book Store
          </h1>
          <p style={{ margin: 0, color: '#9BC4BE', fontSize: '1rem' }}>
            Independent books with Knox numbers — no ISBN middleman.
          </p>
        </div>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '32px 24px' }}>
        {/* Knox explainer */}
        <div style={{
          background: '#FDFBF5',
          border: '1px solid #E3DBCB',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '28px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '14px',
        }}>
          <span style={{ fontSize: '1.4rem', marginTop: '2px' }}>📖</span>
          <div>
            <strong style={{ color: '#103D3A', display: 'block', marginBottom: '4px' }}>
              What is a Knox number?
            </strong>
            <span style={{ color: '#6C756F', fontSize: '0.9rem', lineHeight: 1.5 }}>
              Knox is Brantvale's own book registration system. It works the same as an ISBN —
              one number per format, each unique. Paperback, hardcover, and ebook each get
              their own Knox number. Scan the barcode, see the book. No Bowker, no Amazon lock-in.
            </span>
          </div>
        </div>

        {/* Format filter */}
        {formats.length > 1 && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
            {formats.map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  padding: '6px 16px',
                  borderRadius: '999px',
                  border: '1px solid',
                  borderColor: filter === f ? '#103D3A' : '#C8DDD9',
                  background: filter === f ? '#103D3A' : 'transparent',
                  color: filter === f ? '#EDE6D7' : '#2F6158',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  fontWeight: filter === f ? 600 : 400,
                }}
              >
                {f === 'all' ? 'All' : FORMAT_LABELS[f] || f}
              </button>
            ))}
          </div>
        )}

        {/* Book grid */}
        {loading && (
          <p style={{ color: '#6C756F', textAlign: 'center', padding: '40px 0' }}>Loading books…</p>
        )}

        {error && (
          <p style={{ color: '#9b1c1c', textAlign: 'center', padding: '40px 0' }}>{error}</p>
        )}

        {!loading && !error && shown.length === 0 && (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#6C756F' }}>
            <p style={{ fontSize: '1.1rem', marginBottom: '8px' }}>No books listed yet.</p>
            <p style={{ fontSize: '0.9rem' }}>
              Go to <a href="/knox" style={{ color: '#103D3A' }}>/knox</a> to mint your first Knox number.
            </p>
          </div>
        )}

        {!loading && !error && shown.length > 0 && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '20px',
          }}>
            {shown.map(book => (
              <BookCard key={book.code} book={book} />
            ))}
          </div>
        )}

        {/* Knox admin link */}
        <div style={{ marginTop: '48px', textAlign: 'center', borderTop: '1px solid #E3DBCB', paddingTop: '28px' }}>
          <p style={{ color: '#6C756F', fontSize: '0.85rem', marginBottom: '10px' }}>
            Are you the publisher?
          </p>
          <a href="/knox" style={{ color: '#103D3A', fontSize: '0.9rem', fontWeight: 600 }}>
            Manage Knox Numbers →
          </a>
        </div>
      </div>
    </div>
  );
}
