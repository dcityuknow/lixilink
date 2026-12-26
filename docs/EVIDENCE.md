# On-chain evidence

Horizon: https://horizon-testnet.stellar.org
Run: 2026-12-26T08:32:00.264Z
Result: all steps succeeded

| Step | Operations | Transaction |
| --- | --- | --- |
| Fund sender, existing friend and demo token issuer (Friendbot) |  |  |
| Create a 5 XLM link | createAccount, createClaimableBalance | [92c2a3027505…](https://stellar.expert/explorer/testnet/tx/92c2a3027505718c9005dc88201e195daf32e9d3932b582a16b2cf94a6995d8b) |
| Recipient with NO wallet claims it; the wallet is opened by the same transaction | claimClaimableBalance, createAccount, accountMerge | [22d5a74f8540…](https://stellar.expert/explorer/testnet/tx/22d5a74f854045fcec755a53c60e03d449d13f66d9686871df011dc6f9833d6d) |
| Create 3 lucky envelopes in one transaction | createAccount, createClaimableBalance, createAccount, createClaimableBalance, createAccount, createClaimableBalance | [8ae9aec02a2c…](https://stellar.expert/explorer/testnet/tx/8ae9aec02a2ca84d0e85f95ca787c9e8f3c86c4d20752757fe2f45b51f3d587b) |
| Claim one envelope into an existing wallet | claimClaimableBalance, accountMerge | [dfbb6617f797…](https://stellar.expert/explorer/testnet/tx/dfbb6617f797304904933ac1485098383632122ff522dea51192f0c0dbc6454b) |
| Issue a demo token to the sender | payment | [2c2b90146fde…](https://stellar.expert/explorer/testnet/tx/2c2b90146fdeb6fcefd1c687cae4b5a25b667836167bdcaf654714e7f1bf0ad8) |
| Token link claimed by a brand new wallet (wallet + trustline + payment, atomic) | claimClaimableBalance, createAccount, changeTrust, payment, changeTrust, accountMerge | [c8d093f7db35…](https://stellar.expert/explorer/testnet/tx/c8d093f7db35b2d985de831aeea9b1939992471445211b783056b2dad27f1973) |
| Create a link that expires in 60 seconds | createAccount, createClaimableBalance | [23d3d1dc278d…](https://stellar.expert/explorer/testnet/tx/23d3d1dc278d9c7cad77ed18c4675d01f0f01fa74493721c74c184470ca2419a) |
| Wait for expiry, then the sender takes money and reserve back | claimClaimableBalance, accountMerge | [473d1f421621…](https://stellar.expert/explorer/testnet/tx/473d1f4216218c2fcf4449abdc944ab5db86daa342ff5208b8a0d186d0d1e5d7) |
