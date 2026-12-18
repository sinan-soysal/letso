'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface StripeStatus {
  connected: boolean;
  accountId?: string;
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
  detailsSubmitted?: boolean;
}

export default function StripePage() {
  const [status, setStatus] = useState<StripeStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const searchParams = useSearchParams();

  useEffect(() => {
    const success = searchParams.get('success');
    const refresh = searchParams.get('refresh');

    if (success) {
      // Onboarding complete — refresh status
    } else if (refresh) {
      // User was redirected back from Stripe due to refresh
    }

    apiClient<StripeStatus>('/admin/stripe')
      .then(setStatus)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [searchParams]);

  async function handleConnect() {
    setOnboardingLoading(true);
    try {
      const { url } = await apiClient<{ url: string }>('/admin/stripe/onboarding', {
        method: 'POST',
      });
      window.location.href = url;
    } catch {
      // ignore
    } finally {
      setOnboardingLoading(false);
    }
  }

  if (loading) return <div className="text-gray-500">Loading...</div>;

  if (!status?.connected) {
    return (
      <div>
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Stripe Payments</h1>
        </div>
        <Card>
          <div className="flex flex-col items-center gap-4 py-12 text-center">
            <p className="text-gray-600">
              Connect your Stripe account to start accepting payments from guests.
            </p>
            <Button size="lg" onClick={handleConnect} loading={onboardingLoading}>
              Connect with Stripe
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Stripe Payments</h1>
        <Button variant="secondary" onClick={handleConnect} loading={onboardingLoading}>
          Update Stripe Account
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">Charges</CardTitle>
          </CardHeader>
          <div className="px-6 pb-6">
            <Badge variant={status.chargesEnabled ? 'success' : 'danger'}>
              {status.chargesEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">Payouts</CardTitle>
          </CardHeader>
          <div className="px-6 pb-6">
            <Badge variant={status.payoutsEnabled ? 'success' : 'danger'}>
              {status.payoutsEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">Onboarding</CardTitle>
          </CardHeader>
          <div className="px-6 pb-6">
            <Badge variant={status.detailsSubmitted ? 'success' : 'warning'}>
              {status.detailsSubmitted ? 'Complete' : 'Incomplete'}
            </Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}
