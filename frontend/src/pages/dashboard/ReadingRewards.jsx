import React, { useState } from 'react';

const BOOKS = [
  { n: 1, title: 'Back of the Ridge', genre: 'Horror', emoji: '🏔️' },
  { n: 2, title: 'What the River Gives', genre: 'Fiction', emoji: '🌊' },
  { n: 3, title: 'The Count', genre: 'Mystery', emoji: '🔍' },
  { n: 4, title: 'Granite Ridge: The Frequency', genre: 'Speculative', emoji: '⚡' },
  { n: 5, title: 'The Hole Watch', genre: 'Thriller', emoji: '⚠️' },
];

const STEPS = [
  { n: 1, color: '#6366F1', title: 'Read 5 BrantVale books', body: 'Pick any five books from the BrantVale series. They are on Amazon. Read them at your own pace — no deadline, no rush.' },
  { n: 2, color: '#059669', title: 'Take the short quiz', body: 'After each book, take a short quiz that proves you read it. Five questions per book. Honest questions about the story — not trivia.' },
  { n: 3, color: '#D97706', title: 'Submit your five passes', body: 'Once you have five passed quizzes, email them to hello@brantvale.com with the subject line "Reading Rewards." Include your name and mailing address.' },
  { n: 4, color: '#DC2626', title: 'Get your reward', body: 'BrantVale sends you a Reading Reward. Every 8-year-old in America. Nobody gets left out. If you are older, you still get it.' },
];

export default function ReadingRewards() {
  const [notifyEmail, setNotifyEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '0 0 60px' }}>

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, color: '#D97706', textTransform: 'uppercase', marginBottom: 8 }}>BrantVale Program</div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1F2937', marginBottom: 10 }}>Reading Rewards 🏆</h1>
        <p style={{ fontSize: 16, color: '#6B7280', lineHeight: 1.65, maxWidth: 580 }}>
          Read 5 BrantVale books. Pass the quiz on each one. Earn a Reading Reward.
          Every 8-year-old in America. Nobody left out.
        </p>
      </div>

      {/* Hero banner */}
      <div style={{ background: 'linear-gradient(135deg,#FEF3C7,#FDE68A)', border: '1px solid #F59E0B', borderRadius: 20, padding: '36px 32px', marginBottom: 36, display: 'flex', alignItems: 'center', gap: 32, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 72 }}>🍦</div>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#78350F', marginBottom: 8 }}>Read 5 books → Earn a reward</div>
          <div style={{ fontSize: 15, color: '#92400E', lineHeight: 1.65, maxWidth: 440 }}>
            BrantVale Reading Rewards. You read five books, you pass the quizzes, you earn a reward.
            That is the whole deal. No fundraising. No fee. No trick.
          </div>
        </div>
      </div>

      {/* How it works */}
      <div style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1F2937', marginBottom: 20 }}>How it works — 4 steps</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {STEPS.map(step => (
            <div key={step.n} style={{ background: '#fff', border: `1px solid ${step.color}30`, borderRadius: 14, padding: '20px 24px', display: 'flex', gap: 20, alignItems: 'flex-start' }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: step.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <span style={{ fontSize: 17, fontWeight: 800, color: '#fff' }}>{step.n}</span>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: step.color, marginBottom: 5 }}>Step {step.n}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#1F2937', marginBottom: 6 }}>{step.title}</div>
                <div style={{ fontSize: 14, color: '#6B7280', lineHeight: 1.65 }}>{step.body}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Suggested books */}
      <div style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1F2937', marginBottom: 6 }}>Good starting books</h2>
        <p style={{ fontSize: 14, color: '#9CA3AF', marginBottom: 20 }}>Any five BrantVale books count. These are a good place to start.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 12 }}>
          {BOOKS.map(b => (
            <div key={b.n} style={{ background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 12, padding: '16px 18px', display: 'flex', gap: 14, alignItems: 'center' }}>
              <span style={{ fontSize: 28 }}>{b.emoji}</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#1F2937' }}>{b.title}</div>
                <div style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 600 }}>{b.genre}</div>
              </div>
            </div>
          ))}
          <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 12, padding: '16px 18px', display: 'flex', gap: 14, alignItems: 'center' }}>
            <span style={{ fontSize: 28 }}>📚</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#065F46' }}>Any 5 books work</div>
              <div style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>Your choice</div>
            </div>
          </div>
        </div>
      </div>

      {/* Rules */}
      <div style={{ background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 16, padding: 28, marginBottom: 36 }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, color: '#1F2937', marginBottom: 16 }}>The rules</h2>
        <ul style={{ margin: 0, padding: '0 0 0 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            'You must be 8 or older. The program is built for 8-year-olds but all ages are welcome.',
            'You need five different BrantVale books — not the same book five times.',
            'Quizzes are taken honestly. No looking up answers. Five questions per book.',
            'One Blizzard per person. No limit on how many times you do the program.',
            'BrantVale covers the cost. If the reward ever changes, we will tell you.',
            'You do not need to be a BrantVale member. Any kid anywhere can earn this.',
          ].map((rule, i) => (
            <li key={i} style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.6 }}>{rule}</li>
          ))}
        </ul>
      </div>

      {/* CTA */}
      <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 28, textAlign: 'center' }}>
        <div style={{ fontSize: 24, marginBottom: 12 }}>📬</div>
        <div style={{ fontSize: 18, fontWeight: 800, color: '#1F2937', marginBottom: 8 }}>Ready to submit your quizzes?</div>
        <div style={{ fontSize: 14, color: '#6B7280', marginBottom: 20 }}>Email your five quiz passes to us. We'll send your reward.</div>
        <a
          href="mailto:hello@brantvale.com?subject=Reading Rewards — 5 Quizzes Completed"
          style={{ display: 'inline-block', background: '#D97706', color: '#fff', borderRadius: 10, padding: '13px 28px', fontWeight: 800, fontSize: 15, textDecoration: 'none' }}
        >
          Email hello@brantvale.com →
        </a>
      </div>
    </div>
  );
}
