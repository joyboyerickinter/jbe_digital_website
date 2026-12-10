select cron.schedule(
  'jbe-order-auto-delete',
  '30 19 * * *',
  $cron_command$
    select net.http_post(
      url := (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'order_cleanup_project_url'
      ) || '/functions/v1/order-auto-delete',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'order_cleanup_publishable_key'
        ),
        'x-cleanup-token', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'order_cleanup_token'
        )
      ),
      body := '{"dry_run": false}'::jsonb,
      timeout_milliseconds := 10000
    ) as request_id;
  $cron_command$
);
