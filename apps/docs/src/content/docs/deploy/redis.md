---
title: Upstash Redis
description: Turn on rate limiting, booking locks and tenant caching in letso with Upstash Redis.
sidebar:
  order: 8
---

Redis is optional. Without it letso works, but three things are off:

| Feature       | What it does                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------ |
| Booking locks | `POST /bookings` takes a 15-minute lock on the unit and dates, so two guests can't check out the same stay at once |
| Rate limiting | Per IP: 20 booking attempts and 10 auth requests a minute                                                          |
| Tenant cache  | Public requests cache the tenant lookup for five minutes                                                           |

The API logs `Redis not configured — rate limiting and booking locks are disabled` once per instance when it's missing.

## Set it up

1. Create a database at [upstash.com](https://upstash.com), in the region closest to your Supabase project.
2. Copy the **REST URL** and **REST token** (not the `redis://` URL).
3. Set the secrets:

   ```bash
   pnpm exec supabase secrets set \
     UPSTASH_REDIS_URL=https://<name>.upstash.io \
     UPSTASH_REDIS_TOKEN=...
   ```

4. Check `GET /api/health`: it should return `"redis": "ok"` instead of `"unavailable"`.

Tenant changes (such as suspension) can take up to five minutes to reach public routes while cached.
