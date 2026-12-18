import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockDb } from '../../../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

vi.mock('../../../lib/db.ts', () => ({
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

function makeSelectResolving(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    innerJoin: vi.fn(() => ch),
    leftJoin: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    orderBy: vi.fn(() => ch),
    groupBy: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

function makeUpdateResolving(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    set: vi.fn(() => ch),
    where: vi.fn(() => ch),
    returning: vi.fn(() => p),
    then: p.then.bind(p),
  };
  return ch;
}

function makeDeleteResolving() {
  const p = Promise.resolve({ success: true });
  const ch = {
    where: vi.fn(() => p),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminReviewsRouter } = await import('../../../routes/admin/reviews.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminReviewsRouter);
  return app;
}

describe('adminReviewsRouter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.select.mockReset();
    mocks.db.select.mockImplementation(() => mocks.db.selectChain);
    mocks.db.setInsertReturning();
    mocks.db.setTxInsertReturning();
  });

  describe('GET /', () => {
    it('lists reviews for the tenant', async () => {
      mocks.db.select.mockImplementation(() =>
        makeSelectResolving([
          {
            review: { id: 'r-1', overallRating: 5, comment: 'Great', publishedAt: new Date() },
            guestName: 'Jane Doe',
            unitName: 'Suite 101',
            propertyName: 'Sunset Villa',
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].guestName).toBe('Jane Doe');
    });
  });

  describe('GET /:id', () => {
    it('returns a single review detail', async () => {
      mocks.db.select.mockImplementation(() =>
        makeSelectResolving([
          {
            review: { id: 'r-1', overallRating: 5, comment: 'Great' },
            guestName: 'Jane Doe',
            guestEmail: 'jane@example.com',
            unitName: 'Suite 101',
            propertyName: 'Sunset Villa',
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/r-1');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.guestName).toBe('Jane Doe');
    });

    it('returns 404 for non-existent review', async () => {
      mocks.db.select.mockImplementation(() => makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /:id/reply', () => {
    it('saves a host reply', async () => {
      // First select to check existence
      mocks.db.select.mockImplementationOnce(() =>
        makeSelectResolving([{ id: 'r-1', tenantId: 'tenant-1' }]),
      );
      mocks.db.update.mockImplementationOnce(() =>
        makeUpdateResolving([
          {
            id: 'r-1',
            hostReply: 'Thank you!',
            hostRepliedAt: new Date(),
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/r-1/reply', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: 'Thank you!' }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.hostReply).toBe('Thank you!');
    });

    it('returns 404 when review not found', async () => {
      mocks.db.select.mockImplementationOnce(() => makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/r-1/reply', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: 'Thank you!' }),
      });
      expect(res.status).toBe(404);
    });

    it('returns 400 when reply body is empty', async () => {
      const app = await createApp();
      const res = await app.request('/r-1/reply', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: '' }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes a review', async () => {
      mocks.db.select.mockImplementationOnce(() =>
        makeSelectResolving([{ id: 'r-1', tenantId: 'tenant-1' }]),
      );
      mocks.db.delete.mockImplementationOnce(() => makeDeleteResolving());

      const app = await createApp();
      const res = await app.request('/r-1', { method: 'DELETE' });
      expect(res.status).toBe(200);
    });

    it('returns 404 when review not found', async () => {
      mocks.db.select.mockImplementationOnce(() => makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', { method: 'DELETE' });
      expect(res.status).toBe(404);
    });
  });
});
