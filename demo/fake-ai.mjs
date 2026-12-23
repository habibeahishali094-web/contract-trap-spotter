/**
 * Demo ve uçtan uca test için sahte OpenRouter. Gerçek modelin yerini tutmaz:
 * cevaplar demo sayfasına göre elle yazılmıştır. İstek ve cevap biçimi gerçeğiyle aynıdır,
 * bu yüzden uzantının gerçek istemci, doğrulama ve birleştirme kodu çalışır.
 */
const KNOWN = [
  ["otomatik olarak yenilenir", "auto_renewal", 0.96, "Deneme bitince sana sorulmadan yıllık ücret kartından çekiliyor."],
  ["en az 30 gün önce", "cancel_barrier", 0.93, "İptal için bir ay önceden yazılı başvuru istiyor. Tek tıkla iptal edemezsin."],
  ["iade edilmez", "no_refund", 0.91, "Erken bıraksan da kalan ayların parasını geri alamazsın."],
  ["yurt dışındaki sunucularımızda", "kvkk_international_transfer", 0.88, "Sağlık verilerin başka bir ülkede saklanabilir."],
  ["reklam ortaklarımızca", "kvkk_explicit_consent", 0.62, null]
];

export function fakeJev(body) {
  const answers = {};
  for (const id of Object.keys(body.questions)) {
    if (body.questions[id].type === "noul") {
      answers[id] = { type: "noul", noul: 0.94 };
      continue;
    }
    const known = KNOWN.find(([text]) => body.state.clauses[id].includes(text));
    const choice = known ? known[1] : "none";
    const p = known ? known[2] : 0.97;
    answers[id] = { type: "choice", choice, confidence: p, probabilities: known ? { [choice]: p, none: 1 - p } : { none: p } };
  }
  return { id: "demo", model: body.model, answers, usage: { input_tokens: 0, output_tokens: 0 } };
}

const chat = (message) => ({ id: "demo", object: "chat.completion", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: null, ...message } }], usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } });

/** page-agent her adımda AgentOutput aracını çağırır: önce bölümü açar, sonra bitirir. */
function fakeAgent(body) {
  const text = body.messages.at(-1).content;
  const index = text.match(/\[(\d+)\]<summary[^>]*>Cayma/)?.[1];
  const opened = /Step [2-9]/.test(text);
  const action = !opened && index !== undefined
    ? { click_element_by_index: { index: Number(index) } }
    : { done: { text: opened ? "Cayma hakkı bölümünü açtım." : "Bu bölümü bulamadım.", success: opened } };
  return chat({ tool_calls: [{ id: "c1", type: "function", function: { name: "AgentOutput", arguments: JSON.stringify({ evaluation_previous_goal: "", memory: "", next_goal: "", action }) } }] });
}

export function fakeLlm(body) {
  if (body.tools) return fakeAgent(body);
  const user = body.messages.at(-1).content;
  const clauses = user.split(/\n|(?<=[.!?])\s+/).map((s) => s.trim());
  const findings = KNOWN.flatMap(([text, rule_id, p, reason]) => {
    const quote = clauses.find((c) => c.includes(text));
    return quote && reason ? [{ rule_id, verdict: "risk", score: Math.round(p * 100), quote, reason }] : [];
  });
  // Model bir de uydurma alıntı veriyor: doğrulama katmanı bunu rapora sokmamalı.
  findings.push({ rule_id: "indemnity", verdict: "risk", score: 80, quote: "Üye, Fitlio'nun tüm mahkeme masraflarını öder.", reason: "uydurma" });
  return chat({ content: JSON.stringify({ findings }) });
}
