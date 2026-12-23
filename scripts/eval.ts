/**
 * Mini eval: gerçek sözleşmelerde yakalanan, kaçırılan ve yanlış alarm veren maddeler.
 *   npm run eval              üç yapılandırmayı ölçer; kayıtlı model cevapları yeniden sorulmaz
 *   npm run eval -- --offline yalnızca kalıp tanığını ölçer
 */
import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { RULES } from "../src/core/rules";
import { analyze, type AnalyzeResult } from "../src/core/analyze";
import { JEV_SOLO_THRESHOLD } from "../src/core/merge";
import { normalizeText } from "../src/core/text";
import { createOpenAICompatibleClient } from "../src/llm/client";
import { createJevClient } from "../src/llm/jev";
import { ModelCache } from "./cache";

type Split = "ayar" | "kor1" | "kor2";
interface Gold {
  title: string;
  lang: string;
  split: Split;
  source: string;
  commit: string;
  license: string;
  risks: { rule_id: string; anchor: string }[];
  disputed: string[];
}
interface Row {
  file: string;
  title: string;
  split: string;
  caught: string[];
  missed: string[];
  falseAlarms: string[];
  /** Emin denilip (iki tanık) yanlış çıkanlar. */
  confirmedWrong: number;
  confirmed: number;
  score: string;
  contradictions: AnalyzeResult["contradictions"];
  status: string;
  llmErrors: string[];
  sentToLlm: number;
  clauses: number;
}

const key = process.env.OPENROUTER_API_KEY;
const cache = new ModelCache("eval/cache.json");
const offline = process.argv.includes("--offline") || (!key && cache.size === 0);
const jevModel = process.env.JEV_MODEL || "typesafe/jev-1.13";
const llmModel = process.env.LLM_MODEL || "google/gemma-4-26b-a4b-it";
const jev = offline ? null : cache.jev(jevModel, key ? createJevClient({ apiKey: key, model: jevModel, timeoutMs: 30000 }) : null);
const llm = offline ? null : cache.llm(llmModel, key ? createOpenAICompatibleClient({ baseUrl: "https://openrouter.ai/api/v1", model: llmModel, apiKey: key, timeoutMs: 90000 }) : null);

const configs = [
  { name: "Yalnızca kalıp", jev: null, llm: null },
  ...(offline ? [] : [
    { name: "Kalıp + Jev", jev, llm: null },
    { name: "Kalıp + Jev + LLM", jev, llm }
  ])
];

const short = (s: string) => (s.length > 110 ? `${s.slice(0, 107)}...` : s);
const contains = (quote: string, anchor: string) => normalizeText(quote).includes(normalizeText(anchor));

function grade(file: string, gold: Gold, result: AnalyzeResult): Row {
  const predicted = result.findings.flatMap((f) => f.evidence.map((e) => ({ rule_id: f.rule_id, quote: e.quote, sure: e.witnesses.length >= 2 })));
  const isTrue = (p: { rule_id: string; quote: string }) =>
    // LLM alıntısı maddeden kısa olabilir: iki yönde de içerme aranır.
    gold.risks.some((g) => g.rule_id === p.rule_id && (contains(p.quote, g.anchor) || contains(g.anchor, p.quote)));
  const isDisputed = (p: { quote: string }) => gold.disputed.some((d) => contains(p.quote, d));
  const hit = (g: Gold["risks"][number]) => predicted.some((p) => p.rule_id === g.rule_id && (contains(p.quote, g.anchor) || contains(g.anchor, p.quote)));
  const wrong = predicted.filter((p) => !isTrue(p) && !isDisputed(p));
  return {
    file,
    title: gold.title,
    split: gold.split,
    caught: gold.risks.filter(hit).map((g) => `${g.rule_id}: ${g.anchor}`),
    missed: gold.risks.filter((g) => !hit(g)).map((g) => `${g.rule_id}: ${g.anchor}`),
    falseAlarms: wrong.map((p) => `${p.rule_id}: ${short(p.quote)}`),
    confirmed: predicted.filter((p) => p.sure).length,
    confirmedWrong: wrong.filter((p) => p.sure).length,
    score: `${result.score.low}–${result.score.high} (${result.score.level})`,
    contradictions: result.contradictions,
    status: `Jev: ${result.jevStatus}, LLM: ${result.llmStatus}`,
    llmErrors: result.llmErrors,
    sentToLlm: result.stats.sentToLlm,
    clauses: result.stats.clauses
  };
}

