# DoraHacks BUIDL text (copy and adjust)

**Name:** LixiLink
**One line:** Send money on Stellar as a link. The recipient needs no wallet.

**Problem.** Before you can pay someone in crypto, they must set up and fund a wallet and send you an address. Most people never get that far.

**Solution.** LixiLink locks XLM or USDC in a claimable balance and wraps a one-time key in a link or QR code. Claiming opens the recipient's account inside the same transaction. Unclaimed money returns to the sender after a deadline enforced by claim predicates.

**Highlights.** Wallet-less atomic claim; up to 20 "lucky envelopes" in one transaction; take-back that survives a tampered one-time account; no backend.

**Market.** Gifts and lucky money, small remittances, event giveaways, paying contributors who are new to Stellar.

**Built with.** Native Stellar operations, @stellar/stellar-sdk, Freighter API, React, Vite.

**Links.** Repository: <add> · Live demo: <add> · Video: <add> · Transactions: docs/EVIDENCE.md
