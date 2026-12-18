'use client';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RichTextRenderer } from '@/components/ui/rich-text-renderer';
import { formatPrice } from '@/lib/format';

interface BookingConfirmationProps {
  confirmationCode: string;
  bookingId: string;
  unitName: string;
  checkIn: string;
  checkOut: string;
  total: number;
  currency: string;
  propertyPageUrl: string;
  arrivalGuide?: Record<string, unknown> | null;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function BookingConfirmation({
  confirmationCode,
  bookingId,
  unitName,
  checkIn,
  checkOut,
  total,
  currency,
  propertyPageUrl,
  arrivalGuide,
}: BookingConfirmationProps) {
  const reviewUrl = `${propertyPageUrl}/review?bookingId=${bookingId}`;

  return (
    <div className="space-y-6">
      <div className="rounded-lg bg-green-50 p-6 text-center">
        <div className="mb-3 text-4xl">✓</div>
        <h2 className="text-2xl font-bold text-green-800">Booking Confirmed!</h2>
        <p className="mt-1 text-green-600">
          Your booking is confirmed. A confirmation email will be sent shortly.
        </p>
      </div>

      <Card>
        <div className="space-y-3">
          <div>
            <span className="text-sm text-gray-500">Confirmation code</span>
            <p className="text-xl font-bold text-gray-900">{confirmationCode}</p>
          </div>

          <div className="border-t border-gray-100 pt-3">
            <span className="text-sm text-gray-500">Unit</span>
            <p className="font-medium text-gray-900">{unitName}</p>
          </div>

          <div className="border-t border-gray-100 pt-3">
            <span className="text-sm text-gray-500">Check-in</span>
            <p className="font-medium text-gray-900">{formatDate(checkIn)}</p>
          </div>

          <div className="border-t border-gray-100 pt-3">
            <span className="text-sm text-gray-500">Check-out</span>
            <p className="font-medium text-gray-900">{formatDate(checkOut)}</p>
          </div>

          <div className="border-t border-gray-100 pt-3">
            <span className="text-sm text-gray-500">Total charged</span>
            <p className="font-medium text-gray-900">{formatPrice(total, currency)}</p>
          </div>
        </div>
      </Card>

      {arrivalGuide && (
        <Card>
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Arrival Guide</h3>
          <RichTextRenderer content={arrivalGuide} />
        </Card>
      )}

      <Card>
        <div className="text-center">
          <h3 className="mb-2 text-lg font-semibold text-gray-900">Enjoy your stay?</h3>
          <p className="mb-4 text-sm text-gray-500">
            After your stay, come back here to leave a review.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              window.location.href = reviewUrl;
            }}
          >
            Leave a Review
          </Button>
        </div>
      </Card>

      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          window.location.href = propertyPageUrl;
        }}
      >
        Back to property
      </Button>
    </div>
  );
}
