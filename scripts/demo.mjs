/** npm run demo           sabit model cevaplarıyla kayıt
 *  npm run demo -- --live gerçek Jev ve LLM ile kayıt (.env içindeki anahtar) */
import "dotenv/config";
import { spawn } from "node:child_process";
import { copyFileSync } from "node:fs";
import { serve } from "./serve.mjs";

const live = process.argv.includes("--live");
if (live && !process.env.OPENROUTER_API_KEY) {
  console.error("--live için .env dosyasında OPENROUTER_API_KEY gerekli.");
  process.exit(1);
}
const server = await serve();
// Komut listesi gizlenince site videoda tam boy görünür.
const env = { ...process.env, CYPRESS_NO_COMMAND_LOG: "1", ...(live ? { CYPRESS_LIVE_KEY: process.env.OPENROUTER_API_KEY } : {}) };
const child = spawn("npx cypress run", { stdio: "inherit", shell: true, env });
child.on("exit", (code) => {
  server.close();
  if (code === 0) {
    copyFileSync("cypress/videos/demo.cy.js.mp4", "docs/demo.mp4");
    console.log("Video: docs/demo.mp4");
  }
  process.exit(code ?? 1);
});
