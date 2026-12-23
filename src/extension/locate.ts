import { normalizeText } from "../core/text";

/** Alıntıyı sayfada bulur. Sayfanın DOM'unu değiştirmez, yalnızca Range döndürür. */
export function locateQuote(quote: string, own?: Element): Range | null {
  // Maskelenmiş parça ([EMAIL] gibi) sayfada yoktur: alıntının en uzun gerçek parçası aranır.
  const needle = quote
    .split(/\[(?:TCKN|IBAN|TEL|EMAIL|KARANTİNA)\]/)
    .map(normalizeText)
    .sort((a, b) => b.length - a.length)[0];
  if (!needle || needle.length < 4) return null;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (node) =>
    own?.contains(node) || node.parentElement?.closest("script, style, noscript, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  );
  let text = "";
  const map: { node: Text; offset: number }[] = [];
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (let i = 0; i < node.data.length; i++) {
      const raw = node.data[i]!;
      const ch = /\s/.test(raw) ? " " : normalizeText(raw);
      if (ch === " " && text.endsWith(" ")) continue;
      for (const c of ch) {
        text += c;
        map.push({ node, offset: i });
      }
    }
  }
  const start = text.indexOf(needle);
  if (start < 0) return null;
  const from = map[start]!;
  const to = map[start + needle.length - 1]!;
  const range = document.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset + 1);
  return range;
}

export function showQuote(quote: string, own?: Element): boolean {
  const range = locateQuote(quote, own);
  if (!range) return false;
  const start = range.startContainer.parentElement;
  start?.closest("details")?.setAttribute("open", "");
  if ("highlights" in CSS) CSS.highlights.set("cts-quote", new Highlight(range));
  if (!document.getElementById("cts-highlight")) {
    const style = document.createElement("style");
    style.id = "cts-highlight";
    style.textContent = "::highlight(cts-quote){background-color:#ffe14d;color:#14213d}";
    document.head.append(style);
  }
  const box = range.getBoundingClientRect();
  window.scrollTo({ top: scrollY + box.top - innerHeight * 0.3, behavior: "smooth" });
  return true;
}
