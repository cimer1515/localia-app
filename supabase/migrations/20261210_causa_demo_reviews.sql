create extension if not exists pgcrypto;

create table if not exists public.causa_demo_reviews (
  id uuid primary key default gen_random_uuid(),
  applicant_email text not null,
  access_token_hash text not null,
  status text not null default 'pending_review'
    check (status in ('pending_review','corrections','resubmitted','approved','rejected','issued')),
  business_data jsonb not null,
  supporting_data jsonb not null default '{}'::jsonb,
  plan_cells jsonb not null default '{}'::jsonb,
  plan_notes text not null default '',
  certificate_payloads jsonb not null default '[]'::jsonb,
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  turnstile_verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.causa_demo_reviews add column if not exists access_token_hash text;
create index if not exists causa_demo_reviews_status_created_idx
  on public.causa_demo_reviews (status, created_at desc);
alter table public.causa_demo_reviews enable row level security;
revoke all on public.causa_demo_reviews from anon, authenticated;
grant all on public.causa_demo_reviews to service_role;
