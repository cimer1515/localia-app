# CAUSA + ME Pass (ME Hub Mainnet)

CAUSA uses the ETH-derived EVM subaccount of its ME Pass wallet. The user does not approve each certificate transaction manually: Supabase Edge Functions sign with the CAUSA private key held in Supabase Secrets.

## Mainnet EVM settings

- Network: ME Hub Mainnet
- EVM Chain ID: `2404` (`0x964`)
- RPC: `https://hub-json-rpc.me-network.me`
- Native gas token: MEC
- Explorer: `https://explorer.mec.me/en-US/`

The `me1...` address is the Cosmos-format address. The backend uses the corresponding EVM `0x...` address derived from the ETH-type subaccount key.

## Security and issuance

- Keep the private key only in Supabase Edge Function Secrets as `CAUSA_SIGNER_PRIVATE_KEY`.
- Do not expose it through Vite variables, browser JavaScript, Netlify, GitHub, or chat.
- Only an authenticated CAUSA administrator can trigger issuance.
- The backend automatically deploys the CAUSA registry on Mainnet when the first approved certificate is saved, then registers the PDF SHA-256.
- ME Pass is used to manage the wallet and its funds. Certificate issuance itself is server-signed after administrator authorization.

Mainnet deployment and certificate registration consume real MEC gas.
