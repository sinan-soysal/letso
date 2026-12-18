'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
  };
  guest: { firstName: string; lastName: string; email: string; phone: string | null };
  unit: { id: string; name: string };
  property: { name: string };
  payment: { status: string; amount: string } | null;
}

interface BlockedDate {
  unitId: string;
  date: string;
  status: string;
  bookingId: string | null;
  icalSource: string | null;
}

interface Unit {
  id: string;
  name: string;
}

interface DateRange {
  start: Date;
  end: Date;
  label: string;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function subDays(d: Date, n: number) {
  return addDays(d, -n);
}

function formatIso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function formatDateLabel(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function statusBadge(status: string) {
  const variant = status === 'confirmed' ? 'success' : status === 'pending' ? 'warning' : 'danger';
  return <Badge variant={variant}>{status}</Badge>;
}

function groupConsecutiveDates(dates: string[]): DateRange[] {
  if (dates.length === 0) return [];
  const sorted = [...dates].sort();
  const ranges: DateRange[] = [];
  let start = new Date(sorted[0] + 'T00:00:00');
  let prev = new Date(sorted[0] + 'T00:00:00');

  for (let i = 1; i < sorted.length; i++) {
    const curr = new Date(sorted[i] + 'T00:00:00');
    const diff = (curr.getTime() - prev.getTime()) / 86400000;
    if (diff === 1) {
      prev = curr;
    } else {
      ranges.push({ start, end: addDays(prev, 1), label: '' });
      start = curr;
      prev = curr;
    }
  }
  ranges.push({ start, end: addDays(prev, 1), label: '' });
  return ranges;
}

export default function CalendarPage() {
  const [cursor, setCursor] = useState(() => new Date());
  const [units, setUnits] = useState<Unit[]>([]);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState<BookingRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const monthStart = useMemo(() => startOfMonth(cursor), [cursor]);
  const monthEnd = useMemo(() => endOfMonth(cursor), [cursor]);

  const gridStart = useMemo(() => {
    const d = startOfMonth(cursor);
    const dow = d.getDay();
    return subDays(d, dow);
  }, [cursor]);

  const gridEnd = useMemo(() => {
    const d = endOfMonth(cursor);
    const dow = d.getDay();
    return addDays(d, 6 - dow);
  }, [cursor]);

  const days = useMemo(() => {
    const result: Date[] = [];
    let d = new Date(gridStart);
    while (d <= gridEnd) {
      result.push(new Date(d));
      d = addDays(d, 1);
    }
    return result;
  }, [gridStart, gridEnd]);

  const today = useMemo(() => formatIso(new Date()), []);

  const arrivals = useMemo(
    () => bookings.filter((r) => r.booking.checkIn === today && r.booking.status !== 'cancelled'),
    [bookings, today],
  );

  const departures = useMemo(
    () => bookings.filter((r) => r.booking.checkOut === today && r.booking.status !== 'cancelled'),
    [bookings, today],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const from = formatIso(gridStart);
      const to = formatIso(gridEnd);
      const [b, u, bl] = await Promise.all([
        apiClient<BookingRow[]>(`/admin/bookings?dateFrom=${from}&dateTo=${to}`),
        apiClient<Unit[]>('/admin/units'),
        apiClient<BlockedDate[]>(`/admin/calendar/blocked-dates?from=${from}&to=${to}`),
      ]);
      setBookings(b);
      setUnits(u);
      setBlockedDates(bl);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [gridStart, gridEnd]);

  useEffect(() => {
    load();
  }, [load]);

  function prevMonth() {
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1));
  }

