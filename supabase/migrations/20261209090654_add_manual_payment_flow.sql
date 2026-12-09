create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('kpay','aya_pay')),
  display_name text not null,
  account_name text not null default '',
  account_number text not null default '',
  instructions text,
  is_active boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.payment_methods enable row level security;
drop policy if exists "Active payment methods are publicly readable" on public.payment_methods;
create policy "Active payment methods are publicly readable"
  on public.payment_methods for select to anon, authenticated
  using (is_active = true or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "Admins insert payment methods" on public.payment_methods;
create policy "Admins insert payment methods"
  on public.payment_methods for insert to authenticated
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "Admins update payment methods" on public.payment_methods;
create policy "Admins update payment methods"
  on public.payment_methods for update to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "Admins delete payment methods" on public.payment_methods;
create policy "Admins delete payment methods"
  on public.payment_methods for delete to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
grant select on public.payment_methods to anon, authenticated;
grant insert, update, delete on public.payment_methods to authenticated;
insert into public.payment_methods(code,display_name,sort_order)
values ('kpay','KBZPay',1),('aya_pay','AYA Pay',2)
on conflict (code) do nothing;

drop policy if exists "Customers upload payment proofs" on storage.objects;
drop policy if exists "Customers upload own order payment proofs" on storage.objects;
create policy "Customers upload own order payment proofs"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'orders'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[2]
        and o.user_id = (select auth.uid())
        and o.status = 'pending_payment'
    )
  );
drop policy if exists "Customers view own payment proofs" on storage.objects;
create policy "Customers and admins view permitted payment proofs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'orders'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[2]
        and (
          o.user_id = (select auth.uid())
          or (select auth.jwt()->'app_metadata'->>'role') = 'admin'
        )
    )
  );
drop policy if exists "Customers delete own pending payment proofs" on storage.objects;
create policy "Customers delete own pending payment proofs"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'orders'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[2]
        and o.user_id = (select auth.uid())
        and o.status = 'pending_payment'
    )
  );

create or replace function private.submit_order_payment_internal(
  p_order_id uuid, p_payment_method text, p_payment_reference text, p_proof_path text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then raise exception 'Please sign in before submitting payment'; end if;
  if p_payment_method not in ('kpay','aya_pay') then raise exception 'Choose a valid payment method'; end if;
  if length(trim(coalesce(p_payment_reference,''))) < 3 or length(p_payment_reference) > 100 then
    raise exception 'Enter a valid transaction reference';
  end if;
  if p_proof_path is null or p_proof_path !~ ('^orders/' || p_order_id::text || '/[A-Za-z0-9-]+\.(jpg|jpeg|png|webp)$') then
    raise exception 'Invalid payment proof file path';
  end if;
  if not exists (
    select 1 from public.payment_methods pm
    where pm.code = p_payment_method and pm.is_active = true
      and length(trim(pm.account_name)) > 0 and length(trim(pm.account_number)) > 0
  ) then raise exception 'This payment method is not currently available'; end if;
  if not exists (
    select 1 from storage.objects so
    where so.bucket_id = 'payment-proofs' and so.name = p_proof_path
  ) then raise exception 'Payment proof upload was not found'; end if;
  update public.orders
    set payment_method = p_payment_method, payment_reference = trim(p_payment_reference),
        payment_proof_path = p_proof_path, status = 'payment_review', updated_at = now()
    where id = p_order_id and user_id = v_user_id and status = 'pending_payment';
  if not found then raise exception 'Order not found or payment has already been submitted'; end if;
end;
$$;
revoke all on function private.submit_order_payment_internal(uuid,text,text,text) from public, anon;
grant execute on function private.submit_order_payment_internal(uuid,text,text,text) to authenticated;
create or replace function public.submit_order_payment(
  p_order_id uuid, p_payment_method text, p_payment_reference text, p_proof_path text
)
returns void language sql security invoker set search_path = ''
as $$
  select private.submit_order_payment_internal(p_order_id,p_payment_method,p_payment_reference,p_proof_path);
$$;
revoke all on function public.submit_order_payment(uuid,text,text,text) from public, anon;
grant execute on function public.submit_order_payment(uuid,text,text,text) to authenticated;
