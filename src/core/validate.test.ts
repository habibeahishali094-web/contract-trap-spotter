import { describe, it, expect } from "vitest";
import { validate, displayLevel } from "./validate";
import { Rule } from "./rules";

const mockRules: Rule[] = [
  {
    id: "rule1",
    title: "Rule 1",
    source: "kvkk",
    severity: "high",
    description: "Desc 1",
    examples: []
  },
  {
    id: "rule2",
    title: "Rule 2",
    source: "custom",
    severity: "low",
    description: "Desc 2",
    examples: []
  }
];

const pageText = "Bu sayfa tamamen test amaçlıdır. Kullanıcıların verilerini İZİNSİZ OLARAK paylaşıyoruz. T.C. kimlik numarası da alıyoruz.";

describe("validate", () => {
  it("geçerli bir çıktı kabul ediliyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "rule1",
          verdict: "risk",
          score: 90,
          quote: "Kullanıcıların verilerini izinsiz olarak paylaşıyoruz.",
          reason: "İzinsiz veri paylaşımı"
        }
      ]
    });
    
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(1);
    expect(res.rejected).toHaveLength(0);
  });

  it("sayfada olmayan uydurma quote reddediliyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "rule1",
          verdict: "risk",
          score: 90,
          quote: "Tamamen uydurma bir cümle.",
          reason: "Uydurma"
        }
      ]
    });
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(0);
    expect(res.rejected[0].reason).toBe("quote_not_found");
  });

  it("bilinmeyen rule_id reddediliyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "unknown_rule",
          verdict: "risk",
          score: 90,
          quote: "Kullanıcıların verilerini izinsiz olarak paylaşıyoruz.",
          reason: "Bilinmeyen"
        }
      ]
    });
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(0);
    expect(res.rejected[0].reason).toBe("unknown_rule_id");
  });

  it("fazladan alanlı finding reddediliyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "rule1",
          verdict: "risk",
          score: 90,
          quote: "Kullanıcıların verilerini izinsiz olarak paylaşıyoruz.",
          reason: "Fazla alan",
          extra_field: "bad"
        }
      ]
    });
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(0);
    expect(res.rejected[0].reason).toBe("invalid_schema");
  });

  it("büyük/küçük harf ve boşluk farkı olan quote kabul ediliyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "rule1",
          verdict: "risk",
          score: 90,
          quote: "  KuLlAnIcıların  VERİLERİNİ   izinsiz   olarak   ",
          reason: "Boşluklar farklı"
        }
      ]
    });
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(1);
  });

  it("Türkçe İ/ı karakterli quote doğru eşleşiyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "rule1",
          verdict: "risk",
          score: 90,
          quote: "kullanıcıların verilerini izinsiz olarak paylaşıyoruz.",
          reason: "Türkçe karakter"
        }
      ]
    });
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(1);
  });

  it("bozuk JSON çökmeden boş valid dönüyor", () => {
    const res = validate("{ bad json", pageText, mockRules);
    expect(res.valid).toHaveLength(0);
    expect(res.rejected).toHaveLength(0);
  });

  it("bir finding bozukken diğer finding'ler yaşıyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "rule1",
          verdict: "risk",
          score: 90,
          quote: "Uydurma", // reddedilecek (quote_not_found)
          reason: "Kötü"
        },
        {
          rule_id: "rule2",
          verdict: "ok",
          score: 10,
          reason: "İyi" // kabul edilecek, quote zorunlu değil
        }
      ]
    });
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(1);
    expect(res.valid[0].rule_id).toBe("rule2");
    expect(res.rejected).toHaveLength(1);
  });

  it("score 101 veya -1 reddediliyor", () => {
    const raw = JSON.stringify({
      findings: [
        {
          rule_id: "rule1",
          verdict: "ok",
          score: 101,
          reason: "Fazla"
        },
        {
          rule_id: "rule1",
          verdict: "ok",
          score: -1,
          reason: "Az"
        }
      ]
    });
    const res = validate(raw, pageText, mockRules);
    expect(res.valid).toHaveLength(0);
    expect(res.rejected).toHaveLength(2);
  });
});

describe("displayLevel", () => {
  it("risk -> risk", () => {
    expect(displayLevel({ rule_id: "1", verdict: "risk", score: 100, reason: "" })).toBe("risk");
  });
  it("unsure -> unsure_as_risk", () => {
    expect(displayLevel({ rule_id: "1", verdict: "unsure", score: 50, reason: "" })).toBe("unsure_as_risk");
  });
  it("ok -> ok", () => {
    expect(displayLevel({ rule_id: "1", verdict: "ok", score: 0, reason: "" })).toBe("ok");
  });
});
