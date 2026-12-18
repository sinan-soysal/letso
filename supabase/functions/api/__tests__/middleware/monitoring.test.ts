import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';

async function createApp() {
  const { monitoringMiddleware, onError } = await import('../../middleware/monitoring.ts');
  const app = new Hono();
  app.use('*', monitoringMiddleware);
  app.get('/ok', (c) => c.json({ ok: true }));
  app.get('/not-found', (c) => c.json({ error: 'nope' }, 404));
  app.get('/server-error', () => {
    throw new Error('boom');
  });
  app.onError(onError);
  return app;
}

describe('monitoringMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets X-Request-Id header on response', async () => {
    const app = await createApp();
    const res = await app.request('/ok');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
  });

  it('does not interfere with normal 2xx responses', async () => {
    const app = await createApp();
    const res = await app.request('/ok');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('does not interfere with 4xx responses', async () => {
    const app = await createApp();
    const res = await app.request('/not-found');
    expect(res.status).toBe(404);
  });

  it('catches unhandled errors and returns structured 500 with requestId', async () => {
    const app = await createApp();
    const res = await app.request('/server-error');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('Internal server error');
    expect(body.requestId).toBeTruthy();
    expect(res.headers.get('X-Request-Id')).toBe(body.requestId);
  });
});
