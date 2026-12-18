'use client';

import { useState, type FormEvent } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export interface GuestInfoData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  guestCount: number;
  specialRequests: string;
  consent: boolean;
}

interface GuestInfoFormProps {
  maxGuests: number;
  defaultGuestCount: number;
  loading: boolean;
  error: string;
  onSubmit: (data: GuestInfoData) => void;
}

interface FormErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  guestCount?: string;
  consent?: string;
}

function validate(data: GuestInfoData, maxGuests: number): FormErrors {
  const errors: FormErrors = {};
  if (!data.firstName.trim()) errors.firstName = 'First name is required';
  if (!data.lastName.trim()) errors.lastName = 'Last name is required';
  if (!data.email.trim()) {
    errors.email = 'Email is required';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = 'Invalid email address';
  }
  if (data.guestCount < 1 || data.guestCount > maxGuests) {
    errors.guestCount = `Must be between 1 and ${maxGuests}`;
  }
  if (!data.consent) {
    errors.consent = 'You must agree to the privacy policy';
  }
  return errors;
}

export function GuestInfoForm({
  maxGuests,
  defaultGuestCount,
  loading,
  error,
  onSubmit,
}: GuestInfoFormProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [guestCount, setGuestCount] = useState(defaultGuestCount);
  const [specialRequests, setSpecialRequests] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const data: GuestInfoData = {
      firstName,
      lastName,
      email,
      phone,
      guestCount,
      specialRequests,
      consent,
    };
    const validation = validate(data, maxGuests);
    setErrors(validation);
    if (Object.keys(validation).length === 0) {
      onSubmit(data);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="First name"
          placeholder="John"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          error={errors.firstName}
        />
        <Input
          label="Last name"
          placeholder="Doe"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          error={errors.lastName}
        />
      </div>

      <Input
        label="Email"
        type="email"
        placeholder="john@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
      />

      <Input
        label="Phone (optional)"
        type="tel"
        placeholder="+1 234 567 890"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />

      <Input
        label={`Guests (max ${maxGuests})`}
        type="number"
        min={1}
        max={maxGuests}
        value={String(guestCount)}
        onChange={(e) => setGuestCount(Number(e.target.value))}
        error={errors.guestCount}
      />

      <div className="space-y-1">
        <label className="block text-sm font-medium text-gray-700">
          Special requests (optional)
        </label>
        <textarea
          className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          rows={3}
          placeholder="Any special requests..."
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
        />
      </div>

      <div className="space-y-1">
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-sm text-gray-600">
            I consent to the collection and processing of my personal data in accordance with the{' '}
            <a
              href="/privacy"
              target="_blank"
              className="text-blue-600 underline hover:text-blue-800"
            >
              Privacy Policy
            </a>
          </span>
        </label>
        {errors.consent && <p className="text-sm text-red-600">{errors.consent}</p>}
      </div>

      <Button type="submit" loading={loading} className="w-full">
        Continue to payment
      </Button>
    </form>
  );
}
