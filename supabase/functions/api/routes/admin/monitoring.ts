import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { redis } from '../../lib/redis.ts';
import { sql } from 'drizzle-orm';
import { logger } from '../../lib/logger.ts';

export const adminMonitoringRouter = new Hono();

adminMonitoringRouter.get('/', async (c) => {
  const tenant = c.get('tenant');

  // DB metrics
  let dbConnections: number | null = null;
  let dbSizeMb: number | null = null;
  let dbCacheHitRatio: number | null = null;
  let dbOk = false;
  try {
    const [connResult] = await db.execute<{ count: string }>(
      sql`SELECT count(*)::text FROM pg_stat_activity WHERE datname = current_database() AND state = 'active'`,
    );
    dbConnections = Number(connResult?.count ?? 0);

    const [sizeResult] = await db.execute<{ size: string }>(
      sql`SELECT pg_database_size(current_database())::text AS size`,
    );
    dbSizeMb = sizeResult ? Math.round(Number(sizeResult.size) / (1024 * 1024)) : null;

    const [hitResult] = await db.execute<{ ratio: string }>(
      sql`SELECT round(blks_hit::decimal / (blks_hit + blks_read) * 100, 1)::text AS ratio
          FROM pg_stat_database WHERE datname = current_database()`,
    );
    dbCacheHitRatio = hitResult ? Number(hitResult.ratio) : null;

    dbOk = true;
  } catch (err) {
    logger.error('Monitoring DB check failed', { error: String(err), tenant: tenant?.slug });
  }

  // Redis metrics
  let redisMemoryHuman: string | null = null;
  let redisTotalCommands: string | null = null;
  let redisConnectedClients: string | null = null;
  let redisKeys: number | null = null;
  let redisHitRate: number | null = null;
  let redisOk = false;
  try {
    const infoRaw = await redis.info();
    if (infoRaw && typeof infoRaw === 'string') {
      redisOk = true;
      const lines = infoRaw.split('\r\n');
      for (const line of lines) {
        if (line.startsWith('used_memory_human:')) redisMemoryHuman = line.split(':')[1];
        if (line.startsWith('total_commands_processed:')) redisTotalCommands = line.split(':')[1];
        if (line.startsWith('connected_clients:')) redisConnectedClients = line.split(':')[1];
        if (line.startsWith('keyspace_hits:')) {
          const hits = Number(line.split(':')[1]);
          const missesLine = lines.find((l) => l.startsWith('keyspace_misses:'));
          const misses = missesLine ? Number(missesLine.split(':')[1]) : 0;
          const total = hits + misses;
          redisHitRate = total > 0 ? Math.round((hits / total) * 100) : null;
        }
      }
    }
  } catch {
    // Redis not configured or unavailable
  }

  // Redis key count (rate-limit keys, tenant cache keys, etc.)
  if (redisOk) {
    try {
      const keyCount = await redis.eval('return #redis.call("keys", ARGV[1])', [], ['*']);
      redisKeys = Number(keyCount);
    } catch {
      // SCAN-based fallback not needed
    }
  }

  // Uptime from health check
  const uptime: Record<string, string> = {};
  uptime.db = dbOk ? 'ok' : 'error';
  uptime.redis = redisOk ? 'ok' : 'unavailable';

  return c.json({
    timestamp: new Date().toISOString(),
    uptime,
    database: {
      ok: dbOk,
      activeConnections: dbConnections,
      sizeMb: dbSizeMb,
      cacheHitRatio: dbCacheHitRatio,
    },
    redis: {
      ok: redisOk,
      memory: redisMemoryHuman,
      totalCommands: redisTotalCommands,
      connectedClients: redisConnectedClients,
      estimatedKeys: redisKeys,
      hitRate: redisHitRate,
    },
  });
});
