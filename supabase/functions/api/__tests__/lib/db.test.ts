import { describe, expect, it, vi } from 'vitest';

const postgresMock = vi.fn(() => ({}));

vi.mock('postgres', () => ({ default: postgresMock }));
vi.mock('drizzle-orm/postgres-js', () => ({ drizzle: vi.fn(() => ({})) }));
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({})) }));

describe('db client', () => {
  it('keeps few connections per instance and releases idle ones', async () => {
    await import('../../lib/db.ts');

    expect(postgresMock).toHaveBeenCalledWith(
      'postgresql://postgres:postgres@localhost:54322/postgres',
      { prepare: false, max: 3, idle_timeout: 20 },
    );
  });
});
