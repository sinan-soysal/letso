import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

async function createApp() {
  const { addressRouter } = await import('../../routes/address.ts');
  const app = new Hono();
  app.route('/address', addressRouter);
  return app;
}

function geoOk(postcode: string) {
  return new Response(
    JSON.stringify({
      status: 200,
      result: {
        postcode,
        latitude: 51.501,
        longitude: -0.141,
        country: 'England',
        region: 'London',
        admin_district: 'Westminster',
      },
    }),
    { status: 200 },
  );
}

function geoNotFound() {
  return new Response(JSON.stringify({ status: 404, error: 'Postcode not found' }), {
    status: 404,
  });
}

describe('GET /address/search', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 when postcode query param is missing', async () => {
    const app = await createApp();
    const res = await app.request('/address/search');
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('postcode query parameter is required');
  });

  it('returns 400 for invalid postcode format', async () => {
    const app = await createApp();
    const res = await app.request('/address/search?postcode=not-a-postcode');
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('Invalid UK postcode format');
  });

  it('returns 404 when postcode not found', async () => {
    mockFetch.mockResolvedValueOnce(geoNotFound());

    const app = await createApp();
    const res = await app.request('/address/search?postcode=ZZ991ZZ');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe('Postcode not found');
  });

  it('returns geocode and single result for valid postcode', async () => {
    mockFetch.mockResolvedValueOnce(geoOk('SW1A 2AA'));

    const app = await createApp();
    const res = await app.request('/address/search?postcode=SW1A%202AA');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.postcode).toBe('SW1A 2AA');
    expect(body.geocode).toEqual({ lat: 51.501, lng: -0.141 });
    expect(body.results).toHaveLength(1);
    expect(body.results[0].line1).toBe('');
    expect(body.results[0].line2).toBeNull();
    expect(body.results[0].city).toBe('Westminster');
    expect(body.results[0].state).toBe('London');
    expect(body.results[0].postalCode).toBe('SW1A 2AA');
    expect(body.results[0].country).toBe('England');
    expect(body.results[0].lat).toBe(51.501);
    expect(body.results[0].lng).toBe(-0.141);
  });

  it('sanitizes postcode with spaces and lower case', async () => {
    mockFetch.mockResolvedValueOnce(geoOk('BS1 5AH'));

    const app = await createApp();
    const res = await app.request('/address/search?postcode=bs1%205ah');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.postcode).toBe('BS1 5AH');
  });
});
