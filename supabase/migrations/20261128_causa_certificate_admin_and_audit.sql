-- CAUSA certificate administration: authenticated admin allowlist and append-only audit.
create table if not exists public.causa_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.causa_admins enable row level security;
revoke all on public.causa_admins from anon, authenticated;
grant all on public.causa_admins to service_role;

alter table public.causa_certificates
  add column if not exists version integer not null default 1 check (version > 0),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists revoked_at timestamptz,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_by uuid references auth.users(id) on delete set null;

create table if not exists public.causa_certificate_audit (
  id uuid primary key default gen_random_uuid(),
  certificate_id text not null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('upload','update','download','revoke')),
  previous_hash text,
  new_hash text,
  storage_path text,
  created_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);
alter table public.causa_certificate_audit enable row level security;
revoke all on public.causa_certificate_audit from anon, authenticated;
grant all on public.causa_certificate_audit to service_role;

create index if not exists causa_certificate_audit_certificate_id_created_at_idx
  on public.causa_certificate_audit (certificate_id, created_at desc);
