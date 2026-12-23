import rulesJson from "./rules.json";

export interface Rule {
  id: string;
  title: string;
  source: "kvkk" | "custom";
  severity: "low" | "medium" | "high";
  description: string;
  patterns?: string[];
  /** Kalıp tutsa bile cümleyi temize çıkaran ifadeler ("paylaşmayız" gibi). */
  exclude?: string[];
  examples: string[];
  /** Sade Türkçe açıklama: LLM olmadan da gösterilir. */
  plain?: string;
  /** Kullanıcının atabileceği adım. Hukuki tavsiye değildir. */
  action?: string;
}

export const RULES = rulesJson as Rule[];
