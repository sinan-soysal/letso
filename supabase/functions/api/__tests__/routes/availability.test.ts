import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockDb, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

vi.mock('../../lib/db.ts', () => ({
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

async function createApp() {
  const { availabilityRouter } = await import('../../routes/availability.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', availabilityRouter);
  return app;
}

const mockAvailRows = [
  { unitId: 'unit-1', date: '2026-07-01', status: 'available' },
  { unitId: 'unit-1', date: '2026-07-02', status: 'booked' },
];

describe('GET /availability', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('by unitId', () => {
    it('returns availability rows for valid query', async () => {
      mocks.db.query.availability.findMany.mockResolvedValue(mockAvailRows);
      mocks.db.query.bookings.findMany.mockResolvedValue([]);

      const app = await createApp();
      const res = await app.request(
        '/?unitId=550e8400-e29b-41d4-a716-446655440000&from=2026-07-01&to=2026-07-31',
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toHaveLength(2);
    });

    it('returns empty array when no rows', async () => {
      mocks.db.query.availability.findMany.mockResolvedValue([]);
      mocks.db.query.bookings.findMany.mockResolvedValue([]);

      const app = await createApp();
      const res = await app.request(
        '/?unitId=550e8400-e29b-41d4-a716-446655440000&from=2026-07-01&to=2026-07-31',
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });

    it('rejects invalid uuid for unitId', async () => {
      const app = await createApp();
      const res = await app.request('/?unitId=not-uuid&from=2026-07-01&to=2026-07-31');
      expect(res.status).toBe(400);
    });

    it('includes pending/confirmed booking dates not yet in availability table', async () => {
      mocks.db.query.availability.findMany.mockResolvedValue([
        { unitId: 'unit-1', date: '2026-07-01', status: 'available' },
      ]);
      mocks.db.query.bookings.findMany.mockResolvedValue([
        {
          id: 'booking-1',
          unitId: 'unit-1',
          checkIn: '2026-07-02',
          checkOut: '2026-07-05',
          status: 'pending',
        },
      ]);

      const app = await createApp();
      const res = await app.request(
        '/?unitId=550e8400-e29b-41d4-a716-446655440000&from=2026-07-01&to=2026-07-31',
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toHaveLength(4);
      expect(json).toEqual(
        expect.arrayContaining([
          { unitId: 'unit-1', date: '2026-07-01', status: 'available' },
          {
            unitId: 'unit-1',
            date: '2026-07-02',
            status: 'booked',
            bookingId: 'booking-1',
            icalSource: null,
          },
          {
            unitId: 'unit-1',
            date: '2026-07-03',
            status: 'booked',
            bookingId: 'booking-1',
            icalSource: null,
          },
          {
            unitId: 'unit-1',
            date: '2026-07-04',
            status: 'booked',
            bookingId: 'booking-1',
            icalSource: null,
          },
        ]),
      );
    });

    it('pending booking does not override blocked status', async () => {
      mocks.db.query.availability.findMany.mockResolvedValue([
        { unitId: 'unit-1', date: '2026-07-03', status: 'blocked' },
      ]);
      mocks.db.query.bookings.findMany.mockResolvedValue([
        {
          id: 'booking-1',
          unitId: 'unit-1',
          checkIn: '2026-07-01',
          checkOut: '2026-07-10',
          status: 'pending',
        },
      ]);

      const app = await createApp();
      const res = await app.request(
        '/?unitId=550e8400-e29b-41d4-a716-446655440000&from=2026-07-01&to=2026-07-31',
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      const july3 = json.find((r: any) => r.date === '2026-07-03');
      expect(july3.status).toBe('blocked');
    });
  });

  describe('by propertyId', () => {
    it('returns availability rows for all units of a property', async () => {
      mocks.db.query.units.findMany.mockResolvedValue([{ id: 'unit-1' }, { id: 'unit-2' }]);
      mocks.db.query.availability.findMany.mockResolvedValue([
        { unitId: 'unit-1', date: '2026-07-01', status: 'available' },
        { unitId: 'unit-2', date: '2026-07-01', status: 'booked' },
      ]);
      mocks.db.query.bookings.findMany.mockResolvedValue([]);

      const app = await createApp();
      const res = await app.request(
        '/?propertyId=550e8400-e29b-41d4-a716-446655440000&from=2026-07-01&to=2026-07-31',
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toHaveLength(2);
    });

    it('returns empty array when property has no units', async () => {
      mocks.db.query.units.findMany.mockResolvedValue([]);

      const app = await createApp();
      const res = await app.request(
        '/?propertyId=550e8400-e29b-41d4-a716-446655440000&from=2026-07-01&to=2026-07-31',
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });

    it('rejects invalid uuid for propertyId', async () => {
      const app = await createApp();
      const res = await app.request('/?propertyId=not-uuid&from=2026-07-01&to=2026-07-31');
      expect(res.status).toBe(400);
    });
  });

  describe('validation', () => {
    it('rejects when both unitId and propertyId are missing', async () => {
      const app = await createApp();
      const res = await app.request('/?from=2026-07-01&to=2026-07-31');
      expect(res.status).toBe(400);
    });

    it('rejects missing query params', async () => {
      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(400);
    });
  });
});
