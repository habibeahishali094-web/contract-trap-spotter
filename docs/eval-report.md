# Eval Raporu

> Bu dosyayı `npm run eval` üretir, elle düzenlenmez. Yorumlar `eval/NOTLAR.md` içindedir.

- Tarih: 2026-12-23
- Modeller: Jev = typesafe/jev-1.13, LLM = google/gemma-4-26b-a4b-it
- Birim: (kural, madde) çifti. Doğru kural, doğru maddeyi göstermeden "yakalandı" sayılmaz.

## Yeni kör metinler (asıl sonuç)

Kalıplar ve eşik belirlendikten sonra eklendi, modeller çalışmadan önce etiketlendi.

| Yapılandırma | Yakalanan | Kaçırılan | Yanlış alarm | Yakalama oranı | İsabet | "Riskli" denen (yanlışı) |
|---|---:|---:|---:|---:|---:|---:|
| Yalnızca kalıp | 7 | 10 | 2 | %41 | %78 | 0 (0) |
| Kalıp + Jev | 14 | 3 | 5 | %82 | %74 | 10 (0) |
| Kalıp + Jev + LLM | 16 | 1 | 9 | %94 | %64 | 20 (1) |

## İlk kör metinler

Kalıplar bu metinler görülmeden yazıldı. Ancak ilk ölçümün toplam sonucu görüldükten sonra sistem düzeltildi, bu yüzden artık tam kör sayılmazlar.

| Yapılandırma | Yakalanan | Kaçırılan | Yanlış alarm | Yakalama oranı | İsabet | "Riskli" denen (yanlışı) |
|---|---:|---:|---:|---:|---:|---:|
| Yalnızca kalıp | 8 | 12 | 0 | %40 | %100 | 0 (0) |
| Kalıp + Jev | 16 | 4 | 5 | %80 | %76 | 9 (0) |
| Kalıp + Jev + LLM | 17 | 3 | 11 | %85 | %61 | 23 (5) |

## Ayar metinleri

Kalıplar ve eşik bu metinlere bakılarak seçildi; sonuç bu yüzden iyimserdir.

| Yapılandırma | Yakalanan | Kaçırılan | Yanlış alarm | Yakalama oranı | İsabet | "Riskli" denen (yanlışı) |
|---|---:|---:|---:|---:|---:|---:|
| Yalnızca kalıp | 70 | 6 | 8 | %92 | %90 | 0 (0) |
| Kalıp + Jev | 76 | 0 | 30 | %100 | %72 | 73 (4) |
| Kalıp + Jev + LLM | 76 | 0 | 37 | %100 | %67 | 96 (17) |

## Düzeltmelerden önce (ilk ölçüm)

İlk kör metinler:

| Yapılandırma | Yakalanan | Kaçırılan | Yanlış alarm | Yakalama oranı | İsabet | "Riskli" denen (yanlışı) |
|---|---:|---:|---:|---:|---:|---:|
| Yalnızca kalıp | 8 | 12 | 0 | %40 | %100 | 0 (0) |
| Kalıp + Jev | 17 | 3 | 58 | %85 | %23 | 9 (0) |
| Kalıp + Jev + LLM | 17 | 3 | 57 | %85 | %23 | 18 (2) |

Ayar metinleri:

| Yapılandırma | Yakalanan | Kaçırılan | Yanlış alarm | Yakalama oranı | İsabet | "Riskli" denen (yanlışı) |
|---|---:|---:|---:|---:|---:|---:|
| Yalnızca kalıp | 70 | 6 | 8 | %92 | %90 | 0 (0) |
| Kalıp + Jev | 76 | 0 | 167 | %100 | %31 | 74 (5) |
| Kalıp + Jev + LLM | 76 | 0 | 168 | %100 | %31 | 77 (8) |

## Jev eşiği

Jev bir maddeyi tek başına işaret ettiğinde ne kadar emin olmalı? Yalnızca ayar metinlerinde, tam sistemle denendi. Ok, kullanılan değeri gösterir.

| Eşik | Yakalanan | Kaçırılan | Yanlış alarm | F1 |
|---:|---:|---:|---:|---:|
| 0.5 | 76 | 0 | 156 | 0.49 |
| 0.6 | 76 | 0 | 121 | 0.56 |
| 0.7 | 76 | 0 | 100 | 0.60 |
| 0.8 | 76 | 0 | 74 | 0.67 |
| 0.9 | 76 | 0 | 49 | 0.76 |
| 0.95 ← | 76 | 0 | 37 | 0.80 |
| Jev tek başına yetmez | 73 | 3 | 22 | 0.85 |

