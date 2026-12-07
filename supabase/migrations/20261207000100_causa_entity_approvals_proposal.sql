-- PROPOSAL ONLY: do not apply to the connected Supabase project yet.
-- This table is the server-authoritative record of entity decisions.
-- Access is intended only through trusted backend/service-role code.
create table if not exists public.causa_entity_approvals (
  certificate_id text primary key,
  application_id text not null,
  document_version integer not null check (document_version > 0),
  approved_document_sha256 text not null
    check (approved_document_sha256 ~ '^[0-9a-f]{64}$'),
  decision text not null check (decision in ('approved', 'rejected')),
  reviewer_user_id uuid not null,
  reviewer_role text not null,
  decision_reason text,
  decided_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint causa_entity_approval_reason_required
    check (decision <> 'rejected' or nullif(trim(decision_reason), '') is not null)
);

alter table public.causa_entity_approvals enable row level security;

-- Deliberately no anon/authenticated policies. Supabase service-role backend
-- access bypasses RLS. Do not expose this table directly to the browser.

create index if not exists causa_entity_approvals_application_idx
  on public.causa_entity_approvals (application_id, decided_at desc);

comment on table public.causa_entity_approvals is
  'Server-authoritative entity decision bound to an exact document version and SHA-256. Migration proposal; apply only after schema/security review.';
