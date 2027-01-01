chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => console.error("Unable to configure side panel:", error));
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "KUNDALI_SCAN_ACTIVE_TAB") return;
  chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(async ([tab]) => {
    if (!tab.id) throw new Error("No active tab is available.");
    return chrome.tabs.sendMessage(tab.id, { type: "KUNDALI_EXTRACT" });
  }).then(sendResponse).catch((error: unknown) => {
    sendResponse({ ok: false, error: error instanceof Error ? error.message : "Could not scan this page." });
  });
  return true;
});
