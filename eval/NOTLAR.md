# Eval notları

## Yöntem

- **Birim:** (kural, madde) çifti. "Bu sözleşmede otomatik yenileme var" demek yetmez, doğru cümleyi göstermek gerekir.
- **Etiketler:** `eval/gold/*.json`. Her risk, metinde birebir geçen kısa bir parçayla (`anchor`) işaretlidir.
- **Tartışmalı maddeler** (`disputed`): iki okurun farklı karar verebileceği cümleler. Yakalanmaları ne puan getirir ne yanlış alarm sayılır.
- **Üç grup metin:**
  - *Ayar (01–05):* Kalıplar ve Jev eşiği bunlara bakılarak seçildi.
  - *İlk kör (06–07):* Kalıplar dondurulduktan sonra açıldı. İlk ölçümün toplam sonucu görülüp sistem düzeltildiği için ikinci ölçümde tam kör sayılmaz.
  - *Yeni kör (08–09):* Düzeltmelerle birlikte eklendi, modeller çalışmadan önce etiketlendi. Asıl sonuç budur.
- **Tekrarlanabilirlik:** Model cevapları `eval/cache.json` dosyasına kaydedilir. Anahtarı olmayan biri de `npm run eval` ile aynı tabloyu üretir.

## İterasyon günlüğü

1. **Kalıplar tek başına yetmedi.** Ayar metinlerinde %92 olan yakalama oranı ilk kör metinlerde %40'a düştü. Kaçan maddeler anlamca riskli ama alışılmadık yazılmış olanlardı: "one-way hash of your email address with ad companies" cümlesinde ne "share" ne "third party" geçiyor.
2. **Jev ve LLM eklenince yakalama %85'e çıktı, isabet %23'e düştü.** İlk kör metinlerde 20 riskin 17'si bulundu ama 57 yanlış alarm çıktı. Bunların 55'i tek tanıklıydı.
3. **İki tanık kuralı işini yaptı.** Aynı ölçümde "riskli" denen 18 maddenin yalnızca 2'si yanlıştı. Gürültü "Emin değilim" bölümünde kaldı, ama o bölümü okunmaz hâle getiriyordu.
4. **Sebep arandı, yalnızca ayar metinlerinde.** Jev başlıkları madde sanıyordu ("Bu Koşullara Yönelik Değişiklikler") ve aynı konudan söz eden zararsız cümlelere de oy veriyordu.
5. **Düzeltme:** Başlıklar artık Jev'e gitmiyor. Jev tek başınaysa daha emin olmak zorunda; başka bir tanıkla buluşuyorsa 0,5 yetiyor.
6. **Eşik 0,95 seçildi.** Kural şuydu: ayar metinlerinde hiçbir riski kaçırmayan en yüksek eşik. Jev'i tek başına hiç saymamak F1'i daha da yükseltiyordu ama 3 riski kaçırıyordu; risk kaçırmak yanlış alarmdan pahalı olduğu için seçilmedi.
   Bedeli yeni kör metinlerde görüldü: 0,8 ile 17 riskin 16'sı bulunurken 0,95 ile 14'ü bulunuyor, yanlış alarm ise 12'den 5'e iniyor (Kalıp + Jev). Bu sonuç eşik seçiminde kullanılmadı, yoksa metinler kör olmaktan çıkardı.
7. **LLM yarım kalıyordu** (`partial`) ve kod sebebini kaydetmiyordu. Sebep yazdırılınca `402 Payment Required` çıktı: istekte cevap uzunluğu sınırı olmadığı için OpenRouter her istekte çok uzun bir cevabın ücretini ayırmaya çalışıyordu. `max_tokens` eklendi, parça boyu 6000'den 3000 karaktere indi, eşzamanlı istek 2'ye düştü. Son ölçümde bütün parçalar cevaplandı.
8. **LLM ne kattı?** Yeni kör metinlerde yakalama 14'ten 16'ya çıktı, yanlış alarm 5'ten 9'a. İki tanıklı bulgu sayısı 10'dan 20'ye çıktı ve yalnızca 1'i yanlış. İlk kör metinlerde ise 23'ün 5'i yanlış: iki model aynı konuda birlikte yanılabiliyor, "iki tanık" kesinlik demek değil.
9. **Gerçek çelişkiler bulundu.** WordPress.com metninde "istediğin an iptal" ile "en az bir ay önce iptal et" yan yana geldi, Jev de çelişkiyi doğruladı.

Düzeltmeden önceki ölçüm silinmedi: `eval/results-1.json` ve rapordaki "Düzeltmelerden önce" bölümü.

## Sınırlar

- Yeni kör Türkçe metin (08), ayar grubundaki metinlerle aynı şirketten. Yazım tarzı benzediği için sonuç biraz iyimser olabilir.
- Etiketler tek elden çıktı ve yapay zekâ yardımıyla hazırlandı. Teslimden önce bir insan `eval/gold` dosyalarını metinle karşılaştırmalıdır.
- 9 metin küçük bir örneklemdir. Yüzdeler genel başarı değil, bu metinlerdeki sonuçtur.
