import { useEffect } from 'react';

const SITE = 'https://www.brantvale.com';

function upsertMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel, href) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

// Sets per-route <title>/<meta description>/canonical/OG tags on mount. This is
// a client-only SPA (no SSR/prerendering), so this covers the browser tab and
// any crawler that executes JS (Googlebot does); it does not change what a
// non-JS crawler or link-preview bot sees — those always read index.html's
// static tags, which is why index.html's defaults are kept in sync with this
// page's own values for "/".
export default function useSEO({ title, description, path = '' }) {
  useEffect(() => {
    if (title) document.title = title;
    upsertMeta('name', 'description', description);
    upsertLink('canonical', `${SITE}${path}`);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', `${SITE}${path}`);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
  }, [title, description, path]);
}
