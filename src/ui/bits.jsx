import React, { useState } from "react";
import { useT } from "../i18n.js";
import { errorKey } from "../lib/errors.js";
import { explorerTx } from "../lib/net.js";
import { USDC, sameAsset, trimAmount, assetCode } from "../lib/tx.js";

export const short = (k) => `${k.slice(0, 5)}…${k.slice(-5)}`;
export const when = (s, lang) => new Date(s * 1000).toLocaleString(lang === "vi" ? "vi-VN" : "en-GB", { dateStyle: "medium", timeStyle: "short" });

export function Copy({ text, label }) {
  const { t } = useT(); const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); } catch { window.prompt(t("copy"), text); } };
  return <button type="button" className="quiet" onClick={copy}>{done ? t("copied") : (label ?? t("copy"))}</button>;
}

export function ErrorNote({ error }) {
  const { t } = useT();
  if (!error) return null;
  const { key, detail, vars } = error.key ? error : errorKey(error);
  return <p className="error" role="alert">{t(key, vars)}{detail && <small>{detail}</small>}</p>;
}

export const TxLink = ({ hash }) => { const { t } = useT(); return <a href={explorerTx(hash)} target="_blank" rel="noreferrer">{t("view_tx")}</a>; };

export function OnChain({ operations, hash }) {
  const { t } = useT();
  return <details className="onchain"><summary>{t("onchain")}</summary><p>{t("atomic")}</p><ol>{operations.map((o, i) => <li key={i}><code>{o}</code></li>)}</ol><TxLink hash={hash} /></details>;
}

/** The postage stamp that carries the amount. */
export function Stamp({ amount, asset, small }) {
  const text = amount === null || amount === "" ? "–" : trimAmount(amount);
  return <div className={"stamp" + (small ? " small" : "")}><span className="stamp-amount" style={{ fontSize: small ? undefined : `${Math.max(26, 60 - Math.max(0, text.length - 4) * 7)}px` }}>{text}</span><span className="stamp-code">{assetCode(asset)}</span></div>;
}

export function AssetNote({ asset }) {
  const { t } = useT();
  if (!asset) return null;
  return <p className="hint">{sameAsset(asset, USDC) ? t("usdc_note") : t("unverified", { i: short(asset.issuer) })}</p>;
}
