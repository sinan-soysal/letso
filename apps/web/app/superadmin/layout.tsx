'use client';

import { type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { AdminShell, type AdminNavItem } from '@/components/admin/admin-shell';
import { Spinner } from '@/components/ui/spinner';

const navItems: AdminNavItem[] = [
  { href: '/superadmin/tenants', label: 'Tenants' },
  { href: '/superadmin/users', label: 'Users' },
  { href: '/superadmin/revenue', label: 'Revenue' },
];

function SuperAdminShell({ children }: { children: ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user || user.role !== 'super_admin') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-gray-500">Super admin access required</p>
          <Link
            href="/admin/login"
            className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminShell
      brand={<span className="text-xl font-bold text-gray-900">Super Admin</span>}
      homeHref="/superadmin"
      navLabel="Super admin"
      navItems={navItems}
      activeClassName="bg-purple-50 text-purple-700"
      userEmail={user.email}
      onSignOut={logout}
    >
      {children}
    </AdminShell>
  );
}

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SuperAdminShell>{children}</SuperAdminShell>
    </AuthProvider>
  );
}
