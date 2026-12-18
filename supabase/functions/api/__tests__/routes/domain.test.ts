import { describe, it, expect, vi } from 'vitest';
import { Hono } from 'hono';
import { createMockDb } from '../../../__tests__/helpers/mock-db.ts';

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
  const { domainRouter } = await import('../../routes/domain.ts');
  const app = new Hono();
  app.route('/', domainRouter);
  return app;
}

describe('GET /lookup', () => {
  it('returns tenant slug for matching customDomain', async () => {
    mocks.db.select.mockReturnValue({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: vi.fn(() => Promise.resolve([{ slug: 'seaside' }])),
        })),
      })),
    });

    const app = await createApp();
    const res = await app.request('/lookup?host=bookings.example.com');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.slug).toBe('seaside');
  });

  it('returns null slug when no tenant matches', async () => {
    mocks.db.select.mockReturnValue({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: vi.fn(() => Promise.resolve([])),
        })),
      })),
    });

    const app = await createApp();
    const res = await app.request('/lookup?host=unknown.example.com');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.slug).toBeNull();
  });

  it('rejects missing host query param', async () => {
    const app = await createApp();
    const res = await app.request('/lookup');
    expect(res.status).toBe(400);
  });
});
