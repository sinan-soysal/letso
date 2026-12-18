'use client';

import { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';

interface Branding {
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  fontFamily?: string;
}

const CURRENCIES = [
  { value: 'USD', label: 'USD ($)' },
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'GBP', label: 'GBP (£)' },
  { value: 'CAD', label: 'CAD (C$)' },
  { value: 'AUD', label: 'AUD (A$)' },
  { value: 'CHF', label: 'CHF (Fr)' },
  { value: 'JPY', label: 'JPY (¥)' },
  { value: 'SEK', label: 'SEK (kr)' },
  { value: 'NOK', label: 'NOK (kr)' },
  { value: 'DKK', label: 'DKK (kr)' },
  { value: 'PLN', label: 'PLN (zł)' },
  { value: 'CZK', label: 'CZK (Kč)' },
];

const FONT_OPTIONS = [
  { value: 'Inter, sans-serif', label: 'Inter' },
  { value: 'system-ui, sans-serif', label: 'System UI' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: 'ui-monospace, monospace', label: 'Monospace' },
];

export default function BrandingPage() {
  const [branding, setBranding] = useState<Branding>({});
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([
      apiClient<{ branding: Branding }>('/admin/tenant/branding'),
      apiClient<{ settings: Record<string, unknown> }>('/admin/tenant/settings'),
    ])
      .then(([brandData, settingsData]) => {
        setBranding(brandData.branding ?? {});
        setCurrency((settingsData.settings?.currency as string) ?? 'USD');
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await Promise.all([
        apiClient('/admin/tenant/branding', {
          method: 'PUT',
          body: branding,
        }),
        apiClient('/admin/tenant/settings', {
          method: 'PUT',
          body: { currency },
        }),
      ]);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { url } = await apiClient<{ url: string }>('/admin/photos/upload', {
        method: 'POST',
        body: formData,
        formData: true,
      });
      setBranding((prev) => ({ ...prev, logoUrl: url }));
    } catch {
      // ignore
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function removeLogo() {
    setBranding((prev) => {
      const next = { ...prev };
      delete next.logoUrl;
      return next;
    });
  }

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Branding</h1>
        <Button onClick={handleSave} loading={saving}>
          {saved ? 'Saved' : 'Save Changes'}
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <div className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Logo</h2>
            <div className="space-y-4">
              {branding.logoUrl && (
                <div className="relative inline-block">
                  <Image
                    fill
                    src={branding.logoUrl}
                    alt="Logo"
                    className="rounded-lg border object-contain"
                    sizes="64px"
                  />
                  <button
                    type="button"
                    onClick={removeLogo}
                    className="absolute -right-2 -top-2 rounded-full bg-red-500 p-0.5 text-white"
                  >
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              )}
              <div>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                  id="logo-input"
                />
                <label htmlFor="logo-input">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={uploading}
                    onClick={() => inputRef.current?.click()}
                    type="button"
                  >
                    {uploading ? <Spinner size="sm" /> : 'Upload Logo'}
                  </Button>
                </label>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Colours</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Primary Colour
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={branding.primaryColor || '#2563eb'}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))
                    }
                    className="h-10 w-10 cursor-pointer rounded border"
                  />
                  <Input
                    value={branding.primaryColor || ''}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))
                    }
                    placeholder="#2563eb"
                    className="flex-1"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Accent Colour
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={branding.accentColor || '#059669'}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, accentColor: e.target.value }))
                    }
                    className="h-10 w-10 cursor-pointer rounded border"
                  />
                  <Input
                    value={branding.accentColor || ''}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, accentColor: e.target.value }))
                    }
                    placeholder="#059669"
                    className="flex-1"
                  />
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Typography</h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Font Family</label>
              <select
                value={branding.fontFamily || 'Inter, sans-serif'}
                onChange={(e) => setBranding((prev) => ({ ...prev, fontFamily: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Currency</h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Display Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {CURRENCIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-400">
                Used for all prices displayed on the guest booking page.
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Preview</h2>
            <div
              style={
                {
                  '--color-primary': branding.primaryColor || '#2563eb',
                  '--color-accent': branding.accentColor || '#059669',
                  '--font-family': branding.fontFamily || 'Inter, sans-serif',
                } as React.CSSProperties
              }
              className="space-y-3 rounded-lg border p-4"
            >
              {branding.logoUrl && (
                <Image
                  unoptimized
                  src={branding.logoUrl}
                  alt="Logo preview"
                  width={40}
                  height={40}
                  className="object-contain"
                />
              )}
              <p
                style={{ fontFamily: 'var(--font-family)', color: 'var(--color-primary)' }}
                className="text-lg font-bold"
              >
                Sample Heading
              </p>
              <p style={{ color: 'var(--color-accent)' }} className="text-sm">
                Accent coloured text
              </p>
              <p className="text-sm text-gray-600" style={{ fontFamily: 'var(--font-family)' }}>
                Body text in the selected font.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
