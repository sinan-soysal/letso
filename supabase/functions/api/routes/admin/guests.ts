import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../../lib/db.ts';
import { guests, bookings, payments, consentLogs } from '@repo/db/schema';
import { eq, and, inArray } from 'drizzle-orm';

export const adminGuestsRouter = new Hono();

adminGuestsRouter.get('/:id/export', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const guest = await db.query.guests.findFirst({
    where: and(eq(guests.id, id), eq(guests.tenantId, user.tenantId)),
    columns: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      gdprConsentAt: true,
      createdAt: true,
    },
  });

  if (!guest) return c.json({ error: 'Guest not found' }, 404);

  const bookingRows = await db.query.bookings.findMany({
    where: and(eq(bookings.guestId, id), eq(bookings.tenantId, user.tenantId)),
    columns: {
      id: true,
      checkIn: true,
      checkOut: true,
      nights: true,
      total: true,
      currency: true,
      status: true,
      confirmationCode: true,
      createdAt: true,
    },
  });

  const bookingIds = bookingRows.map((b) => b.id);
  const paymentRows =
    bookingIds.length > 0
      ? await db.query.payments.findMany({
          where: inArray(payments.bookingId, bookingIds),
        })
      : [];

  const consentRows = await db.query.consentLogs.findMany({
    where: and(eq(consentLogs.guestId, id), eq(consentLogs.tenantId, user.tenantId)),
    columns: {
      action: true,
      bookingId: true,
      ipAddress: true,
      createdAt: true,
    },
    orderBy: (logs, { asc }) => [asc(logs.createdAt)],
  });

  return c.json({
    guest,
    bookings: bookingRows,
    payments: paymentRows,
    consentLogs: consentRows,
    exportedAt: new Date().toISOString(),
  });
});

adminGuestsRouter.put(
  '/:id/consent',
  zValidator('json', z.object({ consented: z.boolean() })),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const guest = await db.query.guests.findFirst({
      where: and(eq(guests.id, id), eq(guests.tenantId, user.tenantId)),
    });
    if (!guest) return c.json({ error: 'Guest not found' }, 404);

    await db.transaction(async (tx) => {
      await tx
        .update(guests)
        .set({ gdprConsentAt: body.consented ? new Date() : null })
        .where(eq(guests.id, id));

      await tx.insert(consentLogs).values({
        tenantId: user.tenantId,
        guestId: id,
        action: body.consented ? 'granted' : 'withdrawn',
        ipAddress: c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip') ?? null,
      });
    });

    return c.json({ status: body.consented ? 'consent_granted' : 'consent_withdrawn' });
  },
);

adminGuestsRouter.get('/:id/consent-history', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const guest = await db.query.guests.findFirst({
    where: and(eq(guests.id, id), eq(guests.tenantId, user.tenantId)),
    columns: { id: true },
  });
  if (!guest) return c.json({ error: 'Guest not found' }, 404);

  const rows = await db.query.consentLogs.findMany({
    where: and(eq(consentLogs.guestId, id), eq(consentLogs.tenantId, user.tenantId)),
    columns: {
      id: true,
      action: true,
      bookingId: true,
      ipAddress: true,
      createdAt: true,
    },
    orderBy: (logs, { desc }) => [desc(logs.createdAt)],
  });

  return c.json(rows);
});

adminGuestsRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const guest = await db.query.guests.findFirst({
    where: and(eq(guests.id, id), eq(guests.tenantId, user.tenantId)),
  });

  if (!guest) return c.json({ error: 'Guest not found' }, 404);

  await db
    .update(guests)
    .set({
      firstName: '[redacted]',
      lastName: '[redacted]',
      email: `redacted-${guest.id}@anon.local`,
      phone: null,
      gdprConsentAt: null,
    })
    .where(eq(guests.id, id));

  return c.json({ status: 'anonymized' });
});
