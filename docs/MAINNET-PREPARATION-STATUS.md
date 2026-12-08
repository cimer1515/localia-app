# Causa Mainnet preparation — status and safeguards

## Scope
This branch is preparation only. It does not deploy Supabase functions, change Supabase secrets, modify certificate approval behavior, or touch Netlify.

## Source synchronization
The active Supabase Edge Function sources for `causa-issue-certificate`, `causa-deploy-registry`, and `causa-wallet-status` were copied into the repository so GitHub can become the source of truth. Review this branch before merging.

## Mainnet-only safeguards
- No Testnet RPC or chain ID defaults are supplied.
- The standalone contract deployment script now requires `ME_EVM_NETWORK=mainnet`, a positive numeric `ME_EVM_CHAIN_ID`, and the explicit `ME_CONFIRM_MAINNET_DEPLOY=YES` confirmation.
- The registry Edge Function must require the explicit Mainnet mode and confirmed numeric EVM chain ID.
- Do not enter guessed RPC or chain ID values. Wait for Meta Earth confirmation.

## Required Mainnet values
- `ME_EVM_NETWORK=mainnet`
- `ME_EVM_RPC_URL`: official EVM JSON-RPC endpoint for ME Network Mainnet.
- `ME_EVM_CHAIN_ID`: confirmed numeric EVM chain ID for ME Network Mainnet.
- `ME_CAUSA_REGISTRY_ADDRESS`: Causa registry contract address after deployment.
- `CAUSA_SIGNER_PRIVATE_KEY`: issuer signing key stored only as a Supabase secret, never in GitHub or the frontend.
- `ME_TX_VALUE_WEI`: explicit transaction value approved for the final issuance design.

## Contract artifact packaging
The Supabase deployment function reads `registry-artifact.json` from its own folder. The compile script now generates that exact file as well as the local artifact:
1. Run `npm run compile:contract` in a trusted local development environment.
2. Review the compiler version, ABI and bytecode output.
3. Commit `supabase/functions/causa-deploy-registry/registry-artifact.json` together with the reviewed function source.
4. Only then consider deploying the Edge Function.

The generated artifact is intentionally not fabricated or checked in from an unverified compiler run in this preparation pass. Until it is generated, reviewed and committed, the registry deployment function is not deploy-ready.

## Architecture note
The issuance function uses a server-side Causa signer and does not require the applicant to sign the blockchain transaction. The ME Pass Open Platform integration remains a separate pending confirmation; do not assume its OAuth/callback/signing behavior.

## Before production activation
1. Receive and verify official Mainnet EVM RPC and numeric chain ID from Meta Earth.
2. Generate and review the contract artifact using the pinned project compiler dependency.
3. Review registry ownership, issuer authorization, gas funding and transaction value.
4. Confirm ME Pass Open Platform requirements and whether it is needed for the chosen server-side signer architecture.
5. Review access controls and idempotency in issuance.
6. Deploy reviewed Supabase Edge Functions only after explicit authorization.
7. Test certificate issuance and on-chain verification against the approved Mainnet registry.

Merging this GitHub branch alone does not change Supabase runtime. Do not merge while Netlify deployment automation is prohibited.
