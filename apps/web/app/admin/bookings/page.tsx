'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';

interface BookingRow {
  booking: {
    id: string;
    confirmationCode: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    total: string;
    currency: string;
    status: string;
    guestCount: number;
    subtotal: string;
    cleaningFee: string;
    platformFee: string;
    specialRequests: string | null;
    cancellationReason: string | null;
    cancelledAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  guest: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
  };
  unit: {
    id: string;
    name: string;
  };
  property: {
    id: string;
    name: string;
  };
  payment: {
    id: string;
    stripePaymentIntentId: string;
    amount: string;
    currency: string;
    status: string;
    refundAmount: string | null;
    createdAt: string;
  } | null;
}

interface Unit {
  id: string;
  name: string;
}

const statusBadgeVariant: Record<string, 'default' | 'success' | 'warning' | 'danger'> = {
  pending: 'warning',
  confirmed: 'success',
  cancelled: 'danger',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCurrency(amount: string, currency: string) {
  const num = Number(amount);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(num);
}

export default function BookingsPage() {
  const [rows, setRows] = useState<BookingRow[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [unitFilter, setUnitFilter] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<BookingRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [sortColumn, setSortColumn] = useState('checkIn');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (unitFilter) params.set('unitId', unitFilter);
      const qs = params.toString();
      const [data, unitsData] = await Promise.all([
        apiClient<BookingRow[]>(`/admin/bookings${qs ? `?${qs}` : ''}`),
        apiClient<Unit[]>('/admin/units'),
      ]);
      setRows(data);
      setUnits(unitsData);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [statusFilter, unitFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const sortedRows = useMemo(() => {
    const sorted = [...rows];
    sorted.sort((a, b) => {
      let aVal: string | number;
      let bVal: string | number;
      switch (sortColumn) {
        case 'confirmation':
          aVal = a.booking.confirmationCode;
          bVal = b.booking.confirmationCode;
          break;
        case 'guest':
          aVal = `${a.guest.firstName} ${a.guest.lastName}`;
          bVal = `${b.guest.firstName} ${b.guest.lastName}`;
          break;
        case 'unit':
          aVal = a.unit.name;
          bVal = b.unit.name;
          break;
        case 'checkIn':
          aVal = a.booking.checkIn;
          bVal = b.booking.checkIn;
          break;
        case 'total':
          aVal = Number(a.booking.total);
          bVal = Number(b.booking.total);
          break;
        case 'status':
          aVal = a.booking.status;
          bVal = b.booking.status;
          break;
        default:
          return 0;
      }
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortDirection === 'asc'
        ? (aVal as number) - (bVal as number)
        : (bVal as number) - (aVal as number);
    });
    return sorted;
  }, [rows, sortColumn, sortDirection]);

  function toggleSort(column: string) {
    if (sortColumn === column) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  }

  function openDetail(row: BookingRow) {
    setSelectedBooking(row);
    setDetailOpen(true);
  }

  async function handleCancel() {
    if (!selectedBooking || cancelling) return;
    if (!confirm('Cancel this booking? The guest will be refunded.')) return;
    setCancelling(true);
    try {
      await apiClient(`/admin/bookings/${selectedBooking.booking.id}/cancel`, {
        method: 'POST',
        body: { reason: 'Cancelled by admin' },
      });
      setDetailOpen(false);
      setSelectedBooking(null);
      await load();
    } catch {
      // ignore
    } finally {
      setCancelling(false);
    }
  }

  function getStatusBadge(status: string) {
    const variant = statusBadgeVariant[status] ?? 'default';
    return <Badge variant={variant}>{status}</Badge>;
  }

  if (loading && rows.length === 0) {
    return <div className="text-gray-500">Loading...</div>;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Bookings</h1>
        <Button onClick={load} variant="secondary" size="sm">
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="mb-6 flex gap-4">
        <div className="w-44">
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: '', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'confirmed', label: 'Confirmed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
        <div className="w-60">
          <Select
            label="Unit"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            options={[
              { value: '', label: 'All Units' },
              ...units.map((u) => ({ value: u.id, label: u.name })),
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <Card padding={false}>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                {[
                  { key: 'confirmation', label: 'Confirmation' },
                  { key: 'guest', label: 'Guest' },
                  { key: 'unit', label: 'Unit' },
                  { key: 'checkIn', label: 'Dates' },
                  { key: 'total', label: 'Total' },
                  { key: 'status', label: 'Status' },
                ].map((col) => (
                  <th
                    key={col.key}
                    className="cursor-pointer select-none px-6 py-3 font-medium hover:text-gray-700"
                    onClick={() => toggleSort(col.key)}
                  >
                    {col.label}
                    {sortColumn === col.key ? (
                      <span className="ml-1">{sortDirection === 'asc' ? '↑' : '↓'}</span>
                    ) : (
                      <span className="ml-1 text-gray-300">↕</span>
                    )}
                  </th>
                ))}
                <th className="px-6 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => (
                <tr
                  key={row.booking.id}
                  className="cursor-pointer border-b border-gray-100 hover:bg-gray-50"
                  onClick={() => openDetail(row)}
                >
                  <td className="px-6 py-4 font-mono text-xs text-gray-900">
                    {row.booking.confirmationCode}
                  </td>
                  <td className="px-6 py-4 text-gray-900">
                    {row.guest.firstName} {row.guest.lastName}
                  </td>
                  <td className="px-6 py-4 text-gray-700">{row.unit.name}</td>
                  <td className="px-6 py-4 text-gray-700">
                    {formatDate(row.booking.checkIn)} &mdash; {formatDate(row.booking.checkOut)}
                  </td>
                  <td className="px-6 py-4 text-gray-900">
                    {formatCurrency(row.booking.total, row.booking.currency)}
                  </td>
                  <td className="px-6 py-4">{getStatusBadge(row.booking.status)}</td>
                  <td className="px-6 py-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetail(row);
                      }}
                    >
                      View
                    </Button>
                  </td>
                </tr>
              ))}
              {sortedRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                    No bookings found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Detail Modal */}
      <Modal
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setSelectedBooking(null);
        }}
        title={`Booking ${selectedBooking?.booking.confirmationCode ?? ''}`}
      >
        {selectedBooking && (
          <div className="space-y-6">
            {/* Status */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Status</span>
              {getStatusBadge(selectedBooking.booking.status)}
            </div>

            {/* Guest info */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-500">Guest</h3>
              <p className="text-gray-900">
                {selectedBooking.guest.firstName} {selectedBooking.guest.lastName}
              </p>
              <p className="text-sm text-gray-600">{selectedBooking.guest.email}</p>
              {selectedBooking.guest.phone && (
                <p className="text-sm text-gray-600">{selectedBooking.guest.phone}</p>
              )}
            </div>

            {/* Property & Unit */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-500">Property</h3>
              <p className="text-gray-900">{selectedBooking.property.name}</p>
              <p className="text-sm text-gray-600">{selectedBooking.unit.name}</p>
            </div>

            {/* Dates */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-500">Dates</h3>
              <p className="text-gray-900">
                {formatDate(selectedBooking.booking.checkIn)} &mdash;{' '}
                {formatDate(selectedBooking.booking.checkOut)}
              </p>
              <p className="text-sm text-gray-600">
                {selectedBooking.booking.nights} nights, {selectedBooking.booking.guestCount} guests
              </p>
            </div>

            {/* Pricing breakdown */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-500">Pricing</h3>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="text-gray-900">
                    {formatCurrency(
                      selectedBooking.booking.subtotal,
                      selectedBooking.booking.currency,
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Cleaning fee</span>
                  <span className="text-gray-900">
                    {formatCurrency(
                      selectedBooking.booking.cleaningFee,
                      selectedBooking.booking.currency,
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Platform fee</span>
                  <span className="text-gray-900">
                    {formatCurrency(
                      selectedBooking.booking.platformFee,
                      selectedBooking.booking.currency,
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-1 font-semibold">
                  <span>Total</span>
                  <span>
                    {formatCurrency(
                      selectedBooking.booking.total,
                      selectedBooking.booking.currency,
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment */}
            {selectedBooking.payment && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-500">Payment</h3>
                <p className="text-sm text-gray-900">
                  Status:{' '}
                  <Badge
                    variant={
                      selectedBooking.payment.status === 'succeeded'
                        ? 'success'
                        : selectedBooking.payment.status === 'refunded'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {selectedBooking.payment.status}
                  </Badge>
                </p>
                {selectedBooking.payment.refundAmount && (
                  <p className="text-sm text-gray-600">
                    Refunded:{' '}
                    {formatCurrency(
                      selectedBooking.payment.refundAmount,
                      selectedBooking.payment.currency,
                    )}
                  </p>
                )}
              </div>
            )}

            {/* Special requests */}
            {selectedBooking.booking.specialRequests && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-500">Special Requests</h3>
                <p className="text-sm text-gray-700">{selectedBooking.booking.specialRequests}</p>
              </div>
            )}

            {/* Cancellation reason */}
            {selectedBooking.booking.cancellationReason && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-500">Cancellation Reason</h3>
                <p className="text-sm text-gray-700">
                  {selectedBooking.booking.cancellationReason}
                </p>
              </div>
            )}

            {/* Actions */}
            {selectedBooking.booking.status !== 'cancelled' && (
              <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
                <Button variant="danger" onClick={handleCancel} loading={cancelling}>
                  Cancel & Refund
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