## Metin metin: Kalıp + Jev + LLM

### Mozilla Hesapları Hizmet Koşulları

Grup: ayar · Risk: 50–50 (orta) · Madde: 93 · LLM'e giden: 41 · Jev: ok, LLM: ok

- **Yakalanan (10)**
  - liability_cap: hiçbir kayıptan sorumlu olmayacaktır
  - liability_cap: TÜM RİSKLERİ KENDİNİZ ÜSTLENİRSİNİZ
  - liability_cap: NİTELİĞİNDEKİ HASARLAR HUSUSUNDA SORUMLU
  - liability_cap: 500 DOLARI (BEŞ YÜZ DOLAR)
  - broad_license: telifsiz ve dünya genelinde geçerli bir lisans
  - unilateral_termination: erişiminizi askıya alabilir veya sonlandırabiliriz
  - indemnity: tazmin edeceğinizi
  - unilateral_change: muhtelif zamanlarda güncelleyebilir
  - unilateral_change: bu değişiklikleri kabul ettiğiniz anlamına gelir
  - foreign_forum: Kaliforniya eyaletinin kanunlarına tabidir
- **Kaçırılan (0)**
  - yok
- **Yanlış alarm (0)**
  - yok
- **Vaat ↔ madde çelişkisi (0)**
  - yok

### Firefox Kullanım Koşulları

Grup: ayar · Risk: 50–50 (orta) · Madde: 66 · LLM'e giden: 27 · Jev: ok, LLM: ok

- **Yakalanan (9)**
  - broad_license: ek yükümlülüğü olmadan kullanmasına izin
  - unilateral_change: Koşulları güncellemeye karar verebilir
  - unilateral_change: değişiklikleri kabul ettiğiniz anlamına gelecektir
  - unilateral_termination: herhangi bir kişinin Firefox’a erişimini askıya alabilir
  - indemnity: tazmin etmeyi kabul
  - liability_cap: herhangi bir sınırlamadan sorumlu olmayacağını
  - liability_cap: sorumlulukları özellikle reddetmektedir
  - liability_cap: 500 ABD dolarıyla sınırlıdır
  - foreign_forum: Kaliforniya hukuku bu sözleşme için
- **Kaçırılan (0)**
  - yok
- **Yanlış alarm (2)**
  - unilateral_change: Mozilla Bu Koşulları Güncelleyebilir
  - liability_cap: Yürürlükteki yasalar tarafından izin verildiği ölçüde, Mozilla ve iş ortakları “ticarete elverişlilik”, “be...
- **Vaat ↔ madde çelişkisi (0)**
  - yok

### Mozilla Hesapları Gizlilik Bildirimi

Grup: ayar · Risk: 45–45 (orta) · Madde: 199 · LLM'e giden: 73 · Jev: ok, LLM: ok

- **Yakalanan (6)**
  - custom_third_party_share: aşağıdaki taraflara ifşa edebiliriz
  - custom_third_party_share: bağlı kuruluşlar ve iştiraklerle veri paylaşımında
  - custom_third_party_share: birleşme, satın alma, varlık satışı
  - kvkk_international_transfer: diğer yargı bölgelerine aktarılması gerekebilir
  - kvkk_retention_period: süresiz olarak saklanabilir
  - kvkk_retention_period: daha uzun süreler boyunca saklayabiliriz
- **Kaçırılan (0)**
  - yok
- **Yanlış alarm (10)**
  - kvkk_international_transfer: Mozilla Corporation (ve sunucularımız) Amerika Birleşik Devletleri'nde bulunmaktadır.
  - kvkk_international_transfer: Verilerin uluslararası sınırlar arasında aktarıldığı tüm durumlarda, kişisel verileri korumak için uygun me...
  - kvkk_retention_period: Belirli saklama süreleri; verilerinizin hassaslığına, toplandıkları koşullara, ayar ve tercihlerinize ve ve...
  - custom_third_party_share: Mozilla hesabına bağlı bir hizmetin beklenmedik bir sorunla karşılaşması durumunda (örneğin çökme) hizmetle...
  - custom_third_party_share: Mozilla ayrıca web uygulaması ve DDoS saldırılarına karşı korumayı iyileştirmek üzere bir üçüncü taraf Web ...
  - custom_third_party_share: sizinle iletişimlerimizi yönetmek için üçüncü taraf hizmet sağlayıcıları kullanabiliriz.
  - custom_third_party_share: Analizler gerçekleştirmeden veya iş ortaklarıyla veri paylaşmadan önce alınan, gizliliği geliştirici önleml...
  - custom_third_party_share: Küresel bir şirket olmamız nedeniyle, bu Gizlilik Bildiriminde özetlenen hizmetleri sağlayabilmemiz için, t...
  - unilateral_change: Bu politikayı ve bildirimlerimizi değiştirmemiz gerekebilir.
  - unilateral_change: Bu durumda, güncellemeler çevrim içi olarak yayınlanacaktır, bu bildirimin yürürlük tarihini güncelleyeceği...
