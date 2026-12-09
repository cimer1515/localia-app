# CAUSA + ME Hub Mainnet

## Network configuration

CAUSA uses **ME Hub Mainnet**, not Testnet.

- EVM RPC: `https://hub-json-rpc.me-network.me`
- EVM Chain ID: `2404` (`0x964`)
- Native gas token: MEC
- Explorer: `https://explorer.mec.me/en-US/`
- Transaction URL: `https://explorer.mec.me/en-US/transactions/<transaction-hash>`

The Cosmos/Hub chain identifier `me-chain` is not the numeric EVM chain ID. The app and backend must use EVM Chain ID 2404.

## Architecture

- Certificate PDF and personal/business data stay in private Supabase Storage and database records.
- CAUSA calculates SHA-256 from the final PDF bytes.
- A Supabase Edge Function signs transactions with the CAUSA server-side EVM key.
- The first approved certificate triggers automatic deployment of `CausaCredentialRegistry` if no valid Mainnet contract exists.
- The same CAUSA signer is the registry owner and authorized issuer.
- The backend registers an opaque credential ID and the PDF SHA-256, waits for confirmation, verifies contract state, then stores the transaction hash and registry address in Supabase.
- QR verification recalculates the stored PDF hash and checks the on-chain registry record on ME Hub Mainnet.

## Security

- `CAUSA_SIGNER_PRIVATE_KEY` must exist only in Supabase Edge Function Secrets. Never put it in GitHub, local frontend variables, Netlify, browser storage, or client code.
- Only an authenticated account present in `causa_admins` may trigger certificate issuance.
- Only SHA-256 and an opaque credential ID are written on-chain. Do not write personal data or PDF contents to the blockchain.
- The demo entity approval remains a simulation. A Mainnet record proves document integrity and issuance metadata, not that a public authority issued a legal permit.

## Required Supabase secrets

```
ME_EVM_RPC_URL=https://hub-json-rpc.me-network.me
ME_EVM_CHAIN_ID=2404
ME_EVM_NETWORK=mainnet
CAUSA_SIGNER_PRIVATE_KEY=<private EVM key stored only in Supabase>
ME_TX_VALUE_WEI=1000000000000
```

The registry address is stored in `causa_network_config` after automatic deployment; it is not a frontend build variable or a manually pasted value.

## Deployment and operational status

The wallet-status function is read-only. Certificate issuance performs deployment (only if needed), registration, receipt confirmation, and persistence. Mainnet transactions consume real MEC for gas. Before issuing the first certificate, the CAUSA wallet must have enough MEC for contract deployment and both registration transactions.

The current working certificate/PDF generation flow is kept separate from the chain interaction: blockchain registration occurs in the secured server-side save step after the approved PDF and its SHA-256 are ready.
