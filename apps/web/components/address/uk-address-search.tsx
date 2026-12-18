'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type AddressInput } from '@/components/address/address-form';
import { searchAddress } from '@/lib/api/address';
import { ApiError } from '@/lib/api-client';

const POSTCODE_REGEX = /^[A-Z]{1,2}[0-9][0-9A-Z]?[0-9][ABD-HJLNP-UW-Z]{2}$/;

function sanitizePostcode(raw: string): string | null {
  const sanitized = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!POSTCODE_REGEX.test(sanitized)) return null;
  return sanitized;
}

interface UkAddressSearchProps {
  onSelect: (address: AddressInput) => void;
}

export function UkAddressSearch({ onSelect }: UkAddressSearchProps) {
  const [postcode, setPostcode] = useState('');
  const [result, setResult] = useState<{
    line1: string;
    line2: string | null;
    city: string;
    state: string | null;
    postalCode: string;
    country: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSearch() {
    if (!postcode.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);

    const sanitized = sanitizePostcode(postcode);
    if (!sanitized) {
      setError('Invalid UK postcode format');
      setLoading(false);
      return;
    }

    try {
      const data = await searchAddress(sanitized);
      setResult(data.results[0]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to search. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          placeholder="Enter UK postcode"
          value={postcode}
          onChange={(e) => setPostcode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSearch();
          }}
        />
        <Button onClick={handleSearch} loading={loading} className="shrink-0">
          Find Address
        </Button>
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      {result && (
        <div className="rounded-lg border border-gray-200">
          <button
            type="button"
            className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
            onClick={() => {
              onSelect({
                line1: result.line1,
                line2: result.line2 ?? undefined,
                city: result.city,
                state: result.state ?? undefined,
                postalCode: result.postalCode,
                country: result.country,
                lat: result.lat,
                lng: result.lng,
              });
              setResult(null);
              setPostcode('');
            }}
          >
            <span className="font-medium">{result.postalCode}</span>
            {result.city && <span className="text-gray-500"> — {result.city}</span>}
            {result.state && <span className="text-gray-400">, {result.state}</span>}
            <span className="ml-2 text-xs text-gray-400">(enter street address below)</span>
          </button>
        </div>
      )}
    </div>
  );
}
