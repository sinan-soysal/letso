export interface BookingPriceInput {
  pricePerNight: number;
  nights: number;
  cleaningFee: number;
  platformFeePct: number;
}

export interface BookingPrice {
  subtotal: number;
  cleaningFee: number;
  platformFee: number;
  total: number;
}

function roundToCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function calculateBookingPrice(input: BookingPriceInput): BookingPrice {
  const subtotal = input.pricePerNight * input.nights;
  const cleaningFee = input.cleaningFee;
  const platformFee = roundToCents((subtotal + cleaningFee) * (input.platformFeePct / 100));
  return { subtotal, cleaningFee, platformFee, total: subtotal + cleaningFee + platformFee };
}
