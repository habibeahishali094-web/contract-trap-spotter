import { build } from "esbuild";
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
// cpSync, Windows'ta yolunda Türkçe harf olan klasörlerde sessizce çöküyor.
for (const file of readdirSync("public")) copyFileSync(`public/${file}`, `dist/${file}`);

const shared = {
  bundle: true,
  format: "iife",
  target: "chrome120",
  charset: "utf8",
  legalComments: "eof",
  loader: { ".css": "text" },
  minify: true,
  logLevel: "warning"
};
await build({
  ...shared,
  entryPoints: ["src/extension/background.ts", "src/extension/detector.ts", "src/extension/app.ts", "src/extension/options.ts"],
  outdir: "dist"
});
// Cypress uzantı sayfası açamaz; bu parça chrome.* arayüzünü taklit edip aynı app.js'i çalıştırır.
await build({ ...shared, entryPoints: ["cypress/support/harness.ts"], outdir: "dist-e2e" });
console.log("dist/ hazır. chrome://extensions > Geliştirici modu > Paketlenmemiş öğe yükle > dist klasörü");
