import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { newsAPI } from '../services/api';

export default function NewsArticle() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    newsAPI.get(slug)
      .then(r => setArticle(r.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [slug]);

  const s = {
    page: { minHeight: '100vh', background: '#050D1F', color: '#F1F5F9', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
    nav: { position: 'sticky', top: 0, zIndex: 100, background: 'rgba(5,13,31,0.95)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #1E3A5F', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
    logo: { fontSize: 20, fontWeight: 800, color: '#00C2FF', letterSpacing: '-0.5px', cursor: 'pointer' },
    back: { background: 'transparent', border: '1px solid #1E3A5F', color: '#94A3B8', borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  };

  const CATEGORY_COLORS = {
    announcement: '#00C2FF',
    reading: '#A78BFA',
    news: '#34D399',
    author: '#F59E0B',
  };

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <div style={s.logo} onClick={() => navigate('/')}>BrantVale</div>
        <button style={s.back} onClick={() => navigate(-1)}>← Back</button>
      </nav>

      <div style={{ maxWidth: 740, margin: '0 auto', padding: '48px 24px 80px' }}>
        {loading && (
          <div style={{ textAlign: 'center', paddingTop: 80, color: '#475569' }}>Loading...</div>
        )}
        {error && (
          <div style={{ textAlign: 'center', paddingTop: 80 }}>
            <div style={{ fontSize: 18, color: '#F1F5F9', marginBottom: 12 }}>Article not found</div>
            <button style={{ ...s.back, border: '1px solid #00C2FF', color: '#00C2FF' }} onClick={() => navigate('/')}>Go Home</button>
          </div>
        )}
        {article && (
          <>
            <div style={{ marginBottom: 24 }}>
              <span style={{
                fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
                color: CATEGORY_COLORS[article.category] || '#94A3B8',
                background: 'rgba(0,194,255,0.08)', border: '1px solid rgba(0,194,255,0.2)',
                borderRadius: 20, padding: '3px 10px',
              }}>
                {article.category}
              </span>
            </div>
            <h1 style={{ fontSize: 'clamp(22px,4vw,36px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.5px', marginBottom: 16, color: '#F1F5F9' }}>
              {article.title}
            </h1>
            <div style={{ fontSize: 13, color: '#475569', marginBottom: 32 }}>
              {article.author_name} &nbsp;·&nbsp;{' '}
              {article.published_at && new Date(article.published_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </div>
            {article.summary && (
              <p style={{ fontSize: 17, color: '#94A3B8', lineHeight: 1.7, marginBottom: 32, borderLeft: '3px solid #00C2FF', paddingLeft: 16 }}>
                {article.summary}
              </p>
            )}
            <div style={{ fontSize: 15, color: '#CBD5E1', lineHeight: 1.85, whiteSpace: 'pre-wrap' }}>
              {article.body}
            </div>
            <div style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid #1E3A5F', display: 'flex', gap: 12 }}>
              <button style={{ background: '#00C2FF', color: '#050D1F', border: 'none', borderRadius: 8, padding: '10px 20px', fontWeight: 700, fontSize: 14, cursor: 'pointer' }} onClick={() => navigate('/auth/signup')}>
                Join BrantVale
              </button>
              <button style={s.back} onClick={() => navigate('/')}>
                ← All Stories
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
