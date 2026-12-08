# CAUSA — Supabase security review

**Reviewed:** 7 December 2026. Read-only review; no database, authentication, function, or storage settings were changed.

## Project health and database

- Supabase project `causa-certificados` reports `ACTIVE_HEALTHY`.
- RLS is enabled on the inspected public tables: `causa_certificates`, `causa_admins`, `causa_certificate_audit`, `causa_issuance_jobs`, `causa_network_config`, and `causa_activity_ping`.
- The keep-alive table exists.
- Supabase security checks returned one warning: **Leaked Password Protection Disabled**. Enable the leaked-password protection option in Supabase Auth before production use. Documentation: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

## Edge Function access review

The deployed function inventory showed:

| Function | JWT verification | Review note |
|---|---:|---|
| `causa-keepalive` | Off | Public GET, read-only database health query; intended |
| `causa-wallet-status` | Off | Public GET, read-only configuration and public wallet status; do not add secrets to its response |
| `verify-certificate` | Off | Public verification route; keep responses limited to verification facts and avoid leaking private PDF URLs |
| `register-certificate` | Off | **Production risk:** uses the service-role key to upload and insert demo certificate records. It currently restricts payloads to `approvalMode=demo` and `status=DEMO_APPROVED`, but those fields are client-supplied and do not prove a real admin approval. A public caller could create arbitrary demo records and consume storage. Keep this endpoint strictly demo-only, apply rate/size limits, and require authenticated ownership or a server-validated approval before any real issuance. |
| `manage-certificates` | On | JWT verification enabled |
| `causa-issue-certificate` | On | JWT verification enabled; also checks the authenticated user against `causa_admins` |
| `causa-deploy-registry` | On | JWT verification enabled; also checks the authenticated user against `causa_admins` |

## Required before production

1. Enable Supabase leaked-password protection.
2. Do not turn the public demo storage endpoint into a real issuance endpoint. Use a separate authenticated path and validate the approval record on the server, not client-supplied status fields.
3. Apply rate limiting and request-size controls to public functions.
4. Review Storage bucket policies to ensure certificate PDFs remain private and are served only through authorized, short-lived access.
5. Confirm all certificate state transitions and audit entries are server-side, authorized, and idempotent.
6. Run Supabase security advisors again after changes.

## What was not changed

No function was redeployed, no JWT setting was changed, no RLS policy or table was modified, no secret was read or altered, and no PDF or certificate record was changed. The existing demo flow remains untouched.