function totals(rows: Row[]) {
  const sum = (f: (r: Row) => number) => rows.reduce((a, r) => a + f(r), 0);
  const caught = sum((r) => r.caught.length);
  const missed = sum((r) => r.missed.length);
  const alarms = sum((r) => r.falseAlarms.length);
  const pct = (a: number, b: number) => (b === 0 ? "—" : `%${Math.round((100 * a) / b)}`);
  return { caught, missed, alarms, recall: pct(caught, caught + missed), precision: pct(caught, caught + alarms) };
}

const load = (id: string): { gold: Gold; text: string } => ({
  gold: JSON.parse(readFileSync(`eval/gold/${id}.json`, "utf8")),
  text: readFileSync(`eval/corpus/${id}.txt`, "utf8")
});
const files = readdirSync("eval/corpus").filter((f) => f.endsWith(".txt")).map((f) => f.replace(/\.txt$/, "")).sort();
const report: { config: string; rows: Row[] }[] = [];
for (const config of configs) {
  const rows: Row[] = [];
  for (const id of files) {
    const { gold, text } = load(id);
    const row = grade(id, gold, await analyze(text, RULES, config.llm, { jev: config.jev }));
    rows.push(row);
    console.log(`${config.name} | ${id} | yakalanan ${row.caught.length}, kaçan ${row.missed.length}, yanlış alarm ${row.falseAlarms.length} | ${row.status}${row.llmErrors.length ? ` | ${row.llmErrors.join("; ")}` : ""}`);
  }
  report.push({ config: config.name, rows });
}

type Measured = { config: string; rows: Row[] }[];
const table = (split: Split, data: Measured = report) =>
  [
    "| Yapılandırma | Yakalanan | Kaçırılan | Yanlış alarm | Yakalama oranı | İsabet | \"Riskli\" denen (yanlışı) |",
    "|---|---:|---:|---:|---:|---:|---:|",
    ...data.map(({ config, rows }) => {
      const part = rows.filter((r) => r.split === split);
      const t = totals(part);
      const sure = part.reduce((a, r) => a + r.confirmed, 0);
      const sureWrong = part.reduce((a, r) => a + r.confirmedWrong, 0);
      return `| ${config} | ${t.caught} | ${t.missed} | ${t.alarms} | ${t.recall} | ${t.precision} | ${sure} (${sureWrong}) |`;
    }),
    ...(offline ? ["| Kalıp + Jev | ölçülmedi | | | | | |", "| Kalıp + Jev + LLM | ölçülmedi | | | | | |"] : [])
  ].join("\n");

/** Jev'in tek başına bulgu açabilmesi için gereken olasılık, yalnızca ayar metinlerinde denenir. */
async function thresholdTable(): Promise<string> {
  if (!jev) return "Ölçülmedi (Jev kapalı).";
  const lines = ["| Eşik | Yakalanan | Kaçırılan | Yanlış alarm | F1 |", "|---:|---:|---:|---:|---:|"];
  for (const jevSolo of [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 1.01]) {
    const rows: Row[] = [];
    for (const id of files) {
      const { gold, text } = load(id);
      if (gold.split === "ayar") rows.push(grade(id, gold, await analyze(text, RULES, llm, { jev, jevSolo })));
    }
    const { caught, missed, alarms } = totals(rows);
    const f1 = (2 * caught) / (2 * caught + missed + alarms);
    const label = jevSolo > 1 ? "Jev tek başına yetmez" : String(jevSolo);
    lines.push(`| ${label}${jevSolo === JEV_SOLO_THRESHOLD ? " ←" : ""} | ${caught} | ${missed} | ${alarms} | ${f1.toFixed(2)} |`);
  }
  return lines.join("\n");
}
const thresholds = await thresholdTable();

