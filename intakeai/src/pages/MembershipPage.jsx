import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';

const VIOLET = '#8b5cf6';

const PERKS = [
  { icon: '🏠', title: 'The BrantVale House', desc: 'Reading rooms where kids gather, name their group, and belong to something real. Five books. One group. Weekly sessions.' },
  { icon: '📰', title: 'BrantVale World News', desc: 'A newsroom built for the community — stories, announcements, author features, and what\'s happening in the House.' },
  { icon: '🎵', title: 'Music Room (Coming)', desc: 'Weekly group sessions, real instruments, real instruction. Members are first through the door.' },
  { icon: '🤝', title: 'Community Access', desc: 'Connect with other members, follow along with what\'s being built, and be part of it from the start.' },
];

function TeacherSignupForm({ inputClass }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [school, setSchool] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setSubmitting(true);
    try {
      await fetch('/api/teacher-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), subject: subject.trim(), school: school.trim() }),
      });
    } catch {}
    setSubmitting(false);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="flex items-center gap-3 bg-amber-900/20 border border-amber-700/30 rounded-xl px-4 py-3">
        <Check className="w-4 h-4 text-amber-300 shrink-0" />
        <p className="text-sm text-amber-200 font-semibold">You're on the list. We'll reach out when the tutoring platform opens.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <input className={inputClass} placeholder="Your name *" value={name} onChange={e => setName(e.target.value)} required />
        <input className={inputClass} type="email" placeholder="Email address *" value={email} onChange={e => setEmail(e.target.value)} required />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <input className={inputClass} placeholder="Subject(s) you teach" value={subject} onChange={e => setSubject(e.target.value)} />
        <input className={inputClass} placeholder="School or district (optional)" value={school} onChange={e => setSchool(e.target.value)} />
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-xl font-black text-sm text-white bg-amber-600 hover:bg-amber-500 transition-colors disabled:opacity-60"
      >
        {submitting ? 'Sending…' : 'I Want to Tutor Through BrantVale →'}
      </button>
    </form>
  );
}

