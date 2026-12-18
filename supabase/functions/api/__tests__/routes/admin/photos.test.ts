import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockSupabase } from '../../../../__tests__/helpers/mock-db.ts';

const mockSupabase = createMockSupabase();

vi.mock('../../../lib/db.ts', () => ({
  supabase: mockSupabase,
  db: {
    query: {},
    select: vi.fn(),
    insert: vi.fn(() => ({ values: vi.fn(() => ({ returning: vi.fn() })) })),
    update: vi.fn(),
    delete: vi.fn(),
    transaction: vi.fn(),
  },
}));

async function createApp() {
  const { adminPhotosRouter } = await import('../../../routes/admin/photos.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminPhotosRouter);
  return app;
}

describe('adminPhotosRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uploads a file and returns path and url', async () => {
    const mockUpload = vi.fn().mockResolvedValue({
      data: { path: 'tenant-1/uuid.jpg' },
      error: null,
    });
    mockSupabase.storage.from.mockReturnValue({
      upload: mockUpload,
    });

    const file = new File(['fake-image-content'], 'photo.jpg', { type: 'image/jpeg' });
    const formData = new FormData();
    formData.append('file', file);

    const app = await createApp();
    const res = await app.request('/upload', {
      method: 'POST',
      body: formData,
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.path).toBe('tenant-1/uuid.jpg');
    expect(body.url).toBe(
      'http://localhost:54321/storage/v1/object/public/property-photos/tenant-1/uuid.jpg',
    );
  });

  it('returns 400 when file field is missing', async () => {
    const formData = new FormData();

    const app = await createApp();
    const res = await app.request('/upload', {
      method: 'POST',
      body: formData,
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'file field required' });
  });

  it('returns 500 when storage upload fails', async () => {
    const mockUpload = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Storage quota exceeded' },
    });
    mockSupabase.storage.from.mockReturnValue({
      upload: mockUpload,
    });

    const file = new File(['content'], 'photo.jpg', { type: 'image/jpeg' });
    const formData = new FormData();
    formData.append('file', file);

    const app = await createApp();
    const res = await app.request('/upload', {
      method: 'POST',
      body: formData,
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Storage quota exceeded' });
  });

  describe('validation', () => {
    function upload(file: File) {
      const formData = new FormData();
      formData.append('file', file);
      return createApp().then((app) => app.request('/upload', { method: 'POST', body: formData }));
    }

    function bytes(size: number, name: string, type: string) {
      return new File([new Uint8Array(size)], name, { type });
    }

    function mockStorage(objectCount = 0) {
      const mockUpload = vi
        .fn()
        .mockResolvedValue({ data: { path: 'tenant-1/x.png' }, error: null });
      const mockList = vi.fn().mockResolvedValue({
        data: Array.from({ length: objectCount }, (_, i) => ({ name: `${i}` })),
        error: null,
      });
      mockSupabase.storage.from.mockReturnValue({ upload: mockUpload, list: mockList });
      return { mockUpload, mockList };
    }

    it('rejects non-image types', async () => {
      const { mockUpload } = mockStorage();
      const res = await upload(bytes(10, 'logo.svg', 'image/svg+xml'));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'Unsupported file type' });
      expect(mockUpload).not.toHaveBeenCalled();
    });

    it('rejects files over 5 MB', async () => {
      const { mockUpload } = mockStorage();
      const res = await upload(bytes(6 * 1024 * 1024, 'big.jpg', 'image/jpeg'));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'File too large' });
      expect(mockUpload).not.toHaveBeenCalled();
    });

    it('derives the extension from the mime type, not the filename', async () => {
      const { mockUpload } = mockStorage();
      const res = await upload(bytes(10, 'evil.html', 'image/png'));
      expect(res.status).toBe(200);
      expect(mockUpload.mock.calls[0][0]).toMatch(/^tenant-1\/[0-9a-f-]+\.png$/);
    });
  });
});
