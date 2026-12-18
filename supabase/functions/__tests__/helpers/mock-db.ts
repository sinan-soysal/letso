import { vi } from 'vitest';

export interface MockDbHandle {
  query: Record<
    string,
    { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> }
  >;
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  transaction: ReturnType<typeof vi.fn>;
  selectChain: Record<string, ReturnType<typeof vi.fn>>;
  /** Configure what db.insert().values().onConflictDoUpdate().returning() resolves to */
  setInsertReturning: (...values: unknown[][]) => void;
  /** Configure what db.insert().values().returning() resolves to (no conflict) */
  setInsertReturningSimple: (...values: unknown[][]) => void;
  /** Configure what tx.insert().values().returning() resolves to within a transaction */
  setTxInsertReturning: (...values: unknown[][]) => void;
  /** Configure what tx.update().set().where().returning() resolves to within a transaction */
  setTxUpdateReturning: (...values: unknown[][]) => void;
}

export function createMockDb(): MockDbHandle {
  let insertReturningValues: unknown[][] = [];
  let insertReturningIndex = 0;
  let txReturningValues: unknown[][] = [];
  let txReturningIndex = 0;
  let txUpdateReturningValues: unknown[][] = [];
  let txUpdateReturningIndex = 0;

  function makeReturning() {
    return vi.fn(() => {
      const idx = insertReturningIndex++;
      return Promise.resolve(insertReturningValues[idx] ?? []);
    });
  }

  function makeInsertChain() {
    const c: Record<string, any> = {};
    c.select = vi.fn(() => c);
    c.from = vi.fn(() => c);
    c.where = vi.fn(() => c);
    c.innerJoin = vi.fn(() => c);
    c.leftJoin = vi.fn(() => c);
    c.orderBy = vi.fn(() => c);
    c.groupBy = vi.fn(() => c);
    c.limit = vi.fn(() => c);
    c.values = vi.fn(() => c);
    c.set = vi.fn(() => c);
    c.onConflictDoNothing = vi.fn(() => c);
    c.onConflictDoUpdate = vi.fn(() => c);
    c.returning = makeReturning();
    c.catch = vi.fn(() => c);
    return c;
  }

  const selectChain = makeInsertChain();

  const query: Record<string, any> = {};
  for (const q of [
    'tenants',
    'properties',
    'units',
    'bookings',
    'guests',
    'availability',
    'payments',
    'pricingRules',
    'icalFeeds',
    'reviews',
    'consentLogs',
  ]) {
    query[q] = { findMany: vi.fn(), findFirst: vi.fn() };
  }

  function insertChain() {
    const c = makeInsertChain();
    c.returning = makeReturning();
    return c;
  }

  const insertMock = vi.fn(() => insertChain());

  return {
    query,
    select: vi.fn(() => selectChain),
    insert: insertMock,
    update: vi.fn(() => makeInsertChain()),
    delete: vi.fn(() => makeInsertChain()),
    transaction: vi.fn((cb: (tx: any) => Promise<void>) => {
      const txObj: Record<string, any> = {};
      txObj.select = vi.fn(() => txObj);
      txObj.from = vi.fn(() => txObj);
      txObj.where = vi.fn(() => txObj);
      txObj.insert = vi.fn(() => {
        const c = makeInsertChain();
        c.returning = vi.fn(() => {
          const idx = txReturningIndex++;
          return Promise.resolve(txReturningValues[idx] ?? []);
        });
        return c;
      });
      txObj.update = vi.fn(() => txObj);
      txObj.delete = vi.fn(() => txObj);
      txObj.values = vi.fn(() => txObj);
      txObj.set = vi.fn(() => txObj);
      txObj.onConflictDoUpdate = vi.fn(() => txObj);
      txObj.returning = vi.fn(() => {
        const idx = txUpdateReturningIndex++;
        return Promise.resolve(txUpdateReturningValues[idx] ?? []);
      });
      return cb(txObj);
    }),
    selectChain,
    setInsertReturning(...values: unknown[][]) {
      insertReturningValues = values;
      insertReturningIndex = 0;
    },
    setInsertReturningSimple(...values: unknown[][]) {
      insertReturningValues = values;
      insertReturningIndex = 0;
    },
    setTxInsertReturning(...values: unknown[][]) {
      txReturningValues = values;
      txReturningIndex = 0;
    },
    setTxUpdateReturning(...values: unknown[][]) {
      txUpdateReturningValues = values;
      txUpdateReturningIndex = 0;
    },
  };
}

