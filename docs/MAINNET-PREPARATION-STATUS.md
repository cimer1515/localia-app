# Causa Mainnet preparation — status and safeguards

## Scope
This branch is preparation only. It does not deploy Supabase functions, change Supabase secrets, modify certificate approval behavior, or touch Netlify.

## Source synchronization
The active Supabase Edge Function sources for `causa-issue-certificate`, `causa-deploy-registry`, and `causa-wallet-status` were copied into the repository so GitHub can become the source of truth. Review this branch before merging.

## Frontend safeguard
The browser wallet module no longer supplies Testnet chain ID 400, Testnet RPC, or automatic Testnet network-add parameters. Wallet connection now stops before requesting wallet permission until a valid explicit EVM chain ID is configured. The example environment file leaves Mainnet network values blank.

## Testnet guard
The hard-coded fallback EVM chain ID `400` has been removed from these three synchronized server functions. They now require an explicit positive numeric `ME_EVM_CHAIN_ID`. If it is absent or invalid, the functions return a configuration error instead of silently selecting Testnet.

This is not yet a Mainnet configuration. Do not set `ME_EVM_CHAIN_ID` until Meta Earth confirms the current EVM Mainnet chain ID. The EVM RPC URL and registry contract address must also be confirmed for Mainnet.

## Required Mainnet values
- `ME_EVM_RPC_URL`: official EVM JSON-RPC endpoint for ME Network Mainnet.
- `ME_EVM_CHAIN_ID`: confirmed numeric EVM chain ID for ME Network Mainnet.
- `ME_CAUSA_REGISTRY_ADDRESS`: Causa registry contract address deployed on Mainnet.
- `CAUSA_SIGNER_PRIVATE_KEY`: issuer signing key stored only as a Supabase secret, never in GitHub or the frontend.
- `ME_TX_VALUE_WEI`: explicit transaction value approved for the final issuance design.

## Important architecture review
The active issuance function uses a server-side Causa signer and does not require the applicant to sign the blockchain transaction. The older ME Pass connection document describes a different, user-wallet testnet flow and must be treated as historical until the Open Platform integration is confirmed.

## Known deployment artifact gap
The active `causa-deploy-registry` function reads `registry-artifact.json` beside its entrypoint. That file was not returned among the deployed function files, and the repository does not currently contain the expected artifact at that path. Contract deployment must remain blocked until the compiled artifact is safely generated and included in the function bundle.

## Before production activation
1. Confirm RPC and EVM chain ID with Meta Earth.
2. Review the registry contract source, deployment artifact, ownership and issuer authorization.
3. Confirm transaction value and gas funding policy.
4. Review access controls and idempotency in issuance.
5. Test against an approved Mainnet deployment only after explicit authorization.
6. Deploy the reviewed Edge Functions separately; merging this GitHub branch alone does not change Supabase runtime.
