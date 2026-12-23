import { DEFAULT_SETTINGS, type Settings } from "./messages";

const form = document.querySelector<HTMLFormElement>("form")!;
const status = document.querySelector<HTMLElement>("#status")!;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;

chrome.storage.local.get(DEFAULT_SETTINGS as unknown as Record<string, unknown>).then((stored) => {
  const s = stored as unknown as Settings;
  field("apiKey").value = s.apiKey;
  field("llmModel").value = s.llmModel;
  field("jevModel").value = s.jevModel;
  field("useJev").checked = s.useJev;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const settings: Settings = {
    apiKey: field("apiKey").value.trim(),
    llmModel: field("llmModel").value.trim() || DEFAULT_SETTINGS.llmModel,
    jevModel: field("jevModel").value.trim() || DEFAULT_SETTINGS.jevModel,
    useJev: field("useJev").checked
  };
  await chrome.storage.local.set(settings);
  status.textContent = "Kaydedildi.";
});
