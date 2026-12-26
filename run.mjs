// One command for everything: testnet proof, contract deployment, then the app.
// Steps that already succeeded are skipped, so later runs open the app straight away.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => { try { return fs.readFileSync(path.join(root, f), "utf8"); } catch { return ""; } };
const deployed = () => { try { return !!JSON.parse(read("public/config.json")).poolContract; } catch { return false; } };
const node = Number(process.versions.node.split(".")[0]);
const results = [];

function stage(number, title, done, script) {
  console.log(`\n========== Buoc ${number}/3: ${title} ==========`);
  if (done()) { console.log("Da co tu lan truoc, bo qua."); return results.push([title, "OK"]); }
  if (node < 22) { console.log(`Can Node.js 22 tro len (may ban: ${process.versions.node}). Tai tai https://nodejs.org roi chay lai.`); return results.push([title, "BO QUA"]); }
  const r = spawnSync(process.execPath, ["--no-deprecation", path.join(root, "scripts", script)], { cwd: root, stdio: "inherit" });
  results.push([title, r.status === 0 && done() ? "OK" : "LOI"]);
}

stage(1, "Tao bang chung giao dich tren testnet (khoang 2 phut)", () => read("docs/EVIDENCE.md").includes("all steps succeeded"), "smoke.bundle.mjs");
stage(2, "Trien khai hop dong li xi nhom (khoang 3 phut)", () => deployed() && read("docs/CONTRACT_EVIDENCE.md").includes("all steps succeeded"), "contract.bundle.mjs");

console.log("\n========== Tong ket ==========");
for (const [title, state] of results) console.log(`  [${state}] ${title}`);
if (results.some(([, s]) => s === "LOI")) console.log("\nCo buoc bi loi: chup/chep toan bo cua so nay gui lai. Chay lai RUN.bat de thu lai.\nApp van mo de ban dung thu.");
console.log("\n========== Buoc 3/3: Mo ung dung (dong cua so nay de tat) ==========");
await import("./server.mjs");
