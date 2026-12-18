import { calculateBookingPrice } from '@repo/shared-types';

export const STRIPE_FEE_UK = { rate: 0.015, fixed: 0.2 };
export const STRIPE_FEE_EU = { rate: 0.025, fixed: 0.2 };

export interface FeeBreakdown {
  basePricePerNight: number;
  cleaningFee: number;
  subtotal: number;
  platformFee: number;
  guestPayment: number;
  stripeFeeUk: number;
  stripeFeeEu: number;
  tenantPayoutUk: number;
  tenantPayoutEu: number;
}

export function calculateFeeBreakdown(
  basePricePerNight: number,
  cleaningFee: number,
  platformFeePct: number,
): FeeBreakdown {
  const {
    subtotal,
    platformFee,
    total: guestPayment,
  } = calculateBookingPrice({
    pricePerNight: basePricePerNight,
    nights: 1,
    cleaningFee,
    platformFeePct,
  });
  const stripeFeeUk = guestPayment * STRIPE_FEE_UK.rate + STRIPE_FEE_UK.fixed;
  const stripeFeeEu = guestPayment * STRIPE_FEE_EU.rate + STRIPE_FEE_EU.fixed;
  const tenantPayoutUk = guestPayment - platformFee - stripeFeeUk;
  const tenantPayoutEu = guestPayment - platformFee - stripeFeeEu;

  return {
    basePricePerNight,
    cleaningFee,
    subtotal,
    platformFee,
    guestPayment,
    stripeFeeUk,
    stripeFeeEu,
    tenantPayoutUk,
    tenantPayoutEu,
  };
}
