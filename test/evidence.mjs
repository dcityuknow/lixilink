// Runs the bundled one-click evidence script against the SIMULATED ledger, in a temp folder.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startMockServer } from "./mock-ledger.mjs";

const bundle = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "smoke.bundle.mjs");
const mock = await startMockServer(), cwd = fs.mkdtempSync(path.join(os.tmpdir(), "paylink-"));
const code = await new Promise((done) => spawn(process.execPath, [bundle], { cwd, stdio: "inherit", env: { ...process.env, PAYLINK_HORIZON: mock.url, PAYLINK_FRIENDBOT: mock.url, PAYLINK_SIMULATED: "1" } }).on("exit", done));
assert.equal(code, 0);
assert.match(fs.readFileSync(path.join(cwd, "docs/EVIDENCE.md"), "utf8"), /all steps succeeded/);
mock.close(); fs.rmSync(cwd, { recursive: true });
console.log("evidence script passed (simulated ledger)");
