import { RULES } from "../core/rules";
import { analyze } from "../core/analyze";
import { createOpenAICompatibleClient, MAX_TOKENS } from "../llm/client";
import { createJevClient } from "../llm/jev";
import { API_BASE, type Request, type Response, type Settings } from "./messages";

const MAX_TEXT = 400_000;

/**
 * Arka planın tüm mantığı. API anahtarı yalnızca burada kullanılır;
 * sayfaya, içerik betiğine veya page-agent'a hiç verilmez.
 */
export function createHandler(getSettings: () => Promise<Settings>) {
  return async function handle(request: Request): Promise<Response> {
    const settings = await getSettings();
    switch (request.type) {
      case "cts:status":
        return { ok: true, hasKey: settings.apiKey !== "" };

      case "cts:analyze": {
        if (!settings.apiKey) return { ok: false, error: "API anahtarı girilmemiş." };
        const llm = createOpenAICompatibleClient({ baseUrl: API_BASE, model: settings.llmModel, apiKey: settings.apiKey });
        const jev = settings.useJev ? createJevClient({ apiKey: settings.apiKey, model: settings.jevModel }) : null;
        const result = await analyze(request.text.slice(0, MAX_TEXT), RULES, llm, { jev, hiddenText: request.hiddenText.slice(0, MAX_TEXT) });
        return { ok: true, result };
      }

      case "cts:agent": {
        if (!settings.apiKey) return { ok: false, error: "API anahtarı girilmemiş." };
        // Adres ve model burada sabitlenir: sayfa tarafı anahtarı başka bir yere yönlendiremez.
        const body = { max_tokens: MAX_TOKENS, ...JSON.parse(request.body), model: settings.llmModel };
        const response = await fetch(`${API_BASE}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(45_000)
        });
        return { ok: true, status: response.status, body: await response.text() };
      }

      default:
        return { ok: false, error: "Bilinmeyen istek." };
    }
  };
}
