import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { tenants } from '@repo/db/schema';
import { eq } from 'drizzle-orm';

export const tenantsRouter = new Hono();

function validatePlatformFeePct(value: unknown): string | null {
  if (value === undefined) return null;
  const num = typeof value === 'string' ? Number(value) : value;
  if (typeof num !== 'number' || isNaN(num) || num < 0 || num > 100) {
    return 'platformFeePct must be a number between 0 and 100';
  }
  return null;
}

tenantsRouter.get('/', async (c) => {
  const rows = await db.query.tenants.findMany();
  return c.json(rows);
});

function pickAllowed(body: Record<string, unknown>): Record<string, unknown> {
  const allowed = ['name', 'slug', 'status', 'platformFeePct', 'customDomain', 'stripeAccountId'];
  const updates: Record<string, unknown> = {};
  for (const key of allowed) {
    if (body[key] !== undefined) {
      updates[key] = body[key];
    }
  }
  return updates;
}

tenantsRouter.post('/', async (c) => {
  const body = await c.req.json();
  try {
    const error = validatePlatformFeePct(body.platformFeePct);
    if (error) return c.json({ error }, 400);

    const [row] = await db.insert(tenants).values(pickAllowed(body)).returning();
    return c.json(row, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('duplicate key') && message.includes('slug')) {
      return c.json({ error: 'This slug is already taken' }, 409);
    }
    if (message.includes('duplicate key') && message.includes('custom_domain')) {
      return c.json({ error: 'This domain is already in use' }, 409);
    }
    return c.json({ error: 'Failed to create tenant' }, 500);
  }
});

tenantsRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const [row] = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
  if (!row) return c.json({ error: 'Tenant not found' }, 404);
  return c.json(row);
});

tenantsRouter.put('/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json()) as Record<string, unknown>;
  const updates = pickAllowed(body);

  if (updates.platformFeePct !== undefined) {
    const error = validatePlatformFeePct(updates.platformFeePct);
    if (error) return c.json({ error }, 400);
  }

  const [row] = await db.update(tenants).set(updates).where(eq(tenants.id, id)).returning();
  if (!row) return c.json({ error: 'Tenant not found' }, 404);
  return c.json(row);
});
