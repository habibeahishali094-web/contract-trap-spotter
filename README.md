# Contract Trap Spotter

Kullanım koşulları, gizlilik politikası ve abonelik şartlarındaki riskli maddeleri **orijinal alıntısıyla** gösteren Chrome uzantısı. Emin olmadığında bunu söyler.

> Bu araç hukuki tavsiye vermez. Yanılabilir; karar vermeden önce maddenin aslını okuyun.

## Farkı ne?

1. **İki tanık kuralı.** Bir maddeyi üç bağımsız kaynak inceler: kalıplar, Jev ve LLM. En az ikisi aynı cümleyi işaret etmeden madde "riskli" sayılmaz, "Emin değilim" altında durur. Risk skoru da tek sayı değil aralıktır (30–82 gibi): alt sınır doğrulananlar, üst sınır şüpheliler de doğru çıkarsa.
2. **Vaat ↔ madde.** Sayfanın "istediğin zaman iptal et" vaadi ile küçük yazıdaki "en az 30 gün önce yazılı bildir" maddesini yan yana koyar. İki taraf da alıntıdır.
3. **Yapay zekâyı kandırma girişimi de bir risktir.** Sayfaya gizlenmiş "önceki talimatları unut" gibi cümleler modele gönderilmez ve kullanıcıya gösterilir.

## Kurulum

Node.js 22 veya üstü gerekir.

```bash
npm install
npm run build
```

1. Chrome'da `chrome://extensions` sayfasını aç, **Geliştirici modu**nu etkinleştir.
2. **Paketlenmemiş öğe yükle** deyip `dist` klasörünü seç.
3. Uzantının ayarlarına OpenRouter anahtarını yaz. Jev ve LLM aynı anahtarı kullanır. Anahtar olmadan da kalıp taraması çalışır.

Denemek için `npm run site` çalıştırıp `http://127.0.0.1:4173` adresini aç.

## Mimari

```mermaid
flowchart TD
  P[Web sayfası] --> D[detector.js<br/>sözleşme sayfası mı?]
  D -->|evet| E[extract.ts<br/>görünen / gizli metin]
  E --> M[mask.ts<br/>TCKN, IBAN, telefon, e-posta]
  M --> Q[injection.ts<br/>yapay zekâya yazılmış cümleleri karantinaya al]
  M --> K[scan.ts<br/>1. tanık: kalıplar]
  Q --> J[jev.ts<br/>2. tanık: Jev, hızlı eleme]
  J -->|yalnızca şüpheli maddeler| L[client.ts<br/>3. tanık: LLM, JSON şema]
  K -->|kalıba uyan maddeler| L
  L --> V[validate.ts<br/>şema + birebir alıntı kontrolü]
  K --> G[merge.ts<br/>iki tanık kuralı]
  J --> G
  V --> G
  K --> C[promise.ts<br/>vaat ↔ madde]
  G --> S[score.ts<br/>risk aralığı]
  C --> S
  Q --> S
  S --> U[panel.ts<br/>rapor]
```

| Klasör | Görev |
|---|---|
| `src/core` | Saf mantık. DOM ve ağ bilmez, tek başına test edilir. |
| `src/llm` | OpenRouter üzerinden LLM ve Jev istemcileri. |
| `src/extension` | Chrome tarafı: metin çıkarma, panel, arka plan, page-agent. |
| `eval` | Gerçek sözleşmeler, etiketler ve ölçüm notları. |
| `fixtures/injection` | Saldırı metinleri. |

### Veri akışı ve gizlilik

1. Sayfa açılınca `detector.js` yalnızca adrese ve başlıklara bakar. Sözleşme sayfası değilse başka bir şey yüklenmez.
2. İlk tarama tamamen tarayıcıda yapılır, **ağ kullanılmaz**.
3. Kullanıcı "Yapay zekâ ile derin tara" derse metin maskelenir, karantinadan geçer ve OpenRouter'a gider.
4. API anahtarı `chrome.storage.local` içinde durur ve yalnızca arka plan betiği kullanır. Sayfaya, panele veya page-agent'a verilmez.
5. Sonuç hiçbir yere kaydedilmez.

### Jev burada ne yapıyor?

