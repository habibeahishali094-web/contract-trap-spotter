/** Sayfa metnini, kullanıcının gördüğü ve görmediği olarak ikiye ayırır. */
export interface PageText {
  visible: string;
  hidden: string;
}

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA", "SELECT", "SVG", "IFRAME"]);
const CHROME_TAGS = "nav, footer, [role=navigation], [aria-label*=cookie i]";

function rgba(color: string): [number, number, number, number] {
  const n = color.match(/[\d.]+/g)?.map(Number) ?? [];
  return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1];
}

function backgroundOf(el: Element): string {
  for (let e: Element | null = el; e; e = e.parentElement) {
    const style = getComputedStyle(e);
    if (style.backgroundImage !== "none") return ""; // Resim üstünde renk karşılaştırılamaz.
    if (rgba(style.backgroundColor)[3] > 0) return style.backgroundColor;
  }
  return "rgb(255, 255, 255)";
}

/** Kapalı <details> gizli sayılmaz: kullanıcı onu açıp okuyabilir. */
function hidesText(el: Element): boolean {
  const s = getComputedStyle(el);
  if (s.display === "none" || Number(s.opacity) < 0.05) return true;
  if (s.clipPath === "inset(50%)" || s.clip === "rect(0px, 0px, 0px, 0px)") return true;
  if (s.position === "absolute" || s.position === "fixed") {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right + scrollX < 0 || r.bottom + scrollY < 0)) return true;
  }
  return false;
}

/** Yazının kendisi okunamıyorsa: çok küçük, saydam veya arka planla aynı renk. */
function unreadable(el: Element): boolean {
  const s = getComputedStyle(el);
  if (s.visibility === "hidden" || parseFloat(s.fontSize) < 4) return true;
  const [r, g, b, a] = rgba(s.color);
  if (a < 0.05) return true;
  const bg = backgroundOf(el);
  if (!bg) return false;
  const [r2, g2, b2] = rgba(bg);
  return Math.abs(r - r2) + Math.abs(g - g2) + Math.abs(b - b2) < 24;
}

const isBlock = (el: Element) => !/^(inline|contents|ruby)/.test(getComputedStyle(el).display) || el.tagName === "BR";

export function extractPage(root: HTMLElement = document.body, own?: Element): PageText {
  const visible: string[] = [];
  const hidden: string[] = [];

  const walk = (el: Element, isHidden: boolean): void => {
    if (el === own || SKIP.has(el.tagName.toUpperCase()) || el.matches(CHROME_TAGS)) return;
    const h = isHidden || hidesText(el);
    const block = isBlock(el);
    if (block) (h ? hidden : visible).push("\n");
    let target: string[] | undefined;
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent) {
        target ??= h || unreadable(el) ? hidden : visible;
        target.push(node.textContent.replace(/\s+/g, " "));
      } else if (node instanceof Element) {
        walk(node, h);
      }
    }
    if (block) (h ? hidden : visible).push("\n");
  };
  walk(root, false);

  const tidy = (parts: string[]) => parts.join("").replace(/ *\n */g, "\n").replace(/\n{2,}/g, "\n").trim();
  return { visible: tidy(visible), hidden: tidy(hidden) };
}
