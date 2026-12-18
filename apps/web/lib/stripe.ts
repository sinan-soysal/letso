import { loadStripe, type Stripe, type StripePaymentElementOptions } from '@stripe/stripe-js';

let stripePromise: Promise<Stripe | null>;

export function getStripe(): Promise<Stripe | null> {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) {
    throw new Error('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set');
  }
  if (!stripePromise) {
    stripePromise = loadStripe(key);
  }
  return stripePromise;
}

interface PaymentElementOptions extends Omit<StripePaymentElementOptions, 'wallets'> {
  wallets: StripePaymentElementOptions['wallets'] & { link: 'auto' | 'never' };
}

export const paymentElementOptions: PaymentElementOptions = {
  wallets: { link: 'never' },
};
