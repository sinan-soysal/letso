import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';

import * as schema from './schema/index.ts';
import { seedSample, SAMPLE_TENANT_SLUG } from './sample/index.ts';

async function main(): Promise<void> {
  const queryClient = postgres(process.env.DATABASE_URL!);
  const db = drizzle(queryClient, { schema });
  try {
    const { tenantId } = await seedSample(db, {
      today: new Date(),
      photoBaseUrl: process.env.SAMPLE_PHOTO_BASE_URL ?? '/sample',
      stripeAccountId: process.env.SAMPLE_STRIPE_ACCOUNT_ID,
    });
    console.log(`Seeded sample tenant "${SAMPLE_TENANT_SLUG}" (${tenantId})`);
  } finally {
    await queryClient.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
