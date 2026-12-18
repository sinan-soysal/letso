'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface DomainStatus {
  domain: string | null;
  verifiedAt: string | null;
  verificationToken: string | null;
}

export default function DomainPage() {
  const [status, setStatus] = useState<DomainStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [domainInput, setDomainInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{ verified: boolean; detail?: string } | null>(
    null,
  );
  const [saveResult, setSaveResult] = useState<{
    domain: string;
    verificationToken: string;
    verificationType: string;
    verificationRecord: string;
  } | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const data = (await apiClient('/admin/tenant/domain/status')) as DomainStatus;
      setStatus(data);
      if (data.domain) setDomainInput(data.domain);
    } catch {
      setError('Failed to load domain status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSaveResult(null);
    setVerifyResult(null);
    try {
      const data = (await apiClient('/admin/tenant/domain', {
        method: 'PUT',
        body: { domain: domainInput },
      })) as {
        domain: string;
        verificationToken: string;
        verificationType: string;
        verificationRecord: string;
      };
      setSaveResult(data);
      setStatus((prev) =>
        prev ? { ...prev, domain: data.domain, verificationToken: data.verificationToken } : null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save domain');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async () => {
    setVerifying(true);
    setError('');
    setVerifyResult(null);
    try {
      const data = (await apiClient('/admin/tenant/domain/verify', {
        method: 'POST',
      })) as { verified: boolean; detail?: string; domain?: string };
      setVerifyResult(data);
      if (data.verified) {
        setStatus((prev) => (prev ? { ...prev, verifiedAt: new Date().toISOString() } : null));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Custom Domain</h1>
        <p className="mt-1 text-sm text-gray-500">
          Configure a custom domain for your guest-facing booking page.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card className="p-6">
        <div className="space-y-6">
          <div>
            <label htmlFor="domain" className="block text-sm font-medium text-gray-700">
              Domain name
            </label>
            <div className="mt-2 flex gap-3">
              <input
                id="domain"
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="bookings.acmecorp.com"
                className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <Button onClick={handleSave} disabled={saving || !domainInput}>
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </div>
            <p className="mt-1 text-xs text-gray-400">
              Enter a fully qualified domain name (e.g., bookings.yourcompany.com)
            </p>
          </div>

          {status?.domain && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-gray-500">Current domain:</span>
              <code className="rounded bg-gray-100 px-2 py-0.5 text-gray-800">{status.domain}</code>
              {status.verifiedAt ? (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                  Verified
                </span>
              ) : (
                <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">
                  Pending verification
                </span>
              )}
            </div>
          )}
        </div>
      </Card>

      {saveResult && (
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">DNS Setup Instructions</h2>
          <div className="space-y-3 text-sm">
            <p>Add the following DNS records to your domain:</p>
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="mb-3">
                <p className="font-medium text-gray-700">CNAME Record</p>
                <code className="mt-1 block text-xs text-gray-600">
                  {saveResult.domain} → CNAME → your-letso-app.vercel.app
                </code>
              </div>
              <div>
                <p className="font-medium text-gray-700">TXT Verification Record</p>
                <code className="mt-1 block text-xs text-gray-600">
                  letso-verify={saveResult.verificationToken}
                </code>
              </div>
            </div>
            <p className="text-gray-500">
              After adding the DNS records, click the Verify button below. DNS changes may take a
              few minutes to propagate.
            </p>
          </div>
        </Card>
      )}

      {status?.domain && (
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Verify Domain</h2>
              <p className="mt-1 text-sm text-gray-500">
                Check that your domain resolves to this app.
              </p>
            </div>
            <Button onClick={handleVerify} disabled={verifying} variant="secondary">
              {verifying ? 'Verifying...' : 'Verify Now'}
            </Button>
          </div>

          {verifyResult && (
            <div
              className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
                verifyResult.verified
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-yellow-200 bg-yellow-50 text-yellow-700'
              }`}
            >
              {verifyResult.verified
                ? 'Domain verified successfully! Your custom domain is active.'
                : `Verification failed: ${verifyResult.detail ?? 'Unknown error'}`}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
