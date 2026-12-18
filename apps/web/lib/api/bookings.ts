import { apiClient } from '@/lib/api-client';

export interface InitiateBookingResponse {
  bookingId: string;
  clientSecret: string;
  confirmationCode: string;
  subtotal: number;
  cleaningFee: number;
  platformFee: number;
  total: number;
  currency: string;
}

export async function initiateBooking(
  data: {
    unitId: string;
    checkIn: string;
    checkOut: string;
    guestCount: number;
    guest: { firstName: string; lastName: string; email: string; phone?: string };
    specialRequests?: string;
    consent: boolean;
  },
  tenantSlug?: string,
) {
  const params = tenantSlug ? `?tenant_slug=${encodeURIComponent(tenantSlug)}` : '';
  return apiClient<InitiateBookingResponse>(`/bookings${params}`, {
    method: 'POST',
    body: data,
    auth: false,
  });
}

export async function getCheckoutState(bookingId: string) {
  return apiClient<{ clientSecret: string } | null>(`/bookings/${bookingId}/checkout-state`, {
    auth: false,
  });
}

export async function getPublicBooking(bookingId: string) {
  return apiClient<unknown>(`/bookings/${bookingId}/public`, { auth: false });
}
