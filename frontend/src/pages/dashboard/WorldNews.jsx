/**
 * WorldNews — BrantVale World News feed
 */
import React, { useState, useEffect } from 'react';
import { Newspaper, ArrowLeft, Calendar, User, Tag, ChevronRight } from 'lucide-react';
import { newsAPI } from '../../services/api';

const CATEGORY_META = {
  news: { label: 'News', color: '#3B82F6', bg: '#EFF6FF' },
  announcement: { label: 'Announcement', color: '#8B5CF6', bg: '#F5F3FF' },
  author: { label: 'Author', color: '#10B981', bg: '#F0FDF4' },
  reading: { label: 'Reading', color: '#F59E0B', bg: '#FFFBEB' },
  event: { label: 'Event', color: '#EC4899', bg: '#FDF2F8' },
};

function ArticleDetail({ article, onBack }) {
  const cat = CATEGORY_META[article.category] || CATEGORY_META.news;
  const paragraphs = article.body.split('\n\n').filter(Boolean);

  return (
    <div>
      <button
        onClick={onBack}
        style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: '#6B7280', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginBottom: 24 }}
      >
        <ArrowLeft size={15} /> Back to News
      </button>

      <div style={{ maxWidth: 740 }}>
        <div style={{ marginBottom: 16 }}>
          <span style={{
            background: cat.bg, color: cat.color, border: `1px solid ${cat.color}30`,
            borderRadius: 20, padding: '4px 12px', fontSize: 12, fontWeight: 700,
          }}>
            {cat.label}
          </span>
        </div>

        <h1 style={{ fontSize: 'clamp(22px,3vw,32px)', fontWeight: 800, color: '#1F2937', lineHeight: 1.25, marginBottom: 20 }}>
          {article.title}
        </h1>

        <div style={{ display: 'flex', gap: 20, marginBottom: 32, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#9CA3AF' }}>
            <User size={13} /> {article.author_name}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#9CA3AF' }}>
            <Calendar size={13} />
            {new Date(article.published_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>

        <div style={{ borderLeft: `4px solid ${cat.color}`, paddingLeft: 20, marginBottom: 32, background: cat.bg, padding: 20, borderRadius: 12 }}>
          <p style={{ fontSize: 17, color: '#374151', lineHeight: 1.65, margin: 0, fontStyle: 'italic' }}>
            {article.summary}
          </p>
        </div>

        <div style={{ fontSize: 16, color: '#374151', lineHeight: 1.75 }}>
          {paragraphs.map((para, i) => {
            if (para.startsWith('**') && para.endsWith('**')) {
              return <h3 key={i} style={{ fontSize: 18, fontWeight: 700, color: '#1F2937', marginBottom: 12, marginTop: 24 }}>{para.replace(/\*\*/g, '')}</h3>;
            }
            const formatted = para.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            return <p key={i} style={{ marginBottom: 20 }} dangerouslySetInnerHTML={{ __html: formatted }} />;
          })}
        </div>
      </div>
    </div>
  );
}

function ArticleCard({ article, featured, onClick }) {
  const cat = CATEGORY_META[article.category] || CATEGORY_META.news;

  if (featured) {
    return (
      <div
        onClick={onClick}
        style={{
          background: 'linear-gradient(135deg, #1F2937, #111827)',
          borderRadius: 20, padding: 36, cursor: 'pointer', position: 'relative', overflow: 'hidden',
          border: '1px solid #374151',
        }}
      >
        <div style={{ position: 'absolute', top: 0, right: 0, width: 300, height: 300, background: 'radial-gradient(circle,rgba(99,102,241,0.15),transparent)', borderRadius: '50%' }} />
        <span style={{
          background: cat.bg, color: cat.color, border: `1px solid ${cat.color}30`,
          borderRadius: 20, padding: '4px 12px', fontSize: 11, fontWeight: 700, display: 'inline-block', marginBottom: 16,
        }}>
          {cat.label}
        </span>
        <h2 style={{ fontSize: 'clamp(18px,2.5vw,26px)', fontWeight: 800, color: '#F9FAFB', lineHeight: 1.3, marginBottom: 14, maxWidth: 600 }}>
          {article.title}
        </h2>
        <p style={{ fontSize: 15, color: '#9CA3AF', lineHeight: 1.6, maxWidth: 580, marginBottom: 20 }}>
          {article.summary}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#6B7280' }}>
            <Calendar size={13} />
            {new Date(article.published_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </div>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#6366F1', fontSize: 14, fontWeight: 700 }}>
            Read the full story <ChevronRight size={15} />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      style={{
        background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, overflow: 'hidden', cursor: 'pointer',
        transition: 'box-shadow 0.15s',
      }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.08)'}
      onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
    >
      <div style={{ height: 4, background: cat.color }} />
      <div style={{ padding: 24 }}>
        <span style={{
          background: cat.bg, color: cat.color, border: `1px solid ${cat.color}30`,
          borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700, display: 'inline-block', marginBottom: 12,
        }}>
          {cat.label}
        </span>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1F2937', lineHeight: 1.4, marginBottom: 10 }}>
          {article.title}
        </h3>
        <p style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.6, marginBottom: 16, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {article.summary}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#9CA3AF' }}>
            <Calendar size={12} />
            {new Date(article.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </div>
          <span style={{ fontSize: 13, color: '#6366F1', fontWeight: 700 }}>Read →</span>
        </div>
      </div>
    </div>
  );
}

export default function WorldNews() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeArticle, setActiveArticle] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');

  useEffect(() => {
    newsAPI.list().then(res => {
      setArticles(res.data.articles || []);
    }).catch(() => setArticles([])).finally(() => setLoading(false));
  }, []);

  const categories = ['all', ...Object.keys(CATEGORY_META)];
  const filtered = activeCategory === 'all' ? articles : articles.filter(a => a.category === activeCategory);
  const featured = articles.filter(a => a.is_featured).slice(0, 2);
  const rest = filtered.filter(a => !a.is_featured || activeCategory !== 'all');

  if (activeArticle) {
    return <ArticleDetail article={activeArticle} onBack={() => setActiveArticle(null)} />;
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <Newspaper size={20} style={{ color: '#6366F1' }} />
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, color: '#6366F1', textTransform: 'uppercase' }}>
            BrantVale World News
          </div>
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1F2937', marginBottom: 10 }}>The Newsroom</h1>
        <p style={{ fontSize: 16, color: '#6B7280', maxWidth: 560 }}>
          Stories from the BrantVale community — announcements, author features, reading news, and what's happening in the house.
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF' }}>Loading articles...</div>
      ) : (
        <>
          {/* Featured */}
          {featured.length > 0 && activeCategory === 'all' && (
            <div style={{ display: 'grid', gap: 16, marginBottom: 36, gridTemplateColumns: featured.length > 1 ? 'repeat(auto-fit,minmax(300px,1fr))' : '1fr' }}>
              {featured.map(a => <ArticleCard key={a.id} article={a} featured onClick={() => setActiveArticle(a)} />)}
            </div>
          )}

          {/* Category filter */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                style={{
                  background: activeCategory === cat ? '#6366F1' : '#fff',
                  color: activeCategory === cat ? '#fff' : '#6B7280',
                  border: `1px solid ${activeCategory === cat ? '#6366F1' : '#E5E7EB'}`,
                  borderRadius: 20, padding: '6px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                {cat === 'all' ? 'All Stories' : CATEGORY_META[cat]?.label || cat}
              </button>
            ))}
          </div>

          {/* Article grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 16 }}>
            {(activeCategory === 'all' ? rest : filtered).map(a => (
              <ArticleCard key={a.id} article={a} onClick={() => setActiveArticle(a)} />
            ))}
          </div>

          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF' }}>
              No articles in this category yet.
            </div>
          )}
        </>
      )}
    </div>
  );
}
