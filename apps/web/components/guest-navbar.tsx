'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

export interface NavbarBranding {
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  fontFamily?: string;
}

interface GuestNavbarProps {
  branding: NavbarBranding;
  name: string;
  domain: string;
}

export function GuestNavbar({ branding, name, domain }: GuestNavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { href: `/${domain}`, label: 'Home' },
    { href: `/${domain}/privacy`, label: 'Privacy Policy' },
  ];

  return (
    <header className="border-primary font-brand sticky top-0 z-50 border-b bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link
          href={`/${domain}`}
          className="flex shrink-0 items-center gap-2 text-lg font-semibold text-gray-900"
        >
          {branding.logoUrl ? (
            <Image
              unoptimized
              src={branding.logoUrl}
              alt={name}
              width={160}
              height={40}
              className="h-10 w-auto max-w-40 object-contain"
            />
          ) : (
            <span>{name}</span>
          )}
        </Link>

        <nav className="hidden items-center gap-6 sm:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hover:text-primary text-sm font-medium text-gray-600 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className="hover:text-primary flex items-center p-2 text-gray-600 sm:hidden"
          aria-label="Toggle navigation menu"
        >
          {menuOpen ? (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          ) : (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          )}
        </button>
      </div>

      {menuOpen && (
        <nav className="border-primary/20 border-t bg-white px-4 pb-4 pt-2 sm:hidden">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="hover:text-primary block rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
