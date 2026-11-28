# CAUSA · HARBOR demo setup (English)

## Current demo flow
1. Applicant enters fictional business and document-reference data.
2. The in-app reviewer approves the application as **demo-only**.
3. CAUSA creates a final PDF with a unique verification QR.
4. CAUSA calculates SHA-256 over the exact final PDF bytes.
5. ME Pass confirms a 0.000001 native ME self-transfer with the 32-byte digest in transaction input/calldata.
6. ME Pass confirms a call to the deployed `CausaCredentialRegistry.registerCredential(credentialId, documentHash)` contract function.
7. The Edge Function independently validates both receipts, transaction parameters, PDF digest, and registry state before uploading the PDF to private Supabase Storage.
8. The QR opens `/verify.html?id=...`; the verifier downloads the private PDF server-side, recomputes SHA-256, checks both transactions, queries the contract, and checks revocation.

## Required Netlify environment variables
- `VITE_ME_EVM_CHAIN_ID`: verified ME test-network EVM chain ID.
- `VITE_ME_ISSUER_WALLET`: public issuer address (same wallet that signs both transactions).
- `VITE_CAUSA_REGISTRY_ADDRESS`: deployed `CausaCredentialRegistry` address.

The Supabase URL and publishable key have a public fallback in `src/supabase.js`; they may also be set in Netlify environment variables.

## Required Supabase Edge Function secrets
- `ME_EVM_RPC_URL`: official RPC endpoint for the selected ME test network.
- `ME_EVM_CHAIN_ID`: same chain ID as Netlify.
- `ME_ISSUER_WALLET`: public issuer address.
- `ME_CAUSA_REGISTRY_ADDRESS`: deployed registry contract address.
- `ME_TX_VALUE_WEI`: `1000000000000` (equals 0.000001 ME only when the native asset uses 18 decimals).

Supabase automatically provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never place the service-role key, deployer private key, wallet seed phrase, or wallet password in the frontend or GitHub.

## Contract deployment
1. Confirm the official test-network RPC and Chain ID from ME Network/ME Pass.
2. Compile: `npm run compile:contract`.
3. Deploy only to the contest test network. The deployment script requires a local `.env` containing `ME_EVM_NETWORK=testnet`, `ME_EVM_RPC_URL`, `ME_EVM_CHAIN_ID`, and `ME_DEPLOYER_PRIVATE_KEY`. Keep `.env` out of Git.
4. Save the contract address and deployment transaction hash.
5. Set the three Netlify variables and the Supabase registry secret, then redeploy Netlify.
6. Confirm the issuer wallet is authorized by the contract owner. The deployer is authorized by default.

## Demo checklist
- Use fictional data only.
- Confirm the issuer wallet address and test network in ME Pass before signing.
- Expect two wallet confirmations per certificate: the minimum self-transfer and the contract registration. Network gas is separate.
- After both transactions confirm, CAUSA should show a successful Supabase upload and PDF download.
- Scan the QR and confirm all checks are true: stored PDF hash, self-transfer, contract transaction, contract state, and not revoked.
- Record the deployment transaction, contract address, self-transfer hash, contract-call hash, and verification page for HARBOR evidence.

## Honest scope
The reviewer approval inside the current single-page demo is a local simulation, not a protected real-world issuer workflow. The Edge Functions accept only metadata explicitly marked as demo-approved and store status `demo`. Do not use this build to issue legally valid certificates. Production requires a real issuer identity, authenticated server-side approval, privacy/legal review, and a deployment to the correct production network.
