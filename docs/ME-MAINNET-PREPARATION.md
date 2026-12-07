# CAUSA — ME Network Mainnet preparation

## Safety boundary

This work is isolated on branch `causa-mainnet-preparation`. The production/default branch, the deployed Netlify app, and the active Supabase Edge Functions have not been changed or redeployed. The approved certificate workflow remains untouched.

The Supabase function sources in this branch were copied from the currently deployed versions as a source-of-truth snapshot. The guarded edits below exist only in this GitHub branch.

## Target architecture

- The business user and the demo/issuing entity continue using the existing CAUSA approval workflow.
- Only after the entity approves a certificate should CAUSA's backend issue the blockchain proof.
- The CAUSA ME Pass wallet is the issuer/signer. The signing key stays in Supabase secrets and is never sent to the browser, GitHub, Netlify frontend variables, or a chat.
- The backend calculates/validates the PDF SHA-256, records the hash through the registry contract, and stores transaction hashes and chain metadata with the certificate record.
- The PDF and personal data remain in private Supabase Storage. Only the hash and opaque credential ID go on-chain.
- The QR verification endpoint should validate the stored PDF hash and independently query the registry contract after blockchain issuance is enabled.

## Mainnet-only safeguards prepared in this branch

The GitHub copies of these Edge Functions now fail closed unless explicit configuration is supplied:

- `causa-wallet-status`: requires `ME_EVM_NETWORK=mainnet`, an explicit positive numeric `ME_EVM_CHAIN_ID`, and an explicit `ME_TX_VALUE_WEI`; it remains read-only.
- `causa-deploy-registry`: requires the Mainnet mode, an explicit numeric chain ID, and `ME_CONFIRM_MAINNET_DEPLOY=YES` before deployment can be attempted.
- `causa-issue-certificate`: requires Mainnet mode, an explicit numeric chain ID, `ME_ISSUANCE_ENABLED=YES`, and an explicitly confirmed positive transaction value before it can sign or send transactions.

These are source changes only. They are not active in Supabase until separately reviewed and explicitly deployed. Do not set the enable/confirmation flags until ME Pass/Meta Earth has supplied and verified the official parameters and CAUSA has passed a controlled test.

## Legacy browser wallet code

The existing `src/me-network.js` and `src/admin.js` contain an older browser-injected wallet flow targeting EVM Testnet chain ID `400`. It is intentionally left untouched so the current certificate/admin interface is not disturbed. Do not use that legacy connection for Mainnet issuance. The target implementation is backend signing from the CAUSA wallet after the official ME Pass server-side integration method is confirmed.

The backend preflight functions use normal RPC network discovery and compare the endpoint's reported chain ID with the explicit configured value; they must not trust a statically injected chain ID.

## Required official values — still pending

Do not guess or copy the Testnet values.

1. Mainnet EVM JSON-RPC HTTPS endpoint.
2. Numeric Mainnet EVM Chain ID.
3. Confirmation whether CAUSA should use ME Hub EVM or a specific Rollup.
4. Native gas currency, decimals, fee model (EIP-1559 or legacy), and recommended gas funding.
5. Whether ME Pass supports backend signing or an official server-side wallet SDK/API for a wallet owned by CAUSA.
6. Whether transaction calldata is supported for the chosen Mainnet route, and whether the self-transfer-with-hash approach is acceptable.
7. Official explorer URL and transaction/contract verification procedure.
8. Production/developer permissions and any RPC authentication/rate limits.

The Cosmos/Hub identifier `me-chain` is not a numeric EVM Chain ID. EVM Testnet chain ID `400` must never be used as a Mainnet fallback.

## Contract deployment artifact

The deployed `causa-deploy-registry` function reads `./registry-artifact.json`, but that file was absent from both the deployed function's returned file list and the repository path expected by the function. The repository compiler currently creates `artifacts/CausaCredentialRegistry.json`.

The new preparation command resolves the path mismatch locally:

```bash
npm run prepare:supabase-registry
```

It compiles the Solidity contract and writes the ABI/bytecode file to `supabase/functions/causa-deploy-registry/registry-artifact.json`. This command does not deploy a contract or change Supabase. Review the generated artifact before any Edge Function deployment.

## Remaining engineering work

- Obtain and verify the official Mainnet parameters and ME Pass backend-signing documentation.
- Confirm the CAUSA wallet public address against the wallet derived by the server-side signer without disclosing the private key.
- Review the contract and its ownership/issuer permissions; compile and run tests.
- Add explicit transaction lifecycle recovery and idempotency checks for each on-chain step, including RPC timeouts and database write failures.
- Confirm the entity-approved certificate record is the authoritative source before issuing; do not trust approval flags supplied only by the browser.
- Add blockchain verification to the QR endpoint only after contract deployment and end-to-end testing.
- Deploy nothing to Mainnet until a separate explicit approval is given.

## Current state

Prepared in GitHub branch: source snapshots, Mainnet fail-closed guards, and reproducible contract artifact packaging. Waiting on official ME Pass/ME Network developer information. The existing certificate workflow remains unchanged.
