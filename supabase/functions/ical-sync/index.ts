import { db } from '../api/lib/db.ts';
import { availability, icalFeeds } from '@repo/db/schema';
import { eq, ne, and } from 'drizzle-orm';
import ical from 'node-ical';
import { requireCronSecret } from '../api/lib/cron-auth.ts';

async function parseIcs(icsText: string): Promise<{ start: Date; end: Date }[]> {
  const events: { start: Date; end: Date }[] = [];
  const parsed = ical.parseICS(icsText);

  for (const uid in parsed) {
    const entry = parsed[uid];
    if (entry.type !== 'VEVENT') continue;

    const start = entry.start ? new Date(entry.start) : null;
    const end = entry.end ? new Date(entry.end) : null;
    if (!start || !end) continue;

    if (entry.rrule) {
      const occurrences = entry.rrule.all();
      const duration = end.getTime() - start.getTime();

      for (const occ of occurrences) {
        const dateOnlyKey = `${occ.getFullYear()}-${String(occ.getMonth() + 1).padStart(2, '0')}-${String(occ.getDate()).padStart(2, '0')}`;
        if (entry.exdate && dateOnlyKey in entry.exdate) continue;

        events.push({
          start: occ,
          end: new Date(occ.getTime() + duration),
        });
      }
    } else {
      events.push({ start, end });
    }
  }

  return events;
}

Deno.serve(
  requireCronSecret(async () => {
    const feeds = await db.query.icalFeeds.findMany({
      where: eq(icalFeeds.syncStatus, 'ok'),
    });

    await Promise.all(
      feeds.map(async (feed) => {
        try {
          const icsText = await fetch(feed.feedUrl, {
            signal: AbortSignal.timeout(15000),
          }).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status} fetching feed`);
            return r.text();
          });

          const parsed = await parseIcs(icsText);

          const rows: {
            unitId: string;
            date: string;
            status: string;
            icalSource: string | null;
          }[] = [];
          const seen = new Set<string>();

          for (const { start, end } of parsed) {
            const cleanStart = new Date(
              Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()),
            );
            const cleanEnd = new Date(Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()));

            for (let d = new Date(cleanStart); d < cleanEnd; d.setUTCDate(d.getUTCDate() + 1)) {
              const dateStr = d.toISOString().slice(0, 10);
              if (seen.has(`${feed.unitId}:${dateStr}`)) continue;
              seen.add(`${feed.unitId}:${dateStr}`);
              rows.push({
                unitId: feed.unitId,
                date: dateStr,
                status: 'blocked' as const,
                icalSource: feed.sourceName,
              });
            }
          }

          // Replace all blocked dates from this feed with the latest data
          await db
            .delete(availability)
            .where(
              and(
                eq(availability.unitId, feed.unitId),
                eq(availability.icalSource, feed.sourceName),
                eq(availability.status, 'blocked'),
              ),
            );

          if (rows.length > 0) {
            await db
              .insert(availability)
              .values(rows)
              .onConflictDoUpdate({
                target: [availability.unitId, availability.date],
                set: { status: 'blocked', icalSource: feed.sourceName },
                where: ne(availability.status, 'booked'),
              });
          }

          await db
            .update(icalFeeds)
            .set({ lastSyncedAt: new Date().toISOString(), syncStatus: 'ok', lastError: null })
            .where(eq(icalFeeds.id, feed.id));
        } catch (err) {
          await db
            .update(icalFeeds)
            .set({ syncStatus: 'error', lastError: String(err) })
            .where(eq(icalFeeds.id, feed.id));
        }
      }),
    );

    return new Response('ok');
  }),
);
