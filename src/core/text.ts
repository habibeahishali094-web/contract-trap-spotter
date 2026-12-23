/** Karşılaştırma için: harf, boşluk, tırnak ve tire farklarını yok sayar. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[‘’‛`´]/g, "'")
    .replace(/[“”„«»]/g, '"')
    .replace(/[‐‑–—]/g, "-")
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ")
    .trim();
}

/** Metni maddelere (cümlelere) böler. "T.C." ve "3." gibi noktalar cümle sonu sayılmaz. */
export function splitClauses(text: string): string[] {
  return text
    .split(/(?<=[.!?]["”’)]?)(?<!(?:^|[\s.(])[A-ZÇĞİÖŞÜ]\.)(?<!(?:^|\n)\s*\d{1,2}\.)\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** İki alıntı aynı maddeden mi? Biri diğerini içeriyorsa evet. */
export function sameClause(a: string, b: string): boolean {
  const x = normalizeText(a);
  const y = normalizeText(b);
  return x.length > 0 && y.length > 0 && (x.includes(y) || y.includes(x));
}

/** Başlık mı? Kısa ve cümle sonu işareti yok: "Bu Koşullara Yönelik Değişiklikler". */
export function isHeading(clause: string): boolean {
  return !/[.!?:;…]["”’)]*$/.test(clause) && clause.split(/\s+/).length <= 10;
}
