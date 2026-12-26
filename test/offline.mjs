// Run with: npm test. Uses the simulated ledger in ./mock-ledger.mjs, so no network is needed.
import assert from "node:assert/strict";
import { test, after, before } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { startMockServer } from "./mock-ledger.mjs";

const mock = await startMockServer();
process.env.LIXILINK_HORIZON = mock.url;
process.env.LIXILINK_FRIENDBOT = mock.url;
const N = await import("../src/lib/net.js");
const T = await import("../src/lib/tx.js");
const { encodeLink, parseLink } = await import("../src/lib/link.js");
after(() => mock.close());

const signerOf = (kp = Keypair.random()) => ({ publicKey: kp.publicKey(), kp, sign: async (tx) => { tx.sign(kp); return tx; } });
const funded = async () => { const s = signerOf(); await N.fund(s.publicKey); return s; };
const xlm = async (pub) => Number(N.balanceOf(await N.loadAccount(pub)));
const issuer = signerOf();
const COIN = { code: "PLTEST", issuer: issuer.publicKey };

// gives `holder` 1000 units of the test asset
async function mint(holder) {
  if (!(await N.loadAccount(issuer.publicKey))) await N.fund(issuer.publicKey);
  await N.addTrustline(holder, COIN);
  const { TransactionBuilder, Operation } = await import("@stellar/stellar-sdk");
  const tx = new TransactionBuilder(await N.loadAccount(issuer.publicKey), { fee: T.FEE, networkPassphrase: T.PASSPHRASE })
    .addOperation(Operation.payment({ destination: holder.publicKey, asset: T.toAsset(COIN), amount: "1000" })).setTimeout(60).build();
  await N.submit(await issuer.sign(tx));
}
const make = (signer, amounts = ["5"], extra = {}) => N.createLinks({ signer, amounts, seconds: 3600, ...extra });

test("claim into an existing wallet closes the one-time account", async () => {
  const sender = await funded(), friend = await funded();
  const { records: [l] } = await make(sender);
  const before = await xlm(friend.publicKey);
  await N.claimLink({ secret: l.secret, balanceId: l.balanceId, destination: friend.publicKey });
  assert.ok((await xlm(friend.publicKey)) - before > 6.49);
  assert.equal(await N.loadAccount(Keypair.fromSecret(l.secret).publicKey()), null);
  assert.equal((await N.linkStatus(l.balanceId, sender.publicKey, l.hash)).state, "claimed");
});

test("someone with NO wallet: the wallet is opened by the claim itself", async () => {
  const sender = await funded(), newbie = Keypair.random().publicKey();
  const { records: [l] } = await make(sender, ["0.51"]);
  const r = await N.claimLink({ secret: l.secret, balanceId: l.balanceId, destination: newbie });
  assert.equal(r.opened, true);
  assert.deepEqual(r.operations, ["claimClaimableBalance", "createAccount", "accountMerge"]);
  assert.ok((await xlm(newbie)) > 2.0);
});

test("too small to open a new wallet is refused before submitting", async () => {
  const sender = await funded();
  const { records: [l] } = await make(sender, ["0.1"]);
  await assert.rejects(N.claimLink({ secret: l.secret, balanceId: l.balanceId, destination: Keypair.random().publicKey() }), { code: "too_small_for_new_wallet" });
});

test("expiry is enforced both ways, then the sender gets money and reserve back", async () => {
  const sender = await funded(), friend = await funded();
  const start = await xlm(sender.publicKey);
  const { records: [l] } = await make(sender);
  await assert.rejects(N.reclaimLink({ signer: sender, secret: l.secret, balanceId: l.balanceId }), (e) => e.response.data.extras.result_codes.operations.includes("op_cannot_claim"));
  mock.ledger.advance(3601);
  await assert.rejects(N.claimLink({ secret: l.secret, balanceId: l.balanceId, destination: friend.publicKey }));
  const r = await N.reclaimLink({ signer: sender, secret: l.secret, balanceId: l.balanceId });
  assert.equal(r.reserveReturned, true);
  assert.ok(start - (await xlm(sender.publicKey)) < 0.01, "only fees were spent");
  assert.equal((await N.linkStatus(l.balanceId, sender.publicKey, l.hash)).state, "returned");
});

