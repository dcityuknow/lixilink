import React, { useState } from "react";
import QRCode from "qrcode";
import { useT } from "../i18n.js";
import * as N from "../lib/net.js";
import * as T from "../lib/tx.js";
import { encodeLink } from "../lib/link.js";
import { Copy, ErrorNote, OnChain, Stamp } from "./bits.jsx";

const TTL = [[120, "m2"], [3600, "h1"], [86400, "h24"], [604800, "d7"]];
const fail = (key, vars) => Object.assign(new Error(key), { key, vars });
const csvCell = (v) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;

export default function SendView({ signer, onSigned }) {
  const { t } = useT();
  const [mode, setMode] = useState("one"), [code, setCode] = useState("XLM"), [amount, setAmount] = useState("5"), [count, setCount] = useState("6");
  const [lucky, setLucky] = useState(true), [note, setNote] = useState(""), [ttl, setTtl] = useState(86400);
  const [busy, setBusy] = useState(""), [error, setError] = useState(null), [result, setResult] = useState(null);
  const asset = code === "USDC" ? T.USDC : null;
  const many = mode === "many", max = T.maxLinks(asset), n = many ? Number(count) : 1;

  let cost = null;
  try {
    const money = T.toStroops(amount) * (many && !lucky ? BigInt(n) : 1n);
    if (money > 0n && Number.isInteger(n) && n >= 1 && n <= max) {
      const big = BigInt(n);
      cost = {
        money, starter: T.toStroops(T.starterXlm(asset)) * big, locked: 10000000n * big,
        fee: BigInt(T.FEE) * big * (asset ? 3n : 2n),
      };
    }
  } catch { /* incomplete input */ }
  const xlm = (v) => `${T.trimAmount(T.fromStroops(v))} XLM`;

  function amounts() {
    if (many && !(Number.isInteger(n) && n >= 2 && n <= max)) throw fail("bad_count", { max });
    const min = T.minPerLink(asset);
    const list = many && lucky ? T.splitLucky(amount, n, min) : Array(n).fill(T.fromStroops(T.toStroops(amount)));
    if (list.some((a) => T.toStroops(a) < T.toStroops(min))) throw fail("amount_low", { min, code });
    return list;
  }

  async function go(e) {
    e.preventDefault(); setError(null); setResult(null);
    try {
      const list = amounts();
      if (signer.kind === "browser" && !(await N.loadAccount(signer.publicKey))) { setBusy(t("funding")); await N.fund(signer.publicKey); }
      setBusy(t("creating"));
      const text = note.trim().slice(0, 140);
      const linkOf = (r) => encodeLink(location.href, { ...r, note: text });
      const out = await N.createLinks({ signer, amounts: list, seconds: ttl, asset, onSigned: (rs) => onSigned(rs.map((r) => ({ ...r, link: linkOf(r) }))) });
      const items = await Promise.all(out.records.map(async (r) => ({ ...r, link: linkOf(r), qr: await QRCode.toDataURL(linkOf(r), { margin: 1, width: 360 }) })));
      setResult({ ...out, items, note: text });
    } catch (err) { setError(err); } finally { setBusy(""); }
  }

  function downloadCsv() {
    const rows = [["number", "amount", "asset", "link"], ...result.items.map((r, i) => [i + 1, T.trimAmount(r.amount), T.assetCode(r.asset), r.link])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\r\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "lixilink-envelopes.csv" });
    a.click(); URL.revokeObjectURL(url);
  }

  return <>
    <form className="envelope no-print" onSubmit={go}>
      <div className="face">
        <div className="fields">
          <div className="segmented" role="group">{["one", "many"].map((m) => <button type="button" key={m} aria-pressed={mode === m} onClick={() => { setMode(m); setAmount(m === "many" ? "20" : "5"); }}>{t(m)}</button>)}</div>
          <div className="row">
            <label>{many && lucky ? t("total") : t("amount")}<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} /></label>
            <label className="narrow">Token<select value={code} onChange={(e) => setCode(e.target.value)}><option>XLM</option><option>USDC</option></select></label>
          </div>
          {many && <div className="row">
            <label className="narrow">{t("count")}<input type="number" min="2" max={max} value={count} onChange={(e) => setCount(e.target.value)} /></label>
            <label>&nbsp;<select aria-label={t("lucky")} value={lucky ? "1" : "0"} onChange={(e) => setLucky(e.target.value === "1")}><option value="1">{t("lucky")}</option><option value="0">{t("equal")}</option></select></label>
          </div>}
          <label>{t("note")}<input value={note} maxLength={140} placeholder={t("notePh")} onChange={(e) => setNote(e.target.value)} /><span className="hint">{t("noteHint")}</span></label>
          <label>{t("expiry")}<select value={ttl} onChange={(e) => setTtl(Number(e.target.value))}>{TTL.map(([v, k]) => <option key={v} value={v}>{t(k)}</option>)}</select></label>
        </div>
        <Stamp amount={amount} asset={asset} />
      </div>
      {cost && <dl className="cost">
        <dt>{t("cost_money")}</dt><dd>{T.trimAmount(T.fromStroops(cost.money))} {code}</dd>
        <dt>{t("cost_starter")}</dt><dd>{xlm(cost.starter)}</dd>
        <dt>{t("cost_locked")}</dt><dd>{xlm(cost.locked)}</dd>
        <dt>{t("cost_fee")}</dt><dd>{xlm(cost.fee)}</dd>
      </dl>}
      <button className="primary" disabled={!!busy}>{busy || (many ? t("create_many", { n: count || 0 }) : t("create_one"))}</button>
      <ErrorNote error={error} />
    </form>

    {result && <section className="results" aria-live="polite">
      <div className="results-head no-print">
        <div><h2>{t("ready")}</h2><p className="hint">{t("ready_hint")}</p></div>
        {result.items.length > 1 && <div className="actions">
          <Copy label={t("copy_all")} text={result.items.map((r, i) => `${i + 1}. ${r.link}`).join("\n")} />
          <button type="button" className="quiet" onClick={() => window.print()}>{t("print")}</button>
          <button type="button" className="quiet" onClick={downloadCsv} title={t("csv_warn")}>{t("csv")}</button>
        </div>}
      </div>
      <ul className="slips">{result.items.map((r) => <li key={r.balanceId}>
        <img src={r.qr} alt="QR code of the claim link" />
        <Stamp small amount={r.amount} asset={r.asset} />
        {result.note && <p className="slip-note">{result.note}</p>}
        <div className="no-print"><input readOnly aria-label="link" value={r.link} onFocus={(e) => e.target.select()} /><Copy text={r.link} /></div>
      </li>)}</ul>
      <div className="no-print"><OnChain operations={result.operations} hash={result.hash} /></div>
    </section>}
  </>;
}
