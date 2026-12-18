'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { initiateBooking, type InitiateBookingResponse } from '@/lib/api/bookings';
import { getStripe } from '@/lib/stripe';
import { Spinner } from '@/components/ui/spinner';
import { formatPrice } from '@/lib/format';
import { BookingSummary } from '@/components/booking/booking-summary';
import { GuestInfoForm, type GuestInfoData } from '@/components/booking/guest-info-form';
import { PaymentForm } from '@/components/booking/payment-form';
import { BookingConfirmation } from '@/components/booking/booking-confirmation';

interface UnitData {
  id: string;
  name: string;
  propertyId: string;
  description: string | null;
  capacity: number;
  bedrooms: number;
  bathrooms: string;
  photos: { path: string; url: string }[];
  basePricePerNight: string;
  cleaningFee: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  arrivalGuide: Record<string, unknown> | null;
}

type Stage = 'loading' | 'info' | 'paying' | 'confirmed' | 'error';

function getNights(checkIn: string, checkOut: string): number {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export default function BookPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const domain = params.domain as string;
  const mounted = useRef(false);

  const unitId = searchParams.get('unitId') || '';
  const propertyId = searchParams.get('propertyId') || '';
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';
  const defaultGuests = Math.max(1, Number(searchParams.get('guests')) || 1);

  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [unit, setUnit] = useState<UnitData | null>(null);
  const [nights, setNights] = useState(0);
  const [bookingData, setBookingData] = useState<InitiateBookingResponse | null>(null);

  // Handle 3D Secure redirect back
  const paymentIntentClientSecret = searchParams.get('payment_intent_client_secret');

  const loadUnit = useCallback(async () => {
    if (!unitId || !propertyId || !checkIn || !checkOut) {
      setError('Missing booking parameters');
      setStage('error');
      return;
    }

    const n = getNights(checkIn, checkOut);
    if (n <= 0) {
      setError('Invalid dates');
      setStage('error');
      return;
    }
    setNights(n);

    try {
      const units = await apiClient<UnitData[]>(
        `/units?propertyId=${encodeURIComponent(propertyId)}&tenant_slug=${encodeURIComponent(domain)}`,
        { auth: false },
      );
      const found = units.find((u) => u.id === unitId);
      if (!found) {
        setError('Unit not found');
        setStage('error');
        return;
      }
      setUnit(found);
      setStage('info');
    } catch {
      setError('Failed to load unit details');
      setStage('error');
    }
  }, [unitId, propertyId, checkIn, checkOut, domain]);

  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;

    // Check for 3D Secure redirect
    if (paymentIntentClientSecret) {
      (async () => {
        try {
          const stripe = await getStripe();
          if (!stripe) {
            setError('Payment system unavailable');
            setStage('error');
            return;
          }
          const { paymentIntent } = await stripe.retrievePaymentIntent(paymentIntentClientSecret);
          if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'processing') {
            setStage('confirmed');
          } else {
            setError('Payment was not successful. Please try again.');
            setStage('error');
          }
        } catch {
          setError('Failed to verify payment status');
          setStage('error');
        }
      })();
    } else {
      loadUnit();
    }
  }, [loadUnit, paymentIntentClientSecret]);

  async function handleGuestSubmit(data: GuestInfoData) {
    setError('');
    setSubmitting(true);
    try {
      const result = await initiateBooking(
        {
          unitId,
          checkIn,
          checkOut,
          guestCount: data.guestCount,
          guest: {
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
            phone: data.phone || undefined,
          },
          specialRequests: data.specialRequests || undefined,
          consent: data.consent,
        },
        domain,
      );
      setBookingData(result);
      sessionStorage.setItem('pending_booking_id', result.bookingId);
      setStage('paying');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create booking';
      if (message.includes('409') || message.includes('being reserved')) {
        setError('These dates were just booked by another guest. Please try different dates.');
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handlePaymentSuccess() {
    setStage('confirmed');
  }

  function handlePaymentError(message: string) {
    setError(message);
  }

  if (stage === 'loading') {
    return (
      <main>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Spinner size="lg" />
        </div>
      </main>
    );
  }

  if (stage === 'error') {
    return (
      <main>
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="mb-4 text-2xl font-bold text-gray-900">Something went wrong</h1>
          <p className="mb-6 text-gray-600">{error}</p>
          <button
            onClick={() => router.push(`/${domain}`)}
            className="text-blue-600 underline hover:text-blue-800"
          >
            Back to property
          </button>
        </div>
      </main>
    );
  }

  if (stage === 'confirmed') {
    const code = bookingData?.confirmationCode ?? 'BOOKED';
    return (
      <main>
        <div className="mx-auto max-w-lg px-4 py-16">
          <BookingConfirmation
            confirmationCode={code}
            bookingId={bookingData?.bookingId ?? ''}
            unitName={unit?.name ?? ''}
            checkIn={checkIn}
            checkOut={checkOut}
            total={bookingData?.total ?? 0}
            currency={bookingData?.currency ?? 'USD'}
            propertyPageUrl={`/${domain}`}
            arrivalGuide={unit?.arrivalGuide}
          />
        </div>
      </main>
    );
  }

  const pricePerNight = unit ? Number(unit.basePricePerNight) : 0;
  const cleaningFee = unit ? Number(unit.cleaningFee) : 0;
  const estimatedSubtotal = pricePerNight * nights;
  const platformFeePct = 0; // unknown at this stage; shown as estimate note

  return (
    <main>
      <div className="mx-auto max-w-5xl px-4 py-8">
        <button
          onClick={() => router.push(`/${domain}`)}
          className="mb-6 text-sm text-gray-500 hover:text-gray-700"
        >
          ← Back to property
        </button>

        <h1 className="mb-8 text-2xl font-bold text-gray-900">Complete your booking</h1>

        <div className="grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            {stage === 'info' && unit && (
              <GuestInfoForm
                maxGuests={unit.capacity}
                defaultGuestCount={defaultGuests}
                loading={submitting}
                error={error}
                onSubmit={handleGuestSubmit}
              />
            )}

            {stage === 'paying' && bookingData && (
              <div>
                <h2 className="mb-4 text-lg font-semibold text-gray-900">Payment</h2>
                <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">
                  Total: {formatPrice(bookingData.total, bookingData.currency)}
                </div>
                <PaymentForm
                  clientSecret={bookingData.clientSecret}
                  bookingId={bookingData.bookingId}
                  onSuccess={handlePaymentSuccess}
                  onError={handlePaymentError}
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-2">
            {unit && (
              <div className="lg:sticky lg:top-8">
                <BookingSummary
                  unitName={unit.name}
                  unitPhotoUrl={unit.photos?.[0]?.url}
                  checkIn={checkIn}
                  checkOut={checkOut}
                  checkInTime={unit.checkInTime}
                  checkOutTime={unit.checkOutTime}
                  guestCount={defaultGuests}
                  nights={nights}
                  basePricePerNight={pricePerNight}
                  subtotal={bookingData?.subtotal ?? estimatedSubtotal}
                  cleaningFee={bookingData?.cleaningFee ?? cleaningFee}
                  platformFee={bookingData?.platformFee ?? 0}
                  total={
                    stage === 'paying' && bookingData
                      ? bookingData.total
                      : estimatedSubtotal + cleaningFee
                  }
                  currency={bookingData?.currency ?? 'USD'}
                />
                {stage === 'info' && (
                  <p className="mt-2 text-xs text-gray-400">
                    Total excludes service fees. Final amount shown at payment.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
