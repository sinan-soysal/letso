import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { createMockDb } from '../../__tests__/helpers/mock-db.ts';

const mocks = {
  db: createMockDb(),
  sendBookingReminder: vi.fn(),
};

vi.mock('../../api/lib/db.ts', () => ({
  supabase: {},
  db: {
    query: mocks.db.query,
    select: mocks.db.select,
    insert: mocks.db.insert,
    update: mocks.db.update,
    delete: mocks.db.delete,
    transaction: mocks.db.transaction,
  },
}));

vi.mock('../../api/lib/email.ts', () => ({
  sendBookingReminder: mocks.sendBookingReminder,
}));

function makeSelectResolving(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    innerJoin: vi.fn(() => ch),
    leftJoin: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

let handler: ((req?: Request) => Promise<Response>) | null = null;

beforeAll(async () => {
  const g = globalThis as Record<string, any>;
  const origServe = g.Deno.serve;
  g.Deno.serve = (fn: (req: Request) => Promise<Response>) => {
    handler = fn;
  };
  await import('../index.ts');
  g.Deno.serve = origServe;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.db.select.mockImplementation(() => mocks.db.selectChain);
});

const mockBookingRow = {
  bookings: {
    id: 'booking-1',
    checkIn: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    checkOut: new Date(Date.now() + 86400000 * 4).toISOString().slice(0, 10),
    confirmationCode: 'BCK-REM',
    status: 'confirmed',
    tenantId: 'tenant-1',
  },
  guests: {
    email: 'guest@test.com',
    firstName: 'Jane',
    lastName: 'Doe',
  },
  units: { id: 'unit-1', name: 'Suite' },
  properties: { name: 'Test Property' },
  tenants: { name: 'Test Rentals' },
};

describe('booking-reminders', () => {
  it('sends reminder emails for upcoming bookings', async () => {
    mocks.db.select.mockReturnValue(makeSelectResolving([mockBookingRow]));

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    expect(mocks.sendBookingReminder).toHaveBeenCalledWith('guest@test.com', {
      guestName: 'Jane Doe',
      propertyName: 'Test Property',
      checkIn: mockBookingRow.bookings.checkIn,
      checkOut: mockBookingRow.bookings.checkOut,
      confirmationCode: 'BCK-REM',
      tenantName: 'Test Rentals',
    });
  });

  it('handles no upcoming bookings gracefully', async () => {
    mocks.db.select.mockReturnValue(makeSelectResolving([]));

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    expect(mocks.sendBookingReminder).not.toHaveBeenCalled();
  });

  it('handles email failure gracefully (per-booking)', async () => {
    mocks.db.select.mockReturnValue(
      makeSelectResolving([
        mockBookingRow,
        { ...mockBookingRow, bookings: { ...mockBookingRow.bookings, id: 'booking-2' } },
      ]),
    );

    mocks.sendBookingReminder
      .mockRejectedValueOnce(new Error('SMTP error'))
      .mockResolvedValueOnce(undefined);

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    // Both bookings should have been attempted
    expect(mocks.sendBookingReminder).toHaveBeenCalledTimes(2);
  });

  it('sends reminders for bookings checking in today or tomorrow', async () => {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    mocks.db.select.mockReturnValue(
      makeSelectResolving([
        {
          ...mockBookingRow,
          bookings: { ...mockBookingRow.bookings, checkIn: todayStr },
        },
      ]),
    );

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    expect(mocks.sendBookingReminder).toHaveBeenCalledTimes(1);
  });
});

function cronRequest(secret = 'test-cron-secret') {
  return new Request('http://localhost/job', {
    method: 'POST',
    headers: { 'x-cron-secret': secret },
  });
}

beforeAll(() => {
  Deno.env.set('CRON_SECRET', 'test-cron-secret');
});

describe('cron secret', () => {
  it('rejects requests without the cron secret', async () => {
    const res = await handler!(new Request('http://localhost/job', { method: 'POST' }));
    expect(res.status).toBe(401);
  });

  it('rejects requests with a wrong cron secret', async () => {
    const res = await handler!(cronRequest('wrong'));
    expect(res.status).toBe(401);
  });
});
