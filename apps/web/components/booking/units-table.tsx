'use client';

import { ImageSlider } from './image-slider';
import { ImageLightbox } from './image-lightbox';
import { Button } from '@/components/ui/button';
import { formatPrice, formatBathrooms } from '@/lib/format';
import { useState } from 'react';

interface UnitPhoto {
  path: string;
  url: string;
}

interface Unit {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  bedrooms: number;
  bathrooms: string;
  photos: UnitPhoto[];
  basePricePerNight: string;
  cleaningFee: string;
  minStayNights: number;
  maxStayNights: number | null;
  checkInTime: string | null;
  checkOutTime: string | null;
}

interface AvailabilityRecord {
  unitId: string;
  date: string;
  status: 'available' | 'blocked' | 'booked';
}

interface UnitsTableProps {
  units: Unit[];
  startDate?: Date;
  endDate?: Date;
  availability: Record<string, AvailabilityRecord[]>;
  currency: string;
  onBook: (unit: Unit) => void;
}

function isUnitAvailable(
  unitId: string,
  availability: Record<string, AvailabilityRecord[]>,
  endDate?: Date,
): boolean {
  const records = availability[unitId];
  if (!records) return true;
  if (!endDate) return records.every((r) => r.status === 'available');
  const y = endDate.getFullYear();
  const m = String(endDate.getMonth() + 1).padStart(2, '0');
  const d = String(endDate.getDate()).padStart(2, '0');
  const endStr = `${y}-${m}-${d}`;
  return records.filter((r) => r.date < endStr).every((r) => r.status === 'available');
}

function getNights(start?: Date, end?: Date): number {
  if (!start || !end) return 0;
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function UnitsTable({
  units,
  startDate,
  endDate,
  availability,
  currency,
  onBook,
}: UnitsTableProps) {
  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [lightboxUnit, setLightboxUnit] = useState<Unit | null>(null);

  const nights = getNights(startDate, endDate);

  return (
    <>
      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-gray-500">
              <th className="px-4 py-3 font-medium" />
              <th className="px-4 py-3 font-medium">Unit</th>
              <th className="hidden px-4 py-3 font-medium md:table-cell">Details</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {units.map((unit) => {
              const available =
                !startDate || !endDate || isUnitAvailable(unit.id, availability, endDate);
              const total =
                nights > 0
                  ? Number(unit.basePricePerNight) * nights + Number(unit.cleaningFee)
                  : null;

              return (
                <tr
                  key={unit.id}
                  className={`border-b last:border-0 ${!available ? 'opacity-50' : ''}`}
                >
                  <td className="w-24 px-4 py-3">
                    {unit.photos.length > 0 && (
                      <ImageSlider
                        photos={unit.photos}
                        alt={unit.name}
                        className="h-16 w-20 rounded-md"
                        onImageClick={(i) => {
                          setLightboxUnit(unit);
                          setLightboxIndex(i);
                        }}
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{unit.name}</div>
                    {unit.description && (
                      <div className="mt-0.5 line-clamp-2 text-gray-500">{unit.description}</div>
                    )}
                    {!available && (
                      <div className="mt-1 text-xs font-medium text-red-500">
                        Not available for selected dates
                      </div>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 text-gray-600 md:table-cell">
                    <div>
                      {unit.bedrooms} bed{unit.bedrooms !== 1 ? 's' : ''}
                    </div>
                    <div>{formatBathrooms(unit.bathrooms)} bath</div>
                    <div>Sleeps {unit.capacity}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="whitespace-nowrap font-semibold text-gray-900">
                      {formatPrice(unit.basePricePerNight, currency)}
                    </div>
                    <div className="text-xs text-gray-500">/ night</div>
                    {total !== null && (
                      <div className="mt-1 text-xs text-gray-500">
                        {formatPrice(total, currency)} total
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      disabled={!available || !startDate || !endDate}
                      onClick={() => onBook(unit)}
                    >
                      {available ? 'Book' : 'Unavailable'}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {units.length === 0 && (
          <div className="px-4 py-8 text-center text-gray-500">
            No units available at this time.
          </div>
        )}
      </div>

      {lightboxUnit && (
        <ImageLightbox
          open={lightboxIndex >= 0}
          photos={lightboxUnit.photos}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(-1)}
        />
      )}
    </>
  );
}
