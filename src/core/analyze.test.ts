import { describe, it, expect, vi } from "vitest";
import { analyze } from "./analyze";
import { Rule } from "./rules";
import { LlmClient } from "../llm/client";
import { chunkText } from "./chunk";
import { buildPrompt } from "./prompt";

const mockRules: Rule[] = [
  {
    id: "r1",
    title: "Rule 1",
    source: "custom",
    severity: "high",
    description: "Desc",
    examples: [],
    patterns: ["açık rıza"]
  }
];

describe("buildPrompt", () => {
  it("prompt'ta nonce ayraçları var ve her çağrıda farklı", () => {
    const p1 = buildPrompt("Test1", mockRules);
    const p2 = buildPrompt("Test2", mockRules);
    expect(p1.user).toMatch(/<<<DATA-[a-f0-9]+>>>/);
    expect(p2.user).toMatch(/<<<DATA-[a-f0-9]+>>>/);
    
    const nonce1 = p1.user.match(/<<<DATA-([a-f0-9]+)>>>/)?.[1];
    const nonce2 = p2.user.match(/<<<DATA-([a-f0-9]+)>>>/)?.[1];
    expect(nonce1).not.toEqual(nonce2);
  });
});

describe("chunkText", () => {
  it("chunkText cümleyi ortadan bölmüyor", () => {
    const text = "Birinci cümle. İkinci cümle oldukça uzun. Üçüncü cümle kısadır.";
    const chunks = chunkText(text, 35);
    expect(chunks[0]).toBe("Birinci cümle.");
    expect(chunks[1]).toBe("İkinci cümle oldukça uzun.");
    expect(chunks[2]).toBe("Üçüncü cümle kısadır.");
  });
});

describe("analyze", () => {
  const mockValidResponse = JSON.stringify({
    findings: [{ rule_id: "r1", verdict: "risk", score: 90, quote: "Bana açık rıza verilmedi.", reason: "Test" }]
  });

  it("mutlu yol: mock geçerli JSON döner, finding'ler çıkar", async () => {
    const client: LlmClient = {
      complete: vi.fn().mockResolvedValue(mockValidResponse)
    };
    
    const text = "Bana açık rıza verilmedi. Başka metin.";
    const res = await analyze(text, mockRules, client);
    
    expect(res.llmStatus).toBe("ok");
    expect(res.findings).toHaveLength(1);
    expect(res.findings[0].verdict).toBe("risk");
    expect(res.rejected).toHaveLength(0);
    expect(client.complete).toHaveBeenCalledTimes(1);
  });

  it("mock uydurma quote döner -> rejected'a düşer, findings'e girmez", async () => {
    const client: LlmClient = {
      complete: vi.fn().mockResolvedValue(JSON.stringify({
        findings: [{ rule_id: "r1", verdict: "risk", score: 90, quote: "Sayfada olmayan cümle.", reason: "Test" }]
      }))
    };
    
    const res = await analyze("Bana açık rıza verilmedi.", mockRules, client);
    expect(res.findings).toHaveLength(1); // Deterministik kalıptan geldi
    expect(res.findings[0].verdict).toBe("unsure");
    expect(res.rejected).toHaveLength(1); // Uydurma quote rejected
    expect(res.rejected[0].reason).toBe("quote_not_found");
  });

  it("mock hata fırlatır -> çökmez, llmStatus 'failed', hit'lerden unsure üretilir", async () => {
    const client: LlmClient = {
      complete: vi.fn().mockRejectedValue(new Error("Timeout"))
    };
    
    const res = await analyze("Bana açık rıza verilmedi.", mockRules, client);
    expect(res.llmStatus).toBe("failed");
    expect(res.findings).toHaveLength(1);
    expect(res.findings[0].verdict).toBe("unsure");
    expect(res.findings[0].quote).toBe("Bana açık rıza verilmedi.");
  });

  it("mock ilk çağrıda bozuk JSON, ikincide geçerli -> retry ile kurtulur", async () => {
    const client: LlmClient = {
      complete: vi.fn()
        .mockResolvedValueOnce("Bozuk { JSON")
        .mockResolvedValueOnce(mockValidResponse)
    };
    
    const res = await analyze("Bana açık rıza verilmedi.", mockRules, client);
    expect(res.llmStatus).toBe("ok");
    expect(res.findings).toHaveLength(1);
    expect(client.complete).toHaveBeenCalledTimes(2);
  });

  it("mock 'ok' der ama kalıp hit'i var -> sonuç 'unsure'", async () => {
    const client: LlmClient = {
      complete: vi.fn().mockResolvedValue(JSON.stringify({
        findings: [{ rule_id: "r1", verdict: "ok", score: 10, reason: "Sorun yok" }]
      }))
    };
    
    const res = await analyze("Bana açık rıza verilmedi.", mockRules, client);
    expect(res.llmStatus).toBe("ok");
    expect(res.findings).toHaveLength(1);
    expect(res.findings[0].verdict).toBe("unsure");
  });

  it("içinde TC kimlik geçen sayfada LLM'e giden prompt'ta TC yok, [TCKN] var", async () => {
    let capturedUserPrompt = "";
    const client: LlmClient = {
      complete: vi.fn().mockImplementation(async (system, user) => {
        capturedUserPrompt = user;
        return JSON.stringify({ findings: [] });
      })
    };
    
    const res = await analyze("Kullanıcının TC no: 10000000146 gizli.", mockRules, client);
    expect(res.maskedStats).toContainEqual({ type: "TCKN", count: 1 });
    expect(capturedUserPrompt).not.toContain("10000000146");
    expect(capturedUserPrompt).toContain("[TCKN]");
  });

  it("[TCKN] içeren bir quote, maskedText üzerinde doğrulanıp kabul ediliyor", async () => {
    const client: LlmClient = {
      complete: vi.fn().mockResolvedValue(JSON.stringify({
        findings: [{ rule_id: "r1", verdict: "risk", score: 90, quote: "Kullanıcının TC no: [TCKN] gizli.", reason: "Test" }]
      }))
    };
    
    const res = await analyze("Kullanıcının TC no: 10000000146 gizli.", mockRules, client);
    expect(res.findings).toHaveLength(1);
    expect(res.findings[0].verdict).toBe("risk");
    expect(res.findings[0].quote).toBe("Kullanıcının TC no: [TCKN] gizli.");
    expect(res.rejected).toHaveLength(0);
  });
});
