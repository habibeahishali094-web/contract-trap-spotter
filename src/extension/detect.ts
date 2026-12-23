const TERMS = /(kullan[ıi]m|hizmet|üyelik|abonelik|mesafeli sat[ıi]ş|kullan[ıi]c[ıi])\s*(koşul|şart|sözleşme)|gizlilik (politika|bildirim|sözleşme)|ayd[ıi]nlatma metni|kvkk|kişisel verilerin (korunmas[ıi]|işlenmesi)|terms (of|and|&) (service|use|conditions)|privacy (policy|notice|statement)|user agreement|subscription (terms|agreement)|cookie policy/i;
const PATH = /(terms|tos|privacy|gizlilik|kosul|sozlesme|kullanim-?sart|kvkk|aydinlatma|legal|eula|user-agreement)([-_/.]|$)/i;

export function isContractPage(path: string, title: string, headings: string[]): boolean {
  return PATH.test(path) || TERMS.test(title) || headings.some((h) => TERMS.test(h));
}
