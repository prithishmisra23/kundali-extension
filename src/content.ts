import { extractVisibleKundali } from "./extractors";
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "KUNDALI_EXTRACT") return;
  try { sendResponse({ ok: true, chart: extractVisibleKundali(document, window.location.href) }); }
  catch (error) { sendResponse({ ok: false, error: error instanceof Error ? error.message : "Extraction failed." }); }
});
