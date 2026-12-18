import { Redis } from '@upstash/redis';

const url = Deno.env.get('UPSTASH_REDIS_URL');
const token = Deno.env.get('UPSTASH_REDIS_TOKEN');

const noop = {
  get: async () => null,
  set: async () => 'OK',
  del: async () => 0,
  eval: async () => undefined,
};

export const redis: Redis = url && token ? new Redis({ url, token }) : (noop as unknown as Redis);
