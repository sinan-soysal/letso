'use client';

import { useState, useEffect } from 'react';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { getStripe, paymentElementOptions } from '@/lib/stripe';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface PaymentFormInnerProps {
  clientSecret: string;
  returnUrl: string;
  onSuccess: () => void;
  onError: (message: string) => void;
}

function PaymentFormInner({ clientSecret, returnUrl, onSuccess, onError }: PaymentFormInnerProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    setError('');

    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message ?? 'Validation failed');
      onError(submitError.message ?? 'Validation failed');
      setLoading(false);
      return;
    }

    const { error: confirmError } = await stripe.confirmPayment({
      elements,
      clientSecret,
      confirmParams: { return_url: returnUrl },
      redirect: 'if_required',
    });

    if (confirmError) {
      setError(confirmError.message ?? 'Payment failed');
      onError(confirmError.message ?? 'Payment failed');
      setLoading(false);
      return;
    }

    onSuccess();
    setLoading(false);
  }

  if (!stripe || !elements) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-6 rounded-lg border border-gray-200 p-4">
        <PaymentElement options={paymentElementOptions} />
      </div>

      <Button type="submit" loading={loading} className="w-full">
        Pay now
      </Button>
    </form>
  );
}

interface PaymentFormProps {
  clientSecret: string;
  bookingId: string;
  onSuccess: () => void;
  onError: (message: string) => void;
}

export function PaymentForm({ clientSecret, bookingId, onSuccess, onError }: PaymentFormProps) {
  const [stripePromise, setStripePromise] = useState<ReturnType<typeof getStripe>>();

  useEffect(() => {
    setStripePromise(getStripe());
  }, []);

  if (!stripePromise) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: 'stripe' } }}>
      <PaymentFormInner
        clientSecret={clientSecret}
        returnUrl={typeof window !== 'undefined' ? window.location.href : ''}
        onSuccess={onSuccess}
        onError={onError}
      />
    </Elements>
  );
}
