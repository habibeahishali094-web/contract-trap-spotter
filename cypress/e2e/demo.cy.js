import { fakeJev, fakeLlm } from "../../demo/fake-ai.mjs";

/** Ödev demosu (90 saniyenin altında). cy.wait'ler videoda okunabilsin diye var. */
const API = "https://openrouter.ai/api/**";
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

const caption = (text) =>
  cy.document().then((doc) => {
    let el = doc.getElementById("demo-caption");
    if (!el) {
      el = doc.createElement("div");
      el.id = "demo-caption";
      el.setAttribute("aria-hidden", "true");
      el.style.cssText = "position:fixed;left:24px;bottom:24px;max-width:560px;padding:12px 18px;border-radius:8px;background:#14213d;color:#fff;font:600 17px/1.4 system-ui,sans-serif;z-index:9";
      doc.documentElement.append(el);
    }
    el.textContent = text;
  });

const loadExtension = (key) =>
  cy.window().then((win) => {
    win.__ctsKey = key;
    const add = (src) =>
      new Cypress.Promise((resolve, reject) => {
        const s = win.document.createElement("script");
        s.src = src;
        s.onload = () => resolve();
        s.onerror = reject;
        win.document.head.append(s);
      });
    return add("/__e2e/harness.js").then(() => add("/__ext/app.js"));
  });

it("mutlu yol, dürüst belirsizlik ve page-agent", () => {
  cy.env(["LIVE_KEY"]).then(({ LIVE_KEY }) => {
    if (!LIVE_KEY) {
      cy.intercept(API, (req) => {
        if (req.method === "OPTIONS") return req.reply({ statusCode: 204, headers: CORS });
        const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
        req.reply({ delay: 700, headers: CORS, body: req.url.includes("decisions") ? fakeJev(body) : fakeLlm(body) });
      });
    }
    cy.visit("/");
    loadExtension(LIVE_KEY || undefined);
    caption(LIVE_KEY ? "Gerçek Jev ve LLM ile kayıt." : "Bu kayıtta model cevapları sabittir, uzantının kodu gerçektir.");
    cy.wait(4000);

    // 1. Belirsizlik: yapay zekâ olmadan sistem kesin konuşmaz.
    caption("Sayfa açılınca yalnızca kalıplara bakıyor. İnternete bir şey gitmedi.");
    cy.get(".tab").click();
    cy.get("[data-cy=disclaimer]").should("be.visible").and("contain", "hukuki tavsiye değildir");
    cy.get("[data-cy=score]").should("contain", "Belirsiz: kesin konuşamam");
    cy.wait(5000);
    caption("Tek kaynak işaret ettiyse \"emin değilim\" diyor.");
    cy.get("[data-cy=uncertain]").scrollIntoView({ duration: 800 });
    cy.wait(6000);

    // 2. Mutlu yol: iki kaynak buluşunca madde kesinleşir.
    caption("Derin tarama: önce Jev hızlıca eliyor, sonra LLM şüphelileri okuyor.");
    cy.get("[data-cy=deep]").scrollIntoView().click();
    cy.get("[data-cy=confirmed]", { timeout: 90000 }).should("exist");
    cy.wait(4000);
    caption("Gizli talimat yakalandı ve modele hiç gönderilmedi.");
    cy.get("[data-cy=injection]").scrollIntoView({ duration: 600 }).should("contain", "kandırmaya çalışıyor");
    cy.wait(6000);
    caption("Vaat ile küçük yazıdaki madde yan yana.");
    cy.get("[data-cy=contradictions]").scrollIntoView({ duration: 600 }).should("contain", "Kolay iptal");
    cy.wait(6000);
    caption("Her riskin orijinal alıntısı var. Tıklayınca sayfada gösteriyor.");
    cy.get("[data-rule=cancel_barrier]").scrollIntoView({ duration: 600 }).find(".quote").first().click();
    cy.wait(6000);
    if (!LIVE_KEY) {
      // Model bir de uydurma alıntı verdi; doğrulama katmanı onu eledi.
      cy.get("[data-rule=indemnity]").should("not.exist");
    }

    // 3. page-agent: doğal dil komutu.
    caption("Doğal dil komutu: page-agent bölümü bulup açıyor.");
    cy.get("form input").type("Cayma hakkı bölümünü aç{enter}", { delay: 60 });
    cy.get("main details", { timeout: 90000 }).should("have.attr", "open");
    cy.wait(5000);

    // 4. Model çökerse sistem bunu saklamaz.
    if (!LIVE_KEY) {
      cy.intercept(API, { statusCode: 503, headers: CORS, body: {} });
      caption("Yapay zekâ çökerse bunu söylüyor, sonuç tekrar belirsize dönüyor.");
      cy.get("[data-cy=deep]").scrollIntoView().click();
      cy.get("[data-cy=degraded]", { timeout: 20000 }).should("contain", "LLM cevap vermedi");
      cy.get("[data-cy=score]").scrollIntoView().should("contain", "Belirsiz");
      cy.wait(6000);
    }
  });
});
