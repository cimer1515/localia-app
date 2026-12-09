# Causa — ME Network Testnet preparation

## Confirmed network settings
The official Meta Earth JS SDK publishes these Testnet EVM settings:
- EVM JSON-RPC: `http://118.175.0.249:8545`
- EVM Chain ID: `400`
- Network mode: `testnet`

Meta Earth support confirmed Testnet is acceptable for the hackathon, provided at least one core feature runs on ME Network.

## Scope and safeguards
- This branch prepares Causa for Testnet validation only.
- No Supabase functions have been deployed and no Supabase secrets have been changed.
- No certificate approval, PDF, QR, or existing certificate flow has been modified.
- No Netlify action, build, or deployment has been performed.
- The standalone deployment script and server functions reject any chain other than Testnet 400.
- The initial transaction value is set to zero; gas still requires test MEC.

## Contract compatibility
The active issuance function expects `CausaCredentialRegistry`, including `authorizedIssuers`, `setIssuer`, `registerCredential`, and `verifyCredential`. The compiler script builds `contracts/CausaCredentialRegistry.sol` and generates the artifact consumed by the Supabase deployment function. The separate `CausaCertificateRegistry.sol` is not the artifact used by the current issuance flow and must not be deployed for this integration.

## Remaining steps before a live Testnet transaction
1. Compile the exact `CausaCredentialRegistry.sol` source and review its ABI/bytecode artifact.
2. Confirm the Testnet RPC responds with `eth_chainId = 0x190` (decimal 400).
3. Identify and fund the dedicated Causa Testnet signer with test MEC. Never send a seed phrase or private key in chat or commit it.
4. Configure the Testnet values as Supabase secrets only after explicit approval.
5. Deploy the reviewed registry and verify its address, owner, and issuer authorization.
6. Register one test certificate hash and verify it with the contract and Testnet explorer.
7. Confirm the QR links to the on-chain transaction/verification record.

## Important
The RPC URL is published by the official SDK but uses HTTP, not HTTPS. It is currently configured only for controlled Testnet development; confirm endpoint availability and transport requirements before production use. Testnet assets have no Mainnet value.
