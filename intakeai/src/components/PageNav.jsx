import { useState, useEffect } from 'react';
import { Scale, Menu, X, Globe } from 'lucide-react';

const NAV_LINKS = [
  { href: '/',              label: 'Home'         },
  { href: '/why-we-win',   label: 'Why We Win'   },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/features',     label: 'Features'     },
  { href: '/pricing',      label: 'Pricing'      },
];

const BOTTOM_TABS = [
  { href: '/',              label: 'Home',     icon: '🏠' },
  { href: '/why-we-win',   label: 'Why Us',   icon: '⚡' },
  { href: '/features',     label: 'Features', icon: '🧠' },
  { href: '/pricing',      label: 'Pricing',  icon: '💰' },
];

// Simple language names for the banner
const LANG_NAMES = {
  es: 'Español', fr: 'Français', pt: 'Português', de: 'Deutsch',
  zh: '中文', ko: '한국어', ja: '日本語', ar: 'العربية',
  ru: 'Русский', hi: 'हिन्दी', it: 'Italiano', vi: 'Tiếng Việt',
};

export default function PageNav({ current = '' }) {
  const [open, setOpen] = useState(false);
  const [langBanner, setLangBanner] = useState(null); // { code, name }

  useEffect(() => {
    const dismissed = sessionStorage.getItem('lang_banner_dismissed');
    if (dismissed) return;
    const lang = (navigator.language || '').split('-')[0].toLowerCase();
    if (lang && lang !== 'en' && LANG_NAMES[lang]) {
      setLangBanner({ code: lang, name: LANG_NAMES[lang] });
    }
  }, []);

  const applyTranslate = (code) => {
    // Trigger Google Translate widget for the selected language
    const tryApply = () => {
      const sel = document.querySelector('.goog-te-combo');
      if (sel) {
        sel.value = code === 'zh' ? 'zh-CN' : code;
        sel.dispatchEvent(new Event('change'));
      }
    };
    // Give the widget a moment to mount if not yet ready
    if (document.querySelector('.goog-te-combo')) {
      tryApply();
    } else {
      setTimeout(tryApply, 800);
    }
    sessionStorage.setItem('lang_banner_dismissed', '1');
    setLangBanner(null);
  };

  const dismissBanner = () => {
    sessionStorage.setItem('lang_banner_dismissed', '1');
    setLangBanner(null);
  };

  return (
    <>
      {/* Language detection banner */}
      {langBanner && (
        <div className="bg-violet-900/80 border-b border-violet-700/40 px-4 py-2.5 flex items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2 text-violet-200">
            <Globe size={14} className="flex-shrink-0" />
            <span>We detected your browser is set to <strong>{langBanner.name}</strong>. Switch the site?</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => applyTranslate(langBanner.code)}
              className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors">
              Yes, switch
            </button>
            <button
              onClick={dismissBanner}
              className="px-3 py-1 rounded-lg text-violet-300 hover:text-white text-xs transition-colors">
              No thanks
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-gray-950/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between">
          {/* Logo */}
          <a href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Scale size={15} className="text-white" />
            </div>
            <span className="font-extrabold text-white text-lg tracking-tight">IntakeAI</span>
          </a>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-400">
            {NAV_LINKS.map(({ href, label }) => {
              const isActive = current === href || (current === '' && href === '/');
              return (
                <a key={href} href={href}
                   className={`transition-colors ${isActive
                     ? 'text-white font-semibold border-b border-violet-500 pb-0.5'
                     : 'hover:text-white'}`}>
                  {label}
                </a>
              );
            })}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-3">
            <div id="google_translate_element" className="hidden sm:block" />
            <button
              onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
              className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-violet-300 border border-violet-700 rounded-lg hover:bg-violet-900/40 transition-colors cursor-pointer">
              Live Demo
            </button>
            <a href="/pricing"
               className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors">
              Get Started
            </a>
            <button
              onClick={() => setOpen(o => !o)}
              className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Toggle menu">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {open && (
          <div className="md:hidden bg-gray-950 border-t border-white/5 px-5 py-4 space-y-1">
            {NAV_LINKS.map(({ href, label }) => (
              <a key={href} href={href}
                 onClick={() => setOpen(false)}
                 className="block px-4 py-3 rounded-xl text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
                {label}
              </a>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => { setOpen(false); window.dispatchEvent(new Event('intakeai:open')); }}
                className="w-full py-3 rounded-xl text-sm font-semibold text-violet-300 border border-violet-700 hover:bg-violet-900/40 transition-colors">
                Try Live Demo
              </button>
              <a href="/pricing" onClick={() => setOpen(false)}
                 className="w-full py-3 rounded-xl text-sm font-bold text-white bg-violet-600 hover:bg-violet-500 transition-colors text-center block">
                Get Started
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
               className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors min-w-0
                 ${isActive ? 'text-violet-400' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}>
              <span className="text-base leading-none">{icon}</span>
              <span className="text-[10px] font-semibold leading-none mt-0.5">{label}</span>
            </a>
          );
        })}
        <button
          onClick={() => window.dispatchEvent(new Event('intakeai:open'))}
          className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-colors min-w-0">
          <span className="text-base leading-none">💬</span>
          <span className="text-[10px] font-semibold leading-none mt-0.5">Demo</span>
        </button>
      </nav>

      {/* Spacer so content clears the fixed bottom nav on mobile */}
      <div className="md:hidden h-16 pointer-events-none" />
    </>
  );
}
