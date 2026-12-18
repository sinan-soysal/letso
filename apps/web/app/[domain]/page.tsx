'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { apiClient } from '@/lib/api-client';
import { getAvailability, type AvailabilityRecord } from '@/lib/api/availability';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { groupAmenitiesByCategory } from '@/lib/amenities';
import { formatPrice, formatBathrooms } from '@/lib/format';
import { ImageSlider } from '@/components/booking/image-slider';
import { ImageLightbox } from '@/components/booking/image-lightbox';
import { BookingCard } from '@/components/booking/booking-card';
import { UnitsTable } from '@/components/booking/units-table';
import { PropertyCard } from '@/components/booking/property-card';

const AddressMap = dynamic(
  () => import('@/components/address/address-map').then((m) => m.AddressMap),
  { ssr: false },
);

interface UnitPhoto {
  path: string;
  url: string;
}

interface PropertyPhoto {
  path: string;
  url: string;
}

interface Property {
  id: string;
  name: string;
  description: string | null;
  address: Record<string, string>;
  photo: PropertyPhoto | null;
  amenities: string[] | null;
  houseRules: string | null;
  averageRating: number | null;
  totalReviews: number;
  unitCount: number;
  minPrice: number | null;
  maxPrice: number | null;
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

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export default function PropertyPage() {
  const params = useParams();
  const router = useRouter();
  const domain = params.domain as string;

  const [properties, setProperties] = useState<Property[]>([]);
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [unitsLoading, setUnitsLoading] = useState(false);

  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [availability, setAvailability] = useState<Record<string, AvailabilityRecord[]>>({});
  const [checking, setChecking] = useState(false);
  const [disabledDates, setDisabledDates] = useState<Date[]>([]);

  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [lightboxPhotos, setLightboxPhotos] = useState<UnitPhoto[]>([]);

  // Initial load
  useEffect(() => {
    async function load() {
      try {
        const [props, brandData] = await Promise.all([
          apiClient<Property[]>(`/properties?tenant_slug=${encodeURIComponent(domain)}`, {
            auth: false,
          }),
          apiClient<{ branding: Record<string, string>; currency: string }>(
            `/branding?tenant_slug=${encodeURIComponent(domain)}`,
            {
              auth: false,
            },
          ),
        ]);
        setProperties(props);
        setCurrency(brandData.currency ?? 'USD');

        if (props.length === 1) {
          setSelectedPropertyId(props[0].id);
        }
      } catch {
        setError('Failed to load property');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [domain]);

  // Fetch units when a property is selected
  useEffect(() => {
    if (!selectedPropertyId) {
      setUnits([]);
      return;
    }
    async function loadUnits() {
      setUnitsLoading(true);
      try {
        const data = await apiClient<Unit[]>(
          `/units?propertyId=${selectedPropertyId}&tenant_slug=${encodeURIComponent(domain)}`,
          { auth: false },
        );
        setUnits(data);
        setAvailability({});
        setStartDate(undefined);
        setEndDate(undefined);
      } catch {
        setUnits([]);
      } finally {
        setUnitsLoading(false);
      }
    }
    loadUnits();
  }, [selectedPropertyId, domain]);

  // Pre-fetch availability for 6-month window to disable dates in the calendar.
  // A date is disabled only if it can't serve as start OR end:
  //   - blocked dates (ical/owner) → always disabled
  //   - booked dates → disabled only if today or if the PREVIOUS date is also fully
  //     unavailable (otherwise it can be a checkout — guest leaves morning, new guest
  //     arrives afternoon)
  useEffect(() => {
    if (!selectedPropertyId || units.length === 0) {
      setDisabledDates([]);
      return;
    }

    async function loadAllAvailability() {
      const today = new Date();
      const sixMonths = new Date(today);
      sixMonths.setMonth(sixMonths.getMonth() + 6);

      const from = formatDate(today);
      const to = formatDate(sixMonths);

      try {
        const data = await getAvailability({ propertyId: selectedPropertyId!, from, to });

        // Build date-level aggregates (same aggregation as original)
        const dateCounts: Record<string, { unitIds: Set<string>; unavailable: number }> = {};
        for (const r of data) {
          if (!dateCounts[r.date]) {
            dateCounts[r.date] = { unitIds: new Set(), unavailable: 0 };
          }
          dateCounts[r.date].unitIds.add(r.unitId);
          if (r.status !== 'available') {
            dateCounts[r.date].unavailable++;
          }
        }

        // Track which dates have any blocked entry
        const blockedDates = new Set<string>();
        for (const r of data) {
          if (r.status === 'blocked') {
            blockedDates.add(r.date);
          }
        }

        const disabled: Date[] = [];

        for (const [dateStr, c] of Object.entries(dateCounts)) {
          if (c.unavailable !== c.unitIds.size) continue; // at least one unit available

          const [y, m, d] = dateStr.split('-').map(Number);
          const dateObj = new Date(y, m - 1, d);

          // Blocked dates (ical/owner) are always fully disabled
          if (blockedDates.has(dateStr)) {
            disabled.push(dateObj);
            continue;
          }

          // For booked dates: only disable if D-1 is also fully unavailable
          // or if D is today (can't start today when occupied, and can't use
          // as checkout since D-1 would be yesterday/in the past).
          const todayStr = formatDate(today);
          if (dateStr === todayStr) {
            disabled.push(dateObj);
            continue;
          }

          const prevDate = new Date(dateObj);
          prevDate.setDate(prevDate.getDate() - 1);
          const prevDateStr = formatDate(prevDate);
          const prevCounts = dateCounts[prevDateStr];

          if (prevCounts && prevCounts.unavailable === prevCounts.unitIds.size) {
            disabled.push(dateObj);
          }
        }

        setDisabledDates(disabled);
      } catch {
        setDisabledDates([]);
      }
    }

    loadAllAvailability();
  }, [selectedPropertyId, units]);

  const checkAvailability = useCallback(async () => {
    if (!startDate || !endDate) return;
    setChecking(true);

    const from = formatDate(startDate);
    const to = formatDate(addDays(endDate, 1));

    const results: Record<string, AvailabilityRecord[]> = {};
    await Promise.all(
      units.map(async (unit) => {
        try {
          const data = await getAvailability({ unitId: unit.id, from, to });
          results[unit.id] = data;
        } catch {
          results[unit.id] = [];
        }
      }),
    );
    setAvailability(results);
    setChecking(false);
  }, [startDate, endDate, units]);

  useEffect(() => {
    if (startDate && endDate && units.length > 0) {
      checkAvailability();
    } else {
      setAvailability({});
    }
  }, [startDate, endDate, units, checkAvailability]);

  function isUnitAvailable(unitId: string): boolean {
    const records = availability[unitId];
    if (!records) return true;
    if (!endDate) return records.every((r) => r.status === 'available');
    const endStr = formatDate(endDate);
    return records.filter((r) => r.date < endStr).every((r) => r.status === 'available');
  }

  function getNights(): number {
    if (!startDate || !endDate) return 0;
    return Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  function handleBook(unit: Unit) {
    if (!startDate || !endDate) return;
    const selectedProp = properties.find((p) => p.id === selectedPropertyId);
    const qs = new URLSearchParams({
      unitId: unit.id,
      propertyId: selectedPropertyId!,
      checkIn: formatDate(startDate),
      checkOut: formatDate(endDate),
      guests: String(unit.capacity),
    }).toString();
    router.push(`/${domain}/book?${qs}`);
  }

  const selectedProperty = properties.find((p) => p.id === selectedPropertyId);
  const isMultiProperty = properties.length > 1;
  const isSingleUnit = units.length === 1 && !unitsLoading;
  const isMultiUnit = units.length > 1;

  const maxDate = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  if (loading) {
    return (
      <main>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Spinner size="lg" />
        </div>
      </main>
    );
  }

  if (error || properties.length === 0) {
    return (
      <main>
        <div className="mx-auto max-w-6xl px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-gray-900">{error || 'Not found'}</h1>
        </div>
      </main>
    );
  }

  // ── Multi-property list ──
  if (isMultiProperty && !selectedPropertyId) {
    return (
      <main>
        <div className="mx-auto max-w-6xl px-4 py-8">
          <h1 className="mb-6 text-2xl font-bold text-gray-900">Properties</h1>
          <div className="grid gap-4">
            {properties.map((prop) => (
              <PropertyCard
                key={prop.id}
                property={prop}
                currency={currency}
                onClick={(id) => setSelectedPropertyId(id)}
              />
            ))}
          </div>
        </div>
      </main>
    );
  }

  // ── Single property detail view ──
  if (!selectedProperty || !selectedPropertyId) return null;

  const address = selectedProperty.address as Record<string, string>;
  const nights = getNights();

  return (
    <main>
      <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Back button (multi-property) */}
        {isMultiProperty && (
          <button
            onClick={() => setSelectedPropertyId(null)}
            className="mb-4 flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Back to all properties
          </button>
        )}

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">{selectedProperty.name}</h1>
          {address.city && (
            <p className="mt-1 text-lg text-gray-500">
              {address.city}
              {address.state ? `, ${address.state}` : ''}
            </p>
          )}
          {selectedProperty.averageRating && (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xl text-yellow-400">
                {'★'.repeat(Math.round(selectedProperty.averageRating))}
                {'☆'.repeat(5 - Math.round(selectedProperty.averageRating))}
              </span>
              <span className="text-lg font-medium text-gray-700">
                {selectedProperty.averageRating.toFixed(1)}
              </span>
              <span className="text-sm text-gray-400">
                ({selectedProperty.totalReviews}{' '}
                {selectedProperty.totalReviews === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          )}
        </div>

        {unitsLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            {/* ── Date picker + Units area (side by side) ── */}
            <div className="mb-8 grid gap-6 lg:grid-cols-[auto_1fr]">
              {/* Left: Date picker */}
              <div className="min-w-0">
                <h2 className="mb-3 text-lg font-semibold">Select Dates</h2>
                <DateRangePicker
                  startDate={startDate}
                  endDate={endDate}
                  onSelect={(s, e) => {
                    if (s && e) {
                      if (s.getTime() >= e.getTime()) return;
                      const hasDisabled = disabledDates.some(
                        (d) => d.getTime() >= s.getTime() && d.getTime() < e.getTime(),
                      );
                      if (hasDisabled) return;
                    }
                    setStartDate(s);
                    setEndDate(e);
                    setAvailability({});
                  }}
                  disabledDays={disabledDates}
                  maxDate={maxDate}
                />
              </div>

              {/* Right: Images or Units */}
              <div className="min-w-0">
                {isSingleUnit && units[0].photos.length > 0 && (
                  <div className="overflow-hidden rounded-lg">
                    <ImageSlider
                      photos={units[0].photos}
                      alt={units[0].name}
                      className="aspect-video w-full"
                      onImageClick={(i) => {
                        setLightboxPhotos(units[0].photos);
                        setLightboxIndex(i);
                      }}
                    />
                  </div>
                )}

                {isSingleUnit && units[0].photos.length === 0 && (
                  <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-gray-100">
                    <p className="text-gray-400">No photos available</p>
                  </div>
                )}

                {isMultiUnit && selectedProperty.photo && (
                  <div className="overflow-hidden rounded-lg">
                    <ImageSlider
                      photos={[selectedProperty.photo!]}
                      alt={selectedProperty.name}
                      className="aspect-video w-full"
                      onImageClick={() => {
                        setLightboxPhotos([selectedProperty.photo!]);
                        setLightboxIndex(0);
                      }}
                    />
                  </div>
                )}

                {isMultiUnit && !selectedProperty.photo && (
                  <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-gray-100">
                    <p className="text-gray-400">No photo available</p>
                  </div>
                )}
              </div>
            </div>

            {/* ── Booking card (single unit: full width) ── */}
            {isSingleUnit && (
              <div className="mb-8">
                <BookingCard
                  unit={units[0]}
                  startDate={startDate}
                  endDate={endDate}
                  currency={currency}
                  onBook={() => handleBook(units[0])}
                />
              </div>
            )}

            {/* ── Units table (multi-unit) ── */}
            {isMultiUnit && (
              <div className="mb-8">
                <h2 className="mb-3 text-lg font-semibold">
                  {startDate && endDate ? 'Available Units' : 'Units'}
                  {checking && <Spinner size="sm" className="ml-2 inline" />}
                </h2>
                <UnitsTable
                  units={units}
                  startDate={startDate}
                  endDate={endDate}
                  availability={availability}
                  currency={currency}
                  onBook={handleBook}
                />
              </div>
            )}

            {/* ── About + Location (side by side) ── */}
            <div className="mb-8 grid gap-6 md:grid-cols-2">
              {selectedProperty.description && (
                <Card>
                  <h2 className="mb-2 text-lg font-semibold">About this property</h2>
                  <p className="whitespace-pre-line text-gray-700">
                    {selectedProperty.description}
                  </p>
                </Card>
              )}

              <Card>
                <h2 className="text-lg font-semibold">Location</h2>
                {address.city && (
                  <p className="mt-1 text-gray-700">
                    {address.city}
                    {address.state ? `, ${address.state}` : ''}
                    {address.country ? `, ${address.country}` : ''}
                  </p>
                )}
                {typeof address.lat === 'number' && typeof address.lng === 'number' && (
                  <div className="mt-4">
                    <AddressMap address={address as never} className="h-48" approximate />
                  </div>
                )}
              </Card>
            </div>

            {/* ── Amenities ── */}
            {selectedProperty.amenities && selectedProperty.amenities.length > 0 && (
              <Card className="mb-8">
                <h2 className="mb-3 text-lg font-semibold">Amenities</h2>
                {groupAmenitiesByCategory(selectedProperty.amenities).map(({ category, items }) => (
                  <div key={category} className="mb-4 last:mb-0">
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      {category}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {items.map((item) => (
                        <Badge key={item.id}>{item.label}</Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </Card>
            )}

            {/* ── House Rules ── */}
            {selectedProperty.houseRules && (
              <Card className="mb-8">
                <h2 className="mb-2 text-lg font-semibold">House Rules</h2>
                <p className="whitespace-pre-line text-gray-700">{selectedProperty.houseRules}</p>
              </Card>
            )}
          </>
        )}
      </div>

      {/* ── Lightbox ── */}
      <ImageLightbox
        open={lightboxIndex >= 0}
        photos={lightboxPhotos}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxIndex(-1)}
      />
    </main>
  );
}