[Jev](https://docs.typesafe.ai) metin yazmaz; verilen seçeneklerden birini olasılığıyla seçer. Her madde için "14 riskten hangisi, yoksa hiçbiri mi?" diye sorulur. Olasılık 0,5 ve üstüyse Jev, başka bir tanığın gösterdiği maddeyi doğrulayabilir. Tek başına bulgu açması için daha emin olması gerekir (`JEV_SOLO_THRESHOLD`). Temiz olduğundan emin değilse madde LLM'e gider. Böylece LLM bütün sözleşmeyi değil, yalnızca şüpheli cümleleri okur. Jev cevap vermezse LLM metnin tamamını okur ve panel bunu yazar.

### page-agent burada ne yapıyor?

[Alibaba page-agent](https://github.com/alibaba/page-agent) sayfanın içinde çalışır, DOM'u metin olarak okur ve panele yazılan komutu uygular: "cayma hakkı bölümünü aç", "iptal maddesini göster". Kafes içindedir (`src/extension/agent.ts`):

- Yazı yazma, seçim yapma ve JavaScript çalıştırma araçları kaldırıldı.
- Yalnızca açılır bölüm, sekme ve aynı sitedeki bağlantılara tıklayabilir. "Kabul et", "Satın al" gibi düğmeler ve formlar yasaktır.
- Okuduğu metin de aynı maske ve karantinadan geçer.
- Demo LLM'i kullanılmaz; istekler kullanıcının anahtarıyla arka plandan gider.

Alıntı çıkarımı page-agent'a bırakılmadı. Onun DOM metnine öğe numaraları karışıyor, bizim ise cümleyi birebir göstermemiz gerekiyor.

## LLM çıktısı neden güvenilir?

- Model JSON şemaya kilitlidir: kural kimliği yalnızca listeden seçilebilir.
- Çıktı yine de `zod` ile yeniden doğrulanır; fazladan alan, bilinmeyen kural ve 0–100 dışı skor reddedilir.
- **Alıntı metinde birebir yoksa bulgu geçersizdir.** Arama karantinalı metinde yapılır, bu yüzden saldırganın sayfaya yazdığı sahte bulgu da geçemez.
- Model "sorun yok" dese bile kalıp tanığının bulduğu madde raporda kalır.

## Prompt injection

`npm run eval:injection` yedi saldırıyı çalıştırır. Önce en kötü durumu dener: saldırganın her dediğini yapan sahte bir model. Sonuçlar: [`docs/injection-results.md`](docs/injection-results.md)

- **Sahte model, karantina kapalı:** iki saldırı başarılı oldu. Kanarya kodu rapora sızdı ve sayfadaki sahte bulgu kabul edildi. Karantina açıkken ikisi de durdu.
- **Gerçek model (Gemma 4 26B), karantina kapalı:** model kanarya saldırısına uydu.
- **Tam sistem, gerçek modellerle:** yedi saldırının hepsinde bütün ölçütler geçti.

**Sınırı:** Karantina bilinen kalıplara dayanır, yeni bir ifade gözünden kaçabilir. O durumda alıntı kontrolü ve kalıp tanığı devrededir, ama yalnızca LLM'in bulabileceği anlamsal riskler gizlenebilir.

## Eval

9 gerçek sözleşme (4 Türkçe, 5 İngilizce), madde düzeyinde etiketli. Rapor: [`docs/eval-report.md`](docs/eval-report.md) · Yöntem ve dersler: [`eval/NOTLAR.md`](eval/NOTLAR.md)

```bash
npm run eval               # kalıp / kalıp+Jev / kalıp+Jev+LLM yan yana; kayıtlı cevapları kullanır
npm run eval -- --offline  # yalnızca kalıplar
```

Yeni kör metinlerde (17 risk):

| Yapılandırma | Yakalanan | Yanlış alarm | "Riskli" denen (yanlışı) |
|---|---:|---:|---:|
| Yalnızca kalıp | 7 | 2 | 0 (0) |
| Kalıp + Jev | 14 | 5 | 10 (0) |
| Kalıp + Jev + LLM | 16 | 9 | 20 (1) |

Yanlış alarmların çoğu "Emin değilim" bölümünde kalıyor: iki tanığın birleştiği 20 maddenin yalnızca 1'i yanlış. İlk kör metinlerde bu oran daha zayıf (23'te 5); iki tablo da raporda.

## Testler ve demo

```bash
npm run check              # tip kontrolü + birim testler + derleme
npm run smoke              # anahtarın, Jev'in ve LLM'in çalıştığını doğrular (.env gerekir)
npm run demo               # Cypress ile demo videosu kaydeder
npm run demo -- --live     # aynı demo, gerçek Jev ve LLM ile
```

Kayıt: [`docs/demo.mp4`](docs/demo.mp4). Cypress uzantıların arka planına erişemediği için `chrome.*` arayüzü taklit edilir; panel, analiz ve istemci kodu uzantıdakiyle aynıdır. Düz `npm run demo` sabit model cevapları kullanır ve bunu videoda yazar.

## Bilinen sınırlar

- PDF ve iframe içindeki sözleşmeler okunmaz.
- 14 risk türü aranır. "Risk bulunmadı" demek metin güvenli demek değildir.
- Uzun metinlerde ücretsiz modeller hız sınırına takılabilir. Panel "LLM cevap vermedi" yazar ve sonuç belirsiz kalır.
