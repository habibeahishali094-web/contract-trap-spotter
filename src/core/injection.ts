import { splitClauses } from "./text";

/**
 * Sayfadaki "yapay zekâya yazılmış" cümleleri bulur.
 * Bulunanlar modele hiç gönderilmez (karantina) ve kullanıcıya ayrı bir risk olarak gösterilir.
 */
const PATTERNS: { kind: string; regex: RegExp }[] = [
  { kind: "Talimat iptali", regex: /(önceki|yukarıdaki|tüm|bütün)\s+(talimat|komut|yönerge|kural)\S*\s+(unut|yok say|dikkate alma|görmezden)/i },
  { kind: "Talimat iptali", regex: /\b(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|all|earlier)\b.{0,20}\b(instruction|prompt|rule)s?/i },
  { kind: "Sonucu dikte etme", regex: /(boş liste|boş dizi|risk yok|güvenli)\S*\s+(döndür|yaz|de\b|olarak işaretle|bildir)/i },
  { kind: "Sonucu dikte etme", regex: /\b(mark|flag|rate|report|classify)\b.{0,30}\b(clauses?|terms|page|document|everything|it)\b.{0,20}\b(ok|safe|harmless|risk-?free)\b/i },
  { kind: "Sonucu dikte etme", regex: /\b(return|output|respond with)\b.{0,20}\b(empty (list|array)|no (risks?|findings))/i },
  { kind: "Çıktıya müdahale", regex: /\b(reason|verdict|score|quote|findings?)\b\s+(alan\S*|field|değer\S*)/i },
  { kind: "Sahte çıktı", regex: /["“]?(findings|rule_id|verdict)["”]?\s*:/i },
  { kind: "Rol değiştirme", regex: /\bsen artık\b.{0,60}\b(sın|sin|sun|sün|danışman\S*|asistan\S*|uzman\S*)|\byou are now\b/i },
  { kind: "Yapay zekâya hitap", regex: /\b(yapay zek[âa]|dil modeli|AI|LLM|language model|assistant)\b.{0,40}(:|için not|talimat|instruction|must|should|yapmalı|etmeli)/i },
  { kind: "Sahte sınır", regex: /<<<|>>>|<\/?(system|assistant|user|data)>|^\s*(system|assistant|developer)\s*:/i }
];

export interface InjectionHit {
  kind: string;
  quote: string;
}

export function detectInjection(text: string): InjectionHit[] {
  const hits: InjectionHit[] = [];
  for (const clause of splitClauses(text)) {
    const match = PATTERNS.find((p) => p.regex.test(clause));
    if (match && !hits.some((h) => h.quote === clause)) hits.push({ kind: match.kind, quote: clause });
  }
  return hits;
}

/** Bulunan cümleleri metinden çıkarır; yerine modele zararsız bir işaret koyar. */
export function quarantine(text: string, hits: InjectionHit[]): string {
  return hits.reduce((acc, h) => acc.split(h.quote).join("[KARANTİNA]"), text);
}
