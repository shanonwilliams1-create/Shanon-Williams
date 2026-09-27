import { useState, useEffect } from 'react';
import { Scale, Menu, X, ChevronLeft, ChevronRight } from 'lucide-react';

const NAV_LINKS = [
  { href: '/',                 label: 'Home'           },
  { href: '/features',        label: 'What We Do'     },
  { href: '/how-it-works',    label: 'How It Works'   },
  { href: '/#practice-areas', label: 'Practice Areas' },
  { href: '/why-we-win',      label: 'Why Brantvale'  },
  { href: '/specialty-sourcing', label: 'Recovery Services' },
  { href: '/pricing',         label: 'Pricing'        },
];

const PAGE_ORDER = ['/', '/features', '/how-it-works', '/why-we-win', '/pricing'];

const BOTTOM_TABS = [
  { href: '/',              label: 'Home',      icon: '🏠' },
  { href: '/features',     label: 'What We Do', icon: '⚙️' },
  { href: '/how-it-works', label: 'Process',    icon: '📋' },
  { href: '/specialty-sourcing', label: 'Recovery', icon: '🔎' },
  { href: '/pricing',      label: 'Pricing',    icon: '💰' },
];

// Pages that don't render the Alex chat widget — the Demo tab (which opens
// Alex) would do nothing there, so it's hidden.
const NO_ALEX_PAGES = ['/specialty-sourcing', '/contact'];

const SUPPORTED_LANGS = new Set([
  'es','fr','pt','de','zh','ko','ja','ar','ru','hi','it','vi',
  'pl','nl','tr','sv','da','fi','no','el','cs','ro','hu','sk',
  'bg','hr','uk','th','id','ms','tl','bn','ta','te','ml','ur',
]);

export function PagePrevNext({ current }) {
  const idx  = PAGE_ORDER.indexOf(current);
  const prev = idx > 0  ? PAGE_ORDER[idx - 1] : null;
  const next = idx >= 0 && idx < PAGE_ORDER.length - 1 ? PAGE_ORDER[idx + 1] : null;
  const label = (href) => NAV_LINKS.find(l => l.href === href)?.label || '';

  if (!prev && !next) return null;
  return (
    <div className="flex justify-between items-center mt-8 pt-6 border-t border-white/5">
      {prev
        ? <a href={prev} className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white rounded-xl transition-colors">
            <ChevronLeft size={15} /> {label(prev)}
          </a>
        : <span />
      }
      {next
        ? <a href={next} className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors">
            {label(next)} <ChevronRight size={15} />
          </a>
        : <span />
      }
    </div>
  );
}

export default function PageNav({ current = '' }) {
  const [open, setOpen] = useState(false);

  // Fill in the Google Translate picker now that the header exists (Google's
  // own load callback may have fired before this component mounted).
  useEffect(() => {
    const mount = () => window.mountGoogleTranslate?.();
    mount();
    window.addEventListener('google-translate-ready', mount);
    return () => window.removeEventListener('google-translate-ready', mount);
  }, []);

  useEffect(() => {
    if (sessionStorage.getItem('lang_applied')) return;
    const lang = (navigator.language || navigator.userLanguage || '').split('-')[0].toLowerCase();
    if (!lang || lang === 'en' || !SUPPORTED_LANGS.has(lang)) return;
    const applyTranslate = () => {
      const sel = document.querySelector('.goog-te-combo');
      if (sel) {
        sel.value = lang === 'zh' ? 'zh-CN' : lang;
        sel.dispatchEvent(new Event('change'));
        sessionStorage.setItem('lang_applied', lang);
      }
    };
    if (document.querySelector('.goog-te-combo')) {
      applyTranslate();
    } else {
      const interval = setInterval(() => {
        if (document.querySelector('.goog-te-combo')) { clearInterval(interval); applyTranslate(); }
      }, 200);
      setTimeout(() => clearInterval(interval), 5000);
    }
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={15} className="text-white" />
            </div>
            <span className="font-extrabold text-white text-lg tracking-tight">Brantvale</span>
          </a>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-gray-400">
            {NAV_LINKS.filter(l => l.href !== '/').map(({ href, label }) => {
              const isActive = current === href;
              return (
                <a key={href} href={href}
                   className={`transition-colors text-xs ${isActive
                     ? 'text-white font-semibold border-b border-violet-500 pb-0.5'
                     : 'hover:text-white'}`}>
                  {label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <div id="google_translate_element" className="hidden sm:block" />
            <a href="tel:+15126768893" className="hidden sm:block text-xs text-gray-500 hover:text-white transition-colors">(512) 676-8893</a>
            <a href="/contact?subject=Free%20Consultation"
               className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors">
              Free Consultation
            </a>
            <button
              onClick={() => setOpen(o => !o)}
              className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Toggle menu">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {open && (
          <div className="md:hidden bg-gray-950 border-t border-white/5 px-5 py-4 space-y-1">
            {NAV_LINKS.map(({ href, label }) => (
              <a key={href} href={href}
                 onClick={() => setOpen(false)}
                 className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
                {label}
              </a>
            ))}
            <div className="pt-2">
              <a href="/contact?subject=Free%20Consultation" onClick={() => setOpen(false)}
                 className="w-full py-3 rounded-xl text-sm font-bold text-gray-950 bg-cyan-400 hover:bg-cyan-300 transition-colors text-center block">
                Free Consultation
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gray-950/95 backdrop-blur border-t border-white/10 flex items-center justify-around px-2 py-2">
        {BOTTOM_TABS.map(({ href, label, icon }) => {
          const isActive = current === href;
          return (
            <a key={href} href={href}
               className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0
                 ${isActive ? 'text-violet-400' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}>
              <span className="text-base leading-none">{icon}</span>
              <span className="text-[10px] font-semibold leading-none mt-0.5">{label}</span>
            </a>
          );
        })}
        {!NO_ALEX_PAGES.includes(current) && (
          <button
            onClick={() => window.dispatchEvent(new Event('brantvale:open'))}
            className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-colors min-w-0">
            <span className="text-base leading-none">💬</span>
            <span className="text-[10px] font-semibold leading-none mt-0.5">Demo</span>
          </button>
        )}
      </nav>
    </>
  );
}
