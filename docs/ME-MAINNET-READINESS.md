# CAUSA — ME Network Mainnet readiness

**Status:** preparation only. This document does not activate wallet signing, deploy a contract, change the live application, or send a transaction.

## 1. Mainnet values confirmed by the written Meta Earth / ME Pass technical response

| Parameter | Confirmed value | Notes |
|---|---|---|
| Target network | ME Hub Mainnet | CAUSA's target is mainnet, not testnet |
| EVM chain ID | `2404` decimal / `0x964` hexadecimal | Verify against the official RPC using `eth_chainId` before deployment |
| Cosmos chain ID | `me-chain` | This is not the EVM numeric chain ID |
| Native gas token | `MEC` | Do not configure `ME` as the native gas symbol |
| Cosmos denomination | `umec`, 8 decimals | Cosmos unit only |
| EVM denomination | `wei`, 18 decimals | EVM unit only |
| Explorer | https://explorer.mec.me/en-US/ | Transaction page: `/en-US/transactions/<hash>` |
| Contract platform | EVM-compatible; Solidity / ethers.js supported | The response cautions that SDK EVM write flow has not been validated by a real mainnet deployment |

**Important:** EVM chain ID `400` belongs to testnet. It must not be used for the CAUSA mainnet deployment.

## 2. Information still missing — do not guess

1. Official HTTPS JSON-RPC endpoint for ME Hub Mainnet.
2. Confirmation that the endpoint reports EVM chain ID `2404` via `eth_chainId`.
3. ME Pass's supported DApp signing interface: EIP-1193 provider, WalletConnect v2, official SDK/API, deep link, or another documented flow.
4. ME Pass developer/Open Platform access, required permissions/scopes, app registration process, redirect/deep-link requirements, and signing method.
5. Confirmation of the supported transaction type and any provider-specific restrictions for contract deployment and contract writes.
6. A funded issuer wallet and the intended custody/authorization model. Never send a seed phrase or private key to CAUSA or support.

## 3. Distinguish the two signing approaches

The technical response describes SDK-side local signing with an ETH-derived account and a derivation path example. This is **not evidence that ME Pass exposes a remote signing API or an EIP-1193 provider**. Do not assume the ME Pass wallet uses the example derivation path.

For CAUSA, the preferred design remains:
- use ME Pass only through an officially supported connection/signing interface if one is provided and approved;
- otherwise, evaluate a dedicated CAUSA issuer wallet held and operated securely on the server, with restricted access and auditable approvals;
- never put a private key, seed phrase, or service secret in Vite `VITE_*` variables, browser storage, GitHub, or the client bundle.

The app must never claim a certificate is on-chain until the transaction is confirmed and its receipt is verified.

## 4. CAUSA's intended on-chain design

1. Generate the final certificate PDF outside the blockchain.
2. Calculate SHA-256 from the exact final PDF bytes.
3. Store the PDF and private application data in Supabase Storage / database with appropriate access controls.
4. Register only an opaque credential ID and the 32-byte document hash in the CAUSA Solidity registry.
5. Emit and retain the transaction hash, chain ID, registry address, issuer address, block number, and confirmation status.
6. QR verification retrieves the certificate through the authorized document route and independently checks the hash and registry record.
7. Revocation must be visible to the verifier.

Do not place names, identity numbers, business addresses, application contents, or PDF files on-chain.

## 5. Repository audit findings (read-only review)

- The existing registry source is `contracts/CausaCredentialRegistry.sol`. It stores an opaque ID, document hash, issuer, timestamp, and revocation flag; it exposes issuer authorization, registration, verification, and revocation.
- The existing browser wallet module `src/me-network.js` is currently configured around testnet behavior: default chain ID `400`, testnet network name, and a testnet RPC/explorer fallback.
- `.env.example` currently contains testnet values and must not be copied unchanged for mainnet.
- `docs/ME-PASS-CONNECTION.md` still describes testnet chain ID 400 and a browser-injected wallet flow. That is not confirmed as a working ME Pass mainnet integration.
- Existing deployment script checks configured chain ID against the RPC before deployment and includes a mainnet confirmation gate. Keep that safety gate.
- A repository document refers to an old contract filename `LocaliaCredentialRegistry.sol`; the current source file is `CausaCredentialRegistry.sol`. Resolve documentation drift before a production release.

These findings are recorded for planning. This preparation branch does not change the running app or its current certificate workflow.

## 6. Safe implementation sequence once the missing values are obtained

- [ ] Receive the official Mainnet HTTPS RPC URL.
- [ ] Query the endpoint and confirm `eth_chainId = 2404`.
- [ ] Confirm the ME Pass signing method and obtain the required developer credentials/permissions through the official process.
- [ ] Decide issuer custody: ME Pass signing or dedicated CAUSA server-side signer.
- [ ] Review and test the Solidity contract locally; do not deploy until the network and signer are verified.
- [ ] Deploy to ME Hub Mainnet and retain the deployment receipt.
- [ ] Configure the real registry address and server-side secrets securely.
- [ ] Test a single non-sensitive certificate hash, then verify it from a separate read-only path.
- [ ] Confirm QR verification, revocation, Supabase PDF access, and audit logging.
- [ ] Only then enable mainnet registration in the user-facing application.

## 7. Explorer URL pattern

Use the official explorer base URL:
`https://explorer.mec.me/en-US/transactions/<TRANSACTION_HASH>`

The QR should not expose private Supabase storage keys or unrestricted private document URLs. Use an application verification route that checks authorization and document integrity.
