import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
/** Demo sitesi "/" altında, derlenmiş uzantı dosyaları "/__ext/" altında. */
export function serve(port = 4173) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const [root, rel] = path.startsWith("/__ext/") ? ["dist", path.slice(7)] : path.startsWith("/__e2e/") ? ["dist-e2e", path.slice(7)] : ["demo/site", path === "/" ? "index.html" : path];
    const file = normalize(join(root, rel));
    try {
      if (!file.startsWith(normalize(root) + sep)) throw new Error("dışarı çıkma");
      const data = await readFile(file);
      res.writeHead(200, { "Content-Type": `${TYPES[extname(file)] ?? "application/octet-stream"}; charset=utf-8` }).end(data);
    } catch {
      res.writeHead(404).end("yok");
    }
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (process.argv[1]?.endsWith("serve.mjs")) {
  await serve();
  console.log("Demo sitesi: http://127.0.0.1:4173");
}
