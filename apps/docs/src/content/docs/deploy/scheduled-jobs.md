---
title: Scheduled jobs
description: How letso uses pg_cron to sync iCal feeds, send booking reminders, and how to schedule them.
sidebar:
  order: 10
---

Scheduled work runs as Postgres `pg_cron` jobs that call Edge Functions over HTTP with `pg_net`. Each job reads the functions URL and a shared secret from Vault, which you create once (see [Supabase project](/deploy/supabase/#vault-secrets-for-scheduled-jobs)).

| Job                 | Schedule       | Created by                      | Function            |
| ------------------- | -------------- | ------------------------------- | ------------------- |
| `ical-sync`         | `*/15 * * * *` | Migration `0007`, automatically | `ical-sync`         |
| `booking-reminders` | your choice    | **You** (below)                 | `booking-reminders` |

## iCal sync

Every 15 minutes, `ical-sync` downloads every feed whose status is `ok`, expands recurring events, and replaces that feed's `blocked` days in `availability`. It never overwrites `booked` days. A feed that fails is marked `error` with the message in `last_error`.

:::caution
A feed in `error` isn't retried. To sync it again, delete it and add it back under **Admin → iCal Feeds**.
:::

## Booking reminders

Not scheduled by default. `booking-reminders` emails every confirmed booking checking in **today or tomorrow**, so running it once a day sends each guest a reminder the day before and on the day. Schedule it in the SQL editor:

```sql
select cron.schedule(
  'booking-reminders',
  '0 9 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url') || '/booking-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    )
  );
  $$
);
```

## Checking jobs

```sql
select jobname, schedule, active from cron.job;
select jobid, status, return_message, start_time
from cron.job_run_details order by start_time desc limit 20;
select id, status_code, content from net._http_response order by created desc limit 20;
```

A `401` in `net._http_response` means `CRON_SECRET` and the `cron_secret` Vault secret don't match.

## Running a job by hand

```bash
curl -X POST -H "x-cron-secret: <CRON_SECRET>" https://<ref>.supabase.co/functions/v1/ical-sync
```
