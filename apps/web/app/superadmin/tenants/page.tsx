'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: string;
  platformFeePct: string;
  customDomain: string | null;
  stripeAccountId: string | null;
  createdAt: string;
}

export default function SuperAdminTenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [suspending, setSuspending] = useState<string | null>(null);
  const router = useRouter();

  const fetchTenants = useCallback(async () => {
    try {
      const data = await apiClient<Tenant[]>('/superadmin/tenants');
      setTenants(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTenants();
  }, [fetchTenants]);

  async function toggleStatus(tenant: Tenant) {
    setSuspending(tenant.id);
    const newStatus = tenant.status === 'suspended' ? 'active' : 'suspended';
    try {
      await apiClient(`/superadmin/tenants/${tenant.id}`, {
        method: 'PUT',
        body: { status: newStatus },
      });
      setTenants((prev) => prev.map((t) => (t.id === tenant.id ? { ...t, status: newStatus } : t)));
    } catch {
      // ignore
    } finally {
      setSuspending(null);
    }
  }

  const filtered = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.slug.toLowerCase().includes(search.toLowerCase()),
  );

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tenants</h1>
        <Button onClick={() => router.push('/superadmin/tenants/create')}>Create Tenant</Button>
      </div>

      <div className="mb-4">
        <input
          type="text"
          placeholder="Search tenants..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-purple-500 focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <div className="p-6 text-center text-gray-500">
            {search ? 'No tenants match your search.' : 'No tenants yet.'}
          </div>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="px-4 py-3 font-medium text-gray-600">Slug</th>
                <th className="px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="px-4 py-3 font-medium text-gray-600">Fee</th>
                <th className="px-4 py-3 font-medium text-gray-600">Domain</th>
                <th className="px-4 py-3 font-medium text-gray-600">Stripe</th>
                <th className="px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{t.name}</td>
                  <td className="px-4 py-3 text-gray-500">{t.slug}</td>
                  <td className="px-4 py-3">
                    <Badge variant={t.status === 'active' ? 'success' : 'danger'}>{t.status}</Badge>
                  </td>
                  <td className="px-4 py-3">{t.platformFeePct}%</td>
                  <td className="px-4 py-3 text-gray-500">{t.customDomain ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {t.stripeAccountId ? 'Connected' : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => router.push(`/superadmin/tenants/${t.id}`)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant={t.status === 'suspended' ? 'secondary' : 'danger'}
                      size="sm"
                      loading={suspending === t.id}
                      onClick={() => toggleStatus(t)}
                      className="ml-2"
                    >
                      {t.status === 'suspended' ? 'Activate' : 'Suspend'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
