# CAUSA · ME Pass wallet connection

> **Historical Testnet instructions — do not use for the current Causa setup.** The chain ID 400 and Testnet RPC below are not Mainnet settings. Wallet connection in the app is disabled until Meta Earth confirms the official Mainnet EVM RPC, numeric chain ID, and Open Platform flow.

## What is prepared in the app
- A dedicated **Conectar ME Pass a ME Network** button is shown in the CAUSA demo.
- The app detects EIP-1193 providers and EIP-6963 announced wallets, prioritizing providers identified as ME Pass / Meta Earth.
- The user explicitly approves `eth_requestAccounts` in ME Pass. CAUSA never asks for the wallet password, recovery phrase, or private key.
- The app targets the published Meta Earth EVM testnet chain ID **400** by default and requests a network switch when needed.
- If the wallet does not know the network, CAUSA attempts to add the testnet using the EVM testnet parameters published by the Meta Earth JS SDK. The wallet may still require the user to confirm or add the network manually.
- `VITE_ME_ISSUER_WALLET` is optional on the frontend. If set, the connected address must match it; if omitted, the user-selected wallet address is used for the demo flow.

## Published testnet EVM parameters used
- Network: Meta Earth Testnet (EVM)
- EVM Chain ID: `400` (hex `0x190`)
- Native currency: MEC, 18 decimals
- EVM RPC published as the Meta Earth JS SDK testnet default: `http://118.175.0.249:8545`
- Testnet explorer listed by Meta Earth developer docs: `https://www.explorer-testnet.me/`

Important: Meta Earth's Hub/Cosmos testnet identifier `mechain_400-1` is not an EVM numeric chain ID. CAUSA uses the EVM-compatible chain ID 400 for EVM transactions. The network configuration must be re-checked with Meta Earth before any production/mainnet use.

## How to connect on the phone
1. Install/update the official ME Pass app and select an EVM-compatible ME account/address.
2. Open the CAUSA Netlify demo from the ME Pass DApp browser/mini-app if available, or use the ME Pass EVM browser extension on desktop.
3. Tap **Conectar ME Pass a ME Network**.
4. Review and approve the connection request in ME Pass.
5. Confirm the displayed public address and chain ID 400.

If CAUSA says no EVM provider was detected, the current ME Pass browser surface is not exposing an EIP-1193/EIP-6963 provider to this web page. Do not enter wallet credentials into CAUSA. Use the ME Pass browser/extension that exposes the provider or request the official ME Pass Open Platform integration instructions from Meta Earth developer support.

## Before issuing a certificate
Wallet connection alone does not deploy the CAUSA registry. On-chain issuance still requires:
- A deployed `CausaCredentialRegistry` contract address.
- The same registry address configured in the Supabase Edge Function secret `ME_CAUSA_REGISTRY_ADDRESS` and Netlify `VITE_CAUSA_REGISTRY_ADDRESS`.
- The issuer address and EVM chain configured consistently in Supabase.
- Testnet MEC available for the self-transfer and the separate contract-call gas.

Each issuance requires the user's explicit ME Pass approval for the minimum self-transfer and the contract registration. Gas is separate from the `0.000001 MEC` self-transfer value.

## Security notes
- Never paste or transmit a ME Pass seed phrase, private key, wallet password, or token code.
- The EVM RPC endpoint above is the public endpoint listed by the SDK; it is HTTP. The web page does not use it to sign or expose keys, but a wallet may warn about network RPC trust. Prefer an official HTTPS EVM endpoint if Meta Earth provides one.
- This is a HARBOR demo on testnet. It does not issue official permits or legal certificates.
