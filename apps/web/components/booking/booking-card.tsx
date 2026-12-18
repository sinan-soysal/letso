'use client';

import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format';

function formatTime(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${m} ${ampm}`;
}

interface Unit {
  id: string;
  basePricePerNight: string;
  cleaningFee: string;
  checkInTime: string | null;
  checkOutTime: string | null;
}

interface BookingCardProps {
  unit: Unit;
  startDate?: Date;
  endDate?: Date;
  currency: string;
  onBook: () => void;
}

function getNights(start?: Date, end?: Date): number {
  if (!start || !end) return 0;
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function BookingCard({ unit, startDate, endDate, currency, onBook }: BookingCardProps) {
  const nights = getNights(startDate, endDate);
  const hasDates = !!startDate && !!endDate;
  const total = hasDates
    ? Number(unit.basePricePerNight) * nights + Number(unit.cleaningFee)
    : null;

  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-lg font-semibold text-gray-900">Booking details</h3>

      <div className="mb-1 text-2xl font-bold text-gray-900">
        {formatPrice(unit.basePricePerNight, currency)}
        <span className="text-sm font-normal text-gray-500"> / night</span>
      </div>

      <div className="mb-3 text-xs text-gray-500">
        Check-in: {formatTime(unit.checkInTime)} · Check-out: {formatTime(unit.checkOutTime)}
      </div>

      {hasDates && (
        <div className="mt-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">
              {formatPrice(unit.basePricePerNight, currency)} × {nights} night
              {nights !== 1 ? 's' : ''}
            </span>
            <span className="text-gray-900">
              {formatPrice(Number(unit.basePricePerNight) * nights, currency)}
            </span>
          </div>
          {Number(unit.cleaningFee) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Cleaning fee</span>
              <span className="text-gray-900">{formatPrice(unit.cleaningFee, currency)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-gray-200 pt-2 font-semibold text-gray-900">
            <span>Total</span>
            <span>{formatPrice(total!, currency)}</span>
          </div>
        </div>
      )}

      {!hasDates && <p className="mb-3 text-sm text-gray-500">Select dates to see pricing</p>}

      <Button className="mt-4 w-full" disabled={!hasDates} onClick={onBook}>
        {hasDates ? 'Book Now' : 'Select dates to continue'}
      </Button>
    </div>
  );
}