/** İlk ölçüm (düzeltmelerden önce) aynı metinlerle yan yana durur. */
const firstRun: Measured | null = existsSync("eval/results-1.json") ? JSON.parse(readFileSync("eval/results-1.json", "utf8").replaceAll('"split": "kor"', '"split": "kor1"')) : null;

const last = report.at(-1)!;
const list = (items: string[]) => (items.length ? items.map((i) => `  - ${i}`).join("\n") : "  - yok");
const broken = report.flatMap((r) => r.rows.filter((x) => /failed|partial/.test(x.status)).map((x) => `${r.config} / ${x.file}: ${x.status}${x.llmErrors.length ? ` (${[...new Set(x.llmErrors)].join("; ")})` : ""}`));

const md = `# Eval Raporu

> Bu dosyayı \`npm run eval\` üretir, elle düzenlenmez. Yorumlar \`eval/NOTLAR.md\` içindedir.

- Tarih: ${new Date().toISOString().slice(0, 10)}
- Modeller: ${offline ? "**kullanılmadı** (anahtar yok veya --offline). Yalnızca kalıp tanığı ölçüldü." : `Jev = ${jevModel}, LLM = ${llmModel}`}
- Birim: (kural, madde) çifti. Doğru kural, doğru maddeyi göstermeden "yakalandı" sayılmaz.
${broken.length ? `- ⚠️ Eksik ölçüm (model cevap vermedi, sütun buna göre okunmalı): ${broken.join("; ")}\n` : ""}
## Yeni kör metinler (asıl sonuç)

Kalıplar ve eşik belirlendikten sonra eklendi, modeller çalışmadan önce etiketlendi.

${table("kor2")}

## İlk kör metinler

Kalıplar bu metinler görülmeden yazıldı. Ancak ilk ölçümün toplam sonucu görüldükten sonra sistem düzeltildi, bu yüzden artık tam kör sayılmazlar.

${table("kor1")}

## Ayar metinleri

Kalıplar ve eşik bu metinlere bakılarak seçildi; sonuç bu yüzden iyimserdir.

${table("ayar")}
${firstRun ? `
## Düzeltmelerden önce (ilk ölçüm)

İlk kör metinler:

${table("kor1", firstRun)}

Ayar metinleri:

${table("ayar", firstRun)}
` : ""}
## Jev eşiği

Jev bir maddeyi tek başına işaret ettiğinde ne kadar emin olmalı? Yalnızca ayar metinlerinde, tam sistemle denendi. Ok, kullanılan değeri gösterir.

${thresholds}

## Metin metin: ${last.config}

${last.rows
  .map(
    (r) => `### ${r.title}

Grup: ${{ ayar: "ayar", kor1: "ilk kör", kor2: "yeni kör" }[r.split as Split]} · Risk: ${r.score} · Madde: ${r.clauses}${r.sentToLlm ? ` · LLM'e giden: ${r.sentToLlm}` : ""} · ${r.status}

- **Yakalanan (${r.caught.length})**
${list(r.caught)}
- **Kaçırılan (${r.missed.length})**
${list(r.missed)}
- **Yanlış alarm (${r.falseAlarms.length})**
${list(r.falseAlarms)}
- **Vaat ↔ madde çelişkisi (${r.contradictions.length})**
${list(r.contradictions.map((c) => `${c.topic}: "${short(c.promise)}" ↔ "${short(c.clause)}"${c.confirmed ? " (Jev doğruladı)" : ""}`))}`
  )
  .join("\n\n")}
`;
mkdirSync("docs", { recursive: true });
writeFileSync("docs/eval-report.md", md);
writeFileSync("eval/results.json", JSON.stringify(report, null, 2));
console.log(`\nYeni kör metinler\n${table("kor2")}\n\nİlk kör metinler\n${table("kor1")}\n\nAyar metinleri\n${table("ayar")}\n\nJev eşiği (ayar metinleri)\n${thresholds}\n\nModele yeni istek: ${cache.calls}, kayıttan: ${cache.hits}\n→ docs/eval-report.md`);
