import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { LlmClient } from "../src/llm/client";
import type { JevClient } from "../src/llm/jev";

/**
 * Model cevaplarını diske kaydeder. Aynı istek ikinci kez para harcamaz ve
 * raporu inceleyen biri anahtarı olmadan aynı sonuca ulaşabilir.
 */
export class ModelCache {
  private readonly data: Record<string, unknown>;
  hits = 0;
  calls = 0;

  constructor(private readonly path: string) {
    this.data = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  }

  get size(): number {
    return Object.keys(this.data).length;
  }

  private async through<T>(request: unknown, call: (() => Promise<T>) | null): Promise<T> {
    // Ayraçtaki rastgele kod her seferinde değişir; anahtara katılmaz.
    const text = JSON.stringify(request).replace(/<<<(DATA|END)-[0-9a-f]+>>>/g, "<<<$1>>>");
    const key = createHash("sha256").update(text).digest("hex").slice(0, 24);
    if (key in this.data) {
      this.hits++;
      return this.data[key] as T;
    }
    if (!call) throw new Error("kayıtlı cevap yok ve anahtar girilmemiş");
    this.calls++;
    const value = await call();
    this.data[key] = value;
    writeFileSync(this.path, JSON.stringify(this.data, null, 1));
    return value;
  }

  llm(model: string, client: LlmClient | null): LlmClient {
    return { complete: (system, user, schema) => this.through({ model, system, user, schema }, client && (() => client.complete(system, user, schema))) };
  }

  jev(model: string, client: JevClient | null): JevClient {
    return { decide: (state, questions) => this.through({ model, state, questions }, client && (() => client.decide(state, questions))) };
  }
}
