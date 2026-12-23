import type { Rule } from "./rules";
import { normalizeText, splitClauses } from "./text";

export interface Hit {
  rule_id: string;
  quote: string;
  pattern: string;
}

function compile(patterns: string[] | undefined): { source: string; regex: RegExp }[] {
  return (patterns ?? []).flatMap((source) => {
    try {
      return [{ source, regex: new RegExp(source, "i") }];
    } catch {
      return []; // Bozuk kalıp taramayı durdurmaz.
    }
  });
}

/** Kalıp tanığı: ağ gerektirmez, aynı metinde her zaman aynı sonucu verir. */
export function patternScan(pageText: string, rules: Rule[]): Hit[] {
  // Türkçe büyük/küçük harf için hem orijinal hem normalize edilmiş cümlede aranır.
  // Dört kelimeden kısa parçalar başlıktır ("Otomatik yenileme"), madde değil.
  const clauses = splitClauses(pageText).filter((c) => c.split(/\s+/).length > 3).map((quote) => ({ quote, normalized: normalizeText(quote) }));
  const hits: Hit[] = [];

  for (const rule of rules) {
    const patterns = compile(rule.patterns);
    const excludes = compile(rule.exclude);
    const seen = new Set<string>();

    for (const { quote, normalized } of clauses) {
      if (seen.has(normalized)) continue;
      const matches = (regex: RegExp) => regex.test(quote) || regex.test(normalized);
      const match = patterns.find((p) => matches(p.regex));
      if (!match || excludes.some((e) => matches(e.regex))) continue;
      seen.add(normalized);
      hits.push({ rule_id: rule.id, quote, pattern: match.source });
    }
  }
  return hits;
}
