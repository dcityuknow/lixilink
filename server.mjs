// Zero-dependency static server: only Node 18+ is needed to run LixiLink.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "dist");
const port = Number(process.env.PORT) || 5173;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };
if (!fs.existsSync(root)) { console.error("dist/ is missing. Run: npm install && npm run build"); process.exit(1); }

const server = http.createServer((q, r) => {
  let name = "/";
  try { name = decodeURIComponent(q.url.split("?")[0]); } catch { /* malformed URL: serve the app */ }
  let file = path.join(root, path.normalize("/" + name));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
  r.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" });
  fs.createReadStream(file).pipe(r);
});
server.on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `Port ${port} is busy. LixiLink may already be running: open http://localhost:${port}` : e.message);
  process.exit(1);
});
server.listen(port, "127.0.0.1", () => {
  const url = `http://localhost:${port}`;
  console.log(`LixiLink running at ${url}  (Ctrl+C to stop)`);
  if (!process.env.NO_OPEN) exec(`${process.platform === "win32" ? 'start ""' : process.platform === "darwin" ? "open" : "xdg-open"} ${url}`);
});
