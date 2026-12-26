// Pure transaction builders. No network access, so every one of them is unit-testable offline.
import { Asset, Claimant, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";

export const USDC = { code: "USDC", issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5" }; // Circle testnet issuer
export const FEE = "1000"; // stroops per operation, above the 100 minimum to survive fee surges
export const PASSPHRASE = Networks.TESTNET;

// XLM put into each one-time account. Issued assets need extra room for a trustline plus opening a new wallet.
export const starterXlm = (asset) => (asset ? "3.1" : "1.5");
export const maxLinks = (asset) => (asset ? 19 : 20); // 20 signatures per transaction is the protocol limit
export const minPerLink = (asset) => (asset ? "0.01" : "0.51"); // XLM: enough to open a brand new wallet on claim

export const toAsset = (a) => (a ? new Asset(a.code, a.issuer) : Asset.native());
export const assetCode = (a) => (a ? a.code : "XLM");
export const sameAsset = (a, b) => (!a && !b) || (!!a && !!b && a.code === b.code && a.issuer === b.issuer);

// ---- exact decimal maths (7 decimals, no floating point) ----
export function toStroops(v) {
  const m = String(v).trim().match(/^(\d{1,11})(?:\.(\d{0,7}))?$/);
  if (!m) throw codeError("bad_amount");
  return BigInt(m[1]) * 10000000n + BigInt((m[2] || "").padEnd(7, "0"));
}
export const fromStroops = (n) => `${n / 10000000n}.${String(n % 10000000n).padStart(7, "0")}`;
export const trimAmount = (v) => String(v).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
export const codeError = (code) => Object.assign(new Error(code), { code });

const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/** Split `total` into `count` random shares, each at least `min`, summing exactly to `total`. */
export function splitLucky(total, count, min, random = secureRandom) {
  const T = toStroops(total), m = toStroops(min), n = BigInt(count);
  if (count < 1 || T < m * n) throw codeError("split_too_small");
  const spare = T - m * n;
  const weights = Array.from({ length: count }, () => BigInt(1 + Math.floor(random() * 1000000)));
  const sum = weights.reduce((a, b) => a + b, 0n);
  const cent = 100000n; // whole hundredths, so envelopes read nicely
  const shares = weights.map((w) => m + ((spare * w) / sum / cent) * cent);
  shares[0] += T - shares.reduce((a, b) => a + b, 0n); // rounding remainder
  return shares.map(fromStroops);
}

const builder = (account) => new TransactionBuilder(account, { fee: FEE, networkPassphrase: PASSPHRASE });

/** One atomic transaction that opens N links: a one-time account plus a claimable balance for each. */
export function buildCreateLinks(senderAccount, links, seconds, asset = null) {
  if (!links.length || links.length > maxLinks(asset)) throw codeError("too_many_links");
  const sender = senderAccount.accountId();
  const b = builder(senderAccount);
  const balanceOps = [];
  let index = 0;
  for (const { recipientPub, amount } of links) {
    const before = Claimant.predicateBeforeRelativeTime(String(seconds));
    b.addOperation(Operation.createAccount({ destination: recipientPub, startingBalance: starterXlm(asset) })); index++;
    if (asset) { b.addOperation(Operation.changeTrust({ asset: toAsset(asset), source: recipientPub })); index++; }
    b.addOperation(Operation.createClaimableBalance({
      asset: toAsset(asset), amount,
      claimants: [new Claimant(recipientPub, before), new Claimant(sender, Claimant.predicateNot(before))],
    }));
    balanceOps.push(index++);
  }
  const tx = b.setTimeout(180).build();
  return { tx, balanceIds: balanceOps.map((i) => tx.getClaimableBalanceId(i)) };
}

/**
 * Claim a link and close its one-time account, all or nothing.
 * If `destExists` is false the wallet is opened inside the same transaction (no faucet, no prior account).
 * For issued assets `total` is everything the one-time account will hold after claiming.
 */
export function buildClaim({ oneTimeAccount, balanceId, destination, destExists, asset = null, total, addTrust = false }) {
  const b = builder(oneTimeAccount).addOperation(Operation.claimClaimableBalance({ balanceId }));
  if (!destExists) b.addOperation(Operation.createAccount({ destination, startingBalance: asset ? "1.5" : "1" }));
  if (asset) {
    if (addTrust) b.addOperation(Operation.changeTrust({ asset: toAsset(asset), source: destination }));
    b.addOperation(Operation.payment({ destination, asset: toAsset(asset), amount: total }));
    b.addOperation(Operation.changeTrust({ asset: toAsset(asset), limit: "0" }));
  }
  return b.addOperation(Operation.accountMerge({ destination })).setTimeout(180).build();
}

/** Sender takes an expired link back. `closeAccount` also recovers the starter XLM. */
export function buildReclaim({ senderAccount, oneTimePub, balanceId, asset = null, closeAccount = true, removeTrust = false }) {
  const b = builder(senderAccount).addOperation(Operation.claimClaimableBalance({ balanceId }));
  if (closeAccount) {
    if (asset && removeTrust) b.addOperation(Operation.changeTrust({ asset: toAsset(asset), limit: "0", source: oneTimePub }));
    b.addOperation(Operation.accountMerge({ destination: senderAccount.accountId(), source: oneTimePub }));
  }
  return b.setTimeout(180).build();
}

/** Short, readable list of what a transaction does; shown in the UI. */
export const describeTx = (tx) => tx.operations.map((o) => o.type);
