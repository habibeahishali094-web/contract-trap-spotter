import { findingSchema, type Finding } from "./schema";
import type { Rule } from "./rules";
import { normalizeText } from "./text";

export interface ValidationResult {
  valid: Finding[];
  rejected: { finding: unknown; reason: string }[];
}

export function displayLevel(finding: Finding): "risk" | "unsure_as_risk" | "ok" {
  if (finding.verdict === "risk") return "risk";
  if (finding.verdict === "unsure") return "unsure_as_risk";
  return "ok";
}

export function validate(rawLlmOutput: string, pageText: string, rules: Rule[]): ValidationResult {
  const result: ValidationResult = { valid: [], rejected: [] };
  
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawLlmOutput);
  } catch (error) {
    return result; // a. JSON parse edilemiyor
  }

  if (typeof parsedJson !== "object" || parsedJson === null || !("findings" in parsedJson) || !Array.isArray((parsedJson as Record<string, unknown>).findings)) {
    return result;
  }

  const findings = (parsedJson as Record<string, unknown>).findings as unknown[];
  const ruleIds = new Set(rules.map(r => r.id));
  const normalizedPageText = normalizeText(pageText);

  for (const rawFinding of findings) {
    // b. zod şemasına uyuyor mu
    const parseResult = findingSchema.safeParse(rawFinding);
    if (!parseResult.success) {
      result.rejected.push({ finding: rawFinding, reason: "invalid_schema" });
      continue;
    }

    const finding = parseResult.data;

    // c. rule_id, rules listesinde var mı
    if (!ruleIds.has(finding.rule_id)) {
      result.rejected.push({ finding, reason: "unknown_rule_id" });
      continue;
    }

    // d. verdict "risk" veya "unsure" ise quote ZORUNLU
    if (finding.verdict === "risk" || finding.verdict === "unsure") {
      if (!finding.quote) {
        result.rejected.push({ finding, reason: "quote_missing" });
        continue;
      }
      
      const normalizedQuote = normalizeText(finding.quote);
      if (normalizedQuote.length < 8) {
        result.rejected.push({ finding, reason: "quote_too_short" });
        continue;
      }

      if (!normalizedPageText.includes(normalizedQuote)) {
        result.rejected.push({ finding, reason: "quote_not_found" });
        continue;
      }
    }

    // e. verdict "ok" ise quote zorunlu değil
    result.valid.push(finding);
  }

  return result;
}
