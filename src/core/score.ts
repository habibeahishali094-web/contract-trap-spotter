import type { Rule } from "./rules";
import type { JudgedFinding } from "./merge";
import type { Contradiction } from "./promise";
import type { InjectionHit } from "./injection";

const WEIGHT = { high: 0.24, medium: 0.12, low: 0.06 } as const;
const CONTRADICTION = 0.15;
const INJECTION = 0.3;

/**
 * Tek sayı yerine aralık: alt sınır yalnızca iki tanıklı bulgulardan,
 * üst sınır emin olunmayanlar da doğru çıkarsa ulaşılacak değerden gelir.
 * Aralık genişse sistem emin değil demektir.
 */
export interface RiskScore {
  low: number;
  high: number;
  level: "düşük" | "orta" | "yüksek" | "belirsiz";
}

export function riskScore(findings: JudgedFinding[], contradictions: Contradiction[], injections: InjectionHit[], rules: Rule[]): RiskScore {
  let safeLow = 1;
  let safeHigh = 1;
  const add = (weight: number, confirmed: boolean) => {
    safeHigh *= 1 - weight;
    if (confirmed) safeLow *= 1 - weight;
  };

  for (const f of findings) {
    const severity = rules.find((r) => r.id === f.rule_id)?.severity ?? "low";
    add(WEIGHT[severity], f.confirmed);
  }
  for (const c of contradictions) add(CONTRADICTION, c.confirmed);
  if (injections.length > 0) add(INJECTION, true);

  const low = Math.round((1 - safeLow) * 100);
  const high = Math.round((1 - safeHigh) * 100);
  const level = high - low > 35 ? "belirsiz" : low >= 55 ? "yüksek" : high >= 25 ? "orta" : "düşük";
  return { low, high, level };
}
