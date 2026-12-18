'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Tenant {
  id: string;
  name: string;
  slug: string;
  platformFeePct: string;
  customDomain: string | null;
  stripeAccountId: string | null;
}

export default function EditTenantPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    platformFeePct: '10',
    customDomain: '',
    stripeAccountId: '',
  });

  useEffect(() => {
    async function load() {
      try {
        const tenant = await apiClient<Tenant>(`/superadmin/tenants/${params.id}`);
        setForm({
          name: tenant.name,
          platformFeePct: tenant.platformFeePct,
          customDomain: tenant.customDomain ?? '',
          stripeAccountId: tenant.stripeAccountId ?? '',
        });
      } catch {
        setError('Failed to load tenant.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params.id]);

  async function handleSave() {
    if (!form.name) {
      setError('Name is required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await apiClient(`/superadmin/tenants/${params.id}`, {
        method: 'PUT',
        body: form,
      });
      router.push('/superadmin/tenants');
    } catch {
      setError('Failed to save tenant.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Edit Tenant</h1>
        <p className="mt-1 text-sm text-gray-500">Update tenant details.</p>
      </div>

      <Card>
        <div className="space-y-4 p-6">
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Name</label>
            <Input
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="My Rentals"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Slug</label>
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-500">
              {form.customDomain ? `slug used: (from URL)` : `Used in the URL`}
            </div>
            <p className="mt-1 text-xs text-gray-400">Slug cannot be changed after creation.</p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Platform Fee (%)</label>
            <Input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={form.platformFeePct}
              onChange={(e) => setForm((prev) => ({ ...prev, platformFeePct: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Custom Domain</label>
            <Input
              value={form.customDomain}
              onChange={(e) => setForm((prev) => ({ ...prev, customDomain: e.target.value }))}
              placeholder="rentals.example.com"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Stripe Account ID
            </label>
            <Input
              value={form.stripeAccountId}
              onChange={(e) => setForm((prev) => ({ ...prev, stripeAccountId: e.target.value }))}
              placeholder="acct_..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => router.push('/superadmin/tenants')}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Save Changes
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
