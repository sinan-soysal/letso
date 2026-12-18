'use client';

import Image from 'next/image';
import { Card } from '@/components/ui/card';
import { formatPrice } from '@/lib/format';

interface PropertyPhoto {
  path: string;
  url: string;
}

interface PropertyCardData {
  id: string;
  name: string;
  description: string | null;
  address: Record<string, string>;
  photo: PropertyPhoto | null;
  minPrice: number | null;
  maxPrice: number | null;
  averageRating: number | null;
  totalReviews: number;
  unitCount: number;
}

interface PropertyCardProps {
  property: PropertyCardData;
  currency: string;
  onClick: (propertyId: string) => void;
}

export function PropertyCard({ property, currency, onClick }: PropertyCardProps) {
  const address = property.address as Record<string, string>;

  return (
    <Card
      className="flex cursor-pointer flex-col transition-shadow hover:shadow-md sm:flex-row"
      onClick={() => onClick(property.id)}
    >
      {property.photo ? (
        <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-t-lg sm:w-48 sm:rounded-l-lg sm:rounded-br-none sm:rounded-tr-none">
          <Image
            fill
            src={property.photo.url}
            alt={property.name}
            className="object-cover"
            sizes="(max-width: 640px) 100vw, 192px"
          />
        </div>
      ) : (
        <div className="flex aspect-video w-full shrink-0 items-center justify-center rounded-t-lg bg-gray-100 sm:w-48 sm:rounded-l-lg sm:rounded-br-none sm:rounded-tr-none">
          <svg
            className="h-8 w-8 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{property.name}</h3>
          {(address.city || address.country) && (
            <p className="mt-0.5 text-sm text-gray-500">
              {[address.city, address.state, address.country].filter(Boolean).join(', ')}
            </p>
          )}
          {property.description && (
            <p className="mt-2 line-clamp-2 text-sm text-gray-600">{property.description}</p>
          )}
        </div>

        <div className="mt-3 flex items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              {property.averageRating ? (
                <span className="flex items-center gap-1">
                  <span className="text-lg text-yellow-500">
                    {'★'.repeat(Math.round(property.averageRating))}
                    {'☆'.repeat(5 - Math.round(property.averageRating))}
                  </span>
                  {property.averageRating.toFixed(1)} ({property.totalReviews})
                </span>
              ) : (
                <span className="text-gray-400">
                  <span className="text-lg">{'☆'.repeat(5)}</span>
                  <br />
                  No reviews yet
                </span>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-500">
              {property.unitCount} unit{property.unitCount !== 1 ? 's' : ''} available
            </div>
            <div className="text-lg font-bold text-gray-900">
              {property.minPrice !== null && property.maxPrice !== null
                ? property.minPrice === property.maxPrice
                  ? formatPrice(property.minPrice, currency)
                  : `${formatPrice(property.minPrice, currency)} - ${formatPrice(property.maxPrice, currency)}`
                : 'Price not set'}
            </div>
            <div className="text-xs text-gray-500">/ night</div>
          </div>
        </div>
      </div>
    </Card>
  );
}
