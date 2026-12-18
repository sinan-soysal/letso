import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockSupabase, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

const mockSupabase = createMockSupabase();

vi.mock('../../lib/db.ts', () => ({
  supabase: mockSupabase,
  db: {
    query: {},
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    transaction: vi.fn(),
  },
}));

async function createApp() {
  const { photosRouter } = await import('../../routes/photos.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', photosRouter);
  return app;
}

describe('GET /:path', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns photo with correct Content-Type and Cache-Control', async () => {
    const blob = new Blob(['fake-image-data'], { type: 'image/webp' });
    mockSupabase.storage.from.mockReturnValue({
      download: vi.fn().mockResolvedValue({ data: blob, error: null }),
    });

    const app = await createApp();
    const res = await app.request('/tenant-1/photo.webp');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000');
  });

  it('returns 404 when photo not found', async () => {
    mockSupabase.storage.from.mockReturnValue({
      download: vi.fn().mockResolvedValue({ data: null, error: null }),
    });

    const app = await createApp();
    const res = await app.request('/tenant-1/missing.jpg');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });

  it('returns 404 on download error', async () => {
    mockSupabase.storage.from.mockReturnValue({
      download: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Storage error' },
      }),
    });

    const app = await createApp();
    const res = await app.request('/tenant-1/broken.jpg');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });

  it('calls storage.from with correct bucket name', async () => {
    const blob = new Blob(['data'], { type: 'image/jpeg' });
    mockSupabase.storage.from.mockReturnValue({
      download: vi.fn().mockResolvedValue({ data: blob, error: null }),
    });

    const app = await createApp();
    await app.request('/some/path.jpg');
    expect(mockSupabase.storage.from).toHaveBeenCalledWith('property-photos');
  });
});
