# LixiLink: money in a link, no wallet needed

Send XLM or USDC on Stellar as a link or QR code. **The person receiving it needs no wallet**: claiming the link opens one for them in the same transaction. If nobody claims it in time, the sender takes it back, enforced by the ledger.

Built for Stellar Hacks: Full Orbit. Testnet only.

## Why
The hardest step of sending crypto to family or friends is the first one: the recipient has to install a wallet, fund it and send you an address before you can pay them. LixiLink turns that around. Money goes out first; the wallet appears when it is claimed.

## What it does
- **Wallet-less claim.** One atomic transaction claims the money, opens the recipient's account and closes the temporary one. No faucet, no fee for the recipient, no sign-up.
- **Lucky envelopes.** Up to 20 links in a single transaction, split equally or at random, with printable QR slips and CSV export. The name comes from lì xì, the Vietnamese Lunar New Year red envelope; this is its digital form, also usable for giveaways and small payouts.
- **Expiry enforced on-chain.** Claim predicates give the recipient the money before the deadline and the sender after it.
- **XLM and USDC** (or any issued asset in the library), including trustline setup inside the claim.
- **Two wallets:** a browser key for instant demos, or the Freighter extension.
- English and Vietnamese, light and dark, phone-first claim page.
- No backend, no database, no smart contract to trust: only native Stellar operations.

## Run
Windows: double-click `CHAY.bat` (Node.js 18+, nothing to download). Elsewhere: `npm start`. Opens http://localhost:5173.

Testnet proof: double-click `CHAY-BANG-CHUNG.bat` or `npm run evidence` (about 2 minutes). It runs every flow and writes transaction links to `docs/EVIDENCE.md`.

## How it works
| Moment | Operations in one transaction | Signed by |
| --- | --- | --- |
| Create (XLM) | `createAccount` (one-time, 1.5 XLM) + `createClaimableBalance`, repeated per envelope | sender |
| Create (USDC) | `createAccount` (3.1 XLM) + `changeTrust` + `createClaimableBalance` | sender + one-time keys |
| Claim, no wallet yet | `claimClaimableBalance` + `createAccount` + `accountMerge` | one-time key |
| Claim, existing wallet | `claimClaimableBalance` + `accountMerge` | one-time key |
| Claim USDC | adds `changeTrust` / `payment` / remove trustline | one-time key (+ recipient if a trustline is needed) |
| Take back | `claimClaimableBalance` + `accountMerge` of the one-time account | sender + one-time key |

A link is `<site>/#/c/<one-time secret>.<balance id>.<expiry>[.<note>]`. Everything is after `#`, so the web server never receives it. Amount, asset and expiry shown to the recipient are read from the ledger, not from the link.

### Reliability details
- Link keys are saved **before** the transaction is submitted, so a dropped connection cannot lose them.
- If the network reply is lost, the transaction is looked up by hash before an error is shown.
- Amounts are handled as integer stroops, never floating point.

## Security notes
- A link is like cash: whoever holds it can claim it.
- The holder of a link also controls the one-time account, so they could remove its starter XLM outside this app. The money in the claimable balance is still protected by its predicates; "Take money back" detects this and claims the money alone.
- The browser wallet secret lives in `localStorage`. Fine for testnet; a real-money version should use a hardware wallet, Freighter or passkeys.
- `npm audit` currently reports advisories in transitive dependencies of the Stellar SDK (`toml`) and Freighter API (`semver`). LixiLink does not parse TOML or version ranges itself. Upgrading is a major-version change and has not been done.

## Test status
| What | Status |
| --- | --- |
| 12 logic tests + one-click evidence script (`npm test`) | pass against a **simulated** ledger (`test/mock-ledger.mjs`) |
| Browser flows: create, claim without wallet, envelopes, CSV, take back, wallet (`npm run test:e2e`, needs Playwright) | pass against the simulated ledger |
| Real Stellar testnet | **not tested yet**; run the evidence script |
| Freighter signing | **not tested** (only the "extension not found" message) |
| Circle testnet USDC | **not tested** (token flow tested with a demo asset in the simulator) |
| Print layout, GitHub Pages / Netlify / Vercel deploy | **not tested** |

## Deploy
The app is static files in `dist/`.
- **GitHub Pages:** in the repository, Settings → Pages → Source: *GitHub Actions*, then push to `main`.
- **Netlify / Vercel:** import the repository; `netlify.toml` and `vercel.json` are included.

## Develop
```
npm install
npm run dev
npm test
npm run build    # rebuilds dist/ and the evidence script; commit both
```
`src/lib/tx.js` holds the pure transaction builders, `src/lib/net.js` the network flows, `src/ui/` the screens.

## Possible next steps
Passkey smart wallets, fee sponsorship so links can be smaller, and a Soroban version for partial or group claims.
