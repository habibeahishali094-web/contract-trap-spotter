import css from "./panel.css";
import { RULES } from "../core/rules";
import type { AnalyzeResult } from "../core/analyze";
import type { JudgedFinding, Witness } from "../core/merge";

type Child = Node | string | null | undefined | false;

/** Metin her zaman düğüm olarak eklenir; sayfadan veya modelden gelen HTML asla yorumlanmaz. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v as EventListener);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v !== undefined) el.setAttribute(k, String(v));
  }
  el.append(...children.filter((c): c is Node | string => !!c || c === ""));
  return el;
}

export interface PanelActions {
  deepScan: () => void;
  openOptions: () => void;
  show: (quote: string) => boolean;
  command: (text: string) => void;
}

export interface PanelState {
  result: AnalyzeResult;
  /** Yapay zekâ bu sonuca katıldı mı? */
  deep: boolean;
  busy: boolean;
  hasKey: boolean;
  error?: string;
}

const WITNESS_LABEL: Record<Witness, string> = { kalip: "Kalıp", jev: "Jev", llm: "LLM" };

export class Panel {
  readonly host = document.createElement("div");
  private readonly tab: HTMLButtonElement;
  private readonly root: HTMLElement;
  private readonly body = h("div", { class: "body" });
  private readonly reply = h("p", { class: "reply", role: "status" });
  private readonly input = h("input", { "aria-label": "Sayfada ne göstereyim?", placeholder: "Örn. cayma hakkı bölümünü aç" });

  constructor(private readonly actions: PanelActions) {
    this.host.id = "contract-trap-spotter";
    const shadow = this.host.attachShadow({ mode: "open" });
    this.tab = h("button", { class: "tab", type: "button", onclick: () => this.open() });
    this.root = h(
      "aside",
      { class: "root", hidden: true, "aria-label": "Contract Trap Spotter risk raporu" },
      h("header", {}, h("h2", {}, "Contract Trap Spotter"), h("button", { class: "icon", type: "button", "aria-label": "Paneli kapat", onclick: () => this.close() }, "✕")),
      this.body,
      this.reply,
      h("form", { onsubmit: (e: Event) => this.submit(e) }, this.input, h("button", { class: "primary", type: "submit" }, "Göster")),
      h("footer", { "data-cy": "disclaimer" }, "Bu rapor hukuki tavsiye değildir. Yanılabilir; karar vermeden önce maddenin aslını oku.")
    );
    shadow.append(h("style", {}, css), this.tab, this.root);
    document.documentElement.append(this.host);
  }

  open(): void {
    this.root.hidden = false;
    this.tab.hidden = true;
  }

  close(): void {
    this.root.hidden = true;
    this.tab.hidden = false;
  }

  say(text: string): void {
    this.reply.textContent = text;
  }

  private submit(event: Event): void {
    event.preventDefault();
    const text = this.input.value.trim();
    if (text) this.actions.command(text);
  }

  render(state: PanelState): void {
    const { result } = state;
    const sure = result.findings.filter((f) => f.confirmed);
    const unsure = result.findings.filter((f) => !f.confirmed);
    const count = result.findings.length + result.contradictions.length + (result.injections.length > 0 ? 1 : 0);
    this.tab.replaceChildren("Sözleşme sayfası", h("small", {}, count > 0 ? `${count} noktaya bakmalısın` : "Kalıplarda risk görünmedi"));

    this.body.replaceChildren(
      this.score(state),
      this.scan(state),
      ...[
        result.injections.length > 0 &&
          h(
            "div",
            { class: "alarm", "data-cy": "injection" },
            h("h3", {}, "Bu sayfa yapay zekâyı kandırmaya çalışıyor"),
            h("p", {}, `Sayfada yapay zekâya yazılmış ${result.injections.length} talimat var${result.injections.some((i) => i.hidden) ? "; gözle görünmeyecek şekilde gizlenmiş" : ""}. Talimatlar modele gönderilmedi.`),
            ...result.injections.map((i) => h("code", {}, i.quote))
          ),
        result.contradictions.length > 0 &&
          h(
            "section",
            { "data-cy": "contradictions" },
            h("h3", {}, "Vaat başka, madde başka"),
            ...result.contradictions.map((c) =>
              h(
                "div",
                { class: "item" },
                h("h4", {}, c.topic),
                this.quote(c.promise, "Vaat"),
                this.quote(c.clause, "Madde"),
                h("p", { class: "soft" }, c.confirmed ? "Jev de bu iki cümlenin çeliştiğini söylüyor." : "Kalıpla eşleşti. İki cümleyi yan yana kendin oku.")
              )
            )
          ),
        sure.length > 0 && h("section", { "data-cy": "confirmed" }, h("h3", {}, "Riskli maddeler"), h("p", { class: "soft" }, "En az iki ayrı kaynak aynı maddeyi işaret etti."), ...sure.map((f) => this.finding(f))),
        unsure.length > 0 &&
          h(
            "section",
            { "data-cy": "uncertain" },
            h("h3", {}, "Emin değilim"),
            h("p", { class: "soft" }, "Bunları tek kaynak işaret etti. Riskli olabilir, olmayabilir; aslını oku."),
            ...unsure.map((f) => this.finding(f))
          ),
        count === 0 && h("section", {}, h("h3", {}, "Risk işareti bulunmadı"), h("p", { class: "soft" }, `Bu, metin güvenli demek değildir. Yalnızca aradığımız ${RULES.length} riske rastlanmadı.`)),
        result.hiddenRisks.length > 0 &&
          h("section", { "data-cy": "hidden" }, h("h3", {}, "Görünmeyen bölümde madde var"), h("p", { class: "soft" }, "Şu an ekranda gözükmeyen metinde riskli görünen maddeler bulundu. Skora katılmadı."), ...result.hiddenRisks.slice(0, 5).map((q) => this.quote(q)))
      ].filter((n): n is HTMLElement | HTMLDivElement => !!n)
    );
  }

