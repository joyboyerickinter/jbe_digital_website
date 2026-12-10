create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create index if not exists idx_orders_created_at
  on public.orders (created_at);

create table if not exists public.order_cleanup_logs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  cutoff_at timestamptz not null,
  scanned_orders integer not null default 0,
  deleted_orders integer not null default 0,
  deleted_payment_proofs integer not null default 0,
  failed_orders integer not null default 0,
  dry_run boolean not null default false,
  error_details jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.order_cleanup_logs enable row level security;
revoke all on table public.order_cleanup_logs from public, anon, authenticated;
grant all on table public.order_cleanup_logs to service_role;
