import { describe, expect, it } from 'vitest';

import { buildSampleBookings, buildSampleProperties } from '../sample/data.ts';

const TODAY = new Date('2026-06-15T10:00:00Z');
const DAY = 86_400_000;

function allUnits() {
  return buildSampleProperties('http://x').flatMap((p) => p.units);
}

function unitKeys() {
  return allUnits().map((u) => u.key);
}

function toTime(date: string) {
  return new Date(`${date}T00:00:00Z`).getTime();
}

describe('buildSampleProperties', () => {
  it('builds three properties with two or three units each', () => {
    const properties = buildSampleProperties('http://x');
    expect(properties).toHaveLength(3);
    for (const property of properties) {
      expect(property.units.length).toBeGreaterThanOrEqual(2);
      expect(property.units.length).toBeLessThanOrEqual(3);
    }
  });

  it('prefixes every photo url with the base url', () => {
    const properties = buildSampleProperties('http://x');
    const urls = properties.flatMap((p) => [
      p.photo.url,
      ...p.units.flatMap((u) => u.photos.map((photo) => photo.url)),
    ]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url.startsWith('http://x/')).toBe(true);
  });

  it('gives every unit a unique key', () => {
    const keys = unitKeys();
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('buildSampleBookings', () => {
  it('never overlaps bookings on the same unit', () => {
    const active = buildSampleBookings(TODAY, unitKeys()).filter((b) => b.status !== 'cancelled');
    const byUnit = new Map<string, Array<[number, number]>>();
    for (const b of active) {
      const ranges = byUnit.get(b.unitKey) ?? [];
      ranges.push([toTime(b.checkIn), toTime(b.checkOut)]);
      byUnit.set(b.unitKey, ranges);
    }
    for (const ranges of byUnit.values()) {
      ranges.sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < ranges.length; i++) {
        expect(ranges[i][0]).toBeGreaterThanOrEqual(ranges[i - 1][1]);
      }
    }
  });

  it('keeps every stay within the unit minimum and maximum nights', () => {
    const units = new Map(allUnits().map((u) => [u.key, u]));
    for (const b of buildSampleBookings(TODAY, unitKeys())) {
      const unit = units.get(b.unitKey)!;
      expect(b.nights).toBe((toTime(b.checkOut) - toTime(b.checkIn)) / DAY);
      expect(b.nights).toBeGreaterThanOrEqual(unit.minStayNights);
      expect(b.nights).toBeLessThanOrEqual(unit.maxStayNights);
    }
  });

  it('includes past, current and upcoming bookings', () => {
    const today = toTime('2026-06-15');
    const bookings = buildSampleBookings(TODAY, unitKeys());
    expect(bookings.some((b) => toTime(b.checkOut) <= today)).toBe(true);
    expect(bookings.some((b) => toTime(b.checkIn) <= today && today < toTime(b.checkOut))).toBe(
      true,
    );
    expect(bookings.some((b) => toTime(b.checkIn) > today)).toBe(true);
  });

  it('includes confirmed, pending and cancelled statuses', () => {
    const statuses = new Set(buildSampleBookings(TODAY, unitKeys()).map((b) => b.status));
    expect(statuses).toEqual(new Set(['confirmed', 'pending', 'cancelled']));
  });

  it('shifts every date by the same number of days when today changes', () => {
    const before = buildSampleBookings(TODAY, unitKeys());
    const after = buildSampleBookings(new Date(TODAY.getTime() + 10 * DAY), unitKeys());
    before.forEach((b, i) => {
      expect(toTime(after[i].checkIn) - toTime(b.checkIn)).toBe(10 * DAY);
      expect(toTime(after[i].checkOut) - toTime(b.checkOut)).toBe(10 * DAY);
    });
  });

  it('only reviews confirmed stays that have ended', () => {
    const today = toTime('2026-06-15');
    const reviewed = buildSampleBookings(TODAY, unitKeys()).filter((b) => b.review);
    expect(reviewed.length).toBeGreaterThanOrEqual(3);
    for (const b of reviewed) {
      expect(b.status).toBe('confirmed');
      expect(toTime(b.checkOut)).toBeLessThanOrEqual(today);
    }
  });

  it('uses unique confirmation codes', () => {
    const codes = buildSampleBookings(TODAY, unitKeys()).map((b) => b.confirmationCode);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('books every stay before check-in and never in the future', () => {
    const today = toTime('2026-06-15');
    const bookings = buildSampleBookings(TODAY, unitKeys());
    for (const b of bookings) {
      expect(toTime(b.bookedOn)).toBeLessThanOrEqual(today);
      expect(toTime(b.bookedOn)).toBeLessThanOrEqual(toTime(b.checkIn));
    }
    const months = new Set(bookings.map((b) => b.bookedOn.slice(0, 7)));
    expect(months.size).toBeGreaterThanOrEqual(3);
  });
});
