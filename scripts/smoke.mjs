// Runs every LixiLink flow on Stellar testnet and writes the transaction hashes to docs/EVIDENCE.md.
// Run with: npm run evidence   (or double-click CHAY-BANG-CHUNG.bat). Takes about 2 minutes.
import fs from "node:fs";
import { Keypair, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import * as N from "../src/lib/net.js";
import * as T from "../src/lib/tx.js";
import { errorKey } from "../src/lib/errors.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const signerOf = (kp = Keypair.random()) => ({ publicKey: kp.publicKey(), sign: async (tx) => { tx.sign(kp); return tx; } });
const STEPS = 9, rows = [];
let done = 0;

function save(finished) {
  fs.mkdirSync("docs", { recursive: true });
  fs.writeFileSync("docs/EVIDENCE.md", `# On-chain evidence\n\nHorizon: ${N.HORIZON}\nRun: ${new Date().toISOString()}\nResult: ${finished ? "all steps succeeded" : `INCOMPLETE, ${done} of ${STEPS} steps`}\n\n| Step | Operations | Transaction |\n| --- | --- | --- |\n${rows.join("\n")}\n`);
}
async function step(title, fn) {
  process.stdout.write(`[${done + 1}/${STEPS}] ${String(Math.round((done / STEPS) * 100)).padStart(3)}%  ${title} ... `);
  const r = (await fn()) || {};
  done++;
  console.log("ok" + (r.hash ? "  " + N.explorerTx(r.hash) : ""));
  rows.push(`| ${title} | ${r.operations ? r.operations.join(", ") : ""} | ${r.hash ? `[${r.hash.slice(0, 12)}…](${N.explorerTx(r.hash)})` : ""} |`);
  save(false);
  return r;
}

const sender = signerOf(), friend = signerOf(), issuer = signerOf(), newbie = signerOf(), tokenNewbie = signerOf();
const COIN = { code: "LXDEMO", issuer: issuer.publicKey };
let single, envelopes, short_, token;

try {
  await step("Fund sender, existing friend and demo token issuer (Friendbot)", async () => { for (const s of [sender, friend, issuer]) await N.fund(s.publicKey); });
  await step("Create a 5 XLM link", async () => (single = await N.createLinks({ signer: sender, amounts: ["5"], seconds: 3600 })));
  await step("Recipient with NO wallet claims it; the wallet is opened by the same transaction", () =>
    N.claimLink({ secret: single.records[0].secret, balanceId: single.records[0].balanceId, destination: newbie.publicKey, destSigner: newbie }));
  await step("Create 3 lucky envelopes in one transaction", async () => (envelopes = await N.createLinks({ signer: sender, amounts: T.splitLucky("9", 3, "0.51"), seconds: 3600 })));
  await step("Claim one envelope into an existing wallet", () =>
    N.claimLink({ secret: envelopes.records[0].secret, balanceId: envelopes.records[0].balanceId, destination: friend.publicKey }));
  await step("Issue a demo token to the sender", async () => {
    await N.addTrustline(sender, COIN);
    const tx = new TransactionBuilder(await N.loadAccount(issuer.publicKey), { fee: T.FEE, networkPassphrase: T.PASSPHRASE })
      .addOperation(Operation.payment({ destination: sender.publicKey, asset: T.toAsset(COIN), amount: "100" })).setTimeout(180).build();
    return { hash: await N.submit(await issuer.sign(tx)), operations: T.describeTx(tx) };
  });
  await step("Token link claimed by a brand new wallet (wallet + trustline + payment, atomic)", async () => {
    token = await N.createLinks({ signer: sender, amounts: ["25"], seconds: 3600, asset: COIN });
    return N.claimLink({ secret: token.records[0].secret, balanceId: token.records[0].balanceId, destination: tokenNewbie.publicKey, destSigner: tokenNewbie });
  });
  await step("Create a link that expires in 60 seconds", async () => (short_ = await N.createLinks({ signer: sender, amounts: ["3"], seconds: 60 })));
  await step("Wait for expiry, then the sender takes money and reserve back", async () => {
    for (let s = 75; s > 0; s -= 15) { process.stdout.write(`${s}s `); await sleep(N.HORIZON.startsWith("https") ? 15000 : 10); }
    if (process.env.LIXILINK_SIMULATED) await fetch(`${N.HORIZON}/advance`);
    return N.reclaimLink({ signer: sender, secret: short_.records[0].secret, balanceId: short_.records[0].balanceId });
  });
  save(true);
  console.log("100%  Wrote docs/EVIDENCE.md");
} catch (e) {
  const why = errorKey(e);
  console.log(`FAILED\n\nReason: ${why.key} ${why.detail || ""}\n${e.stack || e}\n\nCopy this whole window when reporting the problem.`);
  save(false);
  process.exitCode = 1;
}
