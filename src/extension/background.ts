import { createHandler } from "./handler";
import { DEFAULT_SETTINGS, type Request, type Settings } from "./messages";

const getSettings = async (): Promise<Settings> => ({ ...DEFAULT_SETTINGS, ...(await chrome.storage.local.get(DEFAULT_SETTINGS as unknown as Record<string, unknown>)) });
const handle = createHandler(getSettings);

const loadApp = (tabId: number) => chrome.scripting.executeScript({ target: { tabId }, files: ["app.js"] });

chrome.runtime.onMessage.addListener((request: Request, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  (async () => {
    if (request.type === "cts:load" && sender.tab?.id !== undefined) {
      await loadApp(sender.tab.id);
      return { ok: true, loaded: true };
    }
    if (request.type === "cts:options") {
      await chrome.runtime.openOptionsPage();
      return { ok: true, loaded: true };
    }
    return handle(request);
  })().then(sendResponse, (error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }));
  return true; // Cevap daha sonra gelecek.
});

// Araç çubuğu düğmesi: otomatik algılanmayan sayfalarda da çalışır.
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined) return;
  await loadApp(tab.id);
  await chrome.tabs.sendMessage(tab.id, { type: "cts:open" });
});
