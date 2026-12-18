import { describe, it, expect, vi } from 'vitest';
import { Hono } from 'hono';

const mockDbExecute = vi.fn();
const mockRedisEval = vi.fn();

vi.mock('../../lib/db.ts', () => ({
  db: { execute: mockDbExecute },
}));

vi.mock('../../lib/redis.ts', () => ({
  redis: { eval: mockRedisEval },
}));

async function createApp() {
  const { healthRouter } = await import('../../routes/health.ts');
  const app = new Hono();
  app.route('/health', healthRouter);
  return app;
}

describe('GET /health', () => {
  it('returns ok when DB and Redis are reachable', async () => {
    mockDbExecute.mockResolvedValueOnce(undefined);
    mockRedisEval.mockResolvedValueOnce(1);
    const app = await createApp();
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      status: 'ok',
      db: 'ok',
      redis: 'ok',
      timestamp: expect.any(String),
    });
  });

  it('returns degraded when DB fails', async () => {
    mockDbExecute.mockRejectedValueOnce(new Error('DB connection refused'));
    mockRedisEval.mockResolvedValueOnce(1);
    const app = await createApp();
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('degraded');
    expect(body.db).toBe('error');
    expect(body.redis).toBe('ok');
  });

  it('handles both DB and Redis failures', async () => {
    mockDbExecute.mockRejectedValueOnce(new Error('DB down'));
    mockRedisEval.mockRejectedValueOnce(new Error('Redis down'));
    const app = await createApp();
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('degraded');
    expect(body.db).toBe('error');
    expect(body.redis).toBe('unavailable');
  });

  it('returns timestamp in ISO format', async () => {
    mockDbExecute.mockResolvedValueOnce(undefined);
    mockRedisEval.mockResolvedValueOnce(1);
    const app = await createApp();
    const res = await app.request('/health');
    const body = await res.json();
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });
});
