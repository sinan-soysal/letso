---
title: Custom domains for tenants
description: Serve a tenant's booking site from their own domain, such as book.example.com, and how letso maps domains to tenants.
sidebar:
  order: 9
---

Every tenant's site is always available at `https://<your-frontend>/<slug>`. A tenant can also have their own domain.

## How it works

The Next.js middleware asks `GET /api/domain/lookup?host=<host>` which tenant owns the requesting host, and rewrites the request to `/<slug>/…`. A host matches a tenant when it equals `tenants.custom_domain`, or when its first label equals a slug, so `seaside.example.com` also serves the `seaside` tenant if that domain points at your frontend.

The lookup doesn't require the domain to be verified. Once a domain is saved and its DNS points at your frontend, it serves the tenant's site.

## Add a domain

1. The host enters the domain under **Admin → Domain** and saves it (`PUT /api/admin/tenant/domain`). Super admins can also set it on the tenant.
2. At their DNS provider, the host adds a **CNAME** from that domain to your frontend's hostname, e.g. `book.example.com → your-site.netlify.app`. Apex domains need an `ALIAS`/`ANAME` record or the host's A records instead.
3. **You** add the domain to the frontend host (Netlify: **Domain management → Add a domain alias**; Vercel: **Settings → Domains**), which issues the TLS certificate.
4. The host clicks **Verify**.

:::note[About Verify]
**Verify** (`POST /api/admin/tenant/domain/verify`) requests `https://<domain>/api/health` and marks the domain verified if it answers with `ok`. The admin page also shows a `letso-verify=<token>` TXT record, but it isn't checked yet. Because the Next.js app doesn't serve `/api/health`, verification can fail even when the domain works; open the domain in a browser to confirm instead.
:::

## Platform subdomains

To give every tenant `<slug>.yourplatform.com` automatically, add a wildcard domain (`*.yourplatform.com`) to your frontend host and a wildcard CNAME at your DNS provider. The slug match does the rest.
