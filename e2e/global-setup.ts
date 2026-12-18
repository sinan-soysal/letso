import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@repo/db/schema';
import { seedSample } from '@repo/db/sample';

import { ensureSampleAdmin } from './support/sample-admin.ts';
import { readStackEnv } from './support/stack.ts';

const HEALTH_URL = 'http://127.0.0.1:54321/functions/v1/api/health';

async function assertStackRunning(): Promise<void> {
  const res = await fetch(HEALTH_URL).catch(() => null);
  if (!res?.ok) throw new Error('Local stack is not running. Run `pnpm stack:up` first.');
}

export default async function globalSetup(): Promise<void> {
  await assertStackRunning();
  const env = readStackEnv();
  const client = postgres(env.DATABASE_URL);
  try {
    const { tenantId } = await seedSample(drizzle(client, { schema }), {
      today: new Date(),
      photoBaseUrl: '/sample',
      stripeAccountId: process.env.SAMPLE_STRIPE_ACCOUNT_ID,
    });
    await ensureSampleAdmin(env, tenantId);
  } finally {
    await client.end();
  }
}
