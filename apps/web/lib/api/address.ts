import { apiClient } from '@/lib/api-client';

export interface AddressSearchResult {
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
  lat: number;
  lng: number;
}

export interface AddressSearchResponse {
  postcode: string;
  geocode: { lat: number; lng: number };
  results: AddressSearchResult[];
}

export async function searchAddress(postcode: string) {
  return apiClient<AddressSearchResponse>(
    `/address/search?postcode=${encodeURIComponent(postcode)}`,
  );
}
