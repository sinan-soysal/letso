import { describe, expect, it } from 'vitest';

import { tenantRewritePath } from '../tenant-path';

describe('tenantRewritePath', () => {
  it('prefixes the tenant slug on the site root and tenant pages', () => {
    expect(tenantRewritePath('/', 'seaside')).toBe('/seaside/');
    expect(tenantRewritePath('/book', 'seaside')).toBe('/seaside/book');
  });

  it('leaves paths that already start with the tenant slug alone', () => {
    expect(tenantRewritePath('/seaside', 'seaside')).toBeNull();
    expect(tenantRewritePath('/seaside/book', 'seaside')).toBeNull();
  });

  it('still prefixes paths that only share the slug as a prefix', () => {
    expect(tenantRewritePath('/seasideview', 'seaside')).toBe('/seaside/seasideview');
  });
});
