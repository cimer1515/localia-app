# CAUSA — Supabase keep-alive verification

**Checked:** 7 December 2026.

## Current status

- Supabase project `causa-certificados` (`ihyvsyeltdkonepihelz`) reports `ACTIVE_HEALTHY`.
- Edge Function `causa-keepalive` is deployed, active, version 1, and has JWT verification disabled because it is a read-only health check.
- The function performs a real lightweight SELECT against `public.causa_activity_ping`; the table exists and RLS is enabled.
- GitHub Actions workflow `.github/workflows/supabase-keepalive.yml` is scheduled daily at 12:17 UTC and has a manual dispatch option.
- The latest scheduled run checked was 7 December 2026 at 13:44 UTC. GitHub Actions reported success and its job log returned:
  `{"ok":true,"project":"causa-certificados","databaseQuery":"successful","checkedAt":"2026-12-07T13:44:05.667Z"}`

## Conclusion

The keep-alive path is deployed and has a confirmed successful scheduled execution. It is currently configured **daily**, not twice weekly. No change to this workflow is needed for this verification.

The activity-ping table contains a row whose `created_at` is 1 December 2026; that timestamp is not the keep-alive execution time because the current function only reads the table and does not insert a new ping row. Use the GitHub Actions run history and function response as the execution evidence.

## Safety

This function only performs a database read. It does not change certificate records, wallet configuration, or blockchain state. Do not add service-role credentials to the frontend or repository.
