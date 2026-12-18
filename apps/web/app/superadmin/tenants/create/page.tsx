'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function CreateTenantPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    slug: '',
    platformFeePct: '10',
  });

  async function handleSave() {
    if (!form.name || !form.slug) {
      setError('Name and slug are required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await apiClient('/superadmin/tenants', {
        method: 'POST',
        body: {
          name: form.name,
          slug: form.slug,
          platformFeePct: form.platformFeePct,
        },
      });
      router.push('/superadmin/tenants');
    } catch {
      setError('Failed to create tenant. The slug may already be taken.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Create Tenant</h1>
        <p className="mt-1 text-sm text-gray-500">Add a new property management tenant.</p>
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
            <Input
              value={form.slug}
              onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
              placeholder="my-rentals"
            />
            <p className="mt-1 text-xs text-gray-400">Used in the guest site URL: /my-rentals</p>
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

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => router.push('/superadmin/tenants')}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Create Tenant
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
