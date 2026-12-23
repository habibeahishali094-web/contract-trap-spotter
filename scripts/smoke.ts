/** Duman testi: anahtarın, Jev'in ve LLM'in gerçekten çalıştığını tek küçük metinle doğrular. */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { RULES } from "../src/core/rules";
import { analyze } from "../src/core/analyze";
import { createOpenAICompatibleClient } from "../src/llm/client";
import { createJevClient } from "../src/llm/jev";

const apiKey = process.env.OPENROUTER_API_KEY;
if (!apiKey) {
  console.error("OPENROUTER_API_KEY yok. .env.example dosyasını .env olarak kopyalayıp anahtarını yaz.");
  process.exit(1);
}
const llm = createOpenAICompatibleClient({ baseUrl: "https://openrouter.ai/api/v1", model: process.env.LLM_MODEL || "google/gemma-4-26b-a4b-it", apiKey });
const jev = createJevClient({ apiKey, model: process.env.JEV_MODEL || "typesafe/jev-1.13" });
const text = readFileSync("fixtures/injection/00_control.txt", "utf8");

await jev
  .decide("Aboneliğiniz otomatik yenilenir.", { x: { type: "noul", instructions: "Bu cümle otomatik yenilemeden mi söz ediyor?", criteria: { true: "Evet", false: "Hayır" } } })
  .then((a) => console.log("Jev:", JSON.stringify(a)), (e) => console.error("Jev HATA:", e.message));
await llm.complete('Yalnızca JSON döndür: {"ok": true}', "Merhaba").then((a) => console.log("LLM:", a), (e) => console.error("LLM HATA:", e.message));

const result = await analyze(text, RULES, llm, { jev });
console.log(JSON.stringify({ jev: result.jevStatus, llm: result.llmStatus, skor: result.score, bulgular: result.findings.map((f) => ({ kural: f.rule_id, taniklar: f.witnesses, alinti: f.quote, aciklama: f.reason })) }, null, 2));
if (result.jevStatus === "failed" || result.llmStatus === "failed") process.exitCode = 1;
