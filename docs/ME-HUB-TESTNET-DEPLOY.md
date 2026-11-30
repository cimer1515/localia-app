# CAUSA — ME Hub Testnet deployment and wallet architecture

## Confirmed ME Hub EVM testnet values
These values were supplied by the MetaEarth Hackathon administrator:
- EVM Chain ID: 400 (hex 0x190)
- HTTPS JSON-RPC: https://beta-hub-8545.explorer-testnet.me
- Network: ME Hub Testnet
- Solidity / EVM smart contracts are supported.

Use the ME Hub faucet (Faucet → Hub) for test MEC. Do not use mainnet funds for the first deployment.

## Registry contract
Source: `contracts/CausaCredentialRegistry.sol`
The constructor sets the deployer as owner and initially authorizes the deployer as an issuer. Therefore, if the CAUSA signer wallet itself deploys the registry, it is automatically the owner and authorized issuer. If another wallet deploys, the owner must call `setIssuer(CAUSA_SIGNER_ADDRESS, true)`.

## Deployment
The project contains:
- `npm run compile:contract`
- `npm run deploy:me-contract`

The deploy script expects a private key locally as `ME_DEPLOYER_PRIVATE_KEY`; do not commit a real `.env`. For a deployment using the existing CAUSA wallet, connect that wallet directly to an EVM-compatible contract deployment interface (for example Remix) and approve the deployment transaction there. Do not connect the wallet through the public CAUSA frontend to deploy.

After deployment, save the actual contract address (the deployed contract address, not the wallet address) as the Supabase secret:
`ME_CAUSA_REGISTRY_ADDRESS`.

Also ensure the Supabase secrets are set to the confirmed testnet values:
`ME_EVM_RPC_URL=https://beta-hub-8545.explorer-testnet.me`
`ME_EVM_CHAIN_ID=400`
`ME_TX_VALUE_WEI=1000000000000` (0.000001 native ME expressed in 18-decimal EVM wei for the current demo self-transfer flow).

## Server-side wallet / frontend
The long-term issuance model is the CAUSA server-side signer in Supabase Edge Functions using `CAUSA_SIGNER_PRIVATE_KEY`. The private key must never be placed in a `VITE_*` variable, frontend source, GitHub, Netlify build environment, or app bundle.

Do not remove the current ME Pass transaction flow from the frontend until the server-side issuance endpoint is implemented, secured, and tested. Removing it before replacement would break certificate registration. The target is to remove wallet-connect/transaction approval from the certificate user experience; the backend will sign only after an authenticated, authorized admin action and certificate validation.

## Deployment status
This document records configuration and process only. It does not claim that the contract has been deployed, that its address has been saved to Supabase, or that a live certificate test has passed. Confirm those from the deployment receipt and the Supabase wallet-status endpoint.
