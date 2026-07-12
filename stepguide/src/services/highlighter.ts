// Draws a non-blocking highlight over a target element: a glowing outline plus
// a small "Click here" label with an arrow. Runs inside the content script.
//
// Everything uses pointer-events: none so the user can still click the real
// element underneath — StepGuide never intercepts the interaction.

const RING_ID = "stepguide-ring";
const LABEL_ID = "stepguide-label";

let tracked: HTMLElement | null = null;
let rafId: number | null = null;

function ensureNode(id: string, className: string): HTMLElement {
  let node = document.getElementById(id);
  if (!node) {
    node = document.createElement("div");
    node.id = id;
    node.className = className;
    node.setAttribute("aria-hidden", "true");
    document.documentElement.appendChild(node);
  }
  return node;
}

function reposition() {
  if (!tracked || !tracked.isConnected) {
    clearHighlight();
    return;
  }
  const rect = tracked.getBoundingClientRect();
  const ring = document.getElementById(RING_ID);
  const label = document.getElementById(LABEL_ID);
  if (ring) {
    ring.style.top = `${rect.top - 6}px`;
    ring.style.left = `${rect.left - 6}px`;
    ring.style.width = `${rect.width + 12}px`;
    ring.style.height = `${rect.height + 12}px`;
  }
  if (label) {
    // Place the label above the element, or below if there is no room.
    const above = rect.top > 44;
    label.style.left = `${Math.max(8, rect.left)}px`;
    label.style.top = above ? `${rect.top - 40}px` : `${rect.bottom + 10}px`;
    label.classList.toggle("stepguide-label--below", !above);
  }
  rafId = requestAnimationFrame(reposition);
}

/** Highlight `element` with an outline and a labeled arrow, and scroll it into view. */
export function highlight(element: HTMLElement, label = "Click here"): void {
  clearHighlight();
  tracked = element;

  const ring = ensureNode(RING_ID, "stepguide-ring");
  ring.style.display = "block";

  const labelNode = ensureNode(LABEL_ID, "stepguide-label");
  labelNode.textContent = "";
  const arrow = document.createElement("span");
  arrow.className = "stepguide-label__arrow";
  arrow.textContent = "▾";
  const text = document.createElement("span");
  text.textContent = label;
  labelNode.append(text, arrow);
  labelNode.style.display = "flex";

  try {
    element.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  } catch {
    element.scrollIntoView();
  }

  if (rafId !== null) cancelAnimationFrame(rafId);
  reposition();
}

/** Remove the highlight and stop tracking. */
export function clearHighlight(): void {
  tracked = null;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  document.getElementById(RING_ID)?.remove();
  document.getElementById(LABEL_ID)?.remove();
}