  function nextMonth() {
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1));
  }

  function goToday() {
    setCursor(new Date());
  }

  function openDetail(row: BookingRow) {
    setSelectedBooking(row);
    setDetailOpen(true);
  }

  function bookingPositions(unitId: string) {
    return bookings
      .filter((r) => r.unit.id === unitId && r.booking.status !== 'cancelled')
      .map((r) => {
        const checkIn = new Date(r.booking.checkIn + 'T00:00:00');
        const checkOut = new Date(r.booking.checkOut + 'T00:00:00');
        const startIdx = days.findIndex((d) => d.getTime() === checkIn.getTime());
        const endIdx = days.findIndex((d) => d.getTime() === checkOut.getTime());
        return {
          row: r,
          colStart: startIdx >= 0 ? startIdx + 1 : undefined,
          colSpan: startIdx >= 0 && endIdx >= 0 ? endIdx - startIdx : undefined,
        };
      })
      .filter((p) => p.colStart !== undefined && p.colSpan !== undefined && p.colSpan > 0);
  }

  function blockedPositions(unitId: string) {
    const unitBlocked = blockedDates.filter((b) => b.unitId === unitId).map((b) => b.date);

    const ranges = groupConsecutiveDates(unitBlocked);
    return ranges
      .map((r) => {
        const startIdx = days.findIndex((d) => d.getTime() === r.start.getTime());
        const endIdx = days.findIndex((d) => d.getTime() === r.end.getTime());
        return {
          colStart: startIdx >= 0 ? startIdx + 1 : undefined,
          colSpan: startIdx >= 0 && endIdx >= 0 ? endIdx - startIdx : undefined,
        };
      })
      .filter((p) => p.colStart !== undefined && p.colSpan !== undefined && p.colSpan > 0);
  }

  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">Calendar</h1>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={prevMonth}>
              &larr;
            </Button>
            <span className="min-w-[140px] text-center text-lg font-semibold">{monthLabel}</span>
            <Button variant="ghost" size="sm" onClick={nextMonth}>
              &rarr;
            </Button>
            <Button variant="secondary" size="sm" onClick={goToday} className="ml-2">
              Today
            </Button>
          </div>
        </div>
        <Button onClick={load} variant="secondary" size="sm" loading={loading}>
          Refresh
        </Button>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Calendar Grid */}
        <div className="min-w-0 flex-1 overflow-x-auto">
          {loading ? (
            <div className="text-gray-500">Loading...</div>
          ) : (
            <div
              className="grid"
              style={{
                gridTemplateColumns: `minmax(96px, 160px) repeat(${days.length}, minmax(36px, 1fr))`,
              }}
            >
              {/* Day headers */}
              <div className="sticky left-0 top-0 z-20 bg-white" />
              {days.map((d, i) => {
                const isToday = formatIso(d) === today;
                const isCurrentMonth = d.getMonth() === cursor.getMonth();
                return (
                  <div
                    key={i}
                    className={`border-b border-r px-1 py-1 text-center text-xs font-medium ${
                      isToday ? 'bg-blue-50 text-blue-700' : ''
                    } ${isCurrentMonth ? 'text-gray-900' : 'text-gray-400'}`}
                  >
                    <div>{DAY_NAMES[d.getDay()]}</div>
                    <div className="text-lg">{d.getDate()}</div>
                  </div>
                );
              })}

              {/* Unit rows */}
              {units.map((unit) => {
                const bPositions = bookingPositions(unit.id);
                const blPositions = blockedPositions(unit.id);
                return (
                  <div key={unit.id} className="contents">
                    <div
                      className="sticky left-0 z-20 flex h-16 min-w-0 items-center border-b border-r bg-white px-2 py-2 text-xs font-medium text-gray-700 sm:px-3 sm:text-sm"
                      title={unit.name}
                    >
                      <span className="truncate">{unit.name}</span>
                    </div>
                    <div
                      className="relative col-span-full"
                      style={{ gridColumn: `2 / ${days.length + 2}` }}
                    >
                      <div className="relative h-16">
                        {/* Day cell grid (for borders) */}
                        <div
                          className="absolute inset-0 grid"
                          style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}
                        >
                          {days.map((_, i) => (
                            <div key={i} className="border-b border-r" />
                          ))}
                        </div>
                        {/* Blocked date bars (rendered first, behind booking bars) */}
                        {blPositions.map((p, i) => (
                          <div
                            key={`blocked-${i}`}
                            className="absolute bottom-1 rounded px-1 text-xs font-medium text-gray-500"
                            style={{
                              left: `${(p.colStart! - 1) * (100 / days.length)}%`,
                              width: `${p.colSpan! * (100 / days.length)}%`,
                              height: '12px',
                              background:
                                'repeating-linear-gradient(45deg, #e5e7eb, #e5e7eb 4px, #f3f4f6 4px, #f3f4f6 8px)',
                            }}
                            title="Blocked (iCal sync)"
                          />
                        ))}
                        {/* Booking bars */}
                        {bPositions.map((p) => (
                          <div
                            key={p.row.booking.id}
                            className={`absolute top-1 cursor-pointer rounded px-2 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90 ${
                              p.row.booking.status === 'confirmed' ? 'bg-blue-500' : 'bg-yellow-500'
                            }`}
                            style={{
                              left: `${(p.colStart! - 1) * (100 / days.length)}%`,
                              width: `${p.colSpan! * (100 / days.length)}%`,
                              height: 'calc(100% - 8px)',
                            }}
                            onClick={() => openDetail(p.row)}
                            title={`${p.row.guest.firstName} ${p.row.guest.lastName} - ${p.row.booking.confirmationCode}`}
                          >
                            <span className="truncate">
                              {p.row.guest.firstName} &middot; {p.row.booking.confirmationCode}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Arrivals / Departures sidebar */}
        <div className="w-full shrink-0 lg:w-72">
          <div className="space-y-6">
            <Card>
              <h3 className="mb-3 text-sm font-semibold text-gray-500">Arriving Today</h3>
              {arrivals.length === 0 ? (
                <p className="text-sm text-gray-400">None</p>
              ) : (
                <ul className="space-y-2">
                  {arrivals.map((r) => (
                    <li
                      key={r.booking.id}
                      className="cursor-pointer rounded bg-green-50 px-3 py-2 text-sm hover:bg-green-100"
                      onClick={() => openDetail(r)}
                    >
                      <p className="font-medium text-gray-900">
                        {r.guest.firstName} {r.guest.lastName}
                      </p>
                      <p className="text-green-700">{r.unit.name}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-semibold text-gray-500">Departing Today</h3>
              {departures.length === 0 ? (
                <p className="text-sm text-gray-400">None</p>
              ) : (
                <ul className="space-y-2">
                  {departures.map((r) => (
                    <li
                      key={r.booking.id}
                      className="cursor-pointer rounded bg-red-50 px-3 py-2 text-sm hover:bg-red-100"
                      onClick={() => openDetail(r)}
                    >
                      <p className="font-medium text-gray-900">
                        {r.guest.firstName} {r.guest.lastName}
                      </p>
                      <p className="text-red-700">{r.unit.name}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </div>

      {/* Detail modal */}
      <Modal
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setSelectedBooking(null);
        }}
        title={selectedBooking ? `Booking ${selectedBooking.booking.confirmationCode}` : ''}
      >
        {selectedBooking && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Status</span>
              {statusBadge(selectedBooking.booking.status)}
            </div>
            <div>
              <h4 className="font-semibold text-gray-500">Guest</h4>
              <p className="text-gray-900">
                {selectedBooking.guest.firstName} {selectedBooking.guest.lastName}
              </p>
              <p className="text-gray-600">{selectedBooking.guest.email}</p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-500">Property</h4>
              <p className="text-gray-900">
                {selectedBooking.property.name} &middot; {selectedBooking.unit.name}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-500">Dates</h4>
              <p className="text-gray-900">
                {formatDateLabel(selectedBooking.booking.checkIn)} &mdash;{' '}
                {formatDateLabel(selectedBooking.booking.checkOut)}
              </p>
              <p className="text-gray-600">{selectedBooking.booking.nights} nights</p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-500">Total</h4>
              <p className="text-gray-900">
                {new Intl.NumberFormat('en-US', {
                  style: 'currency',
                  currency: selectedBooking.booking.currency,
                }).format(Number(selectedBooking.booking.total))}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
