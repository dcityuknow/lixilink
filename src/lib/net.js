// Everything that talks to Horizon / Friendbot.
import { Horizon, Keypair } from "@stellar/stellar-sdk";
import { Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import * as T from "./tx.js";

// Node scripts may point at another Horizon (used by the offline simulator). Browsers always use testnet.
const env = (typeof process !== "undefined" && process.env) || {};
export const HORIZON = env.LIXILINK_HORIZON || "https://horizon-testnet.stellar.org";
const FRIENDBOT = env.LIXILINK_FRIENDBOT || "https://friendbot.stellar.org";
export const server = new Horizon.Server(HORIZON, { allowHttp: HORIZON.startsWith("http://") });
export const explorerTx = (h) => `https://stellar.expert/explorer/testnet/tx/${h}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const is404 = (e) => e?.response?.status === 404 || e?.name === "NotFoundError";
const orNull = async (p) => { try { return await p; } catch (e) { if (is404(e)) return null; throw e; } };

export const loadAccount = (pub) => orNull(server.loadAccount(pub));
export const balanceOf = (account, asset = null) =>
  account?.balances.find((b) => (asset ? b.asset_code === asset.code && b.asset_issuer === asset.issuer : b.asset_type === "native"))?.balance ?? null;

export async function fund(pub) {
  const r = await fetch(`${FRIENDBOT}/?addr=${encodeURIComponent(pub)}`);
  if (!r.ok && !(await loadAccount(pub))) throw T.codeError("friendbot_failed");
}

/** Submit a signed transaction; if the reply is lost, look it up by hash before giving up. */
export async function submit(tx, { tries = 12, wait = 2500 } = {}) {
  const hash = tx.hash().toString("hex");
  try { await server.submitTransaction(tx); return hash; }
  catch (e) {
    if (e?.response?.data?.extras?.result_codes || e?.name === "AccountRequiresMemoError") throw e;
    for (let i = 0; i < tries; i++) {
      await sleep(wait);
      const found = await server.transactions().transaction(hash).call().catch(() => null);
      if (found) { if (found.successful === false) throw e; return hash; }
    }
    throw Object.assign(T.codeError("unconfirmed"), { hash });
  }
}

export function parseBalance(rec) {
  const [code, issuer] = rec.asset.split(":");
  const times = rec.claimants.map((c) => c.predicate?.abs_before_epoch ?? (c.predicate?.abs_before ? Date.parse(c.predicate.abs_before) / 1000 : null)).filter(Boolean);
  return { amount: rec.amount, asset: rec.asset === "native" ? null : { code, issuer }, claimants: rec.claimants.map((c) => c.destination), expiry: times.length ? Math.floor(Number(times[0])) : null };
}
export async function getBalance(id) {
  const rec = await orNull(server.claimableBalances().claimableBalance(id).call());
  return rec && parseBalance(rec);
}

/** What happened to a link: open, claimed (by whom), returned, or never created. */
export async function linkStatus(balanceId, senderPub, createHash) {
  const info = await getBalance(balanceId);
  if (info) return { state: "open", expiry: info.expiry };
  const ops = await orNull(server.operations().forClaimableBalance(balanceId).limit(10).call());
  const claim = ops?.records.find((o) => o.type === "claim_claimable_balance");
  if (claim) return { state: (claim.claimant || claim.source_account) === senderPub ? "returned" : "claimed", hash: claim.transaction_hash };
  const created = createHash && (await orNull(server.transactions().transaction(createHash).call()));
  return { state: created && created.successful !== false ? "closed" : "missing" };
}

/**
 * Create one or many links. `signer` is { publicKey, sign(tx) -> tx }.
 * `onSigned` receives the link records BEFORE submission, so a dropped connection never loses the one-time keys.
 */
export async function createLinks({ signer, amounts, seconds, asset = null, onSigned }) {
  const account = await loadAccount(signer.publicKey);
  if (!account) throw T.codeError("wallet_not_funded");
  const keys = amounts.map(() => Keypair.random());
  const { tx, balanceIds } = T.buildCreateLinks(account, keys.map((k, i) => ({ recipientPub: k.publicKey(), amount: amounts[i] })), seconds, asset);
  if (asset) keys.forEach((k) => tx.sign(k));
  const signed = await signer.sign(tx);
  const hash = signed.hash().toString("hex");
  const expiry = Math.floor(Date.now() / 1000) + seconds;
  const records = keys.map((k, i) => ({ balanceId: balanceIds[i], secret: k.secret(), amount: amounts[i], asset, expiry, hash, sender: signer.publicKey, at: Date.now() }));
  onSigned?.(records);
  await submit(signed);
  return { hash, records, operations: T.describeTx(signed) };
}

/**
 * Claim into `destination`. If that account does not exist yet it is opened in the same transaction.
 * `destSigner` is needed only when the destination must approve a new trustline (USDC).
 */
export async function claimLink({ secret, balanceId, destination, destSigner }) {
  const oneTime = Keypair.fromSecret(secret);
  if (destination === oneTime.publicKey()) throw T.codeError("bad_address");
  const [info, account, dest] = await Promise.all([getBalance(balanceId), loadAccount(oneTime.publicKey()), loadAccount(destination)]);
  if (!info) throw T.codeError("already_taken");
  if (!account) throw T.codeError("link_broken");
  const { asset } = info;
  let addTrust = false, total;
  if (asset) {
    addTrust = !dest || balanceOf(dest, asset) === null;
    if (addTrust && destSigner?.publicKey !== destination) throw T.codeError("needs_trustline");
    total = T.fromStroops(T.toStroops(balanceOf(account, asset) ?? "0") + T.toStroops(info.amount));
  } else if (!dest && T.toStroops(info.amount) < T.toStroops(T.minPerLink(null))) throw T.codeError("too_small_for_new_wallet");
  let tx = T.buildClaim({ oneTimeAccount: account, balanceId, destination, destExists: !!dest, asset, total, addTrust });
  tx.sign(oneTime);
  if (addTrust) tx = await destSigner.sign(tx);
  return { hash: await submit(tx), operations: T.describeTx(tx), opened: !dest };
}

/**
 * Take an expired link back. Anyone who saw the link also holds the one-time key and could have closed or
 * altered that account, so if recovering the starter XLM fails we still claim the money on its own.
 */
export async function reclaimLink({ signer, secret, balanceId }) {
  const oneTime = Keypair.fromSecret(secret);
  const info = await getBalance(balanceId);
  if (!info) throw T.codeError("already_taken");
  const attempt = async (closeAccount, account) => {
    let tx = T.buildReclaim({
      senderAccount: await loadAccount(signer.publicKey), oneTimePub: oneTime.publicKey(), balanceId, asset: info.asset,
      closeAccount, removeTrust: !!info.asset && balanceOf(account, info.asset) !== null,
    });
    if (closeAccount) tx.sign(oneTime);
    tx = await signer.sign(tx);
    return { hash: await submit(tx), operations: T.describeTx(tx), reserveReturned: closeAccount };
  };
  const account = await loadAccount(oneTime.publicKey());
  if (account) {
    try { return await attempt(true, account); }
    catch (e) { if (!e?.response?.data?.extras?.result_codes) throw e; }
  }
  return attempt(false, null);
}

export async function addTrustline(signer, asset) {
  const account = await loadAccount(signer.publicKey);
  if (!account) throw T.codeError("wallet_not_funded");
  const tx = new TransactionBuilder(account, { fee: T.FEE, networkPassphrase: T.PASSPHRASE })
    .addOperation(Operation.changeTrust({ asset: T.toAsset(asset) })).setTimeout(180).build();
  return submit(await signer.sign(tx));
}
