import { describe, it, expect } from "vitest";
import { isContractPage } from "./detect";

describe("isContractPage", () => {
  it.each([
    ["/terms", "", []],
    ["/gizlilik-politikasi", "", []],
    ["/x", "Mesafeli Satış Sözleşmesi", []],
    ["/x", "", ["KVKK Aydınlatma Metni"]],
    ["/legal/privacy", "", []]
  ])("%s | %s | %s sözleşme sayfası", (path, title, headings) => {
    expect(isContractPage(path, title, headings)).toBe(true);
  });

  it.each([
    ["/urun/kirmizi-ayakkabi", "Kırmızı ayakkabı", ["Yorumlar"]],
    ["/", "Haberler", ["Son dakika"]],
    ["/blog/determine", "Hizmetlerimiz", []]
  ])("%s | %s sözleşme sayfası değil", (path, title, headings) => {
    expect(isContractPage(path, title, headings)).toBe(false);
  });
});
