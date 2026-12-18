import { afterEach, describe, expect, it, vi } from 'vitest';

import { requireCronSecret, secretMatches } from '../../lib/cron-auth.ts';

function request(secret?: string) {
  const headers: Record<string, string> = secret ? { 'x-cron-secret': secret } : {};
  return new Request('http://localhost/job', { method: 'POST', headers });
}

describe('secretMatches', () => {
  it('matches identical secrets', () => {
    expect(secretMatches('abc', 'abc')).toBe(true);
  });

  it('rejects different or empty secrets', () => {
    expect(secretMatches('abd', 'abc')).toBe(false);
    expect(secretMatches('ab', 'abc')).toBe(false);
    expect(secretMatches('', '')).toBe(false);
  });
});

describe('requireCronSecret', () => {
  afterEach(() => Deno.env.set('CRON_SECRET', ''));

  it('rejects every request when CRON_SECRET is not configured', async () => {
    const job = vi.fn(async () => new Response('ran'));
    const res = await requireCronSecret(job)(request(''));
    expect(res.status).toBe(401);
    expect(job).not.toHaveBeenCalled();
  });

  it('rejects a missing or wrong secret', async () => {
    Deno.env.set('CRON_SECRET', 'cron');
    const job = vi.fn(async () => new Response('ran'));
    expect((await requireCronSecret(job)(request())).status).toBe(401);
    expect((await requireCronSecret(job)(request('nope'))).status).toBe(401);
    expect(job).not.toHaveBeenCalled();
  });

  it('runs the job with the right secret', async () => {
    Deno.env.set('CRON_SECRET', 'cron');
    const job = vi.fn(async () => new Response('ran'));
    const res = await requireCronSecret(job)(request('cron'));
    expect(await res.text()).toBe('ran');
    expect(job).toHaveBeenCalledOnce();
  });
});
