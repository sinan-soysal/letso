import { Hono } from 'hono';
import { db } from '../lib/db.ts';
import { redis } from '../lib/redis.ts';
import { sql } from 'drizzle-orm';

export const healthRouter = new Hono();

healthRouter.get('/', async (c) => {
  let dbOk = false;
  let redisOk = false;

  try {
    await db.execute(sql`SELECT 1`);
    dbOk = true;
  } catch {
    // DB unreachable
  }

  try {
    const result = await redis.eval('return 1', [], []);
    redisOk = result === 1;
  } catch {
    // Redis unreachable or noop
  }

  const status = dbOk ? 'ok' : 'degraded';

  return c.json({
    status,
    db: dbOk ? 'ok' : 'error',
    redis: redisOk ? 'ok' : 'unavailable',
    timestamp: new Date().toISOString(),
  });
});
