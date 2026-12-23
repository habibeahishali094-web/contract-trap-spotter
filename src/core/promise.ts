import type { Hit } from "./scan";
import { normalizeText, sameClause, splitClauses } from "./text";

/**
 * Vaat ↔ Madde: sayfanın parlak vaadi ile küçük yazıdaki maddeyi yan yana koyar.
 * İki taraf da orijinal metinden alıntıdır; biri yoksa çelişki de yoktur.
 */
export interface Contradiction {
  topic: string;
  promise: string;
  clause: string;
  rule_id: string;
  /** Jev iki cümlenin çeliştiğini doğruladıysa true. */
  confirmed: boolean;
}

interface Topic {
  topic: string;
  promise: RegExp;
  rules: string[];
  clause?: RegExp;
}

const TOPICS: Topic[] = [
  {
    topic: "Kolay iptal",
    promise: /(istedi[ğg]\S+ (zaman|an)|diledi[ğg]\S+ (zaman|an)|tek t[ıi]kla|an[ıi]nda|kolayca)( \S+){0,5} (iptal|ayr[ıi]l|sonland[ıi]r)|iptal( \S+){0,4} (kolay|tek t[ıi]k)|cancel( \S+){0,6} (at )?any ?time|which you can do at any time/i,
    rules: ["cancel_barrier"]
  },
  {
    topic: "Ücretsiz",
    promise: /(tamamen|tümüyle|her zaman|sonsuza dek|gün|ay|hafta) ücretsiz|ücretsiz (dene|başla)|gizli (ücret|masraf) yok|(free|free trial) (for|forever)/i,
    rules: ["auto_renewal"],
    clause: /(start charging|ücretli\S* (geç|dönüş)|charging fees)/i
  },
  {
    topic: "Süreklilik",
    promise: /ömür boyu|sonsuza (dek|kadar)|until the end of the internet|lifetime/i,
    rules: [],
    clause: /(hizmet\S*|servis\S*)( \S+){0,8} (durdurabil|sonlandırabil|kaldırabil)|(modify or discontinue|discontinue, )/i
  },
  {
    topic: "Veri gizliliği",
    promise: /(veri|bilgi)\S*( \S+){0,8} (asla|hiçbir zaman|kimseyle)( \S+){0,6} (paylaşma|satma|verme)|\b(never|do not|don't) share( \S+){0,4} (data|information)/i,
    rules: ["custom_third_party_share", "kvkk_explicit_consent"]
  },
  {
    topic: "Para iadesi",
    promise: /(koşulsuz|tam|garantili) (para )?iade|para iade garantisi|money[- ]back|full refund/i,
    rules: ["no_refund"]
  },
  {
    topic: "Sabit fiyat",
    promise: /(fiyat|ücret)\S*( \S+){0,5} (değişmez|artmaz|sabit|garanti)|price (lock|guarantee)/i,
    rules: ["unilateral_change"]
  }
];

export function findContradictions(text: string, hits: Hit[]): Contradiction[] {
  const clauses = splitClauses(text);
  const result: Contradiction[] = [];

  for (const t of TOPICS) {
    const matches = (r: RegExp, s: string) => r.test(s) || r.test(normalizeText(s));
    const promises = clauses.filter((c) => matches(t.promise, c));
    if (promises.length === 0) continue;

    const against = [
      ...hits.filter((h) => t.rules.includes(h.rule_id)),
      ...(t.clause ? clauses.filter((c) => matches(t.clause!, c)).map((quote) => ({ rule_id: "unilateral_change", quote, pattern: "" })) : [])
    ];
    for (const hit of against) {
      const promise = promises.find((p) => !sameClause(p, hit.quote));
      if (promise) {
        result.push({ topic: t.topic, promise, clause: hit.quote, rule_id: hit.rule_id, confirmed: false });
        break; // Konu başına en fazla bir çift: rapor okunur kalsın.
      }
    }
  }
  return result;
}
