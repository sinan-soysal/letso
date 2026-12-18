import { Hono } from 'hono';
import { supabase } from '../lib/db.ts';

export const photosRouter = new Hono();

const BUCKET = 'property-photos';

photosRouter.get('/:path{.+}', async (c) => {
  const path = c.req.param('path');

  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) return c.json({ error: 'Not found' }, 404);

  const blob = data as Blob;
  return new Response(blob, {
    headers: {
      'Content-Type': blob.type,
      'Cache-Control': 'public, max-age=31536000',
    },
  });
});
