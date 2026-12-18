import { apiClient } from '@/lib/api-client';

export interface AvailabilityParams {
  unitId?: string;
  propertyId?: string;
  from: string;
  to: string;
}

export interface AvailabilityRecord {
  unitId: string;
  date: string;
  status: 'available' | 'blocked' | 'booked';
}

export async function getAvailability(params: AvailabilityParams) {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  return apiClient<AvailabilityRecord[]>(`/availability?${qs}`, { auth: false });
}
