import { afterEach, describe, expect, it, vi } from 'vitest';

import { platformName, supportEmail } from '../platform';

describe('platformName', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('defaults to letso', () => {
    vi.stubEnv('NEXT_PUBLIC_PLATFORM_NAME', '');
    expect(platformName()).toBe('letso');
  });

  it('uses NEXT_PUBLIC_PLATFORM_NAME when set', () => {
    vi.stubEnv('NEXT_PUBLIC_PLATFORM_NAME', 'Acme Stays');
    expect(platformName()).toBe('Acme Stays');
  });
});

describe('supportEmail', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is null when not configured', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', '');
    expect(supportEmail()).toBeNull();
  });

  it('uses NEXT_PUBLIC_SUPPORT_EMAIL when set', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', 'help@acme.test');
    expect(supportEmail()).toBe('help@acme.test');
  });
});
