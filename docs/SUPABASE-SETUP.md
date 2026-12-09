# CAUSA — Supabase Mainnet setup

Supabase project reference: `ihyvsyeltdkonepihelz`
Project URL: `https://ihyvsyeltdkonepihelz.supabase.co`

## Frontend configuration

The browser only needs the Supabase project URL and publishable key:

- `VITE_SUPABASE_URL=https://ihyvsyeltdkonepihelz.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY=<project publishable key>`

Do not put wallet settings, service-role credentials, or private keys in frontend variables.

## Server-side secrets

In Supabase Dashboard → Edge Functions → Secrets, configure:

- `ME_EVM_RPC_URL=https://hub-json-rpc.me-network.me`
- `ME_EVM_CHAIN_ID=2404`
- `ME_EVM_NETWORK=mainnet`
- `CAUSA_SIGNER_PRIVATE_KEY=<EVM private key of CAUSA's ME Pass ETH-derived subaccount>`
- `ME_TX_VALUE_WEI=1000000000000` (0.000001 MEC; gas is charged separately)

The registry contract is deployed automatically by the first approved issuance if no valid Mainnet registry exists. Its address and deployment transaction are saved in `public.causa_network_config`. Do not set a frontend registry address.

## Database and private storage

The project already contains the CAUSA certificate tables, audit table, issuance-job table, network configuration table, and private `causa-certificates` Storage bucket. Certificate PDFs stay private. The database stores SHA-256, opaque credential ID, Mainnet transaction hashes, chain ID, issuer address, and registry address.

## Authentication and issuance

Only a Supabase Auth user listed in `public.causa_admins` may issue certificates. Sign in at `/admin.html`; the same-site Supabase session is shared with the certificate demo page.

The server-side flow is:

1. Validate the administrator session and demo approval.
2. Validate the exact PDF bytes and calculate/confirm SHA-256.
3. Check ME Hub Mainnet Chain ID 2404.
4. Deploy the registry automatically if needed.
5. Register the opaque credential ID and PDF SHA-256 from the CAUSA signer.
6. Wait for transaction receipts and verify contract state.
7. Store the PDF privately and persist the proof in `causa_certificates`.
8. QR verification recalculates the PDF hash and checks the Mainnet registry.

The private key never reaches the browser. The public QR verifier is read-only. Certificate management supports listing, history, downloading, and soft-revocation.

## Mainnet cost and limitations

Mainnet operations consume real MEC. The first issuance requires gas for contract deployment plus the certificate registration transactions. If the CAUSA wallet has insufficient MEC, issuance stops and returns the wallet address and estimated deployment cost; it does not silently switch networks.

The demo entity is fictitious. A Mainnet record proves that a hash was registered; it does not make a demo certificate an official permit. Do not upload real personal data or legal documents until the issuer, consent, retention, privacy, and production controls have been reviewed.
