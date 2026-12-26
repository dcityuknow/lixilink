import React, { useEffect, useState } from "react";
import { useT } from "../i18n.js";
import * as N from "../lib/net.js";
import { assetCode, trimAmount } from "../lib/tx.js";
import { Copy, ErrorNote, TxLink, short, when } from "./bits.jsx";

export default function LinksView({ signer, items }) {
  const { t, lang } = useT();
  const [status, setStatus] = useState({}), [busy, setBusy] = useState(""), [error, setError] = useState(null), [notice, setNotice] = useState("");
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true, timer;
    const settled = new Set();
    const tick = async () => {
      // one request at a time, and finished links are not asked about again
      for (const i of items) {
        if (!live) return;
        if (settled.has(i.balanceId)) continue;
        try {
          const s = await N.linkStatus(i.balanceId, i.sender, i.hash);
          if (s.state !== "open" && !(s.state === "missing" && Date.now() - i.at < 200000)) settled.add(i.balanceId);
          if (live) setStatus((old) => ({ ...old, [i.balanceId]: s }));
        } catch { /* keep the last known status */ }
      }
      if (live) timer = setTimeout(tick, 8000);
    };
    tick();
    return () => { live = false; clearTimeout(timer); };
  }, [items, round]);

  async function reclaim(i) {
    setError(null); setNotice(""); setBusy(i.balanceId);
    try {
      const r = await N.reclaimLink({ signer, secret: i.secret, balanceId: i.balanceId });
      if (!r.reserveReturned) setNotice(t("partial"));
      setStatus((old) => ({ ...old, [i.balanceId]: { state: "returned", hash: r.hash } }));
    } catch (e) { setError(e); setRound((x) => x + 1); } finally { setBusy(""); }
  }

  if (!items.length) return <p className="empty">{t("empty_links")}</p>;
  return <section>
    <ErrorNote error={error} />{notice && <p className="hint">{notice}</p>}
    <ul className="ledger">{items.map((i) => {
      const s = status[i.balanceId], expiry = s?.expiry ?? i.expiry, expired = Date.now() / 1000 > expiry;
      const state = !s ? "unknown" : s.state === "open" && expired ? "expired" : s.state;
      return <li key={i.balanceId}>
        <div><strong>{trimAmount(i.amount)} {assetCode(i.asset)}</strong><span className="hint">{when(i.at / 1000, lang)}</span></div>
        <span className={"pill " + state}>{t("st_" + state, { time: when(expiry, lang) })}</span>
        <div className="actions">
          {state === "open" && <Copy text={i.link} />}
          {state === "expired" && (i.sender === signer.publicKey
            ? <button type="button" className="primary" disabled={!!busy} onClick={() => reclaim(i)}>{busy === i.balanceId ? t("taking") : t("take_back")}</button>
            : <span className="hint">{t("other_wallet", { w: short(i.sender) })}</span>)}
          <TxLink hash={s?.hash ?? i.hash} />
        </div>
      </li>;
    })}</ul>
  </section>;
}
