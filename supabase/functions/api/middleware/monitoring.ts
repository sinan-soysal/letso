import { createMiddleware } from 'hono/factory';
import type { Context } from 'hono';
import { logger } from '../lib/logger.ts';

const redisConfigured = !!(
  Deno.env.get('UPSTASH_REDIS_URL') && Deno.env.get('UPSTASH_REDIS_TOKEN')
);

let redisWarningLogged = false;

export const monitoringMiddleware = createMiddleware(async (c, next) => {
  const requestId = crypto.randomUUID();
  c.set('requestId', requestId);
  c.res.headers.set('X-Request-Id', requestId);

  if (!redisConfigured && !redisWarningLogged) {
    redisWarningLogged = true;
    logger.warn('Redis not configured — rate limiting and booking locks are disabled', {
      requestId,
    });
  }

  const start = Date.now();

  try {
    await next();
  } catch (err) {
    const duration = Date.now() - start;
    logger.error('Unhandled request error', {
      requestId,
      method: c.req.method,
      path: c.req.path,
      status: 500,
      durationMs: duration,
      tenant: c.get('tenant')?.slug,
      error:
        err instanceof Error
          ? { message: err.message, name: err.name, stack: err.stack }
          : String(err),
    });
    throw err;
  }

  const duration = Date.now() - start;
  const status = c.res.status;

  if (status >= 500) {
    logger.error('Server error response', {
      requestId,
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs: duration,
      tenant: c.get('tenant')?.slug,
    });
  } else if (status >= 400) {
    logger.warn('Client error response', {
      requestId,
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs: duration,
      tenant: c.get('tenant')?.slug,
    });
  } else {
    logger.info('Request completed', {
      requestId,
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs: duration,
      tenant: c.get('tenant')?.slug,
    });
  }
});

export function onError(err: Error, c: Context) {
  const requestId = c.get('requestId') ?? crypto.randomUUID();
  logger.error('onError handler caught', {
    requestId,
    method: c.req.method,
    path: c.req.path,
    error: { message: err.message, name: err.name },
  });
  return c.json({ error: 'Internal server error', requestId }, 500, { 'X-Request-Id': requestId });
}
