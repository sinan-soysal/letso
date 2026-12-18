import { describe, it, expect } from 'vitest';
import { calculateFeeBreakdown, STRIPE_FEE_UK, STRIPE_FEE_EU } from '../fee-calculation';

describe('calculateFeeBreakdown', () => {
  it('calculates correctly with 0% platform fee and no cleaning fee', () => {
    const result = calculateFeeBreakdown(100, 0, 0);
    expect(result.subtotal).toBe(100);
    expect(result.platformFee).toBe(0);
    expect(result.guestPayment).toBe(100);
    expect(result.stripeFeeUk).toBe(100 * 0.015 + 0.2); // 1.70
    expect(result.stripeFeeEu).toBe(100 * 0.025 + 0.2); // 2.70
    expect(result.tenantPayoutUk).toBe(100 - 0 - 1.7); // 98.30
    expect(result.tenantPayoutEu).toBe(100 - 0 - 2.7); // 97.30
  });

  it('charges the platform fee on the price plus the cleaning fee', () => {
    const result = calculateFeeBreakdown(100, 20, 10);
    expect(result.subtotal).toBe(100);
    expect(result.platformFee).toBe(12);
    expect(result.guestPayment).toBe(132);
    expect(result.stripeFeeUk).toBeCloseTo(2.18, 10);
    expect(result.stripeFeeEu).toBeCloseTo(3.5, 10);
    expect(result.tenantPayoutUk).toBeCloseTo(117.82, 10);
    expect(result.tenantPayoutEu).toBeCloseTo(116.5, 10);
  });

  it('charges the platform fee on the price alone when there is no cleaning fee', () => {
    const result = calculateFeeBreakdown(100, 0, 10);
    expect(result.platformFee).toBe(10);
    expect(result.guestPayment).toBe(110);
  });

  it('returns all zeros for £0 price', () => {
    const result = calculateFeeBreakdown(0, 0, 10);
    expect(result.subtotal).toBe(0);
    expect(result.platformFee).toBe(0);
    expect(result.guestPayment).toBe(0);
    expect(result.stripeFeeUk).toBe(0.2); // fixed fee only
    expect(result.stripeFeeEu).toBe(0.2);
    expect(result.tenantPayoutUk).toBe(-0.2);
    expect(result.tenantPayoutEu).toBe(-0.2);
  });

  it('EU rates are higher than UK rates for the same input', () => {
    const result = calculateFeeBreakdown(100, 0, 0);
    expect(result.stripeFeeEu).toBeGreaterThan(result.stripeFeeUk);
    expect(result.tenantPayoutEu).toBeLessThan(result.tenantPayoutUk);
  });

  it('handles negative price (caller validates, not utility)', () => {
    const result = calculateFeeBreakdown(-100, 0, 10);
    expect(result.guestPayment).toBeLessThan(0);
    expect(result.stripeFeeUk).toBeLessThan(0);
  });

  it('matches the Stripe fee constants', () => {
    expect(STRIPE_FEE_UK).toEqual({ rate: 0.015, fixed: 0.2 });
    expect(STRIPE_FEE_EU).toEqual({ rate: 0.025, fixed: 0.2 });
  });
});
