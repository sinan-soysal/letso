'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';

interface Tenant {
  id: string;
  name: string;
}

export default function CreateUserPage() {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    email: '',
    role: 'host',
    tenantId: '',
  });
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [passwordCopied, setPasswordCopied] = useState(false);

  useEffect(() => {
    apiClient<Tenant[]>('/superadmin/tenants')
      .then(setTenants)
      .catch(() => {});
  }, []);

  async function handleSave() {
    if (!form.email) {
      setError('Email is required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const data = await apiClient<{ generatedPassword: string }>('/superadmin/users', {
        method: 'POST',
        body: {
          email: form.email,
          role: form.role,
          ...(form.role === 'host' && form.tenantId ? { tenantId: form.tenantId } : {}),
        },
      });
      setCreatedPassword(data.generatedPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setSaving(false);
    }
  }

  async function copyPassword() {
    if (createdPassword) {
      await navigator.clipboard.writeText(createdPassword);
      setPasswordCopied(true);
    }
  }

  function handleDone() {
    router.push('/superadmin/users');
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Create User</h1>
        <p className="mt-1 text-sm text-gray-500">
          Add a new user to the platform. A password will be auto-generated.
        </p>
      </div>

      <Card>
        <div className="space-y-4 p-6">
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="user@example.com"
          />

          <Select
            label="Role"
            options={[
              { value: 'host', label: 'Host' },
              { value: 'super_admin', label: 'Super Admin' },
            ]}
            value={form.role}
            onChange={(e) => {
              setForm((prev) => ({
                ...prev,
                role: e.target.value,
                tenantId: e.target.value === 'super_admin' ? '' : prev.tenantId,
              }));
            }}
          />

          {form.role === 'host' && (
            <Select
              label="Tenant"
              options={tenants.map((t) => ({ value: t.id, label: t.name }))}
              placeholder="Select a tenant"
              value={form.tenantId}
              onChange={(e) => setForm((prev) => ({ ...prev, tenantId: e.target.value }))}
            />
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => router.push('/superadmin/users')}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Create User
            </Button>
          </div>
        </div>
      </Card>

      <Modal open={!!createdPassword} onClose={() => {}} title="User Created">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            The user has been created. Share this password with them securely. It will not be shown
            again.
          </p>
          <div className="rounded-lg bg-yellow-50 p-3">
            <p className="mb-1 text-xs font-medium text-yellow-700">Generated Password</p>
            <p className="font-mono text-lg text-yellow-900">{createdPassword}</p>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={handleDone}>
              Done
            </Button>
            <Button onClick={copyPassword}>{passwordCopied ? 'Copied!' : 'Copy Password'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