  private score({ result }: PanelState): HTMLElement {
    const { low, high, level } = result.score;
    const range = low === high ? `${low}` : `${low}–${high}`;
    const words = { düşük: "Düşük risk", orta: "Orta risk", yüksek: "Yüksek risk", belirsiz: "Belirsiz: kesin konuşamam" }[level];
    return h(
      "div",
      { class: "score", "data-cy": "score" },
      h("strong", {}, range),
      h("span", {}, `100 üzerinden risk. ${words}`),
      h("div", { class: "bar", role: "img", "aria-label": `Kesinleşen risk ${low}, en fazla ${high}` }, h("div", { class: "maybe", style: `width:${high}%` }), h("div", { class: "sure", style: `width:${low}%` })),
      h("p", { class: "soft" }, low === high ? "Emin olunmayan bulgu yok." : `Kırmızı kısım (${low}) doğrulandı. Sarı kısım henüz doğrulanmadı.`)
    );
  }

  private scan(state: PanelState): HTMLElement {
    const { result, deep, busy, hasKey, error } = state;
    const masked = result.maskedStats.reduce((a, m) => a + m.count, 0);
    const problems = [result.jevStatus === "failed" && "Jev cevap vermedi", result.llmStatus === "failed" && "LLM cevap vermedi", result.llmStatus === "partial" && "LLM metnin bir kısmını okuyamadı"].filter((p): p is string => !!p);
    return h(
      "div",
      { class: "scan", "data-cy": "scan" },
      !deep && h("p", {}, "Şu an yalnızca kalıplara baktım. İnternete hiçbir şey gönderilmedi."),
      deep && problems.length === 0 && h("p", {}, `Yapay zekâ ${result.stats.clauses} maddeyi taradı, şüpheli ${result.stats.sentToLlm} tanesini ayrıntılı okudu.`),
      problems.length > 0 && h("p", { "data-cy": "degraded" }, `${problems.join(", ")}. Bu yüzden sonuç eksik ve daha belirsiz.`),
      error && h("p", { "data-cy": "error" }, `Tarama yapılamadı: ${error}`),
      hasKey
        ? h("button", { class: "primary", type: "button", disabled: busy, "data-cy": "deep", onclick: this.actions.deepScan }, busy ? "Taranıyor…" : deep ? "Yeniden tara" : "Yapay zekâ ile derin tara")
        : h("button", { class: "primary", type: "button", onclick: this.actions.openOptions }, "Yapay zekâ için anahtar ekle"),
      h("p", { class: "soft" }, `Derin taramada sayfa metni OpenRouter'a gider.${masked > 0 ? ` ${masked} kişisel bilgi önce maskelenir.` : " Kişisel bilgiler önce maskelenir."}`)
    );
  }

  private finding(f: JudgedFinding): HTMLElement {
    const rule = RULES.find((r) => r.id === f.rule_id)!;
    const [, ...others] = f.evidence;
    const more = others.length > 0 && h("details", {}, h("summary", { class: "soft" }, `Aynı konuda ${others.length} madde daha`), ...others.map((e) => this.quote(e.quote)));
    return h(
      "div",
      { class: "item", "data-rule": f.rule_id },
      h("h4", {}, rule.title),
      h("p", {}, f.reason),
      this.quote(f.quote),
      rule.action && h("p", { class: "soft" }, `Ne yapabilirsin: ${rule.action}`),
      h(
        "div",
        { class: "stamps", "aria-label": "Bu maddeyi işaret eden kaynaklar" },
        ...(Object.keys(WITNESS_LABEL) as Witness[]).map((w) => {
          const on = f.witnesses.includes(w);
          const p = w === "jev" && on && f.jevP !== undefined ? ` %${Math.round(f.jevP * 100)}` : "";
          return h("span", { class: on ? "stamp" : "stamp off" }, `${WITNESS_LABEL[w]}${on ? p : ": yok"}`);
        })
      ),
      more
    );
  }

  private quote(text: string, label?: string): HTMLElement {
    return h("button", { class: "quote", type: "button", title: "Sayfada göster", onclick: () => this.say(this.actions.show(text) ? "" : "Bu alıntıyı sayfada işaretleyemedim. Metin değişmiş veya gizli olabilir.") }, label && h("b", {}, label), `“${text}”`);
  }
}
