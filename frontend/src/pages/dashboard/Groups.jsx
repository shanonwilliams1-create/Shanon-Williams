/**
 * Groups — BrantVale reading groups and community rooms
 */
import React, { useState, useEffect } from 'react';
import { Users, Video, Calendar, ChevronDown, ChevronUp, CheckCircle, X } from 'lucide-react';
import { groupsAPI } from '../../services/api';

const CATEGORY_LABELS = {
  reading: { label: 'Reading Group', color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
  youth: { label: 'Young Readers', color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  author: { label: 'Authors', color: '#8B5CF6', bg: 'rgba(139,92,246,0.1)' },
  vip: { label: 'Red Letter VIP', color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  world: { label: 'World News', color: '#06B6D4', bg: 'rgba(6,182,212,0.1)' },
  partner: { label: 'Partner & Sponsor', color: '#EC4899', bg: 'rgba(236,72,153,0.1)' },
  tutor: { label: 'Tutor Room', color: '#F97316', bg: 'rgba(249,115,22,0.1)' },
  music: { label: 'Music Room', color: '#A855F7', bg: 'rgba(168,85,247,0.1)' },
  genre: { label: 'Music Genre', color: '#E11D48', bg: 'rgba(225,29,72,0.1)' },
};

function CategoryBadge({ category }) {
  const c = CATEGORY_LABELS[category] || { label: category, color: '#6B7280', bg: 'rgba(107,114,128,0.1)' };
  return (
    <span style={{
      background: c.bg, color: c.color, border: `1px solid ${c.color}40`,
      borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700, letterSpacing: 0.5,
    }}>
      {c.label}
    </span>
  );
}

const inp = { width: '100%', border: '1px solid #D1D5DB', borderRadius: 8, padding: '9px 12px', fontSize: 14, boxSizing: 'border-box' };
const lbl = { display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 };
const row = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 };

function Field({ label, children }) {
  return <div style={{ marginBottom: 14 }}><label style={lbl}>{label}</label>{children}</div>;
}

function SignupModal({ group, onClose }) {
  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '', phone: '',
    relationship: 'parent', child_name: '', child_grade: '', school_name: '',
  });
  const [status, setStatus] = useState('idle');
  const [result, setResult] = useState(null);
  const isYouth = ['youth', 'tutor', 'music'].includes(group.category);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('loading');
    try {
      const res = await groupsAPI.signup(group.id, form);
      setResult(res.data);
      setStatus('success');
    } catch (err) {
      setStatus('error');
      setResult({ message: err.response?.data?.detail || 'Something went wrong. Try again.' });
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, overflowY: 'auto' }}>
      <div style={{ background: '#fff', borderRadius: 20, padding: 32, maxWidth: 500, width: '100%', boxShadow: '0 24px 64px rgba(0,0,0,0.35)', position: 'relative', margin: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
          <X size={20} />
        </button>

        {status === 'success' ? (
          <div style={{ textAlign: 'center' }}>
            <CheckCircle size={52} style={{ color: '#10B981', margin: '0 auto 16px' }} />
            <h3 style={{ fontSize: 22, fontWeight: 800, marginBottom: 10, color: '#1F2937' }}>You're in!</h3>
            <p style={{ color: '#6B7280', fontSize: 15, marginBottom: 20, lineHeight: 1.6 }}>{result?.message}</p>
            {result?.zoom_url && (
              <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 12, padding: 18, marginBottom: 20 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#059669', marginBottom: 6, letterSpacing: 1 }}>NEXT MEETING</div>
                <div style={{ fontSize: 14, color: '#1F2937', marginBottom: 10 }}>{result.meeting_schedule}</div>
                <a href={result.zoom_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#059669', color: '#fff', borderRadius: 8, padding: '9px 18px', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
                  <Video size={14} /> Join Meeting
                </a>
              </div>
            )}
            <button onClick={onClose} style={{ background: '#6366F1', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 28px', fontWeight: 700, cursor: 'pointer', fontSize: 15 }}>
              Done
            </button>
          </div>
        ) : (
          <>
            <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 4, color: '#1F2937' }}>Join {group.name}</h3>
            <p style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 24 }}>{group.meeting_schedule} · {group.age_range}</p>

            <form onSubmit={handleSubmit}>
              {/* Who is signing up */}
              <Field label="I am a">
                <select value={form.relationship} onChange={set('relationship')} style={inp}>
                  <option value="parent">Parent / Guardian</option>
                  <option value="teacher">Teacher / Educator</option>
                  <option value="student">Student</option>
                  <option value="community">Community Member</option>
                </select>
              </Field>

              <div style={row}>
                <div><label style={lbl}>First Name</label><input required value={form.first_name} onChange={set('first_name')} placeholder="First" style={inp} /></div>
                <div><label style={lbl}>Last Name</label><input required value={form.last_name} onChange={set('last_name')} placeholder="Last" style={inp} /></div>
              </div>

              <div style={row}>
                <div><label style={lbl}>Email Address</label><input required type="email" value={form.email} onChange={set('email')} placeholder="your@email.com" style={inp} /></div>
                <div><label style={lbl}>Phone Number</label><input type="tel" value={form.phone} onChange={set('phone')} placeholder="(555) 000-0000" style={inp} /></div>
              </div>

              {/* Child info — show for parent/teacher and youth rooms */}
              {(form.relationship === 'parent' || form.relationship === 'teacher' || isYouth) && (
                <>
                  <div style={{ borderTop: '1px solid #F3F4F6', margin: '8px 0 16px', paddingTop: 16 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', letterSpacing: 1, marginBottom: 14 }}>CHILD / STUDENT INFO (optional)</div>
                    <div style={row}>
                      <div><label style={lbl}>Child's Name</label><input value={form.child_name} onChange={set('child_name')} placeholder="First name" style={inp} /></div>
                      <div><label style={lbl}>Grade</label>
                        <select value={form.child_grade} onChange={set('child_grade')} style={inp}>
                          <option value="">Select grade</option>
                          <option value="K">Kindergarten</option>
                          <option value="1">1st Grade</option>
                          <option value="2">2nd Grade</option>
                          <option value="3">3rd Grade</option>
                          <option value="4">4th Grade</option>
                          <option value="5">5th Grade</option>
                          <option value="6+">6th Grade +</option>
                        </select>
                      </div>
                    </div>
                    <Field label="School Name">
                      <input value={form.school_name} onChange={set('school_name')} placeholder="Name of their school" style={inp} />
                    </Field>
                  </div>
                </>
              )}

              {status === 'error' && (
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: 12, fontSize: 14, color: '#DC2626', marginBottom: 14 }}>
                  {result?.message}
                </div>
              )}

              <button type="submit" disabled={status === 'loading'} style={{ width: '100%', background: '#6366F1', color: '#fff', border: 'none', borderRadius: 10, padding: '13px', fontWeight: 800, fontSize: 15, cursor: 'pointer', marginTop: 4 }}>
                {status === 'loading' ? 'Signing you up...' : 'Sign Me Up →'}
              </button>
              <p style={{ fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 10 }}>
                We'll send your Zoom link and meeting details to the email above.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function GroupCard({ group }) {
  const [expanded, setExpanded] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const isFull = group.max_members && group.member_count >= group.max_members;
  const fillPct = group.max_members ? Math.round((group.member_count / group.max_members) * 100) : null;

  return (
    <>
      {showSignup && <SignupModal group={group} onClose={() => setShowSignup(false)} />}
      <div style={{
        background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16,
        overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
        transition: 'box-shadow 0.2s',
      }}>
        {/* Top accent bar per category */}
        <div style={{
          height: 4,
          background: CATEGORY_LABELS[group.category]?.color || '#6366F1',
        }} />

        <div style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                {group.is_featured && (
                  <span style={{ background: '#FEF3C7', color: '#D97706', border: '1px solid #FDE68A', borderRadius: 20, padding: '2px 8px', fontSize: 10, fontWeight: 700 }}>
                    FEATURED
                  </span>
                )}
                <CategoryBadge category={group.category} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: '#1F2937', margin: 0 }}>{group.name}</h3>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#6366F1' }}>{group.member_count}</div>
              <div style={{ fontSize: 11, color: '#9CA3AF' }}>members</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#6B7280' }}>
              <Users size={13} /> {group.age_range}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#6B7280' }}>
              <Calendar size={13} /> {group.meeting_schedule}
            </div>
          </div>

          {/* Capacity bar */}
          {fillPct !== null && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ height: 4, background: '#F3F4F6', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${fillPct}%`, background: fillPct >= 90 ? '#EF4444' : '#10B981', borderRadius: 2 }} />
              </div>
              <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>
                {group.max_members - group.member_count > 0 ? `${group.max_members - group.member_count} spots remaining` : 'Full — join waitlist'}
              </div>
            </div>
          )}

          {expanded && (
            <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.65, marginBottom: 20 }}>
              {group.description}
            </p>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={() => setExpanded(e => !e)}
              style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: '1px solid #E5E7EB', borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 600, color: '#6B7280', cursor: 'pointer' }}
            >
              {expanded ? <><ChevronUp size={13} /> Less</> : <><ChevronDown size={13} /> About this room</>}
            </button>

            {group.zoom_url && (
              <a href={group.zoom_url} target="_blank" rel="noopener noreferrer" style={{
                display: 'flex', alignItems: 'center', gap: 4, background: '#EFF6FF', color: '#2563EB',
                border: '1px solid #BFDBFE', borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 600, textDecoration: 'none',
              }}>
                <Video size={13} /> Join Meeting
              </a>
            )}

            <button
              onClick={() => !isFull && setShowSignup(true)}
              disabled={isFull}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                background: isFull ? '#F3F4F6' : '#6366F1',
                color: isFull ? '#9CA3AF' : '#fff',
                border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 700, cursor: isFull ? 'not-allowed' : 'pointer',
                marginLeft: 'auto',
              }}
            >
              {isFull ? 'Full' : 'Sign Up →'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function HowItWorks() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ background: 'linear-gradient(135deg,#EEF2FF,#F0FDF4)', border: '1px solid #C7D2FE', borderRadius: 16, marginBottom: 32, overflow: 'hidden' }}>
      <button onClick={() => setOpen(o => !o)} style={{
        width: '100%', background: 'none', border: 'none', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '20px 24px', textAlign: 'left',
      }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, color: '#6366F1', textTransform: 'uppercase', marginBottom: 4 }}>The BrantVale Reading Program</div>
          <div style={{ fontSize: 17, fontWeight: 800, color: '#1F2937' }}>How Groups Work + Reading Rewards</div>
        </div>
        <span style={{ fontSize: 20, color: '#6366F1', fontWeight: 700 }}>{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div style={{ padding: '0 24px 24px', borderTop: '1px solid #C7D2FE' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 16, marginTop: 20 }}>
            {[
              {
                icon: '📚',
                title: 'Get Five People Together',
                body: 'Start or join a group of five or more. Any interest works — books, music, cooking, science. BrantVale gives it a home and a reason to show up. The incentive kicks in when the group is real.',
              },
              {
                icon: '🍦',
                title: 'Read 5 Books, Earn a Blizzard',
                body: 'BrantVale and Dairy Queen: read five books and earn a free Blizzard. That\'s the deal. No tricks. Kids read, they prove it, they eat ice cream. The school pitch is the easiest sell there is.',
              },
              {
                icon: '🏆',
                title: 'Group Milestones = Group Rewards',
                body: 'When your group hits size milestones — 10, 25, 50, 80 members — the whole group unlocks something. Products, experiences, access. Sourced from sponsors who want to reach the people in your room.',
              },
              {
                icon: '👑',
                title: 'Group Admin Role',
                body: 'Every group has an admin — the person who shows up, runs the Zoom, and grows the room. Admins earn recognition. When you hit 80 members you will want to post about it. That\'s the point.',
              },
              {
                icon: '🎟️',
                title: 'The Draw — Pool One',
                body: 'One dollar buys a ticket. Your name goes in. At world scale that pool is enormous and even a fraction of it changes whoever gets pulled. No story required. You entered, you got lucky — that\'s legitimate.',
              },
              {
                icon: '🤝',
                title: 'The Nomination — Pool Two',
                body: 'You cannot enter yourself. Somebody who saw you has to put your name in and say what you did and why. The firefighter who went back in. The neighbor who fed people on nothing. Those people are invisible to every system that exists. This pool is for them.',
              },
            ].map(({ icon, title, body }) => (
              <div key={title} style={{ background: '#fff', borderRadius: 12, padding: 18, border: '1px solid #E5E7EB' }}>
                <div style={{ fontSize: 24, marginBottom: 10 }}>{icon}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#1F2937', marginBottom: 6 }}>{title}</div>
                <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.6 }}>{body}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 20, padding: 16, background: 'rgba(99,102,241,0.06)', borderRadius: 12, border: '1px solid rgba(99,102,241,0.15)' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#4F46E5', marginBottom: 4 }}>Every Lane Has a Prize</div>
            <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.65 }}>
              Reward lanes: books read (volume) · consistency (showing up every week) · growth (reading level improvement) · above-grade achievement · group contribution. No single lane dominates. The kid who reads slowly but shows up every week without fail is not losing to the kid who reads fast.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');

  useEffect(() => {
    groupsAPI.list().then(res => {
      setGroups(res.data.groups || []);
    }).catch(() => setGroups([])).finally(() => setLoading(false));
  }, []);

  const categories = ['all', ...Object.keys(CATEGORY_LABELS)];
  const filtered = activeCategory === 'all' ? groups : groups.filter(g => g.category === activeCategory);
  const featured = groups.filter(g => g.is_featured);

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, color: '#6366F1', textTransform: 'uppercase', marginBottom: 8 }}>
          BrantVale Community
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1F2937', marginBottom: 10 }}>The BrantVale House</h1>
        <p style={{ fontSize: 16, color: '#6B7280', maxWidth: 580 }}>
          Every room is a community. Find yours, sign up, and get the Zoom link for your first meeting. Everyone is welcome.
        </p>
      </div>
      <HowItWorks />

      {/* Stats strip */}
      <div style={{ display: 'flex', gap: 24, marginBottom: 32, flexWrap: 'wrap' }}>
        {[
          { label: 'Active Rooms', value: groups.length },
          { label: 'Total Members', value: groups.reduce((s, g) => s + g.member_count, 0) },
          { label: 'Live This Week', value: groups.filter(g => g.zoom_url).length },
        ].map(({ label, value }) => (
          <div key={label} style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12, padding: '16px 24px', textAlign: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#6366F1' }}>{value}</div>
            <div style={{ fontSize: 12, color: '#9CA3AF', fontWeight: 600 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Featured */}
      {featured.length > 0 && activeCategory === 'all' && (
        <div style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#1F2937', marginBottom: 16 }}>Featured Rooms</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 16 }}>
            {featured.map(g => <GroupCard key={g.id} group={g} />)}
          </div>
        </div>
      )}

      {/* Filter tabs */}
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
            {cat === 'all' ? 'All Rooms' : CATEGORY_LABELS[cat]?.label || cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF' }}>Loading rooms...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 16 }}>
          {filtered.map(g => <GroupCard key={g.id} group={g} />)}
        </div>
      )}
    </div>
  );
}
