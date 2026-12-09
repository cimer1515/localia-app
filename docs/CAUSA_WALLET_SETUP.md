# CAUSA — Wallet setup for ME Hub Mainnet

CAUSA uses a dedicated EVM-derived subaccount from ME Pass. The backend derives the EVM address from the private key stored in Supabase; do not use the Cosmos `me1...` address for EVM RPC calls.

## Mainnet values

- RPC: `https://hub-json-rpc.me-network.me`
- EVM Chain ID: `2404` / `0x964`
- Network: `mainnet`
- Gas token: MEC
- Explorer: `https://explorer.mec.me/en-US/`

## Supabase Edge Function Secrets

Set these values in Supabase Dashboard → Project → Edge Functions → Secrets:

- `ME_EVM_RPC_URL` = `https://hub-json-rpc.me-network.me`
- `ME_EVM_CHAIN_ID` = `2404`
- `ME_EVM_NETWORK` = `mainnet`
- `CAUSA_SIGNER_PRIVATE_KEY` = EVM private key for CAUSA's ME Pass ETH-derived subaccount
- `ME_TX_VALUE_WEI` = `1000000000000` (0.000001 MEC; transaction gas is separate)

Never paste the private key into chat, GitHub, Netlify, frontend environment variables, or local storage.

The first approved certificate automatically deploys the registry contract if needed. Supabase saves its address in `causa_network_config`; do not manually set a Testnet contract address.

Only a user authenticated in Supabase Auth and listed in `causa_admins` can issue certificates. Sign in at `/admin.html` before returning to the demo page; the browser session is shared on the same site.
