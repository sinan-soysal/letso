CREATE EXTENSION IF NOT EXISTS pg_net;
--> statement-breakpoint
SELECT cron.unschedule('ical-sync') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ical-sync');
--> statement-breakpoint
SELECT cron.schedule(
  'ical-sync',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'functions_url') || '/ical-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
    )
  ) AS request_id
  WHERE EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'functions_url');
  $$
);
