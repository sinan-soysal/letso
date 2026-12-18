'use client';

import Image from 'next/image';
import { Card } from '@/components/ui/card';
import { formatPrice } from '@/lib/format';

function formatTime(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${m} ${ampm}`;
}

interface BookingSummaryProps {
  unitName: string;
  unitPhotoUrl?: string;
  checkIn: string;
  checkOut: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  guestCount: number;
  nights: number;
  basePricePerNight: number;
  subtotal: number;
  cleaningFee: number;
  platformFee: number;
  total: number;
  currency: string;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function BookingSummary({
  unitName,
  unitPhotoUrl,
  checkIn,
  checkOut,
  checkInTime,
  checkOutTime,
  guestCount,
  nights,
  basePricePerNight,
  subtotal,
  cleaningFee,
  platformFee,
  total,
  currency,
}: BookingSummaryProps) {
  return (
    <Card>
      <h3 className="mb-4 text-lg font-semibold text-gray-900">Booking Summary</h3>

      {unitPhotoUrl && (
        <div className="relative mb-4 h-40 overflow-hidden rounded-lg">
          <Image fill src={unitPhotoUrl} alt={unitName} className="object-cover" sizes="100vw" />
        </div>
      )}

      <p className="mb-1 font-medium text-gray-900">{unitName}</p>

      <div className="mb-4 space-y-1 text-sm text-gray-600">
        <p>
          {formatDate(checkIn)}, {formatTime(checkInTime)} → {formatDate(checkOut)},{' '}
          {formatTime(checkOutTime)}
        </p>
        <p>
          {guestCount} guest{guestCount !== 1 ? 's' : ''} · {nights} night{nights !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="space-y-2 border-t border-gray-100 pt-4 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">
            {formatPrice(basePricePerNight, currency)} × {nights} night{nights !== 1 ? 's' : ''}
          </span>
          <span className="text-gray-900">{formatPrice(subtotal, currency)}</span>
        </div>
        {cleaningFee > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-600">Cleaning fee</span>
            <span className="text-gray-900">{formatPrice(cleaningFee, currency)}</span>
          </div>
        )}
        {platformFee > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-600">Service fee</span>
            <span className="text-gray-900">{formatPrice(platformFee, currency)}</span>
          </div>
        )}
      </div>

      <div className="mt-4 flex justify-between border-t border-gray-200 pt-4 font-semibold text-gray-900">
        <span>Total</span>
        <span>{formatPrice(total, currency)}</span>
      </div>
    </Card>
  );
}
