import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function MaxPage() {
  const nav = useNavigate();
  const [attorney, setAttorney] = useState(null);
  const [pwaPrompt, setPwaPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    fetch('/api/attorney/me', { credentials: 'include' })
      .then(r => { if (r.status === 401) { nav('/attorney/login'); return null; } return r.json(); })
      .then(d => { if (d) setAttorney(d); })
      .catch(() => nav('/attorney/login'));

    const handler = e => { e.preventDefault(); setPwaPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => setInstalled(true));
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, [nav]);

  const install = async () => {
    if (!pwaPrompt) return;
    pwaPrompt.prompt();
    const { outcome } = await pwaPrompt.userChoice;
    if (outcome === 'accepted') { setPwaPrompt(null); setInstalled(true); }
  };

  const go = tab => nav(`/attorney/dashboard?tab=${tab}`);

  const firstName = attorney?.name?.split(' ')[0] || 'there';

  const tiles = [
    { tab: 'teacher',      icon: 'ðŸ‘¨â€ðŸ«', label: 'Max Teacher',    desc: 'Chat, voice notes, memories' },
    { tab: 'home',         icon: 'ðŸ“‹', label: 'Daily Briefing',  desc: 'Stats, tasks, AI summary'    },
    { tab: 'fleet',        icon: 'ðŸ¤–', label: 'Bot Fleet',       desc: 'Manage & roam your bots'     },
    { tab: 'intelligence', icon: 'âš¡', label: 'Intelligence',    desc: 'Rules, queue, decisions'     },
    { tab: 'new',          icon: 'ðŸ“¥', label: 'New Leads',       desc: 'Incoming client intake'      },
    { tab: 'phone',        icon: 'ðŸ“ž', label: 'Rachel',          desc: 'AI phone intake settings'    },
  ];

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4c1d95 100%)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '24px 16px',
    }}>

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 32, marginTop: 16 }}>
        <div style={{ fontSize: 56, marginBottom: 8 }}>ðŸ¤–</div>
        <h1 style={{ color: '#fff', fontSize: 28, fontWeight: 700, margin: 0 }}>Max</h1>
        <p style={{ color: '#c4b5fd', fontSize: 15, margin: '6px 0 0' }}>
          {attorney ? `Hello, ${firstName}` : 'Loadingâ€¦'}
        </p>
      </div>

      {/* Tiles */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)',
        gap: 12, width: '100%', maxWidth: 420, marginBottom: 24,
      }}>
        {tiles.map(t => (
          <button key={t.tab} onClick={() => go(t.tab)} style={{
            background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 16, padding: '18px 14px', textAlign: 'left', cursor: 'pointer',
            color: '#fff', transition: 'background 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
          >
            <div style={{ fontSize: 28, marginBottom: 6 }}>{t.icon}</div>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{t.label}</div>
            <div style={{ fontSize: 12, color: '#a78bfa' }}>{t.desc}</div>
          </button>
        ))}
      </div>

      {/* PWA install */}
      {!installed && pwaPrompt && (
        <button onClick={install} style={{
          background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 12,
          padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer',
          marginBottom: 16, width: '100%', maxWidth: 420,
        }}>
          Install Max on this device
        </button>
      )}
      {installed && (
        <p style={{ color: '#86efac', fontSize: 13, marginBottom: 16 }}>Max is installed on this device âœ“</p>
      )}

      {/* Full dashboard link */}
      <button onClick={() => nav('/attorney/dashboard')} style={{
        background: 'transparent', color: '#a78bfa', border: '1px solid rgba(167,139,250,0.4)',
        borderRadius: 10, padding: '10px 24px', fontSize: 13, cursor: 'pointer',
        maxWidth: 420, width: '100%',
      }}>
        Open Full Dashboard â†’
      </button>

      <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11, marginTop: 32 }}>
        brantvale.com Â· Max v1
      </p>
    </div>
  );
}
