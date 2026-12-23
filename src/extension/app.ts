import { RULES } from "../core/rules";
import { analyze, type AnalyzeResult } from "../core/analyze";
import { runAgent } from "./agent";
import { extractPage } from "./extract";
import { showQuote } from "./locate";
import { Panel, type PanelState } from "./panel";
import type { Request, Response } from "./messages";

declare global {
  interface Window {
    __contractTrapSpotter?: boolean;
  }
}

const send = async (request: Request): Promise<Response> => {
  try {
    return await chrome.runtime.sendMessage(request);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

async function start(): Promise<void> {
  const page = () => extractPage(document.body, panel.host);
  const localScan = (): Promise<AnalyzeResult> => {
    const { visible, hidden } = page();
    return analyze(visible, RULES, null, { hiddenText: hidden });
  };

  const show = (quote: string) => showQuote(quote, panel.host);
  let state: PanelState;
  const update = (change: Partial<PanelState>) => {
    state = { ...state, ...change };
    panel.render(state);
  };

  const panel = new Panel({
    show,
    openOptions: () => void send({ type: "cts:options" }),
    deepScan: async () => {
      update({ busy: true, error: undefined });
      const { visible, hidden } = page();
      const reply = await send({ type: "cts:analyze", text: visible, hiddenText: hidden });
      if (reply.ok && "result" in reply) update({ busy: false, deep: true, result: reply.result });
      else update({ busy: false, error: reply.ok ? "beklenmeyen cevap" : reply.error });
    },
    command: async (text) => {
      if (!state.hasKey) {
        panel.say("Sayfada gezinme komutları yapay zekâ kullanır. Önce anahtar ekle.");
        return;
      }
      panel.say("Sayfaya bakıyorum…");
      try {
        const result = await runAgent(text, {
          panel: panel.host,
          findings: () => state.result.findings,
          show,
          send: (body) => send({ type: "cts:agent", body }),
          onStep: (step) => panel.say(step)
        });
        panel.say(result.success ? result.text : `Yapamadım: ${result.text}`);
      } catch (error) {
        panel.say(`Yapamadım: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  });

  const status = await send({ type: "cts:status" });
  state = { result: await localScan(), deep: false, busy: false, hasKey: status.ok && "hasKey" in status && status.hasKey };
  panel.render(state);

  // Ayarlar sayfasında anahtar eklenince panel kendini günceller.
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.apiKey) update({ hasKey: !!changes.apiKey.newValue });
  });
  chrome.runtime.onMessage.addListener((message: { type?: string }) => {
    if (message.type === "cts:open") panel.open();
  });
}

// Araç çubuğuna ikinci basış betiği yeniden yükler; panel iki kez kurulmasın.
if (!window.__contractTrapSpotter) {
  window.__contractTrapSpotter = true;
  void start();
}
