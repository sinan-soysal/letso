'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { GuestNavbar, type NavbarBranding } from '@/components/guest-navbar';

export default function DomainLayout({ children }: { children: ReactNode }) {
  const params = useParams();
  const domain = params.domain as string;

  const [branding, setBranding] = useState<NavbarBranding>({});
  const [name, setName] = useState('');

  useEffect(() => {
    apiClient<{ branding: NavbarBranding; name: string }>(
      `/branding?tenant_slug=${encodeURIComponent(domain)}`,
      { auth: false },
    )
      .then((data) => {
        const b = data.branding ?? {};
        setName(data.name ?? '');
        setBranding(b);
        const root = document.documentElement;
        if (b.primaryColor) root.style.setProperty('--color-primary', b.primaryColor);
        if (b.accentColor) root.style.setProperty('--color-accent', b.accentColor);
        if (b.fontFamily) root.style.setProperty('--font-family', b.fontFamily);
      })
      .catch(() => {});
  }, [domain]);

  return (
    <div className="font-brand">
      {name && <GuestNavbar branding={branding} name={name} domain={domain} />}
      {children}
    </div>
  );
}
