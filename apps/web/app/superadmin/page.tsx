'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { Spinner } from '@/components/ui/spinner';

export default function SuperAdminDashboard() {
  const [tenantCount, setTenantCount] = useState<number | null>(null);
  const [userCount, setUserCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      const [tenants, users] = await Promise.all([
        apiClient<{ id: string }[]>('/superadmin/tenants'),
        apiClient<{ id: string }[]>('/superadmin/users'),
      ]);
      setTenantCount(tenants.length);
      setUserCount(users.length);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-8 text-2xl font-bold">Super Admin Dashboard</h1>

      <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href="/superadmin/tenants"
          className="rounded-lg border bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
        >
          <p className="text-sm text-gray-500">Total Tenants</p>
          <p className="mt-1 text-3xl font-bold">{tenantCount}</p>
        </Link>
        <Link
          href="/superadmin/users"
          className="rounded-lg border bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
        >
          <p className="text-sm text-gray-500">Total Users</p>
          <p className="mt-1 text-3xl font-bold">{userCount}</p>
        </Link>
        <Link
          href="/superadmin/revenue"
          className="rounded-lg border bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
        >
          <p className="text-sm text-gray-500">Revenue</p>
          <p className="mt-1 text-3xl font-bold text-gray-300">&mdash;</p>
        </Link>
      </div>

      <h2 className="mb-4 text-lg font-semibold">Quick Links</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <QuickLinkCard
          href="/superadmin/tenants"
          title="Manage Tenants"
          desc="View, create, and manage tenant accounts"
        />
        <QuickLinkCard
          href="/superadmin/users"
          title="Manage Users"
          desc="Create and manage user accounts and roles"
        />
        <QuickLinkCard
          href="/superadmin/revenue"
          title="Revenue Reports"
          desc="View revenue across all tenants"
        />
      </div>
    </div>
  );
}

function QuickLinkCard({ href, title, desc }: { href: string; title: string; desc: string }) {
  return (
    <Link
      href={href}
      className="rounded-lg border bg-white p-5 shadow-sm transition-colors hover:border-purple-300 hover:bg-purple-50"
    >
      <h3 className="font-semibold text-gray-900">{title}</h3>
      <p className="mt-1 text-sm text-gray-500">{desc}</p>
    </Link>
  );
}
