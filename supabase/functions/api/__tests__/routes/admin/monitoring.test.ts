import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';

const mockDbExecute = vi.fn();
const mockRedisInfo = vi.fn();
const mockRedisEval = vi.fn();

vi.mock('../../../lib/db.ts', () => ({
  supabase: {},
  db: { execute: mockDbExecute },
}));

vi.mock('../../../lib/redis.ts', () => ({
  redis: { info: mockRedisInfo, eval: mockRedisEval },
}));

vi.mock('../../../lib/logger.ts', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

function makeCountResult(n: string) {
  return [{ count: n }];
}
function makeSizeResult(bytes: string) {
  return [{ size: bytes }];
}
function makeRatioResult(r: string) {
  return [{ ratio: r }];
}

const mockTenant = {
  id: 'tenant-1',
  slug: 'seaside',
  name: 'Seaside Rentals',
  customDomain: null,
  stripeAccountId: 'acct_mock',
  platformFeePct: '10',
  settings: { currency: 'EUR', timezone: 'Europe/Madrid' },
  status: 'active',
  branding: {},
  createdAt: new Date().toISOString(),
};

describe('GET /admin/monitoring', () => {
  beforeEach(() => {
    mockDbExecute.mockReset();
    mockRedisInfo.mockReset();
    mockRedisEval.mockReset();
  });
  it('returns monitoring data with db ok and redis unavailable', async () => {
    mockDbExecute
      .mockResolvedValueOnce(makeCountResult('5'))
      .mockResolvedValueOnce(makeSizeResult('52428800'))
      .mockResolvedValueOnce(makeRatioResult('99.2'));
    mockRedisInfo.mockRejectedValue(new Error('Redis not configured'));

    const { adminMonitoringRouter } = await import('../../../routes/admin/monitoring.ts');

    const app = new Hono();
    app.use('*', async (c, next) => {
      c.set('tenant', mockTenant);
      await next();
    });
    app.route('/', adminMonitoringRouter);

    const res = await app.request('/');
    expect(res.status).toBe(200);

    const body: Record<string, unknown> = await res.json();
    expect(body.timestamp).toBeTruthy();
    expect(body.uptime).toEqual({ db: 'ok', redis: 'unavailable' });

    const db = body.database as Record<string, unknown>;
    expect(db.ok).toBe(true);
    expect(db.activeConnections).toBe(5);
    expect(db.sizeMb).toBe(50);
    expect(db.cacheHitRatio).toBe(99.2);

    const redis = body.redis as Record<string, unknown>;
    expect(redis.ok).toBe(false);
  });

  it('returns redis metrics when redis is available', async () => {
    mockDbExecute
      .mockResolvedValueOnce(makeCountResult('3'))
      .mockResolvedValueOnce(makeSizeResult('104857600'))
      .mockResolvedValueOnce(makeRatioResult('95.0'));
    mockRedisInfo.mockResolvedValue(
      'used_memory_human:2.5M\r\ntotal_commands_processed:15000\r\nconnected_clients:10\r\nkeyspace_hits:980\r\nkeyspace_misses:20\r\n',
    );
    mockRedisEval.mockResolvedValue(42);

    const { adminMonitoringRouter } = await import('../../../routes/admin/monitoring.ts');

    const app = new Hono();
    app.use('*', async (c, next) => {
      c.set('tenant', mockTenant);
      await next();
    });
    app.route('/', adminMonitoringRouter);

    const res = await app.request('/');
    expect(res.status).toBe(200);

    const body: Record<string, unknown> = await res.json();
    expect(body.uptime).toEqual({ db: 'ok', redis: 'ok' });

    const redis = body.redis as Record<string, unknown>;
    expect(redis.ok).toBe(true);
    expect(redis.memory).toBe('2.5M');
    expect(redis.totalCommands).toBe('15000');
    expect(redis.connectedClients).toBe('10');
    expect(redis.estimatedKeys).toBe(42);
    expect(redis.hitRate).toBe(98);
  });
});
