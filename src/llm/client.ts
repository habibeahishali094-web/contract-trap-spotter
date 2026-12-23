export interface JsonSchemaFormat {
  name: string;
  strict: boolean;
  schema: unknown;
}

export interface LlmClient {
  complete(system: string, user: string, schema?: JsonSchemaFormat): Promise<string>;
}

export interface ClientConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  timeoutMs?: number;
}

/**
 * Sınır verilmezse OpenRouter çok uzun bir cevabın ücretini önceden ayırır ve
 * düşük bakiyede 402 döner. 3000, bir parçanın bulguları için fazlasıyla yeterli.
 */
export const MAX_TOKENS = 3000;

/** Bazı modeller JSON'u ```json ... ``` içine sarar. */
function stripFence(content: string): string {
  return content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

export function createOpenAICompatibleClient(config: ClientConfig): LlmClient {
  const timeoutMs = config.timeoutMs ?? 45000;

  async function request(system: string, user: string, responseFormat: unknown): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`
        },
        body: JSON.stringify({
          model: config.model,
          temperature: 0,
          max_tokens: MAX_TOKENS,
          ...(responseFormat ? { response_format: responseFormat } : {}),
          messages: [
            { role: "system", content: system },
            { role: "user", content: user }
          ]
        }),
        signal: controller.signal
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`LLM Request timed out after ${timeoutMs}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return {
    async complete(system, user, schema) {
      // En sıkı biçimden başla; sağlayıcı desteklemiyorsa (400/404) bir basamak in.
      // Hangi basamakta olursa olsun çıktı validate.ts'te yeniden doğrulanır.
      const formats: unknown[] = [
        ...(schema ? [{ type: "json_schema", json_schema: schema }] : []),
        { type: "json_object" },
        undefined
      ];
      let response!: Response;
      for (const format of formats) {
        response = await request(system, user, format);
        if (response.ok || (response.status !== 400 && response.status !== 404)) break;
      }
      if (!response.ok) {
        const detail = await Promise.resolve().then(() => response.json()).then((body) => body?.error?.message, () => undefined);
        throw new Error(`HTTP Error: ${response.status} ${detail ? String(detail).slice(0, 160) : response.statusText}`);
      }
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.length === 0) {
        throw new Error("LLM boş cevap döndürdü");
      }
      return stripFence(content);
    }
  };
}