test("reclaim still works after a link holder drains the one-time account", async () => {
  const sender = await funded(), thief = await funded();
  const { records: [l] } = await make(sender);
  const { Operation, TransactionBuilder } = await import("@stellar/stellar-sdk");
  const kp = Keypair.fromSecret(l.secret);
  const tx = new TransactionBuilder(await N.loadAccount(kp.publicKey()), { fee: T.FEE, networkPassphrase: T.PASSPHRASE })
    .addOperation(Operation.accountMerge({ destination: thief.publicKey })).setTimeout(60).build();
  tx.sign(kp); await N.submit(tx);
  mock.ledger.advance(3601);
  const r = await N.reclaimLink({ signer: sender, secret: l.secret, balanceId: l.balanceId });
  assert.equal(r.reserveReturned, false);
  assert.deepEqual(r.operations, ["claimClaimableBalance"]);
});

test("20 envelopes in one atomic transaction", async () => {
  const sender = await funded();
  const amounts = T.splitLucky("100", 20, "0.51");
  const { records, hash, operations } = await make(sender, amounts);
  assert.equal(records.length, 20); assert.equal(operations.length, 40);
  assert.ok(records.every((r) => r.hash === hash));
  for (const r of records) assert.equal((await N.getBalance(r.balanceId)).amount, r.amount);
});

test("issued asset: new recipient gets wallet, trustline and funds atomically", async () => {
  const sender = await funded(); await mint(sender);
  const me = signerOf();
  const { records: [l] } = await make(sender, ["25"], { asset: COIN });
  const r = await N.claimLink({ secret: l.secret, balanceId: l.balanceId, destination: me.publicKey, destSigner: me });
  assert.equal(r.opened, true);
  assert.equal(N.balanceOf(await N.loadAccount(me.publicKey), COIN), "25.0000000");
});

test("issued asset: foreign address without trustline is explained, not submitted", async () => {
  const sender = await funded(); await mint(sender);
  const friend = await funded();
  const { records: [l] } = await make(sender, ["2"], { asset: COIN });
  await assert.rejects(N.claimLink({ secret: l.secret, balanceId: l.balanceId, destination: friend.publicKey }), { code: "needs_trustline" });
});

test("issued asset: batch, then reclaim returns token and XLM", async () => {
  const sender = await funded(); await mint(sender);
  const start = await xlm(sender.publicKey);
  const { records } = await make(sender, Array(19).fill("1"), { asset: COIN });
  mock.ledger.advance(3601);
  for (const l of records) assert.equal((await N.reclaimLink({ signer: sender, secret: l.secret, balanceId: l.balanceId })).reserveReturned, true);
  assert.equal(N.balanceOf(await N.loadAccount(sender.publicKey), COIN), "1000.0000000");
  assert.ok(start - (await xlm(sender.publicKey)) < 0.02);
});

test("keys are handed to the caller before submission", async () => {
  const sender = signerOf(); await N.fund(sender.publicKey);
  let saved;
  await assert.rejects(make(sender, ["999999"], { onSigned: (r) => (saved = r) }));
  assert.equal(saved.length, 1);
  assert.equal((await N.linkStatus(saved[0].balanceId, sender.publicKey, saved[0].hash)).state, "missing");
});

test("lucky split is exact and respects the minimum", () => {
  for (let i = 0; i < 200; i++) {
    const s = T.splitLucky("50", 7, "0.51");
    assert.equal(s.reduce((a, v) => a + T.toStroops(v), 0n), T.toStroops("50"));
    assert.ok(s.every((v) => T.toStroops(v) >= T.toStroops("0.51")));
  }
  assert.throws(() => T.splitLucky("1", 3, "0.51"), { code: "split_too_small" });
  for (const bad of ["-1", "1e3", "abc", "1.12345678", ""]) assert.throws(() => T.toStroops(bad), { code: "bad_amount" });
});

test("links round-trip, including a Vietnamese note", () => {
  const l = { secret: Keypair.random().secret(), balanceId: "0".repeat(72), expiry: 123, note: "Chúc mừng năm mới 🧧" };
  assert.deepEqual(parseLink(new URL(encodeLink("http://a/b#old", l)).hash), l);
  assert.equal(parseLink("#/c/nope"), null);
});
