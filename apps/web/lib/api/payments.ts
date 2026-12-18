import { apiClient } from '@/lib/api-client';

export async function createPaymentIntent(bookingId: string) {
  return apiClient<{ clientSecret: string }>('/payments/intent', {
    method: 'POST',
    body: { bookingId },
    auth: false,
  });
}
