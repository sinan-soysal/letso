import { Hono } from 'hono';

const POSTCODE_REGEX = /^[A-Z]{1,2}[0-9][0-9A-Z]?[0-9][ABD-HJLNP-UW-Z]{2}$/;

function sanitizePostcode(raw: string): { sanitized: string | null; error: string | null } {
  const sanitized = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!POSTCODE_REGEX.test(sanitized)) {
    return { sanitized: null, error: 'Invalid UK postcode format' };
  }
  return { sanitized, error: null };
}

export const addressRouter = new Hono();

addressRouter.get('/search', async (c) => {
  const raw = c.req.query('postcode');
  if (!raw) {
    return c.json({ error: 'postcode query parameter is required' }, 400);
  }

  const { sanitized, error } = sanitizePostcode(raw);
  if (!sanitized) {
    return c.json({ error }, 400);
  }

  const geoRes = await fetch(`https://api.postcodes.io/postcodes/${sanitized}`);

  if (!geoRes.ok) {
    return c.json({ error: 'Postcode not found' }, 404);
  }

  const geoBody = await geoRes.json();
  const result = geoBody.result as {
    postcode: string;
    latitude: number;
    longitude: number;
    country: string;
    region: string | null;
    admin_district: string;
  };

  const entry = {
    line1: '',
    line2: null,
    city: result.admin_district ?? result.region ?? '',
    state: result.region ?? null,
    postalCode: result.postcode,
    country: result.country || 'United Kingdom',
    lat: result.latitude,
    lng: result.longitude,
  };

  return c.json({
    postcode: result.postcode,
    geocode: { lat: result.latitude, lng: result.longitude },
    results: [entry],
  });
});
