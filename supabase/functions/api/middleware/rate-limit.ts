import { createMiddleware } from 'hono/factory';
import { redis } from '../lib/redis.ts';

const SLIDING_WINDOW_SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local max = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)

if count >= max then
  local ttl = redis.call('TTL', key)
  if ttl < 0 then ttl = math.floor(window / 1000) end
  return {0, count, ttl}
end

redis.call('ZADD', key, now, member)
redis.call('EXPIRE', key, math.ceil(window / 1000))
return {1, count + 1, math.ceil(window / 1000)}
`;

export function rateLimit(
  maxRequests: number,
  windowSeconds: number,
  prefix = 'default',
  methods: string[] = ['POST'],
) {
  return createMiddleware(async (c, next) => {
    if (!methods.includes(c.req.method)) {
      await next();
      return;
    }

    const ip = c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip') ?? 'unknown';
    const key = `ratelimit:${prefix}:${ip}`;
    const now = Date.now();
    const member = `${now}:${crypto.randomUUID()}`;

    const raw = await redis.eval(
      SLIDING_WINDOW_SCRIPT,
      [key],
      [String(now), String(windowSeconds * 1000), String(maxRequests), member],
    );

    if (!raw || !Array.isArray(raw) || raw.length < 3) {
      await next();
      return;
    }

    const [allowed, used, ttlSeconds] = raw as [number, number, number];

    if (!allowed) {
      return c.json({ error: 'Too many requests. Try again later.' }, 429, {
        'Retry-After': String(ttlSeconds),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.ceil(Date.now() / 1000) + ttlSeconds),
      });
    }

    await next();

    c.res.headers.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - used)));
    c.res.headers.set('X-RateLimit-Reset', String(Math.ceil(Date.now() / 1000) + ttlSeconds));
  });
}
