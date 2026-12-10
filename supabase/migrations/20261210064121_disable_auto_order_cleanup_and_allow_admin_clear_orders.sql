select cron.unschedule(jobid)
from cron.job
where jobname = 'jbe-order-auto-delete';

create policy "Admins delete orders"
on public.orders
for delete
to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins delete payment proofs"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'payment-proofs'
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);
