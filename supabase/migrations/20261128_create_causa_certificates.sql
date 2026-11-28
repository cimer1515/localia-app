-- CAUSA demo certificate records. Documents remain in a private Storage bucket.
create extension if not exists pgcrypto;

create table if not exists public.causa_certificates (
  certificate_id text primary key,
  document_hash text not null check (document_hash ~ '^[a-f0-9]{64}$'),
  tx_hash text not null unique check (tx_hash ~ '^0x[a-fA-F0-9]{64}$'),
  chain_id bigint not null check (chain_id > 0),
  issuer_wallet text not null check (issuer_wallet ~ '^0x[a-fA-F0-9]{40}$'),
  storage_path text not null unique,
  status text not null default 'demo' check (status in ('demo','active','revoked')),
  created_at timestamptz not null default now()
);

alter table public.causa_certificates enable row level security;

-- No direct anon/authenticated table access. Public QR verification is handled
-- by the Edge Function, which validates the on-chain transaction and returns a
-- short-lived signed download URL. Service-role Edge Functions bypass RLS.
revoke all on public.causa_certificates from anon, authenticated;
grant all on public.causa_certificates to service_role;

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('causa-certificates', 'causa-certificates', false, array['application/pdf'], 1048576)
on conflict (id) do update
set public = false,
    allowed_mime_types = array['application/pdf'],
    file_size_limit = 1048576;

-- No storage policies for anon/authenticated: bucket remains private.