export default function MembershipPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleJoin(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Name and email are required.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await fetch('/api/membership-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim() }),
      });
    } catch {}
    setSubmitting(false);
    setSubmitted(true);
  }

  const inputClass = 'w-full bg-gray-800 border border-white/10 text-gray-100 rounded-xl px-4 py-3 text-sm placeholder-gray-400 focus:outline-none focus:border-violet-500/60 focus:ring-1 focus:ring-violet-500/30 transition-colors';

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">

      {/* Header */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-3xl mx-auto px-5 py-3.5 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-violet-300 hover:text-white text-sm transition-colors"
          >
            <ArrowLeft size={16} />
            Back
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-5 py-14 text-center">
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: 'radial-gradient(ellipse at center top, rgba(139,92,246,0.08) 0%, transparent 60%)' }} />
        <div className="relative max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-950/80 border border-violet-800/50 text-violet-300 text-xs font-semibold tracking-wide mb-6">
            🏠 BrantVale Membership
          </div>
          <h1 className="text-4xl sm:text-5xl font-black leading-tight mb-4">
            Join the House.<br />
            <span style={{ color: VIOLET }}>Belong to Something.</span>
          </h1>
          <p className="text-gray-300 leading-relaxed mb-6">
            One membership. Access to the reading groups, the community, the rooms, and everything BrantVale is building — for your family, for your kids, for you.
          </p>
          <div className="inline-flex items-baseline gap-2 bg-gray-900 border border-violet-700/40 rounded-2xl px-8 py-5">
            <span className="text-5xl font-black text-white">$25</span>
            <span className="text-gray-400 text-sm font-semibold">/ year</span>
          </div>
        </div>
      </section>

      {/* Why this fee exists */}
      <section className="max-w-3xl mx-auto px-5 pb-14">
        <div className="bg-gray-900 border border-violet-800/40 rounded-2xl p-6 sm:p-8">
          <p className="text-xs font-bold tracking-widest text-violet-300 uppercase mb-4">Where Your $25 Goes</p>
          <h2 className="text-xl font-black text-white mb-4 leading-snug">
            This fee pays tutors.<br />So kids can get tutoring for free.
          </h2>
          <p className="text-sm text-gray-300 leading-relaxed mb-4">
            Schools have been cutting music programs, band classes, and educational support for years because of budget constraints. Those kids didn't ask for that. They just lost it.
          </p>
          <p className="text-sm text-gray-300 leading-relaxed mb-4">
            BrantVale is stepping in. That means paying real music teachers, real tutors — a session with 120 kids and one instructor costs $40 to $60 per student per hour. That's real money. The $25 membership fee is part of how that gets covered so the kids don't pay a dime for it.
          </p>
          <p className="text-sm text-gray-300 leading-relaxed mb-4">
            The fee alone doesn't cover everything — that's where sponsorships come in. Shanon goes directly to large businesses and tells them plainly: the youth need this, and it is your responsibility to help pay for it. Those sponsors pick up a significant part of the bill.
          </p>

          <div className="mt-6 grid sm:grid-cols-2 gap-4">
            <div className="bg-gray-800 border border-violet-700/20 rounded-xl p-4">
              <p className="text-sm font-black text-violet-300 mb-2">When Education Was Cut</p>
              <p className="text-xs text-gray-400 leading-relaxed">
                If a school dropped a program — music, tutoring, whatever it was — BrantVale covers it. The kids get it free. Membership fees and sponsors fund it.
              </p>
            </div>
            <div className="bg-gray-800 border border-amber-700/20 rounded-xl p-4">
              <p className="text-sm font-black text-amber-300 mb-2">When It's Still Available</p>
              <p className="text-xs text-gray-400 leading-relaxed">
                If the school still offers it, BrantVale can still provide it — as a paid service. The family pays, BrantVale gets its cut, the tutor gets paid. Everybody's in the process.
              </p>
            </div>
          </div>

          <p className="text-xs text-gray-500 leading-relaxed mt-5">
            Your $25 a year is a small part of a larger machine. It matters. No kid should miss out on music or learning because a school's budget got cut. That's the whole point.
          </p>
        </div>
      </section>

      {/* Ways to become a member */}
      <section className="max-w-3xl mx-auto px-5 pb-10">
        <h2 className="text-xs font-bold tracking-widest text-violet-300 uppercase mb-5 text-center">Two Ways In</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-gray-900 border border-violet-800/40 rounded-2xl p-6">
            <p className="text-2xl mb-3">🎟️</p>
            <p className="font-black text-white text-base mb-2">Pay the $25</p>
            <p className="text-xs text-gray-300 leading-relaxed">
              Sign up below. $25 and you're in — full access to the House, the groups, the community. Fill out your info and we'll get you set up.
            </p>
          </div>
          <div className="bg-gray-900 border border-amber-700/40 rounded-2xl p-6">
            <p className="text-2xl mb-3">🛒</p>
            <p className="font-black text-white text-base mb-2">Spend $100 in the Store</p>
            <p className="text-xs text-gray-300 leading-relaxed">
              Buy $100 worth of covers, stickers, or anything else from BrantVale and you're automatically a member. We'll need your info to get you in — email us or fill out the form below and let us know.
            </p>
          </div>
        </div>
      </section>

      {/* What you get */}
      <section className="max-w-3xl mx-auto px-5 pb-14">
        <h2 className="text-xs font-bold tracking-widest text-violet-300 uppercase mb-5 text-center">What You Get</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {PERKS.map(p => (
            <div key={p.title} className="bg-gray-900 border border-white/5 rounded-2xl p-5 flex gap-4">
              <span className="text-2xl shrink-0">{p.icon}</span>
              <div>
                <p className="font-black text-white text-sm mb-1">{p.title}</p>
                <p className="text-xs text-gray-400 leading-relaxed">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Third grade / kids */}
      <section className="max-w-3xl mx-auto px-5 pb-14">
        <div className="bg-gray-900 border border-blue-800/40 rounded-2xl p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <span className="text-3xl shrink-0">📚</span>
            <div>
              <p className="font-black text-white text-base mb-2">Kids in the Program Need to Be Members</p>
              <p className="text-sm text-gray-300 leading-relaxed mb-3">
                Every child participating in BrantVale reading groups — including third grade — needs a membership. If your kid came home and said "we need to be a member," this is what that means. $25 gets your family in.
              </p>
              <p className="text-sm text-gray-300 leading-relaxed">
                If you can't afford it, don't let that stop you. Read the section below — no child is getting left out.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Can't afford it */}
      <section className="max-w-3xl mx-auto px-5 pb-14">
        <div className="bg-gray-900 border border-emerald-800/40 rounded-2xl p-6 sm:p-8">
          <p className="font-black text-white text-base mb-3">Can't Afford It Right Now?</p>
          <p className="text-sm text-gray-300 leading-relaxed mb-3">
            No kid is getting left out of this because of money. That's not happening. But Shanon needs to know — reach out directly by email, phone, or mail and show him where you're at. He's not trying to make it hard. He just needs to account for it. If you can show you can't afford it, he'll cover it.
          </p>
          <p className="text-sm text-gray-300 leading-relaxed mb-5">
            That goes for adults too. If the $25 is a real obstacle right now, reach out. There's some friction before it's free — that's on purpose — but the door is never locked.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href="tel:+15126768893"
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white border border-emerald-700/50 bg-emerald-900/20 hover:bg-emerald-900/40 transition-colors"
            >
              📞 Call or Text — (512) 676-8893
            </a>
            <a
              href="mailto:hello@brantvale.com"
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white border border-emerald-700/50 bg-emerald-900/20 hover:bg-emerald-900/40 transition-colors"
            >
              ✉️ hello@brantvale.com
            </a>
          </div>
          <p className="text-xs text-gray-500 mt-4 leading-relaxed">
            Mailing address available on request. Email or call is fastest.
          </p>
        </div>
      </section>

      {/* Teacher / Tutor section */}
      <section className="max-w-3xl mx-auto px-5 pb-14">
        <div className="bg-gray-900 border border-amber-700/40 rounded-2xl overflow-hidden">
          <div className="p-6 sm:p-8">
            <div className="flex items-start gap-4 mb-5">
              <span className="text-3xl shrink-0">🍎</span>
              <div>
                <p className="font-black text-white text-base mb-1">Are You a Teacher?</p>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Teachers are underpaid. The world has it wrong and that's not changing fast enough. BrantVale can't fix the whole system — but it can put real extra money in your pocket if you want it.
                </p>
              </div>
            </div>

            <p className="text-sm text-gray-300 leading-relaxed mb-4">
              BrantVale's first target is third grade — 8-year-olds. When we approach a school or district, we ask them to push this program to their teachers. The school distributes it. That means if your school is in the program, your administration will let you know — and when they do, this is what they're pointing you toward.
            </p>
            <p className="text-sm text-gray-300 leading-relaxed mb-4">
              Third grade is where we start. The goal is to reach every grade eventually, but right now it's the 8-year-olds. If you teach any grade and you want to tutor through BrantVale, sign up now — when your school comes on board, you'll already be there.
            </p>

            <div className="bg-gray-800 border border-amber-700/20 rounded-xl p-4 mb-5">
              <p className="text-xs font-black text-amber-300 uppercase tracking-widest mb-3">What It Looks Like</p>
              <div className="space-y-2 text-xs text-gray-300">
                <p>→ You tutor at $50/hr. A 30-minute session pays you $25.</p>
                <p>→ Do two sessions a night, five nights a week — that's around $250 extra a week.</p>
                <p>→ Your schedule. Your subject. Pick up as many or as few as you want.</p>
                <p>→ Membership is $25/year. That's it. The rest is yours.</p>
              </div>
            </div>

            <p className="text-sm text-gray-300 leading-relaxed mb-5">
              The tutoring marketplace isn't fully built yet — but it's coming, and when it does, the teachers who signed up first will be first through the door. If this is something you'd want to do, put your name in now. No commitment, just interest.
            </p>

            <TeacherSignupForm inputClass="w-full bg-gray-800 border border-white/10 text-gray-100 rounded-xl px-4 py-3 text-sm placeholder-gray-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 transition-colors" />
          </div>
        </div>
      </section>

      {/* Sign-up form */}
      <section className="max-w-xl mx-auto px-5 pb-24">
        <div className="bg-gray-900 border border-white/5 rounded-2xl p-6 sm:p-8">
          {submitted ? (
            <div className="text-center py-6">
              <div className="w-14 h-14 rounded-full bg-violet-900/60 border border-violet-700/40 flex items-center justify-center mx-auto mb-4">
                <Check className="w-7 h-7 text-violet-300" />
              </div>
              <p className="font-black text-white text-lg mb-2">You're on the list.</p>
              <p className="text-sm text-gray-300 leading-relaxed">
                We've got your info. Someone from BrantVale will reach out to get you set up. Welcome to the House.
              </p>
            </div>
          ) : (
            <>
              <h2 className="text-base font-black text-white uppercase tracking-wide mb-1" style={{ color: VIOLET }}>
                Join BrantVale
              </h2>
              <p className="text-sm text-gray-300 mb-6">
                Fill this out and we'll reach out to complete your membership. $25 per year.
              </p>
              <form onSubmit={handleJoin} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Your Name</label>
                  <input
                    className={inputClass}
                    placeholder="Your full name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Email Address</label>
                  <input
                    className={inputClass}
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Phone (optional but helpful)</label>
                  <input
                    className={inputClass}
                    type="tel"
                    placeholder="(512) 000-0000"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                  />
                </div>
                {error && <p className="text-red-400 text-xs">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-xl font-black text-sm text-white transition-opacity disabled:opacity-60"
                  style={{ background: VIOLET }}
                >
                  {submitting ? 'Sending…' : 'Request Membership →'}
                </button>
                <p className="text-xs text-gray-500 text-center">
                  We'll follow up with payment instructions. No card stored here.
                </p>
              </form>
            </>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6">
        <div className="max-w-3xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-bold text-white text-sm">BrantVale</span>
          <p className="text-xs text-gray-500">© {new Date().getFullYear()} BrantVale. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-gray-400">
            <a href="tel:+15126768893" className="hover:text-white transition-colors">(512) 676-8893</a>
            <a href="mailto:hello@brantvale.com" className="hover:text-white transition-colors">hello@brantvale.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
