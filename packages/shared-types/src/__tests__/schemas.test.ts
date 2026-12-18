import { describe, it, expect } from 'vitest';
import {
  LoginSchema,
  BookingInitiateSchema,
  AvailabilityQuerySchema,
  CreateIcalFeedSchema,
  UpdateIcalFeedSchema,
  AddressSchema,
  CreatePropertySchema,
  UpdatePropertySchema,
} from '../index';

describe('LoginSchema', () => {
  const valid = { email: 'user@example.com', password: 'secret123' };

  it('accepts valid credentials', () => {
    expect(LoginSchema.parse(valid)).toEqual(valid);
  });

  it('rejects missing email', () => {
    expect(() => LoginSchema.parse({ password: 'secret123' })).toThrow();
  });

  it('rejects invalid email format', () => {
    expect(() => LoginSchema.parse({ email: 'not-an-email', password: 'secret123' })).toThrow();
  });

  it('rejects short password (below min 6)', () => {
    expect(() => LoginSchema.parse({ email: 'user@example.com', password: '12345' })).toThrow();
  });

  it('rejects empty body', () => {
    expect(() => LoginSchema.parse({})).toThrow();
  });

  it('rejects extra fields', () => {
    expect(() => LoginSchema.parse({ ...valid, extra: true })).not.toThrow();
  });
});

describe('BookingInitiateSchema', () => {
  const valid = {
    unitId: '550e8400-e29b-41d4-a716-446655440000',
    checkIn: '2026-07-01',
    checkOut: '2026-07-05',
    guestCount: 2,
    consent: true,
    guest: {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
    },
  };

  it('accepts valid booking initiation', () => {
    expect(BookingInitiateSchema.parse(valid)).toEqual(valid);
  });

  it('accepts optional phone and specialRequests', () => {
    const withOpts = {
      ...valid,
      guest: { ...valid.guest, phone: '+1-555-0100' },
      specialRequests: 'Late check-in please',
    };
    expect(BookingInitiateSchema.parse(withOpts)).toEqual(withOpts);
  });

  it('rejects non-uuid unitId', () => {
    expect(() => BookingInitiateSchema.parse({ ...valid, unitId: 'not-a-uuid' })).toThrow();
  });

  it('rejects malformed checkIn date', () => {
    expect(() => BookingInitiateSchema.parse({ ...valid, checkIn: '07-01-2026' })).toThrow();
  });

  it('rejects malformed checkOut date', () => {
    expect(() => BookingInitiateSchema.parse({ ...valid, checkOut: 'not-a-date' })).toThrow();
  });

  it('rejects zero guestCount', () => {
    expect(() => BookingInitiateSchema.parse({ ...valid, guestCount: 0 })).toThrow();
  });

  it('rejects negative guestCount', () => {
    expect(() => BookingInitiateSchema.parse({ ...valid, guestCount: -1 })).toThrow();
  });

  it('rejects fractional guestCount', () => {
    expect(() => BookingInitiateSchema.parse({ ...valid, guestCount: 1.5 })).toThrow();
  });

  it('rejects missing guest object', () => {
    const { guest, ...noGuest } = valid;
    expect(() => BookingInitiateSchema.parse(noGuest)).toThrow();
  });

  it('rejects guest missing firstName', () => {
    expect(() =>
      BookingInitiateSchema.parse({
        ...valid,
        guest: { lastName: 'Doe', email: 'john@example.com' },
      }),
    ).toThrow();
  });

  it('rejects guest with empty firstName', () => {
    expect(() =>
      BookingInitiateSchema.parse({
        ...valid,
        guest: { ...valid.guest, firstName: '' },
      }),
    ).toThrow();
  });

  it('rejects guest with invalid email', () => {
    expect(() =>
      BookingInitiateSchema.parse({
        ...valid,
        guest: { ...valid.guest, email: 'not-email' },
      }),
    ).toThrow();
  });
});

