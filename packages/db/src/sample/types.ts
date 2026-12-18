import { type PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import type * as schema from '../schema/index.ts';

export type SampleDb = PostgresJsDatabase<typeof schema>;
export type SampleTx = Parameters<Parameters<SampleDb['transaction']>[0]>[0];
export type SampleExecutor = SampleDb | SampleTx;
