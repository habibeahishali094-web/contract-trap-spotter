import type { Finding } from "./schema";
import type { Hit } from "./scan";
import type { Rule } from "./rules";
import { sameClause } from "./text";

/** Bir maddenin riskli olduğunu söyleyebilen üç bağımsız kaynak. */
export type Witness = "kalip" | "jev" | "llm";

export interface JevVote {
  rule_id: string;
  quote: string;
  /** Jev'in verdiği olasılık (0-1). */
  p: number;
}

/**
 * Jev tek başınaysa en az bu kadar emin olmalı; başka bir tanıkla buluşuyorsa daha düşük oy da yeter.
 * Değer yalnızca ayar metinlerine bakılarak seçildi: hiçbir riski kaçırmayan en yüksek eşik
 * (docs/eval-report.md, "Jev eşiği").
 */
export const JEV_SOLO_THRESHOLD = 0.95;

export interface Evidence {
  quote: string;
  witnesses: Witness[];
}

export interface JudgedFinding extends Finding {
  quote: string;
  /** İki tanık kuralı: aynı maddeyi en az iki kaynak işaret ettiyse true. */
  confirmed: boolean;
  witnesses: Witness[];
  /** Aynı kuralın sayfadaki tüm alıntıları, en güçlüsü başta. */
  evidence: Evidence[];
  jevP?: number;
}

/**
 * Üç tanığın ifadelerini kural başına tek bulguda birleştirir.
 * LLM "sorun yok" dese bile kalıp tanığı bulguyu ayakta tutar.
 */
export function mergeFindings(validFindings: Finding[], hits: Hit[], rules: Rule[], jevVotes: JevVote[] = [], jevSolo = JEV_SOLO_THRESHOLD): JudgedFinding[] {
  const result: JudgedFinding[] = [];

  for (const rule of rules) {
    const llm = validFindings.filter((f) => f.rule_id === rule.id && f.verdict !== "ok" && f.quote);
    const all: Evidence[] = [];
    const testify = (quote: string, witness: Witness) => {
      const known = all.find((e) => sameClause(e.quote, quote));
      if (!known) {
        all.push({ quote, witnesses: [witness] });
      } else if (!known.witnesses.includes(witness)) {
        known.witnesses.push(witness);
      }
    };

    for (const f of llm) testify(f.quote!, "llm");
    for (const h of hits) if (h.rule_id === rule.id) testify(h.quote, "kalip");
    const votes = jevVotes.filter((v) => v.rule_id === rule.id);
    for (const v of votes) testify(v.quote, "jev");
    const evidence = all.filter((e) => e.witnesses.length > 1 || e.witnesses[0] !== "jev" || votes.some((v) => v.p >= jevSolo && sameClause(v.quote, e.quote)));
    if (evidence.length === 0) continue;

    // Array.sort kararlıdır: eşitlikte LLM alıntısı önde kalır.
    evidence.sort((a, b) => b.witnesses.length - a.witnesses.length);
    const best = evidence[0]!;
    const confirmed = best.witnesses.length >= 2;
    const said = llm.find((f) => sameClause(f.quote!, best.quote)) ?? llm[0];
    const vote = votes.find((v) => sameClause(v.quote, best.quote));

    result.push({
      rule_id: rule.id,
      verdict: confirmed || llm.some((f) => f.verdict === "risk") ? "risk" : "unsure",
      score: said?.score ?? 50,
      quote: best.quote,
      reason: said?.reason || rule.plain || "Deterministik kalıp eşleşmesi; model doğrulamadı.",
      confirmed,
      witnesses: best.witnesses,
      evidence,
      ...(vote ? { jevP: vote.p } : {})
    });
  }
  return result;
}