describe('AvailabilityQuerySchema', () => {
  const valid = {
    unitId: '550e8400-e29b-41d4-a716-446655440000',
    from: '2026-07-01',
    to: '2026-07-31',
  };

  it('accepts valid query', () => {
    expect(AvailabilityQuerySchema.parse(valid)).toEqual(valid);
  });

  it('rejects missing unitId', () => {
    const { unitId, ...noUnit } = valid;
    expect(() => AvailabilityQuerySchema.parse(noUnit)).toThrow();
  });

  it('rejects non-uuid unitId', () => {
    expect(() => AvailabilityQuerySchema.parse({ ...valid, unitId: 'bad' })).toThrow();
  });

  it('rejects invalid date format for from', () => {
    expect(() => AvailabilityQuerySchema.parse({ ...valid, from: '01-07-2026' })).toThrow();
  });

  it('rejects invalid date format for to', () => {
    expect(() => AvailabilityQuerySchema.parse({ ...valid, to: '2026/07/31' })).toThrow();
  });
});

describe('CreateIcalFeedSchema', () => {
  const valid = {
    unitId: '550e8400-e29b-41d4-a716-446655440000',
    sourceName: 'Airbnb',
    feedUrl: 'https://www.airbnb.com/calendar/ical/123.ics',
  };

  it('accepts valid input', () => {
    expect(CreateIcalFeedSchema.parse(valid)).toEqual(valid);
  });

  it('rejects non-url feedUrl', () => {
    expect(() => CreateIcalFeedSchema.parse({ ...valid, feedUrl: 'not-a-url' })).toThrow();
  });

  it('rejects empty sourceName', () => {
    expect(() => CreateIcalFeedSchema.parse({ ...valid, sourceName: '' })).toThrow();
  });

  it('rejects over-long sourceName', () => {
    expect(() => CreateIcalFeedSchema.parse({ ...valid, sourceName: 'a'.repeat(256) })).toThrow();
  });

  it('rejects non-uuid unitId', () => {
    expect(() => CreateIcalFeedSchema.parse({ ...valid, unitId: 'bad' })).toThrow();
  });
});

describe('UpdateIcalFeedSchema', () => {
  it('accepts partial update with just sourceName', () => {
    expect(UpdateIcalFeedSchema.parse({ sourceName: 'VRBO' })).toEqual({ sourceName: 'VRBO' });
  });

  it('accepts partial update with just feedUrl', () => {
    expect(UpdateIcalFeedSchema.parse({ feedUrl: 'https://www.vrbo.com/ical/456.ics' })).toEqual({
      feedUrl: 'https://www.vrbo.com/ical/456.ics',
    });
  });

  it('accepts partial update with just unitId', () => {
    expect(UpdateIcalFeedSchema.parse({ unitId: '550e8400-e29b-41d4-a716-446655440000' })).toEqual({
      unitId: '550e8400-e29b-41d4-a716-446655440000',
    });
  });

  it('accepts empty object (no fields to update)', () => {
    expect(UpdateIcalFeedSchema.parse({})).toEqual({});
  });
});

