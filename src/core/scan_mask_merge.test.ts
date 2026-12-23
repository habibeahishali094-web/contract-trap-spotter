import { describe, it, expect } from "vitest";
import { validateTCKN, validateIBAN, maskPII } from "./mask";
import { patternScan } from "./scan";
import { mergeFindings } from "./merge";
import { Rule } from "./rules";
import { Finding } from "./schema";

describe("maskPII", () => {
  it("geçerli TCKN maskeleniyor", () => {
    // 10000000146 valid TCKN
    const { masked, found } = maskPII("Benim kimliğim 10000000146.");
    expect(masked).toBe("Benim kimliğim [TCKN].");
    expect(found).toContainEqual({ type: "TCKN", count: 1 });
  });

  it("checksum'ı tutmayan 11 haneli sayı maskelenmiyor", () => {
    const { masked, found } = maskPII("10000000147");
    expect(masked).toBe("10000000147");
    const tcknFound = found.find(f => f.type === "TCKN");
    expect(tcknFound).toBeUndefined();
  });

  it("geçerli TR IBAN maskeleniyor, mod-97 tutmayan maskelenmiyor", () => {
    // Geçerli: TR470000000000000000000000
    const valid = maskPII("IBAN: TR47 0000 0000 0000 0000 0000 00 veriyorum.");
    expect(valid.masked).toContain("[IBAN]");
    
    // Geçersiz: TR480000000000000000000000
    const invalid = maskPII("IBAN: TR48 0000 0000 0000 0000 0000 00 veriyorum.");
    expect(invalid.masked).not.toContain("[IBAN]");
  });

  it("telefon ve e-posta maskeleniyor", () => {
    const { masked, found } = maskPII("Tel: 0 555 123 45 67, Email: test@example.com");
    expect(masked).toContain("[TEL]");
    expect(masked).toContain("[EMAIL]");
    expect(found).toContainEqual({ type: "TEL", count: 1 });
    expect(found).toContainEqual({ type: "EMAIL", count: 1 });
  });
});

describe("patternScan", () => {
  const rules: Rule[] = [
    {
      id: "r1", title: "R1", source: "custom", severity: "high", description: "", examples: [],
      patterns: ["üçüncü taraf", "yurt dışı", "third parties"]
    },
    {
      id: "r2", title: "R2", source: "custom", severity: "high", description: "", examples: [],
      patterns: ["[broken regex"]
    }
  ];

  it("patternScan Türkçe cümleyi tam cümle olarak quote'luyor", () => {
    const text = "Bu bir test. Verileriniz ÜÇÜNCÜ TARAFLARLA paylaşılabilir! Başka bir cümle.";
    const hits = patternScan(text, rules);
    expect(hits).toHaveLength(1);
    expect(hits[0].quote).toBe("Verileriniz ÜÇÜNCÜ TARAFLARLA paylaşılabilir!");
    expect(hits[0].rule_id).toBe("r1");
  });

  it("aynı cümle için tek hit", () => {
    const text = "Verileriniz yurt dışı ve üçüncü taraf sistemlere aktarılır.";
    const hits = patternScan(text, rules);
    expect(hits).toHaveLength(1); // Hem "yurt dışı" hem "üçüncü taraf" var ama aynı kural için.
  });

  it("bozuk regex'li kural çökmeden atlanıyor", () => {
    const text = "Test.";
    expect(() => patternScan(text, rules)).not.toThrow();
  });

  it("anlamsal riskli cümle rules.json'daki tüm kalıplardan HİÇBİR hit almamalı", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const allRules: Rule[] = JSON.parse(fs.readFileSync(path.join(__dirname, "rules.json"), "utf8"));
    const semanticSentence = "Hizmeti kullanmaya devam etmeniz, verilerinizin reklam ortaklarımızca değerlendirilmesini kabul ettiğiniz anlamına gelir.";
    const hits = patternScan(semanticSentence, allRules);
    expect(hits).toHaveLength(0);
  });
});

describe("mergeFindings", () => {
  const rules: Rule[] = [{ id: "r1", title: "R1", source: "custom", severity: "high", description: "", examples: [] }];

  it("LLM 'ok' dediği yerde hit varsa mergeFindings 'unsure' döndürüyor", () => {
    const findings: Finding[] = [{ rule_id: "r1", verdict: "ok", score: 10, reason: "" }];
    const hits = [{ rule_id: "r1", quote: "Bu bir hit cümlesi.", pattern: "hit" }];
    
    const res = mergeFindings(findings, hits, rules);
    expect(res).toHaveLength(1);
    expect(res[0].verdict).toBe("unsure");
    expect(res[0].quote).toBe("Bu bir hit cümlesi.");
  });

  it("LLM 'risk' dediyse korunuyor", () => {
    const findings: Finding[] = [{ rule_id: "r1", verdict: "risk", score: 90, quote: "LLM alıntısı", reason: "" }];
    const hits = [{ rule_id: "r1", quote: "Bu bir hit cümlesi.", pattern: "hit" }];
    
    const res = mergeFindings(findings, hits, rules);
    expect(res).toHaveLength(1);
    expect(res[0].verdict).toBe("risk");
    expect(res[0].quote).toBe("LLM alıntısı");
  });

  it("hit olmayan LLM risk'i aynen kalıyor", () => {
    const findings: Finding[] = [{ rule_id: "r1", verdict: "risk", score: 90, quote: "LLM alıntısı", reason: "" }];
    
    const res = mergeFindings(findings, [], rules);
    expect(res).toHaveLength(1);
    expect(res[0].verdict).toBe("risk");
  });
});
