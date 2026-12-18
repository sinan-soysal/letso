'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { AdminShell, type AdminNavItem } from '@/components/admin/admin-shell';
import { Spinner } from '@/components/ui/spinner';
import { LetsoLogo } from '@/components/ui/letso-logo';

const navItems: AdminNavItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/properties', label: 'Properties' },
  { href: '/admin/units', label: 'Units' },
  { href: '/admin/bookings', label: 'Bookings' },
  { href: '/admin/calendar', label: 'Calendar' },
  { href: '/admin/pricing', label: 'Pricing' },
  { href: '/admin/ical-feeds', label: 'iCal Feeds' },
  { href: '/admin/branding', label: 'Branding' },
  { href: '/admin/stripe', label: 'Stripe' },
  { href: '/admin/reviews', label: 'Reviews' },
  { href: '/admin/monitoring', label: 'Monitoring' },
  { href: '/admin/domain', label: 'Domain' },
];

function AdminArea({ children }: { children: ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-gray-500">Please sign in to continue</p>
          <a
            href="/admin/login"
            className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Sign In
          </a>
        </div>
      </div>
    );
  }

  return (
    <AdminShell
      brand={<LetsoLogo />}
      homeHref="/admin/dashboard"
      navLabel="Admin"
      navItems={navItems}
      activeClassName="bg-blue-50 text-blue-700"
      userEmail={user.email}
      onSignOut={logout}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AdminArea>{children}</AdminArea>
    </AuthProvider>
  );
}
