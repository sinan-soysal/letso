import { describe, it, expect } from 'vitest';

describe('DB Schema exports', () => {
  it('exports all 10 table schemas', async () => {
    const schema = await import('../schema/index');
    expect(schema.tenants).toBeDefined();
    expect(schema.properties).toBeDefined();
    expect(schema.units).toBeDefined();
    expect(schema.bookings).toBeDefined();
    expect(schema.guests).toBeDefined();
    expect(schema.payments).toBeDefined();
    expect(schema.availability).toBeDefined();
    expect(schema.pricingRules).toBeDefined();
    expect(schema.icalFeeds).toBeDefined();
    expect(schema.reviews).toBeDefined();
  });

  it('each table is a valid Drizzle pgTable instance', async () => {
    const schema = await import('../schema/index');
    const tables = [
      'tenants',
      'properties',
      'units',
      'bookings',
      'guests',
      'payments',
      'availability',
      'pricingRules',
      'icalFeeds',
      'reviews',
    ] as const;
    for (const name of tables) {
      const table = schema[name];
      expect(table).toBeDefined();
      expect(typeof table.enableRLS).toBe('function');
    }
  });
});
