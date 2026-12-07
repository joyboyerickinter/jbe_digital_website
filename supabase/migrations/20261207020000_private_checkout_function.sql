create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
create index if not exists idx_order_items_variant_id on public.order_items(variant_id);

create or replace function private.create_customer_order_internal(
  p_customer_name text, p_customer_phone text, p_customer_email text, p_customer_note text, p_items jsonb
)
returns uuid language plpgsql security definer set search_path = ''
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
    select pv.product_id, p.name, pv.name, pv.price_mmk into v_product_id, v_product_name, v_variant_name, v_price
    from public.product_variants pv join public.products p on p.id = pv.product_id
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
revoke execute on function private.create_customer_order_internal(text,text,text,text,jsonb) from public, anon;
grant execute on function private.create_customer_order_internal(text,text,text,text,jsonb) to authenticated;
create or replace function public.create_customer_order(
  p_customer_name text, p_customer_phone text, p_customer_email text, p_customer_note text, p_items jsonb
)
returns uuid language sql security invoker set search_path = ''
as $$ select private.create_customer_order_internal(p_customer_name,p_customer_phone,p_customer_email,p_customer_note,p_items); $$;
revoke execute on function public.create_customer_order(text,text,text,text,jsonb) from public, anon;
grant execute on function public.create_customer_order(text,text,text,text,jsonb) to authenticated;
