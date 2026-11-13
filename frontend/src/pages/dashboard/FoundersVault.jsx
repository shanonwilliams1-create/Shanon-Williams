import React, { useState } from 'react';
import {
  Shield, ChevronDown, ChevronUp, Clock, CheckCircle,
  Lightbulb, Zap, Lock
} from 'lucide-react';

const STATUS = {
  active:  { label: 'Active',   color: '#3B82F6', bg: 'rgba(59,130,246,0.12)' },
  queued:  { label: 'Queued',   color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  done:    { label: 'Done',     color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  idea:    { label: 'Idea',     color: '#94A3B8', bg: 'rgba(148,163,184,0.08)' },
};

const VAULT = [
  {
    section: '48-Month Master Plan',
    icon: '🗺️',
    items: [
      {
        title: 'Year 1 — Build the Community',
        status: 'active',
        body: 'Get the reading community running. 10+ school partnerships signed. Groups live and active. World News publishing weekly. Reading Rewards pilot with Dairy Queen. Book Trailers service launched. First 500 platform members.',
      },
      {
        title: 'Year 2 — Expand the Rooms',
        status: 'queued',
        body: 'Scale to 50 school partnerships. Launch Music Room, Latin Room, Poetry Room, Sign Language Room with paid instructors. Begin senior care pilot. Skills marketplace beta. First government contract submitted.',
      },
      {
        title: 'Year 3 — National Scale',
        status: 'queued',
        body: '200+ schools. Full skills marketplace live. University partnerships signed. Begin acquisition strategy — identify and approach first target. Military program (E4 and below) fully operational. AI sandbox in beta.',
      },
      {
        title: 'Year 4 — BrantVale as a National Brand',
        status: 'idea',
        body: 'Government contracts for literacy programs. Streaming deal for the BrantVale Series. World Gift Competition first annual launch. Acquisition of first complementary business closed. BrantVale recognized by name in national education conversation.',
      },
    ],
  },
  {
    section: 'Programs in Development',
    icon: '🏗️',
    items: [
      {
        title: 'E4 and Below Military Program',
        status: 'queued',
        body: 'Free full access for any active-duty service member at E4 rank or below, plus their family. E4 is the enlisted rank where service is real and pay is tight — these are 20-year-olds serving the country. BrantVale reading program, the House, all rooms. Free. No application, no income verification. Show your military ID.',
      },
      {
        title: 'BrantVale Travel — Trip Financing',
        status: 'idea',
        body: 'Help families who cannot afford travel see the country. Partner with hotel chains and airlines for group rates. Members in good standing can apply for a travel grant — structured as a micro-loan with community backing, not charity. The goal: get families to places they have only ever seen in books. The Dairy Queen program builds the pipeline. The families who complete it are the first cohort.',
      },
      {
        title: 'Senior Care Initiative',
        status: 'queued',
        body: 'Bring the BrantVale reading program to assisted living facilities. Pair seniors with young readers across the country as pen pals — one kid reads a book, one senior responds. Joint reading challenges. Monthly video calls between groups. The goal is connection, not charity. Kids write letters that matter. Seniors respond to someone who needs to hear from them.',
      },
      {
        title: 'Legal Help Room / Jailhouse Lawyers',
        status: 'idea',
        body: 'A resource room for people navigating the legal system without representation. BrantVale is not a law firm. It is a knowledge hub. Forms, rights information, connections to legal aid, and community knowledge from people who have been through the system. The people who need this room most cannot afford to pay someone. This room is free.',
      },
      {
        title: 'Science Groups — The Clay Problems',
        status: 'idea',
        body: 'Seven unsolved math problems. Seven $1M prizes. P vs NP, the Riemann Hypothesis, the Birch and Swinnerton-Dyer Conjecture, and four others. BrantVale will partner with math educators and working mathematicians to bring these problems to the community in accessible form. Not to solve them. To make a generation of kids aware that the hardest problems in the world are still open and waiting for someone. Add Physics Room, Biology Room, Math Lab to the House.',
      },
      {
        title: 'World Gift Competition',
        status: 'idea',
        body: 'An annual BrantVale competition where community members nominate the most meaningful gift given to someone outside their immediate circle. No money required — it can be a book, a letter, a hour of tutoring, a meal for a stranger. The winner gets national recognition and a BrantVale grant. The competition runs every year. It is designed to make generosity public and competitive in the best way.',
      },
    ],
  },
  {
    section: 'Technology Vision',
    icon: '⚙️',
    items: [
      {
        title: 'The Interest Graph',
        status: 'queued',
        body: 'A technology layer built into the platform that maps what each community member cares about and connects them to the right groups, content, and people. Not an algorithm that serves ads. A system that surfaces value. The more you participate, the more accurately it understands what you are looking for. Opt-in, transparent, member-controlled.',
      },
      {
        title: 'AI Sandbox',
        status: 'queued',
        body: 'An educational sandbox where BrantVale community members can watch AI reasoning in real time. Not ChatGPT with a wrapper. A transparent view of how AI actually thinks — built to demystify the technology for kids and adults who have only seen the output, never the process. Part of the Science and Math rooms.',
      },
      {
        title: 'Messaging Layer',
        status: 'queued',
        body: 'Private and group messaging built directly into the BrantVale platform. No third-party app required. Members communicate within the House, within rooms, and directly — with moderation built in. Groups get a channel. Rooms get a channel. The whole House gets a main channel. Direct messages are opt-in.',
      },
      {
        title: 'The Wall',
        status: 'idea',
        body: 'A community contribution dataset. Members post ideas, goals, and wins to The Wall. Over time it becomes a dataset that shows the real shape of what this community wants — usable for research, partnerships, and platform development. The Wall is public within the community. Everything posted is attributed. It is a record of what this community built, in real time.',
      },
    ],
  },
  {
    section: 'Market Expansion',
    icon: '🌐',
    items: [
      {
        title: 'Hollywood / Streaming',
        status: 'idea',
        body: 'Adapt the BrantVale Series into animated shorts or a streaming show. The books are written. The characters exist. The audience is being built now. This is the content deal that happens after the community is real — not before. When a streaming partner comes to us because they can see the audience, the deal is different than if we go to them asking for a favor.',
      },
      {
        title: 'University Partnerships',
        status: 'queued',
        body: 'Partner with universities for college-level reading programs and alumni-community connections. Education school students learn to teach reading using BrantVale as curriculum. Alumni networks become mentors for young readers. Universities get research access to the community as a dataset. BrantVale gets institutional credibility and reach.',
      },
      {
        title: 'Church Partnerships',
        status: 'queued',
        body: 'Bring BrantVale into faith communities as a family literacy program. Churches already have the infrastructure: regular gatherings, trusted leadership, community accountability. BrantVale provides the content and the structure. The church provides the room and the people. No theological alignment required — this is about reading.',
      },
      {
        title: 'The Author Package',
        status: 'active',
        body: 'A complete brand development package for independent authors: cover design, formatting, video trailer, social media kit. BrantVale built this for its own books first, then made it available to others. This is how the revenue arm started. Currently live under Book Covers & More. Expand to include ghostwriting, developmental editing, and author coaching.',
      },
    ],
  },
  {
    section: 'Business Architecture',
    icon: '🏛️',
    items: [
      {
        title: 'The Two Pools: Draw and Nomination',
        status: 'idea',
        body: 'NOT LIVE YET — introduce after sponsors and community scale are established.\n\nPool One — The Draw: one dollar buys a ticket. Your name goes in. At world scale that pool is enormous and even a fraction of it changes whoever gets pulled. No story required. You entered, you got lucky. That is legitimate.\n\nPool Two — The Nomination: you cannot enter yourself. Somebody who saw you has to put your name in and say what you did and why. The firefighter who went back in. The neighbor who fed people on nothing. Those people are invisible to every system that exists. This pool is for them.\n\nThis becomes the introduction moment: "Here is a big change for one person\'s life." Needs sponsors first. Needs the community already moving. Launch Year 2 or 3 at earliest.',
      },
      {
        title: 'Acquisition Strategy',
        status: 'queued',
        body: 'Once BrantVale reaches sustainable revenue, begin identifying small complementary businesses to acquire. Children\'s bookstores. Tutoring centers. Independent publishers. Small curriculum companies. Acquire for cash flow and community integration — not for growth theater. Each acquisition should bring something the platform needs and something the platform can give back.',
      },
      {
        title: 'Skills Marketplace',
        status: 'queued',
        body: 'A marketplace inside the BrantVale platform where community members offer services — tutoring, music lessons, writing coaching, design, coding. BrantVale takes a small platform fee. Members earn. The community grows economically as well as socially. Priority access for E4 military members and senior program participants to both offer and receive services.',
      },
      {
        title: 'Government Savings Pitch',
        status: 'queued',
        body: 'The economic argument for government literacy investment. A child who cannot read by third grade costs the system an estimated $300,000+ over their lifetime in remediation, reduced earnings tax base, increased public assistance, and criminal justice costs. BrantVale\'s program costs a fraction of that per student, delivered at scale. Build this into a formal deck for state education departments, federal literacy programs, and foundation grant applications.',
      },
    ],
  },
  {
    section: 'Origin & Foundation',
    icon: '🌱',
    items: [
      {
        title: 'Where It Started — Burnet and Elberton',
        status: 'done',
        body: 'BrantVale started in Burnet, Texas. It has roots in Elberton, Georgia. Two cities. Two completely different economies and cultures. The idea was born watching what happens to communities when no one invests in them — and deciding to be the person who does. The name BrantVale comes from this. It is not a made-up brand word. It is a place.',
      },
      {
        title: 'The Two-Paper Handoff',
        status: 'done',
        body: 'The moment the concept clicked: a two-page document handed from one person to another that contained the entire original vision for BrantVale. That document is the ancestor of everything on this site. Find it. Keep it. Frame it. The two papers showed that the whole thing could be explained simply — if you could not explain it on two pages, you did not understand it yet.',
      },
      {
        title: 'The 19 Books on Amazon KDP',
        status: 'active',
        body: 'The BrantVale Series currently has 19 books published on Amazon KDP. Earning $24/month as of the last count. That number will grow as the community grows. Each book is a proof of concept: the content exists, the author exists, the catalog is real. The community is what turns $24/month into something that matters.',
      },
      {
        title: 'The Buffett Pitch',
        status: 'queued',
        body: 'Warren Buffett. 3555 Farnam Street, Omaha, Nebraska 68131. The pitch is not about money. It is about old money — the kind that builds things that outlast the person who built them. Carnegie built libraries. Buffett understands that. The letter goes certified mail. It is two pages. It explains what BrantVale is, what it is building, and why the investment is not charity — it is the most leveraged bet on human potential available at any price point.',
      },
    ],
  },
];

function StatusBadge({ status }) {
  const s = STATUS[status];
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
      color: s.color, background: s.bg, border: `1px solid ${s.color}40`,
      borderRadius: 20, padding: '2px 8px', display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {status === 'active' && <Zap size={9} />}
      {status === 'queued' && <Clock size={9} />}
      {status === 'done' && <CheckCircle size={9} />}
      {status === 'idea' && <Lightbulb size={9} />}
      {s.label}
    </span>
  );
}

function VaultCard({ item }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{
      background: '#0B1629', border: '1px solid #1E3A5F', borderRadius: 12,
      marginBottom: 10, overflow: 'hidden',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', padding: '14px 18px', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', gap: 12, background: 'none', border: 'none',
          cursor: 'pointer', textAlign: 'left',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <StatusBadge status={item.status} />
          <span style={{ fontSize: 14, fontWeight: 600, color: '#F1F5F9', lineHeight: 1.3 }}>
            {item.title}
          </span>
        </div>
        <span style={{ color: '#475569', flexShrink: 0 }}>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>
      {open && (
        <div style={{
          padding: '0 18px 16px', fontSize: 13, color: '#94A3B8', lineHeight: 1.7,
          borderTop: '1px solid #1E3A5F',
          paddingTop: 14,
        }}>
          {item.body}
        </div>
      )}
    </div>
  );
}

function VaultSection({ section }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div style={{ marginBottom: 36 }}>
      <button
        onClick={() => setCollapsed(c => !c)}
        style={{
          display: 'flex', alignItems: 'center', gap: 10, background: 'none',
          border: 'none', cursor: 'pointer', padding: '0 0 12px', width: '100%', textAlign: 'left',
        }}
      >
        <span style={{ fontSize: 20 }}>{section.icon}</span>
        <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.12em', color: '#F59E0B', textTransform: 'uppercase' }}>
          {section.section}
        </span>
        <span style={{ marginLeft: 'auto', color: '#475569' }}>
          {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </span>
      </button>
      {!collapsed && section.items.map(item => (
        <VaultCard key={item.title} item={item} />
      ))}
    </div>
  );
}

export default function FoundersVault() {
  const statusCounts = {};
  VAULT.forEach(s => s.items.forEach(i => {
    statusCounts[i.status] = (statusCounts[i.status] || 0) + 1;
  }));

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '0 0 60px' }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #0B1629 0%, #0F1E3A 100%)',
        border: '1px solid #1E3A5F', borderRadius: 16, padding: '28px 28px 24px',
        marginBottom: 32,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, background: 'rgba(245,158,11,0.15)',
            border: '1px solid rgba(245,158,11,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Lock size={16} color="#F59E0B" />
          </div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#F1F5F9', letterSpacing: '-0.3px' }}>
              Founder's Vault
            </div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 1 }}>
              Private — only visible to you
            </div>
          </div>
        </div>
        <p style={{ fontSize: 14, color: '#64748B', lineHeight: 1.65, marginTop: 12, marginBottom: 20 }}>
          Everything that was recorded. The plans, the ideas, the thoughts that aren't ready for the world yet.
          If it's not live on the site, it's in here. Nothing gets lost.
        </p>
        {/* Stats */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {Object.entries(STATUS).map(([key, val]) => (
            <div key={key} style={{
              background: val.bg, border: `1px solid ${val.color}30`,
              borderRadius: 8, padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: val.color, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                {val.label}
              </span>
              <span style={{ fontSize: 18, fontWeight: 800, color: val.color }}>
                {statusCounts[key] || 0}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Sections */}
      {VAULT.map(section => (
        <VaultSection key={section.section} section={section} />
      ))}

      <div style={{ textAlign: 'center', paddingTop: 20, fontSize: 12, color: '#1E3A5F' }}>
        <Shield size={14} style={{ display: 'inline', marginRight: 6 }} />
        Founder's Vault — Private to this account
      </div>
    </div>
  );
}
