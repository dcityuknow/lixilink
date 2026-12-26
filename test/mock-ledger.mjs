// A small in-memory SIMULATION of the parts of Stellar that LixiLink uses: reserves, signatures, predicates,
// atomic transactions and the matching Horizon endpoints. It is a test double, NOT proof of testnet behaviour.
import http from "node:http";
import { Keypair, Networks, TransactionBuilder } from "@stellar/stellar-sdk";

const S = 10000000n, HALF = 5000000n;
const st = (v) => { const [i, f = ""] = String(v).split("."); return BigInt(i) * S + BigInt(f.padEnd(7, "0").slice(0, 7)); };
const dec = (n) => `${n / S}.${String(n % S).padStart(7, "0")}`;
const key = (a) => (a.isNative() ? "native" : `${a.getCode()}:${a.getIssuer()}`);
class Fail extends Error { constructor(tx, ops) { super(tx); this.codes = { transaction: tx, ...(ops && { operations: ops }) }; } }

export function createLedger() {
  const state = { accounts: new Map(), balances: new Map(), txs: new Map(), ops: new Map(), seq: 1000n, now: () => Math.floor(Date.now() / 1000) + offset };
  let offset = 0;
  const minBalance = (s, id) => {
    const a = s.accounts.get(id);
    const sponsoring = [...s.balances.values()].filter((b) => b.sponsor === id).reduce((n, b) => n + b.claimants.length, 0);
    return BigInt(2 + a.trust.size + sponsoring) * HALF;
  };
  const clone = () => ({
    accounts: new Map([...state.accounts].map(([k, a]) => [k, { ...a, trust: new Map(a.trust) }])),
    balances: new Map(state.balances), history: [],
  });
  const holds = (p, t) => (p.name === "before" ? t < p.at : p.name === "not" ? !holds(p.inner, t) : true);
  const convert = (p, t) => {
    const n = p.switch().name;
    if (n === "claimPredicateBeforeRelativeTime") return { name: "before", at: t + Number(p.relBefore().toString()) };
    if (n === "claimPredicateNot") return { name: "not", inner: convert(p.notPredicate(), t) };
    return { name: "always" };
  };
  const json = (p) => (p.name === "before" ? { abs_before: new Date(p.at * 1000).toISOString(), abs_before_epoch: String(p.at) } : p.name === "not" ? { not: json(p.inner) } : { unconditional: true });

  const credit = (s, id, asset, amount) => {
    const a = s.accounts.get(id);
    if (!a) throw "op_no_destination";
    if (asset === "native") a.xlm += amount;
    else if (id === asset.split(":")[1]) return;
    else { if (!a.trust.has(asset)) throw "op_no_trust"; a.trust.set(asset, a.trust.get(asset) + amount); }
  };
  const debit = (s, id, asset, amount) => {
    const a = s.accounts.get(id);
    if (asset === "native") { if (a.xlm - amount < minBalance(s, id)) throw "op_underfunded"; a.xlm -= amount; return; }
    if (id === asset.split(":")[1]) return;
    if (!a.trust.has(asset)) throw "op_src_no_trust";
    if (a.trust.get(asset) < amount) throw "op_underfunded";
    a.trust.set(asset, a.trust.get(asset) - amount);
  };

  function apply(s, op, src, tx, index) {
    const now = state.now();
    if (!s.accounts.has(src)) throw "op_no_source_account";
    switch (op.type) {
      case "createAccount": {
        if (s.accounts.has(op.destination)) throw "op_already_exists";
        const amt = st(op.startingBalance);
        if (amt < S) throw "op_low_reserve";
        debit(s, src, "native", amt);
        s.accounts.set(op.destination, { xlm: amt, trust: new Map(), seq: state.seq << 32n });
        return;
      }
      case "changeTrust": {
        const a = s.accounts.get(src), k = key(op.line);
        if (st(op.limit) === 0n) { if (!a.trust.has(k)) throw "op_invalid_limit"; if (a.trust.get(k) !== 0n) throw "op_invalid_limit"; a.trust.delete(k); return; }
        if (!a.trust.has(k)) { a.trust.set(k, 0n); if (a.xlm < minBalance(s, src)) throw "op_low_reserve"; }
        return;
      }
      case "payment": { const k = key(op.asset); debit(s, src, k, st(op.amount)); credit(s, op.destination, k, st(op.amount)); return; }
      case "createClaimableBalance": {
        const k = key(op.asset), amt = st(op.amount);
        debit(s, src, k, amt);
        const id = tx.getClaimableBalanceId(index);
        s.balances.set(id, { id, asset: k, amount: amt, sponsor: src, claimants: op.claimants.map((c) => ({ destination: c.destination, predicate: convert(c.predicate, now) })) });
        if (s.accounts.get(src).xlm < minBalance(s, src)) throw "op_low_reserve";
        s.history.push([id, { type: "create_claimable_balance", source_account: src }]);
        return;
      }
      case "claimClaimableBalance": {
        const b = s.balances.get(op.balanceId);
        if (!b) throw "op_does_not_exist";
        const c = b.claimants.find((x) => x.destination === src);
        if (!c || !holds(c.predicate, now)) throw "op_cannot_claim";
        credit(s, src, b.asset, b.amount);
        s.balances.delete(op.balanceId);
        s.history.push([op.balanceId, { type: "claim_claimable_balance", claimant: src, source_account: src }]);
        return;
      }
      case "accountMerge": {
        const a = s.accounts.get(src);
        if (!s.accounts.has(op.destination)) throw "op_no_account";
        if (a.trust.size) throw "op_has_sub_entries";
        if ([...s.balances.values()].some((b) => b.sponsor === src)) throw "op_is_sponsor";
        s.accounts.get(op.destination).xlm += a.xlm; s.accounts.delete(src); return;
      }
      default: throw "op_not_supported";
    }
  }

  function submit(xdr) {
    const tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET), hash = tx.hash().toString("hex");
    if (state.txs.has(hash)) return hash;
    const source = state.accounts.get(tx.source);
    if (!source) throw new Fail("tx_no_source_account");
    if (BigInt(tx.sequence) !== source.seq + 1n) throw new Fail("tx_bad_seq");
    const signers = [tx.source, ...tx.operations.map((o) => o.source || tx.source)];
    const used = new Set();
    for (const id of new Set(signers)) {
      const kp = Keypair.fromPublicKey(id);
      const i = tx.signatures.findIndex((d) => kp.verify(tx.hash(), d.signature()));
      if (i < 0) throw new Fail("tx_bad_auth");
      used.add(i);
    }
    if (used.size !== tx.signatures.length) throw new Fail("tx_bad_auth_extra");
    const fee = BigInt(tx.fee);
    if (source.xlm - fee < minBalance(state, tx.source)) throw new Fail("tx_insufficient_balance");
    source.xlm -= fee; source.seq += 1n; state.seq += 1n;
    const s = clone();
    tx.operations.forEach((op, i) => {
      try { apply(s, op, op.source || tx.source, tx, i); }
      catch (code) { if (typeof code !== "string") throw code; throw new Fail("tx_failed", tx.operations.map((_, j) => (j === i ? code : "op_success")).slice(0, i + 1)); }
    });
    state.accounts = s.accounts; state.balances = s.balances;
    state.txs.set(hash, { hash, successful: true });
    for (const [id, o] of s.history) state.ops.set(id, [...(state.ops.get(id) || []), { ...o, transaction_hash: hash }]);
    return hash;
  }

  const balanceJson = (b) => ({ id: b.id, asset: b.asset, amount: dec(b.amount), sponsor: b.sponsor, claimants: b.claimants.map((c) => ({ destination: c.destination, predicate: json(c.predicate) })) });
  const notFound = [404, { status: 404, title: "Resource Missing" }];

  /** (method, url, body) -> [status, json] */
  function handle(method, url, body = "") {
    const u = new URL(url, "http://x"), p = u.pathname.split("/").filter(Boolean);
    if (p[0] === "advance") { offset += 120; return [200, { ok: true }]; } // simulator-only clock control
    if (u.searchParams.has("addr")) {
      const addr = u.searchParams.get("addr");
      if (state.accounts.has(addr)) return [400, { title: "already funded" }];
      state.accounts.set(addr, { xlm: 10000n * S, trust: new Map(), seq: state.seq << 32n });
      return [200, { ok: true }];
    }
    if (method === "POST" && p[0] === "transactions") {
      try { const hash = submit(new URLSearchParams(body).get("tx")); return [200, { hash, successful: true }]; }
      catch (e) { if (e instanceof Fail) return [400, { status: 400, title: "Transaction Failed", extras: { result_codes: e.codes } }]; throw e; }
    }
    if (p[0] === "accounts") {
      const a = state.accounts.get(p[1]);
      if (!a) return notFound;
      return [200, {
        id: p[1], account_id: p[1], sequence: String(a.seq), subentry_count: a.trust.size, data_attr: {},
        balances: [...[...a.trust].map(([k, v]) => ({ asset_type: "credit_alphanum4", asset_code: k.split(":")[0], asset_issuer: k.split(":")[1], balance: dec(v) })), { asset_type: "native", balance: dec(a.xlm) }],
      }];
    }
    if (p[0] === "claimable_balances" && p[2] === "operations") return [200, { _links: { self: { href: url }, next: { href: url }, prev: { href: url } }, _embedded: { records: state.ops.get(p[1]) || [] } }];
    if (p[0] === "claimable_balances") { const b = state.balances.get(p[1]); return b ? [200, balanceJson(b)] : notFound; }
    if (p[0] === "transactions") { const t = state.txs.get(p[1]); return t ? [200, t] : notFound; }
    return notFound;
  }
  return { state, handle, submit, advance: (seconds) => { offset += seconds; } };
}

export async function startMockServer() {
  const ledger = createLedger();
  const srv = http.createServer((q, r) => {
    let body = "";
    q.on("data", (c) => (body += c));
    q.on("end", () => { const [code, data] = ledger.handle(q.method, q.url, body); r.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }); r.end(JSON.stringify(data)); });
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  return { ledger, url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}
