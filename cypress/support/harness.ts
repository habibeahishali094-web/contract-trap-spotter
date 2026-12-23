import { createHandler } from "../../src/extension/handler";
import { DEFAULT_SETTINGS, type Request } from "../../src/extension/messages";

/**
 * Cypress bir uzantının arka planına erişemez. Burada yalnızca chrome.* taklit edilir;
 * app.js ve arka plan mantığı (handler.ts) uzantıdakiyle aynı koddur.
 */
const w = window as unknown as { chrome: unknown; __ctsKey?: string };
const handle = createHandler(async () => ({ ...DEFAULT_SETTINGS, apiKey: w.__ctsKey ?? "demo" }));
w.chrome = {
  runtime: {
    id: "demo",
    sendMessage: async (request: Request) => {
      try {
        return await handle(request);
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
    onMessage: { addListener: () => {} }
  },
  storage: { onChanged: { addListener: () => {} } }
};
