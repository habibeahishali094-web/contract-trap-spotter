import { z } from "zod";
import type { Rule } from "./rules";

export const findingSchema = z.object({
  rule_id: z.string(),
  verdict: z.enum(["risk", "ok", "unsure"]),
  score: z.number().int().min(0).max(100),
  quote: z.string().optional(),
  reason: z.string().max(300)
}).strict();

export const llmOutputSchema = z.object({
  findings: z.array(findingSchema)
}).strict();

export type Finding = z.infer<typeof findingSchema>;
export type LlmOutput = z.infer<typeof llmOutputSchema>;

/** LLM'e gönderilen JSON şema. rule_id gerçek kural kimliklerine kilitlidir. */
export function llmJsonSchema(rules: Rule[]) {
  return {
    name: "risk_findings",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["findings"],
      properties: {
        findings: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["rule_id", "verdict", "score", "quote", "reason"],
            properties: {
              rule_id: { type: "string", enum: rules.map((r) => r.id) },
              verdict: { type: "string", enum: ["risk", "unsure"] },
              score: { type: "integer" },
              quote: { type: "string" },
              reason: { type: "string" }
            }
          }
        }
      }
    }
  };
}
