insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

create policy "Public can view product images" on storage.objects
for select to anon, authenticated using (bucket_id = 'product-images');

create policy "Admins upload product images" on storage.objects
for insert to authenticated with check (
  bucket_id = 'product-images'
  and (select auth.jwt()->'app_metadata'->>'role') = 'admin'
);

create policy "Admins update product images" on storage.objects
for update to authenticated using (
  bucket_id = 'product-images'
  and (select auth.jwt()->'app_metadata'->>'role') = 'admin'
) with check (
  bucket_id = 'product-images'
  and (select auth.jwt()->'app_metadata'->>'role') = 'admin'
);

create policy "Admins delete product images" on storage.objects
for delete to authenticated using (
  bucket_id = 'product-images'
  and (select auth.jwt()->'app_metadata'->>'role') = 'admin'
);
