// Resilient element finding.
//
// LinkedIn (and most large sites) change their markup often, so we never rely
// on a single CSS selector. We try several strategies in priority order and
// return the first match plus the name of the strategy that found it (useful
// for debugging). This module is pure DOM — no chrome APIs — so it can be unit
// tested with jsdom.

import type { TargetSpec } from "../types";

export type FindResult = { element: HTMLElement; strategy: string } | null;

/** CSS.escape is missing in some non-browser environments (e.g. jsdom).
 *  Fallback escapes anything that isn't a safe identifier character. */
function cssEscape(value: string): string {
  const g = globalThis as { CSS?: { escape?: (v: string) => string } };
  if (g.CSS?.escape) return g.CSS.escape(value);
  return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

const ACTIONABLE = 'a,button,[role="button"],input,textarea,select,[contenteditable="true"],[tabindex]';

/** Lenient visibility test. We only reject elements that are explicitly hidden,
 *  because layout-based checks (offsetParent/rect) are unreliable in jsdom and
 *  during async page loads. */
export function isVisible(el: Element): boolean {
  if (!el.isConnected) return false;
  if (el.hasAttribute("hidden")) return false;
  if (el.getAttribute("aria-hidden") === "true") return false;
  const htmlEl = el as HTMLElement;
  const style = htmlEl.ownerDocument?.defaultView?.getComputedStyle?.(htmlEl);
  if (style) {
    if (style.display === "none") return false;
    if (style.visibility === "hidden" || style.visibility === "collapse") return false;
  }
  return true;
}

function normalize(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

function firstVisible(candidates: Iterable<Element>): HTMLElement | null {
  for (const c of candidates) {
    if (c instanceof HTMLElement && isVisible(c)) return c;
  }
  return null;
}

function byDataAttributes(root: ParentNode, data: Record<string, string>): HTMLElement | null {
  const parts = Object.entries(data).map(
    ([k, v]) => `[${cssEscape(k)}="${cssEscape(v)}"]`,
  );
  if (!parts.length) return null;
  try {
    return firstVisible(root.querySelectorAll(parts.join("")));
  } catch {
    return null;
  }
}

function byAriaLabel(root: ParentNode, labels: string[]): HTMLElement | null {
  const all = Array.from(root.querySelectorAll<HTMLElement>("[aria-label]"));
  for (const label of labels) {
    const wanted = normalize(label);
    // exact match first, then contains
    const exact = all.find((el) => normalize(el.getAttribute("aria-label")) === wanted && isVisible(el));
    if (exact) return exact;
    const partial = all.find((el) => normalize(el.getAttribute("aria-label")).includes(wanted) && isVisible(el));
    if (partial) return partial;
  }
  return null;
}

function byRole(root: ParentNode, roles: string[]): HTMLElement | null {
  for (const role of roles) {
    const found = firstVisible(root.querySelectorAll(`[role="${cssEscape(role)}"]`));
    if (found) return found;
  }
  return null;
}

function byVisibleText(root: ParentNode, texts: string[]): HTMLElement | null {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>(ACTIONABLE));
  for (const text of texts) {
    const wanted = normalize(text);
    if (!wanted) continue;
    // Prefer the smallest element whose text exactly matches, then contains.
    const exact = candidates
      .filter((el) => isVisible(el) && normalize(el.textContent) === wanted)
      .sort((a, b) => (a.textContent?.length ?? 0) - (b.textContent?.length ?? 0))[0];
    if (exact) return exact;
    const partial = candidates
      .filter((el) => isVisible(el) && normalize(el.textContent).includes(wanted))
      .sort((a, b) => (a.textContent?.length ?? 0) - (b.textContent?.length ?? 0))[0];
    if (partial) return partial;
  }
  return null;
}

function bySelector(root: ParentNode, selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    try {
      const found = firstVisible(root.querySelectorAll(sel));
      if (found) return found;
    } catch {
      // invalid selector — skip
    }
  }
  return null;
}

/** Find a heading/label matching one of `texts`, then the nearest actionable
 *  element within its section. Useful when a button has no stable label of its
 *  own but sits under a recognizable heading (e.g. "About", "Skills"). */
function byNearbyText(root: ParentNode, texts: string[]): HTMLElement | null {
  const headings = Array.from(
    root.querySelectorAll<HTMLElement>('h1,h2,h3,h4,[role="heading"],legend,label'),
  );
  for (const text of texts) {
    const wanted = normalize(text);
    if (!wanted) continue;
    const heading = headings.find((h) => normalize(h.textContent).includes(wanted) && isVisible(h));
    if (!heading) continue;
    // Walk up a few levels to a container, then find the first actionable child.
    let container: HTMLElement | null = heading;
    for (let i = 0; i < 4 && container; i++) {
      const action = firstVisible(container.querySelectorAll(ACTIONABLE));
      if (action && action !== heading) return action;
      container = container.parentElement;
    }
  }
  return null;
}

/**
 * Try every provided strategy in priority order and return the first hit.
 * Order: data attributes -> aria-label -> role -> visible text -> selectors -> nearby text.
 */
export function findElement(target: TargetSpec, root: ParentNode = document): FindResult {
  const attempts: Array<[string, () => HTMLElement | null]> = [
    ["data-attribute", () => (target.dataAttributes ? byDataAttributes(root, target.dataAttributes) : null)],
    ["aria-label", () => (target.ariaLabels?.length ? byAriaLabel(root, target.ariaLabels) : null)],
    ["role", () => (target.roles?.length ? byRole(root, target.roles) : null)],
    ["visible-text", () => (target.visibleTexts?.length ? byVisibleText(root, target.visibleTexts) : null)],
    ["selector", () => (target.selectors?.length ? bySelector(root, target.selectors) : null)],
    ["nearby-text", () => (target.nearbyTexts?.length ? byNearbyText(root, target.nearbyTexts) : null)],
  ];
  for (const [strategy, run] of attempts) {
    const element = run();
    if (element) return { element, strategy };
  }
  return null;
}

/** Convenience: does any strategy find the element? */
export function elementExists(target: TargetSpec, root: ParentNode = document): boolean {
  return findElement(target, root) !== null;
}
