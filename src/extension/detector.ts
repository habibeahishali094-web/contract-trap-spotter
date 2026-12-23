import { isContractPage } from "./detect";

// Her sayfada çalışan tek parça budur ve yalnızca başlıklara bakar.
// Sözleşme sayfası değilse uzantının geri kalanı hiç yüklenmez.
const headings = [...document.querySelectorAll("h1, h2")].slice(0, 5).map((h) => h.textContent ?? "");
if (isContractPage(location.pathname, document.title, headings)) {
  chrome.runtime.sendMessage({ type: "cts:load" }).catch(() => {});
}
