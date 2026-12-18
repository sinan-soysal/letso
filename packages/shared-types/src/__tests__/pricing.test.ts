import { describe, it, expect } from 'vitest';

import { calculateBookingPrice } from '../pricing.ts';

describe('calculateBookingPrice', () => {
  it('applies the platform fee to the nightly subtotal plus the cleaning fee', () => {
    expect(
      calculateBookingPrice({ pricePerNight: 200, nights: 4, cleaningFee: 75, platformFeePct: 10 }),
    ).toEqual({ subtotal: 800, cleaningFee: 75, platformFee: 87.5, total: 962.5 });
  });

  it('applies the platform fee to the subtotal alone when there is no cleaning fee', () => {
    expect(
      calculateBookingPrice({ pricePerNight: 200, nights: 4, cleaningFee: 0, platformFeePct: 10 }),
    ).toEqual({ subtotal: 800, cleaningFee: 0, platformFee: 80, total: 880 });
  });

  it('charges no platform fee at 0%', () => {
    expect(
      calculateBookingPrice({ pricePerNight: 200, nights: 4, cleaningFee: 75, platformFeePct: 0 }),
    ).toEqual({ subtotal: 800, cleaningFee: 75, platformFee: 0, total: 875 });
  });

  it('rounds the platform fee to whole cents', () => {
    const price = calculateBookingPrice({
      pricePerNight: 33.33,
      nights: 4,
      cleaningFee: 10,
      platformFeePct: 7.5,
    });
    expect(price.platformFee).toBe(10.75);
    expect(price.total).toBeCloseTo(154.07, 2);
  });
});
