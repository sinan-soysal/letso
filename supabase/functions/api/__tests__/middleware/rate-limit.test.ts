import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';

const { mockEval, clearMockEval } = vi.hoisted(() => {
  const state = new Map<string, number[]>();
  const fn = vi.fn(
    async (_script: string, keys: string[], args: string[]): Promise<[number, number, number]> => {
      const key = keys[0];
      const now = Number(args[0]);
      const windowMs = Number(args[1]);
      const maxRequests = Number(args[2]);
      let entries = state.get(key) ?? [];
      entries = entries.filter((t) => t > now - windowMs);
      if (entries.length >= maxRequests) {
        return [0, entries.length, Math.ceil(windowMs / 1000)];
      }
      entries.push(now);
      state.set(key, entries);
      return [1, entries.length, Math.ceil(windowMs / 1000)];
    },
  );
  return {
    mockEval: fn,
    clearMockEval: () => state.clear(),
  };
});

vi.mock('../../lib/redis.ts', () => ({
  redis: { eval: mockEval },
}));

async function createApp(limit = 5, windowSec = 60) {
  const { rateLimit } = await import('../../middleware/rate-limit.ts');
  const app = new Hono();
  app.use('/limited', rateLimit(limit, windowSec, 'test'));
  app.post('/limited', (c) => c.json({ ok: true }));
  app.get('/limited', (c) => c.json({ ok: true }));
  return app;
}

describe('rateLimit middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearMockEval();
  });

  it('allows requests under the limit', async () => {
    const app = await createApp(5, 60);
    for (let i = 0; i < 5; i++) {
      const res = await app.request('/limited', { method: 'POST' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    }
  });

  it('rejects requests over the limit with 429', async () => {
    const app = await createApp(5, 60);
    for (let i = 0; i < 5; i++) {
      await app.request('/limited', { method: 'POST' });
    }
    const res = await app.request('/limited', { method: 'POST' });
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe('Too many requests. Try again later.');
  });

  it('sets X-RateLimit-Remaining and X-RateLimit-Reset headers on success', async () => {
    const app = await createApp(5, 60);
    const res = await app.request('/limited', { method: 'POST' });
    expect(res.headers.get('X-RateLimit-Remaining')).toBe('4');
    expect(res.headers.get('X-RateLimit-Reset')).toBeTruthy();
  });

  it('sets X-RateLimit-Remaining to 0 and Retry-After on 429', async () => {
    const app = await createApp(1, 60);
    await app.request('/limited', { method: 'POST' });
    const res = await app.request('/limited', { method: 'POST' });
    expect(res.status).toBe(429);
    expect(res.headers.get('X-RateLimit-Remaining')).toBe('0');
    expect(res.headers.get('Retry-After')).toBeTruthy();
    expect(res.headers.get('X-RateLimit-Reset')).toBeTruthy();
  });

  it('does not rate-limit GET requests by default', async () => {
    const app = await createApp(1, 60);
    await app.request('/limited', { method: 'POST' });
    const res = await app.request('/limited', { method: 'GET' });
    expect(res.status).toBe(200);
  });

  it('uses independent counters for different IPs', async () => {
    const app = await createApp(1, 60);
    const ip1 = await app.request('/limited', {
      method: 'POST',
      headers: { 'x-forwarded-for': '1.1.1.1' },
    });
    expect(ip1.status).toBe(200);

    const ip2 = await app.request('/limited', {
      method: 'POST',
      headers: { 'x-forwarded-for': '2.2.2.2' },
    });
    expect(ip2.status).toBe(200);

    const ip1again = await app.request('/limited', {
      method: 'POST',
      headers: { 'x-forwarded-for': '1.1.1.1' },
    });
    expect(ip1again.status).toBe(429);
  });
});
