import { createClient } from '@supabase/supabase-js';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@repo/db/schema';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

export const supabase = createClient(supabaseUrl, supabaseKey);

const queryClient = postgres(Deno.env.get('DATABASE_URL')!, {
  prepare: false,
  max: 3,
  idle_timeout: 20,
});
export const db = drizzle(queryClient, { schema });
