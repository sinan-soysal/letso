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

const BOOKING_ID = '550e8400-e29b-41d4-a716-446655440001';
const UNIT_ID = '550e8400-e29b-41d4-a716-446655440002';
const REVIEW_BODY = {
  bookingId: BOOKING_ID,
  email: 'guest@example.com',
  cleanlinessRating: 5,
  accuracyRating: 4,
  communicationRating: 5,
  overallRating: 5,
  comment: 'Amazing stay!',
};

const CONFIRMED_BOOKING = {
  id: BOOKING_ID,
  tenantId: 'tenant-1',
  unitId: UNIT_ID,
  guestId: 'guest-1',
  status: 'confirmed',
  guest: { email: 'guest@example.com' },
};

async function createApp() {
  const { reviewsRouter } = await import('../../routes/reviews.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', reviewsRouter);
  return app;
}

describe('POST /reviews', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.setInsertReturningSimple([
      {
        id: 'review-1',
        bookingId: BOOKING_ID,
        tenantId: 'tenant-1',
        unitId: UNIT_ID,
        cleanlinessRating: 5,
        accuracyRating: 4,
        communicationRating: 5,
        overallRating: 5,
        comment: 'Amazing stay!',
        hostReply: null,
        hostRepliedAt: null,
        publishedAt: new Date(),
        createdAt: new Date(),
      },
    ]);
  });

  it('returns 201 when review is submitted', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue(CONFIRMED_BOOKING);
    mocks.db.query.reviews.findFirst.mockResolvedValue(null);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(REVIEW_BODY),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.cleanlinessRating).toBe(5);
    expect(body.overallRating).toBe(5);
  });

  it('returns 404 when booking not found', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(REVIEW_BODY),
    });
    expect(res.status).toBe(404);
  });

  it('returns 422 when booking is not confirmed', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue({
      ...CONFIRMED_BOOKING,
      status: 'pending',
    });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(REVIEW_BODY),
    });
    expect(res.status).toBe(422);
  });

  it('returns 403 when email does not match booking', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue(CONFIRMED_BOOKING);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...REVIEW_BODY, email: 'wrong@example.com' }),
    });
    expect(res.status).toBe(403);
  });

  it('returns 409 when review already exists', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue(CONFIRMED_BOOKING);
    mocks.db.query.reviews.findFirst.mockResolvedValue({ id: 'existing-review' });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(REVIEW_BODY),
    });
    expect(res.status).toBe(409);
  });

  it('returns 400 when body is invalid', async () => {
    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'not-a-uuid' }),
    });
    expect(res.status).toBe(400);
  });
});

describe('GET /reviews', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns published reviews for a unit', async () => {
    mocks.db.query.reviews.findFirst.mockReset();
    mocks.db.select.mockImplementation(() => {
      const ch = {
        from: vi.fn(() => ch),
        where: vi.fn(() => ch),
        innerJoin: vi.fn(() => ch),
        leftJoin: vi.fn(() => ch),
        orderBy: vi.fn(() => ch),
        groupBy: vi.fn(() => ch),
        limit: vi.fn(() => ch),
        then: Promise.resolve([
          {
            review: { id: 'r-1', overallRating: 5, comment: 'Great', publishedAt: new Date() },
            guestName: 'Jane Doe',
          },
        ]).then.bind(
          Promise.resolve([
            {
              review: { id: 'r-1', overallRating: 5, comment: 'Great', publishedAt: new Date() },
              guestName: 'Jane Doe',
            },
          ]),
        ),
      };
      return ch;
    });

    const app = await createApp();
    const res = await app.request('/?unitId=' + UNIT_ID);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveLength(1);
    expect(body[0].guestName).toBe('Jane Doe');
  });

  it('returns empty array when no reviews', async () => {
    mocks.db.select.mockImplementation(() => {
      const ch = {
        from: vi.fn(() => ch),
        where: vi.fn(() => ch),
        innerJoin: vi.fn(() => ch),
        leftJoin: vi.fn(() => ch),
        orderBy: vi.fn(() => ch),
        groupBy: vi.fn(() => ch),
        limit: vi.fn(() => ch),
        then: Promise.resolve([]).then.bind(Promise.resolve([])),
      };
      return ch;
    });
    mocks.db.query.units.findMany.mockResolvedValue([{ id: UNIT_ID }]);

    const app = await createApp();
    const res = await app.request('/?propertyId=prop-1');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it('returns 400 without unitId or propertyId', async () => {
    const app = await createApp();
    const res = await app.request('/');
    expect(res.status).toBe(400);
  });
});

describe('GET /reviews/property/:propertyId/stats', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns stats for a property', async () => {
    mocks.db.query.units.findMany.mockResolvedValue([{ id: UNIT_ID }]);
    mocks.db.select.mockImplementation(() => {
      const ch = {
        from: vi.fn(() => ch),
        where: vi.fn(() => ch),
        innerJoin: vi.fn(() => ch),
        leftJoin: vi.fn(() => ch),
        orderBy: vi.fn(() => ch),
        groupBy: vi.fn(() => ch),
        limit: vi.fn(() => ch),
        then: Promise.resolve([
          {
            averageRating: '4.5',
            totalReviews: 10,
            averageCleanliness: '4.7',
            averageAccuracy: '4.3',
            averageCommunication: '4.8',
          },
        ]).then.bind(
          Promise.resolve([
            {
              averageRating: '4.5',
              totalReviews: 10,
              averageCleanliness: '4.7',
              averageAccuracy: '4.3',
              averageCommunication: '4.8',
            },
          ]),
        ),
      };
      return ch;
    });

    const app = await createApp();
    const res = await app.request('/property/prop-1/stats');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.averageRating).toBe(4.5);
    expect(body.totalReviews).toBe(10);
  });

  it('returns zeros when no units', async () => {
    mocks.db.query.units.findMany.mockResolvedValue([]);

    const app = await createApp();
    const res = await app.request('/property/prop-1/stats');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.averageRating).toBeNull();
    expect(body.totalReviews).toBe(0);
  });
});