export interface SupabaseMock {
  auth: {
    getUser: ReturnType<typeof vi.fn>;
    signInWithPassword: ReturnType<typeof vi.fn>;
    refreshSession: ReturnType<typeof vi.fn>;
    signOut: ReturnType<typeof vi.fn>;
  };
  storage: { from: ReturnType<typeof vi.fn> };
}

export function createMockSupabase(): SupabaseMock {
  return {
    auth: {
      getUser: vi.fn(),
      signInWithPassword: vi.fn(),
      refreshSession: vi.fn(),
      signOut: vi.fn(),
    },
    storage: {
      from: vi.fn(() => ({
        download: vi.fn(),
        upload: vi.fn(),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: '' } })),
      })),
    },
  };
}

export interface RedisMock {
  get: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  del: ReturnType<typeof vi.fn>;
  eval: ReturnType<typeof vi.fn>;
  _clear: () => void;
}

export function createMockRedis(): RedisMock {
  const cache = new Map<string, string>();
  return {
    get: vi.fn(async (key: string) => cache.get(key) ?? null),
    set: vi.fn(async (key: string, value: string, opts?: { nx?: boolean; ex?: number }) => {
      if (opts?.nx) {
        if (cache.has(key)) return null;
        cache.set(key, value);
        return 'OK';
      }
      cache.set(key, value);
      return 'OK';
    }),
    del: vi.fn(async (key: string) => (cache.delete(key) ? 1 : 0)),
    eval: vi.fn(async (_script: string, _keys: string[], args: string[]) => {
      const windowSeconds = parseInt(args[1] ?? '60', 10) / 1000;
      return [1, 1, Math.ceil(windowSeconds)];
    }),
    _clear: () => cache.clear(),
  };
}

export interface StripeMock {
  paymentIntents: { create: ReturnType<typeof vi.fn>; search: ReturnType<typeof vi.fn> };
  accounts: { create: ReturnType<typeof vi.fn>; retrieve: ReturnType<typeof vi.fn> };
  accountLinks: { create: ReturnType<typeof vi.fn> };
  refunds: { create: ReturnType<typeof vi.fn> };
  webhooks: {
    constructEvent: ReturnType<typeof vi.fn>;
    constructEventAsync: ReturnType<typeof vi.fn>;
  };
  createFetchHttpClient: ReturnType<typeof vi.fn>;
}

export function createMockStripe(): StripeMock {
  return {
    paymentIntents: { create: vi.fn(), search: vi.fn() },
    accounts: { create: vi.fn(), retrieve: vi.fn() },
    accountLinks: { create: vi.fn() },
    refunds: { create: vi.fn() },
    webhooks: { constructEvent: vi.fn(), constructEventAsync: vi.fn() },
    createFetchHttpClient: vi.fn(() => ({})),
  };
}

export function makeTenant(overrides?: Record<string, unknown>): any {
  return {
    id: 'tenant-1',
    slug: 'seaside',
    customDomain: null,
    name: 'Seaside Rentals',
    branding: {},
    stripeAccountId: 'acct_mock',
    platformFeePct: '10',
    settings: { currency: 'EUR', timezone: 'Europe/Madrid' },
    status: 'active',
    createdAt: new Date(),
    ...overrides,
  };
}
