# CAUSA Supabase + ME Network demo setup

This is a **demo integration** for HARBOR. Do not use real legal certificates or personal data until the privacy, issuer authentication, retention, and production access controls have been reviewed.

## Supabase project

Project reference: `ihyvsyeltdkonepihelz`

Project URL (base URL; do not append `/rest/v1/`):
`https://ihyvsyeltdkonepihelz.supabase.co`

Frontend environment variables (Netlify Site configuration → Environment variables):
- `VITE_SUPABASE_URL=https://ihyvsyeltdkonepihelz.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY=<the project's publishable key>`
- `VITE_ME_EVM_CHAIN_ID=<official numeric EVM chain ID>`

The publishable key is intended for frontend use, but database permissions must still be enforced. Never put the database password, service-role key, or wallet private key in any `VITE_` variable or browser code.

## Database and private storage

Apply the migration:
`supabase/migrations/20261128_create_causa_certificates.sql`

It creates `public.causa_certificates` with RLS enabled and no direct anon/authenticated table access, and a **private** `causa-certificates` Storage bucket. Public QR lookup is performed through the Edge Function; the function issues a short-lived signed URL for the stored certificate JSON.

## Edge Function server configuration

Set the following Edge Function secrets/variables in Supabase (Project → Edge Functions → Secrets, or Supabase CLI):
- `ME_EVM_RPC_URL`: official ME Network EVM RPC URL.
- `ME_EVM_CHAIN_ID`: official numeric EVM chain ID.
- `ME_ISSUER_WALLET`: the authorized issuer's public EVM wallet address (`0x...`); this is an address, never a private key.
- `ME_TX_VALUE_WEI=1000000000000`: demo native self-transfer amount (0.000001 assuming 18 decimals).
- `ME_ISSUER_WALLET`: same authorized public issuer address as above; the registration function rejects any other wallet.

Supabase Edge Functions provide `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in their runtime environment. If the project does not provide these automatically, set them as Supabase-managed secrets; never expose them to the frontend.

Deploy:
```sh
supabase login
supabase link --project-ref ihyvsyeltdkonepihelz
supabase db push
supabase functions deploy register-certificate --no-verify-jwt
supabase functions deploy verify-certificate --no-verify-jwt
```

The functions have JWT verification disabled because they are called by a QR viewer using the publishable key. **They do not trust the request:** registration validates the configured issuer address, ME Network chain ID, successful receipt, sender=recipient, configured native value, exact transaction calldata SHA-256, and SHA-256 of the exact certificate payload before storing it. Certificate files cannot be overwritten, and revoked records fail QR verification. The verification function rechecks the stored file and transaction.

## App flow

1. CAUSA creates a demo certificate payload and calculates SHA-256 over its exact serialized bytes.
2. The connected ME Pass/EVM wallet signs a self-transfer to its own address for 0.000001 native ME value, with the 32-byte SHA-256 in transaction calldata. Network gas is charged separately.
3. CAUSA sends the transaction hash and certificate payload to `register-certificate`.
4. The Edge Function verifies the chain transaction and stores the payload in private Storage plus metadata in Postgres.
5. The QR opens `/verify.html?id=<certificate-id>`. The page invokes `verify-certificate`, which compares the stored payload's SHA-256 and transaction calldata, and returns a short-lived certificate download link.

## Important limitations / production work

- The amount assumes the ME native asset uses 18 decimals. Confirm the official network/token denomination before using a real wallet. Do not test with funds you cannot afford to lose.
- The QR is a bearer link: anyone who scans or receives it can view the demo certificate. Real certificates require explicit issuer/user consent, minimization of public data, access/retention rules, and legal review.
- The current certificate is a JSON data snapshot, not a digitally signed official PDF. The existing print-to-PDF UI remains a browser print workflow.
- This is not an authority-issued permit. Demo certificates are explicitly marked non-official.
- Live integration is not complete until the migration and functions are deployed, Netlify variables are set, the ME Pass wallet is connected, and a successful transaction is verified on the official ME Network explorer.
