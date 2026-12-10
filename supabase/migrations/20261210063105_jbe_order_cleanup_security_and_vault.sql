create or replace function public.verify_order_cleanup_token(p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select decrypted_secret = p_token
     from vault.decrypted_secrets
     where name = 'order_cleanup_token'
     limit 1),
    false
  );
$$;

revoke all on function public.verify_order_cleanup_token(text) from public, anon, authenticated;
grant execute on function public.verify_order_cleanup_token(text) to service_role;

create or replace function public.order_cleanup_cutoff()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select pg_catalog.now() - interval '1 year';
$$;

revoke all on function public.order_cleanup_cutoff() from public, anon, authenticated;
grant execute on function public.order_cleanup_cutoff() to service_role;

do $vault_setup$
begin
  if not exists (select 1 from vault.secrets where name = 'order_cleanup_token') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'order_cleanup_token',
      'Private token used only by the scheduled JBE order cleanup job'
    );
  end if;

  if not exists (select 1 from vault.secrets where name = 'order_cleanup_project_url') then
    perform vault.create_secret(
      'https://sfggxsjchcaegkpyrpte.supabase.co',
      'order_cleanup_project_url',
      'Supabase project URL for the JBE order cleanup function'
    );
  end if;

  if not exists (select 1 from vault.secrets where name = 'order_cleanup_publishable_key') then
    perform vault.create_secret(
      'sb_publishable_Ev0F_uVLg6IhHZ-G4rjcTA_Oa2e0av0',
      'order_cleanup_publishable_key',
      'Publishable key used by pg_net to reach the protected Edge Function gateway'
    );
  end if;
end;
$vault_setup$;
