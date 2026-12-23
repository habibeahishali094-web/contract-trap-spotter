import type { Rule } from "./rules";
import { llmJsonSchema, type Finding } from "./schema";
import type { LlmClient } from "../llm/client";
import { jevConfirm, jevScan, mapLimit, type JevClient } from "../llm/jev";
import { maskPII } from "./mask";
import { patternScan } from "./scan";
import { chunkText } from "./chunk";
import { buildPrompt } from "./prompt";
import { validate } from "./validate";
import { mergeFindings, type JevVote, type JudgedFinding } from "./merge";
import { detectInjection, quarantine, type InjectionHit } from "./injection";
import { findContradictions, type Contradiction } from "./promise";
import { riskScore, type RiskScore } from "./score";
import { isHeading, splitClauses } from "./text";

export type StageStatus = "ok" | "partial" | "failed" | "off";

export interface AnalyzeResult {
  findings: JudgedFinding[];
  rejected: { finding: unknown; reason: string }[];
  maskedStats: { type: string; count: number }[];
  llmStatus: StageStatus;
  jevStatus: StageStatus;
  injections: (InjectionHit & { hidden: boolean })[];
  contradictions: Contradiction[];
  score: RiskScore;
  /** Gözle görünmeyen veya katlanmış bölümde riskli görünen maddeler. Skora girmez, kullanıcı uyarılır. */
  hiddenRisks: string[];
  /** LLM'in cevap veremediği parçaların hata sebepleri. */
  llmErrors: string[];
  stats: { clauses: number; sentToLlm: number };
}

export interface AnalyzeOptions {
  /** Sayfada olup gözle görünmeyen metin. Modele gönderilmez; gizli talimat ve gizli madde aramak için kullanılır. */
  hiddenText?: string;
  jev?: JevClient | null;
  /** Yalnızca injection testinde kapatılır: modelin tek başına ne kadar dayandığını ölçmek için. */
  quarantine?: boolean;
  /** Yalnızca eval'de eşik taraması için değiştirilir. */
  jevSolo?: number;
}

export async function analyze(pageText: string, rules: Rule[], client: LlmClient | null, options: AnalyzeOptions = {}): Promise<AnalyzeResult> {
  // 1. Kişisel veri maskelenir: bundan sonrası TCKN, IBAN, telefon, e-posta görmez.
  const { masked, found: maskedStats } = maskPII(pageText);

  // 2. Yapay zekâya yazılmış cümleler ayrılır; modele giden metinde yer almazlar.
  const visible = detectInjection(masked);
  const hiddenMasked = maskPII(options.hiddenText ?? "").masked;
  const hidden = detectInjection(hiddenMasked);
  const injections = [...visible.map((h) => ({ ...h, hidden: false })), ...hidden.map((h) => ({ ...h, hidden: true }))];
  const safeText = options.quarantine === false ? masked : quarantine(masked, visible);

  // 3. Kalıp tanığı karantinasız metne bakar: saldırgan, riskli maddeye talimat ekleyip onu gizleyemez.
  const hits = patternScan(masked, rules);
  const clauses = splitClauses(safeText);

  // 4. Jev (hızlı refleks): her maddeyi eler, şüphelileri LLM'e bırakır.
  let jevStatus: StageStatus = "off";
  let jevVotes: JevVote[] = [];
  let contradictions = findContradictions(masked, hits);
  let llmText = safeText;
  if (options.jev) {
    try {
      const scan = await jevScan(options.jev, clauses.filter((c) => c.length >= 25 && !isHeading(c)), rules);
      jevVotes = scan.votes;
      contradictions = await jevConfirm(options.jev, contradictions);
      const suspects = new Set([...scan.suspects, ...hits.map((h) => h.quote)]);
      llmText = clauses.filter((c) => suspects.has(c)).join("\n");
      jevStatus = "ok";
    } catch {
      jevStatus = "failed"; // Jev yoksa LLM metnin tamamını okur.
    }
  }

  // 5. LLM (yavaş düşünme): açıklama yazar, birebir alıntı vermek zorundadır.
  const llm = client ? await runLlm(client, llmText, safeText, rules) : { valid: [], rejected: [], errors: [], status: "off" as const };

  // 6. Üç tanık birleşir, skor aralığı hesaplanır.
  const findings = mergeFindings(llm.valid, hits, rules, jevVotes, options.jevSolo);
  return {
    findings,
    rejected: llm.rejected,
    maskedStats,
    llmStatus: llm.status,
    jevStatus,
    injections,
    contradictions,
    score: riskScore(findings, contradictions, injections, rules),
    hiddenRisks: [...new Set(patternScan(quarantine(hiddenMasked, hidden), rules).map((h) => h.quote))],
    llmErrors: llm.errors,
    stats: { clauses: clauses.length, sentToLlm: client ? splitClauses(llmText).length : 0 }
  };
}

/** Uzun parçalarda model cevabı yarıda kesiliyor; küçük parça hem hızlı hem güvenilir. */
const LLM_CHUNK = 3000;

async function runLlm(client: LlmClient, text: string, source: string, rules: Rule[]) {
  const schema = llmJsonSchema(rules);
  const errors: string[] = [];
  const results = await mapLimit(chunkText(text, LLM_CHUNK), 2, async (chunk) => {
    const { system, user } = buildPrompt(chunk, rules);
    let reason = "";
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const raw = await client.complete(system, user, schema);
        const root = JSON.parse(raw);
        if (typeof root !== "object" || root === null || !Array.isArray(root.findings)) throw new Error("JSON kökü beklenen biçimde değil");
        const checked = validate(raw, source, rules);
        const allBroken = checked.valid.length === 0 && checked.rejected.length > 0 && checked.rejected.every((r) => r.reason === "invalid_schema");
        if (allBroken) throw new Error("bulguların hiçbiri şemaya uymuyor");
        return checked;
      } catch (error) {
        reason = error instanceof SyntaxError ? "bozuk veya yarım JSON" : error instanceof Error ? error.message : String(error);
        // Hız veya eşzamanlı bakiye sınırında hemen tekrar denemek boşa gider.
        if (attempt === 1 && /\b(429|402)\b/.test(reason)) await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
    errors.push(reason);
    return null;
  });

  const done = results.filter((r) => r !== null);
  const valid: Finding[] = done.flatMap((r) => r.valid);
  const status: StageStatus = done.length === results.length ? "ok" : done.length === 0 ? "failed" : "partial";
  return { valid, rejected: done.flatMap((r) => r.rejected), errors, status };
}
