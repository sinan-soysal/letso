'use client';

import { Input } from '@/components/ui/input';

export interface AddressInput {
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
  lat?: number;
  lng?: number;
}

interface AddressFormProps {
  value: AddressInput;
  onChange: (addr: AddressInput) => void;
  errors?: Record<string, string>;
}

export function AddressForm({ value, onChange, errors }: AddressFormProps) {
  return (
    <div className="space-y-3">
      <Input
        label="Line 1"
        placeholder="Street address"
        value={value.line1}
        onChange={(e) => onChange({ ...value, line1: e.target.value })}
        error={errors?.line1}
        required
      />
      <Input
        label="Line 2"
        placeholder="Apartment, suite, etc."
        value={value.line2 ?? ''}
        onChange={(e) => onChange({ ...value, line2: e.target.value })}
        error={errors?.line2}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="City"
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value })}
          error={errors?.city}
          required
        />
        <Input
          label="State / County"
          value={value.state ?? ''}
          onChange={(e) => onChange({ ...value, state: e.target.value })}
          error={errors?.state}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Postal Code"
          value={value.postalCode}
          onChange={(e) => onChange({ ...value, postalCode: e.target.value })}
          error={errors?.postalCode}
          required
        />
        <Input
          label="Country"
          value={value.country}
          onChange={(e) => onChange({ ...value, country: e.target.value })}
          error={errors?.country}
          required
        />
      </div>
    </div>
  );
}
