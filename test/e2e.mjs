// Browser end-to-end check against the SIMULATED ledger (requests to testnet are intercepted).
// Needs Playwright + Chromium (not a project dependency): npm i -D playwright && npx playwright install chromium
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { createLedger } from "./mock-ledger.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.env.SHOTS || "test-results";
fs.mkdirSync(SHOTS, { recursive: true });
const app = spawn(process.execPath, ["server.mjs"], { env: { ...process.env, PORT: "5391", NO_OPEN: "1" }, stdio: "ignore" });
const BASE = "http://localhost:5391/";
const ledger = createLedger();
const errors = [];
const browser = await chromium.launch();

async function newPerson(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, locale: "en-GB", acceptDownloads: true, ...options });
  await ctx.route(/(horizon-testnet|friendbot)\.stellar\.org/, (route) => {
    const q = route.request();
    const [status, data] = ledger.handle(q.method(), q.url(), q.postData() || "");
    route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(data) });
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const linkInputs = (page) => page.locator('input[aria-label="link"]').evaluateAll((els) => els.map((e) => e.value));

try {
  await new Promise((r) => setTimeout(r, 800));
  const alice = await newPerson();
  await alice.goto(BASE);
  await alice.getByLabel("Message (optional)").fill("Chúc mừng năm mới!");
  await shot(alice, "1-send");
  await alice.getByRole("button", { name: "Create link" }).click();
  await alice.getByText("Ready to send").waitFor();
  const [link] = await linkInputs(alice);
  await shot(alice, "2-link");

  // recipient on a phone, with no wallet at all
  const bob = await newPerson({ viewport: { width: 390, height: 844 } });
  await bob.goto(link);
  await bob.getByRole("button", { name: "Receive it here" }).waitFor();
  await shot(bob, "3-claim-phone");
  await bob.getByRole("button", { name: "Receive it here" }).click();
  await bob.getByText("The money is yours.").waitFor();
  await shot(bob, "4-claimed-phone");
  await bob.getByRole("button", { name: "Open my wallet" }).click();
  await bob.locator(".balance", { hasText: "XLM" }).waitFor();
  assert.match(await bob.locator(".balance").innerText(), /^6\.49/);
  await bob.goto(link);
  await bob.getByText("already claimed or returned").waitFor();

  // lucky envelopes
  await alice.getByRole("button", { name: "Lucky envelopes" }).click();
  await alice.getByRole("button", { name: "Create 6 envelopes" }).click();
  await alice.locator(".slips li").nth(5).waitFor();
  await shot(alice, "5-envelopes");
  const download = alice.waitForEvent("download");
  await alice.getByRole("button", { name: "Download CSV" }).click();
  assert.equal(fs.readFileSync(await (await download).path(), "utf8").split("\r\n").length, 7);

  // expiry and take-back
  await alice.getByRole("button", { name: "One person" }).click();
  await alice.getByLabel("If unclaimed, it can be taken back after").selectOption("120");
  await alice.getByRole("button", { name: "Create link" }).click();
  await alice.getByText("Ready to send").waitFor();
  ledger.advance(130);
  await alice.clock.install({ time: Date.now() + 130000 });
  await alice.reload();
  await alice.getByRole("button", { name: /My links/ }).click();
  await alice.getByRole("button", { name: "Take money back" }).first().click();
  await alice.locator(".pill.returned").first().waitFor();
  await shot(alice, "6-links");
  await alice.locator(".pill.claimed").first().waitFor({ timeout: 30000 });

  // wallet, Vietnamese, dark
  const dark = await newPerson({ colorScheme: "dark", locale: "vi-VN" });
  await dark.goto(BASE);
  await dark.getByRole("button", { name: "Ví", exact: true }).click();
  await dark.getByRole("button", { name: "Nhận XLM thử" }).click();
  await dark.locator(".balance", { hasText: "10000" }).waitFor();
  await dark.getByRole("button", { name: "Cho phép USDC" }).click();
  await dark.locator(".balance", { hasText: "USDC" }).waitFor();
  await shot(dark, "7-wallet-vi-dark");
  await dark.getByRole("button", { name: "Gửi", exact: true }).click();
  await shot(dark, "8-send-vi-dark");

  // Freighter button without the extension must explain itself
  await dark.getByRole("button", { name: "Ví", exact: true }).click();
  await dark.getByRole("button", { name: "Kết nối Freighter" }).click();
  await dark.getByRole("alert").waitFor({ timeout: 15000 });
  console.log("freighter message:", await dark.getByRole("alert").innerText());

  for (const p of [alice, bob, dark]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal scroll");
  assert.deepEqual(errors, []);
  console.log("e2e passed (simulated ledger)");
} finally {
  await browser.close(); app.kill();
}
