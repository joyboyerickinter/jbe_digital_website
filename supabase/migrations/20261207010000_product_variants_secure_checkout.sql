create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  description text,
  price_mmk integer not null check (price_mmk >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(product_id, name)
);
create index idx_product_variants_product_id on public.product_variants(product_id);
alter table public.product_variants enable row level security;
create policy "Active variants are publicly readable" on public.product_variants for select to anon, authenticated
using (is_active = true or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "Admins insert variants" on public.product_variants for insert to authenticated
with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "Admins update variants" on public.product_variants for update to authenticated
using ((select auth.jwt()->'app_metadata'->>'role') = 'admin')
with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "Admins delete variants" on public.product_variants for delete to authenticated
using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
grant select on public.product_variants to anon, authenticated;
grant insert, update, delete on public.product_variants to authenticated;

alter table public.order_items add column variant_id uuid references public.product_variants(id) on delete set null;
drop policy if exists "Customers create own orders" on public.orders;
drop policy if exists "Customers create order items" on public.order_items;
revoke insert on public.orders from anon, authenticated;
revoke insert on public.order_items from anon, authenticated;

create or replace function public.create_customer_order(
  p_customer_name text, p_customer_phone text, p_customer_email text, p_customer_note text, p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_order_id uuid;
  v_total bigint := 0;
  v_item jsonb;
  v_variant_id uuid;
  v_quantity integer;
  v_product_id uuid;
  v_product_name text;
  v_variant_name text;
  v_price integer;
begin
  if v_user_id is null then raise exception 'Please sign in before placing an order'; end if;
  if length(trim(coalesce(p_customer_name, ''))) < 2 or length(p_customer_name) > 120 then raise exception 'Enter a valid customer name'; end if;
  if length(regexp_replace(coalesce(p_customer_phone, ''), '[^0-9+]', '', 'g')) < 6 or length(p_customer_phone) > 40 then raise exception 'Enter a valid phone number'; end if;
  if p_customer_email is not null and length(p_customer_email) > 254 then raise exception 'Email address is too long'; end if;
  if p_customer_note is not null and length(p_customer_note) > 1000 then raise exception 'Order note is too long'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 20 then raise exception 'Cart must contain between 1 and 20 different items'; end if;

  insert into public.orders(user_id, customer_name, customer_email, customer_phone, total_mmk, status, payment_method, customer_note)
  values (v_user_id, trim(p_customer_name), nullif(trim(coalesce(p_customer_email,'')),''), trim(p_customer_phone), 0, 'pending_payment', 'manual', nullif(trim(coalesce(p_customer_note,'')),''))
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    begin
      v_variant_id := (v_item->>'variant_id')::uuid;
      v_quantity := (v_item->>'quantity')::integer;
    exception when others then raise exception 'Invalid cart item'; end;
    if v_quantity is null or v_quantity < 1 or v_quantity > 20 then raise exception 'Quantity must be between 1 and 20'; end if;

    select pv.product_id, p.name, pv.name, pv.price_mmk
      into v_product_id, v_product_name, v_variant_name, v_price
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = v_variant_id and pv.is_active = true and p.is_active = true;
    if not found then raise exception 'One of the selected packages is no longer available'; end if;

    v_total := v_total + (v_price::bigint * v_quantity);
    if v_total > 2000000000 then raise exception 'Order total exceeds the allowed limit'; end if;
    insert into public.order_items(order_id, product_id, variant_id, product_name, quantity, unit_price_mmk, details)
    values (v_order_id, v_product_id, v_variant_id, v_product_name, v_quantity, v_price, jsonb_build_object('variant_name', v_variant_name));
  end loop;
  update public.orders set total_mmk = v_total::integer where id = v_order_id;
  return v_order_id;
end;
$$;
revoke execute on function public.create_customer_order(text,text,text,text,jsonb) from public, anon;
grant execute on function public.create_customer_order(text,text,text,text,jsonb) to authenticated;
