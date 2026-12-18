import { describe, it, expect, vi } from 'vitest';

describe('logger', () => {
  it('logs info with correct level and message', async () => {
    const { logger } = await import('../../lib/logger.ts');
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logger.info('hello', { foo: 'bar' });
    const call = spy.mock.calls[0][0];
    const parsed = JSON.parse(call);
    expect(parsed.level).toBe('info');
    expect(parsed.message).toBe('hello');
    expect(parsed.foo).toBe('bar');
    expect(parsed.timestamp).toBeTruthy();
    spy.mockRestore();
  });

  it('logs warn with console.warn', async () => {
    const { logger } = await import('../../lib/logger.ts');
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    logger.warn('careful', { reason: 'test' });
    const call = spy.mock.calls[0][0];
    const parsed = JSON.parse(call);
    expect(parsed.level).toBe('warn');
    expect(parsed.message).toBe('careful');
    expect(parsed.reason).toBe('test');
    spy.mockRestore();
  });

  it('logs error with console.error', async () => {
    const { logger } = await import('../../lib/logger.ts');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logger.error('fail', { code: 500 });
    const call = spy.mock.calls[0][0];
    const parsed = JSON.parse(call);
    expect(parsed.level).toBe('error');
    expect(parsed.message).toBe('fail');
    expect(parsed.code).toBe(500);
    spy.mockRestore();
  });
});