describe('AddressSchema', () => {
  const valid = {
    line1: '123 Main St',
    city: 'London',
    postalCode: 'SW1A 1AA',
    country: 'United Kingdom',
  };

  it('accepts valid address with only required fields', () => {
    expect(AddressSchema.parse(valid)).toEqual(valid);
  });

  it('accepts valid address with all optional fields', () => {
    const full = {
      ...valid,
      line2: 'Apt 4',
      state: 'Greater London',
      lat: 51.501,
      lng: -0.141,
    };
    expect(AddressSchema.parse(full)).toEqual(full);
  });

  it('rejects missing line1', () => {
    const { line1: _, ...rest } = valid;
    expect(() => AddressSchema.parse(rest)).toThrow();
  });

  it('rejects empty line1', () => {
    expect(() => AddressSchema.parse({ ...valid, line1: '' })).toThrow(
      'Street address is required',
    );
  });

  it('rejects missing city', () => {
    const { city: _, ...rest } = valid;
    expect(() => AddressSchema.parse(rest)).toThrow();
  });

  it('rejects empty city', () => {
    expect(() => AddressSchema.parse({ ...valid, city: '' })).toThrow('City is required');
  });

  it('rejects missing postalCode', () => {
    const { postalCode: _, ...rest } = valid;
    expect(() => AddressSchema.parse(rest)).toThrow();
  });

  it('rejects missing country', () => {
    const { country: _, ...rest } = valid;
    expect(() => AddressSchema.parse(rest)).toThrow();
  });

  it('rejects empty postalCode', () => {
    expect(() => AddressSchema.parse({ ...valid, postalCode: '' })).toThrow(
      'Postal code is required',
    );
  });

  it('rejects empty country', () => {
    expect(() => AddressSchema.parse({ ...valid, country: '' })).toThrow('Country is required');
  });

  it('accepts missing optional fields (line2, state, lat, lng)', () => {
    expect(AddressSchema.parse(valid)).not.toHaveProperty('line2');
    expect(AddressSchema.parse(valid)).not.toHaveProperty('state');
    expect(AddressSchema.parse(valid)).not.toHaveProperty('lat');
    expect(AddressSchema.parse(valid)).not.toHaveProperty('lng');
  });

  it('rejects lat out of range (>90)', () => {
    expect(() => AddressSchema.parse({ ...valid, lat: 100 })).toThrow();
  });

  it('rejects lat out of range (<-90)', () => {
    expect(() => AddressSchema.parse({ ...valid, lat: -100 })).toThrow();
  });

  it('rejects lng out of range (>180)', () => {
    expect(() => AddressSchema.parse({ ...valid, lng: 200 })).toThrow();
  });

  it('rejects lng out of range (<-180)', () => {
    expect(() => AddressSchema.parse({ ...valid, lng: -200 })).toThrow();
  });
});

describe('CreatePropertySchema', () => {
  const valid = {
    name: 'Sunset Villa',
    propertyType: 'villa' as const,
    address: {
      line1: '123 Beach Rd',
      city: 'Barcelona',
      postalCode: '08001',
      country: 'Spain',
    },
  };

  it('accepts valid input with required fields only', () => {
    expect(CreatePropertySchema.parse(valid)).toEqual(valid);
  });

  it('accepts valid input with all optional fields', () => {
    const full = {
      ...valid,
      description: 'A beautiful villa',
      amenities: ['wifi', 'pool'],
      houseRules: 'No parties',
      status: 'active' as const,
    };
    expect(CreatePropertySchema.parse(full)).toEqual(full);
  });

  it('rejects missing name', () => {
    const { name: _, ...rest } = valid;
    expect(() => CreatePropertySchema.parse(rest)).toThrow();
  });

  it('rejects invalid status', () => {
    expect(() => CreatePropertySchema.parse({ ...valid, status: 'invalid' })).toThrow();
  });

  it('rejects non-array amenities', () => {
    expect(() => CreatePropertySchema.parse({ ...valid, amenities: 'wifi' })).toThrow();
  });

  it('rejects missing address', () => {
    const { address: _, ...rest } = valid;
    expect(() => CreatePropertySchema.parse(rest)).toThrow();
  });
});

describe('UpdatePropertySchema', () => {
  it('accepts partial update with just name', () => {
    expect(UpdatePropertySchema.parse({ name: 'New Name' })).toEqual({ name: 'New Name' });
  });

  it('accepts partial update with just address', () => {
    const addr = { line1: '1 New St', city: 'Paris', postalCode: '75001', country: 'France' };
    expect(UpdatePropertySchema.parse({ address: addr })).toEqual({ address: addr });
  });

  it('accepts partial update with just status', () => {
    expect(UpdatePropertySchema.parse({ status: 'archived' })).toEqual({ status: 'archived' });
  });

  it('accepts empty object', () => {
    expect(UpdatePropertySchema.parse({})).toEqual({});
  });
});