- **Vaat ↔ madde çelişkisi (0)**
  - yok

### 37signals (Basecamp) Terms of Service

Grup: ayar · Risk: 66–76 (yüksek) · Madde: 156 · LLM'e giden: 98 · Jev: ok, LLM: ok

- **Yakalanan (14)**
  - liability_cap: will not be liable for any loss or damage from your failure
  - liability_cap: not liable for any damages or losses resulting from your use of the API
  - liability_cap: not liable or accountable for any of these third-party
  - liability_cap: Company shall not be liable, in law
  - liability_cap: at your sole risk
  - cancel_barrier: email or phone request to cancel your account
  - no_refund: do not automatically prorate
  - unilateral_termination: suspend or terminate your account and refuse
  - unilateral_termination: refuse the use of the Services to anyone
  - unilateral_termination: cut off access without prior notice
  - unilateral_change: We may update these Terms of Service
  - unilateral_change: you are agreeing to the latest Terms
  - unilateral_change: modify or discontinue, temporarily
  - unilateral_change: change the prices for existing customers
- **Kaçırılan (0)**
  - yok
- **Yanlış alarm (9)**
  - kvkk_international_transfer: As a US company with all data infrastructure located in the US, we only preserve or share customer data if ...
  - custom_third_party_share: 5. We use third party vendors and hosting partners to provide the necessary hardware, software, networking,...
  - unilateral_change: 2. Sometimes we change the pricing structure for our products.
  - unilateral_termination: If your account has been frozen for a while, we will queue it up for auto-cancellation.
  - unilateral_termination: Suspension means you and any other users on your account will not be able to access the account or any cont...
  - unilateral_termination: 5. Verbal, physical, written or other abuse (including threats of abuse or retribution) of a Company employ...
  - liability_cap: These Terms do contain a limitation of our liability.
  - liability_cap: In other words: choosing to use our Services does mean you are making a bet on us.
  - liability_cap: If the bet does not work out, that’s on you, not us.
- **Vaat ↔ madde çelişkisi (1)**
  - Süreklilik: "1. We make a promise to our customers to support our Services until the end of the Internet." ↔ "We reserve the right at any time to modify or discontinue, temporarily or permanently, any part of our Serv..." (Jev doğruladı)

### WordPress.com Terms of Service (8b–8l bölümleri çıkarıldı)

Grup: ayar · Risk: 87–87 (yüksek) · Madde: 288 · LLM'e giden: 153 · Jev: ok, LLM: ok

- **Yakalanan (37)**
  - auto_renewal: charge you in the automatically-renewing interval
  - auto_renewal: automatically charge the then-applicable fees
  - auto_renewal: automatically renew for the full price
  - auto_renewal: automatically renew and we’ll charge
  - auto_renewal: website subscription) are automatically renewed
  - auto_renewal: automatically renew and your payment method
  - auto_renewal: automatically charged once each year
  - cancel_barrier: must cancel at least one month before
  - unilateral_change: we may automatically change, update, or add on
  - unilateral_change: We may change our fees at any time
  - unilateral_change: change our fees going forward
  - unilateral_change: modify the Terms from time to time
  - unilateral_change: amended Terms will be effective immediately
  - unilateral_change: By continuing to use our Services after
  - no_refund: no refunds and all payments are final
  - no_refund: won’t be entitled to a refund
  - no_refund: no obligation to provide a refund
  - no_refund: waive any right of withdrawal
  - unilateral_termination: cancel or revoke your access to Paid Services without notice
  - unilateral_termination: terminate your access to all or any part
  - unilateral_termination: to any individual or entity for any reason
  - unilateral_termination: terminate the Agreement at any time without notice
  - broad_license: free to use them without any restriction
  - broad_license: worldwide, royalty-free, transferable
  - custom_third_party_share: Content available to select third parties
  - liability_cap: not responsible for any use or effects of Content
  - liability_cap: aren’t responsible for any harm resulting from anyone
  - liability_cap: no responsibility or liability for, any communications
  - liability_cap: not responsible for refunding fees
  - liability_cap: at your own discretion and risk
  - liability_cap: In no event will Automattic
  - liability_cap: no liability for any failure or delay
  - liability_cap: total liability is limited to the greater
  - liability_cap: at your own risk, and we won’t be responsible
  - liability_cap: disclaim Google’s liability
  - foreign_forum: governed by the laws of the state of California
  - indemnity: agree to indemnify and hold harmless
