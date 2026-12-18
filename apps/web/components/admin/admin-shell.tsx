'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface AdminNavItem {
  href: string;
  label: string;
}

interface AdminShellProps {
  brand: ReactNode;
  homeHref: string;
  navLabel: string;
  navItems: AdminNavItem[];
  activeClassName: string;
  userEmail: string;
  onSignOut: () => void;
  children: ReactNode;
}

export function AdminShell({
  brand,
  homeHref,
  navLabel,
  navItems,
  activeClassName,
  userEmail,
  onSignOut,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <div className="flex min-h-screen bg-gray-50">
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 flex-col border-r border-gray-200 bg-white lg:static lg:flex ${
          menuOpen ? 'flex' : 'hidden'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-gray-200 px-6">
          <Link href={homeHref} aria-label={`${navLabel} home`}>
            {brand}
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="-mr-2 rounded-lg p-2 text-gray-500 hover:bg-gray-100 lg:hidden"
            aria-label="Close menu"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L8.94 10l-4.72 4.72a.75.75 0 1 0 1.06 1.06L10 11.06l4.72 4.72a.75.75 0 1 0 1.06-1.06L11.06 10l4.72-4.72a.75.75 0 0 0-1.06-1.06L10 8.94 5.28 4.22Z" />
            </svg>
          </button>
        </div>
        <nav aria-label={navLabel} className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname.startsWith(item.href) ? activeClassName : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-gray-200 px-3 py-4">
          <div className="mb-2 truncate px-3 text-sm text-gray-500">{userEmail}</div>
          <button
            onClick={onSignOut}
            className="flex w-full items-center rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            Sign Out
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 lg:hidden">
          <Link href={homeHref} aria-label={`${navLabel} home`}>
            {brand}
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="-mr-2 rounded-lg p-2 text-gray-700 hover:bg-gray-100"
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <svg
              className="h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden="true"
            >
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </header>
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
