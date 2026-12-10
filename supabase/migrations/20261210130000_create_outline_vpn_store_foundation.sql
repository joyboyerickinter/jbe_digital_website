create table if not exists public.vpn_packages (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_]{2,40}$'),
  name text not null check (length(trim(name)) between 2 and 100),
  data_limit_gb integer,
  is_unlimited boolean not null default false,
  duration_days integer not null default 30 check (duration_days between 1 and 3650),
  price_mmk integer not null check (price_mmk >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vpn_packages_limit_check check ((is_unlimited and data_limit_gb is null) or (not is_unlimited and data_limit_gb between 1 and 100000))
);
create table if not exists public.vpn_servers (
  id uuid primary key default gen_random_uuid(),
  server_code text not null unique check (server_code in ('OS_4','OS_6','OS_2')),
  display_name text not null, region text not null, is_active boolean not null default true,
  priority integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.vpn_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid references public.order_items(id) on delete set null,
  package_id uuid references public.vpn_packages(id) on delete set null,
  server_id uuid references public.vpn_servers(id) on delete restrict,
  outline_key_id text, access_url text, client_name text, data_limit_bytes bigint,
  expires_at timestamptz not null,
  status text not null default 'provisioning' check (status in ('provisioning','active','expired','revoked','failed')),
  provision_attempts integer not null default 0 check (provision_attempts >= 0),
  last_error text, provisioned_at timestamptz, revoked_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint vpn_keys_order_item_unique unique(order_item_id),
  constraint vpn_keys_outline_key_unique unique(server_id, outline_key_id)
);
create index if not exists vpn_keys_user_status_idx on public.vpn_keys(user_id,status);
create index if not exists vpn_keys_expiry_idx on public.vpn_keys(expires_at);
create index if not exists vpn_keys_order_idx on public.vpn_keys(order_id);
alter table public.vpn_packages enable row level security;
alter table public.vpn_servers enable row level security;
alter table public.vpn_keys enable row level security;
create policy "Active VPN packages are readable" on public.vpn_packages for select to anon,authenticated using (is_active or (select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Admins manage VPN packages" on public.vpn_packages for all to authenticated using ((select auth.jwt()->'app_metadata'->>'role')='admin') with check ((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Admins read VPN server registry" on public.vpn_servers for select to authenticated using ((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Admins manage VPN server registry" on public.vpn_servers for all to authenticated using ((select auth.jwt()->'app_metadata'->>'role')='admin') with check ((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Customers read own VPN keys" on public.vpn_keys for select to authenticated using (user_id=(select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Admins manage VPN keys" on public.vpn_keys for all to authenticated using ((select auth.jwt()->'app_metadata'->>'role')='admin') with check ((select auth.jwt()->'app_metadata'->>'role')='admin');
grant select on public.vpn_packages to anon,authenticated;
grant select on public.vpn_keys to authenticated;
grant select on public.vpn_servers to authenticated;
insert into public.vpn_packages(code,name,data_limit_gb,is_unlimited,duration_days,price_mmk,sort_order) values
('vpn_10gb_1m','10GB / 1 Month',10,false,30,1000,1),
('vpn_25gb_1m','25GB / 1 Month',25,false,30,2500,2),
('vpn_50gb_1m','50GB / 1 Month',50,false,30,4500,3),
('vpn_100gb_1m','100GB / 1 Month',100,false,30,8000,4),
('vpn_unlimited_1m','Unlimited / 1 Month',null,true,30,18000,5)
on conflict(code) do nothing;
insert into public.vpn_servers(server_code,display_name,region,priority) values
('OS_4','Outline Server 1','Singapore',1),('OS_6','Outline Server 2','Singapore',2),('OS_2','Outline Server 3','Other',3)
on conflict(server_code) do nothing;
