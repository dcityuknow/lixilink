# LixiLink

**Money in a link. No wallet needed.**

LixiLink sends value on Stellar as a link or QR code. The recipient does not need a wallet, an exchange account or a single lumen: opening the link and tapping once creates the account and delivers the money in **one atomic transaction**. Unclaimed money returns to the sender, enforced by the ledger rather than by a server.

The name comes from *lì xì*, the red envelope given at Vietnamese Lunar New Year.

> Stellar testnet only. Built for Stellar Hacks: Full Orbit.

| Send | Receive (no wallet) | Group envelope |
| :---: | :---: | :---: |
| <img src="docs/img/send.png" width="300" alt="Send screen"> | <img src="docs/img/claim.png" width="200" alt="Claim screen on a phone"> | <img src="docs/img/group.png" width="200" alt="Group envelope screen on a phone"> |

<sub>Screenshots are from the automated browser test, which runs against a simulated ledger.</sub>

## Contents
[The problem](#the-problem) · [Features](#features) · [Quick start](#quick-start) · [Architecture](#architecture) · [Protocol design](#protocol-design) · [Smart contract](#smart-contract) · [Security](#security-model) · [Testing](#testing-and-verification-status) · [Deployment](#deployment) · [Roadmap](#roadmap)

## The problem
Paying someone in crypto usually starts with homework for the **recipient**: install a wallet, fund it, copy an address, send it back. Most people never finish. LixiLink reverses the order: the money is sent first, and the wallet appears at the moment it is claimed.

**Who it is for:** gifts and lucky money, small remittances to first-time users, event giveaways, and paying contributors who are new to Stellar.

## Features
| Feature | What the user gets | Stellar building block |
| --- | --- | --- |
| Wallet-less claim | One tap, no faucet, no fee for the recipient | `claimClaimableBalance` + `createAccount` + `accountMerge` |
| Lucky envelopes | Up to 20 links (19 for tokens) in one transaction, equal or random, printable QR slips, CSV | Multi-operation transactions |
| Group envelope | One link for up to 100 people | Soroban contract |
| Take-back | Sender recovers unclaimed money | Claim predicates / contract `refund` |
| USDC and issued assets | Trustline is set up inside the claim | `changeTrust` + `payment` |
| Two signers | Instant in-browser test wallet or Freighter | Freighter API |
| Usability | English and Vietnamese, light and dark, phone-first claim page | |

## Quick start
| Platform | Command |
| --- | --- |
| Windows | double-click `RUN.bat` |
| macOS / Linux | `npm start` |

Requires **Node.js 22+** (18+ runs the app only). No `npm install` is needed: the web app is prebuilt in `dist/` and the scripts are bundled.

The launcher:
1. runs every payment-link flow on testnet and writes `docs/EVIDENCE.md`;
2. deploys and exercises the contract and writes `docs/CONTRACT_EVIDENCE.md`;
3. opens the app at http://localhost:5173.

Steps that have already succeeded are skipped.

## Architecture
There is no backend and no database. The browser builds and signs transactions; the ledger is the only source of truth.

```mermaid
flowchart LR
  subgraph Browser["Browser (static site)"]
    UI["React UI<br/>src/ui"]
    TX["Transaction builders<br/>src/lib/tx.js"]
    NET["Payment flows<br/>src/lib/net.js"]
    POOL["Contract client<br/>src/lib/pool.js"]
    KEY["Signer<br/>browser key or Freighter"]
    UI --> NET --> TX
    UI --> POOL
    NET --> KEY
    POOL --> KEY
  end
  subgraph Stellar["Stellar testnet"]
    H["Horizon API"]
    R["Soroban RPC"]
    L[("Ledger:<br/>accounts and<br/>claimable balances")]
    C["envelope-pool<br/>contract"]
    H --> L
    R --> C
    C --> L
  end
  NET --> H
  POOL --> R
```

## Protocol design

### Anatomy of a link
```
https://<site>/#/c/<one-time secret>.<balance id>.<expiry>[.<note>]     person to person
https://<site>/#/p/<pool id>.<link key>[.<note>]                        group envelope
```
Everything follows `#`, which browsers never send to the web server. Amount, asset and expiry shown to a recipient are read from the ledger, not trusted from the link.

### Person to person: create, then claim
```mermaid
sequenceDiagram
  autonumber
  actor S as Sender
  participant L as Stellar ledger
  actor R as Recipient (no wallet)
  S->>L: createAccount(one-time) + createClaimableBalance
  Note over L: claimants: one-time key BEFORE deadline,<br/>sender AFTER deadline
  S-->>R: link or QR (carries the one-time key)
  R->>R: generate own key in the browser
  R->>L: claim + createAccount(recipient) + accountMerge
  Note over L: all succeed or none do
  L-->>R: funded wallet
```

### Life of a link
```mermaid
stateDiagram-v2
  [*] --> Open: created
  Open --> Claimed: recipient claims before the deadline
  Open --> Expired: deadline passes
  Expired --> Returned: sender takes it back
  Claimed --> [*]
  Returned --> [*]
```

### Operations per action
| Action | Operations in one transaction | Signed by |
| --- | --- | --- |
| Create (XLM), per envelope | `createAccount` (1.5 XLM) + `createClaimableBalance` | sender |
| Create (token), per envelope | `createAccount` (3.1 XLM) + `changeTrust` + `createClaimableBalance` | sender, one-time key |
| Claim, new recipient | `claimClaimableBalance` + `createAccount` + `accountMerge` | one-time key |
| Claim, existing account | `claimClaimableBalance` + `accountMerge` | one-time key |
| Claim a token | adds `changeTrust`, `payment`, trustline removal | one-time key, plus recipient if a trustline is needed |
| Take back | `claimClaimableBalance` + `accountMerge` | sender, one-time key |

### What one link costs the sender (XLM)
| Item | Amount | Comes back? |
| --- | --- | --- |
| Money in the link | chosen | if not claimed |
| Starter balance of the one-time account | 1.5 | goes to the recipient, or back on take-back |
| Ledger reserve for the claimable balance | 1.0 | yes, once claimed or taken back |
| Network fee | 0.0002 | no |

A link needs at least 0.51 XLM so that it can open a brand-new account.

### Engineering for failure
| Failure | Handling |
| --- | --- |
| Connection drops during submit | link keys are saved **before** submission; the transaction is looked up by hash |
| Link holder empties the one-time account | take-back retries with the claim alone and still recovers the money |
| Rounding | amounts are integer stroops (`BigInt`), never floating point |
| Double claim | the ledger deletes a claimed balance; the second attempt is rejected |

## Smart contract
Source: [`contracts/envelope-pool`](contracts/envelope-pool/src/lib.rs) (Rust, soroban-sdk 26). It has **no admin and no upgrade path**.

| Function | Authorisation | Effect |
| --- | --- | --- |
| `create` | sender | locks the total and returns a pool id |
| `claim` | recipient, plus a signature by the link key | pays one share, once per address |
| `refund` | sender, after expiry | returns what is left |
| `get`, `claim_message` | none | read state; bytes to be signed |

```mermaid
sequenceDiagram
  autonumber
  actor S as Sender
  participant C as envelope-pool
  actor R as Each recipient
  S->>C: create(total, shares, lucky, expiry, link public key)
  S-->>R: one link (carries the link private key)
  R->>C: claim_message(pool id, my address)
  R->>R: sign the message with the link key
  R->>C: claim(pool id, my address, signature)
  C->>C: verify signature, not expired, not claimed yet
  C-->>R: one share
  S->>C: refund(pool id) after expiry
  C-->>S: unclaimed remainder
```

- **Front-running:** the signature covers (contract, pool id, recipient), so a claim observed on the network cannot be redirected.
- **Fair split:** "double average": each share is random between a floor (a tenth of the average) and twice the current average minus that floor. The last person receives the remainder, so shares always add up exactly.
- **Pinned contract:** the app only calls the contract listed in its own `config.json`, never one named by a link.

## Security model
| Assumption or risk | Position |
| --- | --- |
| A link is bearer money | Whoever holds it can claim it. Share it privately. |
| Link holder controls the one-time account | They can remove its starter XLM outside the app; the claimable balance stays protected by its predicates. |
| Group envelopes and many addresses | One person can claim again from another address. Intended for trusted groups. |
| Randomness | Uses the ledger PRNG: fine for gifts, not for high-value lotteries. |
| Browser wallet | Secret kept in `localStorage`; acceptable for testnet only. |
| Group recipients | Need a funded account; on testnet the faucet provides it. |
| Dependencies | `npm audit` reports a moderate advisory in `semver`, via the Freighter API. |
| Audit | Neither the app nor the contract has been independently audited. |

## Testing and verification status
| Layer | How | Status |
| --- | --- | --- |
| Payment links (12 tests) and evidence script | `npm test`, simulated ledger | passing |
| Contract (8 tests, one runs the built wasm) | `cargo test`, Soroban test host | passing |
| Contract client (5 tests) | `npm test`, fake RPC server | passing |
| Browser flows | `npm run test:e2e` (needs Playwright), simulated ledger | passing |
| **Real testnet: payment links** | `RUN.bat` step 1 | **not verified yet** |
| **Real testnet: contract** | `RUN.bat` step 2 | **not verified yet** |
| Freighter signing, Circle testnet USDC, printing, hosted deploy | manual | not tested |

## Project layout
```
src/lib/        transaction builders, network flows, contract client, wallet, link format
src/ui/         screens
contracts/      Rust contract, tests and built wasm
scripts/        one-click testnet proof and contract deployment (source and bundles)
test/           ledger simulator, unit, contract-client and browser tests
server.mjs      dependency-free static server
```

## Development
```bash
npm install
npm run dev                  # hot reload
npm test                     # logic, contract client, evidence script
npm run build                # rebuild dist/ and script bundles; commit both
cargo test --manifest-path contracts/envelope-pool/Cargo.toml
```
Rebuild the contract with `cargo build --release --target wasm32v1-none` inside `contracts/envelope-pool`, then copy the wasm to `contracts/envelope_pool.wasm` and regenerate `src/lib/pool-spec.js`.

## Deployment
The site is static (`dist/`).
- **GitHub Pages:** Settings → Pages → Source: *GitHub Actions*, then push to `main`. The workflow runs contract tests, builds, tests and publishes.
- **Netlify or Vercel:** import the repository; configuration is included.

After deploying the contract, commit `public/config.json` so the hosted site knows its ID.

## Roadmap
- Passkey smart wallets, removing the need to back up a secret key
- Sponsored onboarding for mainnet
- Token group envelopes
- Independent security review before any real funds

## License
[MIT](LICENSE)
