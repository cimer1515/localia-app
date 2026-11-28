-- Explicitly deny direct client access; privileged Edge Functions use service_role.
drop policy if exists causa_certificates_deny_client on public.causa_certificates;
create policy causa_certificates_deny_client on public.causa_certificates
  for all to anon, authenticated using (false) with check (false);

drop policy if exists causa_admins_deny_client on public.causa_admins;
create policy causa_admins_deny_client on public.causa_admins
  for all to anon, authenticated using (false) with check (false);

drop policy if exists causa_certificate_audit_deny_client on public.causa_certificate_audit;
create policy causa_certificate_audit_deny_client on public.causa_certificate_audit
  for all to anon, authenticated using (false) with check (false);
