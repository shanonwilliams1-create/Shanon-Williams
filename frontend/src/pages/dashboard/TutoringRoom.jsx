import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const TUTOR_TYPES = [
  {
    id: 'reading',
    icon: '📖',
    title: 'Reading & Literacy',
    grade: 'K–5th grade',
    description: 'The core of what BrantVale is built on. Tutors work one-on-one with struggling readers — phonics, fluency, comprehension. This is the room that connects to the Dairy Queen reading program and the group milestone rewards.',
    tags: ['1-on-1', 'phonics', 'fluency', 'comprehension'],
    color: '#6366F1',
  },
  {
    id: 'math',
    icon: '➕',
    title: 'Math',
    grade: 'K–12th grade',
    description: 'Basic arithmetic through calculus. Tutors set the grade levels they cover. Parents book by subject and level. Sessions are paid, scheduled, and held over Zoom.',
    tags: ['arithmetic', 'algebra', 'geometry', 'calculus'],
    color: '#059669',
  },
  {
    id: 'writing',
    icon: '✍️',
    title: 'Writing & Essays',
    grade: '4th grade–College',
    description: 'Essay structure, paragraph building, research papers, college application essays. Writing coaches work with students to develop voice and argument — not to write for them.',
    tags: ['essays', 'college apps', 'research papers', 'grammar'],
    color: '#7C3AED',
  },
  {
    id: 'sat',
    icon: '🎯',
    title: 'SAT / ACT Prep',
    grade: 'High school',
    description: 'Test strategy, practice sections, score improvement. Tutors who specialize in standardized testing. This is a high-demand, higher-rate category.',
    tags: ['SAT', 'ACT', 'test prep', 'strategy'],
    color: '#DC2626',
  },
  {
    id: 'science',
    icon: '🔬',
    title: 'Science & STEM',
    grade: '5th grade–College',
    description: 'Biology, chemistry, physics, earth science. Lab report help, concept walkthroughs, and exam prep. Pairs naturally with the Science & Innovation Room in the House.',
    tags: ['biology', 'chemistry', 'physics', 'STEM'],
    color: '#0891B2',
  },
  {
    id: 'esl',
    icon: '🌐',
    title: 'ESL — English as a Second Language',
    grade: 'All ages',
    description: 'Tutors who work with non-native English speakers — kids and adults. Conversational English, reading, writing, and vocabulary. One of the highest-need categories in the communities BrantVale serves.',
    tags: ['ESL', 'conversational', 'vocabulary', 'adult learners'],
    color: '#D97706',
  },
  {
    id: 'history',
    icon: '📜',
    title: 'History & Social Studies',
    grade: '4th grade–College',
    description: 'U.S. history, world history, civics, geography. Document analysis, essay prep, and AP course support.',
    tags: ['U.S. history', 'world history', 'civics', 'AP'],
    color: '#92400E',
  },
  {
    id: 'homework',
    icon: '📝',
    title: 'General Homework Help',
    grade: 'K–8th grade',
    description: 'A session where the student brings whatever they are stuck on. No specific subject — just a qualified adult who can help them get through the work. Good entry point for families new to tutoring.',
    tags: ['general', 'multi-subject', 'homework', 'study skills'],
    color: '#374151',
  },
  {
    id: 'college',
    icon: '🎓',
    title: 'College Application Support',
    grade: 'High school seniors',
    description: 'Application strategy, essay review, timeline planning, financial aid questions. Not college counseling — specific application help from people who have been through the process.',
    tags: ['college apps', 'financial aid', 'essays', 'strategy'],
    color: '#1D4ED8',
  },
  {
    id: 'spanish',
    icon: '🇲🇽',
    title: 'Spanish',
    grade: 'All ages',
    description: 'Conversational Spanish, school curriculum support, AP Spanish prep. Connects naturally to the Latin Room in the House. Tutors work with kids and adults at any level.',
    tags: ['Spanish', 'conversational', 'AP', 'Latin Room'],
    color: '#B45309',
  },
];

function TutorCard({ t }) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #E5E7EB',
      borderRadius: 14,
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      transition: 'box-shadow 0.15s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 28 }}>{t.icon}</div>
        <div>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#1F2937' }}>{t.title}</div>
          <div style={{ fontSize: 11, fontWeight: 600, color: t.color, background: `${t.color}18`, borderRadius: 20, padding: '2px 8px', display: 'inline-block', marginTop: 2 }}>{t.grade}</div>
        </div>
      </div>
      <p style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.65, margin: 0 }}>{t.description}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
        {t.tags.map(tag => (
          <span key={tag} style={{ fontSize: 11, color: '#9CA3AF', background: '#F3F4F6', borderRadius: 20, padding: '2px 8px', fontWeight: 600 }}>{tag}</span>
        ))}
      </div>
      <button style={{
        marginTop: 8, background: t.color, color: '#fff', border: 'none',
        borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', alignSelf: 'flex-start',
      }}>
        Find a Tutor →
      </button>
    </div>
  );
}

export default function TutoringRoom() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const filtered = search
    ? TUTOR_TYPES.filter(t =>
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.tags.some(tag => tag.toLowerCase().includes(search.toLowerCase()))
      )
    : TUTOR_TYPES;

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, color: '#6366F1', textTransform: 'uppercase', marginBottom: 8 }}>
          BrantVale
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1F2937', marginBottom: 10 }}>Tutoring</h1>
        <p style={{ fontSize: 15, color: '#6B7280', maxWidth: 580 }}>
          One-on-one academic support. Tutors are professionals — this is a paid service. Parents book directly, tutors set their rate and schedule.
        </p>
      </div>

      {/* Paid notice */}
      <div style={{ background: 'linear-gradient(135deg,#FEF3C7,#FDE68A)', border: '1px solid #F59E0B', borderRadius: 12, padding: '14px 20px', marginBottom: 32, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 18 }}>💰</span>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#92400E', marginBottom: 2 }}>Paid Feature</div>
          <div style={{ fontSize: 13, color: '#78350F', lineHeight: 1.5 }}>
            Tutoring on BrantVale is a paid service. Tutors are professionals who set their own rates. No free sessions, no volunteers. If you are a tutor, set your rate and availability below.
          </div>
        </div>
      </div>

      {/* Search */}
      <div style={{ marginBottom: 28 }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by subject or keyword..."
          style={{
            width: '100%', maxWidth: 400, padding: '10px 14px', fontSize: 14,
            border: '1px solid #D1D5DB', borderRadius: 8, outline: 'none', boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 20 }}>
        {filtered.map(t => <TutorCard key={t.id} t={t} />)}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: '48px 0', color: '#9CA3AF', fontSize: 14 }}>
          No tutoring subjects match "{search}"
        </div>
      )}

      {/* Become a tutor CTA */}
      <div style={{ marginTop: 48, background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 16, padding: 28, textAlign: 'center' }}>
        <div style={{ fontSize: 20, marginBottom: 8 }}>🧑‍🏫</div>
        <div style={{ fontSize: 16, fontWeight: 800, color: '#1F2937', marginBottom: 6 }}>Are you a tutor?</div>
        <div style={{ fontSize: 13, color: '#6B7280', maxWidth: 440, margin: '0 auto 16px' }}>
          Set your subjects, rate, and availability. BrantVale connects you with families who need exactly what you teach. You run your sessions, we handle the booking.
        </div>
        <button style={{ background: '#6366F1', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          Apply as a Tutor
        </button>
      </div>
    </div>
  );
}
