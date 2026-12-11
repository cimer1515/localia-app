# CAUSA + ME Network: integración técnica

## Hackathon network
Meta Earth support confirmed that ME Network Testnet is acceptable for the contest if at least one core feature runs on ME Network.

The official Meta Earth JS SDK publishes:
- EVM JSON-RPC: `http://118.175.0.249:8545`
- EVM Chain ID: `400`
- Network: `TestNet`

The hackathon configuration is exclusively Testnet.

## Causa architecture
- The certificate PDF and personal data remain off-chain in the existing Causa/Supabase flow.
- Causa calculates the SHA-256 digest of the final PDF.
- The backend issuer signs the transaction; private keys must remain in protected server secrets and never enter frontend code, GitHub, or chat.
- `CausaCredentialRegistry.sol` stores an opaque credential ID, document hash, issuer, timestamp, and revocation state.
- The QR should expose the certificate verification route and the corresponding Testnet proof.

## Contract interface used by the active issuance function
The active Supabase function expects:
- `authorizedIssuers(address)`
- `setIssuer(address,bool)`
- `registerCredential(bytes32,bytes32)`
- `verifyCredential(bytes32,bytes32)`

Therefore compile and deploy `contracts/CausaCredentialRegistry.sol`. Do not deploy the separate `CausaCertificateRegistry.sol` with the current issuance function; its interface is incompatible.

## Safeguards
- Testnet only: chain ID 400.
- Initial self-transfer value is zero; gas is still required and paid in test MEC.
- Never put PDF contents or personal data on-chain.
- Do not change the existing certificate approval/PDF/QR flow.
- Supabase Edge Functions `causa-wallet-status`, `causa-issue-certificate`, and `causa-deploy-registry` are deployed in Testnet-only mode. Secrets are not yet configured; the contract is not yet deployed.
- No Netlify builds or deployments were performed.
- Do not mix RPC endpoints or chain IDs from other networks into this Testnet configuration.

## Validation sequence
1. Compile and inspect the exact registry artifact.
2. Check `eth_chainId` against 400.
3. Fund the dedicated Causa Testnet signer with test MEC.
4. Deploy the registry and save the verified contract address.
5. Register one test SHA-256 and call `verifyCredential`.
6. Confirm transaction and QR verification in the Testnet explorer.
