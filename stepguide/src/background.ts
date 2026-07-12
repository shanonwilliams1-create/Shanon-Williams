// Background service worker.
// Its only job in the MVP: make the toolbar button open the side panel, and
// keep the panel available. It performs no page access and stores no data.

chrome.runtime.onInstalled.addListener(() => {
  // Opening the side panel when the user clicks the toolbar icon is the
  // documented MV3 pattern and requires no tabs permission.
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((err) => console.error("[StepGuide] setPanelBehavior failed", err));
});

// Also set it on startup in case the service worker was restarted.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {
    /* older browsers may not support this; the action still opens the panel */
  });
