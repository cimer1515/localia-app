# CAUSA pre-test checklist (GitHub branch: causa-pretest)

This branch is deliberately separate from `main`. Do not publish it to Netlify until the pre-test checks pass.

## Current implementation
- The demo certificate issue flow no longer asks the applicant to connect ME Pass.
- The CAUSA server-side signer is used by `causa-issue-certificate`.
- The function is deployed to Supabase with JWT verification enabled and checks the user's membership in `public.causa_admins`.
- PDF bytes are checked against SHA-256 by the server.
- The function sends the hash self-transfer, calls the registry, verifies the on-chain record, stores the PDF privately, and records transaction hashes.
- `causa_issuance_jobs` provides a per-certificate issuance record to support retry after partial transaction progress.
- Demo approval remains a simulation and the PDF is watermarked as non-official.

## One-time Supabase admin setup required
The Supabase project currently has **zero Auth users and zero rows in `causa_admins`**. Until an admin user is created, the issue endpoint will reject issuance.

1. In Supabase Dashboard → Authentication → Users, create an admin test user and confirm the email.
2. Copy that user's UUID.
3. In SQL Editor, run (replace the UUID with the user's actual UUID):
   ```sql
   insert into public.causa_admins (user_id)
   values ('PASTE-AUTH-USER-UUID-HERE')
   on conflict (user_id) do nothing;
   ```
4. Sign in at `/admin.html` with that email/password. The Supabase session is shared with the demo page on the same domain.

## ME Hub Testnet configuration
The MetaEarth Hackathon administrator supplied:
- EVM Chain ID: `400` (hex `0x190`)
- JSON-RPC: `https://beta-hub-8545.explorer-testnet.me`
- Test network: ME Hub Testnet

Supabase Edge Function secrets must include:
- `CAUSA_SIGNER_PRIVATE_KEY` — private key of the CAUSA server wallet, only in Supabase Secrets
- `ME_EVM_RPC_URL` — the RPC above
- `ME_EVM_CHAIN_ID` — `400`
- `ME_TX_VALUE_WEI` — `1000000000000` for 0.000001 native ME when EVM uses 18-decimal wei
- `ME_CAUSA_REGISTRY_ADDRESS` — optional override; the admin deployment action saves the registry address in `public.causa_network_config` automatically

Never place the private key in GitHub, Netlify, a `VITE_*` variable, or the frontend. Keep the server wallet funded only with limited test MEC.

## Still required before end-to-end test
1. Complete the one-time Supabase admin setup above.
2. Open `/admin.html`, sign in, and click **Desplegar contrato CAUSA**. The deployed contract address and deployment transaction are saved automatically in `public.causa_network_config`; the contract constructor authorizes the CAUSA signer.
3. Open the `causa-wallet-status` endpoint and confirm `ready: true` and issuer authorization.
4. Complete a demo application, approve it in the demo reviewer, and issue one certificate. The backend performs both transactions and stores the PDF and proof.
5. Verify the QR by checking that the PDF hash, transaction receipt, and registry state match.

## Not yet verified
No contract has been deployed yet; no certificate transaction has been sent by this new server-side flow; no Netlify production deployment has been made from this branch.
