import { Hono } from 'hono';
import { stripe } from '../../lib/stripe.ts';
import { db } from '../../lib/db.ts';
import { tenants } from '@repo/db/schema';
import { eq } from 'drizzle-orm';
import { logger } from '../../lib/logger.ts';

export const adminStripeRouter = new Hono();

adminStripeRouter.get('/', async (c) => {
  const tenant = c.get('tenant');
  if (!tenant) return c.json({ error: 'Tenant context required' }, 400);

  if (!tenant.stripeAccountId) {
    return c.json({ connected: false });
  }

  try {
    const account = await stripe.accounts.retrieve(tenant.stripeAccountId);
    return c.json({
      connected: true,
      accountId: account.id,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
    });
  } catch (err) {
    logger.error('Failed to retrieve Stripe account', {
      tenantId: tenant.id,
      stripeAccountId: tenant.stripeAccountId,
      error: err instanceof Error ? err.message : String(err),
    });
    return c.json(
      { error: 'Failed to retrieve Stripe account. Please reconnect your Stripe account.' },
      502,
    );
  }
});

adminStripeRouter.post('/onboarding', async (c) => {
  const tenant = c.get('tenant');
  if (!tenant) return c.json({ error: 'Tenant context required' }, 400);
  const origin = c.req.header('origin') ?? 'http://localhost:3000';
  const baseUrl = `${origin}/admin/stripe`;

  let accountId = tenant.stripeAccountId;

  try {
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: 'express',
        email: c.get('user').email,
        metadata: { tenantId: tenant.id },
      });
      accountId = account.id;

      await db.update(tenants).set({ stripeAccountId: accountId }).where(eq(tenants.id, tenant.id));
    }

    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${baseUrl}?refresh=true`,
      return_url: `${baseUrl}?success=true`,
      type: 'account_onboarding',
    });

    return c.json({ url: accountLink.url });
  } catch (err) {
    logger.error('Stripe onboarding failed', {
      tenantId: tenant.id,
      hasAccount: !!tenant.stripeAccountId,
      error: err instanceof Error ? err.message : String(err),
    });

    if (err instanceof Error && err.message.includes('API version')) {
      return c.json({ error: 'Stripe configuration error. Contact support.' }, 500);
    }

    return c.json({ error: 'Failed to create Stripe onboarding link. Please try again.' }, 502);
  }
});
