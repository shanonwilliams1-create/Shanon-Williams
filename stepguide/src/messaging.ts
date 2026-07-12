// Side-panel side of the messaging layer. Handles finding the active tab,
// injecting the content script on demand (only when a guide is running — the
// extension does not touch pages otherwise), and typed request/response.

import type { ContentEvent, ContentResponse, PanelToContent } from "./types";

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

/**
 * Inject the content script + CSS into the tab. Safe to call repeatedly: the
 * content script guards against double-initialisation. Requires the activeTab
 * grant, which the user provides by clicking the toolbar icon that opened the
 * panel. Returns false if injection is not permitted (e.g. chrome:// pages).
 */
export async function ensureContentInjected(tabId: number): Promise<boolean> {
  try {
    await chrome.scripting.insertCSS({ target: { tabId }, files: ["content.css"] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
    return true;
  } catch (err) {
    console.warn("[StepGuide] could not inject content script:", err);
    return false;
  }
}

export async function sendToContent(tabId: number, msg: PanelToContent): Promise<ContentResponse> {
  try {
    const res = (await chrome.tabs.sendMessage(tabId, msg)) as ContentResponse | undefined;
    return res ?? { ok: false, error: "no_response" };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

/** Subscribe to fire-and-forget events pushed from the content script. */
export function onContentEvent(handler: (event: ContentEvent) => void): () => void {
  const listener = (msg: unknown) => {
    if (typeof msg === "object" && msg !== null && "type" in msg) {
      const type = (msg as { type: string }).type;
      if (type === "STEP_COMPLETED" || type === "URL_CHANGED") {
        handler(msg as ContentEvent);
      }
    }
  };
  chrome.runtime.onMessage.addListener(listener);
  return () => chrome.runtime.onMessage.removeListener(listener);
}
