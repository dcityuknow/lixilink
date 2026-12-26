import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { I18n, translate } from "./i18n.js";
import { store } from "./lib/store.js";
import { parseLink } from "./lib/link.js";
import { browserSigner, freighterSigner } from "./lib/wallet.js";
import SendView from "./ui/SendView.jsx";
import LinksView from "./ui/LinksView.jsx";
import WalletView from "./ui/WalletView.jsx";
import ClaimView from "./ui/ClaimView.jsx";
import "./styles.css";

function App() {
  const [lang, setLang] = useState(() => store.get("lang") ?? (navigator.language?.startsWith("vi") ? "vi" : "en"));
  const i18n = useMemo(() => ({ lang, t: translate(lang) }), [lang]);
  const { t } = i18n;
  const [hash, setHash] = useState(location.hash), [tab, setTab] = useState("send");
  const [signer, setSigner] = useState(browserSigner);
  const [links, setLinks] = useState(() => store.get("links", []).filter((l) => l?.balanceId && l.sender));
  useEffect(() => { const f = () => setHash(location.hash); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { document.documentElement.lang = lang; store.set("lang", lang); }, [lang]);

  const claim = parseLink(hash);
  const onSigned = (records) => setLinks((old) => { const next = [...records, ...old]; store.set("links", next); return next; });
  const openWallet = () => { history.pushState(null, "", location.pathname + location.search); setHash(""); setSigner(browserSigner()); setTab("wallet"); };
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);

  return <I18n.Provider value={i18n}><main>
    <header className="no-print">
      <div><h1>LixiLink</h1><p>{t("tagline")}</p></div>
      <button type="button" className="quiet" onClick={() => setLang(lang === "en" ? "vi" : "en")}>{lang === "en" ? "Tiếng Việt" : "English"}</button>
    </header>
    <p className="badge no-print">{t("testnet")}</p>
    {claim ? <ClaimView key={claim.balanceId} link={claim} onDone={openWallet} /> : <>
      <nav className="no-print">{["send", "links", "wallet"].map((k) => <button type="button" key={k} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>{t(k)}{k === "links" && links.length > 0 ? ` (${links.length})` : ""}</button>)}</nav>
      {/* Send stays mounted so freshly made links survive a tab switch */}
      <div hidden={tab !== "send"}><SendView signer={signer} onSigned={onSigned} /></div>
      {tab === "links" && <LinksView signer={signer} items={links} />}
      {tab === "wallet" && <WalletView signer={signer} onFreighter={async () => setSigner(await freighterSigner())} onBrowser={() => setSigner(browserSigner())} onRestore={() => setSigner(browserSigner())} />}
      {local && <p className="hint no-print">{t("local")}</p>}
    </>}
    <footer className="no-print">{t("footer")}</footer>
  </main></I18n.Provider>;
}

createRoot(document.getElementById("root")).render(<App />);
