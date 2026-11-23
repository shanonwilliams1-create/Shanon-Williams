import { useEffect } from 'react';

// Privacy policy for the Brantvale Jax apps (Android phone/tablet, Windows
// family computer) and the family sign-up page. Matches the in-app agreement
// (jax-app/consent/consent-v2.json). Plain words on purpose. Have an attorney
// review before selling any data.
const UPDATED = 'November 23, 2026';
const c = { bg: '#ffffff', text: '#0f172a', muted: '#475569', line: '#e2e8f0', accent: '#1d4ed8' };
const s = {
  page: { minHeight: '100vh', background: c.bg, color: c.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", padding: '32px 18px 60px' },
  wrap: { maxWidth: 760, margin: '0 auto' },
  h1: { fontSize: 32, margin: '0 0 6px' },
  h2: { fontSize: 21, margin: '28px 0 8px', borderTop: `1px solid ${c.line}`, paddingTop: 18 },
  p: { fontSize: 17, lineHeight: 1.65, margin: '0 0 10px' },
  li: { fontSize: 17, lineHeight: 1.6, margin: '0 0 6px' },
};
const P = ({ children }) => <p style={s.p}>{children}</p>;
const L = ({ items }) => <ul style={{ paddingLeft: 22, margin: '0 0 10px' }}>{items.map((t, i) => <li key={i} style={s.li}>{t}</li>)}</ul>;

export default function JaxPrivacyPage() {
  useEffect(() => { document.title = 'Privacy Policy — Brantvale Jax'; }, []);
  return (
    <div style={s.page}><div style={s.wrap}>
      <h1 style={s.h1}>Brantvale Jax Privacy Policy</h1>
      <p style={{ ...s.p, color: c.muted }}>Last updated: {UPDATED}</p>
      <P>This policy covers the Brantvale Jax app for Android phones and tablets, the Jax app for Windows family computers, and the Jax family sign-up page. Brantvale ("we," "us") runs Jax. Jax is for adults 18 and older.</P>
      <P><b>The short version:</b> Jax collects data about your daily life only after you agree, in plain words. We sell sets of that data to companies and researchers, never with your name unless you choose to put it on your data, and you get half of what it earns after costs. You choose what is collected, and you can pause, stop or quit any time.</P>

      <h2 style={s.h2}>1. What we collect</h2>
      <P><b>Always, once you agree</b> (phone or tablet): when your screen turns on and off, when it locks and unlocks, which apps you open and for how long (only the app's name), and your device model and Android version. On a Windows family computer: which program is in front and for how long (only its name), whether someone is at the keyboard, and when the computer starts, sleeps and wakes.</P>
      <P><b>Only if you turn it on, one at a time:</b></P>
      <L items={[
        'Location, steps and motion',
        'Sound or video recordings you start yourself, and sleep sounds at night',
        'Heart rate, sleep and steps from a watch or band (through Android Health Connect)',
        'Your drives',
        'Photos and videos you pick to share',
        'Your answers to short questions (you can skip any)',
        'Health information: medicines, doctor visits, and photos of visit summaries or pill bottle labels (only with the Health topic turned on)',
        'Other sensitive topics you turn on (for example religion or politics)',
        'On a family computer: short sound and video clips of the room, with a red sign and a Stop button on screen every time it records',
      ]} />
      <P><b>About you:</b> if you fill in "About me": your name, phone number, email, mailing address, birth date, and how you want to be paid (Venmo or PayPal). If you join a family: the name you give and, for a child, the parent's information we need to check they are the parent.</P>
      <P><b>Ideas and problems</b> you send us through the app.</P>
      <P><b>We never collect:</b> your messages, emails, calls or contacts; passwords or what you type; what is on your screen; what you do inside other apps; or the websites you visit. We never look through your photo gallery; we only receive photos you pick.</P>

      <h2 style={s.h2}>2. How we use it</h2>
      <L items={[
        'To build data sets and sell them to companies and researchers (for example to train AI or for health research)',
        'To pay you your share, and to reach you about your account',
        'To ask you short questions about your own data',
        'To check every recording with AI first (see section 4)',
        'To keep Jax safe and working, and to improve it using your ideas and problem reports',
      ]} />

      <h2 style={s.h2}>3. Selling data, and what is never sold</h2>
      <P>Yes, we sell data. When a set sells, the costs of running Jax are paid first, and half of what is left goes to the people in the set, split by how much of the set is theirs. Dollar amounts shown in the app are estimates until real sales happen.</P>
      <L items={[
        'Buyers never get your phone number, email, mailing address or payment details. They know you by a code, not your name, unless you turn on "Put my name on my data" in About me.',
        'Your age range (like 35 to 44) and your state may go into a set, along with your other data.',
        'We never sell location data alone, and we never sell sets of just location data. Where a photo or video was taken is kept locked and is not sold with it.',
        'Before any health, religion, politics or other sensitive data is sold, Jax asks you first, every time. If you say no, only your part is left out.',
        'A clip of a child being hurt is never sold.',
        'Pill bottle label photos are only kept after names, addresses, phone numbers and prescription numbers are blacked out.',
      ]} />
      <P>No data is sold until Brantvale's sales are unlocked after a legal review.</P>

      <h2 style={s.h2}>4. Recordings, visitors and children</h2>
      <P>An AI checks every recording first. It deletes anything with nudity or personal papers like IDs or bank cards, and it holds anything with someone who hasn't signed up. Nobody at Brantvale watches or listens to your recordings, with one exception: if our safety system flags a clip that may show someone, especially a child, being seriously hurt, one person at Brantvale reviews that clip and the few minutes before and after it, to decide whether it must be reported as the law requires.</P>
      <P><b>Visitors:</b> a clip with someone who hasn't signed up is held for 7 days and not used. If they join, it's kept; if not, they are blacked out and the sound is removed.</P>
      <P><b>Children:</b> Jax is for adults. Children are never kept in recordings unless a parent signs them up and Brantvale checks that they are the parent; until then, any clip with a child is held and then blacked out or deleted. Jax never asks children questions. A child's share of any sale goes into an account in the child's own name.</P>

      <h2 style={s.h2}>5. Who else handles your data</h2>
      <P>We use a few service providers to run Jax. They only process data for us and may not sell it or use it for their own purposes:</P>
      <L items={[
        'Railway: hosts our servers and database',
        'Anthropic (Claude): the AI that checks recordings, reads labels you photograph, and asks questions about your data',
        'Deepgram: turns speech in recordings into text for those checks',
        'Expo: delivers app updates',
        'Buyers of data sets, as described in section 3',
        'Authorities, only when the law requires it',
      ]} />

      <h2 style={s.h2}>6. How we protect it</h2>
      <P>Everything is stored locked (encrypted), including recordings, answers, health information, contact information and where photos were taken. Each device has its own secret key. Every time health or contact information is read, it is logged. We test our own security every night by attacking a copy of our system.</P>

      <h2 style={s.h2}>7. Your choices</h2>
      <L items={[
        'Pause or stop Jax any time with the big buttons when you open it',
        'Turn each kind of data on or off',
        'Change or delete any medicine, health note or About me information',
        'Withdraw completely: this stops everything on that device and deletes anything not yet sent',
        'Ask us for a copy of your data, or to delete it, by emailing us',
      ]} />
      <P>Data that was already sold stays with that buyer under their contract, and you still get your share of that sale.</P>

      <h2 style={s.h2}>8. How long we keep it</h2>
      <P>We keep your data while you take part. If you withdraw or ask us to delete it, we delete what we hold, except records we must keep by law (such as payment records) and data already sold.</P>

      <h2 style={s.h2}>9. Changes</h2>
      <P>If we change what Jax collects or how it's used, the app shows you the new agreement and asks you to agree again before anything new is collected.</P>

      <h2 style={s.h2}>10. Contact us</h2>
      <P>Questions, a copy of your data, or deletion: <a href="mailto:hello@brantvale.com" style={{ color: c.accent }}>hello@brantvale.com</a>. Or tap <b>Ideas &amp; problems</b> in the app.</P>
    </div></div>
  );
}
