'use client';

import { useState, useRef, useEffect } from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/src/style.css';

interface DateRangePickerProps {
  startDate: Date | undefined;
  endDate: Date | undefined;
  onSelect: (start: Date | undefined, end: Date | undefined) => void;
  disabledDays?: Date[];
  minNights?: number;
  maxDate?: Date;
}

export function DateRangePicker({
  startDate,
  endDate,
  onSelect,
  disabledDays = [],
  minNights = 1,
  maxDate,
}: DateRangePickerProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const nights =
    startDate && endDate
      ? Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
      : 0;

  const dateLabel =
    startDate && endDate
      ? `${startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
      : 'Select dates';

  return (
    <div>
      {/* Mobile: button + popover */}
      <div className="sm:hidden">
        <button
          ref={buttonRef}
          onClick={() => setPopoverOpen(!popoverOpen)}
          className="w-full rounded-lg border bg-white px-4 py-3 text-left text-sm shadow-sm transition-colors hover:border-gray-400"
        >
          <span className="block text-xs font-medium text-gray-500">Check in — Check out</span>
          <span className={`mt-0.5 block ${!startDate ? 'text-gray-400' : 'text-gray-900'}`}>
            {dateLabel}
          </span>
        </button>
        {popoverOpen && (
          <div ref={popoverRef} className="absolute z-40 mt-2">
            <div className="rounded-lg border bg-white p-4 shadow-lg">
              <DayPicker
                mode="range"
                selected={startDate ? { from: startDate, to: endDate } : undefined}
                onSelect={(range) => {
                  if (range?.from && range?.to && range.to < range.from) {
                    onSelect(range.to, range.from);
                  } else {
                    onSelect(range?.from, range?.to);
                  }
                }}
                disabled={disabledDays}
                fromDate={today}
                toDate={maxDate}
                modifiersStyles={{
                  selected: {
                    backgroundColor: '#2563eb',
                    color: 'white',
                    borderRadius: '0.375rem',
                  },
                  range_middle: {
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    borderRadius: '0',
                  },
                  range_end: {
                    backgroundColor: '#2563eb',
                    color: 'white',
                    borderTopRightRadius: '0.375rem',
                    borderBottomRightRadius: '0.375rem',
                  },
                  range_start: {
                    backgroundColor: '#2563eb',
                    color: 'white',
                    borderTopLeftRadius: '0.375rem',
                    borderBottomLeftRadius: '0.375rem',
                  },
                }}
              />
              {nights > 0 && (
                <div className="mt-2 text-center text-sm text-gray-500">
                  {nights} night{nights !== 1 ? 's' : ''}
                  {minNights > 1 && <span className="ml-1 text-gray-400">(min {minNights})</span>}
                </div>
              )}
              <button
                onClick={() => setPopoverOpen(false)}
                className="mt-3 w-full rounded-md bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Desktop: inline calendar */}
      <div className="hidden sm:inline-block">
        <div className="rounded-lg border bg-white p-4 shadow-sm">
          <DayPicker
            mode="range"
            selected={startDate ? { from: startDate, to: endDate } : undefined}
            onSelect={(range) => {
              if (range?.from && range?.to && range.to < range.from) {
                onSelect(range.to, range.from);
              } else {
                onSelect(range?.from, range?.to);
              }
            }}
            disabled={disabledDays}
            fromDate={today}
            toDate={maxDate}
            modifiersStyles={{
              selected: {
                backgroundColor: '#2563eb',
                color: 'white',
                borderRadius: '0.375rem',
              },
              range_middle: {
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                borderRadius: '0',
              },
              range_end: {
                backgroundColor: '#2563eb',
                color: 'white',
                borderTopRightRadius: '0.375rem',
                borderBottomRightRadius: '0.375rem',
              },
              range_start: {
                backgroundColor: '#2563eb',
                color: 'white',
                borderTopLeftRadius: '0.375rem',
                borderBottomLeftRadius: '0.375rem',
              },
            }}
          />
          {nights > 0 && (
            <div className="mt-2 text-center text-sm text-gray-500">
              {nights} night{nights !== 1 ? 's' : ''}
              {minNights > 1 && <span className="ml-1 text-gray-400">(min {minNights})</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
