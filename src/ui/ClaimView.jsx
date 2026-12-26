import React, { useEffect, useState } from "react";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { useT } from "../i18n.js";
import * as N from "../lib/net.js";
import { browserSigner, freighterSigner } from "../lib/wallet.js";
import { AssetNote, Copy, ErrorNote, OnChain, Stamp, when } from "./bits.jsx";

export default function ClaimView({ link, onDone }) {
  const { t, lang } = useT();
  const [wallet] = useState(browserSigner);
  const [info, setInfo] = useState(undefined), [exists, setExists] = useState(null), [other, setOther] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState(null), [done, setDone] = useState(null), [showKey, setShowKey] = useState(false);

  useEffect(() => {
    let live = true;
    setInfo(undefined); setError(null); setDone(null);
    (async () => {
      const i = await N.getBalance(link.balanceId);
      // the key in the link must really be one of the two claimants
      const ok = i && i.claimants.includes(Keypair.fromSecret(link.secret).publicKey());
      if (live) setInfo(ok ? i : null);
    })().catch((e) => { if (live) { setError(e); setInfo(null); } });
    N.loadAccount(wallet.publicKey).then((a) => live && setExists(!!a)).catch(() => {});
    return () => { live = false; };
  }, [link.balanceId, link.secret, wallet.publicKey]);

  const expiry = info?.expiry ?? link.expiry;
  const expired = Date.now() / 1000 > expiry;

  async function claim(destination, destSigner) {
    setError(null); setBusy(true);
    try {
      if (!StrKey.isValidEd25519PublicKey(destination)) throw Object.assign(new Error(), { code: "bad_address" });
      const r = await N.claimLink({ secret: link.secret, balanceId: link.balanceId, destination, destSigner });
      setDone({ ...r, mine: destination === wallet.publicKey });
    } catch (e) { setError(e); } finally { setBusy(false); }
  }
  const useFreighter = async () => { setError(null); try { setOther((await freighterSigner()).publicKey); } catch (e) { setError(e); } };

  return <section className="envelope claim">
    <div className="face">
      <div className="fields">
        <h2>{t("you_got")}</h2>
        {link.note && <blockquote>{link.note}</blockquote>}
        {info && !done && !expired && <p className="hint">{t("until", { time: when(expiry, lang) })}</p>}
        <AssetNote asset={info?.asset} />
      </div>
      <Stamp amount={info?.amount ?? null} asset={info?.asset ?? null} />
    </div>

    {done ? <div className="success">
      <p className="big-ok">{t("done")}</p>
      {done.opened && done.mine && <>
        <p>{t("done_new")}</p>
        <button type="button" className="quiet" onClick={() => setShowKey(!showKey)}>{showKey ? t("hide") : t("backup")}</button>
        {showKey && <p className="address"><code>{wallet.secret}</code> <Copy text={wallet.secret} label={t("copy_key")} /></p>}
      </>}
      {done.mine && <button type="button" className="primary" onClick={onDone}>{t("go_wallet")}</button>}
      <OnChain operations={done.operations} hash={done.hash} />
    </div>
      : info === undefined ? <p className="hint">{t("loading")}</p>
        : info === null ? (error ? <ErrorNote error={error} /> : <p className="error">{t("gone")}</p>)
          : expired ? <p className="error">{t("expired")}</p>
            : <>
              <button type="button" className="primary" disabled={busy} onClick={() => claim(wallet.publicKey, wallet)}>{busy ? t("claiming") : t("receive")}</button>
              <p className="hint">{exists === false ? t("receive_hint") : t("receive_have")}</p>
              <details><summary>{t("elsewhere")}</summary>
                <label>{t("address")}<input value={other} placeholder="G…" onChange={(e) => setOther(e.target.value.trim())} /></label>
                <div className="actions">
                  <button type="button" className="quiet" disabled={busy || !other} onClick={() => claim(other)}>{t("claim_to")}</button>
                  <button type="button" className="quiet" onClick={useFreighter}>{t("use_freighter")}</button>
                </div>
              </details>
              <ErrorNote error={error} />
            </>}
  </section>;
}
