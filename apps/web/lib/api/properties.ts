import { apiClient } from '@/lib/api-client';

export async function getProperties() {
  return apiClient<unknown[]>('/properties');
}

export async function getProperty(id: string) {
  return apiClient<unknown>(`/properties/${id}`);
}
