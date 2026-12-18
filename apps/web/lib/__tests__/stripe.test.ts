import { describe, expect, it } from 'vitest';

import { paymentElementOptions } from '../stripe';

describe('paymentElementOptions', () => {
  it('hides Link so the card form does not grow a sign-up section', () => {
    expect(paymentElementOptions.wallets).toEqual({ link: 'never' });
  });
});
