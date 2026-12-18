---
title: Email
description: Send letso's booking emails through Resend from your own domain.
sidebar:
  order: 7
---

letso sends booking confirmations, payment failures, arrival guides and reminders through [Resend](https://resend.com). Without it, emails are only logged. See [Emails](/develop/emails/) for what's sent when.

1. In Resend, **Domains → Add domain**, e.g. `mail.example.com`.
2. Add the SPF, DKIM and (optionally) DMARC records it shows at your DNS provider, and wait for **Verified**.
3. **API Keys → Create**, with sending access.
4. Set the secrets:

   ```bash
   pnpm exec supabase secrets set RESEND_API_KEY=re_... RESEND_DOMAIN=mail.example.com
   ```

Emails are sent from `<Tenant name> <noreply@mail.example.com>`.

## Auth emails

Supabase Auth sends its own emails (password resets). Its built-in sender is rate-limited and meant for testing. For production, point it at Resend's SMTP under **Authentication → Emails → SMTP settings** (`smtp.resend.com`, port 465, user `resend`, password = your API key).
