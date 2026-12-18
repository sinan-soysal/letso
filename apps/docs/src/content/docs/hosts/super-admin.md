---
title: Super admin guide
description: Run a letso platform from /superadmin — create tenants, set platform fees, manage host accounts and suspend tenants.
sidebar:
  order: 2
---

Super admins run the platform. They sign in at `/admin/login` like hosts, then open `/superadmin`. To create the first one, see [Deployment overview](/deploy/overview/#first-super-admin).

The dashboard shows the number of tenants and users, with links to each area.

## Tenants

**Tenants** lists every tenant with its slug, domain, platform fee, Stripe status and status.

**Create Tenant** asks for:

| Field            | Notes                                                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Name             | Shown to guests and in email sender names                                                                                         |
| Slug             | The tenant's path, `/<slug>`. Must be unique; it isn't validated, so stick to lowercase letters, numbers and hyphens              |
| Platform Fee (%) | A percentage of the nightly subtotal plus the cleaning fee, added to the guest's total and kept by the platform (form default 10) |

**Edit** also lets you change the custom domain and the Stripe account id. Setting a Stripe account id by hand links an existing connected account instead of making the host go through onboarding.

**Suspend** turns off a tenant's guest site and API: public requests return `403 Tenant is suspended`. **Activate** turns it back on. Suspension can take up to five minutes to apply while the tenant is cached in Redis.

## Users

**Users** lists every account with its role, tenant, whether its email is confirmed and its last sign-in.

**Create User** takes an email, a role and, for hosts, a tenant. The account is created confirmed, with a random password shown **once** under **Generated Password**. Send it to the host securely.

From the list you can:

- **Edit** a user's role and tenant.
- **Reset Link** — generate a password-reset link to send to the user. It redirects to `PUBLIC_APP_URL`.
- **Delete** the user.

| Role        | Access                                     |
| ----------- | ------------------------------------------ |
| Host        | `/admin` for their tenant only             |
| Super Admin | `/superadmin`, and `/admin` for any tenant |

## Revenue

The **Revenue** page is a placeholder. Platform fees are visible per booking (`platform_fee`) and as application fees in the Stripe Dashboard.

## Onboarding a host

1. Create the tenant, with a slug and fee.
2. Create a host user for it and send them the password.
3. The host signs in, connects Stripe under **Admin → Stripe**, then follows the [Tenant guide](/hosts/tenant-guide/).
