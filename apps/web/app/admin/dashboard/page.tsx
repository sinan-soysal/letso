'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface Summary {
  ytd: number;
  mtd: number;
  occupancyRate: number;
  counts: { pending: number; confirmed: number; cancelled: number };
}

interface MonthlyItem {
  month: string;
  total: string;
}

interface UnitRevenue {
  unitId: string;
  unitName: string;
  total: string;
  nights: number;
  count: number;
}

interface BookingRow {
  booking: {
    id: string;
    confirmationCode: string;
    checkIn: string;
    checkOut: string;
    total: string;
    currency: string;
    status: string;
    createdAt: string;
  };
  guest: { firstName: string; lastName: string };
  unit: { name: string };
}

function fmt(num: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(num);
}

function monthLabel(ym: string) {
  const [y, m] = ym.split('-');
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short' });
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [monthly, setMonthly] = useState<MonthlyItem[]>([]);
  const [byUnit, setByUnit] = useState<UnitRevenue[]>([]);
  const [recent, setRecent] = useState<BookingRow[]>([]);
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, m, u, b, settingsData] = await Promise.all([
        apiClient<Summary>('/admin/revenue/summary'),
        apiClient<MonthlyItem[]>('/admin/revenue/monthly'),
        apiClient<UnitRevenue[]>('/admin/revenue/by-unit'),
        apiClient<BookingRow[]>('/admin/bookings'),
        apiClient<{ settings: Record<string, unknown> }>('/admin/tenant/settings'),
      ]);
      setSummary(s);
      setMonthly(m);
      setByUnit(u);
      setRecent(b.slice(0, 5));
      setCurrency((settingsData.settings?.currency as string) ?? 'USD');
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !summary) {
    return <div className="text-gray-500">Loading...</div>;
  }

  const maxMonthly = Math.max(...monthly.map((m) => Number(m.total)), 1);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
      </div>

      {/* Summary cards */}
      <div className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardTitle className="text-sm font-medium text-gray-500">MTD Revenue</CardTitle>
          <p className="mt-2 text-3xl font-bold text-gray-900">
            {summary ? fmt(summary.mtd, currency) : '—'}
          </p>
        </Card>
        <Card>
          <CardTitle className="text-sm font-medium text-gray-500">YTD Revenue</CardTitle>
          <p className="mt-2 text-3xl font-bold text-gray-900">
            {summary ? fmt(summary.ytd, currency) : '—'}
          </p>
        </Card>
        <Card>
          <CardTitle className="text-sm font-medium text-gray-500">Occupancy Rate</CardTitle>
          <p className="mt-2 text-3xl font-bold text-gray-900">
            {summary ? `${summary.occupancyRate}%` : '—'}
          </p>
        </Card>
        <Card>
          <CardHeader className="p-0">
            <CardTitle className="text-sm font-medium text-gray-500">Bookings</CardTitle>
          </CardHeader>
          {summary && (
            <div className="mt-2 flex gap-3 text-sm">
              <span className="text-green-600">{summary.counts.confirmed} confirmed</span>
              <span className="text-yellow-600">{summary.counts.pending} pending</span>
              <span className="text-red-600">{summary.counts.cancelled} cancelled</span>
            </div>
          )}
        </Card>
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        {/* Monthly revenue chart */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue</CardTitle>
          </CardHeader>
          <div className="flex items-end gap-2" style={{ height: 160 }}>
            {monthly.map((m) => {
              const pct = (Number(m.total) / maxMonthly) * 100;
              return (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-xs font-medium text-gray-700">
                    {fmt(Number(m.total), currency)}
                  </span>
                  <div
                    className="w-full rounded-t bg-blue-500"
                    style={{ height: `${Math.max(pct, 4)}%` }}
                  />
                  <span className="text-xs text-gray-500">{monthLabel(m.month)}</span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Revenue by unit */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue by Unit</CardTitle>
          </CardHeader>
          <div className="space-y-3">
            {byUnit.map((u) => {
              const pct = maxMonthly > 0 ? (Number(u.total) / maxMonthly) * 100 : 0;
              return (
                <div key={u.unitId}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-900">{u.unitName}</span>
                    <span className="text-gray-700">{fmt(Number(u.total), currency)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {u.count} bookings &middot; {u.nights} nights
                  </p>
                </div>
              );
            })}
            {byUnit.length === 0 && <p className="text-sm text-gray-400">No data yet</p>}
          </div>
        </Card>
      </div>

      {/* Recent bookings */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Bookings</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="px-6 py-3 font-medium">Confirmation</th>
                <th className="px-6 py-3 font-medium">Guest</th>
                <th className="px-6 py-3 font-medium">Unit</th>
                <th className="px-6 py-3 font-medium">Total</th>
                <th className="px-6 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.booking.id} className="border-b border-gray-100">
                  <td className="px-6 py-3 font-mono text-xs text-gray-900">
                    {r.booking.confirmationCode}
                  </td>
                  <td className="px-6 py-3 text-gray-900">
                    {r.guest.firstName} {r.guest.lastName}
                  </td>
                  <td className="px-6 py-3 text-gray-700">{r.unit.name}</td>
                  <td className="px-6 py-3 text-gray-900">
                    {fmt(Number(r.booking.total), r.booking.currency)}
                  </td>
                  <td className="px-6 py-3">
                    <Badge
                      variant={
                        r.booking.status === 'confirmed'
                          ? 'success'
                          : r.booking.status === 'pending'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {r.booking.status}
                    </Badge>
                  </td>
                </tr>
              ))}
              {recent.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    No bookings yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
