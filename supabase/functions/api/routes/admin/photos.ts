import { Hono } from 'hono';

import { supabase } from '../../lib/db.ts';
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from '../../lib/uploads.ts';

export const adminPhotosRouter = new Hono();

const BUCKET = 'property-photos';

adminPhotosRouter.post('/upload', async (c) => {
  const user = c.get('user');
  const body = await c.req.parseBody();

  const file = body['file'] as File | undefined;
  if (!file) return c.json({ error: 'file field required' }, 400);

  const ext = ALLOWED_IMAGE_TYPES[file.type];
  if (!ext) return c.json({ error: 'Unsupported file type' }, 400);

  if (file.size > MAX_UPLOAD_BYTES) return c.json({ error: 'File too large' }, 400);

  const filePath = `${user.tenantId}/${crypto.randomUUID()}.${ext}`;

  const { data, error } = await supabase.storage.from(BUCKET).upload(filePath, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) return c.json({ error: error.message }, 500);

  const storageUrl = Deno.env.get('STORAGE_URL') ?? Deno.env.get('SUPABASE_URL')!;

  return c.json({
    path: data.path,
    url: `${storageUrl}/storage/v1/object/public/${BUCKET}/${data.path}`,
  });
});
