import { beforeAll } from 'vitest';

beforeAll(() => {
  // Polyfill Deno for Edge Functions running under vitest/Node.js
  const envStore: Record<string, string> = {
    STORAGE_URL: 'http://localhost:54321',
    SUPABASE_URL: 'http://kong:8000',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:54322/postgres',
    STRIPE_SECRET_KEY: 'sk_test_mock',
    STRIPE_WEBHOOK_SECRET: 'whsec_mock',
    UPSTASH_REDIS_URL: '',
    UPSTASH_REDIS_TOKEN: '',
    RESEND_API_KEY: '',
    RESEND_DOMAIN: 'localhost',
  };

  (globalThis as Record<string, unknown>).Deno = {
    env: {
      get: (key: string) => envStore[key] ?? null,
      set: (key: string, value: string) => {
        envStore[key] = value;
      },
      toObject: () => ({ ...envStore }),
    },
    serve: () => {},
    exit: () => {},
  };
});
