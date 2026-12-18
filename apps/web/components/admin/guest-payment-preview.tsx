'use client';

import { calculateFeeBreakdown } from '@/lib/fee-calculation';
import { formatPrice } from '@/lib/format';

interface GuestPaymentPreviewProps {
  basePricePerNight: number;
  cleaningFee: number;
  platformFeePct: number;
  currency: string;
}

export function GuestPaymentPreview({
  basePricePerNight,
  cleaningFee,
  platformFeePct,
  currency,
}: GuestPaymentPreviewProps) {
  if (!basePricePerNight || basePricePerNight <= 0) {
    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
        <p className="text-sm text-gray-500">
          Enter a price to see the payment breakdown
        </p>
      </div>
    );
  }

  const fees = calculateFeeBreakdown(basePricePerNight, cleaningFee, platformFeePct);

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
      <h4 className="mb-3 text-sm font-semibold text-blue-900">Guest Payment Preview</h4>

      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">Nightly rate</span>
          <span className="text-gray-900">{formatPrice(fees.basePricePerNight, currency)}</span>
        </div>
        {fees.cleaningFee > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-600">Cleaning fee</span>
            <span className="text-gray-900">{formatPrice(fees.cleaningFee, currency)}</span>
          </div>
        )}
        {fees.platformFee > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-600">Service fee ({platformFeePct}%)</span>
            <span className="text-gray-900">{formatPrice(fees.platformFee, currency)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-blue-200 pt-1.5 font-semibold">
          <span className="text-blue-900">Guest pays per night</span>
          <span className="text-blue-900">{formatPrice(fees.guestPayment, currency)}</span>
        </div>
      </div>

      <div className="my-2 border-t border-blue-200" />

      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">Stripe fee (UK 1.5%+20p)</span>
          <span className="text-gray-900">{formatPrice(fees.stripeFeeUk, currency)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Stripe fee (EU 2.5%+20p)</span>
          <span className="text-gray-900">{formatPrice(fees.stripeFeeEu, currency)}</span>
        </div>
      </div>

      <div className="my-2 border-t border-blue-200" />

      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between font-semibold">
          <span className="text-blue-900">You receive (UK card)</span>
          <span className="text-blue-900">{formatPrice(fees.tenantPayoutUk, currency)}</span>
        </div>
        <div className="flex justify-between font-semibold">
          <span className="text-blue-900">You receive (EU card)</span>
          <span className="text-blue-900">{formatPrice(fees.tenantPayoutEu, currency)}</span>
        </div>
      </div>

      <p className="mt-2 text-xs text-blue-700">
        Stripe fees are estimates based on card type. Actual fees may vary.
      </p>
    </div>
  );
}
