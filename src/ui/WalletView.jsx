import React, { useCallback, useEffect, useState } from "react";
import { StrKey } from "@stellar/stellar-sdk";
import { useT } from "../i18n.js";
import * as N from "../lib/net.js";
import { USDC, trimAmount } from "../lib/tx.js";
import { store } from "../lib/store.js";
import { Copy, ErrorNote } from "./bits.jsx";

export default function WalletView({ signer, onFreighter, onBrowser, onRestore }) {
  const { t } = useT();
  const [account, setAccount] = useState(undefined), [busy, setBusy] = useState(false), [error, setError] = useState(null), [show, setShow] = useState(false), [secret, setSecret] = useState("");
  const load = useCallback(() => N.loadAccount(signer.publicKey).then(setAccount).catch(setError), [signer.publicKey]);
  useEffect(() => { setAccount(undefined); setShow(false); load(); }, [load]);
  const run = async (fn) => { setError(null); setBusy(true); try { await fn(); await load(); } catch (e) { setError(e); } finally { setBusy(false); } };
  const xlm = N.balanceOf(account), usdc = N.balanceOf(account, USDC);
  const restore = () => run(async () => {
    const s = secret.trim();
    if (!StrKey.isValidEd25519SecretSeed(s)) throw Object.assign(new Error(), { code: "bad_secret" });
    store.set("sender", s); setSecret(""); onRestore();
  });

  return <section className="panel">
    <h2>{t("your_wallet")} <span className="hint">{t(signer.kind + "_wallet")}</span></h2>
    <p className="balance">{account === undefined ? "…" : account === null ? t("not_open") : <>{trimAmount(xlm)} <span>XLM</span>{usdc !== null && <><br />{trimAmount(usdc)} <span>USDC</span></>}</>}</p>
    <p className="address"><code>{signer.publicKey}</code> <Copy text={signer.publicKey} label={t("copy_address")} /></p>
    <div className="actions">
      {account === null && signer.kind === "browser" && <button type="button" className="primary" disabled={busy} onClick={() => run(() => N.fund(signer.publicKey))}>{t("add_free")}</button>}
      {account && usdc === null && <button type="button" className="quiet" disabled={busy} onClick={() => run(() => N.addTrustline(signer, USDC))}>{t("add_usdc")}</button>}
      {signer.kind === "browser"
        ? <button type="button" className="quiet" disabled={busy} onClick={() => run(onFreighter)}>{t("connect")}</button>
        : <button type="button" className="quiet" onClick={onBrowser}>{t("disconnect")}</button>}
    </div>
    {usdc !== null && <p className="hint">{t("usdc_help")} <a href="https://faucet.circle.com" target="_blank" rel="noreferrer">faucet.circle.com</a></p>}
    <ErrorNote error={error} />
    {signer.kind === "browser" && <>
      <button type="button" className="quiet" onClick={() => setShow(!show)}>{show ? t("hide") : t("backup")}</button>
      {show && <p className="address"><code>{signer.secret}</code> <Copy text={signer.secret} label={t("copy_key")} /></p>}
      <details><summary>{t("restore")}</summary>
        <p className="hint">{t("restore_warn")} {t("secret_warn")}</p>
        <input type="password" autoComplete="off" placeholder={t("restore_ph")} value={secret} onChange={(e) => setSecret(e.target.value)} />
        <button type="button" className="quiet" disabled={!secret} onClick={restore}>{t("restore_btn")}</button>
      </details>
    </>}
  </section>;
}