- **Kaçırılan (0)**
  - yok
- **Yanlış alarm (16)**
  - kvkk_explicit_consent: When you create an account, we consider that to be an inquiry about our products and services, which means ...
  - kvkk_retention_period: By providing your payment information, you authorize us to store it until you request deletion.
  - custom_third_party_share: If you cancel your contract with us, you will refrain from using the digital content or digital services or...
  - custom_third_party_share: Third-Party Services may not work appropriately with our Services and we may not be able to provide support...
  - custom_third_party_share: We may use a third-party service to measure WordPress.com’s audience and usage.
  - auto_renewal: The date for the automatic renewal is based on the date of the original purchase and cannot be changed.
  - no_refund: We’re not responsible for refunding fees paid to a website owner because those transactions are between web...
  - unilateral_change: By accessing or using any part of our Services, you agree to be bound by all of the Terms and all other ope...
  - unilateral_change: If you purchase a 100-Year Plan or a 100-Year Domain, you understand the details of the Service, including ...
  - unilateral_change: If we do this, we’ll provide notice of the changes, such as by posting the amended Terms and updating the “...
  - unilateral_change: If you don’t agree with the changes, you must cancel your Paid Service.
  - unilateral_termination: In rare cases we may at our discretion, suspend, disable, or remove Third-Party Services from your account ...
  - liability_cap: the website (including any design, layout, or web development) we produce is provided “as-is.”
  - liability_cap: Any Content that’s for sale through any of our Services is the seller’s sole responsibility, so you must lo...
  - liability_cap: We’re not involved in a website’s subscription details or store operations (including the quality, timing, ...
  - liability_cap: Liability will be limited to foreseeable damages arising due to a breach of material contractual obligation...
- **Vaat ↔ madde çelişkisi (1)**
  - Kolay iptal: "For recurring fees (AKA subscriptions), your subscription begins on your purchase date, and we’ll bill or c..." ↔ "You must cancel at least one month before the scheduled end date of any annual subscription and at least 24..." (Jev doğruladı)

### 37signals (Basecamp) Privacy Policy

Grup: ilk kör · Risk: 45–58 (orta) · Madde: 209 · LLM'e giden: 106 · Jev: ok, LLM: ok

- **Yakalanan (6)**
  - custom_third_party_share: sends information to the ad network
  - kvkk_international_transfer: all data infrastructure are located in the U.S.
  - kvkk_international_transfer: transferred to and stored in the United States
  - kvkk_international_transfer: EU personal data may be transferred to the U.S.
  - kvkk_retention_period: We may also retain and use this information as necessary
  - unilateral_change: We may update this policy as needed
- **Kaçırılan (2)**
  - custom_third_party_share: one-way hash of your email address with ad companies
  - kvkk_explicit_consent: you consent to this transfer
- **Yanlış alarm (8)**
  - kvkk_international_transfer: Likewise, we will only respond to requests from government authorities outside the U.S. if compelled by the...
  - kvkk_international_transfer: Such transfers are only occasional and data is transferred under the Article 49(1)(b) derogation under GDPR...
  - kvkk_retention_period: We also log all account access by full IP address for security and fraud prevention purposes, and we keep t...
  - kvkk_retention_period: When you email 37signals with a question or to ask for help, we keep that correspondence, including your em...
  - custom_third_party_share: For example, we may allow you, at your option, to connect your Gmail account to your HEY account so that yo...
  - custom_third_party_share: Email that you receive and respond to through HEY from your Gmail address will be stored by both HEY and Go...
  - custom_third_party_share: To exclude you from seeing our ads.
  - cancel_barrier: In such cases, a data deletion request may result in closing your account.
- **Vaat ↔ madde çelişkisi (0)**
  - yok

### Crowdsignal Terms and Conditions

Grup: ilk kör · Risk: 60–60 (yüksek) · Madde: 145 · LLM'e giden: 47 · Jev: ok, LLM: ok

- **Yakalanan (11)**
  - unilateral_termination: suspend or terminate your access to the software
  - liability_cap: your use of the software is at your sole risk
  - liability_cap: BE LIABLE TO YOU OR ANYONE ELSE
  - liability_cap: maximum liability of the owners and creators
  - liability_cap: not responsible for the availability or accuracy
  - liability_cap: LIABILITY IS LIMITED TO THE GREATEST EXTENT
  - unilateral_change: modify or replace any part of this Agreement
  - unilateral_change: continued use of the software following the posting
  - indemnity: defend, indemnify and hold harmless
  - auto_renewal: subscription will automatically renew
  - no_refund: no obligation to provide a refund
- **Kaçırılan (1)**
  - custom_third_party_share: collect, use, sell, license and otherwise distribute
- **Yanlış alarm (3)**
  - unilateral_change: It is your responsibility to check this Agreement periodically for changes.
  - liability_cap: THE SOFTWARE AND ALL INFORMATION, MATERIALS AND WEBSITES ACCESSIBLE THROUGH THE SOFTWARE ARE PROVIDED ON AN...
  - indemnity: You acknowledge that the owners and creators of Crowdsignal will be irreparably harmed by any breach of thi...
- **Vaat ↔ madde çelişkisi (0)**
  - yok

### Firefox Gizlilik Bildirimi (yalnızca "Verileriniz nasıl kullanılır?" bölümü)

Grup: yeni kör · Risk: 29–37 (orta) · Madde: 161 · LLM'e giden: 85 · Jev: ok, LLM: ok

- **Yakalanan (4)**
  - custom_third_party_share: doğrudan arama sağlayıcınıza gönderilir
  - custom_third_party_share: pazarlama iş ortaklarımızla da bilgi paylaşır
  - custom_third_party_share: pazarlama iş ortaklarımıza gönderilir ve Mozilla ile paylaşılır
  - kvkk_explicit_consent: varsayılan olarak otomatik bir şekilde bize gönderilir
- **Kaçırılan (0)**
  - yok
- **Yanlış alarm (4)**
  - kvkk_explicit_consent: Web sayfası içerikleri, PDF'ler, görseller ve sekme URL'leri cihazınızda kalır ve Mozilla sunucularına gönd...
  - custom_third_party_share: Diğerleri Firefox tarafından sunulur ve yerel cihazınızda saklanan bilgilere (son arama terimleri, açık sek...
  - custom_third_party_share: Firefox’u iyileştirmek için, her üçüncü taraf sohbet botu sağlayıcısının ne sıklıkta seçildiği, önerilen is...
  - indemnity: Olası dolandırıcılık faaliyetlerini veya yasa dışı eylemler, siber saldırılar veya fikri mülkiyet hakkının ...
- **Vaat ↔ madde çelişkisi (0)**
  - yok

### Automattic Ads Terms of Service

Grup: yeni kör · Risk: 44–44 (orta) · Madde: 109 · LLM'e giden: 61 · Jev: ok, LLM: ok

- **Yakalanan (12)**
  - foreign_forum: subject to binding arbitration and a waiver of class action
  - foreign_forum: through final and binding arbitration
  - foreign_forum: waive our rights to have our claims decided
  - foreign_forum: Class arbitrations, class actions, private attorney
  - foreign_forum: governed by California law
  - unilateral_change: automatically update Jetpack Ads or WordAds
  - unilateral_change: we have to change the legal terms
  - unilateral_change: will be subject to the new Terms going forward
  - unilateral_termination: terminate your access to all or any part
  - liability_cap: shall not have any liability for any indirect
  - liability_cap: our liability shall not exceed $5.23
  - indemnity: You will indemnify, defend, and hold
- **Kaçırılan (1)**
  - foreign_forum: only on an individual basis
- **Yanlış alarm (5)**
  - unilateral_change: 8. Changes to These Terms.
  - liability_cap: You may resolve disputes with us only on an individual basis; you may not bring a claim as a plaintiff or a...
  - liability_cap: 12. Limitation of Liability.
  - foreign_forum: 16. No Class Actions.
  - foreign_forum: 15. Arbitration Agreement.
- **Vaat ↔ madde çelişkisi (0)**
  - yok
