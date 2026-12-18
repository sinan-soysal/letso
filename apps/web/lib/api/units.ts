import { apiClient } from '@/lib/api-client';

export async function getUnits(propertyId: string) {
  return apiClient<unknown[]>(`/properties/${propertyId}/units`);
}
